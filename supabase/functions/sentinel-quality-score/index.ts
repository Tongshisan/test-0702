import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

interface ScoreRequest {
  submission_type: "spec_correction" | "fact_check" | "bug_report" | "security_report";
  title: string;
  description: string;
  has_source_url: boolean;
  has_reproduction_steps?: boolean;
  has_suggested_fix?: boolean;
  word_count: number;
}

function scoreSubmission(req: ScoreRequest): { score: number; flags: string[]; tier: string } {
  let score = 50; // Base score
  const flags: string[] = [];

  // Type-specific scoring
  switch (req.submission_type) {
    case "security_report":
      score += 20;
      if (req.has_reproduction_steps) score += 15;
      if (req.has_suggested_fix) score += 10;
      break;
    case "spec_correction":
      score += 10;
      if (req.has_source_url) score += 20;
      break;
    case "fact_check":
      score += 10;
      if (req.has_source_url) score += 15;
      break;
    case "bug_report":
      if (req.has_reproduction_steps) score += 20;
      if (req.has_suggested_fix) score += 10;
      break;
  }

  // Word count scoring
  if (req.word_count < 20) {
    score -= 15;
    flags.push("too_brief");
  } else if (req.word_count < 50) {
    score -= 5;
  } else if (req.word_count > 100) {
    score += 10;
  }

  // Title quality
  if (req.title.length < 10) {
    score -= 10;
    flags.push("weak_title");
  } else if (req.title.length > 30) {
    score += 5;
  }

  // Description quality
  if (req.description.length < 30) {
    score -= 10;
    flags.push("weak_description");
  }

  // Clamp
  score = Math.max(0, Math.min(100, score));

  const tier = score >= 80 ? "excellent" : score >= 60 ? "good" : score >= 40 ? "fair" : "needs_work";

  return { score, flags, tier };
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
      },
    });
  }

  try {
    const body = await req.json() as ScoreRequest;
    const result = scoreSubmission(body);

    return new Response(JSON.stringify(result), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Access-Control-Allow-Origin": "*",
      },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: (err as Error).message }), {
      status: 400,
      headers: {
        "Content-Type": "application/json",
        "Access-Control-Allow-Origin": "*",
      },
    });
  }
});
