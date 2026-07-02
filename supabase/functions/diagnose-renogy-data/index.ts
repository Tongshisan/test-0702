import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { z } from "https://esm.sh/zod@3.23.8";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const RequestSchema = z.object({
  connection_id: z.string().min(1),
});

async function buildRenogyHeaders(
  accessKey: string,
  secretKey: string,
  path: string,
  paramStr: string
): Promise<Record<string, string>> {
  const timestamp = String(Math.floor(Date.now()));
  const cleanParam = paramStr.startsWith("?") ? paramStr.slice(1) : paramStr;
  const strToSign = `${timestamp}.${path}.${cleanParam}`;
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
  };
}

async function renogyRequest(
  accessKey: string,
  secretKey: string,
  path: string,
  queryParams?: Record<string, string>
): Promise<unknown> {
  const paramStr = queryParams
    ? "?" + new URLSearchParams(queryParams).toString()
    : "";
  const headers = await buildRenogyHeaders(accessKey, secretKey, path, paramStr);
  const url = `https://openapi.renogy.com${path}${paramStr}`;
  const res = await fetch(url, { method: "GET", headers });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Renogy API ${res.status}: ${body}`);
  }
  return await res.json();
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

    const rawBody = await req.json();
    const parsed = RequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return new Response(JSON.stringify({ error: "Invalid request", issues: parsed.error.flatten() }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const { connection_id } = parsed.data;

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

    if (connection.provider !== "renogy_one") {
      return new Response(JSON.stringify({ error: "Only Renogy connections are supported for diagnostics" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const accessKey = connection.renogy_access_key;
    const secretKey = connection.renogy_secret_key;
    if (!accessKey || !secretKey) {
      return new Response(JSON.stringify({ error: "Missing Renogy API credentials" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const deviceListRes = await renogyRequest(accessKey, secretKey, "/device/list");
    const allDevices = (Array.isArray(deviceListRes) ? deviceListRes : (deviceListRes as Record<string, unknown>)?.data ?? []) as Array<Record<string, unknown>>;

    let hub = allDevices.find((d) => {
      const cat = String(d.category ?? "").toLowerCase();
      const name = String(d.name ?? "").toLowerCase();
      return cat.includes("renogy one") || name.includes("renogy one") || cat.includes("one core") || name.includes("one core") || cat.includes("m1 hub") || name.includes("m1 hub");
    });
    if (!hub) {
      hub = allDevices.find((d) => {
        const cat = String(d.category ?? "").toLowerCase();
        const name = String(d.name ?? "").toLowerCase();
        return cat.includes("hub") || cat.includes("gateway") || cat.includes("core") || name.includes("hub") || name.includes("gateway") || name.includes("core");
      });
    }

    const hubId = hub ? String(hub.deviceId ?? "") : "";
    const hubName = hub ? String(hub.name ?? hub.category ?? "Unknown") : "Not found";
    const subDevices = (Array.isArray(hub?.sublist) ? hub.sublist : []) as Array<Record<string, unknown>>;

    const probeResults: Array<{
      deviceId: string;
      name: string;
      category: string;
      sku: string;
      onlineStatus: string;
      latestData: unknown;
      datamap: unknown;
      error: string | null;
    }> = [];

    for (const sub of subDevices) {
      const subId = String(sub.deviceId ?? "");
      const subName = String(sub.name ?? "");
      const subCategory = String(sub.category ?? "");
      const subSku = String(sub.sku ?? "");
      const subOnline = String(sub.onlineStatus ?? "");

      if (!subId) {
        probeResults.push({
          deviceId: "",
          name: subName,
          category: subCategory,
          sku: subSku,
          onlineStatus: subOnline,
          latestData: null,
          datamap: null,
          error: "Missing deviceId",
        });
        continue;
      }

      let latestData: unknown = null;
      let datamap: unknown = null;
      let error: string | null = null;

      try {
        const latestRes = await renogyRequest(accessKey, secretKey, `/device/data/latest/${subId}`);
        latestData = (latestRes as Record<string, unknown>)?.data ?? latestRes;
      } catch (e) {
        error = e instanceof Error ? e.message : String(e);
      }

      try {
        const datamapRes = await renogyRequest(accessKey, secretKey, `/device/datamap/${subId}`);
        datamap = (Array.isArray(datamapRes) ? datamapRes : (datamapRes as Record<string, unknown>)?.data ?? []);
      } catch (e) {
        console.warn(`Datamap failed for ${subId}:`, e instanceof Error ? e.message : e);
      }

      probeResults.push({
        deviceId: subId,
        name: subName,
        category: subCategory,
        sku: subSku,
        onlineStatus: subOnline,
        latestData,
        datamap,
        error,
      });
    }

    const today = new Date();
    const year = String(today.getFullYear());
    const month = String(today.getMonth() + 1);

    const historicalAttempts: Array<{
      deviceId: string;
      deviceName: string;
      endpoint: string;
      params: Record<string, string>;
      data: unknown;
      error: string | null;
    }> = [];

    if (hubId) {
      try {
        const hubHistory = await renogyRequest(accessKey, secretKey, `/device/data/history/${hubId}`, { year, month });
        historicalAttempts.push({
          deviceId: hubId,
          deviceName: hubName,
          endpoint: `/device/data/history/${hubId}`,
          params: { year, month },
          data: hubHistory,
          error: null,
        });
      } catch (e: unknown) {
        historicalAttempts.push({
          deviceId: hubId,
          deviceName: hubName,
          endpoint: `/device/data/history/${hubId}`,
          params: { year, month },
          data: null,
          error: e instanceof Error ? e.message : String(e),
        });
      }
    }

    const energyDeviceCategories = ["controller", "roof panels", "dc-dc", "engine/portable", "battery monitor"];
    for (const sub of subDevices) {
      const subId = String(sub.deviceId ?? "");
      const subName = String(sub.name ?? "");
      const subCat = String(sub.category ?? "").toLowerCase();
      if (!subId || subId === hubId) continue;
      
      const isEnergy = energyDeviceCategories.some((c) => subCat.includes(c));
      if (!isEnergy) continue;

      try {
        const subHistory = await renogyRequest(accessKey, secretKey, `/device/data/history/${subId}`, { year, month });
        historicalAttempts.push({
          deviceId: subId,
          deviceName: subName,
          endpoint: `/device/data/history/${subId}`,
          params: { year, month },
          data: subHistory,
          error: null,
        });
      } catch (e: unknown) {
        historicalAttempts.push({
          deviceId: subId,
          deviceName: subName,
          endpoint: `/device/data/history/${subId}`,
          params: { year, month },
          data: null,
          error: e instanceof Error ? e.message : String(e),
        });
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        timestamp: new Date().toISOString(),
        hub: {
          deviceId: hubId,
          name: hubName,
          online: hub ? String(hub.onlineStatus ?? "") : null,
          firmware: hub ? String(hub.firmware ?? "") : null,
          sku: hub ? String(hub.sku ?? "") : null,
        },
        deviceCount: subDevices.length,
        probes: probeResults,
        historicalAttempts,
        historicalAttempt: historicalAttempts.length > 0 ? historicalAttempts[0] : {
          endpoint: "",
          params: {},
          data: null,
          error: "No historical endpoints attempted",
        },
        rawDeviceList: allDevices,
      }, null, 2),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (err) {
    console.error("diagnose-renogy-data fatal:", err);
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});