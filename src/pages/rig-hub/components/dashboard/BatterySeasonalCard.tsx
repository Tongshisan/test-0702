/**
 * BatterySeasonalCard — battery usable energy with seasonal awareness.
 * Receives retentionPct from parent so solar derating is consistent across all cards.
 */

import { useMemo } from "react";
import type { OffGridSystem, LocationProfile } from "@/lib/systemData";
import type { AtomicInventory } from "@/lib/atomicComponents";
import type { SeasonalData, Season } from "@/hooks/useSeasonalProfile";
import AnimatedNumber from "@/components/base/AnimatedNumber";
import FlashHighlight from "@/components/base/FlashHighlight";
import { animatedWhFormatter, formatWh } from "@/lib/formatWh";

// ── Helpers (local, consistent with RigDashboardTab) ──
function getEffectiveVoltage(system: OffGridSystem): number {
  const ai = (system as Record<string, unknown>).atomicInventory as AtomicInventory | null | undefined;
  if (ai?.batteries?.length) {
    const chem = ai.batteries[0].chemistry?.toLowerCase() ?? "";
    if (chem === "lifepo4" || chem === "lithium-ion") return 12.8;
  }
  const bat = (system.existingComponents as Record<string, unknown>)?.battery as Record<string, unknown> | null;
  if (bat) {
    const bchem = (bat.chemistry as string)?.toLowerCase() ?? "";
    if (bchem === "lifepo4" || bchem === "lithium-ion") return 12.8;
  }
  return system.voltage;
}

function isMobileRig(system: OffGridSystem): boolean {
  const t = (system.type ?? "").toLowerCase();
  return ["van", "rv", "caravan", "motorhome", "camper_trailer", "slide_on", "ute", "marine"].includes(t);
}

interface Props {
  system: OffGridSystem;
  locationProfile: LocationProfile | null;
  activeSeason: Season;
  dailyWh: number;
  seasonalDemandWh: number;
  allSeasonsData: Record<Season, SeasonalData> | null;
  totalAh: number;
  onTabChange: (tab: string) => void;
  /** Pre-computed from parent to keep derating consistent across all cards */
  retentionPct: number;
}

const SEASON_META: Record<Season, { label: string; colorVar: string; bgVar: string }> = {
  summer: { label: "Summer", colorVar: "var(--color-season-summer)", bgVar: "var(--color-season-summer-10)" },
  autumn: { label: "Autumn", colorVar: "var(--color-season-autumn)", bgVar: "var(--color-season-autumn-10)" },
  winter: { label: "Winter", colorVar: "var(--color-season-winter)", bgVar: "var(--color-season-winter-10)" },
  spring: { label: "Spring", colorVar: "var(--color-season-spring)", bgVar: "var(--color-season-spring-10)" },
};

export default function BatterySeasonalCard({
  system,
  locationProfile,
  activeSeason,
  dailyWh,
  seasonalDemandWh,
  allSeasonsData,
  totalAh,
  onTabChange,
  retentionPct,
}: Props) {
  const ai = useMemo(() => (system as Record<string, unknown>).atomicInventory as AtomicInventory | null | undefined, [system]);

  const { chemistry, dodPct } = useMemo(() => {
    if (ai?.batteries?.length) {
      const b = ai.batteries[0];
      const chem = (b.chemistry ?? "lifepo4").toLowerCase();
      const dod = chem === "lifepo4" ? 95 : chem === "agm" ? 50 : chem === "gel" ? 50 : 95;
      return { chemistry: chem, dodPct: dod };
    }
    const bat = (system.existingComponents as Record<string, unknown>)?.battery as Record<string, unknown> | null;
    if (bat) {
      const chem = ((bat.chemistry as string) ?? "lifepo4").toLowerCase();
      const dod = chem === "lifepo4" ? 95 : chem === "agm" ? 50 : chem === "gel" ? 50 : 95;
      return { chemistry: chem, dodPct: dod };
    }
    return { chemistry: "lifepo4", dodPct: 95 };
  }, [ai, system.existingComponents]);

  const effVoltage = useMemo(() => {
    if (ai?.batteries?.length) {
      const chem = ai.batteries[0].chemistry?.toLowerCase() ?? "";
      if (chem === "lifepo4" || chem === "lithium-ion") return 12.8;
    }
    const bat = (system.existingComponents as Record<string, unknown>)?.battery as Record<string, unknown> | null;
    if (bat) {
      const bchem = (bat.chemistry as string)?.toLowerCase() ?? "";
      if (bchem === "lifepo4" || bchem === "lithium-ion") return 12.8;
    }
    return system.voltage;
  }, [ai, system.existingComponents, system.voltage]);

  const batteryWh = totalAh * effVoltage;
  const usableWh = Math.round(batteryWh * dodPct / 100);

  // Cold derating for winter — only for non-mobile rigs (battery is inside vehicle, protected)
  const coldDerating = useMemo(() => {
    if (activeSeason !== "winter" || !locationProfile?.lat || isMobileRig(system)) return 1.0;
    const absLat = Math.abs(locationProfile.lat);
    if (absLat > 55) return 0.80;
    if (absLat > 45) return 0.88;
    if (absLat > 35) return 0.93;
    return 1.0;
  }, [activeSeason, locationProfile?.lat, system]);

  const effectiveUsableWh = Math.round(usableWh * coldDerating);
  const isWinterDerating = coldDerating < 1.0;

  const demand = seasonalDemandWh > 0 ? seasonalDemandWh : dailyWh;
  const psh = allSeasonsData?.[activeSeason]?.psh ?? locationProfile?.avgSunHours ?? 4;

  const totalSolarW = useMemo(() => {
    if (ai?.solarArrays?.length) {
      return ai.solarArrays.reduce((s, a) => s + (a.isActive !== false ? a.wattsPerPanel * a.qty : 0), 0);
    }
    const ec = (system.existingComponents as Record<string, unknown>)?.panels as Record<string, unknown> | null;
    return ec ? ((ec.watts as number) ?? 0) * ((ec.qty as number) ?? 1) : 0;
  }, [ai, system.existingComponents]);

  // Use shared retentionPct from parent — consistent with SolarRealityCard
  const solarWh = Math.round(totalSolarW * psh * retentionPct / 100);
  const netDrain = demand > 0 ? Math.max(0, demand - solarWh) : 0;
  const autonomyDays = netDrain > 0
    ? (effectiveUsableWh / netDrain).toFixed(1)
    : demand > 0 ? "∞" : "—";

  const cfg = SEASON_META[activeSeason];

  const autonomyNum = netDrain > 0 ? effectiveUsableWh / netDrain : null;
  // Good autonomy uses the active season color (contextual), not generic green.
  // Only warning / danger remain as semantic status colors.
  const autonomyColor = autonomyNum == null
    ? cfg.colorVar
    : autonomyNum >= 3
      ? cfg.colorVar
      : autonomyNum >= 1.5
        ? "var(--color-warning)"
        : "var(--color-danger)";

  if (totalAh === 0) return null;

  const chemLabel: Record<string, string> = {
    lifepo4: "LiFePO4", agm: "AGM", gel: "Gel", "lead-acid": "Lead-Acid",
  };

  return (
    <div
      className="rounded-2xl border overflow-hidden"
      style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
    >
      <div
        className="flex items-center justify-between px-4 py-3 border-b"
        style={{ borderColor: "var(--color-surface-border)", background: cfg.bgVar }}
      >
        <div className="flex items-center gap-2.5">
          <div
            className="w-8 h-8 flex items-center justify-center rounded-xl"
            style={{ background: `color-mix(in srgb, ${cfg.colorVar} 20%, transparent)` }}
          >
            <i className="ri-battery-2-charge-line text-sm" style={{ color: cfg.colorVar }} />
          </div>
          <div>
            <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>Battery Capacity</p>
            <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
              {totalAh}Ah · {chemLabel[chemistry] ?? chemistry} · {dodPct}% DoD
            </p>
          </div>
        </div>
        <button
          onClick={() => onTabChange("components")}
          className="text-[10px] font-bold cursor-pointer whitespace-nowrap"
          style={{ color: "var(--color-ink-faint)" }}
        >
          View →
        </button>
      </div>

      <div className="p-4 space-y-3">
        <div className="grid grid-cols-3 gap-2">
          <div className="p-2.5 rounded-xl border text-center" style={{ background: "var(--color-surface-subtle)", borderColor: "var(--color-surface-border)" }}>
            <FlashHighlight value={batteryWh} flashColor="var(--color-success)">
              <AnimatedNumber value={batteryWh} formatter={animatedWhFormatter} className="text-base font-black" style={{ color: "var(--color-ink-muted)" }} />
            </FlashHighlight>
            <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Total</p>
          </div>
          <div
            className="p-2.5 rounded-xl border text-center"
            style={{ background: `color-mix(in srgb, ${cfg.colorVar} 8%, var(--color-surface))`, borderColor: `color-mix(in srgb, ${cfg.colorVar} 20%, transparent)` }}
          >
            <FlashHighlight value={effectiveUsableWh} flashColor={cfg.colorVar}>
              <AnimatedNumber value={effectiveUsableWh} formatter={animatedWhFormatter} className="text-base font-black" style={{ color: cfg.colorVar }} />
            </FlashHighlight>
            <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>
              Usable{isWinterDerating ? " (cold)" : ""}
            </p>
          </div>
          <div
            className="p-2.5 rounded-xl border text-center"
            style={{ background: `color-mix(in srgb, ${autonomyColor} 6%, var(--color-surface))`, borderColor: `color-mix(in srgb, ${autonomyColor} 20%, transparent)` }}
          >
            <FlashHighlight value={autonomyDays} flashColor={autonomyColor}>
              <AnimatedNumber value={autonomyDays} suffix="d" className="text-base font-black" style={{ color: autonomyColor }} />
            </FlashHighlight>
            <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Autonomy</p>
          </div>
        </div>

        {/* Cold derating notice */}
        {isWinterDerating && (
          <div
            className="flex items-start gap-2 p-3 rounded-xl border"
            style={{ background: "color-mix(in srgb, var(--color-season-winter) 6%, var(--color-surface))", borderColor: "color-mix(in srgb, var(--color-season-winter) 20%, var(--color-surface-border))" }}
          >
            <i className="ri-snowflake-line text-sm flex-shrink-0 mt-0.5" style={{ color: "var(--color-season-winter)" }} />
            <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
              <strong style={{ color: "var(--color-ink)" }}>Winter cold derating applied.</strong>{" "}
              {chemLabel[chemistry] ?? chemistry} loses ~{Math.round((1 - coldDerating) * 100)}% capacity in cold conditions at your latitude.
              Usable capacity shown is the effective winter figure.
            </p>
          </div>
        )}

        {/* Context summary */}
        <div className="p-3 rounded-xl border" style={{ background: "var(--color-surface-subtle)", borderColor: "var(--color-surface-border)" }}>
          <p className="text-[10px] font-bold mb-1" style={{ color: "var(--color-ink)" }}>In {cfg.label.toLowerCase()}</p>
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>Daily demand</span>
              <span className="text-[10px] font-bold" style={{ color: "var(--color-ink)" }}>{formatWh(demand)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>Solar input ({retentionPct}% efficiency)</span>
              <span className="text-[10px] font-bold" style={{ color: cfg.colorVar }}>{formatWh(solarWh)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>Net battery drain/day</span>
              <span className="text-[10px] font-bold" style={{ color: netDrain > 0 ? "var(--color-warning)" : cfg.colorVar }}>
                {netDrain > 0 ? `−${formatWh(netDrain)}` : "Solar covered"}
              </span>
            </div>
            <div className="flex items-center justify-between border-t pt-1" style={{ borderColor: "var(--color-surface-border)" }}>
              <span className="text-[10px] font-bold" style={{ color: "var(--color-ink)" }}>Days without sun</span>
              <span className="text-[10px] font-black" style={{ color: autonomyColor }}>{autonomyDays}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}