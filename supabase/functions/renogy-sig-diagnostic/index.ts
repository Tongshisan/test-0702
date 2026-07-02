
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

async function buildRenogyHeadersV1(
  accessKey: string, secretKey: string, path: string, paramStr: string
): Promise<Record<string, string>> {
  const timestamp = String(Math.floor(Date.now()));
  const strToSign = `${timestamp}.${path}.${paramStr}`;
  const encoder = new TextEncoder();
  const cryptoKey = await crypto.subtle.importKey(
    "raw", encoder.encode(secretKey),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"]
  );
  const sigBuf = await crypto.subtle.sign("HMAC", cryptoKey, encoder.encode(strToSign));
  const signature = btoa(String.fromCharCode(...new Uint8Array(sigBuf)));
  return { "Access-Key": accessKey, "Signature": signature, "Timestamp": timestamp };
}

async function buildRenogyHeadersV2(
  accessKey: string, secretKey: string, path: string, paramStr: string
): Promise<Record<string, string>> {
  const timestamp = String(Math.floor(Date.now() / 1000));
  const strToSign = `${timestamp}.${path}.${paramStr}`;
  const encoder = new TextEncoder();
  const cryptoKey = await crypto.subtle.importKey(
    "raw", encoder.encode(secretKey),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"]
  );
  const sigBuf = await crypto.subtle.sign("HMAC", cryptoKey, encoder.encode(strToSign));
  const signature = btoa(String.fromCharCode(...new Uint8Array(sigBuf)));
  return { "Access-Key": accessKey, "Signature": signature, "Timestamp": timestamp };
}

async function buildRenogyHeadersV3(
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

async function buildRenogyHeadersV4(
  accessKey: string, secretKey: string, path: string, paramStr: string
): Promise<Record<string, string>> {
  const timestamp = String(Math.floor(Date.now() / 1000));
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

async function testVariant(
  accessKey: string, secretKey: string, path: string, params: Record<string, string>,
  buildHeaders: typeof buildRenogyHeadersV1
): Promise<{ variant: string; status: number | null; body: string | null }> {
  const paramStr = params ? "?" + new URLSearchParams(params).toString() : "";
  const headers = await buildHeaders(accessKey, secretKey, path, paramStr);
  const url = `https://openapi.renogy.com${path}${paramStr}`;
  try {
    const res = await fetch(url, { method: "GET", headers });
    const body = await res.text();
    return { variant: buildHeaders.name, status: res.status, body: body.slice(0, 500) };
  } catch (e) {
    return { variant: buildHeaders.name, status: null, body: e instanceof Error ? e.message : String(e) };
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const body = await req.json();
    const { connection_id } = body;

    const { data: connection } = await supabase
      .from("monitoring_connections")
      .select("renogy_access_key, renogy_secret_key, renogy_device_id")
      .eq("id", connection_id)
      .maybeSingle();

    if (!connection || !connection.renogy_access_key || !connection.renogy_secret_key) {
      return new Response(JSON.stringify({ error: "Missing credentials" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const ak = connection.renogy_access_key;
    const sk = connection.renogy_secret_key;
    const devId = connection.renogy_device_id ?? "4617234156338474353"; // Roof Panels / Rover 40

    // Test all 4 signature variants on both endpoints
    const tests = await Promise.all([
      testVariant(ak, sk, "/device/list", {}, buildRenogyHeadersV1),
      testVariant(ak, sk, "/device/list", {}, buildRenogyHeadersV2),
      testVariant(ak, sk, "/device/list", {}, buildRenogyHeadersV3),
      testVariant(ak, sk, "/device/list", {}, buildRenogyHeadersV4),
      testVariant(ak, sk, `/device/data/history/${devId}`, { year: "2026", month: "6" }, buildRenogyHeadersV1),
      testVariant(ak, sk, `/device/data/history/${devId}`, { year: "2026", month: "6" }, buildRenogyHeadersV2),
      testVariant(ak, sk, `/device/data/history/${devId}`, { year: "2026", month: "6" }, buildRenogyHeadersV3),
      testVariant(ak, sk, `/device/data/history/${devId}`, { year: "2026", month: "6" }, buildRenogyHeadersV4),
    ]);

    return new Response(
      JSON.stringify({ success: true, tests }, null, 2),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : String(err) }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
