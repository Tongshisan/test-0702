import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

serve(async (req: Request) => {
  try {
    // Auth check
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Missing Authorization header" }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      { global: { headers: { Authorization: authHeader } } },
    );

    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      });
    }

    const body = await req.json();
    const { rigId, newHomeProfileId } = body;

    if (!rigId || !newHomeProfileId) {
      return new Response(JSON.stringify({ error: "Missing rigId or newHomeProfileId" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    // Verify the target profile belongs to the user
    const { data: targetProfile, error: profileError } = await supabase
      .from("location_profiles")
      .select("id, user_id")
      .eq("id", newHomeProfileId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (profileError || !targetProfile) {
      return new Response(JSON.stringify({ error: "Profile not found or access denied" }), {
        status: 404,
        headers: { "Content-Type": "application/json" },
      });
    }

    // Step 1: Unset all home locations for this rig
    const { error: unsetError } = await supabase
      .from("location_profiles")
      .update({ is_home: false, updated_at: new Date().toISOString() })
      .eq("system_id", rigId)
      .eq("user_id", user.id)
      .eq("is_home", true);

    if (unsetError) {
      return new Response(JSON.stringify({ error: `Failed to unset old home: ${unsetError.message}` }), {
        status: 500,
        headers: { "Content-Type": "application/json" },
      });
    }

    // Step 2: Set the new home
    const { error: setError } = await supabase
      .from("location_profiles")
      .update({ is_home: true, updated_at: new Date().toISOString() })
      .eq("id", newHomeProfileId)
      .eq("user_id", user.id);

    if (setError) {
      // Rollback: try to restore previous state
      return new Response(JSON.stringify({ error: `Failed to set new home: ${setError.message}` }), {
        status: 500,
        headers: { "Content-Type": "application/json" },
      });
    }

    return new Response(
      JSON.stringify({ success: true, homeProfileId: newHomeProfileId }),
      {
        status: 200,
        headers: { "Content-Type": "application/json" },
      },
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: `Unexpected error: ${err instanceof Error ? err.message : String(err)}` }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      },
    );
  }
});
