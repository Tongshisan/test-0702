import { useState, useEffect, useMemo, useCallback } from "react";
import ModalShell from "@/components/base/ModalShell";
import { type LoadItem, type StandbyOverride } from "@/pages/rig-hub/loads/data";
import { generateStandbyDefaults } from "@/lib/standbyDefaults";

interface Props {
  open: boolean;
  onClose: () => void;
  dcLoads: LoadItem[];
  acLoads: LoadItem[];
  existingOverrides: Record<string, StandbyOverride>;
  existingInverterOff: boolean | undefined;
  onSave: (overrides: Record<string, StandbyOverride>, inverterOff: boolean) => void;
}

export default function StandbyConfigModal({
  open,
  onClose,
  dcLoads,
  acLoads,
  existingOverrides,
  existingInverterOff,
  onSave,
}: Props) {
  const allLoads = useMemo(() => [...dcLoads, ...acLoads], [dcLoads, acLoads]);
  const hasExisting = Object.keys(existingOverrides).length > 0;

  // Split eligible loads into two groups:
  // 1. "Always On" — 24/7 year-round loads (DC fridges, routers, NAS, etc.)
  const alwaysOnLoads = useMemo(() => {
    return allLoads.filter((load) => {
      const loadClass = load.loadClass ?? "year-round";
      return loadClass === "year-round" && load.hoursPerDay >= 24;
    });
  }, [allLoads]);

  // 2. "Standby Draw" — AC loads with standbyWatts > 0 (phantom draw even when "off")
  const standbyDrawLoads = useMemo(() => {
    return allLoads.filter((load) => {
      // Only AC loads with standbyWatts
      if (load.type !== "ac") return false;
      const sw = load.standbyWatts;
      if (!sw || sw <= 0) return false;
      // Don't duplicate loads already in the Always On section
      const loadClass = load.loadClass ?? "year-round";
      const isAlwaysOn = loadClass === "year-round" && load.hoursPerDay >= 24;
      return !isAlwaysOn;
    });
  }, [allLoads]);

  const [overrides, setOverrides] = useState<Record<string, StandbyOverride>>({});
  const [inverterOff, setInverterOff] = useState(true);

  // Init: use existing overrides, or generate smart defaults on first open
  useEffect(() => {
    if (!open) return;
    if (hasExisting) {
      setOverrides(existingOverrides);
      setInverterOff(existingInverterOff ?? true);
    } else {
      const defaults = generateStandbyDefaults(allLoads);
      setOverrides(defaults.overrides);
      setInverterOff(defaults.inverterOff);
    }
  }, [open, hasExisting, existingOverrides, existingInverterOff, allLoads]);

  const toggleLoad = useCallback((loadId: string) => {
    setOverrides((prev) => {
      const current = prev[loadId];
      const load = allLoads.find((l) => l.id === loadId);
      const baseHours = load?.hoursPerDay ?? 0;
      if (current?.enabled) {
        return { ...prev, [loadId]: { enabled: false } };
      }
      return { ...prev, [loadId]: { enabled: true, hoursPerDay: current?.hoursPerDay ?? baseHours } };
    });
  }, [allLoads]);

  const handleSave = useCallback(() => {
    onSave(overrides, inverterOff);
    onClose();
  }, [overrides, inverterOff, onSave, onClose]);

  // Calculate daily Wh for always-on loads
  const getAlwaysOnWh = useCallback((load: LoadItem): number => {
    const ov = overrides[load.id];
    if (ov?.enabled === false) return 0;
    if (!ov?.enabled && !(ov === undefined)) return 0;
    // Default: 24h year-round loads are ON at full wattage
    const effectiveWatts = load.continuousWatts ?? load.watts;
    const dutyCycle = load.loadCycle ?? 1;
    const hours = ov?.hoursPerDay ?? load.hoursPerDay;
    return Math.round(effectiveWatts * hours * dutyCycle * load.qty);
  }, [overrides]);

  // Calculate daily Wh for standby draw loads — uses standbyWatts, not full wattage
  const getStandbyDrawWh = useCallback((load: LoadItem): number => {
    const ov = overrides[load.id];
    // Default ON for standby draw loads
    if (ov?.enabled === false) return 0;
    const standbyW = load.standbyWatts ?? 0;
    // Standby draw runs 24h (it's always drawing phantom power when inverter is on)
    return Math.round(standbyW * 24 * load.qty);
  }, [overrides]);

  // Totals
  const alwaysOnWh = useMemo(() =>
    alwaysOnLoads.reduce((sum, l) => sum + getAlwaysOnWh(l), 0),
    [alwaysOnLoads, getAlwaysOnWh]
  );

  const standbyDrawWh = useMemo(() =>
    standbyDrawLoads.reduce((sum, l) => sum + getStandbyDrawWh(l), 0),
    [standbyDrawLoads, getStandbyDrawWh]
  );

  const totalStandbyWh = alwaysOnWh + standbyDrawWh;

  const alwaysOnActiveCount = useMemo(() =>
    alwaysOnLoads.filter((load) => {
      const ov = overrides[load.id];
      return ov === undefined || ov.enabled !== false;
    }).length,
    [alwaysOnLoads, overrides]
  );

  const standbyDrawActiveCount = useMemo(() =>
    standbyDrawLoads.filter((load) => {
      const ov = overrides[load.id];
      return ov === undefined || ov.enabled !== false;
    }).length,
    [standbyDrawLoads, overrides]
  );

  const totalActiveCount = alwaysOnActiveCount + standbyDrawActiveCount;

  // Grey out AC loads when inverter is off
  const isAcGreyed = (load: LoadItem) => load.type === "ac" && inverterOff;

  // Total eligible loads
  const hasAnyLoads = alwaysOnLoads.length > 0 || standbyDrawLoads.length > 0;

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      maxWidth="42rem"
      title="Standby Configuration"
      icon="ri-pause-circle-line"
    >
      <div className="p-5 space-y-5">
        {/* Explanation */}
        <div className="rounded-xl p-3" style={{ background: "color-mix(in srgb, var(--color-warning) 6%, var(--color-surface))", border: "1px solid color-mix(in srgb, var(--color-warning) 18%, var(--color-border))" }}>
          <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
            Standby mode keeps essential loads powered when your rig is parked unattended.
            24/7 loads (fridges, routers) stay on at full draw. AC appliances with phantom
            standby draw (TVs, microwaves, coffee machines) are shown at their idle consumption —
            the hidden watts they pull even when "off" but plugged in.
          </p>
        </div>

        {/* Inverter toggle */}
        <div className="rounded-xl p-4 flex items-center justify-between" style={{ background: "var(--color-surface-muted)", border: "1px solid var(--color-border)" }}>
          <div>
            <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Inverter in Standby</p>
            <p className="text-[11px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>
              {inverterOff
                ? "OFF — all AC loads disabled, idle draw eliminated (~480Wh/day saved)"
                : "ON — AC loads can run, idle draw applies (~480Wh/day)"}
            </p>
          </div>
          <button
            onClick={() => setInverterOff((v) => !v)}
            className="relative w-11 h-6 rounded-full cursor-pointer transition-all flex-shrink-0"
            style={{
              background: inverterOff ? "var(--color-ink-faint)" : "var(--color-success)",
            }}
          >
            <div
              className="absolute top-0.5 w-5 h-5 rounded-full bg-white transition-all"
              style={{ left: inverterOff ? "0.125rem" : "calc(100% - 1.375rem)" }}
            />
          </button>
        </div>

        {/* Scrollable load sections */}
        <div className="max-h-[50vh] overflow-y-auto space-y-5 pr-1">
          {/* ── Section 1: Always On (24/7) ── */}
          {alwaysOnLoads.length > 0 && (
            <LoadSection
              title="Always On (24/7)"
              icon="ri-loop-left-line"
              subtitle={`${alwaysOnActiveCount} active · ${alwaysOnWh.toLocaleString()}Wh/day`}
              loads={alwaysOnLoads}
              overrides={overrides}
              inverterOff={inverterOff}
              isAcGreyed={isAcGreyed}
              getWh={getAlwaysOnWh}
              onToggle={toggleLoad}
              sectionType="always-on"
            />
          )}

          {/* ── Section 2: Standby Draw ── */}
          {standbyDrawLoads.length > 0 && (
            <LoadSection
              title="Standby Phantom Draw"
              icon="ri-moon-clear-line"
              subtitle={`${standbyDrawActiveCount} active · ${standbyDrawWh.toLocaleString()}Wh/day`}
              loads={standbyDrawLoads}
              overrides={overrides}
              inverterOff={inverterOff}
              isAcGreyed={isAcGreyed}
              getWh={getStandbyDrawWh}
              onToggle={toggleLoad}
              sectionType="standby-draw"
            />
          )}
        </div>

        {/* Empty state */}
        {!hasAnyLoads && (
          <div className="rounded-xl border overflow-hidden" style={{ borderColor: "var(--color-border)" }}>
            <div className="px-4 py-8 text-center">
              <div className="w-12 h-12 flex items-center justify-center rounded-xl mx-auto mb-3" style={{ background: "var(--color-surface-muted)" }}>
                <i className="ri-pause-circle-line text-lg" style={{ color: "var(--color-ink-faint)" }} />
              </div>
              <p className="text-xs font-bold mb-1" style={{ color: "var(--color-ink)" }}>No standby loads found</p>
              <p className="text-[10px] max-w-xs mx-auto" style={{ color: "var(--color-ink-faint)" }}>
                Add year-round 24/7 loads (fridge, router, security cam) or AC appliances with standby draw to configure standby mode.
              </p>
            </div>
          </div>
        )}

        {/* Summary footer */}
        <div className="rounded-xl p-3 flex items-center justify-between" style={{ background: "var(--color-surface-muted)", border: "1px solid var(--color-border)" }}>
          <div>
            <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{totalStandbyWh.toLocaleString()}Wh/day</p>
            <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
              {totalActiveCount} active load{totalActiveCount !== 1 ? "s" : ""}
              {inverterOff && ` · ~480Wh saved from inverter idle`}
            </p>
          </div>
          <button
            onClick={handleSave}
            className="px-5 py-2 rounded-xl text-xs font-bold cursor-pointer transition-all hover:opacity-80 whitespace-nowrap"
            style={{ background: "var(--color-learn)", color: "var(--color-surface)" }}
          >
            Save Configuration
          </button>
        </div>
      </div>
    </ModalShell>
  );
}

// ═══════════════════════════════════════════════════════════════
// Sub-component: Load Section
// ═══════════════════════════════════════════════════════════════

interface LoadSectionProps {
  title: string;
  icon: string;
  subtitle: string;
  loads: LoadItem[];
  overrides: Record<string, StandbyOverride>;
  inverterOff: boolean;
  isAcGreyed: (load: LoadItem) => boolean;
  getWh: (load: LoadItem) => number;
  onToggle: (loadId: string) => void;
  sectionType: "always-on" | "standby-draw";
}

function LoadSection({
  title,
  icon,
  subtitle,
  loads,
  overrides,
  inverterOff,
  isAcGreyed,
  getWh,
  onToggle,
  sectionType,
}: LoadSectionProps) {
  const accentColor = sectionType === "always-on" ? "var(--color-success)" : "var(--color-warning)";

  return (
    <div className="rounded-xl border overflow-hidden" style={{ borderColor: "var(--color-border)" }}>
      {/* Section header */}
      <div className="px-4 py-3 border-b flex items-center justify-between" style={{
        borderColor: "var(--color-border-light)",
        background: `color-mix(in srgb, ${accentColor} 4%, var(--color-card))`,
      }}>
        <div className="flex items-center gap-2">
          <i className={`${icon} text-sm`} style={{ color: accentColor }} />
          <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{title}</span>
        </div>
        <span className="text-[10px] font-semibold" style={{ color: "var(--color-ink-faint)" }}>
          {subtitle}
        </span>
      </div>

      {/* Load rows */}
      <div className="divide-y" style={{ borderColor: "var(--color-border-light)" }}>
        {loads.map((load) => {
          const standbyWh = getWh(load);
          const isEnabled = overrides[load.id]?.enabled ?? (sectionType === "standby-draw" ? true : false);
          const greyed = isAcGreyed(load);
          const loadClass = load.loadClass ?? "year-round";

          return (
            <div
              key={load.id}
              className="flex items-center gap-3 px-4 py-3"
              style={{ opacity: greyed ? 0.4 : 1, background: greyed ? "var(--color-surface-muted)" : "var(--color-card)" }}
            >
              {/* Icon + info */}
              <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "var(--color-surface-muted)" }}>
                <i className={`${load.icon} text-xs`} style={{ color: "var(--color-ink-faint)" }} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <p className="text-xs font-bold truncate" style={{ color: "var(--color-ink)" }}>{load.label}</p>
                  {/* Badge: load class or standby indicator */}
                  {sectionType === "standby-draw" ? (
                    <span className="text-[9px] px-1 py-0.5 rounded font-medium flex-shrink-0" style={{
                      background: "color-mix(in srgb, var(--color-warning) 10%, var(--color-surface))",
                      color: "var(--color-warning)"
                    }}>
                      {load.standbyWatts}W STANDBY
                    </span>
                  ) : (
                    <span className="text-[9px] px-1 py-0.5 rounded font-medium flex-shrink-0" style={{
                      background: loadClass === "year-round" ? "color-mix(in srgb, var(--color-success) 10%, var(--color-surface))" : "color-mix(in srgb, var(--color-warning) 10%, var(--color-surface))",
                      color: loadClass === "year-round" ? "var(--color-success)" : "var(--color-warning)"
                    }}>
                      {loadClass === "year-round" ? "YEAR-ROUND" : "SEASONAL"}
                    </span>
                  )}
                  <span className="text-[9px] font-semibold flex-shrink-0" style={{ color: "var(--color-ink-faint)" }}>{load.type.toUpperCase()}</span>
                </div>
                <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                  {sectionType === "standby-draw"
                    ? `${load.standbyWatts}W phantom · ${standbyWh}Wh/day — ${load.watts}W when running`
                    : `${load.watts}W · ${standbyWh}Wh/day`
                  }
                  {greyed && " (inverter off)"}
                </p>
              </div>

              {/* Toggle */}
              {!greyed && (
                <button
                  onClick={() => onToggle(load.id)}
                  className="relative w-10 h-5 rounded-full cursor-pointer transition-all flex-shrink-0"
                  style={{
                    background: isEnabled ? "var(--color-success)" : "var(--color-ink-faint)",
                  }}
                >
                  <div
                    className="absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all"
                    style={{ left: isEnabled ? "calc(100% - 1.125rem)" : "0.125rem" }}
                  />
                </button>
              )}
              {greyed && (
                <span className="text-[9px] font-bold flex-shrink-0" style={{ color: "var(--color-ink-faint)" }}>AC OFF</span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}