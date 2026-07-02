import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const supabase = createClient(supabaseUrl, supabaseServiceKey);

function similarity(a: string, b: string): number {
  const longer = a.length > b.length ? a : b;
  const shorter = a.length > b.length ? b : a;
  if (longer.length === 0) return 1.0;
  const costs = new Array(shorter.length + 1);
  for (let i = 0; i <= shorter.length; i++) costs[i] = i;
  for (let i = 1; i <= longer.length; i++) {
    let nw = costs[0];
    costs[0] = i;
    for (let j = 1; j <= shorter.length; j++) {
      const cj = Math.min(1 + Math.min(costs[j], costs[j - 1]), (longer[i - 1] === shorter[j - 1] ? 0 : 1) + nw);
      nw = costs[j];
      costs[j] = cj;
    }
  }
  return (longer.length - costs[shorter.length]) / longer.length;
}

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
    const { displayName, userId } = await req.json();
    
    if (!displayName || typeof displayName !== "string") {
      return new Response(
        JSON.stringify({ error: "displayName is required" }),
        { status: 400, headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" } }
      );
    }

    const { data: highRepUsers } = await supabase
      .from("profiles")
      .select("id, display_name, community_points_total")
      .gte("community_points_total", 500);

    if (!highRepUsers || highRepUsers.length === 0) {
      return new Response(
        JSON.stringify({ similar: false, similarity: 0, matches: [] }),
        { status: 200, headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" } }
      );
    }

    const matches: { userId: string; displayName: string; similarity: number }[] = [];
    
    for (const repUser of highRepUsers) {
      if (repUser.id === userId) continue;
      const sim = similarity(
        displayName.toLowerCase(),
        (repUser.display_name ?? "").toLowerCase()
      );
      if (sim >= 0.8) {
        matches.push({
          userId: repUser.id,
          displayName: repUser.display_name ?? "",
          similarity: Math.round(sim * 100) / 100,
        });
      }
    }

    if (matches.length > 0 && userId) {
      for (const match of matches) {
        await supabase.from("user_reports").insert({
          reporter_id: userId,
          reported_id: userId,
          reason: "impersonation",
          details: `Auto-detected: "${displayName}" is ${Math.round(match.similarity * 100)}% similar to "${match.displayName}"`,
          status: "pending",
        });
      }
    }

    return new Response(
      JSON.stringify({ similar: matches.length > 0, similarity: matches.length > 0 ? matches[0].similarity : 0, matches }),
      { status: 200, headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" } }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" } }
    );
  }
});
