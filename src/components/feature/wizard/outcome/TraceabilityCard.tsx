/**
 * TraceabilityCard — "How we calculated this" expandable card
 * Extracted from WizardOutcomeStep for maintainability.
 */
import { useState } from "react";
import { checkSolarCapacity, computeTripAwareSolarW } from "@/lib/solarCapacity";
import { roundToNearestPracticalW } from "@/components/feature/wizard/loads/LoadDailyBreakdown";
import { type SeasonKey } from "@/lib/seasonDetect";
import { type QuickLoad } from "@/lib/rigTypeConfig";
import { type DeratingResult, type BatteryChemistry, CHEMISTRY_DOD } from "@/lib/solarEngine";

interface SizingResult {
  batteryAh: number;
  solarW: number;
  dailyWh: number;
  bufferedDailyWh?: number;
  sunHours: number;
}

interface TraceabilityCardProps {
  sizingResult: SizingResult;
  activeLoads: QuickLoad[];
  selectedRegion: { label: string } | null;
  selectedSeasons: SeasonKey[];
  autonomyDays: number;
  voltage: number;
  systemType: string;
  systemEfficiency: number;
  tripDays?: number;
  batteryChemistry?: BatteryChemistry | null;
  deratingBreakdown?: DeratingResult | null;
}

export default function TraceabilityCard({
  sizingResult,
  activeLoads,
  selectedRegion,
  selectedSeasons,
  autonomyDays,
  voltage,
  systemType,
  systemEfficiency,
  tripDays,
  batteryChemistry,
  deratingBreakdown,
}: TraceabilityCardProps) {
  const [expanded, setExpanded] = useState(false);
  const capacityCheck = checkSolarCapacity(systemType, sizingResult.solarW);
  const displaySolarW = capacityCheck.cappedSolarW;
  const displayDailyWh = sizingResult.bufferedDailyWh ?? sizingResult.dailyWh;

  const solarInstallW = roundToNearestPracticalW(Math.round(
    tripDays != null
      ? computeTripAwareSolarW(displayDailyWh, sizingResult.batteryAh, voltage, sizingResult.sunHours, systemEfficiency, tripDays, autonomyDays)
      : displayDailyWh / (sizingResult.sunHours * systemEfficiency)
  ));

  const fmtWh = (wh: number) => wh >= 1000 ? `${(wh / 1000).toFixed(1)}kWh` : `${Math.round(wh)}Wh`;

  // Battery chemistry detail — use actual chemistry if available
  const chem = batteryChemistry ?? "lifepo4";
  const chemInfo = CHEMISTRY_DOD[chem] ?? CHEMISTRY_DOD.lifepo4;
  const batteryDetail = `${Math.round(displayDailyWh)}Wh × ${autonomyDays} day${autonomyDays !== 1 ? "s" : ""} autonomy ÷ (${voltage}V × ${chemInfo.dodPct}% DoD) = ${Math.round(sizingResult.batteryAh)}Ah ${chemInfo.label}`;

  // Solar detail — location and mounting type aware, with specific derating explanation
  const d = deratingBreakdown;
  const hasTripFactor = tripDays != null && tripDays < 30;
  const tripFactor = hasTripFactor ? (tripDays <= autonomyDays + 1 ? 0.60 : 0.85) : null;

  // Build a clean, human-readable solar explanation
  const solarFactors: string[] = [];
  if (d) {
    if (d.solarBreakdown.tempLoss && d.solarBreakdown.tempLoss > 0) {
      solarFactors.push(`temperature loss ${d.solarBreakdown.tempLoss}% (panel ~${d.solarBreakdown.panelTempC}°C)`);
    }
    if (d.solarBreakdown.tiltLoss && d.solarBreakdown.tiltLoss > 0) {
      solarFactors.push(`tilt angle loss ${d.solarBreakdown.tiltLoss}%`);
    }
    if (d.solarBreakdown.azimuthLoss && d.solarBreakdown.azimuthLoss > 0) {
      solarFactors.push(`direction loss ${d.solarBreakdown.azimuthLoss}%`);
    }
    if (d.solarBreakdown.shadeLoss && d.solarBreakdown.shadeLoss > 0) {
      solarFactors.push(`shade loss ${d.solarBreakdown.shadeLoss}%`);
    }
    if (d.solarBreakdown.soilingLoss && d.solarBreakdown.soilingLoss > 0) {
      solarFactors.push(`soiling loss ${d.solarBreakdown.soilingLoss}%`);
    }
    if (d.solarBreakdown.fixedFloor && d.solarBreakdown.fixedFloor > 0) {
      solarFactors.push(`safety margin ${d.solarBreakdown.fixedFloor}%`);
    }
  }

  const solarDetail = (() => {
    const base = `${Math.round(displayDailyWh)}Wh/day ÷ ${sizingResult.sunHours.toFixed(1)}h peak sun = ${Math.round(displayDailyWh / sizingResult.sunHours)}W theoretical`;
    const derating = solarFactors.length > 0
      ? `. Real-world losses: ${solarFactors.join(", ")}. Combined retention ${Math.round(systemEfficiency * 100)}%`
      : `. Real-world efficiency ${Math.round(systemEfficiency * 100)}%`;
    const trip = hasTripFactor && tripFactor != null
      ? `. Trip-aware factor ${Math.round(tripFactor * 100)}% for ${tripDays <= 3 ? "weekend" : "week"} trips`
      : "";
    const cap = !capacityCheck.fits ? `. Roof capped at ${displaySolarW}W` : "";
    return `${base}${derating}${trip}${cap} = ~${solarInstallW}W nameplate`;
  })();

  return (
    <div className="rounded-2xl border overflow-hidden mb-5" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
      {/* Expand toggle */}
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between px-4 py-3.5 cursor-pointer transition-all hover:opacity-80"
      >
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: "color-mix(in srgb, var(--color-build) 10%, var(--color-surface))" }}>
            <i className="ri-calculator-line text-xs" style={{ color: "var(--color-build)" }} />
          </div>
          <span className="text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>How we calculated this</span>
          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-build) 10%, var(--color-surface))", color: "var(--color-build)" }}>
            {autonomyDays} day{autonomyDays !== 1 ? "s" : ""} autonomy · {sizingResult.sunHours.toFixed(1)}h sun
          </span>
        </div>
        <i className={expanded ? "ri-arrow-up-s-line text-sm" : "ri-arrow-down-s-line text-sm"} style={{ color: "var(--color-ink-faint)" }} />
      </button>

      {expanded && (
        <div className="px-4 pb-4 space-y-2.5" style={{ borderTop: "1px solid var(--color-border-light)" }}>
          <div className="pt-3 space-y-2">
            {[
              {
                step: "1",
                label: "Daily energy demand",
                value: fmtWh(displayDailyWh),
                detail: `${activeLoads.length} loads × realistic duty cycles × worst-case season`,
                color: "var(--color-travel)",
              },
              {
                step: "2",
                label: "Battery sizing",
                value: `${Math.round(sizingResult.batteryAh)}Ah`,
                detail: batteryDetail,
                color: "var(--color-build)",
              },
              {
                step: "3",
                label: "Location and mounting type aware solar",
                value: `~${solarInstallW}W to install`,
                detail: solarDetail,
                color: "var(--color-learn)",
              },
              {
                step: "4",
                label: "Sun hours source",
                value: `${sizingResult.sunHours.toFixed(1)}h/day`,
                detail: `Worst month in selected seasons for ${selectedRegion?.label ?? "your region"} — ERA5 satellite data`,
                color: "var(--color-build)",
              },
            ].map((row) => (
              <div key={row.step} className="flex items-start gap-3 p-3 rounded-xl" style={{ background: "var(--color-surface-alt)", border: "1px solid var(--color-surface-border)" }}>
                <div className="w-6 h-6 flex items-center justify-center rounded-full flex-shrink-0 text-[10px] font-black" style={{ background: `${row.color}15`, color: row.color }}>
                  {row.step}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{row.label}</p>
                    <p className="text-xs font-black" style={{ color: row.color }}>{row.value}</p>
                  </div>
                  <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>{row.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}