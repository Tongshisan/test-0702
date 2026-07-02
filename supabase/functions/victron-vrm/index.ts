import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { z } from "https://esm.sh/zod@3.23.8";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const VRM_BASE = "https://vrmapi.victronenergy.com/v2";

// ─── Zod request schema ─────────────────────────────────────────────────────
const RequestSchema = z.object({
  action: z.enum(["installations", "overview", "diagnostics", "stats", "alarms", "full_status"]),
  connection_id: z.string().min(1),
  system_id: z.string().optional(),
  start: z.string().optional(),
  end: z.string().optional(),
  interval: z.string().default("15mins"),
});

// ─── VRM API Helpers ────────────────────────────────────────────────────────

async function vrmGet(token: string, path: string) {
  const res = await fetch(`${VRM_BASE}${path}`, {
    headers: { "X-Authorization": `Token ${token}`, "Content-Type": "application/json" },
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`VRM ${res.status}: ${text.slice(0, 200)}`);
  }
  return res.json();
}

async function vrmGetInstallations(token: string) {
  const data = await vrmGet(token, "/installations");
  return data.records?.map((r: Record<string, unknown>) => ({
    id: r.id,
    name: r.name || r.identifier || `Installation ${r.id}`,
    identifier: r.identifier,
    timezone: r.timezone,
    is_online: r.is_online,
    last_contact: r.last_contact,
    site_id: r.site_id || r.id,
  })) || [];
}

async function vrmGetSystemOverview(token: string, siteId: string) {
  return vrmGet(token, `/installations/${siteId}/system-overview`);
}

async function vrmGetDiagnostics(token: string, siteId: string) {
  return vrmGet(token, `/installations/${siteId}/diagnostics`);
}

async function vrmGetStats(token: string, siteId: string, start: string, end: string, interval = "15mins") {
  return vrmGet(token, `/installations/${siteId}/stats?start=${encodeURIComponent(start)}&end=${encodeURIComponent(end)}&interval=${interval}`);
}

async function vrmGetAlarms(token: string, siteId: string) {
  try {
    return vrmGet(token, `/installations/${siteId}/alarms`);
  } catch {
    return { alarms: [] };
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
    const { action, connection_id, start, end, interval } = parsed.data;

    // Get the connection
    const { data: connection } = await supabase
      .from("monitoring_connections")
      .select("*")
      .eq("id", connection_id)
      .eq("user_id", user.id)
      .maybeSingle();

    if (!connection || connection.provider !== "victron_vrm") {
      return new Response(JSON.stringify({ error: "Victron VRM connection not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const token = connection.vrm_token;
    const siteId = connection.vrm_site_id;

    if (!token || !siteId) {
      return new Response(JSON.stringify({ error: "Missing VRM token or site ID" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    let result: Record<string, unknown> = {};

    switch (action) {
      case "installations":
        result = { installations: await vrmGetInstallations(token) };
        break;

      case "overview":
        result = await vrmGetSystemOverview(token, siteId);
        break;

      case "diagnostics":
        result = await vrmGetDiagnostics(token, siteId);
        break;

      case "stats": {
        const s = start || new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
        const e = end || new Date().toISOString();
        result = await vrmGetStats(token, siteId, s, e, interval || "15mins");
        break;
      }

      case "alarms":
        result = await vrmGetAlarms(token, siteId);
        break;

      case "full_status": {
        const [overview, diagnostics, alarms] = await Promise.all([
          vrmGetSystemOverview(token, siteId).catch(() => null),
          vrmGetDiagnostics(token, siteId).catch(() => null),
          vrmGetAlarms(token, siteId).catch(() => ({ alarms: [] })),
        ]);
        result = { overview, diagnostics, alarms };
        break;
      }

      default:
        return new Response(JSON.stringify({ error: `Unknown action: ${action}` }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
    }

    return new Response(JSON.stringify({ success: true, ...result }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (err) {
    console.error("victron-vrm error:", err);
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});