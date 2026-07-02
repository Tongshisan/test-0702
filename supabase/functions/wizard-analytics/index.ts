import { createClient } from "npm:@supabase/supabase-js@2.38.5";

Deno.serve(async (req) => {
  const origin = req.headers.get("origin") ?? "*";
  const corsHeaders = {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
  };

  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const { events, startedAt, completedAt, totalDurationMs, droppedOffAt, dropOffStep } = await req.json();

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (supabaseUrl && supabaseServiceKey) {
      const supabase = createClient(supabaseUrl, supabaseServiceKey);

      const sessionId = events?.[0]?.sessionId || `wiz_${Date.now()}`;

      const stepDurations: Record<string, number> = {};
      const selections: string[] = [];
      let completed = false;

      events?.forEach((e: any) => {
        if (e.type === "step_exit" && e.step && typeof e.value === "number") {
          stepDurations[e.step] = (stepDurations[e.step] || 0) + e.value;
        }
        if (e.type === "selection" && e.value) selections.push(String(e.value));
        if (e.type === "complete") completed = true;
      });

      await supabase.from("wizard_analytics").insert({
        session_id: sessionId,
        started_at: startedAt ? new Date(startedAt).toISOString() : new Date().toISOString(),
        completed_at: completedAt ? new Date(completedAt).toISOString() : null,
        total_duration_ms: totalDurationMs || 0,
        dropped_off_at: droppedOffAt || null,
        drop_off_step: dropOffStep || null,
        step_count: Object.keys(stepDurations).length,
        step_durations: stepDurations,
        selections: selections,
        completed,
        raw_events: events || [],
      });
    }

    return new Response(JSON.stringify({ ok: true }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
