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

    const { user_id } = await req.json();
    if (!user_id) {
      return new Response(JSON.stringify({ error: "Missing user_id" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Gather signals for prediction
    const signals = [];
    let riskScore = 0;

    // 1. Recent profile views (unusual attention)
    const { data: profileViews } = await supabase
      .from("community_rigs")
      .select("view_count")
      .eq("user_id", user_id)
      .maybeSingle();

    const viewCount = profileViews?.view_count ?? 0;
    if (viewCount > 100) {
      riskScore += 10;
      signals.push("High profile visibility — lots of attention");
    }

    // 2. Recent messages received (volume)
    const weekAgo = new Date(Date.now() - 7 * 86400000).toISOString();
    const { data: receivedMessages } = await supabase
      .from("chat_messages")
      .select("id, sender_id, created_at")
      .eq("receiver_id", user_id)
      .gte("created_at", weekAgo);

    const uniqueSenders = new Set(receivedMessages?.map((m) => m.sender_id) || []);
    const messageCount = receivedMessages?.length ?? 0;

    if (messageCount > 20 && uniqueSenders.size > 5) {
      riskScore += 15;
      signals.push("Receiving many messages from multiple users");
    }

    // 3. Reply rate (low reply rate = potential harassment target)
    const { data: sentMessages } = await supabase
      .from("chat_messages")
      .select("id")
      .eq("sender_id", user_id)
      .gte("created_at", weekAgo);

    const replyRate = messageCount > 0 ? (sentMessages?.length ?? 0) / messageCount : 0;
    if (replyRate < 0.2 && messageCount > 10) {
      riskScore += 20;
      signals.push("Low reply rate — not engaging with incoming messages");
    }

    // 4. Recent blocks received
    const { data: blocksReceived } = await supabase
      .from("user_blocks")
      .select("created_at")
      .eq("blocked_id", user_id)
      .gte("created_at", weekAgo);

    if ((blocksReceived?.length ?? 0) > 0) {
      riskScore += 15;
      signals.push("Recently blocked by other users");
    }

    // 5. Reports received
    const { data: reportsReceived } = await supabase
      .from("user_reports")
      .select("created_at")
      .eq("reported_user_id", user_id)
      .gte("created_at", weekAgo);

    if ((reportsReceived?.length ?? 0) > 0) {
      riskScore += 20;
      signals.push("Recently reported by other users");
    }

    // 6. Account age (new accounts are more vulnerable)
    const { data: userProfile } = await supabase
      .from("profiles")
      .select("created_at, community_points_total")
      .eq("id", user_id)
      .maybeSingle();

    const accountAgeDays = userProfile?.created_at
      ? Math.floor((Date.now() - new Date(userProfile.created_at).getTime()) / 86400000)
      : 0;

    if (accountAgeDays < 14) {
      riskScore += 10;
      signals.push("New account — still building trust");
    }

    // 7. Low reputation
    const repPoints = userProfile?.community_points_total ?? 0;
    if (repPoints < 20 && accountAgeDays > 30) {
      riskScore += 5;
      signals.push("Low community reputation");
    }

    // 8. Safety mode history
    const { data: safetyModeHistory } = await supabase
      .from("safety_mode_log")
      .select("created_at")
      .eq("user_id", user_id)
      .gte("created_at", weekAgo);

    if ((safetyModeHistory?.length ?? 0) > 0) {
      riskScore += 25;
      signals.push("Activated Safety Mode recently — may indicate ongoing issue");
    }

    // Cap at 100
    riskScore = Math.min(100, riskScore);

    // Determine risk level and recommendation
    let riskLevel = "low";
    let recommendation = "none";
    let nudgeText = "";

    if (riskScore >= 60) {
      riskLevel = "high";
      recommendation = "safety_mode";
      nudgeText = "We've noticed some unusual activity on your profile. Would you like to review your privacy settings or activate Safety Mode?";
    } else if (riskScore >= 40) {
      riskLevel = "medium";
      recommendation = "privacy_review";
      nudgeText = "You're getting more attention than usual. Consider tightening your privacy settings.";
    } else if (riskScore >= 20) {
      riskLevel = "low-medium";
      recommendation = "awareness";
      nudgeText = "Stay safe out there. Remember you can block users or adjust who can message you anytime.";
    }

    // Store prediction
    await supabase.from("predictive_safety_log").insert({
      user_id,
      risk_score: riskScore,
      risk_level: riskLevel,
      signals,
      recommendation,
      nudge_text: nudgeText,
      created_at: new Date().toISOString(),
    });

    return new Response(
      JSON.stringify({
        risk_score: riskScore,
        risk_level: riskLevel,
        signals,
        recommendation,
        nudge_text: nudgeText,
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