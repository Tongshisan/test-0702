import { useState, useMemo } from "react";
import {
  type AtomicSolarArray,
  type AtomicDcDcCharger,
  type AtomicInverter,
} from "@/lib/atomicComponents";

interface SolarGapPanelProps {
  solarArrays: AtomicSolarArray[];
  sizingContext: { batteryAh: number; solarW: number; dailyWh: number; bufferedDailyWh?: number; sunHours: number; maxDischargeA: number };
  systemVoltage: number;
  systemType: string;
  regionId: string | null;
  sunHours: number;
  hasAlternator: boolean;
  dcdcChargers: AtomicDcDcCharger[];
  inverters: AtomicInverter[];
}

export default function SolarGapPanel({
  solarArrays,
  sizingContext,
  systemVoltage,
  systemType,
  sunHours,
  hasAlternator,
  dcdcChargers,
  inverters,
}: SolarGapPanelProps) {
  const [expanded, setExpanded] = useState(false);

  // Compute actual production from panels with their derating
  const actualProductionWh = useMemo(() => {
    return solarArrays.reduce((total, arr) => {
      const totalW = arr.wattsPerPanel * arr.qty;
      const shadeLoss = { none: 0, light: 0.05, moderate: 0.12, heavy: 0.25 }[arr.shadeRisk ?? "light"] ?? 0.05;
      const soilingLoss = { clean: 0, moderate: 0.05, heavy: 0.12, coastal: 0.08 }[arr.soilingLevel ?? "moderate"] ?? 0.05;
      const ageLoss = { new: 0, seasoned: 0.03, aged: 0.08, very_old: 0.15 }[arr.panelAge ?? "new"] ?? 0;
      const mountTempLoss = {
        "flush-bonded": 0.18,
        "flush-minimal-gap": 0.14,
        "standoff-brackets": 0.10,
        "tilt-rack": 0.07,
        "portable-ground": 0.04,
        "elevated-bimini": 0.09,
      }[arr.mountType ?? "standoff-brackets"] ?? 0.10;
      const tiltLoss = arr.tiltAngle != null ? Math.min(0.12, Math.abs((arr.tiltAngle ?? 0) - 30) * 0.005) : 0.05;
      const totalLoss = Math.min(0.65, shadeLoss + soilingLoss + ageLoss + mountTempLoss + tiltLoss + 0.05);
      const realWorldW = totalW * (1 - totalLoss);
      return total + realWorldW * sunHours;
    }, 0);
  }, [solarArrays, sunHours]);

  // Use bufferedDailyWh as the daily need so the gap panel uses the same energy target
  // as the loads step and outcome step
  const dailyNeedWh = sizingContext.bufferedDailyWh ?? sizingContext.dailyWh;
  const shortfallWh = Math.max(0, dailyNeedWh - actualProductionWh);
  const coveragePct = Math.min(100, Math.round((actualProductionWh / dailyNeedWh) * 100));
  const isMet = shortfallWh < 100;

  // Compute AC charger hours needed to cover shortfall
  const acChargerA = inverters.reduce((s, i) => s + (i.hasCharger && i.chargerMaxA ? i.chargerMaxA : 0), 0);
  const acChargerWperH = acChargerA * systemVoltage * 0.9;
  const acChargerHours = acChargerWperH > 0 ? Math.ceil(shortfallWh / acChargerWperH * 10) / 10 : null;

  // DC-DC recommendation based on rig type + shortfall
  const existingDcdcA = dcdcChargers.reduce((s, d) => s + d.outputA, 0);
  const shortfallA = shortfallWh > 0 ? Math.ceil(shortfallWh / (systemVoltage * sunHours)) : 0;
  const alternatorA = (() => {
    const r = systemType.toLowerCase();
    if (["van", "campervan"].includes(r)) return 120;
    if (["ute", "rooftop_tent", "truck_camper"].includes(r)) return 80;
    if (["rv", "caravan", "motorhome"].includes(r)) return 150;
    if (["marine", "boat"].includes(r)) return 100;
    return 120;
  })();
  const maxDcdcA = Math.floor(alternatorA * 0.5);
  const PRACTICAL_DCDC_SIZES = [20, 25, 30, 40, 50, 60];
  const recommendedDcdcA = PRACTICAL_DCDC_SIZES.filter((a) => a <= maxDcdcA).pop() ?? 20;

  // Portable solar recommendation
  const portableNeededW = Math.ceil(shortfallWh / (sunHours * 0.85) / 50) * 50;
  const portablePanelOptions = portableNeededW <= 200 ? "100-200W blanket/panel" : portableNeededW <= 400 ? "200-400W folding panel" : "400W+ ground array";

  if (solarArrays.length === 0) return null;

  const statusColor = isMet ? "var(--color-success)" : coveragePct >= 70 ? "var(--color-warning)" : "var(--color-danger)";
  const statusBg = isMet ? "color-mix(in srgb, var(--color-success) 5%, var(--color-surface))" : coveragePct >= 70 ? "color-mix(in srgb, var(--color-warning) 5%, var(--color-surface))" : "color-mix(in srgb, var(--color-danger) 5%, var(--color-surface))";
  const statusBorder = isMet ? "color-mix(in srgb, var(--color-success) 20%, var(--color-border))" : coveragePct >= 70 ? "color-mix(in srgb, var(--color-warning) 20%, var(--color-border))" : "color-mix(in srgb, var(--color-danger) 20%, var(--color-border))";

  return (
    <div className="mt-3 mb-4 rounded-2xl overflow-hidden" style={{ background: statusBg, border: `1px solid ${statusBorder}` }}>
      <button
        onClick={() => setExpanded((v) => !v)}
        className="w-full flex items-center gap-3 px-4 py-3 text-left cursor-pointer"
      >
        <div className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: `color-mix(in srgb, ${statusColor} 12%, var(--color-surface))` }}>
          <i className={`${isMet ? "ri-checkbox-circle-line" : "ri-flashlight-line"} text-sm`} style={{ color: statusColor }} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-bold" style={{ color: statusColor }}>
            {isMet ? "Solar meets your daily need" : `Solar covers ${coveragePct}% of daily need`}
          </p>
          <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
            {Math.round(actualProductionWh)}Wh production vs {Math.round(dailyNeedWh)}Wh need
            {!isMet && ` · ${Math.round(shortfallWh)}Wh shortfall`}
          </p>
        </div>
        <div className="w-20 flex-shrink-0">
          <div className="h-1.5 rounded-full overflow-hidden" style={{ background: "var(--color-surface-muted)" }}>
            <div className="h-full rounded-full transition-all duration-500" style={{ width: `${coveragePct}%`, background: statusColor }} />
          </div>
          <p className="text-[9px] text-right mt-0.5 font-bold" style={{ color: statusColor }}>{coveragePct}%</p>
        </div>
        <i className={`${expanded ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} text-sm flex-shrink-0`} style={{ color: "var(--color-ink-faint)" }} />
      </button>

      {expanded && (
        <div className="px-4 pb-4 space-y-3" style={{ borderTop: `1px solid ${statusBorder}` }}>
          {/* Energy breakdown */}
          <div className="rounded-xl p-3 space-y-2" style={{ background: "var(--color-card)", border: "1px solid var(--color-border)" }}>
            <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Daily energy breakdown</p>
            {[
              { label: "Daily need", value: `${Math.round(dailyNeedWh)}Wh`, color: "var(--color-ink-muted)", bar: 100 },
              { label: `Solar production (${sunHours}h sun/day, with derating)`, value: `${Math.round(actualProductionWh)}Wh`, color: "var(--color-build)", bar: coveragePct },
              ...(shortfallWh > 0 ? [{ label: "Shortfall to cover", value: `${Math.round(shortfallWh)}Wh`, color: "var(--color-danger)", bar: Math.round((shortfallWh / dailyNeedWh) * 100) }] : []),
            ].map((row) => (
              <div key={row.label}>
                <div className="flex items-center justify-between mb-0.5">
                  <span className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>{row.label}</span>
                  <span className="text-[10px] font-bold" style={{ color: row.color }}>{row.value}</span>
                </div>
                <div className="h-1.5 rounded-full overflow-hidden" style={{ background: "var(--color-surface-muted)" }}>
                  <div className="h-full rounded-full" style={{ width: `${row.bar}%`, background: row.color }} />
                </div>
              </div>
            ))}
          </div>

          {/* If shortfall, show recommendations */}
          {!isMet && (
            <div className="space-y-2">
              <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>
                Ways to cover the {Math.round(shortfallWh)}Wh shortfall
              </p>

              {/* Option 1: More solar */}
              <div className="rounded-xl p-3 flex items-start gap-3" style={{ background: "color-mix(in srgb, var(--color-build) 5%, var(--color-card))", border: "1px solid color-mix(in srgb, var(--color-build) 15%, var(--color-border))" }}>
                <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-build) 12%, var(--color-surface))" }}>
                  <i className="ri-sun-line text-sm" style={{ color: "var(--color-build)" }} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>
                    Add portable solar
                    <span className="ml-1.5 text-[9px] font-semibold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-build) 12%, var(--color-surface))", color: "var(--color-build)" }}>~{portableNeededW}W</span>
                  </p>
                  <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
                    {portablePanelOptions} deployed at camp. Ground-deploy panels tilt optimally — you can angle them toward the sun at any time of day.
                  </p>
                  <p className="text-[10px] mt-1 font-semibold" style={{ color: "var(--color-build)" }}>
                    <i className="ri-information-line mr-0.5" />
                    Browse portable solar above → Search &quot;folding panel&quot; or &quot;solar blanket&quot;
                  </p>
                </div>
              </div>

              {/* Option 2: AC charger hours */}
              {acChargerHours != null ? (
                <div className="rounded-xl p-3 flex items-start gap-3" style={{ background: "color-mix(in srgb, #5a7a96 5%, var(--color-card))", border: "1px solid color-mix(in srgb, #5a7a96 15%, var(--color-border))" }}>
                  <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "color-mix(in srgb, #5a7a96 12%, var(--color-surface))" }}>
                    <i className="ri-plug-line text-sm" style={{ color: "#5a7a96" }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>
                      Shore power charging
                      <span className="ml-1.5 text-[9px] font-semibold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, #5a7a96 12%, var(--color-surface))", color: "#5a7a96" }}>{acChargerHours}h/night</span>
                    </p>
                    <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
                      Your inverter-charger ({acChargerA}A) at a powered site for ~{acChargerHours}h covers the shortfall. One night at a powered campsite every 2-3 days.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl p-3 flex items-start gap-3" style={{ background: "color-mix(in srgb, #5a7a96 5%, var(--color-card))", border: "1px solid color-mix(in srgb, #5a7a96 15%, var(--color-border))" }}>
                  <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "color-mix(in srgb, #5a7a96 12%, var(--color-surface))" }}>
                    <i className="ri-plug-line text-sm" style={{ color: "#5a7a96" }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>
                      Shore power needed
                    </p>
                    <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
                      To cover the {Math.round(shortfallWh)}Wh shortfall with shore power alone, you need ~{Math.ceil(shortfallWh / (30 * systemVoltage * 0.9) * 10) / 10}h/day at a powered site with a 30A inverter-charger.
                    </p>
                  </div>
                </div>
              )}

              {/* Option 3: DC-DC charger */}
              {hasAlternator && (
                <div className="rounded-xl p-3 flex items-start gap-3" style={{ background: "color-mix(in srgb, #6b8e5a 5%, var(--color-card))", border: "1px solid color-mix(in srgb, #6b8e5a 15%, var(--color-border))" }}>
                  <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "color-mix(in srgb, #6b8e5a 12%, var(--color-surface))" }}>
                    <i className="ri-car-line text-sm" style={{ color: "#6b8e5a" }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>
                      DC-DC charger from alternator
                      {existingDcdcA > 0 ? (
                        <span className="ml-1.5 text-[9px] font-semibold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-success) 12%, var(--color-surface))", color: "var(--color-success)" }}>
                          <i className="ri-check-line mr-0.5" />{existingDcdcA}A added
                        </span>
                      ) : (
                        <span className="ml-1.5 text-[9px] font-semibold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, #6b8e5a 12%, var(--color-surface))", color: "#6b8e5a" }}>
                          Recommend {recommendedDcdcA}A
                        </span>
                      )}
                    </p>
                    <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
                      {existingDcdcA > 0
                        ? `Your ${existingDcdcA}A DC-DC adds ~${Math.round(existingDcdcA * systemVoltage * 0.85)}Wh per driving hour. To cover the ${Math.round(shortfallWh)}Wh shortfall, you need ~${Math.ceil(shortfallWh / (existingDcdcA * systemVoltage * 0.85) * 10) / 10}h of driving per day.`
                        : `A ${recommendedDcdcA}A DC-DC is the largest practical size for your ${alternatorA}A alternator (50% rule). To cover the ${Math.round(shortfallWh)}Wh shortfall, you need ~${Math.ceil(shortfallWh / (recommendedDcdcA * systemVoltage * 0.85) * 10) / 10}h of driving per day.`
                      }
                    </p>
                    {existingDcdcA === 0 && (
                      <p className="text-[10px] mt-1 font-semibold" style={{ color: "#6b8e5a" }}>
                        <i className="ri-information-line mr-0.5" />
                        Browse Charging above → filter &quot;{recommendedDcdcA}A DC-DC&quot;
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {isMet && (
            <div className="rounded-xl p-3" style={{ background: "color-mix(in srgb, var(--color-success) 5%, var(--color-card))", border: "1px solid color-mix(in srgb, var(--color-success) 15%, var(--color-border))" }}>
              <p className="text-[11px] font-semibold" style={{ color: "var(--color-success)" }}>
                <i className="ri-checkbox-circle-line mr-1" />
                Your solar comfortably covers daily needs at {sunHours}h sun/day with real-world losses applied. Consider adding a DC-DC charger as backup for cloudy stretches.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}