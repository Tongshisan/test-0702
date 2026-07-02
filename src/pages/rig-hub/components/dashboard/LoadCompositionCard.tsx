/**
 * LoadCompositionCard — shows DC/AC split with system impact insights.
 * Seasonally aware: shows load breakdown per selected season.
 */

import { useMemo } from "react";
import type { OffGridSystem } from "@/lib/systemData";
import type { SavedLoadProfile } from "@/pages/rig-hub/loads/data";
import type { AtomicInventory } from "@/lib/atomicComponents";
import AnimatedNumber, { AnimatedPercent } from "@/components/base/AnimatedNumber";
import { computeSeasonalDailyWh } from "@/components/feature/wizard/loads/calcEngine";
import { getAcOverhead } from "@/lib/solarCapacity";
import { formatWh, animatedWattsFormatter } from "@/lib/formatWh";

type Season = "spring" | "summer" | "autumn" | "winter";

interface Props {
  system: OffGridSystem;
  loadProfile: SavedLoadProfile | null;
  dcWh: number;
  acWh: number;
  activeSeason: Season;
  onTabChange: (tab: string) => void;
}

function getSeasonalTotals(
  loadProfile: SavedLoadProfile | null,
  season: Season,
  fallbackDc: number,
  fallbackAc: number,
) {
  if (!loadProfile) return { dc: fallbackDc, ac: fallbackAc, peakW: 0 };
  const overrides = loadProfile.seasonalOverrides ?? {};
  let dc = 0;
  let ac = 0;
  let peakW = 0;

  for (const load of (loadProfile.dcLoads ?? [])) {
    if (!load.enabled) continue;
    const key = `${load.id}-${season}`;
    const ov = overrides[key];
    if (ov && ov.enabled === false) continue;
    const hours = ov?.hoursPerDay ?? load.hoursPerDay;
    dc += computeSeasonalDailyWh(load.watts, hours, load.loadCycle, load.qty, false);
    peakW += load.watts * load.qty;
  }
  for (const load of (loadProfile.acLoads ?? [])) {
    if (!load.enabled) continue;
    const key = `${load.id}-${season}`;
    const ov = overrides[key];
    if (ov && ov.enabled === false) continue;
    const hours = ov?.hoursPerDay ?? load.hoursPerDay;
    ac += computeSeasonalDailyWh(load.watts, hours, load.loadCycle, load.qty, true);
    peakW += load.watts * load.qty;
  }
  if (dc === 0 && ac === 0) return { dc: fallbackDc, ac: fallbackAc, peakW };
  return { dc, ac, peakW };
}

export default function LoadCompositionCard({ system, loadProfile, dcWh, acWh, activeSeason, onTabChange }: Props) {
  const { dc, ac, peakW } = useMemo(
    () => getSeasonalTotals(loadProfile, activeSeason, dcWh, acWh),
    [loadProfile, activeSeason, dcWh, acWh],
  );

  const total = dc + ac;
  const dcPct = total > 0 ? Math.round((dc / total) * 100) : 0;
  const acPct = total > 0 ? 100 - dcPct : 0;

  const inverterW = useMemo(() => {
    const ai = (system as Record<string, unknown>).atomicInventory as AtomicInventory | null | undefined;
    if (ai?.inverters?.length) return ai.inverters.reduce((s, i) => s + i.continuousW * (i.qty ?? 1), 0);
    const ec = (system as Record<string, unknown>).existingComponents as Record<string, unknown> | null | undefined;
    if (ec?.inverter) return (ec.inverter as Record<string, unknown>).watts as number ?? 0;
    return 0;
  }, [system]);

  const inverterUtilPct = inverterW > 0 ? Math.round((peakW / inverterW) * 100) : null;
  const inverterColor = inverterUtilPct == null
    ? "var(--color-ink-faint)"
    : inverterUtilPct > 90
      ? "var(--color-danger)"
      : inverterUtilPct > 75
        ? "var(--color-warning)"
        : "var(--color-success)";

  const dcLoadsCount = (loadProfile?.dcLoads ?? []).filter((l) => l.enabled).length;
  const acLoadsCount = (loadProfile?.acLoads ?? []).filter((l) => l.enabled).length;

  if (total === 0) return null;

  return (
    <div
      className="rounded-2xl border overflow-hidden"
      style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
    >
      <div
        className="flex items-center justify-between px-4 py-3 border-b"
        style={{ borderColor: "var(--color-surface-border)" }}
      >
        <div className="flex items-center gap-2.5">
          <div
            className="w-8 h-8 flex items-center justify-center rounded-xl"
            style={{ background: "color-mix(in srgb, var(--color-warning) 12%, transparent)" }}
          >
            <i className="ri-plug-2-line text-sm" style={{ color: "var(--color-warning)" }} />
          </div>
          <div>
            <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>Load Composition</p>
            <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{dcLoadsCount + acLoadsCount} loads · {formatWh(total)}/day this season</p>
          </div>
        </div>
        <button
          onClick={() => onTabChange("loads")}
          className="text-[10px] font-bold cursor-pointer whitespace-nowrap"
          style={{ color: "var(--color-ink-faint)" }}
        >
          Edit loads →
        </button>
      </div>

      <div className="p-4 space-y-4">
        {/* Stacked bar */}
        <div>
          <div className="flex items-center gap-0.5 h-5 rounded-full overflow-hidden mb-2">
            {dcPct > 0 && (
              <div
                className="h-full flex items-center justify-center"
                style={{ width: `${dcPct}%`, background: "var(--color-success)", minWidth: 24 }}
              >
                <span className="text-[8px] font-black text-white">{dcPct}%</span>
              </div>
            )}
            {acPct > 0 && (
              <div
                className="h-full flex items-center justify-center"
                style={{ width: `${acPct}%`, background: "var(--color-warning)", minWidth: 24 }}
              >
                <span className="text-[8px] font-black text-white">{acPct}%</span>
              </div>
            )}
          </div>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1.5">
              <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: "var(--color-success)" }} />
              <span className="text-[10px] font-bold" style={{ color: "var(--color-success)" }}>DC {dcPct}%</span>
              <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{formatWh(dc)} · {dcLoadsCount} devices</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: "var(--color-warning)" }} />
              <span className="text-[10px] font-bold" style={{ color: "var(--color-warning)" }}>AC {acPct}%</span>
              <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{formatWh(ac)} · {acLoadsCount} devices</span>
            </div>
          </div>
        </div>

        {/* Peak concurrent / inverter utilization */}
        {peakW > 0 && (
          <div className="grid grid-cols-2 gap-3">
            <div
              className="p-3 rounded-xl border"
              style={{
                background: "var(--color-surface-subtle)",
                borderColor: "var(--color-surface-border)",
              }}
            >
              <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Peak concurrent</p>
              <AnimatedNumber value={peakW} formatter={animatedWattsFormatter} className="text-base font-black mt-1" style={{ color: "var(--color-ink)" }} />
              <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>all loads on at once</p>
            </div>
            {inverterW > 0 && (
              <div
                className="p-3 rounded-xl border"
                style={{
                  background: `color-mix(in srgb, ${inverterColor} 5%, var(--color-surface))`,
                  borderColor: `color-mix(in srgb, ${inverterColor} 20%, var(--color-surface-border))`,
                }}
              >
                <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Inverter load</p>
                <AnimatedPercent value={inverterUtilPct ?? 0} className="text-base font-black mt-1" style={{ color: inverterColor }} />
                <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>{peakW}W of {inverterW}W</p>
              </div>
            )}
          </div>
        )}

        {/* Insight */}
        {acPct > 60 && (
          <div
            className="flex items-start gap-2 p-3 rounded-xl border"
            style={{
              background: "color-mix(in srgb, var(--color-warning) 5%, var(--color-surface))",
              borderColor: "color-mix(in srgb, var(--color-warning) 20%, var(--color-surface-border))",
            }}
          >
            <i className="ri-lightbulb-line text-sm flex-shrink-0 mt-0.5" style={{ color: "var(--color-warning)" }} />
            <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
              <strong style={{ color: "var(--color-ink)" }}>AC loads are {acPct}% of your total.</strong>{" "}
              These go through the inverter — adding inverter idle losses. If you have a DC version of any AC appliance, it'll save energy.
            </p>
          </div>
        )}

        {inverterUtilPct !== null && inverterUtilPct > 90 && (
          <div
            className="flex items-start gap-2 p-3 rounded-xl border"
            style={{
              background: "color-mix(in srgb, var(--color-danger) 5%, var(--color-surface))",
              borderColor: "color-mix(in srgb, var(--color-danger) 20%, var(--color-surface-border))",
            }}
          >
            <i className="ri-error-warning-line text-sm flex-shrink-0 mt-0.5" style={{ color: "var(--color-danger)" }} />
            <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
              <strong style={{ color: "var(--color-danger)" }}>Inverter at {inverterUtilPct}% capacity peak.</strong>{" "}
              Running all loads at once risks overload. Stagger high-draw appliances.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}