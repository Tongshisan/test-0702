import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import type { TripViabilityResult } from "@/lib/tripViability";
import type { OffGridSystem } from "@/lib/systemData";

interface Props {
  tripId: string;
  tripName: string;
  stops: Array<{
    id: string;
    location_name: string;
    arrive_date: string | null;
    depart_date: string | null;
    nights: number | null;
    avg_sun_hours: number | null;
    weather_cloud_cover: number | null;
    weather_rain_chance: number | null;
    order_index: number;
    distance_from_prev_km?: number | null;
  }>;
  viabilityResult: TripViabilityResult | null;
  system: OffGridSystem | null;
}

interface BriefingData {
  greeting: string;
  currentStop: {
    name: string;
    dayNumber: number;
    totalDays: number;
    nightsRemaining: number;
  } | null;
  batteryStatus: {
    currentSoc: number | null;
    projectedSoc: number | null;
    status: "good" | "watch" | "critical";
  };
  todayWeather: {
    cloudCover: number | null;
    rainChance: number | null;
    effectiveSunHours: number | null;
  };
  departureForecast: {
    nextStopName: string | null;
    projectedArrivalSoc: number | null;
    drivingDistanceKm: number | null;
  } | null;
  recommendation: string | null;
}

export default function TripAwareBriefing({ tripId, tripName, stops, viabilityResult, system }: Props) {
  const [briefing, setBriefing] = useState<BriefingData | null>(null);
  const [loading, setLoading] = useState(true);
  const [aiMessage, setAiMessage] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);

  useEffect(() => {
    const buildBriefing = async () => {
      if (!stops.length || !system) {
        setLoading(false);
        return;
      }

      const today = new Date();
      today.setHours(0, 0, 0, 0);

      let currentStopIndex = -1;
      let currentStop = null;
      for (let i = 0; i < stops.length; i++) {
        const s = stops[i];
        if (!s.arrive_date) continue;
        const arrive = new Date(s.arrive_date);
        arrive.setHours(0, 0, 0, 0);
        const depart = s.depart_date ? new Date(s.depart_date) : new Date(arrive.getTime() + (s.nights ?? 1) * 86400000);
        depart.setHours(0, 0, 0, 0);
        if (today >= arrive && today < depart) {
          currentStopIndex = i;
          currentStop = s;
          break;
        }
      }

      if (currentStopIndex === -1) {
        for (let i = 0; i < stops.length; i++) {
          const s = stops[i];
          if (!s.arrive_date) continue;
          const arrive = new Date(s.arrive_date);
          arrive.setHours(0, 0, 0, 0);
          if (today < arrive) {
            currentStopIndex = i;
            currentStop = s;
            break;
          }
        }
      }

      // Get latest monitoring SoC from real data
      let currentSoc: number | null = null;
      try {
        const { data } = await supabase
          .from("monitoring_readings")
          .select("soc_percent")
          .eq("system_id", system.id)
          .order("recorded_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        if (data) currentSoc = data.soc_percent as number;
        // Also check soc_history as fallback
        if (currentSoc === null) {
          const { data: socHistory } = await supabase
            .from("soc_history")
            .select("soc_percent")
            .eq("system_id", system.id)
            .order("recorded_at", { ascending: false })
            .limit(1)
            .maybeSingle();
          if (socHistory) currentSoc = socHistory.soc_percent as number;
        }
      } catch { /* ignore */ }

      const viabilityStop = currentStopIndex >= 0 ? viabilityResult?.stops[currentStopIndex] : null;
      const projectedSoc = viabilityStop?.endingSocPct ?? null;

      const cloudCover = currentStop?.weather_cloud_cover ?? 0;
      const psh = currentStop?.avg_sun_hours ?? 5;
      const cloudFactor = Math.max(0.2, 1 - (cloudCover / 100) * 0.6);
      const effectiveSun = psh * cloudFactor;

      const socToUse = currentSoc ?? projectedSoc ?? 50;
      const batteryStatus: BriefingData["batteryStatus"] = {
        currentSoc: currentSoc,
        projectedSoc: projectedSoc,
        status: socToUse >= 60 ? "good" : socToUse >= 30 ? "watch" : "critical",
      };

      const nextStop = currentStopIndex >= 0 && currentStopIndex < stops.length - 1 ? stops[currentStopIndex + 1] : null;
      const nextViability = currentStopIndex >= 0 && currentStopIndex < (viabilityResult?.stops.length ?? 0) - 1
        ? viabilityResult?.stops[currentStopIndex + 1]
        : null;

      const departureForecast: BriefingData["departureForecast"] = nextStop ? {
        nextStopName: nextStop.location_name,
        projectedArrivalSoc: nextViability?.startingSocPct ?? null,
        drivingDistanceKm: nextStop.distance_from_prev_km ?? null,
      } : null;

      let recommendation: string | null = null;
      if (batteryStatus.status === "critical") {
        recommendation = "Battery is critically low. Run your engine or plug into shore power now.";
      } else if (batteryStatus.status === "watch") {
        recommendation = `Only ${Math.round(effectiveSun)}h effective sun today. Consider reducing loads or deploying portable panels.`;
      } else if (cloudCover > 70) {
        recommendation = `Heavy cloud cover (${cloudCover}%) expected. Solar will be reduced by ~${Math.round((1 - cloudFactor) * 100)}%.`;
      } else if (departureForecast && departureForecast.projectedArrivalSoc != null && departureForecast.projectedArrivalSoc < 40) {
        recommendation = `You&apos;ll arrive at ${departureForecast.nextStopName} with only ${departureForecast.projectedArrivalSoc}% battery. Consider charging before you leave.`;
      }

      const totalNights = stops.reduce((a, s) => a + (s.nights ?? 1), 0);
      let dayNumber = 1;
      if (currentStop && currentStop.arrive_date) {
        const tripStart = new Date(stops[0].arrive_date ?? today);
        tripStart.setHours(0, 0, 0, 0);
        const diffMs = today.getTime() - tripStart.getTime();
        dayNumber = Math.max(1, Math.floor(diffMs / 86400000) + 1);
      }

      const nightsRemaining = currentStop && currentStop.depart_date
        ? Math.max(0, Math.ceil((new Date(currentStop.depart_date).getTime() - today.getTime()) / 86400000))
        : currentStop?.nights ?? 1;

      const hour = today.getHours();
      const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

      setBriefing({
        greeting,
        currentStop: currentStop ? {
          name: currentStop.location_name,
          dayNumber,
          totalDays: totalNights,
          nightsRemaining,
        } : null,
        batteryStatus,
        todayWeather: {
          cloudCover: currentStop?.weather_cloud_cover ?? null,
          rainChance: currentStop?.weather_rain_chance ?? null,
          effectiveSunHours: effectiveSun,
        },
        departureForecast,
        recommendation,
      });

      setLoading(false);
    };

    buildBriefing();
  }, [stops, viabilityResult, system, tripId]);

  const fetchAiBriefing = async () => {
    if (!briefing || !system) return;
    setAiLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("morning-briefing", {
        body: {
          context: {
            greeting: briefing.greeting,
            systemName: system.name,
            systemType: system.type,
            voltage: system.voltage,
            location: briefing.currentStop?.name ?? "unknown",
            avgSunHours: briefing.todayWeather.effectiveSunHours?.toFixed(1) ?? "5",
            currentSoc: briefing.batteryStatus.currentSoc ?? briefing.batteryStatus.projectedSoc ?? 50,
            endOfDaySocProjected: briefing.batteryStatus.projectedSoc ?? 50,
            dailyYieldWh: Math.round((system.existingComponents.panels?.watts ?? 0) * (system.existingComponents.panels?.qty ?? 0) * (briefing.todayWeather.effectiveSunHours ?? 5) * 0.8),
            dailyLoadWh: Math.round((system.existingComponents.battery?.ah ?? 100) * (system.existingComponents.battery?.qty ?? 1) * system.voltage * 0.3),
            netDailyWh: 0,
            batteryAh: system.existingComponents.battery?.ah ?? 100,
            batteryChemistry: system.existingComponents.battery?.chemistry ?? "lifepo4",
            panelWatts: (system.existingComponents.panels?.watts ?? 0) * (system.existingComponents.panels?.qty ?? 0),
            hasPanels: !!system.existingComponents.panels,
            hasBattery: !!system.existingComponents.battery,
            hasLoads: true,
            mood: "okay",
            moodLabel: "On a trip",
            moodToneInstruction: "warm, practical, and trip-aware — give one clear action for today",
            portableDeployed: false,
            droveToday: false,
            shorePower: false,
            arrivedAt: briefing.currentStop?.name,
          },
        },
      });
      if (!error && data?.briefing) {
        setAiMessage(data.briefing);
      }
    } catch (err) {
      console.error("AI briefing error:", err);
    }
    setAiLoading(false);
  };

  if (loading) {
    return (
      <div className="rounded-2xl border p-4" style={{ background: "var(--color-card)", borderColor: "var(--color-border-light)" }}>
        <div className="h-4 w-40 rounded animate-pulse mb-2" style={{ background: "var(--color-surface-muted)" }} />
        <div className="h-12 rounded-xl animate-pulse" style={{ background: "var(--color-surface-muted)" }} />
      </div>
    );
  }

  if (!briefing) return null;

  const statusColor = briefing.batteryStatus.status === "good" ? "var(--color-success)" : briefing.batteryStatus.status === "watch" ? "var(--color-warning)" : "var(--color-danger)";
  const statusBg = briefing.batteryStatus.status === "good" ? "rgba(74,138,74,0.06)" : briefing.batteryStatus.status === "watch" ? "rgba(234,179,8,0.06)" : "rgba(239,68,68,0.06)";
  const statusBorder = briefing.batteryStatus.status === "good" ? "rgba(74,138,74,0.15)" : briefing.batteryStatus.status === "watch" ? "rgba(234,179,8,0.15)" : "rgba(239,68,68,0.15)";

  return (
    <div className="rounded-2xl border overflow-hidden" style={{ background: "var(--color-card)", borderColor: "var(--color-border-light)" }}>
      <div className="p-4" style={{ background: statusBg, borderBottom: `1px solid ${statusBorder}` }}>
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <i className="ri-sun-foggy-line text-sm" style={{ color: statusColor }} />
            <p className="text-sm font-black" style={{ color: "var(--color-ink)" }}>
              {briefing.greeting}
            </p>
          </div>
          <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-full" style={{ background: `${statusColor}15`, border: `1px solid ${statusColor}30` }}>
            <div className="w-1.5 h-1.5 rounded-full" style={{ background: statusColor }} />
            <span className="text-[10px] font-bold" style={{ color: statusColor }}>
              {briefing.batteryStatus.status === "good" ? "All good" : briefing.batteryStatus.status === "watch" ? "Watch battery" : "Critical"}
            </span>
          </div>
        </div>

        {briefing.currentStop && (
          <p className="text-[11px] mb-2" style={{ color: "var(--color-ink-muted)" }}>
            Day {briefing.currentStop.dayNumber} of {briefing.currentStop.totalDays} · {briefing.currentStop.name}
            {briefing.currentStop.nightsRemaining > 0 && ` · ${briefing.currentStop.nightsRemaining} night${briefing.currentStop.nightsRemaining !== 1 ? "s" : ""} remaining`}
          </p>
        )}

        {/* Battery */}
        <div className="flex items-center gap-3 mb-2">
          <div className="flex-1">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[10px] font-bold" style={{ color: "var(--color-ink-faint)" }}>Battery</span>
              <span className="text-[10px] font-black" style={{ color: statusColor }}>
                {briefing.batteryStatus.currentSoc != null ? `${briefing.batteryStatus.currentSoc}% (live)` : `${briefing.batteryStatus.projectedSoc}% (projected)`}
              </span>
            </div>
            <div className="h-2 rounded-full overflow-hidden" style={{ background: "var(--color-surface-muted)" }}>
              <div
                className="h-full rounded-full transition-all"
                style={{
                  width: `${Math.min(100, briefing.batteryStatus.currentSoc ?? briefing.batteryStatus.projectedSoc ?? 50)}%`,
                  background: statusColor,
                }}
              />
            </div>
          </div>
        </div>

        {/* Today's weather */}
        <div className="flex items-center gap-3 flex-wrap">
          {briefing.todayWeather.effectiveSunHours != null && (
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-warning) 8%, transparent)", color: "var(--color-build, var(--color-warning))" }}>
              <i className="ri-sun-line mr-1" />{briefing.todayWeather.effectiveSunHours.toFixed(1)}h effective sun
            </span>
          )}
          {briefing.todayWeather.cloudCover != null && briefing.todayWeather.cloudCover > 50 && (
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-warning) 8%, transparent)", color: "var(--color-warning)" }}>
              <i className="ri-cloud-line mr-1" />{briefing.todayWeather.cloudCover}% cloud
            </span>
          )}
          {briefing.todayWeather.rainChance != null && briefing.todayWeather.rainChance > 40 && (
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-secondary-100/60 text-secondary-700">
              <i className="ri-rainy-line mr-1" />{briefing.todayWeather.rainChance}% rain
            </span>
          )}
        </div>
      </div>

      {/* Recommendation */}
      {briefing.recommendation && (
        <div className="px-4 py-3 border-b" style={{ borderColor: "var(--color-border-light)" }}>
          <div className="flex items-start gap-2">
            <i className="ri-lightbulb-flash-line text-sm flex-shrink-0 mt-0.5" style={{ color: "var(--color-build, var(--color-warning))" }} />
            <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink)" }}>{briefing.recommendation}</p>
          </div>
        </div>
      )}

      {/* Departure forecast */}
      {briefing.departureForecast && (
        <div className="px-4 py-3 border-b" style={{ borderColor: "var(--color-border-light)", background: "var(--color-surface)" }}>
          <p className="text-[10px] font-bold uppercase tracking-wider mb-1.5" style={{ color: "var(--color-ink-faint)" }}>Leaving tomorrow?</p>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[11px]" style={{ color: "var(--color-ink)" }}>
              Arrive at <strong>{briefing.departureForecast.nextStopName}</strong>
              {briefing.departureForecast.projectedArrivalSoc != null && ` with ~${briefing.departureForecast.projectedArrivalSoc}% battery`}
            </span>
            {briefing.departureForecast.drivingDistanceKm != null && (
              <span className="text-[10px] px-2 py-0.5 rounded-full" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)" }}>
                <i className="ri-road-map-line mr-1" />{briefing.departureForecast.drivingDistanceKm} km
              </span>
            )}
          </div>
        </div>
      )}

      {/* AI-enhanced message */}
      {aiMessage ? (
        <div className="px-4 py-3">
          <p className="text-[11px] leading-relaxed italic" style={{ color: "var(--color-ink-muted)" }}>"{aiMessage}"</p>
        </div>
      ) : (
        <div className="px-4 py-3">
          <button
            onClick={fetchAiBriefing}
            disabled={aiLoading}
            className="flex items-center gap-2 text-[11px] font-semibold cursor-pointer transition-all"
            style={{ color: "var(--color-build, var(--color-warning))" }}
          >
            <i className={`ri-sparkling-line ${aiLoading ? "animate-pulse" : ""}`} />
            {aiLoading ? "Getting your briefing..." : "Get AI-powered briefing"}
          </button>
        </div>
      )}
    </div>
  );
}