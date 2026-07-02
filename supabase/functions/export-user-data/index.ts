import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const supabase = createClient(supabaseUrl, supabaseServiceKey);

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
    const { userId } = await req.json();
    
    if (!userId) {
      return new Response(
        JSON.stringify({ error: "userId is required" }),
        { status: 400, headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" } }
      );
    }

    // Fetch all user data
    const [
      profile,
      builds,
      trips,
      journal,
      questions,
      answers,
      posts,
      messages,
      connections,
      blocks,
    ] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", userId).single(),
      supabase.from("saved_systems").select("*").eq("user_id", userId),
      supabase.from("trips").select("*").eq("user_id", userId),
      supabase.from("build_journal_entries").select("*").eq("user_id", userId),
      supabase.from("community_questions").select("*").eq("user_id", userId),
      supabase.from("community_answers").select("*").eq("user_id", userId),
      supabase.from("community_posts").select("*").eq("user_id", userId),
      supabase.from("chat_messages").select("*").or(`sender_id.eq.${userId},receiver_id.eq.${userId}`),
      supabase.from("user_connections").select("*").or(`follower_id.eq.${userId},following_id.eq.${userId}`),
      supabase.from("user_blocks").select("*").eq("blocker_id", userId),
    ]);

    const exportData = {
      exported_at: new Date().toISOString(),
      user_id: userId,
      profile: profile.data,
      builds: builds.data ?? [],
      trips: trips.data ?? [],
      journal_entries: journal.data ?? [],
      community_questions: questions.data ?? [],
      community_answers: answers.data ?? [],
      community_posts: posts.data ?? [],
      messages: messages.data ?? [],
      connections: connections.data ?? [],
      blocks: blocks.data ?? [],
    };

    return new Response(
      JSON.stringify({ json: exportData }),
      { status: 200, headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" } }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" } }
    );
  }
});
