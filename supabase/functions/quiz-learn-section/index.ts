import Anthropic from "npm:@anthropic-ai/sdk@0.24.3";

const corsHeaders = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const CLAUDE_MODEL = "claude-haiku-4-5-2";
const CLAUDE_FALLBACK = "claude-haiku-4-5-2";

async function callClaude(client: Anthropic, params: Omit<Parameters<Anthropic["messages"]["create"]>[0], "model">) {
  for (const model of [CLAUDE_MODEL, CLAUDE_FALLBACK]) {
    try { const result = await client.messages.create({ ...params, model }); if (model === CLAUDE_FALLBACK) console.warn(`[quiz] Fell back to ${model}`); return result; }
    catch (err) { const msg = String(err); const isRetryable = msg.includes("404") || msg.includes("not_found") || msg.includes("overloaded") || msg.includes("529"); if (isRetryable && model !== CLAUDE_FALLBACK) { console.warn(`[quiz] ${model} unavailable, trying fallback`); continue; } throw err; }
  }
  throw new Error("All Claude models failed");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const { sectionTitle, sectionContent, buildContext } = await req.json();
    const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
    if (!apiKey) return new Response(JSON.stringify({ questions: [{ id: "q1", type: "recall", text: "What is the main concept?", options: ["A","B","C"], correctIndex: 0, explanation: "AI unavailable" }] }), { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    const client = new Anthropic({ apiKey });
    let systemContext = buildContext?.hasSetup ? `Build: ${buildContext.systemVoltage}V ${buildContext.batteryChemistry}, Region: ${buildContext.registrationRegion || "?"}` : "No build";
    const prompt = `Generate 3 quiz questions (recall, application, build-specific) from:\n${systemContext}\nTitle: ${sectionTitle}\nContent: ${sectionContent}\nReturn JSON: {questions:[{id,type,text,options:[],correctIndex,explanation}]}.`;
    const message = await callClaude(client, { max_tokens: 1200, messages: [{ role: "user", content: prompt }] });
    const content = message.content[0];
    if (content.type !== "text") throw new Error("Unexpected response");
    let parsed;
    try { parsed = JSON.parse(content.text.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim()); } catch { parsed = { questions: [{ id: "q1", type: "recall", text: "What is the main topic?", options: ["A","B","C"], correctIndex: 0, explanation: "Please review." }] }; }
    return new Response(JSON.stringify(parsed), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (err) { return new Response(JSON.stringify({ error: String(err), questions: [] }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }); }
});
