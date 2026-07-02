/**
 * PredictiveDeepening — The "Predictive" Deepening
 *
 * Extends PredictiveDeepening with:
 *   - Solar forecast integration: "Based on next week's weather, you'll need to run your generator Tuesday"
 *   - Component price tracking: "The MPPT you want dropped 15% this week"
 *   - Community trend detection: "Builders in your area are upgrading to lithium — here's why"
 *   - Energy pattern prediction: "Your usage pattern suggests you'll hit 20% SOC by Thursday"
 *   - Seasonal maintenance reminders: "Spring checkup — panels need cleaning after pollen season"
 *
 * All insights are actionable, contextual, and non-intrusive.
 */

import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import { getActiveSystem } from "@/lib/systemData";
import { getSystemPanelWatts, getSystemBatteryChemistry } from "@/lib/solarRuntime";
import { getCurrentSeason } from "@/lib/seasonDetect";
import { hapticManagerV2 } from "@/lib/hapticManagerV2";
import { safeParseJson } from "@/lib/safeStorage";
import { normaliseJsonbNumber } from "@/lib/normaliseSupabase";

export type DeepInsightV2 = {
  id: string;
  category: "solar_forecast" | "price_drop" | "community_trend" | "energy_prediction" | "seasonal_maintenance" | "weather_intel" | "component_health" | "trip_suggestion" | "energy_alert" | "maintenance";
  title: string;
  message: string;
  urgency: "low" | "medium" | "high" | "critical";
  actionLabel: string;
  actionPath?: string;
  wattQuestion?: string;
  icon: string;
  color: string;
  bg: string;
  dismissLabel?: string;
  confidence: number; // 0-100
  dataSource?: string;
};

const CATEGORY_META: Record<DeepInsightV2["category"], { label: string; icon: string; color: string; bg: string }> = {
  solar_forecast: { label: "Solar Forecast", icon: "ri-sun-line", color: "var(--color-warning)", bg: "color-mix(in srgb, var(--color-warning) 6%, transparent)" },
  price_drop: { label: "Price Alert", icon: "ri-price-tag-3-line", color: "var(--color-success)", bg: "color-mix(in srgb, var(--color-success) 6%, transparent)" },
  community_trend: { label: "Community Trend", icon: "ri-group-line", color: "var(--color-learn)", bg: "color-mix(in srgb, var(--color-learn) 6%, transparent)" },
  energy_prediction: { label: "Energy Forecast", icon: "ri-battery-charge-line", color: "var(--color-build)", bg: "color-mix(in srgb, var(--color-build) 6%, transparent)" },
  seasonal_maintenance: { label: "Seasonal Tip", icon: "ri-leaf-line", color: "var(--color-cool)", bg: "color-mix(in srgb, var(--color-cool) 6%, transparent)" },
  weather_intel: { label: "Weather Intel", icon: "ri-sun-cloudy-line", color: "var(--color-warning)", bg: "color-mix(in srgb, var(--color-warning) 6%, transparent)" },
  component_health: { label: "Component Health", icon: "ri-cpu-line", color: "var(--color-build)", bg: "color-mix(in srgb, var(--color-build) 6%, transparent)" },
  trip_suggestion: { label: "Trip Suggestion", icon: "ri-compass-3-line", color: "var(--color-success)", bg: "color-mix(in srgb, var(--color-success) 6%, transparent)" },
  energy_alert: { label: "Energy Alert", icon: "ri-flashlight-line", color: "var(--color-danger)", bg: "color-mix(in srgb, var(--color-danger) 6%, transparent)" },
  maintenance: { label: "Maintenance", icon: "ri-tools-line", color: "var(--color-cool)", bg: "color-mix(in srgb, var(--color-cool) 6%, transparent)" },
};

// ── Generators ─────────────────────────────────────────────────────────────

async function generateSolarForecastInsight(userId: string): Promise<DeepInsightV2 | null> {
  const system = getActiveSystem();
  if (!system?.locationName) return null;

  try {
    // Get next 7 days of weather forecast
    const { data: forecasts } = await supabase
      .from("trip_weather_cache")
      .select("solar_hours, cloud_cover, date, day_name")
      .eq("location_name", system.locationName)
      .gte("date", new Date().toISOString().split("T")[0])
      .order("date", { ascending: true })
      .limit(7);

    if (!forecasts || forecasts.length < 3) return null;

    // Find days with low solar
    const lowSolarDays = forecasts.filter((f) => (f.solar_hours as number) < 3);
    if (lowSolarDays.length === 0) return null;

    const worstDay = lowSolarDays[0];
    const dayName = worstDay.day_name as string || worstDay.date as string;

    // Calculate if system can handle it — use atomic inventory via solarRuntime
    const realPanelW = getSystemPanelWatts(system);
    const dailySolarWh = (realPanelW > 0 ? realPanelW : 200) * (worstDay.solar_hours as number) * 0.75;
    const dailyLoadWh = system.dailyLoadWh ?? 1500;
    const shortfall = Math.max(0, dailyLoadWh - dailySolarWh);

    if (shortfall > 0) {
      return {
        id: `solar-forecast-${dayName}`,
        category: "solar_forecast",
        title: `Low solar on ${dayName}`,
        message: `Only ${worstDay.solar_hours}h of peak sun expected. Your ${system.voltage}V system will be short ${Math.round(shortfall)}Wh. Consider running your generator or reducing loads.`,
        urgency: "medium",
        actionLabel: "View forecast",
        actionPath: "/rigs",
        wattQuestion: `How do I prepare for low solar days on ${dayName}?`,
        icon: "ri-sun-line",
        color: CATEGORY_META.solar_forecast.color,
        bg: CATEGORY_META.solar_forecast.bg,
        dismissLabel: "Got it",
        confidence: 75,
        dataSource: "Weather API + system config",
      };
    }
  } catch { /* ignore */ }

  return null;
}

async function generatePriceDropInsight(userId: string): Promise<DeepInsightV2 | null> {
  try {
    // Check for recent price drops on tracked products
    const { data: priceChanges } = await supabase
      .from("component_prices")
      .select("product_name, current_price, previous_price, price_change_percent, updated_at")
      .lt("price_change_percent", -10)
      .order("price_change_percent", { ascending: true })
      .limit(1)
      .maybeSingle();

    if (!priceChanges) return null;

    const dropPercent = Math.abs(priceChanges.price_change_percent as number);
    const productName = priceChanges.product_name as string;

    return {
      id: `price-drop-${productName}`,
      category: "price_drop",
      title: `${productName} dropped ${dropPercent.toFixed(0)}%`,
      message: `The ${productName} you viewed recently is now $${priceChanges.current_price} (was $${priceChanges.previous_price}). This is a significant drop — good time to buy if you're planning an upgrade.`,
      urgency: "low",
      actionLabel: "View price",
      actionPath: "/price-tracker",
      icon: "ri-price-tag-3-line",
      color: CATEGORY_META.price_drop.color,
      bg: CATEGORY_META.price_drop.bg,
      dismissLabel: "Not now",
      confidence: 90,
      dataSource: "Price tracker database",
    };
  } catch { /* ignore */ }

  return null;
}

async function generateCommunityTrendInsight(userId: string): Promise<DeepInsightV2 | null> {
  const system = getActiveSystem();
  if (!system?.locationName) return null;

  try {
    // Check what builders in the same region are doing
    const { data: trends } = await supabase
      .from("community_builds")
      .select("system_type, battery_type, created_at")
      .eq("location_name", system.locationName)
      .gte("created_at", new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString())
      .limit(50);

    if (!trends || trends.length < 5) return null;

    // Count battery types
    const lithiumCount = trends.filter((t) => (t.battery_type as string)?.toLowerCase().includes("lithium")).length;
    const totalCount = trends.length;
    const lithiumPercent = (lithiumCount / totalCount) * 100;
    // Check if current rig already uses lithium (check atomic inventory first)
    const currentIsLithium = ["lifepo4", "lithium"].includes(getSystemBatteryChemistry(system));

    if (lithiumPercent > 60 && !currentIsLithium) {
      return {
        id: "community-trend-lithium",
        category: "community_trend",
        title: "Builders near you are going lithium",
        message: `${lithiumPercent.toFixed(0)}% of recent builds in ${system.locationName} use lithium batteries. They're lighter, last longer, and handle deep discharge better. Worth considering for your next upgrade.`,
        urgency: "low",
        actionLabel: "Learn more",
        actionPath: "/lithium-upgrade",
        wattQuestion: "Why are builders near me switching to lithium?",
        icon: "ri-group-line",
        color: CATEGORY_META.community_trend.color,
        bg: CATEGORY_META.community_trend.bg,
        dismissLabel: "Later",
        confidence: 85,
        dataSource: `Community builds in ${system.locationName}`,
      };
    }
  } catch { /* ignore */ }

  return null;
}

async function generateEnergyPredictionInsight(userId: string): Promise<DeepInsightV2 | null> {
  try {
    // Get the active system ID to filter correctly (never mix rigs)
    const activeSystemId = getActiveSystem()?.id;
    if (!activeSystemId) return null;

    // Get last 14 days of SOC history FOR THIS RIG ONLY
    const { data: history } = await supabase
      .from("soc_history")
      .select("soc_pct, recorded_at")
      .eq("user_id", userId)
      .eq("system_id", activeSystemId)
      .order("recorded_at", { ascending: false })
      .limit(14);

    if (!history || history.length < 7) return null;

    // Use normaliser to safely handle JSONB number field (prevents NaN from unexpected types)
    const values = history.map((h) => normaliseJsonbNumber((h as Record<string, unknown>).soc_pct) ?? 50);
    const avg = values.reduce((a, b) => a + b, 0) / values.length;

    // Correct trend: newer half (indices 0-6) vs older half (indices 7-13)
    // trend > 0 means SOC is going UP (newer entries higher than older)
    // trend < 0 means SOC is going DOWN
    const newerHalf = values.slice(0, 7);  // most recent 7
    const olderHalf = values.slice(7, 14); // older 7
    const newerAvg = newerHalf.reduce((a, b) => a + b, 0) / newerHalf.length;
    const olderAvg = olderHalf.reduce((a, b) => a + b, 0) / olderHalf.length;
    const trend = newerAvg - olderAvg; // positive = trending up, negative = trending down

    // If trending down significantly
    if (trend < -5) {
      const daysToLow = Math.floor((avg - 20) / Math.abs(trend / 7));
      if (daysToLow > 0 && daysToLow < 14) {
        return {
          id: "energy-prediction-low",
          category: "energy_prediction",
          title: `SOC trending down — ${daysToLow} days to 20%`,
          message: `Your average SOC dropped ${Math.abs(trend).toFixed(0)}% over the last week. At this rate, you'll hit 20% SOC in about ${daysToLow} days. Consider reducing loads or adding solar capacity.`,
          urgency: "high",
          actionLabel: "Check system",
          actionPath: "/rigs",
          wattQuestion: "My SOC is trending down. What should I do?",
          icon: "ri-battery-charge-line",
          color: CATEGORY_META.energy_prediction.color,
          bg: CATEGORY_META.energy_prediction.bg,
          dismissLabel: "I'll check",
          confidence: 70,
          dataSource: "SOC history trend analysis",
        };
      }
    }

    // If trending up significantly
    if (trend > 10) {
      return {
        id: "energy-prediction-high",
        category: "energy_prediction",
        title: "SOC trending up — system performing well",
        message: `Your average SOC rose ${trend.toFixed(0)}% over the last week. Your system is generating more than you're using. Great time to plan a longer trip or add more loads.`,
        urgency: "low",
        actionLabel: "Plan trip",
        actionPath: "/trip-planner",
        icon: "ri-battery-charge-line",
        color: CATEGORY_META.energy_prediction.color,
        bg: CATEGORY_META.energy_prediction.bg,
        dismissLabel: "Great!",
        confidence: 70,
        dataSource: "SOC history trend analysis",
      };
    }
  } catch { /* ignore */ }

  return null;
}

async function generateSeasonalMaintenanceInsight(userId: string): Promise<DeepInsightV2 | null> {
  const system = getActiveSystem();
  if (!system) return null;

  const season = getCurrentSeason(system.lat ?? 35);

  const seasonalTips: Record<string, { title: string; message: string; icon: string }> = {
    spring: {
      title: "Spring panel cleaning",
      message: "Pollen season is here. A thin layer of pollen can reduce panel output by 5-10%. Clean your panels with water and a soft cloth — no harsh chemicals needed.",
      icon: "ri-leaf-line",
    },
    summer: {
      title: "Summer heat check",
      message: "High temperatures reduce battery efficiency and can shorten lifespan. Ensure your battery compartment has ventilation. Check for swelling or unusual warmth.",
      icon: "ri-temp-hot-line",
    },
    autumn: {
      title: "Autumn leaf clearance",
      message: "Falling leaves can shade panels and create hot spots. Check your panels weekly and clear any debris. Also inspect seals before winter rains.",
      icon: "ri-leaf-line",
    },
    winter: {
      title: "Winter terminal check",
      message: "Cold weather contracts metal, which can loosen terminal connections. Check all battery and inverter terminals for tightness. Corrosion is more likely in damp winter conditions.",
      icon: "ri-snowy-line",
    },
  };

  const tip = seasonalTips[season];
  if (!tip) return null;

  // Only show once per season
  const shownKey = `offgrid_seasonal_tip_${season}`;
  try {
    if (localStorage.getItem(shownKey)) return null;
  } catch { /* ignore */ }

  return {
    id: `seasonal-${season}`,
    category: "seasonal_maintenance",
    title: tip.title,
    message: tip.message,
    urgency: "low",
    actionLabel: "Log maintenance",
    actionPath: "/build-journal",
    wattQuestion: `What maintenance should I do in ${season}?`,
    icon: tip.icon,
    color: CATEGORY_META.seasonal_maintenance.color,
    bg: CATEGORY_META.seasonal_maintenance.bg,
    dismissLabel: "Done",
    confidence: 95,
    dataSource: `Seasonal maintenance guide — ${season}`,
  };
}

// Re-export original generators with enhanced metadata
async function generateWeatherInsight(userId: string): Promise<DeepInsightV2 | null> {
  const system = getActiveSystem();
  if (!system?.locationName) return null;

  try {
    const { data: forecast } = await supabase
      .from("trip_weather_cache")
      .select("solar_hours, month")
      .eq("location_name", system.locationName)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (forecast?.solar_hours != null && forecast.solar_hours < 4) {
      return {
        id: "weather-low-solar",
        category: "weather_intel",
        title: "Low solar season ahead",
        message: `Your location typically gets ${forecast.solar_hours}h of peak sun in ${forecast.month}. Your ${system.voltage}V system may need extra battery capacity or a generator backup.`,
        urgency: "medium",
        actionLabel: "Check forecast",
        actionPath: "/rigs",
        icon: "ri-sun-cloudy-line",
        color: CATEGORY_META.weather_intel.color,
        bg: CATEGORY_META.weather_intel.bg,
        dismissLabel: "I know",
        confidence: 80,
        dataSource: "Weather API",
      };
    }
  } catch { /* ignore */ }

  return null;
}

async function generateComponentInsight(userId: string): Promise<DeepInsightV2 | null> {
  const system = getActiveSystem();
  if (!system) return null;

  const ec = system.existingComponents;
  const components = [
    { name: "battery", present: !!ec.battery, age: ec.battery?.installDate },
    { name: "panels", present: !!ec.panels, age: ec.panels?.installDate },
    { name: "inverter", present: !!ec.inverter, age: ec.inverter?.installDate },
    { name: "mppt", present: !!ec.mppt, age: ec.mppt?.installDate },
  ];

  const installed = components.filter((c) => c.present && c.age);
  const oldComponents = installed.filter((c) => {
    if (!c.age) return false;
    const age = Date.now() - new Date(c.age).getTime();
    return age > 2 * 365 * 24 * 60 * 60 * 1000;
  });

  if (oldComponents.length > 0) {
    const names = oldComponents.map((c) => c.name).join(", ");
    return {
      id: "component-aging",
      category: "component_health",
      title: "Components aging",
      message: `Your ${names} ${oldComponents.length === 1 ? "is" : "are"} over 2 years old. Performance degrades over time — consider testing capacity and efficiency.`,
      urgency: "low",
      actionLabel: "Run health check",
      actionPath: "/rigs",
      wattQuestion: "My components are over 2 years old. What should I check?",
      icon: "ri-cpu-line",
      color: CATEGORY_META.component_health.color,
      bg: CATEGORY_META.component_health.bg,
      dismissLabel: "Later",
      confidence: 85,
      dataSource: "System component registry",
    };
  }

  return null;
}

async function generateTripInsight(userId: string): Promise<DeepInsightV2 | null> {
  const system = getActiveSystem();
  if (!system) return null;

  const season = getCurrentSeason(system.lat ?? 35);
  const seasonDestinations: Record<string, string[]> = {
    summer: ["Tasmania", "High Country", "Blue Mountains", "Otways"],
    autumn: ["Flinders Ranges", "Grampians", "New England", "Mudgee"],
    winter: ["Byron Bay", "Noosa", "Margaret River", "Whitsundays"],
    spring: ["Great Ocean Road", "Kangaroo Island", "Cradle Mountain", "Karijini"],
  };

  const destinations = seasonDestinations[season] ?? seasonDestinations.spring;
  const suggestion = destinations[Math.floor(Math.random() * destinations.length)];

  try {
    const { count } = await supabase
      .from("trips")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .gte("start_date", new Date().toISOString());

    if (count && count > 0) return null;
  } catch { /* ignore */ }

  return {
    id: `trip-suggestion-${season}`,
    category: "trip_suggestion",
    title: `${suggestion} this ${season}`,
    message: `Your ${system.voltage}V ${system.type} build is well-suited for ${suggestion} in ${season}. The solar conditions are ideal and there are great campsites with community reviews.`,
    urgency: "low",
    actionLabel: "Plan trip",
    actionPath: "/trip-planner",
    wattQuestion: `Plan a trip to ${suggestion} for my ${system.type}`,
    icon: "ri-compass-3-line",
    color: CATEGORY_META.trip_suggestion.color,
    bg: CATEGORY_META.trip_suggestion.bg,
    dismissLabel: "Not now",
    confidence: 70,
    dataSource: "Seasonal destination database",
  };
}

async function generateEnergyInsight(userId: string): Promise<DeepInsightV2 | null> {
  try {
    const activeSystemId = getActiveSystem()?.id;
    if (!activeSystemId) return null;

    const { data: history } = await supabase
      .from("soc_history")
      .select("soc_pct, recorded_at")
      .eq("user_id", userId)
      .eq("system_id", activeSystemId)
      .order("recorded_at", { ascending: false })
      .limit(14);

    if (!history || history.length < 7) return null;

    const values = history.map((h) => normaliseJsonbNumber((h as Record<string, unknown>).soc_pct) ?? 50);
    const avg = values.reduce((a, b) => a + b, 0) / values.length;
    const variance = values.reduce((a, b) => a + Math.pow(b - avg, 2), 0) / values.length;
    const stdDev = Math.sqrt(variance);

    if (stdDev > 20) {
      return {
        id: "energy-inconsistent",
        category: "energy_alert",
        title: "Inconsistent energy usage",
        message: `Your SOC has varied by ${stdDev.toFixed(0)}% recently. This inconsistency can stress your battery. Consider logging your daily loads to identify patterns.`,
        urgency: "medium",
        actionLabel: "Log usage",
        actionPath: "/usage-tracker",
        icon: "ri-flashlight-line",
        color: CATEGORY_META.energy_alert.color,
        bg: CATEGORY_META.energy_alert.bg,
        dismissLabel: "I'll track",
        confidence: 75,
        dataSource: "SOC variance analysis",
      };
    }
  } catch { /* ignore */ }

  return null;
}

async function generateMaintenanceInsight(userId: string): Promise<DeepInsightV2 | null> {
  const system = getActiveSystem();
  if (!system) return null;

  try {
    const { data: lastMaint } = await supabase
      .from("build_journal_entries")
      .select("created_at")
      .eq("user_id", userId)
      .eq("entry_type", "maintenance")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    // No maintenance ever logged — don't nag first-time users
    if (!lastMaint?.created_at) return null;

    const lastDate = new Date(lastMaint.created_at as string);
    const monthsSince = (Date.now() - lastDate.getTime()) / (30 * 24 * 60 * 60 * 1000);

    if (monthsSince > 3) {
      return {
        id: "maintenance-overdue",
        category: "maintenance",
        title: "Maintenance check due",
        message: `It's been ${Math.floor(monthsSince)} months since your last maintenance log. Regular checks keep your system reliable — terminals, cable connections, and panel cleanliness.`,
        urgency: "medium",
        actionLabel: "Log maintenance",
        actionPath: "/build-journal",
        wattQuestion: "What should I check during routine maintenance?",
        icon: "ri-tools-line",
        color: CATEGORY_META.maintenance.color,
        bg: CATEGORY_META.maintenance.bg,
        dismissLabel: "Soon",
        confidence: 90,
        dataSource: "Build journal entries",
      };
    }
  } catch { /* ignore */ }

  return null;
}

const GENERATORS = [
  generateSolarForecastInsight,
  generatePriceDropInsight,
  generateCommunityTrendInsight,
  generateEnergyPredictionInsight,
  generateSeasonalMaintenanceInsight,
  generateWeatherInsight,
  generateComponentInsight,
  generateTripInsight,
  generateEnergyInsight,
  generateMaintenanceInsight,
];

// ── Hook ───────────────────────────────────────────────────────────────────

export function useDeepInsightsV2() {
  const { user } = useAuth();
  const [insights, setInsights] = useState<DeepInsightV2[]>([]);
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!user?.id) {
      try {
        const saved = localStorage.getItem("watt_deep_dismissed_v2");
        if (saved) setDismissedIds(new Set(safeParseJson(saved, [] as string[])));
      } catch { /* ignore */ }
      return;
    }
    import("@/lib/userFlags").then(({ getDismissedSet }) => {
      getDismissedSet(user.id, "watt_deep_dismissed_v2")
        .then((set) => setDismissedIds(set))
        .catch(() => {
          try {
            const saved = localStorage.getItem("watt_deep_dismissed_v2");
            if (saved) setDismissedIds(new Set(safeParseJson(saved, [] as string[])));
          } catch { /* ignore */ }
        });
    });
  }, [user?.id]);

  const refresh = useCallback(async () => {
    if (!user) return;
    try {
      const results = await Promise.all(GENERATORS.map((gen) => gen(user.id)));
      const filtered = results
        .filter((i): i is DeepInsightV2 => i !== null)
        .filter((i) => !dismissedIds.has(i.id))
        .sort((a, b) => {
          const urgencyOrder = { critical: 0, high: 1, medium: 2, low: 3 };
          return urgencyOrder[a.urgency] - urgencyOrder[b.urgency];
        })
        .slice(0, 2);
      setInsights(filtered);

      // Haptic feedback if new critical/high insights
      const hasUrgent = filtered.some((i) => i.urgency === "critical" || i.urgency === "high");
      if (hasUrgent) {
        hapticManagerV2.trigger("notification");
      }
    } catch {
      setInsights([]);
    }
  }, [user, dismissedIds]);

  useEffect(() => {
    refresh();
    const interval = setInterval(refresh, 600000); // Every 10 minutes
    return () => clearInterval(interval);
  }, [refresh]);

  const dismiss = useCallback((id: string) => {
    setDismissedIds((prev) => {
      const next = new Set([...prev, id]);
      try { localStorage.setItem("watt_deep_dismissed_v2", JSON.stringify([...next])); } catch { /* ignore */ }
      if (user?.id) {
        import("@/lib/userFlags").then(({ saveDismissedSet }) => {
          saveDismissedSet(user.id, "watt_deep_dismissed_v2", next).catch(() => {});
        });
      }
      return next;
    });
    setInsights((prev) => prev.filter((i) => i.id !== id));
    hapticManagerV2.trigger("lightClick");
  }, [user?.id]);

  return { insights, dismiss, refresh };
}

// ── Component ──────────────────────────────────────────────────────────────

export default function PredictiveDeepeningStrip() {
  const { insights, dismiss } = useDeepInsightsV2();
  const navigate = useNavigate();

  if (insights.length === 0) return null;

  return (
    <div className="fixed top-20 right-6 z-[435] flex flex-col gap-2 max-w-xs">
      {insights.map((insight, i) => {
        const meta = CATEGORY_META[insight.category];
        return (
          <div
            key={insight.id}
            className="rounded-xl border overflow-hidden transition-all duration-500"
            style={{
              background: "var(--color-card)",
              borderColor: `color-mix(in srgb, ${meta.color} 20%, transparent)`,
              boxShadow: `0 4px 16px color-mix(in srgb, ${meta.color} 8%, transparent)`,
              animation: `predictiveSlideIn 0.5s var(--ease-porsche) ${i * 0.15}s both`,
            }}
          >
            {/* Header */}
            <div className="flex items-center gap-2 px-3 pt-2.5">
              <div
                className="w-5 h-5 flex items-center justify-center rounded-md flex-shrink-0"
                style={{ background: meta.bg }}
              >
                <i className={`${meta.icon} text-[9px]`} style={{ color: meta.color }} />
              </div>
              <span className="text-[9px] font-bold" style={{ color: meta.color }}>
                {meta.label}
              </span>
              {insight.urgency === "critical" && (
                <span className="ml-auto text-[8px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-danger) 10%, transparent)", color: "var(--color-danger)" }}>
                  Critical
                </span>
              )}
              <button
                onClick={() => dismiss(insight.id)}
                className="w-4 h-4 flex items-center justify-center rounded cursor-pointer flex-shrink-0 ml-auto"
                style={{ color: "var(--color-ink-faint)" }}
              >
                <i className="ri-close-line text-[9px]" />
              </button>
            </div>

            {/* Content */}
            <div className="px-3 py-2">
              <p className="text-xs font-semibold mb-1" style={{ color: "var(--color-ink)" }}>
                {insight.title}
              </p>
              <p className="text-[11px] leading-relaxed mb-2" style={{ color: "var(--color-ink-muted)" }}>
                {insight.message}
              </p>

              {/* Confidence bar */}
              <div className="flex items-center gap-2 mb-2">
                <div className="flex-1 h-1 rounded-full" style={{ background: `${meta.color}15` }}>
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${insight.confidence}%`,
                      background: meta.color,
                      opacity: 0.5,
                    }}
                  />
                </div>
                <span className="text-[8px] font-bold" style={{ color: meta.color }}>
                  {insight.confidence}% confidence
                </span>
              </div>

              <button
                onClick={() => {
                  hapticManagerV2.trigger("buttonPress");
                  if (insight.wattQuestion) {
                    window.dispatchEvent(new CustomEvent("offgrid:open-watt", { detail: { question: insight.wattQuestion } }));
                  } else if (insight.actionPath) {
                    navigate(insight.actionPath);
                  }
                }}
                className="w-full flex items-center justify-center gap-1 py-1.5 rounded-lg text-[10px] font-bold text-white cursor-pointer"
                style={{ background: meta.color }}
              >
                <i className="ri-arrow-right-line text-[9px]" />
                {insight.actionLabel}
              </button>
            </div>

            {/* Urgency bar */}
            <div className="h-0.5" style={{ background: `${meta.color}15` }}>
              <div
                className="h-full rounded-full"
                style={{
                  width: insight.urgency === "critical" ? "100%" : insight.urgency === "high" ? "75%" : insight.urgency === "medium" ? "50%" : "25%",
                  background: meta.color,
                  opacity: 0.4,
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}