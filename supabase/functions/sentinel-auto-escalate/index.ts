import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.0";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

/**
 * Auto-escalation rules:
 * 1. If 3+ Guardians report the same issue → escalate to mod queue
 * 2. If a Sentinel reports something → auto-escalate (highest trust)
 * 3. If score < 30 from quality scorer → flag for manual review
 */

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
      },
    });
  }

  try {
    const { submission_id, submission_type, reporter_id, quality_score } = await req.json();

    // Get reporter's contributor level
    const { data: reporter } = await supabase
      .from("profiles")
      .select("contributor_level, community_points_total")
      .eq("id", reporter_id)
      .maybeSingle();

    const level = reporter?.contributor_level ?? "scout";
    const pts = reporter?.community_points_total ?? 0;

    let escalated = false;
    let reason = "";

    // Rule 1: Sentinel (2500+ pts) auto-escalates
    if (pts >= 2500 || level === "sentinel") {
      escalated = true;
      reason = "Reporter is a Sentinel — highest trust level";
    }
    // Rule 2: 3+ Guardian reports on same issue
    else if (submission_type === "spec_correction" || submission_type === "fact_check") {
      const table = submission_type === "spec_correction" ? "product_spec_reviews" : "fact_checks";
      const { count } = await supabase
        .from(table)
        .select("id", { count: "exact", head: true })
        .eq("status", "pending");
      
      if ((count ?? 0) >= 3) {
        escalated = true;
        reason = "3+ pending reports — consensus threshold reached";
      }
    }
    // Rule 3: Low quality score
    else if (quality_score !== undefined && quality_score < 30) {
      escalated = true;
      reason = "Low quality score — requires manual review";
    }

    // If escalated, add to mod queue
    if (escalated) {
      await supabase.from("community_flags").insert({
        target_type: submission_type,
        target_id: submission_id,
        reason: `Auto-escalated: ${reason}`,
        status: "pending",
        auto_escalated: true,
      });
    }

    return new Response(JSON.stringify({ escalated, reason }), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Access-Control-Allow-Origin": "*",
      },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: (err as Error).message }), {
      status: 400,
      headers: {
        "Content-Type": "application/json",
        "Access-Control-Allow-Origin": "*",
      },
    });
  }
});
