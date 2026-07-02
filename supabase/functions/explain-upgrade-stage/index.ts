import Anthropic from "npm:@anthropic-ai/sdk@0.24.3";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const CLAUDE_MODEL = "claude-haiku-4-5-2";

function describeEquipment(system: Record<string, unknown> | null): string {
  const ai = (system as any)?.atomicInventory;
  const ec = (system as any)?.existingComponents ?? {};
  const parts: string[] = [];
  if (ai?.batteries?.length > 0) {
    const totalAh = ai.batteries.reduce((s: number, b: any) => s + b.nominalAh * (b.parallelCount ?? 1), 0);
    const chem = ai.batteries[0]?.chemistry ?? "lifepo4";
    parts.push(`${totalAh}Ah ${chem} battery`);
  } else if (ec.battery) parts.push(`${ec.battery.ah * ec.battery.qty}Ah ${ec.battery.chemistry} battery`);
  if (ai?.solarArrays?.length > 0) {
    const totalW = ai.solarArrays.filter((a: any) => a.isActive !== false).reduce((s: number, a: any) => s + a.wattsPerPanel * a.qty, 0);
    parts.push(`${totalW}W solar`);
  } else if (ec.panels) parts.push(`${ec.panels.watts * ec.panels.qty}W solar`);
  if (ai?.chargeControllers?.length > 0) {
    const totalA = ai.chargeControllers.filter((c: any) => c.isActive !== false).reduce((s: number, c: any) => s + c.maxChargeA, 0);
    parts.push(`${totalA}A controller`);
  } else if (ec.mppt) parts.push(`${ec.mppt.maxChargeA}A MPPT`);
  if (ai?.inverters?.length > 0) parts.push(`${ai.inverters[0].continuousW}W inverter`);
  else if (ec.inverter) parts.push(`${ec.inverter.watts}W inverter`);
  if (ai?.dcdcChargers?.length > 0) {
    const totalA = ai.dcdcChargers.reduce((s: number, d: any) => s + d.outputA, 0);
    parts.push(`${totalA}A DC-DC`);
  } else if (ec.dcdc) parts.push(`${ec.dcdc.outputA}A DC-DC`);
  return parts.join(", ") || "no existing equipment";
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const { system, stage, allStages, plannedWh } = await req.json();
    const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
    if (!apiKey) return new Response(JSON.stringify({ rationale: null }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    const client = new Anthropic({ apiKey });
    const currentEquipment = describeEquipment(system);
    const stageItems = (stage?.items || []).map((i: any) => `- ${i.name} (~$${i.estimatedCost})`).join("\n");
    const otherStages = (allStages || []).filter((s: any) => s.stage !== stage?.stage).map((s: any) => `Stage ${s.stage}: ${s.title}`).join(", ");
    const prompt = `Explain why Stage ${stage?.stage} (${stage?.title}) comes at this point. SYSTEM: ${system?.name || "unnamed"} (${system?.type} · ${system?.voltage}V), CURRENT: ${currentEquipment}, DAILY: ${plannedWh ? Math.round(plannedWh) + "Wh/day" : "unknown"}.\nSTAGE:\n${stageItems}\nOTHER STAGES: ${otherStages || "none"}.\nRespond with JSON: {"rationale":"2-3 sentences","unlocks":"phrase"}`;
    const message = await client.messages.create({ model: CLAUDE_MODEL, max_tokens: 300, messages: [{ role: "user", content: prompt }] });
    const content = message.content[0];
    if (content.type !== "text") throw new Error("Unexpected response type");
    let parsed;
    try { parsed = JSON.parse(content.text.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim()); } catch { parsed = { rationale: null, unlocks: null }; }
    return new Response(JSON.stringify(parsed), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (err) {
    return new Response(JSON.stringify({ rationale: null, error: String(err) }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
