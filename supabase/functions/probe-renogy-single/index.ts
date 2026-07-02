import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

async function buildRenogyHeaders(
  accessKey: string, secretKey: string, path: string, paramStr: string
): Promise<Record<string, string>> {
  const timestamp = String(Math.floor(Date.now()));
  const cleanParam = paramStr.startsWith("?") ? paramStr.slice(1) : paramStr;
  const strToSign = `${timestamp}.${path}.${cleanParam}`;
  const encoder = new TextEncoder();
  const cryptoKey = await crypto.subtle.importKey(
    "raw", encoder.encode(secretKey),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"]
  );
  const sigBuf = await crypto.subtle.sign("HMAC", cryptoKey, encoder.encode(strToSign));
  const signature = btoa(String.fromCharCode(...new Uint8Array(sigBuf)));
  return { "Access-Key": accessKey, "Signature": signature, "Timestamp": timestamp };
}

async function renogyRequestRaw(
  accessKey: string, secretKey: string, path: string, queryParams?: Record<string, string>
): Promise<{ status: number; body: string }> {
  const paramStr = queryParams ? "?" + new URLSearchParams(queryParams).toString() : "";
  const headers = await buildRenogyHeaders(accessKey, secretKey, path, paramStr);
  const url = `https://openapi.renogy.com${path}${paramStr}`;
  const res = await fetch(url, { method: "GET", headers });
  const body = await res.text();
  return { status: res.status, body };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const { data: connection } = await supabase
      .from("monitoring_connections")
      .select("*")
      .eq("id", "c1d5f6f8-e4f7-49c4-8bc6-b0000acabc79")
      .maybeSingle();

    if (!connection) throw new Error("Connection not found");

    const ak = connection.renogy_access_key;
    const sk = connection.renogy_secret_key;

    const roverId = "4617234156338474353";

    // Fire all tests concurrently
    const [listResult, r1, altUrl, noParams] = await Promise.all([
      renogyRequestRaw(ak, sk, "/device/list"),
      renogyRequestRaw(ak, sk, `/device/data/history/${roverId}`, { year: "2026", month: "7" }),
      renogyRequestRaw(ak, sk, `/device/history/${roverId}`, { year: "2026", month: "7" }),
      renogyRequestRaw(ak, sk, `/device/data/history/${roverId}`),
    ]);

    return new Response(JSON.stringify({
      device_list: { status: listResult.status, body_preview: listResult.body.substring(0, 200) },
      rover_jul: { status: r1.status, body: r1.body.substring(0, 800) },
      alt_url: { status: altUrl.status, body: altUrl.body.substring(0, 300) },
      no_params: { status: noParams.status, body: noParams.body.substring(0, 300) },
      sig_fix: "Strip ? from paramStr before HMAC signing",
    }, null, 2), { headers: { ...corsHeaders, "Content-Type": "application/json" } });

  } catch (err) {
    return new Response(JSON.stringify({ error: err instanceof Error ? err.message : "Unknown error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});