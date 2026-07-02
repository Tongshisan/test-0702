import Anthropic from "npm:@anthropic-ai/sdk@0.24.3";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const CLAUDE_MODEL = "claude-haiku-4-5-2";
const CLAUDE_FALLBACK = "claude-haiku-4-5-2";

async function callClaude(
  client: Anthropic,
  params: Omit<Parameters<Anthropic["messages"]["create"]>[0], "model">
): Promise<Awaited<ReturnType<Anthropic["messages"]["create"]>>> {
  for (const model of [CLAUDE_MODEL, CLAUDE_FALLBACK]) {
    try {
      const result = await client.messages.create({ ...params, model });
      if (model === CLAUDE_FALLBACK) console.warn(`[diagnose-build] Fell back to ${model}`);
      return result;
    } catch (err) {
      const msg = String(err);
      const isRetryable = msg.includes("404") || msg.includes("not_found") || msg.includes("overloaded") || msg.includes("529");
      if (isRetryable && model !== CLAUDE_FALLBACK) { console.warn(`[diagnose-build] ${model} unavailable, trying fallback`); continue; }
      throw err;
    }
  }
  throw new Error("All Claude models failed");
}

function describeComponents(snapshot: Record<string, unknown> | null): {
  battery: string; panels: string; mppt: string; inverter: string; dcdc: string;
} {
  const ai = (snapshot as any)?.atomicInventory;
  const ec = (snapshot as any)?.existingComponents ?? {};
  const voltage = (snapshot as any)?.voltage ?? 12;
  let battery = "not configured";
  if (ai?.batteries?.length > 0) {
    const totalAh = ai.batteries.reduce((s: number, b: any) => s + b.nominalAh * (b.parallelCount ?? 1), 0);
    const chem = (ai.batteries[0]?.chemistry ?? "lifepo4").toUpperCase();
    battery = `${totalAh}Ah ${chem} @ ${voltage}V`;
  } else if (ec.battery) battery = `${ec.battery.ah * ec.battery.qty}Ah ${ec.battery.chemistry?.toUpperCase()} @ ${voltage}V`;
  let panels = "not configured";
  if (ai?.solarArrays?.length > 0) {
    const activeArrays = ai.solarArrays.filter((a: any) => a.isActive !== false);
    const totalW = activeArrays.reduce((s: number, a: any) => s + a.wattsPerPanel * a.qty, 0);
    const totalQty = activeArrays.reduce((s: number, a: any) => s + a.qty, 0);
    panels = `${totalQty}x panels = ${totalW}W total`;
  } else if (ec.panels) panels = `${ec.panels.qty}x ${ec.panels.watts}W = ${ec.panels.watts * ec.panels.qty}W total`;
  let mppt = "not configured";
  if (ai?.chargeControllers?.length > 0) {
    const activeCtrls = ai.chargeControllers.filter((c: any) => c.isActive !== false);
    const totalA = activeCtrls.reduce((s: number, c: any) => s + c.maxChargeA, 0);
    mppt = `${totalA}A charge controller(s)`;
  } else if (ec.mppt) mppt = `${ec.mppt.maxChargeA}A MPPT`;
  let inverter = "not configured";
  if (ai?.inverters?.length > 0) {
    const inv = ai.inverters[0];
    inverter = `${inv.continuousW}W ${inv.inverterType === "inverter_charger" || inv.hasCharger ? "inverter-charger" : "inverter"}`;
  } else if (ec.inverter) inverter = `${ec.inverter.watts}W ${ec.inverter.type}`;
  let dcdc = "not configured";
  if (ai?.dcdcChargers?.length > 0) {
    const totalA = ai.dcdcChargers.reduce((s: number, d: any) => s + d.outputA, 0);
    dcdc = `${totalA}A DC-DC`;
  } else if (ec.dcdc) dcdc = `${ec.dcdc.outputA}A DC-DC`;
  return { battery, panels, mppt, inverter, dcdc };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const { systemSnapshot, locationSnapshot, loadSnapshot, healthScore, compatFlags } = await req.json();
    const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
    if (!apiKey) return new Response(JSON.stringify({ error: "AI unavailable" }), { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    const client = new Anthropic({ apiKey });
    const { battery, panels, mppt, inverter, dcdc } = describeComponents(systemSnapshot);
    const location = locationSnapshot ? `${locationSnapshot.locationName || "unknown"} — ${locationSnapshot.avgSunHours}h/day avg sun` : "no location";
    const loads = loadSnapshot ? `${Math.round(loadSnapshot.totalWh)}Wh/day` : "no loads";
    const compatSummary = compatFlags ? Object.entries(compatFlags).map(([k, v]: [string, any]) => `${k}: ${v.status} — ${v.message}`).join("\n") : "not calculated";
    const prompt = `Diagnose this off-grid solar system.\nSYSTEM: ${systemSnapshot?.name || "unnamed"} (${systemSnapshot?.type} · ${systemSnapshot?.voltage}V)\nBATTERY: ${battery}\nPANELS: ${panels}\nMPPT: ${mppt}\nINVERTER: ${inverter}\nDC-DC: ${dcdc}\nLOCATION: ${location}\nDAILY LOADS: ${loads}\nHEALTH SCORE: ${healthScore ?? "?"}/100\nCOMPATIBILITY: ${compatSummary}\n\nReturn JSON with: summary, score, working[], attention[], nextSteps[], insight. Be specific with their numbers.`;
    const message = await callClaude(client, { max_tokens: 1200, messages: [{ role: "user", content: prompt }] });
    const content = message.content[0];
    if (content.type !== "text") throw new Error("Unexpected response type");
    let parsed;
    try { parsed = JSON.parse(content.text.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim()); } catch { parsed = { summary: "Unable to parse diagnosis.", score: healthScore ?? 50, working: [], attention: [], nextSteps: [], insight: null }; }
    return new Response(JSON.stringify(parsed), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (err) { return new Response(JSON.stringify({ error: String(err) }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }); }
});
