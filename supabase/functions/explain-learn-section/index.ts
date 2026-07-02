import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const ANTHROPIC_API_KEY = Deno.env.get("ANTHROPIC_API_KEY") ?? "";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const CLAUDE_MODEL = "claude-haiku-4-5-2";
const CLAUDE_FALLBACK = "claude-haiku-4-5-2";

interface ExplainRequest {
  sectionTitle: string;
  sectionContent: string;
  mode: "explain" | "apply" | "simplify" | "deeper";
  skillLevel?: "beginner" | "intermediate" | "advanced" | "expert";
  lifeStage?: "planning" | "building" | "living" | "troubleshooting";
  buildContext?: {
    hasSetup: boolean;
    setupName?: string;
    setupType?: string;
    systemVoltage?: string;
    batteryChemistry?: string;
    locationCountry?: string;
    locationName?: string;
    registrationRegion?: string;
    components?: { category: string; brand: string; model: string }[];
  };
}

function buildSystemPrompt(req: ExplainRequest): string {
  const { mode, skillLevel = "beginner", lifeStage = "planning", buildContext } = req;
  const skillInstructions: Record<string, string> = {
    beginner: "Use very simple language. Avoid jargon. Use everyday analogies. Short sentences.",
    intermediate: "Use clear language. Some technical terms are fine if explained briefly. Practical focus.",
    advanced: "Use technical language freely. Include standards references, edge cases.",
    expert: "Reference mode: tables, formulas, standards, derating factors. No hand-holding.",
  };
  const lifeStageInstructions: Record<string, string> = {
    planning: "Focus on: what to buy, how to size it, cost considerations.",
    building: "Focus on: how to wire it, installation steps, configuration settings, common mistakes.",
    living: "Focus on: normal operation, what readings to expect, how to optimise.",
    troubleshooting: "Focus on: diagnostic flows, common failure modes, what to check first.",
  };
  const buildText = buildContext?.hasSetup
    ? `User's actual build: ${buildContext.setupName ?? "unnamed"} (${buildContext.setupType ?? "unknown"}), ${buildContext.systemVoltage ?? "?"}V, ${buildContext.batteryChemistry ?? "?"}, location: ${buildContext.locationName ?? buildContext.locationCountry ?? "?"}, region: ${buildContext.registrationRegion ?? "?"}, components: ${(buildContext.components ?? []).map(c => `${c.brand} ${c.model}`).join(", ") || "none"}.`
    : "User has no build yet.";
  const modeInstructions: Record<string, string> = {
    explain: `Explain this section clearly. ${skillInstructions[skillLevel]} ${lifeStageInstructions[lifeStage]}`,
    apply: buildContext?.hasSetup ? `Explain what this means SPECIFICALLY for the user's actual build. Be concrete. ${lifeStageInstructions[lifeStage]}` : "No build yet — explain for typical beginner setup.",
    simplify: "Explain in simplest possible terms. Maximum 3 short paragraphs.",
    deeper: `Go deeper. ${skillInstructions[skillLevel === "expert" ? "expert" : "advanced"]} Include nuances, edge cases, standards, and what separates good from great practice.`,
  };
  return `You are an expert off-grid electrical tutor.\n\n${buildText}\n\nSkill: ${skillLevel}\nLife stage: ${lifeStage}\n\n${modeInstructions[mode]}\n\nKeep responses focused. Max 400 words. Markdown formatting (bold, bullets) but no headers.`;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const body: ExplainRequest = await req.json();
    const { sectionTitle, sectionContent } = body;
    const systemPrompt = buildSystemPrompt(body);
    const userMessage = `Section: "${sectionTitle}"\n\nContent:\n${sectionContent.slice(0, 2000)}`;
    for (const model of [CLAUDE_MODEL, CLAUDE_FALLBACK]) {
      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "x-api-key": ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01", "content-type": "application/json", "anthropic-beta": "prompt-caching-2024-07-31" },
        body: JSON.stringify({ model, max_tokens: 600, stream: true, system: systemPrompt, messages: [{ role: "user", content: userMessage }] }),
      });
      if (!response.ok) {
        const err = await response.text();
        const isRetryable = response.status === 404 || response.status === 529 || err.includes("overloaded");
        if (isRetryable && model !== CLAUDE_FALLBACK) { console.warn(`explain-learn-section: ${model} unavailable, trying fallback`); continue; }
        throw new Error(`Anthropic error: ${response.status}`);
      }
      const stream = new ReadableStream({
        async start(controller) {
          const reader = response.body!.getReader();
          const decoder = new TextDecoder();
          try {
            while (true) {
              const { done, value } = await reader.read();
              if (done) break;
              const chunk = decoder.decode(value, { stream: true });
              const lines = chunk.split("\n");
              for (const line of lines) {
                if (line.startsWith("data: ")) {
                  const data = line.slice(6);
                  if (data === "[DONE]") continue;
                  try {
                    const parsed = JSON.parse(data);
                    if (parsed.type === "content_block_delta" && parsed.delta?.text) controller.enqueue(new TextEncoder().encode(parsed.delta.text));
                  } catch { /* skip */ }
                }
              }
            }
          } finally { controller.close(); reader.releaseLock(); }
        },
      });
      return new Response(stream, { headers: { ...corsHeaders, "content-type": "text/plain; charset=utf-8", "x-content-type-options": "nosniff" } });
    }
    throw new Error("All models failed");
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), { status: 500, headers: { ...corsHeaders, "content-type": "application/json" } });
  }
});
