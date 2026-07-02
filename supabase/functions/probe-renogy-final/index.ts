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

    const hubId = "200904516042752001";
    const roverId = "4617234156338474353";
    const dccId = "4769104664056485958";

    // Test: hub history for current month, rover for June, DCC for June
    const [hubHist, roverJun, dccJun, roverMay, latestRover] = await Promise.all([
      renogyRequestRaw(ak, sk, `/device/data/history/${hubId}`, { year: "2026", month: "7" }),
      renogyRequestRaw(ak, sk, `/device/data/history/${roverId}`, { year: "2026", month: "6" }),
      renogyRequestRaw(ak, sk, `/device/data/history/${dccId}`, { year: "2026", month: "6" }),
      renogyRequestRaw(ak, sk, `/device/data/history/${roverId}`, { year: "2026", month: "5" }),
      renogyRequestRaw(ak, sk, `/device/data/latest/${roverId}`),
    ]);

    return new Response(JSON.stringify({
      hub_hist_jul: { status: hubHist.status, body: hubHist.body.substring(0, 500) },
      rover_hist_jun: { status: roverJun.status, body: roverJun.body.substring(0, 500) },
      dcc_hist_jun: { status: dccJun.status, body: dccJun.body.substring(0, 500) },
      rover_hist_may: { status: roverMay.status, body: roverMay.body.substring(0, 500) },
      rover_latest: { status: latestRover.status, body: latestRover.body.substring(0, 500) },
      sig_fix: "Strip ? from paramStr before HMAC signing",
    }, null, 2), { headers: { ...corsHeaders, "Content-Type": "application/json" } });

  } catch (err) {
    return new Response(JSON.stringify({ error: err instanceof Error ? err.message : "Unknown error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});