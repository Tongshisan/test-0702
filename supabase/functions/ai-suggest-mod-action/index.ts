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

    const { alert_id, alert_type, user_id, evidence } = await req.json();

    // Gather user history for context
    const { data: userProfile } = await supabase
      .from("profiles")
      .select("display_name, role, community_points_total, created_at")
      .eq("id", user_id)
      .maybeSingle();

    const { data: recentReports } = await supabase
      .from("user_reports")
      .select("reason, created_at")
      .eq("reported_id", user_id)
      .gte("created_at", new Date(Date.now() - 30 * 86400000).toISOString())
      .order("created_at", { ascending: false })
      .limit(10);

    const { data: recentBlocks } = await supabase
      .from("user_blocks")
      .select("created_at")
      .eq("blocked_id", user_id)
      .gte("created_at", new Date(Date.now() - 7 * 86400000).toISOString())
      .order("created_at", { ascending: false });

    const { data: heldMessages } = await supabase
      .from("held_messages")
      .select("hold_reason, created_at")
      .eq("sender_id", user_id)
      .eq("status", "held")
      .order("created_at", { ascending: false })
      .limit(5);

    // Calculate risk score
    let riskScore = 0;
    const factors = [];

    // Account age factor
    const accountAgeDays = userProfile?.created_at
      ? Math.floor((Date.now() - new Date(userProfile.created_at).getTime()) / 86400000)
      : 0;
    if (accountAgeDays < 7) {
      riskScore += 15;
      factors.push("Account less than 7 days old");
    }

    // Report volume factor
    const reportCount = recentReports?.length ?? 0;
    if (reportCount >= 5) {
      riskScore += 30;
      factors.push(`${reportCount} reports in last 30 days`);
    } else if (reportCount >= 2) {
      riskScore += 15;
      factors.push(`${reportCount} reports in last 30 days`);
    }

    // Block volume factor
    const blockCount = recentBlocks?.length ?? 0;
    if (blockCount >= 5) {
      riskScore += 25;
      factors.push(`Blocked by ${blockCount} users in last 7 days`);
    } else if (blockCount >= 2) {
      riskScore += 10;
      factors.push(`Blocked by ${blockCount} users in last 7 days`);
    }

    // Held messages factor
    const heldCount = heldMessages?.length ?? 0;
    if (heldCount >= 3) {
      riskScore += 20;
      factors.push(`${heldCount} messages flagged by content scanning`);
    } else if (heldCount >= 1) {
      riskScore += 8;
      factors.push(`${heldCount} messages flagged by content scanning`);
    }

    // Alert type factor
    if (alert_type === "mass_messaging") {
      riskScore += 10;
      factors.push("Mass messaging pattern detected");
    } else if (alert_type === "impersonation") {
      riskScore += 20;
      factors.push("Possible impersonation attempt");
    } else if (alert_type === "mass_blocks") {
      riskScore += 15;
      factors.push("Multiple users blocked this account rapidly");
    }

    // Reputation factor (inverse)
    const repPoints = userProfile?.community_points_total ?? 0;
    if (repPoints < 10 && accountAgeDays > 30) {
      riskScore += 5;
      factors.push("Low community engagement despite account age");
    }

    // Cap at 100
    riskScore = Math.min(100, riskScore);

    // Determine recommendation
    let recommendation = "review";
    let confidence = 0;
    let suggestedAction = "investigate";
    let explanation = "";

    if (riskScore >= 80) {
      recommendation = "ban";
      confidence = Math.min(95, riskScore);
      suggestedAction = "ban";
      explanation = `High-risk account (${riskScore}/100). ${factors.slice(0, 3).join("; ")}. Strong pattern of harmful behavior detected.`;
    } else if (riskScore >= 60) {
      recommendation = "suspend";
      confidence = Math.min(85, riskScore);
      suggestedAction = "suspend_24h";
      explanation = `Elevated risk (${riskScore}/100). ${factors.slice(0, 3).join("; ")}. Recommend temporary suspension pending investigation.`;
    } else if (riskScore >= 40) {
      recommendation = "mute";
      confidence = Math.min(75, riskScore);
      suggestedAction = "mute_7d";
      explanation = `Moderate risk (${riskScore}/100). ${factors.slice(0, 2).join("; ")}. Recommend muting to prevent further issues.`;
    } else if (riskScore >= 20) {
      recommendation = "warn";
      confidence = Math.min(65, riskScore);
      suggestedAction = "warn";
      explanation = `Low-moderate risk (${riskScore}/100). ${factors[0] || "Some concerning signals"}. Recommend warning and monitoring.`;
    } else {
      recommendation = "dismiss";
      confidence = Math.max(30, 100 - riskScore);
      suggestedAction = "dismiss";
      explanation = `Low risk (${riskScore}/100). ${factors[0] || "No significant patterns detected"}. Likely false positive or minor issue.`;
    }

    // Store the suggestion
    await supabase.from("safety_alert_suggestions").insert({
      alert_id,
      user_id,
      risk_score: riskScore,
      confidence,
      recommendation,
      suggested_action: suggestedAction,
      explanation,
      factors,
      created_at: new Date().toISOString(),
    });

    return new Response(
      JSON.stringify({
        risk_score: riskScore,
        confidence,
        recommendation,
        suggested_action: suggestedAction,
        explanation,
        factors,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});