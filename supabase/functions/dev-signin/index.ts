import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Headers": "content-type, authorization",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
      },
    });
  }

  try {
    // NOTE: req.json() on an empty body throws. Using .catch(() => ({
    // })) ensures we always get an object — the original code had
    // .catch(() => {}) which returned undefined, and destructuring
    // const { email, secret } = undefined caused a TypeError crash.
    const body = await req.json().catch(() => ({
    })) as Record<string, unknown>;
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseAdmin = createClient(
      supabaseUrl,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      { auth: { autoRefreshToken: false, persistSession: false } }
    );

    const { email, secret } = body;
    if (!email || !secret || secret !== "offgrid-dev-bypass-2024") {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
      });
    }

    const { data: userData, error: userError } = await supabaseAdmin.auth.admin.listUsers();
    if (userError) throw userError;

    const targetUser = userData.users.find(
      (u) => u.email?.toLowerCase() === (email as string).toLowerCase()
    );
    if (!targetUser) {
      return new Response(JSON.stringify({ error: "User not found" }), {
        status: 404,
        headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
      });
    }

    const { data, error } = await supabaseAdmin.auth.admin.generateLink({
      type: "magiclink",
      email: targetUser.email!,
    });

    if (error || !data) {
      return new Response(JSON.stringify({ error: error?.message ?? "Failed to generate link" }), {
        status: 500,
        headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
      });
    }

    const actionLink = data.properties?.action_link ?? "";
    return new Response(JSON.stringify({
      action_link: actionLink,
      email: targetUser.email,
      message: "Open action_link in browser to sign in, or use the token with verifyOtp"
    }), {
      headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
    });

  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500,
      headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
    });
  }
});
