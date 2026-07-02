import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const { year, month } = await req.json();
    const targetYear = year || new Date().getFullYear();
    const targetMonth = month || new Date().getMonth() + 1;

    const startDate = new Date(targetYear, targetMonth - 1, 1).toISOString();
    const endDate = new Date(targetYear, targetMonth, 0).toISOString();

    // Count reports submitted
    const { count: reportsSubmitted } = await supabase
      .from("user_reports")
      .select("id", { count: "exact", head: true })
      .gte("created_at", startDate)
      .lte("created_at", endDate);

    // Count warnings issued
    const { count: warningsIssued } = await supabase
      .from("community_warning_actions")
      .select("id", { count: "exact", head: true })
      .gte("created_at", startDate)
      .lte("created_at", endDate);

    // Count mutes
    const { count: mutesIssued } = await supabase
      .from("community_warning_actions")
      .select("id", { count: "exact", head: true })
      .eq("action_type", "mute")
      .gte("created_at", startDate)
      .lte("created_at", endDate);

    // Count bans
    const { count: bansIssued } = await supabase
      .from("community_warning_actions")
      .select("id", { count: "exact", head: true })
      .eq("action_type", "ban")
      .gte("created_at", startDate)
      .lte("created_at", endDate);

    // Count appeals submitted
    const { count: appealsSubmitted } = await supabase
      .from("connection_audit_log")
      .select("id", { count: "exact", head: true })
      .eq("action", "appeal")
      .gte("created_at", startDate)
      .lte("created_at", endDate);

    // Count appeals granted
    const { count: appealsGranted } = await supabase
      .from("connection_audit_log")
      .select("id", { count: "exact", head: true })
      .eq("action", "appeal_granted")
      .gte("created_at", startDate)
      .lte("created_at", endDate);

    // Count content flagged
    const { count: contentFlagged } = await supabase
      .from("community_flags")
      .select("id", { count: "exact", head: true })
      .gte("created_at", startDate)
      .lte("created_at", endDate);

    // Count held messages
    const { count: heldMessages } = await supabase
      .from("held_messages")
      .select("id", { count: "exact", head: true })
      .gte("created_at", startDate)
      .lte("created_at", endDate);

    // Count safety mode activations
    const { count: safetyModeActivations } = await supabase
      .from("safety_mode_log")
      .select("id", { count: "exact", head: true })
      .gte("created_at", startDate)
      .lte("created_at", endDate);

    // Count new user signups
    const { count: newUsers } = await supabase
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .gte("created_at", startDate)
      .lte("created_at", endDate);

    // Count active users (logged in during period)
    const { count: activeUsers } = await supabase
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .gte("last_login_at", startDate)
      .lte("last_login_at", endDate);

    // AI suggestion stats
    const { count: aiSuggestions } = await supabase
      .from("safety_alert_suggestions")
      .select("id", { count: "exact", head: true })
      .gte("created_at", startDate)
      .lte("created_at", endDate);

    const { count: aiAccepted } = await supabase
      .from("safety_alert_suggestions")
      .select("id", { count: "exact", head: true })
      .eq("mod_decision", "accepted")
      .gte("created_at", startDate)
      .lte("created_at", endDate);

    const report = {
      period: `${targetYear}-${String(targetMonth).padStart(2, "0")}`,
      generated_at: new Date().toISOString(),
      stats: {
        reports_submitted: reportsSubmitted ?? 0,
        warnings_issued: warningsIssued ?? 0,
        mutes_issued: mutesIssued ?? 0,
        bans_issued: bansIssued ?? 0,
        appeals_submitted: appealsSubmitted ?? 0,
        appeals_granted: appealsGranted ?? 0,
        content_flagged: contentFlagged ?? 0,
        held_messages: heldMessages ?? 0,
        safety_mode_activations: safetyModeActivations ?? 0,
        new_users: newUsers ?? 0,
        active_users: activeUsers ?? 0,
        ai_suggestions: aiSuggestions ?? 0,
        ai_accepted: aiAccepted ?? 0,
      },
    };

    return new Response(JSON.stringify(report), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});