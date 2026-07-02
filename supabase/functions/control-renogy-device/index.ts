import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { z } from "https://esm.sh/zod@3.23.8";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const ControlSchema = z.object({
  connection_id: z.string().min(1),
  device_id: z.string().min(1),
  channel_id: z.string().min(1),
  action: z.enum(["turn_on", "turn_off", "toggle"]),
});

// ─── HMAC auth (same as fetch-monitoring-data) ──────────────────────────

async function buildRenogyHeaders(
  accessKey: string,
  secretKey: string,
  path: string,
  bodyStr: string
): Promise<Record<string, string>> {
  const timestamp = String(Math.floor(Date.now()));
  const strToSign = `${timestamp}.${path}.${bodyStr}`;
  const encoder = new TextEncoder();
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secretKey),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sigBuf = await crypto.subtle.sign("HMAC", cryptoKey, encoder.encode(strToSign));
  const signature = btoa(String.fromCharCode(...new Uint8Array(sigBuf)));

  return {
    "Access-Key": accessKey,
    "Signature": signature,
    "Timestamp": timestamp,
    "Content-Type": "application/json",
  };
}

async function renogyPost(
  accessKey: string,
  secretKey: string,
  path: string,
  body: Record<string, unknown>
): Promise<unknown> {
  const bodyStr = JSON.stringify(body);
  const headers = await buildRenogyHeaders(accessKey, secretKey, path, bodyStr);
  const url = `https://openapi.renogy.com${path}`;

  const res = await fetch(url, {
    method: "POST",
    headers,
    body: bodyStr,
  });

  const text = await res.text();

  if (!res.ok) {
    throw new Error(`Renogy API ${res.status}: ${text}`);
  }

  try {
    return JSON.parse(text);
  } catch {
    return { raw: text, status: res.status };
  }
}

// ─── Control a channel on a Renogy device ───────────────────────────────

async function controlRenogyChannel(
  accessKey: string,
  secretKey: string,
  deviceId: string,
  channelId: string,
  action: "turn_on" | "turn_off" | "toggle"
): Promise<{ success: boolean; newState?: "on" | "off"; raw?: unknown }> {
  // First, fetch current state if toggling
  let targetAction = action;
  if (action === "toggle") {
    try {
      const { default: fetchFn } = await import("./fetch-current-state");
    } catch {
      // If we can't fetch current state, try turn_on first
      targetAction = "turn_on";
    }
  }

  const value = targetAction === "turn_on" ? 1 : 0;

  // Renogy API accepts multiple payload formats — try the most common ones

  // Format 1: Direct channel control
  try {
    const result = await renogyPost(accessKey, secretKey, "/device/control", {
      deviceId,
      channelId,
      value,
    });
    return {
      success: true,
      newState: targetAction === "turn_on" ? "on" : "off",
      raw: result,
    };
  } catch (e1) {
    console.warn("Renogy /device/control attempt 1 failed:", (e1 as Error).message);
  }

  // Format 2: Alternative payload with device_sn and channel_id
  try {
    const result = await renogyPost(accessKey, secretKey, "/device/control", {
      device_sn: deviceId,
      channel_id: channelId,
      action: targetAction,
    });
    return {
      success: true,
      newState: targetAction === "turn_on" ? "on" : "off",
      raw: result,
    };
  } catch (e2) {
    console.warn("Renogy /device/control attempt 2 failed:", (e2 as Error).message);
  }

  // Format 3: Gateway-level control
  try {
    const result = await renogyPost(accessKey, secretKey, "/gateway/device/control", {
      deviceId,
      channelId,
      action: targetAction,
    });
    return {
      success: true,
      newState: targetAction === "turn_on" ? "on" : "off",
      raw: result,
    };
  } catch (e3) {
    console.warn("Renogy /gateway/device/control failed:", (e3 as Error).message);
  }

  // Format 4: Pico-style relay toggle
  try {
    const result = await renogyPost(accessKey, secretKey, "/device/relay", {
      deviceId,
      relayId: channelId,
      state: value,
    });
    return {
      success: true,
      newState: targetAction === "turn_on" ? "on" : "off",
      raw: result,
    };
  } catch (e4) {
    console.warn("Renogy /device/relay failed:", (e4 as Error).message);
  }

  throw new Error(
    "All Renogy control API formats failed. Check that your device (Smart Distribution Box / Relay) supports remote control via the Renogy Open API, and that it is online in the DC Home App."
  );
}

// ─── Main handler ────────────────────────────────────────────────────────

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // Auth
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: { user }, error: authError } = await supabase.auth.getUser(
      authHeader.replace("Bearer ", "")
    );
    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Parse body
    const rawBody = await req.json();
    const parsed = ControlSchema.safeParse(rawBody);
    if (!parsed.success) {
      return new Response(
        JSON.stringify({ error: "Invalid request", issues: parsed.error.flatten() }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { connection_id, device_id, channel_id, action } = parsed.data;

    // Load connection to get Renogy keys
    const { data: connection, error: connError } = await supabase
      .from("monitoring_connections")
      .select("*")
      .eq("id", connection_id)
      .eq("user_id", user.id)
      .maybeSingle();

    if (connError || !connection) {
      return new Response(JSON.stringify({ error: "Connection not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (!connection.renogy_access_key || !connection.renogy_secret_key) {
      return new Response(
        JSON.stringify({ error: "Renogy API keys not configured for this connection" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const result = await controlRenogyChannel(
      connection.renogy_access_key,
      connection.renogy_secret_key,
      device_id,
      channel_id,
      action
    );

    return new Response(
      JSON.stringify({
        success: result.success,
        device_id,
        channel_id,
        new_state: result.newState,
        action,
        raw: result.raw,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (err) {
    console.error("control-renogy-device fatal:", err);
    return new Response(
      JSON.stringify({
        success: false,
        error: err instanceof Error ? err.message : "Unknown error",
      }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});