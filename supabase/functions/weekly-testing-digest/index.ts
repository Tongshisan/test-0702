import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    // Gather stats for the digest
    const [totalRes, passedRes, failedRes, retestRes, untestedRes, bugsRes, critBugsRes, featuresRes] = await Promise.all([
      supabase.from("test_cases").select("id", { count: "exact", head: true }).neq("archived", true),
      supabase.from("test_cases").select("id", { count: "exact", head: true }).eq("status", "passed"),
      supabase.from("test_cases").select("id", { count: "exact", head: true }).eq("status", "failed"),
      supabase.from("test_cases").select("id", { count: "exact", head: true }).eq("status", "needs_retest"),
      supabase.from("test_cases").select("id", { count: "exact", head: true }).eq("status", "untested"),
      supabase.from("bug_reports").select("id", { count: "exact", head: true }).in("status", ["open", "investigating"]),
      supabase.from("bug_reports").select("id", { count: "exact", head: true }).eq("priority", "critical").in("status", ["open", "investigating"]),
      supabase.from("feature_status").select("id", { count: "exact", head: true }).in("test_status", ["untested", "needs_retest"]),
    ]);

    const total = totalRes.count ?? 0;
    const passed = passedRes.count ?? 0;
    const failed = failedRes.count ?? 0;
    const passRate = (passed + failed) > 0 ? Math.round((passed / (passed + failed)) * 100) : 0;
    const coverage = total > 0 ? Math.round(((passed + failed) / total) * 100) : 0;

    // Top testers this week
    const weekAgo = new Date(Date.now() - 7 * 86400000).toISOString();
    const { data: testerData } = await supabase
      .from("test_result_history")
      .select("tester_name, result")
      .gte("created_at", weekAgo);

    const tMap = new Map<string, number>();
    (testerData ?? []).forEach((r: { tester_name: string | null; result: string }) => {
      const name = r.tester_name ?? "Unknown";
      tMap.set(name, (tMap.get(name) ?? 0) + 1);
    });
    const topTesters = [...tMap.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([name, count]) => `  • ${name}: ${count} tests`);

    const date = new Date().toLocaleDateString("en-AU", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

    const digestText = [
      `📋 Weekly Testing Digest — ${date}`,
      ``,
      `Test Suite Status:`,
      `  Total cases: ${total}`,
      `  ✅ Passed: ${passed} (${passRate}% pass rate)`,
      `  ❌ Failed: ${failed}`,
      `  🔄 Needs Retest: ${retestRes.count ?? 0}`,
      `  ⏳ Untested: ${untestedRes.count ?? 0}`,
      `  📊 Coverage: ${coverage}% tested`,
      ``,
      `Bug Reports:`,
      `  Open bugs: ${bugsRes.count ?? 0}`,
      ...(critBugsRes.count ? [`  ⚠️ Critical open: ${critBugsRes.count}`] : [`  ✅ No critical bugs`]),
      ``,
      `Features needing test: ${featuresRes.count ?? 0}`,
      ``,
      topTesters.length > 0 ? `Top testers this week:\n${topTesters.join("\n")}` : `No test results recorded this week.`,
    ].join("\n");

    // Get admin emails to notify
    const { data: admins } = await supabase
      .from("profiles")
      .select("id, email")
      .eq("role", "admin");

    // Insert digest as community notification for each admin
    const now = new Date().toISOString();
    const notifications = (admins ?? []).map((admin: { id: string; email: string }) => ({
      user_id: admin.id,
      type: "weekly_digest",
      title: `Weekly Testing Digest — ${new Date().toLocaleDateString("en-AU", { day: "numeric", month: "short" })}`,
      body: `Pass rate: ${passRate}% · ${failed} failing · ${bugsRes.count ?? 0} open bugs`,
      link: "/testing",
      is_read: false,
      created_at: now,
    }));

    if (notifications.length > 0) {
      await supabase.from("community_notifications").insert(notifications);
    }

    return new Response(JSON.stringify({
      ok: true,
      digest: digestText,
      admins_notified: notifications.length,
      stats: { total, passed, failed, passRate, coverage },
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
