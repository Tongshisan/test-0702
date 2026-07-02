import { useState, useCallback, useMemo, useEffect } from "react";
import { type LoadPlannerRigProps, type LoadInstance, type TimeSegment } from "./types";
import { type SeasonKey } from "@/lib/seasonDetect";
import {
  LOAD_CATALOG,
  getCategoryBgClass,
  getCategoryTextClass,
  getCategoryBorderClass,
  getSeasonColor,
  instanceFromCatalog,
  getWattageColor,
} from "./catalog";
import { calcEnergy, fmtWh, loadDailyWh, totalDailyWhForSeason, calcPeakCoincidence } from "./energy";
import LoadCard from "./LoadCard";
import { useDbAppliances } from "./useDbAppliances";
import TimelinePreview from "@/components/feature/wizard/loads/TimelinePreview";
import { type TimelineBar } from "@/components/feature/wizard/loads/types";

function segDuration(s: { startHour: number; endHour: number }): number {
  if (s.endHour === s.startHour) return 24;
  return s.endHour >= s.startHour ? s.endHour - s.startHour : (24 - s.startHour) + s.endHour;
}

function totalSegDuration(segs: { startHour: number; endHour: number }[]): number {
  return segs.reduce((sum, s) => sum + segDuration(s), 0);
}

function loadToBar(load: LoadInstance, season: SeasonKey): TimelineBar {
  let segs = load.segments && load.segments.length > 0
    ? load.segments.map((s) => ({ startHour: s.startHour, endHour: s.endHour }))
    : [{ startHour: 0, endHour: 24 }];

  // CRITICAL: ensure segment duration matches hoursPerDay
  const segDur = totalSegDuration(segs);
  if (Math.abs(segDur - load.hoursPerDay) > 0.05) {
    const ratio = load.hoursPerDay / Math.max(segDur, 0.017);
    segs = segs.map((s) => {
      const d = Math.max(0.017, segDuration(s) * ratio);
      return { startHour: s.startHour, endHour: (s.startHour + d) % 24 };
    });
  }

  // Warm-to-cool color based on absolute wattage
  const displayWatts = load.watts * load.qty;
  const color = getWattageColor(displayWatts);
  const dailyWh = loadDailyWh(load, season);
  return {
    id: load.id,
    label: load.label,
    icon: load.icon,
    color,
    segments: segs,
    watts: displayWatts,
    dutyCycle: load.dutyCycle,
    isCycling: load.dutyCycle < 1,
    isAc: load.isAc,
    dailyWh,
  };
}

const CANONICAL_SEASONS: SeasonKey[] = ["summer", "autumn", "winter", "spring"];

const SEASON_LABELS: Record<SeasonKey, string> = {
  summer: "Summer",
  autumn: "Autumn",
  winter: "Winter",
  spring: "Spring",
};

const SEASON_ICONS: Record<SeasonKey, string> = {
  summer: "ri-sun-line",
  autumn: "ri-leaf-line",
  winter: "ri-snowflake-line",
  spring: "ri-flower-line",
};

export default function LoadPlannerRig({
  systemType,
  selectedSeasons,
  voltage,
  sunHours = 5,
  autonomyDays = 2,
  loads,
  onLoadsChange,
  inverterWatts,
  defaultSeason,
  parasiticWh = 0,
  hideHeader = false,
  onPeakChange,
  onAddLoad,
  acConcurrentPeakW,
  acUnscheduledPeakW,
  totalConcurrentPeakW,
}: LoadPlannerRigProps) {
  const availableSeasons = CANONICAL_SEASONS.filter((s) => selectedSeasons.includes(s));
  const [activeSeason, setActiveSeason] = useState<SeasonKey>(
    (defaultSeason && availableSeasons.includes(defaultSeason) ? defaultSeason : availableSeasons[0]) ?? "summer"
  );

  // Sync to external defaultSeason when it changes (e.g. user changes season on Overview tab)
  useEffect(() => {
    if (defaultSeason && availableSeasons.includes(defaultSeason) && defaultSeason !== activeSeason) {
      setActiveSeason(defaultSeason);
    }
  // Only react when defaultSeason changes, not when activeSeason changes internally
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [defaultSeason]);
  const [searchQuery, setSearchQuery] = useState("");
  const [showCatalog, setShowCatalog] = useState(false);
  const [catalogFilter, setCatalogFilter] = useState<"all" | "dc" | "ac">("all");
  const [activeTab, setActiveTab] = useState<"loads" | "planner">("loads");
  const [showCustomLoad, setShowCustomLoad] = useState(false);
  const [customLoadName, setCustomLoadName] = useState("");
  const [customLoadWatts, setCustomLoadWatts] = useState("");
  const [customLoadHours, setCustomLoadHours] = useState("");
  const [customLoadMins, setCustomLoadMins] = useState("");
  const [customLoadIsAc, setCustomLoadIsAc] = useState(false);
  const [livePeakW, setLivePeakW] = useState<number | null>(null);

  const { dbExtras } = useDbAppliances();

  const updateLoads = useCallback((next: LoadInstance[]) => {
    onLoadsChange(next);
  }, [onLoadsChange]);

  const editLoad = useCallback((id: string, patch: Partial<LoadInstance>) => {
    updateLoads(loads.map((l) => l.id === id ? { ...l, ...patch } : l));
  }, [loads, updateLoads]);

  const removeLoad = useCallback((id: string) => {
    updateLoads(loads.filter((l) => l.id !== id));
  }, [loads, updateLoads]);

  const toggleLoad = useCallback((id: string) => {
    updateLoads(loads.map((l) => l.id === id ? { ...l, enabled: !l.enabled } : l));
  }, [loads, updateLoads]);

  const addFromCatalog = useCallback((presetId: string) => {
    const allEntries = [...LOAD_CATALOG, ...dbExtras];
    const entry = allEntries.find((e) => e.id === presetId);
    if (!entry || loads.some((l) => l.presetId === presetId)) return;
    updateLoads([...loads, instanceFromCatalog(entry)]);
  }, [loads, updateLoads, dbExtras]);

  const addCustomLoad = useCallback(() => {
    const name = customLoadName.trim();
    const watts = parseInt(customLoadWatts) || 0;
    const hours = parseFloat(customLoadHours) || 0;
    const mins = parseFloat(customLoadMins) || 0;
    if (!name || watts <= 0 || (hours === 0 && mins === 0)) return;
    const totalHours = hours + mins / 60;
    const newLoad: LoadInstance = {
      id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      presetId: "custom",
      label: name,
      icon: "ri-plug-line",
      watts,
      hoursPerDay: totalHours,
      dutyCycle: 1,
      isAc: customLoadIsAc,
      qty: 1,
      category: "Custom",
      enabled: true,
      activeSeasons: [],
      segments: [{ startHour: 8, endHour: Math.min(8 + totalHours, 24) }],
      timeSlot: "midday",
    };
    updateLoads([...loads, newLoad]);
    setCustomLoadName("");
    setCustomLoadWatts("");
    setCustomLoadHours("");
    setCustomLoadMins("");
    setCustomLoadIsAc(false);
    setShowCustomLoad(false);
  }, [customLoadName, customLoadWatts, customLoadHours, customLoadMins, customLoadIsAc, loads, updateLoads]);

  const energy = useMemo(
    () => calcEnergy(loads, selectedSeasons, voltage, sunHours, autonomyDays),
    [loads, selectedSeasons, voltage, sunHours, autonomyDays]
  );

  const allCatalog = useMemo(() => [...LOAD_CATALOG, ...dbExtras], [dbExtras]);

  const filteredCatalog = useMemo(() => {
    const q = searchQuery.toLowerCase();
    return allCatalog
      .filter((e) => {
        if (!e.rigTypes.length) return true;
        return e.rigTypes.includes(systemType);
      })
      .filter((e) => {
        if (catalogFilter === "dc") return !e.isAc;
        if (catalogFilter === "ac") return e.isAc;
        return true;
      })
      .filter((e) => !searchQuery || e.label.toLowerCase().includes(q) || e.category.toLowerCase().includes(q))
      .filter((e) => !loads.some((l) => l.presetId === e.id));
  }, [allCatalog, systemType, searchQuery, catalogFilter, loads]);

  const activeLoads = loads.filter((l) => l.enabled);
  const inactiveLoads = loads.filter((l) => !l.enabled);
  const showSeasonTabs = true;
  const hasInverterWarning = inverterWatts && energy.peakCoincidence.peakW > inverterWatts;

  // Split year-round vs seasonal
  // A load is "year-round" if activeSeasons is empty (canonical) OR if it covers
  // all 4 seasons (can happen when loaded from DB or added via AILoadAssistant).
  const isYearRound = (l: LoadInstance) =>
    l.activeSeasons.length === 0 || l.activeSeasons.length >= 4;
  const yearRoundLoads = activeLoads.filter(isYearRound);
  const seasonalLoads = activeLoads.filter((l) => !isYearRound(l));

  // Loads for the selected season (Power Planner)
  const plannerLoads = activeLoads.filter(
    (l) => l.activeSeasons.length === 0 || l.activeSeasons.includes(activeSeason)
  );

  // Sort Power Planner to match Loads tab order
  const sortedPlannerLoads = useMemo(() => {
    const yearRound = plannerLoads.filter((l) => l.activeSeasons.length === 0);
    const seasonal = plannerLoads.filter((l) => l.activeSeasons.length > 0);
    return [...yearRound, ...seasonal];
  }, [plannerLoads]);

  // Season-specific energy (loads only)
  const activeSeasonLoadWh = useMemo(
    () => energy.allSeasons.find((s) => s.season === activeSeason)?.dailyWh ?? energy.worstCaseDailyWh,
    [energy, activeSeason]
  );
  const activeSeasonTotalWh = activeSeasonLoadWh + parasiticWh;
  const activeSeasonLoadCount = useMemo(
    () => energy.allSeasons.find((s) => s.season === activeSeason)?.loadCount ?? 0,
    [energy, activeSeason]
  );

  // DC-only Wh for the active season
  const activeSeasonDcWh = useMemo(() => {
    const dcLoads = loads.filter((l) => l.enabled && !l.isAc && (l.activeSeasons.length === 0 || l.activeSeasons.includes(activeSeason)));
    return totalDailyWhForSeason(dcLoads, activeSeason);
  }, [loads, activeSeason]);

  // AC-only Wh for the active season
  const activeSeasonAcWh = useMemo(() => {
    const acLoads = loads.filter((l) => l.enabled && l.isAc && (l.activeSeasons.length === 0 || l.activeSeasons.includes(activeSeason)));
    return totalDailyWhForSeason(acLoads, activeSeason);
  }, [loads, activeSeason]);

  // DC-only peak coincident for active season (same 5-min scan as total)
  const activeSeasonDcPeakW = useMemo(() => {
    const dcLoads = loads.filter((l) => l.enabled && !l.isAc && (l.activeSeasons.length === 0 || l.activeSeasons.includes(activeSeason)));
    if (dcLoads.length === 0) return 0;
    let peak = 0;
    const STEP = 5 / 60;
    for (let h = 0; h < 24; h += STEP) {
      let w = 0;
      for (const l of dcLoads) {
        const segs = l.segments && l.segments.length > 0 ? l.segments : [{ startHour: 0, endHour: 24 }];
        if (segs.some((s) => {
          const sH = s.startHour; const eH = s.endHour;
          return eH < sH ? (h >= sH || h < eH) : (h >= sH && h < eH);
        })) w += l.watts * l.qty;
      }
      if (w > peak) peak = w;
    }
    return peak;
  }, [loads, activeSeason]);

  // AC-only peak coincident for active season (same 5-min scan as total)
  const activeSeasonAcPeakW = useMemo(() => {
    const acLoads = loads.filter((l) => l.enabled && l.isAc && (l.activeSeasons.length === 0 || l.activeSeasons.includes(activeSeason)));
    if (acLoads.length === 0) return 0;
    let peak = 0;
    const STEP = 5 / 60;
    for (let h = 0; h < 24; h += STEP) {
      let w = 0;
      for (const l of acLoads) {
        const segs = l.segments && l.segments.length > 0 ? l.segments : [{ startHour: 0, endHour: 24 }];
        if (segs.some((s) => {
          const sH = s.startHour; const eH = s.endHour;
          return eH < sH ? (h >= sH || h < eH) : (h >= sH && h < eH);
        })) w += l.watts * l.qty;
      }
      if (w > peak) peak = w;
    }
    return peak;
  }, [loads, activeSeason]);

  // Peak concurrent load for selected season (static — updates after drag ends)
  const activeSeasonPeakWStatic = useMemo(() => {
    const seasonLoads = loads.filter(
      (l) => l.enabled && (l.activeSeasons.length === 0 || l.activeSeasons.includes(activeSeason))
    );
    let peak = 0;
    const STEP = 5 / 60;
    for (let h = 0; h < 24; h += STEP) {
      let w = 0;
      for (const l of seasonLoads) {
        const segs = l.segments && l.segments.length > 0 ? l.segments : [{ startHour: 0, endHour: 24 }];
        if (segs.some((s) => {
          const sH = s.startHour; const eH = s.endHour;
          return eH < sH ? (h >= sH || h < eH) : (h >= sH && h < eH);
        })) w += l.watts * l.qty;
      }
      if (w > peak) peak = w;
    }
    return peak;
  }, [loads, activeSeason]);
  // Live peak: override with drag-in-progress value so the summary bar updates in real time
  const activeSeasonPeakW = livePeakW ?? activeSeasonPeakWStatic;

  // Propagate peak up to parent for inverter/battery sizing
  useEffect(() => {
    onPeakChange?.(activeSeasonPeakW);
  }, [activeSeasonPeakW, onPeakChange]);

  const seasonColor = getSeasonColor(activeSeason);

  // Categories count
  const categoryCount = useMemo(() => {
    const cats = new Set(LOAD_CATALOG.map((e) => e.category));
    return cats.size;
  }, []);

  function handlePlannerDragSegment(barId: string, segIdx: number, newStart: number, newEnd: number) {
    const load = loads.find((l) => l.id === barId);
    if (!load) return;
    const segs = [...(load.segments && load.segments.length > 0 ? load.segments : [{ startHour: 0, endHour: 24 }])];
    segs[segIdx] = { startHour: newStart, endHour: newEnd };
    const newHours = Math.max(0.017, segs.reduce((s, seg) => {
      const d = seg.endHour === seg.startHour ? 24 : (seg.endHour >= seg.startHour ? seg.endHour - seg.startHour : (24 - seg.startHour) + seg.endHour);
      return s + d;
    }, 0));
    updateLoads(loads.map((l) => l.id === barId ? { ...l, segments: segs, hoursPerDay: newHours } : l));
  }

  function handlePlannerAddSegment(barId: string) {
    const load = loads.find((l) => l.id === barId);
    if (!load) return;
    const segs = [...(load.segments && load.segments.length > 0 ? load.segments : [{ startHour: 8, endHour: 8.25 }])];
    const lastEnd = segs[segs.length - 1]?.endHour ?? 8;
    const newStart = (lastEnd + 6) % 24;
    const dur = (segs[0].endHour === segs[0].startHour ? 24 : (segs[0].endHour >= segs[0].startHour ? segs[0].endHour - segs[0].startHour : (24 - segs[0].startHour) + segs[0].endHour)) || 0.25;
    segs.push({ startHour: newStart, endHour: (newStart + dur) % 24 });
    const newHours = Math.max(0.017, segs.reduce((s, seg) => {
      const d = seg.endHour === seg.startHour ? 24 : (seg.endHour >= seg.startHour ? seg.endHour - seg.startHour : (24 - seg.startHour) + seg.endHour);
      return s + d;
    }, 0));
    updateLoads(loads.map((l) => l.id === barId ? { ...l, segments: segs, hoursPerDay: newHours } : l));
  }

  function handlePlannerRemoveSegment(barId: string, segIdx: number) {
    const load = loads.find((l) => l.id === barId);
    if (!load) return;
    const segs = (load.segments && load.segments.length > 0 ? load.segments : [{ startHour: 0, endHour: 24 }]).filter((_, i) => i !== segIdx);
    if (segs.length === 0) {
      updateLoads(loads.map((l) => l.id === barId ? { ...l, enabled: false, segments: [] } : l));
    } else {
      const newHours = Math.max(0.017, segs.reduce((s, seg) => {
        const d = seg.endHour === seg.startHour ? 24 : (seg.endHour >= seg.startHour ? seg.endHour - seg.startHour : (24 - seg.startHour) + seg.endHour);
        return s + d;
      }, 0));
      updateLoads(loads.map((l) => l.id === barId ? { ...l, segments: segs, hoursPerDay: newHours } : l));
    }
  }

  return (
    <div className="space-y-4">
      {/* Header — match Wizard title style (hidden when parent provides its own) */}
      {!hideHeader && (
        <div className="mb-5">
          <h2 className="text-2xl font-black mb-1.5" style={{ color: "var(--color-ink)" }}>
            What&apos;s plugged in?
          </h2>
          <p className="text-sm leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
            Add the loads you use, set how long each runs per day, then use the Power Planner tab to drag them to the exact time of day.
          </p>
        </div>
      )}

      {/* Season tabs — stacked vertical cards, matching Wizard */}
      {showSeasonTabs && (
        <div className="flex items-center gap-1.5 mb-4 overflow-x-auto" style={{ scrollbarWidth: "none" as const }}>
          {CANONICAL_SEASONS.map((s) => {
            const isInPlan = availableSeasons.includes(s);
            const isActive = activeSeason === s;
            const sColor = getSeasonColor(s);
            const seasonData = energy.allSeasons.find((e) => e.season === s);
            const seasonLoadWh = seasonData?.dailyWh ?? 0;
            const seasonWh = seasonLoadWh + parasiticWh;
            const loadCount = seasonData?.loadCount ?? 0;
            return (
              <button
                key={s}
                onClick={() => isInPlan ? setActiveSeason(s) : undefined}
                className="flex-1 flex flex-col items-center gap-0.5 px-3 py-2.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap min-w-[80px]"
                style={{
                  background: isActive
                    ? `color-mix(in srgb, ${sColor} 14%, var(--color-surface))`
                    : isInPlan
                      ? "var(--color-surface-muted)"
                      : "var(--color-surface-muted)",
                  color: isActive ? sColor : isInPlan ? "var(--color-ink-muted)" : "var(--color-ink-faint)",
                  border: isActive
                    ? `2px solid ${sColor}`
                    : isInPlan
                      ? "1px solid var(--color-border)"
                      : "1px dashed var(--color-border)",
                  cursor: isInPlan ? "pointer" : "default",
                  opacity: isInPlan ? 1 : 0.4,
                }}
                title={isInPlan ? SEASON_LABELS[s] : `${SEASON_LABELS[s]} not selected in this plan`}
              >
                <div className="flex items-center gap-1">
                  <i className={SEASON_ICONS[s]} style={{ fontSize: "10px", color: isActive ? sColor : undefined }} />
                  <span>{SEASON_LABELS[s]}</span>
                  {s === energy.worstCaseSeason && isInPlan && (
                    <span className="text-[8px] font-black px-1 rounded" style={{ background: sColor, color: "var(--color-surface)" }}>PEAK</span>
                  )}
                  {!isInPlan && (
                    <i className="ri-forbid-line text-[8px]" />
                  )}
                </div>
                {seasonWh > 0 && isInPlan && (
                  <span className="text-[9px] opacity-80">
                    {fmtWh(seasonWh)} ({loadCount} {loadCount === 1 ? "load" : "loads"})
                  </span>
                )}
                {!isInPlan && (
                  <span className="text-[9px] opacity-70">not selected</span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Energy summary bar — season-specific, matching Wizard single-row layout */}
      {activeLoads.length > 0 && (
        <div
          className="rounded-xl border overflow-hidden mb-4"
          style={{
            background: `color-mix(in srgb, ${seasonColor} 10%, var(--color-surface))`,
            borderColor: `color-mix(in srgb, ${seasonColor} 25%, var(--color-border))`,
            borderTop: `2px solid ${seasonColor}`,
          }}
        >
          <div className="flex items-center px-4 py-2.5 border-b" style={{ borderColor: `color-mix(in srgb, ${seasonColor} 15%, var(--color-border))` }}>
            <div className="flex items-center gap-2">
              <i className={`${SEASON_ICONS[activeSeason]} text-xs`} style={{ color: seasonColor }} />
              <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink)" }}>Daily Energy</p>
              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: `color-mix(in srgb, ${seasonColor} 12%, transparent)`, color: seasonColor }}>
                {SEASON_LABELS[activeSeason]}
              </span>
            </div>
          </div>
          <div className="p-3 space-y-3">
            {/* Wh row: Total | DC | AC */}
            <div>
              <p className="text-[9px] font-bold uppercase tracking-wider mb-1.5" style={{ color: "var(--color-ink-faint)" }}>Daily energy</p>
              <div className="flex items-center gap-3">
                <div className="flex-1 rounded-lg px-3 py-2" style={{ background: `color-mix(in srgb, ${seasonColor} 6%, var(--color-surface))` }}>
                  <p className="text-[8px] font-bold uppercase tracking-wider mb-0.5" style={{ color: "var(--color-ink-faint)" }}>Total</p>
                  <p className="text-sm font-black leading-tight" style={{ color: "var(--color-ink)" }}>{fmtWh(activeSeasonTotalWh)}</p>
                </div>
                <div className="flex-1 rounded-lg px-3 py-2" style={{ background: "var(--color-surface-muted)" }}>
                  <div className="flex items-center gap-1 mb-0.5">
                    <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: "var(--color-dc)" }} />
                    <p className="text-[8px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>DC</p>
                  </div>
                  <p className="text-sm font-black leading-tight" style={{ color: "var(--color-ink)" }}>{fmtWh(activeSeasonDcWh)}</p>
                </div>
                <div className="flex-1 rounded-lg px-3 py-2" style={{ background: "var(--color-surface-muted)" }}>
                  <div className="flex items-center gap-1 mb-0.5">
                    <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: "var(--color-ac)" }} />
                    <p className="text-[8px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>AC</p>
                  </div>
                  <p className="text-sm font-black leading-tight" style={{ color: "var(--color-ink)" }}>{fmtWh(activeSeasonAcWh)}</p>
                </div>
              </div>
              {parasiticWh > 0 && (
                <p className="text-[9px] mt-1" style={{ color: "var(--color-ink-faint)" }}>
                  {fmtWh(activeSeasonLoadWh)} loads + {fmtWh(parasiticWh)} overhead
                </p>
              )}
            </div>
            <div className="w-full h-px" style={{ background: `color-mix(in srgb, ${seasonColor} 12%, var(--color-border))` }} />
            {/* Peak row: Total | DC | AC */}
            <div>
              <p className="text-[9px] font-bold uppercase tracking-wider mb-1.5" style={{ color: "var(--color-ink-faint)" }}>Peak concurrent</p>
              <div className="flex items-center gap-3">
                <div className="flex-1 rounded-lg px-3 py-2" style={{ background: `color-mix(in srgb, ${seasonColor} 6%, var(--color-surface))` }}>
                  <p className="text-[8px] font-bold uppercase tracking-wider mb-0.5" style={{ color: "var(--color-ink-faint)" }}>Total</p>
                  <p className="text-sm font-black leading-tight" style={{ color: (totalConcurrentPeakW ?? activeSeasonPeakW) > (inverterWatts ?? Infinity) ? "var(--color-warning)" : "var(--color-ink)" }}>
                    {(totalConcurrentPeakW ?? activeSeasonPeakW).toLocaleString()}W
                  </p>
                </div>
                <div className="flex-1 rounded-lg px-3 py-2" style={{ background: "var(--color-surface-muted)" }}>
                  <div className="flex items-center gap-1 mb-0.5">
                    <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: "var(--color-dc)" }} />
                    <p className="text-[8px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>DC</p>
                  </div>
                  <p className="text-sm font-black leading-tight" style={{ color: "var(--color-ink)" }}>{activeSeasonDcPeakW.toLocaleString()}W</p>
                </div>
                <div className="flex-1 rounded-lg px-3 py-2" style={{ background: "var(--color-surface-muted)" }}>
                  <div className="flex items-center gap-1 mb-0.5">
                    <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: "var(--color-ac)" }} />
                    <p className="text-[8px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>AC</p>
                  </div>
                  <p className="text-sm font-black leading-tight" style={{ color: "var(--color-ink)" }}>{activeSeasonAcPeakW.toLocaleString()}W</p>
                </div>
              </div>
            </div>
            {/* Overlap warning */}
            {(acUnscheduledPeakW != null && acConcurrentPeakW != null && acUnscheduledPeakW > 0 && acUnscheduledPeakW === acConcurrentPeakW && activeLoads.filter((l) => l.isAc).length >= 2) && (
              <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg text-[10px] font-bold" style={{ background: "color-mix(in srgb, var(--color-warning) 10%, var(--color-surface))", color: "var(--color-warning)", border: "1px solid color-mix(in srgb, var(--color-warning) 25%, var(--color-border))" }}>
                <i className="ri-alert-line" />
                {activeLoads.filter((l) => l.isAc).length} AC loads overlap — stagger them
              </div>
            )}
            {hasInverterWarning && !(acUnscheduledPeakW != null && acConcurrentPeakW != null && acUnscheduledPeakW > 0 && acUnscheduledPeakW === acConcurrentPeakW && activeLoads.filter((l) => l.isAc).length >= 2) && (
              <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg text-[10px] font-bold" style={{ background: "color-mix(in srgb, var(--color-warning) 10%, var(--color-surface))", color: "var(--color-warning)", border: "1px solid color-mix(in srgb, var(--color-warning) 25%, var(--color-border))" }}>
                <i className="ri-alert-line" />
                Peak exceeds inverter
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab switcher — same height as season pills */}
      <div className="flex items-center gap-1.5 mb-4">
        {(["loads", "planner"] as const).map((tab) => {
          const isActive = activeTab === tab;
          return (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className="flex-1 flex flex-col items-center gap-0.5 px-3 py-2.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap relative min-h-[52px] justify-center"
              style={{
                background: isActive
                  ? `color-mix(in srgb, var(--color-build) 14%, var(--color-surface))`
                  : "var(--color-surface-muted)",
                color: isActive ? "var(--color-build)" : "var(--color-ink-muted)",
                border: isActive
                  ? `2px solid var(--color-build)`
                  : "1px solid var(--color-border)",
                cursor: "pointer",
              }}
            >
              <div className="flex items-center gap-1">
                <i className={tab === "loads" ? "ri-plug-line" : "ri-timeline-view"} style={{ fontSize: "10px", color: isActive ? "var(--color-build)" : undefined }} />
                <span>{tab === "loads" ? "Loads" : "Power Planner"}</span>
                {tab === "planner" && hasInverterWarning && (
                  <span className="w-1.5 h-1.5 rounded-full ml-0.5" style={{ background: "var(--color-warning)", display: "inline-block" }} />
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* ── LOADS TAB ── */}
      {activeTab === "loads" && (
        <>
          {activeLoads.length > 0 && (
            <div className="mb-4 space-y-4">
              {yearRoundLoads.length > 0 && (
                <div>
                  <div className="flex items-center gap-1.5 mb-2">
                    <i className="ri-calendar-check-line text-[10px]" style={{ color: "var(--color-ink-faint)" }} />
                    <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>
                      Year-round ({yearRoundLoads.length})
                    </span>
                  </div>
                  <div className="space-y-2">
                    {yearRoundLoads.map((load) => (
                      <LoadCard
                        key={load.id}
                        load={load}
                        activeSeason={activeSeason}
                        onToggle={() => toggleLoad(load.id)}
                        onEdit={(patch) => editLoad(load.id, patch)}
                        onRemove={() => removeLoad(load.id)}
                        showSeasonBadge={showSeasonTabs}
                        availableSeasons={availableSeasons}
                      />
                    ))}
                  </div>
                </div>
              )}
              {seasonalLoads.length > 0 && (
                <div>
                  <div className="flex items-center gap-1.5 mb-2">
                    <i className="ri-leaf-line text-[10px]" style={{ color: "var(--color-ink-faint)" }} />
                    <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>
                      Seasonal ({seasonalLoads.length})
                    </span>
                  </div>
                  <div className="space-y-2">
                    {seasonalLoads.map((load) => (
                      <LoadCard
                        key={load.id}
                        load={load}
                        activeSeason={activeSeason}
                        onToggle={() => toggleLoad(load.id)}
                        onEdit={(patch) => editLoad(load.id, patch)}
                        onRemove={() => removeLoad(load.id)}
                        showSeasonBadge={showSeasonTabs}
                        availableSeasons={availableSeasons}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {inactiveLoads.length > 0 && (
            <div className="mb-4">
              <p className="text-[10px] font-bold uppercase tracking-wider mb-2" style={{ color: "var(--color-ink-faint)" }}>
                Disabled ({inactiveLoads.length})
              </p>
              <div className="flex flex-wrap gap-1.5">
                {inactiveLoads.map((load) => (
                  <button
                    key={load.id}
                    onClick={() => toggleLoad(load.id)}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer transition-all hover:opacity-80 whitespace-nowrap"
                    style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)", border: "1px solid var(--color-border)" }}
                  >
                    <i className={`${load.icon} text-[10px]`} style={{ color: "var(--color-ink-faint)" }} />
                    {load.label}
                    <i className="ri-add-line text-[10px]" style={{ color: "var(--color-ink-faint)" }} />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Add a load section removed — use the Add Load button in the header instead */}

          {loads.length === 0 && (
            <div
              className="rounded-xl p-8 text-center mb-5"
              style={{ background: "var(--color-surface-muted)", border: "1.5px dashed var(--color-border)" }}
            >
              <i className="ri-plug-line text-2xl mb-2 block" style={{ color: "var(--color-ink-faint)" }} />
              <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink-faint)" }}>No loads added yet</p>
              <p className="text-xs" style={{ color: "var(--color-ink-faint)" }}>Use the catalog above to add appliances</p>
            </div>
          )}
        </>
      )}

      {/* ── POWER PLANNER TAB ── */}
      {activeTab === "planner" && (
        <div className="space-y-4 mb-5">
          {/* Daily Energy summary is already shown above the tab switcher — no duplicate here */}

          {plannerLoads.length === 0 ? (
            <div
              className="rounded-xl p-8 text-center"
              style={{ background: "var(--color-surface-muted)", border: "1.5px dashed var(--color-border)" }}
            >
              <i className="ri-timeline-view text-2xl mb-2 block" style={{ color: "var(--color-ink-faint)" }} />
              <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink-faint)" }}>No loads yet</p>
              <p className="text-xs mb-3" style={{ color: "var(--color-ink-faint)" }}>
                Switch to the Loads tab to add appliances first
              </p>
              <button
                onClick={() => setActiveTab("loads")}
                className="px-4 py-2 rounded-xl text-xs font-bold cursor-pointer transition-all hover:opacity-80"
                style={{ background: "var(--color-build)", color: "var(--color-surface)" }}
              >
                <i className="ri-arrow-left-line mr-1" /> Go to Loads
              </button>
            </div>
          ) : (
            <div
              className="rounded-xl border overflow-hidden"
              style={{ borderColor: `color-mix(in srgb, ${seasonColor} 30%, var(--color-border))`, background: "var(--color-card)" }}
            >
              <div className="px-4 py-3 border-b flex items-center justify-between" style={{ borderColor: "var(--color-border-light)" }}>
                <div className="flex items-center gap-2">
                  <i className="ri-timeline-view text-sm" style={{ color: seasonColor }} />
                  <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>
                    Power Planner &mdash; {SEASON_LABELS[activeSeason]}
                  </span>
                  <span
                    className="text-[9px] px-1.5 py-0.5 rounded-full font-semibold"
                    style={{ background: `color-mix(in srgb, ${seasonColor} 10%, var(--color-surface))`, color: seasonColor }}
                  >
                    {plannerLoads.length} load{plannerLoads.length !== 1 ? "s" : ""}
                  </span>
                </div>
                <div className="flex items-center gap-1 text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                  <i className="ri-drag-move-line" />
                  Drag to set time &middot; resize edges for duration
                </div>
              </div>
              <TimelinePreview
                bars={sortedPlannerLoads.map((l) => loadToBar(l, activeSeason))}
                activeSeason={activeSeason}
                onDragSegment={handlePlannerDragSegment}
                onAddSegment={handlePlannerAddSegment}
                onRemoveSegment={handlePlannerRemoveSegment}
                onRemoveLoad={(barId) => {
                  updateLoads(loads.map((l) => l.id === barId ? { ...l, enabled: false } : l));
                }}
                onEditSegment={() => {}}
                viewMode="bars"
                capacityWatts={inverterWatts}
                onLivePeakChange={setLivePeakW}
              />
            </div>
          )}

          {inverterWatts && hasInverterWarning && (
            <div
              className="flex items-start gap-2.5 px-3.5 py-3 rounded-xl"
              style={{
                background: "color-mix(in srgb, var(--color-warning) 8%, var(--color-surface))",
                border: "1px solid color-mix(in srgb, var(--color-warning) 20%, var(--color-border))",
              }}
            >
              <i className="ri-alert-line text-sm flex-shrink-0 mt-0.5" style={{ color: "var(--color-warning)" }} />
              <div>
                <p className="text-xs font-bold mb-0.5" style={{ color: "var(--color-warning)" }}>
                  Peak load may exceed your inverter
                </p>
                <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-warning)", opacity: 0.8 }}>
                  Drag high-draw loads apart on the timeline above to reduce the peak coincident draw.
                </p>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}