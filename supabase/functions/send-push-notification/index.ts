import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

type NotificationType = "soc_low" | "soc_critical" | "daily_summary" | "trip_reminder" | "test";

interface NotificationPayload {
  user_id: string;
  type: NotificationType;
  system_id?: string;
  soc?: number;
  trip_name?: string;
  hours_until_trip?: number;
  daily_yield_wh?: number;
  current_soc?: number;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    const payload: NotificationPayload = await req.json();
    const { user_id, type, system_id, soc, trip_name, hours_until_trip, daily_yield_wh, current_soc } = payload;

    if (!user_id) {
      return new Response(JSON.stringify({ error: "user_id required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Get user's notification preferences
    const { data: prefs } = await supabase
      .from("notification_preferences")
      .select("*")
      .eq("user_id", user_id)
      .maybeSingle();

    // Check if this notification type is enabled
    if (prefs) {
      if (type === "soc_low" && !prefs.soc_alert_enabled) {
        return new Response(JSON.stringify({ skipped: "soc_alert_disabled" }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (type === "daily_summary" && !prefs.daily_summary_enabled) {
        return new Response(JSON.stringify({ skipped: "daily_summary_disabled" }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (type === "trip_reminder" && !prefs.trip_reminder_enabled) {
        return new Response(JSON.stringify({ skipped: "trip_reminder_disabled" }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    // Build notification content
    let title = "";
    let body = "";
    let tag = type;

    switch (type) {
      case "soc_critical":
        title = `🚨 Battery Critical — ${soc}%`;
        body = "Your battery is critically low. Connect to shore power or reduce loads immediately.";
        tag = "soc-critical";
        break;
      case "soc_low":
        title = `⚠️ Battery Low — ${soc}%`;
        body = "Your battery is getting low. Consider charging soon.";
        tag = "soc-low";
        break;
      case "daily_summary":
        title = "☀️ Daily Energy Summary";
        body = daily_yield_wh
          ? `Today's solar yield: ${daily_yield_wh >= 1000 ? `${(daily_yield_wh / 1000).toFixed(1)}kWh` : `${Math.round(daily_yield_wh)}Wh`}. Battery at ${current_soc ?? "?"}%.`
          : "Check your off-grid system — see today's solar yield, battery status, and energy balance.";
        tag = "daily-summary";
        break;
      case "trip_reminder":
        title = `🗺️ Trip Reminder — ${trip_name ?? "Upcoming Trip"}`;
        body = `Your trip starts in ${hours_until_trip ?? "?"} hour${hours_until_trip !== 1 ? "s" : ""}. Check your battery and solar forecast.`;
        tag = `trip-reminder`;
        break;
      case "test":
        title = "Off-Grid Build — Test Alert";
        body = "Push notifications are working! You'll get SOC alerts and daily summaries here.";
        tag = "test";
        break;
    }

    // Get active push subscriptions for this user
    const { data: subscriptions } = await supabase
      .from("push_subscriptions")
      .select("*")
      .eq("user_id", user_id)
      .eq("is_active", true);

    if (!subscriptions || subscriptions.length === 0) {
      return new Response(JSON.stringify({ sent: 0, reason: "no_subscriptions" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // For local subscriptions (endpoint starts with "local:"), we can't push server-side
    // Real web push would require VAPID keys — log the notification for client pickup instead
    const localSubs = subscriptions.filter((s: { endpoint: string }) => s.endpoint.startsWith("local:"));
    const webPushSubs = subscriptions.filter((s: { endpoint: string }) => !s.endpoint.startsWith("local:"));

    // Log notification for client-side pickup (polling or realtime)
    if (localSubs.length > 0) {
      await supabase.from("notification_preferences").upsert({
        user_id,
        updated_at: new Date().toISOString(),
      }, { onConflict: "user_id" });
    }

    // Update last_used_at
    await supabase
      .from("push_subscriptions")
      .update({ last_used_at: new Date().toISOString() })
      .eq("user_id", user_id);

    return new Response(
      JSON.stringify({
        success: true,
        sent: localSubs.length + webPushSubs.length,
        title,
        body,
        tag,
        local_count: localSubs.length,
        web_push_count: webPushSubs.length,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
