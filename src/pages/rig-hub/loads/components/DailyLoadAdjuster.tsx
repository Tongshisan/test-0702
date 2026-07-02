import { useState, useMemo, useEffect } from "react";
import {
  LoadItem,
  Season,
  SEASONS,
  SEASON_LABELS,
  SEASON_ICONS,
  SEASON_COLORS,
  SavedLoadProfile,
} from "@/pages/rig-hub/loads/data";
import PriorityBadge from "@/pages/rig-hub/loads/components/PriorityBadge";
import { calcDailyWh } from "@/pages/rig-hub/loads/lib/concurrentWarnings";
import { fetch14DayForecast, DailyForecast } from "@/lib/weatherForecast";

interface Adjustment {
  loadId: string;
  loadLabel: string;
  loadIcon: string;
  currentHours: number;
  suggestedHours: number;
  reason: string;
  impactWh: number;
  autonomyDelta: number; // days
}

interface Props {
  profile: SavedLoadProfile;
  color: string;
  currentSeason: Season;
  seasonalOverrides?: Record<string, { enabled?: boolean; hoursPerDay?: number; cycleCount?: number; cycleDurationMinutes?: number }>;
  locationLat?: number | null;
  locationLon?: number | null;
  locationName?: string;
  batteryAh?: number;
  batteryVoltage?: number;
  solarWatts?: number;
  onApplyAdjustment?: (loadId: string, newHours: number) => void;
}

function getSeasonalHours(load: LoadItem, season: Season, overrides?: Record<string, { enabled?: boolean; hoursPerDay?: number; cycleCount?: number; cycleDurationMinutes?: number }>): number {
  const k = `${load.id}-${season}`;
  const ov = overrides?.[k];
  if (ov?.hoursPerDay !== undefined) return ov.hoursPerDay;
  if (load.usageMode === "cyclic" && load.cycleCount && load.cycleDurationMinutes) {
    return (load.cycleCount * load.cycleDurationMinutes) / 60;
  }
  return load.hoursPerDay;
}

function isSeasonallyEnabled(load: LoadItem, season: Season, overrides?: Record<string, { enabled?: boolean }>): boolean {
  const k = `${load.id}-${season}`;
  const ov = overrides?.[k];
  if (ov && "enabled" in ov) return ov.enabled ?? true;
  const presetSeasons = (load as LoadItem & { seasons?: string[] }).seasons;
  if (presetSeasons && presetSeasons.length > 0) return presetSeasons.includes(season);
  return true;
}

function detectSeason(): Season {
  const month = new Date().getMonth(); // 0-11
  if (month >= 2 && month <= 4) return "spring";
  if (month >= 5 && month <= 7) return "summer";
  if (month >= 8 && month <= 10) return "autumn";
  return "winter";
}

function generateAdjustments(
  loads: LoadItem[],
  season: Season,
  forecast: DailyForecast | null,
  overrides?: Record<string, { enabled?: boolean; hoursPerDay?: number; cycleCount?: number; cycleDurationMinutes?: number }>
): Adjustment[] {
  const adjustments: Adjustment[] = [];
  const temp = forecast?.tempMax ?? 25;
  const cloud = forecast?.cloudCover ?? 30;

  for (const load of loads) {
    if (!isSeasonallyEnabled(load, season, overrides)) continue;
    if ((load.priority ?? "flexible") !== "flexible") continue; // Only adjust flexible loads

    const currentHours = getSeasonalHours(load, season, overrides);
    let suggestedHours = currentHours;
    let reason = "";

    // Climate loads — adjust based on temperature
    if (load.concurrentGroup === "climate" || load.category === "Climate" || load.category === "Heating") {
      if (load.seasons?.includes("summer") && temp < 22) {
        // Cool day — reduce aircon
        suggestedHours = Math.max(0.5, currentHours * 0.3);
        reason = `Only ${temp}°C today — much cooler than typical summer. Reduce ${load.label} to save energy.`;
      } else if (load.seasons?.includes("summer") && temp > 35) {
        // Hot day — increase aircon (but warn)
        suggestedHours = Math.min(8, currentHours * 1.3);
        reason = `${temp}°C today — hotter than usual. ${load.label} will need to run longer.`;
      } else if (load.seasons?.includes("winter") && temp > 18) {
        // Mild winter day — reduce heating
        suggestedHours = Math.max(0.5, currentHours * 0.4);
        reason = `Mild ${temp}°C today — warmer than typical winter. Reduce ${load.label} to save energy.`;
      }
    }

    // Opportunistic loads — reduce if cloudy
    if ((load.priority ?? "flexible") === "opportunistic" && cloud > 70) {
      suggestedHours = Math.max(0.25, currentHours * 0.5);
      reason = `${cloud}% cloud cover today — limited solar. Reduce ${load.label} to preserve battery.`;
    }

    // Cooking loads — no weather adjustment, but flag high-draw combinations
    if (load.concurrentGroup === "cooking" && load.watts > 1500) {
      // No hour adjustment, but we could suggest staggering
      continue;
    }

    if (Math.abs(suggestedHours - currentHours) > 0.25) {
      const impactWh = load.watts * (currentHours - suggestedHours) * load.qty * (load.loadCycle ?? 1);
      // Rough autonomy delta: 1 day per ~500Wh saved (very rough)
      const autonomyDelta = impactWh / 500;
      adjustments.push({
        loadId: load.id,
        loadLabel: load.label,
        loadIcon: load.icon,
        currentHours,
        suggestedHours,
        reason,
        impactWh,
        autonomyDelta,
      });
    }
  }

  return adjustments.sort((a, b) => Math.abs(b.impactWh) - Math.abs(a.impactWh));
}

export default function DailyLoadAdjuster({
  profile,
  color,
  currentSeason,
  seasonalOverrides,
  locationLat,
  locationLon,
  locationName,
  batteryAh = 200,
  batteryVoltage = 24,
  solarWatts = 400,
  onApplyAdjustment,
}: Props) {
  const [forecast, setForecast] = useState<DailyForecast | null>(null);
  const [loadingForecast, setLoadingForecast] = useState(false);
  const [accepted, setAccepted] = useState<Set<string>>(new Set());
  const [ignored, setIgnored] = useState<Set<string>>(new Set());
  const [expanded, setExpanded] = useState(false);

  const allLoads = useMemo(() => [...profile.dcLoads, ...profile.acLoads], [profile]);
  const detectedSeason = detectSeason();

  // Fetch today's forecast
  useEffect(() => {
    if (!locationLat || !locationLon) return;
    setLoadingForecast(true);
    fetch14DayForecast(locationLat, locationLon).then((forecasts) => {
      if (forecasts && forecasts.length > 0) {
        setForecast(forecasts[0]);
      }
      setLoadingForecast(false);
    }).catch(() => setLoadingForecast(false));
  }, [locationLat, locationLon]);

  const adjustments = useMemo(() => {
    return generateAdjustments(allLoads, currentSeason, forecast, seasonalOverrides);
  }, [allLoads, currentSeason, forecast, seasonalOverrides]);

  const pendingAdjustments = adjustments.filter((a) => !accepted.has(a.loadId) && !ignored.has(a.loadId));

  // Calculate baseline and adjusted totals
  const baselineWh = useMemo(() => {
    return allLoads
      .filter((l) => isSeasonallyEnabled(l, currentSeason, seasonalOverrides))
      .reduce((s, l) => s + calcDailyWh(l), 0);
  }, [allLoads, currentSeason, seasonalOverrides]);

  const adjustedWh = useMemo(() => {
    let total = baselineWh;
    for (const adj of adjustments) {
      if (accepted.has(adj.loadId)) {
        const load = allLoads.find((l) => l.id === adj.loadId);
        if (load) {
          total -= load.watts * (adj.currentHours - adj.suggestedHours) * load.qty * (load.loadCycle ?? 1);
        }
      }
    }
    return total;
  }, [baselineWh, adjustments, accepted, allLoads]);

  // Rough autonomy calculation
  const batteryWh = batteryAh * batteryVoltage;
  const solarWh = (forecast?.solarHours ?? 5) * solarWatts * 0.8; // 80% efficiency
  const netWh = adjustedWh - solarWh;
  const autonomyDays = netWh > 0 ? Math.max(0.5, batteryWh / netWh) : 99;
  const baselineAutonomy = baselineWh > solarWh ? Math.max(0.5, batteryWh / (baselineWh - solarWh)) : 99;

  const handleAccept = (adj: Adjustment) => {
    setAccepted((prev) => new Set([...prev, adj.loadId]));
    onApplyAdjustment?.(adj.loadId, adj.suggestedHours);
  };

  const handleIgnore = (adj: Adjustment) => {
    setIgnored((prev) => new Set([...prev, adj.loadId]));
  };

  const handleAcceptAll = () => {
    for (const adj of pendingAdjustments) {
      setAccepted((prev) => new Set([...prev, adj.loadId]));
      onApplyAdjustment?.(adj.loadId, adj.suggestedHours);
    }
  };

  // Collapsed view
  if (!expanded) {
    return (
      <div
        className="rounded-xl border p-4 cursor-pointer transition-all hover:bg-[var(--color-surface)]"
        style={{ borderColor: `${color}30`, background: `${color}06` }}
        onClick={() => setExpanded(true)}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 flex items-center justify-center rounded-xl" style={{ backgroundColor: `${color}15` }}>
              <i className="ri-sun-cloudy-line text-lg" style={{ color }} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-[var(--color-ink-primary)]">Today's Load Plan</h3>
                {pendingAdjustments.length > 0 && (
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full border" style={{ background: "color-mix(in srgb, var(--color-warning) 6%, transparent)", color: "var(--color-warning)", borderColor: "color-mix(in srgb, var(--color-warning) 20%, transparent)" }}>
                    {pendingAdjustments.length} suggestion{pendingAdjustments.length !== 1 ? "s" : ""}
                  </span>
                )}
              </div>
              <p className="text-xs text-[var(--color-ink-secondary)]">
                {forecast
                  ? `${forecast.tempMax}°C · ${forecast.cloudCover}% cloud · ${SEASON_LABELS[currentSeason]} baseline`
                  : loadingForecast
                  ? "Checking weather..."
                  : locationName
                  ? `No weather data for ${locationName}`
                  : "Set your location for weather-aware planning"}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-right">
              <p className="text-lg font-bold text-[var(--color-ink-primary)]">{autonomyDays.toFixed(1)}d</p>
              <p className="text-[10px] text-[var(--color-ink-muted)]">autonomy</p>
            </div>
            <div className="w-8 h-8 flex items-center justify-center rounded-lg bg-[var(--color-surface)]">
              <i className="ri-arrow-down-s-line text-[var(--color-ink-muted)]" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-[var(--color-surface-border)] bg-[var(--color-card)] overflow-hidden">
      {/* Header */}
      <div className="p-4 border-b border-[var(--color-surface-border)]" style={{ background: `${color}08` }}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 flex items-center justify-center rounded-xl" style={{ backgroundColor: `${color}15` }}>
              <i className="ri-sun-cloudy-line text-lg" style={{ color }} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[var(--color-ink-primary)]">Today's Load Plan</h3>
              <p className="text-xs text-[var(--color-ink-secondary)]">
                {forecast
                  ? `${forecast.tempMax}°C · ${forecast.cloudCover}% cloud · ${SEASON_LABELS[currentSeason]} baseline`
                  : loadingForecast
                  ? "Checking weather..."
                  : "Weather data unavailable"}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {pendingAdjustments.length > 1 && (
              <button
                onClick={handleAcceptAll}
                className="px-3 py-1.5 rounded-lg text-xs font-bold text-white transition-all cursor-pointer"
                style={{ backgroundColor: color }}
              >
                Accept All
              </button>
            )}
            <button
              onClick={() => setExpanded(false)}
              className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-[var(--color-surface)] text-[var(--color-ink-muted)] hover:text-[var(--color-ink-secondary)] transition-all cursor-pointer"
            >
              <i className="ri-arrow-up-s-line" />
            </button>
          </div>
        </div>

        {/* Summary bar */}
        <div className="grid grid-cols-3 gap-3 mt-3">
          <div className="bg-[var(--color-surface)] rounded-lg p-2.5 border border-[var(--color-surface-border)]">
            <p className="text-[10px] text-[var(--color-ink-muted)] uppercase tracking-wider">Baseline</p>
            <p className="text-sm font-bold text-[var(--color-ink-primary)]">{baselineWh >= 1000 ? `${(baselineWh / 1000).toFixed(1)}kWh` : `${Math.round(baselineWh)}Wh`}</p>
          </div>
          <div className="bg-[var(--color-surface)] rounded-lg p-2.5 border border-[var(--color-surface-border)]">
            <p className="text-[10px] text-[var(--color-ink-muted)] uppercase tracking-wider">Adjusted</p>
            <p className="text-sm font-bold" style={{ color }}>
              {adjustedWh >= 1000 ? `${(adjustedWh / 1000).toFixed(1)}kWh` : `${Math.round(adjustedWh)}Wh`}
            </p>
          </div>
          <div className="bg-[var(--color-surface)] rounded-lg p-2.5 border border-[var(--color-surface-border)]">
            <p className="text-[10px] text-[var(--color-ink-muted)] uppercase tracking-wider">Autonomy</p>
            <p className="text-sm font-bold text-[var(--color-ink-primary)]">{autonomyDays.toFixed(1)}d</p>
            {autonomyDays > baselineAutonomy && (
              <p className="text-[9px]" style={{ color: "var(--color-success)" }}>+{(autonomyDays - baselineAutonomy).toFixed(1)}d vs baseline</p>
            )}
          </div>
        </div>
      </div>

      {/* Adjustments list */}
      <div className="p-4 flex flex-col gap-3">
        {pendingAdjustments.length === 0 ? (
          <div className="text-center py-6">
            <div className="w-12 h-12 flex items-center justify-center rounded-xl mx-auto mb-3" style={{ background: "color-mix(in srgb, var(--color-success) 8%, transparent)", border: "1px solid color-mix(in srgb, var(--color-success) 20%, transparent)" }}>
              <i className="ri-check-double-line text-xl" style={{ color: "var(--color-success)" }} />
            </div>
            <p className="text-sm font-semibold text-[var(--color-ink-primary)]">All caught up!</p>
            <p className="text-xs text-[var(--color-ink-secondary)] mt-1">
              {accepted.size > 0
                ? `${accepted.size} adjustment${accepted.size !== 1 ? "s" : ""} applied for today.`
                : "No weather-based adjustments needed today."}
            </p>
          </div>
        ) : (
          pendingAdjustments.map((adj) => (
            <div
              key={adj.loadId}
              className="rounded-xl border border-[var(--color-surface-border)] bg-[var(--color-card)] p-3 flex flex-col gap-2.5"
            >
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ backgroundColor: `${color}12` }}>
                  <i className={`${adj.loadIcon} text-xs`} style={{ color }} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-sm font-semibold text-[var(--color-ink-primary)]">{adj.loadLabel}</p>
                    <PriorityBadge priority="flexible" size="xs" />
                  </div>
                  <p className="text-xs text-[var(--color-ink-secondary)] mt-0.5">{adj.reason}</p>
                </div>
                <div className="flex flex-col items-end flex-shrink-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs text-[var(--color-ink-muted)] line-through">{adj.currentHours.toFixed(1)}h</span>
                    <i className="ri-arrow-right-line text-[10px] text-[var(--color-ink-muted)]" />
                    <span className="text-sm font-bold" style={{ color }}>{adj.suggestedHours.toFixed(1)}h</span>
                  </div>
                  <span className="text-[10px]" style={{ color: "var(--color-success)" }}>
                    Save {Math.abs(Math.round(adj.impactWh))}Wh
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleAccept(adj)}
                  className="flex-1 py-2 rounded-lg text-xs font-bold text-white transition-all cursor-pointer"
                  style={{ backgroundColor: color }}
                >
                  <i className="ri-check-line mr-1" />Accept
                </button>
                <button
                  onClick={() => {
                    const newHours = prompt(`Adjust hours for ${adj.loadLabel}:`, adj.suggestedHours.toFixed(1));
                    if (newHours !== null) {
                      const parsed = parseFloat(newHours);
                      if (!isNaN(parsed) && parsed >= 0) {
                        onApplyAdjustment?.(adj.loadId, parsed);
                        setAccepted((prev) => new Set([...prev, adj.loadId]));
                      }
                    }
                  }}
                  className="flex-1 py-2 rounded-lg text-xs font-bold border border-[var(--color-surface-border)] text-[var(--color-ink-secondary)] hover:text-[var(--color-ink-primary)] hover:border-[#c8d4ca] transition-all cursor-pointer"
                >
                  <i className="ri-edit-line mr-1" />Modify
                </button>
                <button
                  onClick={() => handleIgnore(adj)}
                  className="flex-1 py-2 rounded-lg text-xs font-bold border border-[var(--color-surface-border)] text-[var(--color-ink-muted)] hover:text-[var(--color-ink-secondary)] hover:border-[#c8d4ca] transition-all cursor-pointer"
                >
                  <i className="ri-close-line mr-1" />Ignore
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
