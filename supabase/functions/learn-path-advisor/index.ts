import Anthropic from "npm:@anthropic-ai/sdk@0.24.3";

const corsHeaders = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const CLAUDE_MODEL = "claude-haiku-4-5-2";
const CLAUDE_FALLBACK = "claude-haiku-4-5-2";

async function callClaude(client: Anthropic, params: Omit<Parameters<Anthropic["messages"]["create"]>[0], "model">) {
  for (const model of [CLAUDE_MODEL, CLAUDE_FALLBACK]) {
    try { const result = await client.messages.create({ ...params, model }); if (model === CLAUDE_FALLBACK) console.warn(`[learn-path] Fell back to ${model}`); return result; }
    catch (err) { const msg = String(err); const isRetryable = msg.includes("404") || msg.includes("not_found") || msg.includes("overloaded") || msg.includes("529"); if (isRetryable && model !== CLAUDE_FALLBACK) { console.warn(`[learn-path] ${model} unavailable, trying fallback`); continue; } throw err; }
  }
  throw new Error("All Claude models failed");
}

const CONTENT_INDEX = [
  { id: "electrical-basics", title: "Electrical Basics", sections: ["Electrical Units","Essential Formulas","Sizing Your System"], level: "beginner", category: "fundamentals" },
  { id: "electrical-deep-dive", title: "Electrical Deep Dive", sections: ["Fuse Types Technical","Voltage Drop","Cable Sizing Technical"], level: "intermediate", category: "technical" },
  { id: "guides", title: "How-To Guides", sections: ["Crimp a Cable Lug","Install MC4 Connectors","Wire Battery to Busbar"], level: "practical", category: "hands-on" },
  { id: "troubleshooting", title: "Troubleshooting", sections: ["MPPT Underperforming","Battery Not Full","Inverter Shutdown"], level: "intermediate", category: "problem-solving" },
  { id: "buyers-guide", title: "Buyer's Guides", sections: ["Battery Buyer's Guide","MPPT Buyer's Guide"], level: "beginner", category: "shopping" },
  { id: "regulations", title: "Regulations", sections: ["Australia & NZ","Marine Standards"], level: "intermediate", category: "compliance" },
  { id: "glossary", title: "Glossary", sections: ["Electrical Fundamentals","Battery Terms"], level: "reference", category: "reference" },
  { id: "faq", title: "FAQ", sections: ["Getting Started","Batteries"], level: "beginner", category: "reference" },
];

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const { buildContext, progress, recentReads, bookmarks } = await req.json();
    const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
    if (!apiKey) {
      const completedModules = new Set((progress || []).map((p: any) => p.module));
      const nextModule = CONTENT_INDEX.find((m) => !completedModules.has(m.id));
      return new Response(JSON.stringify({ recommendations: nextModule ? [{ moduleId: nextModule.id, moduleTitle: nextModule.title, sectionTitle: nextModule.sections[0], reason: "Next in sequence", priority: "high" }] : [], source: "fallback" }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    const client = new Anthropic({ apiKey });
    let systemContext = buildContext?.hasSetup ? `Build: ${buildContext.systemVoltage}V ${buildContext.batteryChemistry}` : "No build";
    const prompt = `Recommend 3 learning sections. ${systemContext}\nAvailable: ${JSON.stringify(CONTENT_INDEX)}\nProgress: ${JSON.stringify(progress)}\nReturn JSON: {recommendations:[{moduleId,moduleTitle,sectionTitle,reason,priority}],overallNote}.`;
    const message = await callClaude(client, { max_tokens: 800, messages: [{ role: "user", content: prompt }] });
    const content = message.content[0];
    if (content.type !== "text") throw new Error("Unexpected response");
    let parsed;
    try { parsed = JSON.parse(content.text.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim()); } catch { parsed = { recommendations: [{ moduleId: "electrical-basics", moduleTitle: "Electrical Basics", sectionTitle: "Sizing Your System", reason: "Essential foundation", priority: "high" }], overallNote: "Start with fundamentals." }; }
    return new Response(JSON.stringify({ ...parsed, source: "claude" }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (err) { return new Response(JSON.stringify({ error: String(err), recommendations: [] }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }); }
});
