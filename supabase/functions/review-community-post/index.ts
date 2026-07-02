import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface ReviewRequest {
  title: string;
  body: string;
  postType: string;
  tags: string[];
  systemVoltage?: number | null;
  systemChemistry?: string | null;
  systemType?: string | null;
}

interface SimilarPost {
  id: string;
  title: string;
  similarity: number;
}

interface ReviewResponse {
  duplicateRisk: "low" | "medium" | "high";
  similarPosts: SimilarPost[];
  titleSuggestion: string | null;
  suggestedTags: string[];
  audienceEstimate: number;
  toneCheck: "good" | "vague" | "heated";
  toneFeedback: string;
  aiInsight: string | null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const body: ReviewRequest = await req.json();
    const { title, body: postBody, postType, tags, systemVoltage, systemChemistry, systemType } = body;

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const openaiKey = Deno.env.get("OPENAI_API_KEY");
    const anthropicKey = Deno.env.get("ANTHROPIC_API_KEY");

    const supabase = createClient(supabaseUrl, supabaseKey);

    // ── 1. Fetch recent posts for duplicate detection ──────────────────────
    const { data: recentPosts } = await supabase
      .from("community_posts")
      .select("id, title, body, tags, post_type")
      .eq("is_published", true)
      .order("created_at", { ascending: false })
      .limit(100);

    const posts = recentPosts ?? [];

    // ── 2. Simple similarity scoring (title word overlap) ─────────────────
    const titleWords = title.toLowerCase().split(/\s+/).filter((w: string) => w.length > 3);
    const similarPosts: SimilarPost[] = [];

    for (const post of posts) {
      const postTitleWords = (post.title ?? "").toLowerCase().split(/\s+/).filter((w: string) => w.length > 3);
      const overlap = titleWords.filter((w: string) => postTitleWords.includes(w)).length;
      const similarity = titleWords.length > 0 ? overlap / titleWords.length : 0;
      if (similarity > 0.4) {
        similarPosts.push({ id: post.id, title: post.title, similarity });
      }
    }

    similarPosts.sort((a, b) => b.similarity - a.similarity);
    const topSimilar = similarPosts.slice(0, 3);
    const duplicateRisk: "low" | "medium" | "high" =
      topSimilar.length === 0 ? "low" :
      topSimilar[0].similarity > 0.7 ? "high" : "medium";

    // ── 3. Audience estimate ───────────────────────────────────────────────
    let audienceBase = 600;
    audienceBase += tags.length * 150;
    if (postType === "question") audienceBase += 500;
    if (postType === "lesson") audienceBase += 400;
    if (postType === "build_update") audienceBase += 300;
    if (postType === "win") audienceBase += 250;
    if (systemVoltage) audienceBase += 200;
    if (systemChemistry) audienceBase += 150;
    const audienceEstimate = Math.min(audienceBase, 2400);

    // ── 4. Tone analysis ───────────────────────────────────────────────────
    const fullText = `${title} ${postBody}`.toLowerCase();
    const wordCount = fullText.split(/\s+/).filter(Boolean).length;
    const heatedWords = ["stupid", "idiot", "terrible", "worst", "garbage", "scam", "never buy", "rip off", "waste of money"];
    const hasHeated = heatedWords.some((w) => fullText.includes(w));

    let toneCheck: "good" | "vague" | "heated" = "good";
    let toneFeedback = "Great tone! Your post is specific and constructive — the community will engage well with this.";

    if (hasHeated) {
      toneCheck = "heated";
      toneFeedback = "Your post sounds a bit heated. The community responds best to constructive, specific feedback. Consider rephrasing with more detail about your actual experience.";
    } else if (wordCount < 20) {
      toneCheck = "vague";
      toneFeedback = "Your post is quite short. Specific posts get 4x more helpful replies. Add more detail about your setup, what you've tried, and what outcome you're looking for.";
    }

    // ── 5. AI title suggestion + smart tags via Claude/OpenAI ─────────────
    let titleSuggestion: string | null = null;
    let suggestedTags: string[] = [];
    let aiInsight: string | null = null;

    const allKnownTags = [
      "Battery", "Solar", "MPPT", "Inverter", "Wiring", "DC-DC", "Monitoring",
      "Van", "Boat", "Cabin", "Lifestyle", "Gear", "LiFePO4", "AGM", "12V", "24V", "48V",
      "Victron", "Redarc", "Renogy", "Safety", "Upgrade", "Troubleshooting", "Planning",
      "Full-time", "Weekend", "Marine", "Off-grid", "Generator", "Alternator",
    ];

    const aiPrompt = `You are reviewing a community post for an off-grid solar builder platform. Analyze this post and respond with JSON only.

Post Type: ${postType}
Title: "${title}"
Body: "${postBody.slice(0, 500)}"
Current Tags: ${JSON.stringify(tags)}
System: ${systemVoltage ? `${systemVoltage}V` : "unknown"} ${systemChemistry ?? ""} ${systemType ?? ""}

Respond with this exact JSON structure:
{
  "titleSuggestion": "improved title string or null if title is already good (only suggest if title is under 30 chars or missing a question mark for questions)",
  "suggestedTags": ["tag1", "tag2"] (max 3, only from this list: ${JSON.stringify(allKnownTags)}, only suggest tags NOT already in current tags),
  "aiInsight": "one sentence of genuinely useful advice for this specific post type and content, or null"
}`;

    if (anthropicKey) {
      try {
        const aiRes = await fetch("https://api.anthropic.com/v1/messages", {
          method: "POST",
          headers: {
            "x-api-key": anthropicKey,
            "anthropic-version": "2023-06-01",
            "content-type": "application/json",
          },
          body: JSON.stringify({
            model: "claude-haiku-4-5-2",
            max_tokens: 300,
            messages: [{ role: "user", content: aiPrompt }],
          }),
        });
        if (aiRes.ok) {
          const aiData = await aiRes.json();
          const rawText = aiData.content?.[0]?.text ?? "";
          const jsonMatch = rawText.match(/\{[\s\S]*\}/);
          if (jsonMatch) {
            const parsed = JSON.parse(jsonMatch[0]);
            titleSuggestion = parsed.titleSuggestion ?? null;
            suggestedTags = (parsed.suggestedTags ?? []).filter((t: string) => !tags.includes(t)).slice(0, 3);
            aiInsight = parsed.aiInsight ?? null;
          }
        }
      } catch { /* fall through to OpenAI */ }
    }

    if (!titleSuggestion && !aiInsight && openaiKey) {
      try {
        const aiRes = await fetch("https://api.openai.com/v1/chat/completions", {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${openaiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: "gpt-4o-mini",
            max_tokens: 300,
            messages: [{ role: "user", content: aiPrompt }],
            response_format: { type: "json_object" },
          }),
        });
        if (aiRes.ok) {
          const aiData = await aiRes.json();
          const rawText = aiData.choices?.[0]?.message?.content ?? "";
          const parsed = JSON.parse(rawText);
          titleSuggestion = parsed.titleSuggestion ?? null;
          suggestedTags = (parsed.suggestedTags ?? []).filter((t: string) => !tags.includes(t)).slice(0, 3);
          aiInsight = parsed.aiInsight ?? null;
        }
      } catch { /* ignore */ }
    }

    // ── 6. Fallback tag suggestions if AI unavailable ─────────────────────
    if (suggestedTags.length === 0) {
      const text = fullText;
      const keywordMap: Record<string, string> = {
        battery: "Battery", lifepo4: "LiFePO4", agm: "AGM", solar: "Solar",
        mppt: "MPPT", inverter: "Inverter", wiring: "Wiring", cable: "Wiring",
        "dc-dc": "DC-DC", victron: "Victron", redarc: "Redarc", renogy: "Renogy",
        van: "Van", boat: "Boat", marine: "Marine", cabin: "Cabin",
        safety: "Safety", upgrade: "Upgrade",
      };
      for (const [kw, tag] of Object.entries(keywordMap)) {
        if (text.includes(kw) && !tags.includes(tag) && suggestedTags.length < 3) {
          suggestedTags.push(tag);
        }
      }
      if (systemVoltage === 12 && !tags.includes("12V")) suggestedTags.push("12V");
      if (systemVoltage === 24 && !tags.includes("24V")) suggestedTags.push("24V");
      if (systemVoltage === 48 && !tags.includes("48V")) suggestedTags.push("48V");
    }

    const response: ReviewResponse = {
      duplicateRisk,
      similarPosts: topSimilar,
      titleSuggestion,
      suggestedTags,
      audienceEstimate,
      toneCheck,
      toneFeedback,
      aiInsight,
    };

    return new Response(JSON.stringify(response), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (err) {
    console.error("review-community-post error:", err);
    return new Response(JSON.stringify({ error: "Review failed" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});