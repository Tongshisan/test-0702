import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY") ?? "";
const ADMIN_EMAIL = Deno.env.get("ADMIN_EMAIL") ?? "info@diyoffgridadvisor.com";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    let payload: Record<string, unknown> = {};
    try { payload = await req.json(); } catch { /* empty body */ }
    const testEmail = (payload.email as string) ?? ADMIN_EMAIL;

    const diagnostics = {
      resend_key_present: !!RESEND_API_KEY,
      resend_key_prefix: RESEND_API_KEY ? `${RESEND_API_KEY.slice(0, 7)}...` : "missing",
      resend_key_length: RESEND_API_KEY.length,
      admin_email: ADMIN_EMAIL,
      target_email: testEmail,
    };

    console.log("[test-email] diagnostics:", diagnostics);

    if (!RESEND_API_KEY) {
      return new Response(
        JSON.stringify({ ok: false, error: "RESEND_API_KEY not configured in Supabase secrets", diagnostics }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 500 }
      );
    }

    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${RESEND_API_KEY}`,
      },
      body: JSON.stringify({
        from: "DIY Off-Grid Advisor <noreply@diyoffgridadvisor.com>",
        to: [testEmail],
        subject: "[Test] Resend API verification from Supabase",
        html: `<div style="font-family:sans-serif;max-width:500px;margin:0 auto;padding:24px">
          <h2 style="color:#1a5c3a">Resend Test Email</h2>
          <p>If you are reading this, the Resend API key is working correctly.</p>
          <p style="color:#666;font-size:13px">Sent at: ${new Date().toISOString()}</p>
          <p style="color:#666;font-size:13px">Diagnostics: ${JSON.stringify(diagnostics, null, 2)}</p>
        </div>`,
      }),
    });

    const resText = await res.text();
    let resJson: Record<string, unknown> = {};
    try { resJson = JSON.parse(resText); } catch { /* not json */ }

    console.log("[test-email] Resend response:", res.status, resJson, resText);

    if (!res.ok) {
      return new Response(
        JSON.stringify({
          ok: false,
          error: `Resend API error (${res.status})`,
          resend_response: resJson,
          resend_raw: resText,
          diagnostics,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 500 }
      );
    }

    return new Response(
      JSON.stringify({
        ok: true,
        message: `Test email sent to ${testEmail}`,
        resend_id: resJson.id,
        diagnostics,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 200 }
    );
  } catch (err) {
    console.error("[test-email] error:", err);
    return new Response(
      JSON.stringify({ ok: false, error: String(err), stack: (err as Error).stack }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 500 }
    );
  }
});
