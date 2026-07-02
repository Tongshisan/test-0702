import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const { user_id, ip_address, user_agent, location_approx, device_fingerprint } = await req.json();
    if (!user_id) {
      return new Response(JSON.stringify({ error: "Missing user_id" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const anomalies = [];

    // Check for new device
    const { data: recentLogins } = await supabase
      .from("security_audit_log")
      .select("device_fingerprint, ip_address, created_at")
      .eq("user_id", user_id)
      .eq("event_type", "login")
      .order("created_at", { ascending: false })
      .limit(20);

    const knownDevices = new Set(recentLogins?.map(l => l.device_fingerprint) || []);
    const knownIPs = new Set(recentLogins?.map(l => l.ip_address) || []);

    if (device_fingerprint && !knownDevices.has(device_fingerprint) && knownDevices.size > 0) {
      anomalies.push({
        type: "new_device",
        severity: "warning",
        details: { device_fingerprint, known_count: knownDevices.size },
      });
    }

    if (ip_address && !knownIPs.has(ip_address) && knownIPs.size > 0) {
      anomalies.push({
        type: "new_location",
        severity: "warning",
        details: { ip_address, known_count: knownIPs.size },
      });
    }

    // Check for multiple failures
    const fiveMinAgo = new Date(Date.now() - 5 * 60 * 1000).toISOString();
    const { data: recentFailures } = await supabase
      .from("security_audit_log")
      .select("id")
      .eq("user_id", user_id)
      .eq("event_type", "login_failed")
      .gte("created_at", fiveMinAgo);

    if ((recentFailures?.length || 0) >= 3) {
      anomalies.push({
        type: "multiple_failures",
        severity: "critical",
        details: { failure_count: recentFailures?.length },
      });
    }

    // Check for unusual time (between 2am-5am local)
    const hour = new Date().getHours();
    if (hour >= 2 && hour <= 5) {
      anomalies.push({
        type: "unusual_time",
        severity: "warning",
        details: { hour },
      });
    }

    // Store anomalies
    for (const anomaly of anomalies) {
      await supabase.from("login_anomalies").insert({
        user_id,
        anomaly_type: anomaly.type,
        severity: anomaly.severity,
        details: anomaly.details,
        ip_address: ip_address || null,
        user_agent: user_agent || null,
        location_approx: location_approx || null,
      });

      // Log to audit
      await supabase.from("security_audit_log").insert({
        user_id,
        event_type: "suspicious_login",
        event_description: `Anomaly detected: ${anomaly.type}`,
        ip_address: ip_address || null,
        user_agent: user_agent || null,
        location_approx: location_approx || null,
        device_fingerprint: device_fingerprint || null,
        severity: anomaly.severity,
        metadata: anomaly.details,
      });
    }

    return new Response(JSON.stringify({ anomalies, count: anomalies.length }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});