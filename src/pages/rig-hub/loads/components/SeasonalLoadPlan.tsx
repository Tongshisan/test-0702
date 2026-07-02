import { useMemo, useState } from "react";
import {
  LoadItem,
  Season,
  SEASONS,
  SEASON_LABELS,
  SEASON_ICONS,
  SEASON_COLORS,
  SeasonalOverride,
  SavedLoadProfile,
} from "@/pages/rig-hub/loads/data";
import PriorityBadge from "@/pages/rig-hub/loads/components/PriorityBadge";
import LoadSpecEditor from "@/pages/rig-hub/loads/components/LoadSpecEditor";
import { computeSeasonalDailyWh } from "@/components/feature/wizard/loads/calcEngine";

interface Props {
  profile: SavedLoadProfile;
  color: string;
  onUpdateProfile: (patch: Partial<SavedLoadProfile>) => void;
  onEditLoad?: (updated: LoadItem) => void;
  selectedSeasons?: Season[];
}

function getOverrideKey(loadId: string, season: Season): string {
  return `${loadId}-${season}`;
}

function getEffectiveValue<T>(
  load: LoadItem,
  season: Season,
  overrides: Record<string, SeasonalOverride> | undefined,
  key: keyof SeasonalOverride,
  fallback: T
): T {
  const k = getOverrideKey(load.id, season);
  const ov = overrides?.[k];
  if (ov && key in ov) return (ov as Record<string, unknown>)[key] as T;
  return fallback;
}

function isLoadEnabled(load: LoadItem, season: Season, overrides?: Record<string, SeasonalOverride>): boolean {
  const k = getOverrideKey(load.id, season);
  const ov = overrides?.[k];
  if (ov) return ov.enabled;
  const preset = (load as LoadItem & { seasons?: string[] }).seasons;
  if (preset && preset.length > 0) {
    return preset.includes(season);
  }
  return true;
}

function getEffectiveHours(load: LoadItem, season: Season, overrides?: Record<string, SeasonalOverride>): number {
  const k = getOverrideKey(load.id, season);
  const ov = overrides?.[k];
  if (ov?.hoursPerDay !== undefined) return ov.hoursPerDay;
  if (load.usageMode === "cyclic" && load.cycleCount && load.cycleDurationMinutes) {
    return (load.cycleCount * load.cycleDurationMinutes) / 60;
  }
  return load.hoursPerDay;
}

function getEffectiveCycleCount(load: LoadItem, season: Season, overrides?: Record<string, SeasonalOverride>): number {
  const k = getOverrideKey(load.id, season);
  const ov = overrides?.[k];
  if (ov?.cycleCount !== undefined) return ov.cycleCount;
  if (load.usageMode === "cyclic" && load.cycleCount) return load.cycleCount;
  return 1;
}

function decimalToHhMm(decimalHours: number): { h: number; m: number } {
  const totalMinutes = Math.max(0, Math.round(decimalHours * 60));
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return { h, m };
}

function calcSeasonalDailyWh(load: LoadItem, season: Season, overrides?: Record<string, SeasonalOverride>): number {
  if (!isLoadEnabled(load, season, overrides)) return 0;
  const hours = getEffectiveHours(load, season, overrides);
  return computeSeasonalDailyWh(load.watts, hours, load.loadCycle, load.qty, load.type === "ac");
}

export default function SeasonalLoadPlan({ profile, color, onUpdateProfile, onEditLoad, selectedSeasons }: Props) {
  const [copySource, setCopySource] = useState<Season | null>(null);
  const [copyTarget, setCopyTarget] = useState<Season | null>(null);
  const [showCopyConfirm, setShowCopyConfirm] = useState(false);
  const [editingLoad, setEditingLoad] = useState<LoadItem | null>(null);
  // Default mobile season to first selected season from the rig's location profile, not always "summer"
  const defaultMobileSeason = (selectedSeasons?.[0] as Season) ?? "summer";
  const [mobileSeason, setMobileSeason] = useState<Season>(defaultMobileSeason);
  const mobileSeasonIndex = SEASONS.indexOf(mobileSeason);

  const allLoads = useMemo(() => [...profile.dcLoads, ...profile.acLoads], [profile]);
  const overrides = profile.seasonalOverrides ?? {};

  const seasonTotals = useMemo(() => {
    const totals: Record<Season, { wh: number; enabledCount: number }> = {
      spring: { wh: 0, enabledCount: 0 },
      summer: { wh: 0, enabledCount: 0 },
      autumn: { wh: 0, enabledCount: 0 },
      winter: { wh: 0, enabledCount: 0 },
    };
    for (const season of SEASONS) {
      for (const load of allLoads) {
        if (isLoadEnabled(load, season, overrides)) {
          totals[season].wh += calcSeasonalDailyWh(load, season, overrides);
          totals[season].enabledCount++;
        }
      }
    }
    return totals;
  }, [allLoads, overrides]);

  const handleToggle = (load: LoadItem, season: Season) => {
    const k = getOverrideKey(load.id, season);
    const current = overrides[k];
    const nextOverrides = { ...overrides, [k]: { ...current, enabled: !isLoadEnabled(load, season, overrides) } };
    onUpdateProfile({ seasonalOverrides: nextOverrides });
  };

  const handleCellChange = (load: LoadItem, season: Season, h: number, m: number, uses: number) => {
    const k = getOverrideKey(load.id, season);
    const current = overrides[k] ?? { enabled: true };
    const totalHours = Math.max(0, (h + m / 60) * Math.max(1, uses));
    const nextOverrides: Record<string, SeasonalOverride> = {
      ...overrides,
      [k]: {
        ...current,
        enabled: true,
        hoursPerDay: totalHours,
        cycleCount: Math.max(1, uses),
      },
    };
    onUpdateProfile({ seasonalOverrides: nextOverrides });
  };

  const handleCopySeason = (source: Season, target: Season) => {
    const nextOverrides = { ...overrides };
    for (const load of allLoads) {
      const sourceKey = getOverrideKey(load.id, source);
      const targetKey = getOverrideKey(load.id, target);
      const sourceOv = overrides[sourceKey];
      if (sourceOv) {
        nextOverrides[targetKey] = { ...sourceOv };
      } else {
        const enabled = isLoadEnabled(load, source, overrides);
        const hours = getEffectiveHours(load, source, overrides);
        const cc = getEffectiveCycleCount(load, source, overrides);
        nextOverrides[targetKey] = {
          enabled,
          hoursPerDay: hours,
          cycleCount: cc,
        };
      }
    }
    onUpdateProfile({ seasonalOverrides: nextOverrides });
    setShowCopyConfirm(false);
    setCopySource(null);
    setCopyTarget(null);
  };

  if (allLoads.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <div className="w-14 h-14 flex items-center justify-center rounded-2xl bg-surface-subtle border border-surface-border mb-4">
          <i className="ri-calendar-line text-ink-faint text-xl" />
        </div>
        <p className="text-sm font-semibold text-ink mb-1">No loads in your library yet</p>
        <p className="text-xs text-ink-muted max-w-sm">Add appliances to your Load Library first, then come back here to set seasonal usage patterns.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Header + copy season controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-ink mb-0.5">Seasonal Load Plan</h2>
          <p className="text-xs text-ink-muted">Set which loads run in each season, for how long, and how often</p>
        </div>
        <div className="flex items-center gap-2">
          {!copySource ? (
            <button
              onClick={() => setCopySource("summer")}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border border-surface-border text-ink-muted hover:text-ink hover:border-[#c8d4ca] transition-all cursor-pointer whitespace-nowrap"
            >
              <i className="ri-file-copy-line text-xs" />
              Copy season settings
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <span className="text-xs text-ink-muted">Copy</span>
              <select
                value={copySource}
                onChange={(e) => setCopySource(e.target.value as Season)}
                className="bg-card border border-surface-border rounded-lg px-2 py-1.5 text-xs text-ink focus:outline-none cursor-pointer"
              >
                {SEASONS.map((s) => (
                  <option key={s} value={s}>{SEASON_LABELS[s]}</option>
                ))}
              </select>
              <span className="text-xs text-ink-muted">to</span>
              <select
                value={copyTarget ?? ""}
                onChange={(e) => setCopyTarget(e.target.value as Season)}
                className="bg-card border border-surface-border rounded-lg px-2 py-1.5 text-xs text-ink focus:outline-none cursor-pointer"
              >
                <option value="">Select...</option>
                {SEASONS.filter((s) => s !== copySource).map((s) => (
                  <option key={s} value={s}>{SEASON_LABELS[s]}</option>
                ))}
              </select>
              <button
                onClick={() => copyTarget && setShowCopyConfirm(true)}
                disabled={!copyTarget}
                className="px-3 py-1.5 rounded-lg text-xs font-bold text-white transition-all cursor-pointer disabled:opacity-40"
                style={{ backgroundColor: color }}
              >
                Go
              </button>
              <button
                onClick={() => { setCopySource(null); setCopyTarget(null); }}
                className="w-6 h-6 flex items-center justify-center rounded-lg hover:bg-surface-subtle text-ink-faint hover:text-ink-muted transition-all cursor-pointer"
              >
                <i className="ri-close-line text-xs" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Season totals bar */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {SEASONS.map((season) => {
          const total = seasonTotals[season];
          const c = SEASON_COLORS[season];
          return (
            <div
              key={season}
              className="rounded-xl p-3 border bg-card"
              style={{ borderColor: `${c}30`, borderTop: `3px solid ${c}` }}
            >
              <div className="flex items-center gap-1.5 mb-1.5">
                <div className="w-5 h-5 flex items-center justify-center rounded-md" style={{ background: `${c}15` }}>
                  <i className={`${SEASON_ICONS[season]} text-xs`} style={{ color: c }} />
                </div>
                <span className="text-xs font-bold" style={{ color: c }}>{SEASON_LABELS[season]}</span>
              </div>
              <p className="text-lg font-bold text-ink">
                {total.wh >= 1000 ? `${(total.wh / 1000).toFixed(1)}kWh` : `${Math.round(total.wh)}Wh`}
              </p>
              <p className="text-[10px] text-ink-faint">{total.enabledCount} active loads</p>
            </div>
          );
        })}
      </div>

      {/* Mobile season navigator — full-width pills, no arrows */}
      <div className="flex items-center gap-2 sm:hidden">
        {SEASONS.map((s) => {
          const c = SEASON_COLORS[s];
          const isActive = s === mobileSeason;
          return (
            <button key={s} onClick={() => setMobileSeason(s)}
              className={`flex-1 py-3 rounded-xl border text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 min-w-0`}
              style={isActive ? { backgroundColor: `${c}15`, borderColor: `${c}50`, color: c } : { background: "var(--color-surface)", borderColor: "var(--color-surface-border)", color: "#a0b0a4" }}>
              <i className={`${SEASON_ICONS[s]} text-xs`} />
              <span className="truncate">{SEASON_LABELS[s]}</span>
            </button>
          );
        })}
      </div>

      {/* Desktop: full 4-column table | Mobile: single-season view */}
      {/* ---- DESKTOP TABLE ---- */}
      <div className="hidden sm:block border border-surface-border rounded-xl overflow-hidden bg-card">
        {/* Table header */}
        <div className="grid grid-cols-[minmax(140px,1.5fr)_repeat(4,minmax(108px,1fr))] gap-0 border-b border-surface-border">
          <div className="px-4 py-3 text-[10px] font-bold text-ink-faint uppercase tracking-wider" style={{ background: "var(--color-surface)" }}>Appliance</div>
          {SEASONS.map((season) => {
            const c = SEASON_COLORS[season];
            return (
              <div key={season} className="px-2 py-3 text-center border-l border-surface-border" style={{ background: `${c}08`, borderTop: `3px solid ${c}` }}>
                <div className="flex items-center justify-center gap-1">
                  <i className={`${SEASON_ICONS[season]} text-xs`} style={{ color: c }} />
                  <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: c }}>
                    {SEASON_LABELS[season]}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Table rows */}
        {allLoads.map((load) => (
          <div key={load.id}
            className="grid grid-cols-[minmax(140px,1.5fr)_repeat(4,minmax(108px,1fr))] gap-0 border-b border-surface-border hover:bg-surface-subtle transition-colors">
            {/* Load info */}
            <div className="px-4 py-3 flex items-center gap-2.5 min-w-0">
              <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ backgroundColor: `${color}12` }}>
                <i className={`${load.icon} text-xs`} style={{ color }} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <p className="text-xs font-semibold text-ink truncate">{load.label}</p>
                  {onEditLoad && (
                    <button onClick={() => setEditingLoad(load)}
                      className="w-5 h-5 flex items-center justify-center rounded-md hover:bg-surface-subtle text-ink-faint hover:text-ink-muted transition-all cursor-pointer flex-shrink-0"
                      title="Edit appliance specs">
                      <i className="ri-settings-3-line text-[10px]" />
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <PriorityBadge priority={load.priority ?? "flexible"} size="xs" />
                  <span className="text-[9px] text-ink-faint">{load.watts}W</span>
                </div>
              </div>
            </div>
            {/* Season cells */}
            {SEASONS.map((season) => {
              const enabled = isLoadEnabled(load, season, overrides);
              const hours = getEffectiveHours(load, season, overrides);
              const uses = getEffectiveCycleCount(load, season, overrides);
              const { h, m } = decimalToHhMm(hours / Math.max(1, uses));
              const dailyWh = calcSeasonalDailyWh(load, season, overrides);
              const c = SEASON_COLORS[season];
              return (
                <div key={season} className="px-2 py-2.5 flex flex-col items-center justify-center gap-1 border-l border-surface-border" style={{ background: enabled ? `${c}05` : undefined }}>
                  <div className="flex items-center gap-1">
                    <button onClick={() => handleToggle(load, season)}
                      className="w-5 h-5 flex items-center justify-center rounded-md border-2 flex-shrink-0 transition-all cursor-pointer"
                      style={enabled ? { backgroundColor: c, borderColor: c } : { backgroundColor: "transparent", borderColor: "var(--color-surface-border)" }}>
                      {enabled && <i className="ri-check-line text-white text-[10px]" />}
                    </button>
                    {enabled && (
                      <>
                        <input type="number" value={h} min={0} max={24}
                          onChange={(e) => handleCellChange(load, season, Math.max(0, Math.min(24, parseInt(e.target.value) || 0)), m, uses)}
                          className="w-10 bg-surface border border-surface-border rounded px-1 py-0.5 text-[11px] text-ink text-center focus:outline-none focus:border-[#c8d4ca]" />
                        <span className="text-[10px] text-ink-faint">:</span>
                        <input type="number" value={String(m).padStart(2, "0")} min={0} max={59}
                          onChange={(e) => handleCellChange(load, season, h, Math.max(0, Math.min(59, parseInt(e.target.value) || 0)), uses)}
                          className="w-10 bg-surface border border-surface-border rounded px-1 py-0.5 text-[11px] text-ink text-center focus:outline-none focus:border-[#c8d4ca]" />
                      </>
                    )}
                  </div>
                  {enabled && (
                    <div className="flex items-center gap-1">
                      <span className="text-[10px] text-ink-faint">×</span>
                      <input type="number" value={uses} min={1} max={99}
                        onChange={(e) => handleCellChange(load, season, h, m, Math.max(1, Math.min(99, parseInt(e.target.value) || 1)))}
                        className="w-10 bg-surface border border-surface-border rounded px-1 py-0.5 text-[11px] text-ink text-center focus:outline-none focus:border-[#c8d4ca]" />
                      <span className="text-[9px] text-ink-faint">/day</span>
                      <span className="text-[10px] font-semibold ml-1" style={{ color: c }}>
                        {dailyWh >= 1000 ? `${(dailyWh / 1000).toFixed(1)}kWh` : `${Math.round(dailyWh)}Wh`}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </div>

      {/* ---- MOBILE SINGLE-SEASON VIEW ---- */}
      <div className="sm:hidden border border-surface-border rounded-xl overflow-hidden bg-card">
        {/* Season header — prominent season-colored background */}
        <div
          className="flex items-center gap-2 px-4 py-3 border-b border-surface-border"
          style={{ background: `${SEASON_COLORS[mobileSeason]}10`, borderColor: `${SEASON_COLORS[mobileSeason]}30` }}
        >
          <div className="w-5 h-5 flex items-center justify-center">
            <i className={`${SEASON_ICONS[mobileSeason]} text-xs`} style={{ color: SEASON_COLORS[mobileSeason] }} />
          </div>
          <span className="text-sm font-bold" style={{ color: SEASON_COLORS[mobileSeason] }}>{SEASON_LABELS[mobileSeason]}</span>
          <span className="text-xs text-ink-faint ml-2">
            {seasonTotals[mobileSeason].wh >= 1000
              ? `${(seasonTotals[mobileSeason].wh / 1000).toFixed(1)}kWh`
              : `${Math.round(seasonTotals[mobileSeason].wh)}Wh`}/day
          </span>
        </div>
        {/* Load rows for selected season — each row tinted with season color */}
        {allLoads.map((load) => {
          const season = mobileSeason;
          const c = SEASON_COLORS[season];
          const enabled = isLoadEnabled(load, season, overrides);
          const hours = getEffectiveHours(load, season, overrides);
          const uses = getEffectiveCycleCount(load, season, overrides);
          const { h, m } = decimalToHhMm(hours / Math.max(1, uses));
          const dailyWh = calcSeasonalDailyWh(load, season, overrides);
          return (
            <div
              key={load.id}
              className="flex items-center gap-3 px-3 py-3 border-b border-surface-border last:border-0"
              style={enabled ? { background: `${c}05` } : undefined}
            >
              {/* Toggle */}
              <button onClick={() => handleToggle(load, season)}
                className="w-6 h-6 flex items-center justify-center rounded-md border-2 flex-shrink-0 transition-all cursor-pointer"
                style={enabled ? { backgroundColor: c, borderColor: c } : { backgroundColor: "transparent", borderColor: "var(--color-surface-border)" }}>
                {enabled && <i className="ri-check-line text-white text-[10px]" />}
              </button>
              {/* Icon + name */}
              <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ backgroundColor: `${color}12` }}>
                <i className={`${load.icon} text-xs`} style={{ color }} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-ink truncate">{load.label}</p>
                <p className="text-[10px] text-ink-faint">{load.watts}W</p>
              </div>
              {/* Controls */}
              {enabled ? (
                <div className="flex flex-col items-end gap-1">
                  <div className="flex items-center gap-1">
                    <input type="number" value={h} min={0} max={24}
                      onChange={(e) => handleCellChange(load, season, Math.max(0, Math.min(24, parseInt(e.target.value) || 0)), m, uses)}
                      className="w-10 bg-surface border border-surface-border rounded-lg px-1 py-1 text-xs text-ink text-center focus:outline-none focus:border-[#c8d4ca]" />
                    <span className="text-[10px] text-ink-faint">h</span>
                    <input type="number" value={String(m).padStart(2, "0")} min={0} max={59}
                      onChange={(e) => handleCellChange(load, season, h, Math.max(0, Math.min(59, parseInt(e.target.value) || 0)), uses)}
                      className="w-10 bg-surface border border-surface-border rounded-lg px-1 py-1 text-xs text-ink text-center focus:outline-none focus:border-[#c8d4ca]" />
                    <span className="text-[10px] text-ink-faint">m</span>
                    <span className="text-[10px] text-ink-faint">×</span>
                    <input type="number" value={uses} min={1} max={99}
                      onChange={(e) => handleCellChange(load, season, h, m, Math.max(1, Math.min(99, parseInt(e.target.value) || 1)))}
                      className="w-10 bg-surface border border-surface-border rounded-lg px-1 py-1 text-xs text-ink text-center focus:outline-none focus:border-[#c8d4ca]" />
                  </div>
                  <span className="text-xs font-bold" style={{ color: c }}>
                    {dailyWh >= 1000 ? `${(dailyWh / 1000).toFixed(1)}kWh` : `${Math.round(dailyWh)}Wh`}/day
                  </span>
                </div>
              ) : (
                <span className="text-xs text-ink-faint">Off</span>
              )}
              {/* Edit button */}
              {onEditLoad && (
                <button onClick={() => setEditingLoad(load)}
                  className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-surface-subtle text-ink-faint hover:text-ink-muted transition-all cursor-pointer flex-shrink-0">
                  <i className="ri-settings-3-line text-xs" />
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* LoadSpecEditor modal */}
      {editingLoad && onEditLoad && (
        <LoadSpecEditor
          load={editingLoad}
          color={color}
          onSave={(updated) => { onEditLoad(updated); setEditingLoad(null); }}
          onClose={() => setEditingLoad(null)}
        />
      )}

      {/* Copy confirmation modal */}
      {showCopyConfirm && copySource && copyTarget && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setShowCopyConfirm(false)} />
          <div className="relative bg-card border border-surface-border rounded-2xl w-full max-w-sm p-5 shadow-xl">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 flex items-center justify-center rounded-xl bg-[color-mix(in_srgb,var(--color-warning)_10%,transparent)] border border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]">
                <i className="ri-file-copy-line text-[var(--color-warning)] text-lg" />
              </div>
              <div>
                <p className="text-sm font-bold text-ink">Copy season settings?</p>
                <p className="text-xs text-ink-muted">
                  This will overwrite all {SEASON_LABELS[copyTarget]} settings with {SEASON_LABELS[copySource]} values.
                </p>
              </div>
            </div>
            <div className="flex gap-2 justify-end">
              <button
                onClick={() => setShowCopyConfirm(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-ink-muted border border-surface-border hover:border-[#c8d4ca] transition-all cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={() => handleCopySeason(copySource, copyTarget)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-white transition-all cursor-pointer"
                style={{ backgroundColor: color }}
              >
                Copy {SEASON_LABELS[copySource]} → {SEASON_LABELS[copyTarget]}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}