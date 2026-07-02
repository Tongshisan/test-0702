import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const ANTHROPIC_API_KEY = Deno.env.get("ANTHROPIC_API_KEY") ?? "";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const CLAUDE_MODEL = "claude-haiku-4-5-2";
const CLAUDE_FALLBACK = "claude-haiku-4-5-2";

interface AssessmentRequest {
  answers: Record<string, string>;
  buildContext?: {
    hasSetup: boolean;
    systemVoltage?: string;
    batteryChemistry?: string;
    components?: { category: string; brand: string; model: string }[];
    setupType?: string;
  };
}

async function callClaude(prompt: string): Promise<string> {
  for (const model of [CLAUDE_MODEL, CLAUDE_FALLBACK]) {
    try {
      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "x-api-key": ANTHROPIC_API_KEY,
          "anthropic-version": "2023-06-01",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          model,
          max_tokens: 512,
          messages: [{ role: "user", content: prompt }],
        }),
      });

      if (!response.ok) {
        const errText = await response.text();
        const isRetryable = response.status === 404 || response.status === 529 || errText.includes("overloaded");
        if (isRetryable) {
          console.warn(`skill-assessment: model ${model} unavailable, trying fallback`);
          continue;
        }
        throw new Error(`Anthropic API error: ${response.status}`);
      }

      const data = await response.json();
      return data.content?.[0]?.text ?? "";
    } catch (err) {
      const msg = String(err);
      const isRetryable = msg.includes("404") || msg.includes("not_found") || msg.includes("overloaded");
      if (isRetryable) continue;
      throw err;
    }
  }
  throw new Error("All models failed");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const body: AssessmentRequest = await req.json();
    const { answers, buildContext } = body;

    const answersText = Object.entries(answers)
      .map(([q, a]) => `Q: ${q}\nA: ${a}`)
      .join("\n\n");

    const buildText = buildContext?.hasSetup
      ? `The user has an existing build: ${buildContext.systemVoltage ?? "unknown voltage"} system, ${buildContext.batteryChemistry ?? "unknown chemistry"} battery, setup type: ${buildContext.setupType ?? "unknown"}, components: ${(buildContext.components ?? []).map(c => `${c.brand} ${c.model}`).join(", ") || "none listed"}.`
      : "The user does not have an existing build yet.";

    const prompt = `You are assessing an off-grid solar/electrical learner's skill level based on their self-assessment answers.

${buildText}

Their answers to the skill assessment questions:
${answersText}

Based on these answers, determine:
1. skill_level: "beginner" | "intermediate" | "advanced" | "expert"
2. life_stage: "planning" | "building" | "living" | "troubleshooting"
3. default_depth: "beginner" | "standard" | "advanced" | "expert"
4. weak_topics: array of topic areas
5. strong_topics: array of topic areas

Respond ONLY with valid JSON in this exact format:
{
  "skill_level": "beginner",
  "life_stage": "planning",
  "default_depth": "beginner",
  "welcome_message": "...",
  "weak_topics": [],
  "strong_topics": []
}`;

    const text = await callClaude(prompt);
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error("No JSON in response");
    const result = JSON.parse(jsonMatch[0]);

    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, "content-type": "application/json" },
    });
  } catch (err) {
    console.error("skill-assessment error:", err);
    return new Response(JSON.stringify({
      skill_level: "beginner",
      life_stage: "planning",
      default_depth: "standard",
      welcome_message: "Welcome! We'll start with the fundamentals and build from there.",
      weak_topics: [],
      strong_topics: [],
    }), {
      headers: { ...corsHeaders, "content-type": "application/json" },
    });
  }
});
