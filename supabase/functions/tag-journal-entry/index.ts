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
      if (model === CLAUDE_FALLBACK) console.warn(`[tag-journal-entry] Fell back to ${model}`);
      return result;
    } catch (err) {
      const msg = String(err);
      const isRetryable = msg.includes("404") || msg.includes("not_found") || msg.includes("overloaded") || msg.includes("529");
      if (isRetryable && model !== CLAUDE_FALLBACK) {
        console.warn(`[tag-journal-entry] ${model} unavailable, trying fallback`);
        continue;
      }
      throw err;
    }
  }
  throw new Error("All Claude models failed");
}

const COMPONENT_KEYWORDS: Record<string, string[]> = {
  Battery: ["battery", "batteries", "lifepo4", "agm", "lithium", "bms", "soc", "ah", "amp hour", "cell", "charging", "discharge", "voltage drop"],
  MPPT: ["mppt", "charge controller", "solar charger", "smartsolar", "victron", "renogy mppt", "pwm", "regulator"],
  Inverter: ["inverter", "multiplus", "pure sine", "ac power", "240v", "120v", "shore power", "inverter-charger"],
  Panels: ["panel", "panels", "solar", "pv", "photovoltaic", "watt peak", "voc", "isc", "array", "tilt", "shading"],
  "DC-DC": ["dc-dc", "dcdc", "orion", "bcdc", "redarc", "b2b", "alternator charger", "vehicle charging"],
  Wiring: ["wire", "wiring", "cable", "lug", "crimp", "busbar", "fuse", "breaker", "anl", "class t", "midi", "terminal"],
  Fuses: ["fuse", "fuses", "breaker", "anl", "class t", "midi", "protection", "overcurrent"],
  Monitoring: ["monitor", "monitoring", "victron", "bmv", "cerbo", "vrm", "shunt", "display", "reading"],
  "Shore Power": ["shore power", "mains", "240v", "grid", "hookup", "campsite power", "caravan park"],
  Alternator: ["alternator", "engine", "driving", "vehicle", "starter battery", "dual battery"],
};

const MOOD_KEYWORDS = {
  great: ["amazing", "perfect", "excellent", "love it", "works great", "finally", "success", "nailed it", "sorted", "happy", "stoked", "awesome"],
  good: ["good", "working", "done", "complete", "finished", "installed", "connected", "wired up", "set up"],
  okay: ["okay", "ok", "fine", "alright", "not bad", "average", "mediocre"],
  frustrated: ["frustrating", "annoying", "broken", "failed", "doesn't work", "not working", "issue", "problem", "error", "fault", "wrong", "bad", "terrible", "hate", "ugh", "argh"],
};

const GENERAL_TAGS: Record<string, string[]> = {
  Installation: ["install", "installed", "mounting", "mounted", "fitted", "fit", "bolted", "secured"],
  Wiring: ["wired", "wiring", "cable", "crimp", "lug", "terminal", "connect", "connected"],
  Testing: ["test", "tested", "testing", "commissioning", "first power", "power on", "checked"],
  Planning: ["plan", "planning", "design", "designed", "ordered", "order", "research", "researching"],
  Troubleshooting: ["troubleshoot", "debug", "diagnose", "fault", "issue", "problem", "fix", "fixed"],
  Upgrade: ["upgrade", "upgraded", "replace", "replaced", "swap", "swapped", "new"],
  Maintenance: ["maintenance", "clean", "cleaned", "service", "serviced", "check", "inspect"],
  Documentation: ["photo", "photos", "document", "note", "notes", "record", "log"],
};

function localTag(title: string, body: string): {
  tags: string[];
  mood: string | null;
  componentTag: string | null;
  confidence: "high" | "low";
} {
  const text = `${title} ${body}`.toLowerCase();
  let componentTag: string | null = null;
  let maxComponentMatches = 0;
  for (const [component, keywords] of Object.entries(COMPONENT_KEYWORDS)) {
    const matches = keywords.filter(kw => text.includes(kw)).length;
    if (matches > maxComponentMatches) {
      maxComponentMatches = matches;
      componentTag = component;
    }
  }
  if (maxComponentMatches === 0) componentTag = null;
  let mood: string | null = null;
  for (const [m, keywords] of Object.entries(MOOD_KEYWORDS)) {
    if (keywords.some(kw => text.includes(kw))) { mood = m; break; }
  }
  const tags: string[] = [];
  for (const [tag, keywords] of Object.entries(GENERAL_TAGS)) {
    if (keywords.some(kw => text.includes(kw))) tags.push(tag);
  }
  if (componentTag && !tags.includes(componentTag)) tags.unshift(componentTag);
  const signals = (componentTag ? 1 : 0) + (mood ? 1 : 0) + tags.length;
  const confidence = signals >= 2 ? "high" : "low";
  return { tags: tags.slice(0, 4), mood, componentTag, confidence };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const { title, body, entryType } = await req.json();
    if (!title && !body) {
      return new Response(JSON.stringify({ tags: [], mood: null, componentTag: null }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const localResult = localTag(title ?? "", body ?? "");
    if (localResult.confidence === "high") {
      return new Response(JSON.stringify({
        tags: localResult.tags, mood: localResult.mood, componentTag: localResult.componentTag,
        insight: null, source: "local",
      }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
    if (!apiKey) {
      return new Response(JSON.stringify({
        tags: localResult.tags, mood: localResult.mood, componentTag: localResult.componentTag,
        insight: null, source: "local-fallback",
      }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    const client = new Anthropic({ apiKey });
    const prompt = `Analyse this off-grid solar build journal entry and suggest tags.\n\nEntry type: ${entryType || "note"}\nTitle: ${title || ""}\nBody: ${body || ""}\n\nSuggest up to 4 relevant tags, mood, and primary component tag.\nRespond ONLY with valid JSON:\n{"tags":[],"mood":"good","componentTag":"Battery or null","insight":"One sentence observation or null"}`;
    const message = await callClaude(client, { max_tokens: 200, messages: [{ role: "user", content: prompt }] });
    const content = message.content[0];
    if (content.type !== "text") throw new Error("Unexpected response type");
    let parsed;
    try {
      parsed = JSON.parse(content.text.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim());
      parsed.source = "claude";
    } catch {
      parsed = { tags: localResult.tags, mood: localResult.mood, componentTag: localResult.componentTag, insight: null, source: "local-fallback" };
    }
    return new Response(JSON.stringify(parsed), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (err) {
    return new Response(JSON.stringify({ tags: [], mood: null, componentTag: null, error: String(err) }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
