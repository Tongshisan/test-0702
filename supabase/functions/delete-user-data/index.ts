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
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const jwt = authHeader.replace("Bearer ", "").trim();
    const adminClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { autoRefreshToken: false, persistSession: false } }
    );

    const { data: { user }, error: userError } = await adminClient.auth.getUser(jwt);
    if (userError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized — invalid token" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const userId = user.id;

    // Delete user data from all tables (order matters for FK constraints)
    const tablesToDelete = [
      "watt_messages",
      "watt_threads",
      "ai_interactions",
      "ai_usage_log",
      "build_journal_entries",
      "build_photos",
      "soc_history",
      "monitoring_readings",
      "monitoring_connections",
      "trip_journal_entries",
      "trip_stops",
      "trips",
      "saved_campsites",
      "campsite_reports",
      "adventure_pins",
      "community_answers",
      "community_questions",
      "community_posts",
      "community_post_comments",
      "community_post_reactions",
      "community_points",
      "community_notifications",
      "community_subscriptions",
      "experience_reports",
      "marketplace_listings",
      "marketplace_messages",
      "marketplace_offers",
      "marketplace_reviews",
      "marketplace_transactions",
      "marketplace_watchlist",
      "marketplace_saved_searches",
      "learn_notes",
      "section_feedback",
      "usage_logs",
      "usage_events",
      "feedback",
      "bug_reports",
      "support_tickets",
      "saved_quotes",
      "load_profiles",
      "system_loads",
      "component_selections",
      "saved_systems",
      "location_profiles",
      "user_products",
      "user_skill_profiles",
      "user_preferences",
      "onboarding_state",
      "notification_preferences",
      "push_subscriptions",
      "user_blocks",
      "user_connections",
      "message_requests",
      "user_privacy_settings",
      "user_reports",
      "user_security_settings",
      "security_audit_log",
      "login_anomalies",
      "watt_memory",
      "health_score_history",
      "referral_conversions",
      "subscription_events",
    ];

    const errors: string[] = [];
    for (const table of tablesToDelete) {
      try {
        await adminClient.from(table).delete().eq("user_id", userId);
      } catch (e) {
        // Non-fatal — some tables may not have user_id column
        errors.push(`${table}: ${String(e)}`);
      }
    }

    // Delete the auth user (this also deletes the profile via cascade)
    const { error: deleteError } = await adminClient.auth.admin.deleteUser(userId);
    if (deleteError) {
      return new Response(JSON.stringify({ error: `Failed to delete auth user: ${deleteError.message}` }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({
      success: true,
      message: "All user data has been permanently deleted.",
      tablesProcessed: tablesToDelete.length,
      nonFatalErrors: errors.length,
    }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });

  } catch (err) {
    console.error("Delete user data error:", err);
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
