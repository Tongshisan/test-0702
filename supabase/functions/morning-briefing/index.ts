import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { z } from "https://esm.sh/zod@3.23.8";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const CLAUDE_MODEL = "claude-haiku-4-5-2";
const CLAUDE_FALLBACK = "claude-haiku-4-5-2";

function toNum(val: unknown): number | null {
  if (val === null || val === undefined) return null;
  if (typeof val === "number") return val;
  if (typeof val === "string") { const n = parseFloat(val); return Number.isNaN(n) ? null : n; }
  return null;
}

function toBool(val: unknown): boolean {
  if (typeof val === "boolean") return val;
  if (typeof val === "string") return val === "true" || val === "1";
  return false;
}

const SolarArraySchema = z.object({
  name: z.string().optional().default("Solar array"),
  watts: z.number().optional().default(0),
  mountType: z.string().optional().default("standoff-brackets"),
  tilt: z.number().nullable().optional(),
  azimuth: z.number().nullable().optional(),
  isFixed: z.boolean().optional().default(true),
  isPortable: z.boolean().optional().default(false),
  isBlanket: z.boolean().optional().default(false),
}).passthrough();

const HourlySlotSchema = z.object({
  hour: z.number(),
  sunElevation: z.number().optional(),
  sunAzimuth: z.number().optional(),
  cloudCover: z.number().optional(),
  poa: z.number().optional(),
  productionWh: z.number().optional(),
}).passthrough();

const PayloadSchema = z.object({
  greeting: z.string().optional().default("Good morning"),
  systemName: z.string().optional().default("your rig"),
  systemType: z.string().optional().default("van"),
  voltage: z.union([z.number(), z.string()]).optional().default(12),
  location: z.string().nullable().optional(),
  country: z.string().nullable().optional(),
  avgSunHours: z.union([z.number(), z.string()]).nullable().optional(),
  currentSoc: z.union([z.number(), z.string()]).nullable().optional(),
  endOfDaySocProjected: z.union([z.number(), z.string()]).nullable().optional(),
  dailyYieldWh: z.union([z.number(), z.string()]).nullable().optional(),
  dailyLoadWh: z.union([z.number(), z.string()]).nullable().optional(),
  netDailyWh: z.union([z.number(), z.string()]).optional().default(0),
  batteryAh: z.union([z.number(), z.string()]).nullable().optional(),
  batteryWh: z.union([z.number(), z.string()]).nullable().optional(),
  batteryChemistry: z.string().nullable().optional(),
  panelWatts: z.union([z.number(), z.string()]).nullable().optional(),
  hasPanels: z.boolean().optional().default(false),
  hasBattery: z.boolean().optional().default(false),
  hasLoads: z.boolean().optional().default(false),
  mood: z.string().optional().default("neutral"),
  moodLabel: z.string().nullable().optional(),
  moodToneInstruction: z.string().nullable().optional(),
  struggleReason: z.string().nullable().optional(),
  portableDeployed: z.boolean().optional().default(false),
  droveToday: z.boolean().optional().default(false),
  shorePower: z.boolean().optional().default(false),
  optimalTilt: z.union([z.number(), z.string()]).nullable().optional(),
  optimalAzimuth: z.union([z.number(), z.string()]).nullable().optional(),
  incompleteProfile: z.boolean().optional().default(false),
  missingItems: z.array(z.string()).nullable().optional().default([]),
  arrivedAt: z.string().nullable().optional(),
  isFirstCheckIn: z.boolean().nullable().optional().default(false),
  liveMonitoring: z.object({
    provider: z.string(), soc: z.union([z.number(), z.string()]).nullable(),
    pvPower: z.union([z.number(), z.string()]).nullable(), dailyYield: z.union([z.number(), z.string()]).nullable(),
    batteryVoltage: z.union([z.number(), z.string()]).nullable(), chargeState: z.string().nullable(), isLive: z.boolean(),
  }).nullable().optional(),
  solarArrays: z.array(SolarArraySchema).nullable().optional(),
  tomorrowHourly: z.array(HourlySlotSchema).nullable().optional(),
  fixedRoofDailyWh: z.union([z.number(), z.string()]).nullable().optional(),
}).passthrough();

function azToLabel(az: number): string {
  const dirs: Array<[number, string]> = [[0,"N"],[45,"NE"],[90,"E"],[135,"SE"],[180,"S"],[225,"SW"],[270,"W"],[315,"NW"],[360,"N"]];
  let best = dirs[0]; let minDist = Infinity;
  for (const [d, l] of dirs) { const dist = Math.abs(az - d); if (dist < minDist) { minDist = dist; best = [d, l]; } }
  return best[1];
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const rawBody = await req.json();
    const parsed = PayloadSchema.safeParse(rawBody);
    if (!parsed.success) return new Response(JSON.stringify({ briefing: null, error: "Invalid payload" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    const p = parsed.data;
    const voltage = toNum(p.voltage) ?? 12;
    const avgSunHours = toNum(p.avgSunHours);
    const currentSoc = toNum(p.currentSoc);
    const endOfDaySocProjected = toNum(p.endOfDaySocProjected);
    const dailyYieldWh = toNum(p.dailyYieldWh);
    const dailyLoadWh = toNum(p.dailyLoadWh);
    const netDailyWh = toNum(p.netDailyWh) ?? 0;
    const batteryAh = toNum(p.batteryAh);
    const batteryWh = toNum(p.batteryWh);
    const panelWatts = toNum(p.panelWatts);
    const optimalTilt = toNum(p.optimalTilt);
    const optimalAzimuth = toNum(p.optimalAzimuth);
    const liveMonitoring = p.liveMonitoring ? { provider: p.liveMonitoring.provider, soc: toNum(p.liveMonitoring.soc), pvPower: toNum(p.liveMonitoring.pvPower), dailyYield: toNum(p.liveMonitoring.dailyYield), batteryVoltage: toNum(p.liveMonitoring.batteryVoltage), chargeState: p.liveMonitoring.chargeState, isLive: toBool(p.liveMonitoring.isLive) } : null;
    const { greeting, systemName, systemType, location, country, batteryChemistry, hasPanels, hasBattery, hasLoads, mood, moodLabel, moodToneInstruction, struggleReason, portableDeployed, droveToday, shorePower, incompleteProfile, missingItems, arrivedAt, isFirstCheckIn, solarArrays, tomorrowHourly, fixedRoofDailyWh } = p;
    const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
    if (!apiKey) throw new Error("ANTHROPIC_API_KEY not set");
    const isArrival = !!arrivedAt;
    const isFirstTime = !!isFirstCheckIn;
    let toneInstruction = moodToneInstruction ?? "calm and practical";
    if (isArrival) toneInstruction = "warm, welcoming and excited";
    if (isFirstTime && incompleteProfile) toneInstruction = "warm, encouraging and onboarding";
    let liveContext = "";
    if (liveMonitoring && liveMonitoring.soc !== null) {
      const providerLabel = liveMonitoring.provider === "victron_vrm" ? "Victron VRM" : liveMonitoring.provider === "renogy_one" ? "Renogy ONE" : "Live monitoring";
      liveContext = `\nLIVE MONITORING DATA (from ${providerLabel}):\n  Current SOC: ${liveMonitoring.soc}%\n  Solar input: ${liveMonitoring.pvPower !== null ? `${Math.round(liveMonitoring.pvPower)}W` : "n/a"}\n  Daily yield so far: ${liveMonitoring.dailyYield !== null ? `${(liveMonitoring.dailyYield / 1000).toFixed(2)}kWh` : "n/a"}\n  Battery voltage: ${liveMonitoring.batteryVoltage !== null ? `${liveMonitoring.batteryVoltage.toFixed(1)}V` : "n/a"}\n  Charge state: ${liveMonitoring.chargeState ?? "n/a"}\n  Data freshness: ${liveMonitoring.isLive ? "live (< 15 min old)" : "stale (> 15 min old)"}\nUse these real numbers in your response.`;
    }
    let positioningModule = "";
    let positioningUserData = "";
    if (solarArrays && solarArrays.length > 0 && tomorrowHourly && tomorrowHourly.length > 0) {
      const arrayLines = solarArrays.map((a) => {
        const typeTag = a.isBlanket ? "SOLAR BLANKET" : a.isPortable ? "PORTABLE PANEL" : "FIXED ROOF";
        const mountDesc = a.isBlanket ? "flat on ground" : a.isPortable ? "freestanding" : "permanently mounted";
        return `"${a.name}" — ${a.watts}W ${typeTag}\n  Mount: ${a.mountType} — ${mountDesc}\n  Current: ${a.tilt != null ? `${a.tilt}° tilt` : "flat"}, ${a.azimuth != null ? `${a.azimuth}° (${azToLabel(a.azimuth)})` : "no direction set"}`;
      }).join("\n\n");
      const hourlyLines = tomorrowHourly.filter((h) => (h.sunElevation ?? 0) > 0).map((h) => {
        const elev = h.sunElevation ?? 0; const az = h.sunAzimuth ?? 0; const cloud = h.cloudCover ?? 0; const prod = h.productionWh ?? 0;
        const bar = cloud < 20 ? "SUN" : cloud < 40 ? "MOSTLY" : cloud < 60 ? "PARTLY" : cloud < 80 ? "MOSTLY CLOUDY" : "OVERCAST";
        return `${String(h.hour).padStart(2, "0")}:00 — sun at ${az}° ${azToLabel(az)}, ${elev}° elev, ${bar} cloud ${cloud}%, ~${Math.round(prod)}Wh`;
      }).join("\n");
      let roofSufficiencyNote = "";
      if (fixedRoofDailyWh != null && dailyLoadWh != null) {
        const fixedRoofWh = toNum(fixedRoofDailyWh) ?? 0;
        const loadWh = dailyLoadWh;
        if (fixedRoofWh >= loadWh * 1.1) roofSufficiencyNote = `\nCRITICAL: Fixed roof panels produce ~${Math.round(fixedRoofWh)}Wh — MORE than daily load ~${Math.round(loadWh)}Wh. DO NOT recommend deploying portable panels.\n`;
        else if (fixedRoofWh >= loadWh * 0.7) roofSufficiencyNote = `\nNOTE: Fixed roof ~${Math.round(fixedRoofWh)}Wh vs ~${Math.round(loadWh)}Wh load. Gap of ~${Math.round(loadWh - fixedRoofWh)}Wh.\n`;
      }
      positioningModule = `\nSOLAR POSITIONING ADVISOR MODULE:\nGive tactical positioning advice for maximum charge. 2-3 sentences total across all arrays. Be concise. Use degrees.\n${roofSufficiencyNote}`;
      positioningUserData = `\nSOLAR ARRAYS:\n${arrayLines}\n\nHOURLY FORECAST:\n${hourlyLines}\nDaily load: ${dailyLoadWh ?? "unknown"}Wh\n${batteryWh != null ? `Battery: ${Math.round(batteryWh)}Wh` : ""}\nWrite positioning advice (2-3 sentences):`;
    }
    const systemPrompt = `You are an expert off-grid solar advisor giving a daily briefing.\nTONE: ${toneInstruction}\n${liveContext}\n${positioningModule}\nRULES: Write 2-3 sentences. Be specific with numbers. Give ONE clear action. No markdown.`;
    const userPrompt = `\n${greeting}! System: ${systemName} (${systemType}, ${voltage}V)\nLocation: ${location ?? "unknown"}${country ? `, ${country}` : ""}\nSun hours: ${avgSunHours ?? "unknown"}h/day\nBattery: ${hasBattery ? `${batteryAh ?? "?"}Ah ${batteryChemistry ?? ""}` : "not configured"}\nSolar: ${hasPanels ? `${panelWatts ?? "?"}W total` : "not configured"}\nLoads: ${hasLoads ? `${dailyLoadWh ?? "?"}Wh` : "not configured"}\nSOC: ${currentSoc ?? "?"}%\nProjected EOD SOC: ${endOfDaySocProjected ?? "?"}%\nYield: ${dailyYieldWh ?? "?"}Wh\nNet: ${netDailyWh >= 0 ? "+" : ""}${netDailyWh}Wh\nMood: ${moodLabel ?? mood}${struggleReason ? ` (${struggleReason})` : ""}\nPortable deployed: ${portableDeployed ? "yes" : "no"}\nDrove today: ${droveToday ? "yes" : "no"}\nShore: ${shorePower ? "yes" : "no"}\n${isFirstTime ? "IMPORTANT: First ever check-in — welcome them!\n" : ""}${isArrival ? `IMPORTANT: Just arrived at: ${arrivedAt}\n` : ""}${positioningUserData ? `\n${positioningUserData}` : ""}\nWrite the briefing (2-3 sentences):`;

    for (const model of [CLAUDE_MODEL, CLAUDE_FALLBACK]) {
      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST", headers: { "Content-Type": "application/json", "x-api-key": apiKey, "anthropic-version": "2023-06-01" },
        body: JSON.stringify({ model, max_tokens: 400, system: systemPrompt, messages: [{ role: "user", content: userPrompt }] }),
      });
      if (!response.ok) {
        const err = await response.text();
        const isRetryable = response.status === 404 || response.status === 529 || err.includes("overloaded");
        if (isRetryable && model !== CLAUDE_FALLBACK) { console.warn(`morning-briefing: ${model} unavailable, trying fallback`); continue; }
        throw new Error(`Claude API error: ${response.status}`);
      }
      const data = await response.json();
      const briefing = data.content?.[0]?.text?.trim() ?? null;
      return new Response(JSON.stringify({ briefing }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    throw new Error("All models failed");
  } catch (err) {
    return new Response(JSON.stringify({ briefing: null, error: String(err) }), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
