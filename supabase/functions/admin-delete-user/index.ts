import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const jwt = authHeader.replace("Bearer ", "").trim();
    const adminClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { autoRefreshToken: false, persistSession: false } }
    );

    const { data: { user: caller }, error: callerErr } = await adminClient.auth.getUser(jwt);
    if (callerErr || !caller) {
      return new Response(JSON.stringify({ error: "Unauthorized — invalid token" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: callerProfile } = await adminClient
      .from("profiles")
      .select("role")
      .eq("id", caller.id)
      .single();

    if (callerProfile?.role !== "admin") {
      return new Response(JSON.stringify({ error: "Forbidden — admin only" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    let body: { targetUserId?: string } = {};
    try {
      body = await req.json();
    } catch {
      // invalid or empty body, use defaults
    }
    const targetUserId = body?.targetUserId;
    if (!targetUserId) {
      return new Response(JSON.stringify({ error: "Missing targetUserId" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Resolve target by email if it contains '@'
    let userId = targetUserId;
    if (targetUserId.includes("@")) {
      const { data: userRows } = await adminClient
        .from("profiles")
        .select("id")
        .eq("email", targetUserId)
        .limit(1);
      if (userRows && userRows.length > 0) {
        userId = userRows[0].id;
      } else {
        const { data: authUsers } = await adminClient.auth.admin.listUsers();
        const match = authUsers?.users?.find((u) => u.email === targetUserId);
        if (match) userId = match.id;
        else {
          return new Response(JSON.stringify({ error: "User not found" }), {
            status: 404,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }
      }
    }

    if (userId === caller.id) {
      return new Response(JSON.stringify({ error: "Cannot delete yourself" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: targetProfile } = await adminClient
      .from("profiles")
      .select("email")
      .eq("id", userId)
      .maybeSingle();

    const tablesToDelete = [
      "watt_messages", "watt_threads", "watt_memory",
      "ai_interactions", "ai_usage_log",
      "build_journal_entries", "build_photos", "build_devices",
      "soc_history", "monitoring_readings", "monitoring_connections",
      "trip_journal_entries", "trip_stops", "trips",
      "saved_campsites", "campsite_reports",
      "adventure_pins", "pin_comments", "pin_photos", "pin_reactions", "pin_intel",
      "community_answers", "community_questions",
      "community_posts", "community_post_comments", "community_post_reactions",
      "community_points", "community_notifications", "community_subscriptions",
      "experience_reports",
      "marketplace_listings", "marketplace_messages", "marketplace_offers",
      "marketplace_reviews", "marketplace_transactions", "marketplace_watchlist",
      "marketplace_saved_searches", "marketplace_handover_confirmations",
      "learn_notes", "section_feedback",
      "usage_logs", "usage_events", "user_streaks",
      "feedback", "bug_reports", "support_tickets",
      "saved_quotes", "load_profiles", "system_loads",
      "component_selections", "saved_systems", "location_profiles",
      "user_products",
      "user_skill_profiles", "user_preferences", "onboarding_state",
      "notification_preferences", "push_subscriptions",
      "user_blocks", "user_connections", "message_requests",
      "user_privacy_settings", "user_reports",
      "user_security_settings", "security_audit_log", "login_anomalies",
      "health_score_history", "referral_conversions", "subscription_events",
      "pending_upgrades", "seasonal_profiles", "draft_rigs",
      "maintenance_data", "maintenance_reminders", "service_log",
      "price_alerts",
      "gtd_items",
      "saved_wire_calcs", "saved_mppt_configs",
      "platform_forum_posts", "platform_forum_replies", "platform_forum_votes", "platform_forum_views",
      "wire_guide_publications", "wizard_analytics", "wizard_rig_images",
      "community_rigs", "community_events", "event_rsvps",
      "impersonation_audit_log", "trusted_builder_votes",
      "community_builds", "installer_clients",
    ];

    const errors: string[] = [];
    for (const table of tablesToDelete) {
      try {
        const { error } = await adminClient.from(table).delete().eq("user_id", userId);
        if (error) errors.push(`${table}: ${error.message}`);
      } catch (e) {
        errors.push(`${table}: ${String(e)}`);
      }
    }

    const { error: deleteError } = await adminClient.auth.admin.deleteUser(userId);
    if (deleteError) {
      return new Response(
        JSON.stringify({ error: `Failed to delete auth user: ${deleteError.message}`, nonFatalErrors: errors }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({
        success: true,
        deletedUserId: userId,
        deletedEmail: targetProfile?.email ?? "unknown",
        tablesProcessed: tablesToDelete.length,
        nonFatalErrors: errors.length > 0 ? errors : undefined,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("Admin delete user error:", err);
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});