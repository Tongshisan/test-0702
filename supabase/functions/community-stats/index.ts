import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const now = new Date();
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString();

    const [
      answersThisWeekRes,
      rigsThisMonthRes,
      solarScoredCampsitesRes,
      totalQuestionsRes,
      totalAnswersRes,
    ] = await Promise.all([
      // Rolling 7-day answer count
      supabase
        .from("community_answers")
        .select("id", { count: "exact", head: true })
        .gte("created_at", sevenDaysAgo),

      // Rolling 30-day rig count
      supabase
        .from("community_rigs")
        .select("id", { count: "exact", head: true })
        .gte("created_at", thirtyDaysAgo),

      // Solar-scored campsites (campsites with a solar score / psh data)
      supabase
        .from("campsites")
        .select("id", { count: "exact", head: true }),

      // Total questions (for answer rate)
      supabase
        .from("community_questions")
        .select("id", { count: "exact", head: true }),

      // Total answers (for answer rate)
      supabase
        .from("community_answers")
        .select("id", { count: "exact", head: true }),
    ]);

    const answersThisWeek = answersThisWeekRes.count ?? 0;
    const rigsThisMonth = rigsThisMonthRes.count ?? 0;
    const solarScoredCampsites = solarScoredCampsitesRes.count ?? 0;
    const totalQuestions = totalQuestionsRes.count ?? 0;
    const totalAnswers = totalAnswersRes.count ?? 0;

    // Answer rate as a percentage (answered questions / total questions)
    const answerRate = totalQuestions > 0
      ? Math.round((totalAnswers / totalQuestions) * 100)
      : 0;

    const data = {
      answersThisWeek,
      rigsThisMonth,
      solarScoredCampsites,
      answerRate,
      // Keep these for any legacy consumers
      totalBuilds: rigsThisMonth,
      totalQuestions,
      totalAnswers,
    };

    return new Response(JSON.stringify(data), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});
