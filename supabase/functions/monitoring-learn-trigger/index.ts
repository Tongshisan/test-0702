/**
 * monitoring-learn-trigger — R013
 * Edge Function that triggers learning content when monitoring data shows anomalies
 */

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

interface MonitoringReading {
  soc_percent: number;
  battery_voltage: number;
  solar_watts: number;
  load_watts: number;
  timestamp: string;
}

interface LearnContent {
  type: "guide" | "faq" | "troubleshooting" | "video";
  title: string;
  url: string;
  reason: string;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
      },
    });
  }

  try {
    const { reading } = (await req.json()) as { systemId: string; reading: MonitoringReading };

    const triggered: LearnContent[] = [];

    if (reading.soc_percent < 20) {
      triggered.push({
        type: "troubleshooting",
        title: "Why is my battery draining so fast?",
        url: "/troubleshooting?topic=low-soc",
        reason: `SOC dropped to ${reading.soc_percent}%`,
      });
    }

    if (reading.load_watts > reading.solar_watts * 2 && reading.solar_watts > 0) {
      triggered.push({
        type: "guide",
        title: "Balancing loads with solar generation",
        url: "/electrical-basics?chapter=load-management",
        reason: `Load (${reading.load_watts}W) is 2x solar (${reading.solar_watts}W)`,
      });
    }

    const hour = new Date(reading.timestamp).getHours();
    if (reading.solar_watts === 0 && hour >= 9 && hour <= 16) {
      triggered.push({
        type: "troubleshooting",
        title: "No solar output during the day",
        url: "/troubleshooting?topic=no-solar",
        reason: "Zero solar between 9am-4pm",
      });
    }

    if (reading.battery_voltage < 11.5 || reading.battery_voltage > 15.0) {
      triggered.push({
        type: "troubleshooting",
        title: "Battery voltage out of range",
        url: "/troubleshooting?topic=battery-voltage",
        reason: `Battery voltage ${reading.battery_voltage}V is outside safe range`,
      });
    }

    if (reading.solar_watts < 50 && hour >= 10 && hour <= 14) {
      triggered.push({
        type: "guide",
        title: "Solar panel maintenance and cleaning",
        url: "/guides?topic=solar-maintenance",
        reason: `Low solar output (${reading.solar_watts}W) during peak hours`,
      });
    }

    // Note: monitoring_learn_triggers table not yet provisioned — skip DB write
    // Content is returned to the client for display only

    return new Response(
      JSON.stringify({ triggered: triggered.length > 0, content: triggered }),
      {
        status: 200,
        headers: {
          "Content-Type": "application/json",
          "Access-Control-Allow-Origin": "*",
        },
      }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: (err as Error).message }),
      {
        status: 500,
        headers: {
          "Content-Type": "application/json",
          "Access-Control-Allow-Origin": "*",
        },
      }
    );
  }
});
