/**
 * ScratchBuildAdvisor — Empty-state sizing guidance for rigs with no components yet.
 *
 * Shows load-derived recommendations (battery, solar, inverter) using:
 *  - Conceptual battery sizing (Ah need + discharge current requirement)
 *  - Database-driven solar panel sizing (rounds up to real panel wattages)
 *  - Rig-aware solar sizing (roof capacity by rig type + charging source gap)
 *  - Real concurrent peak from Power Planner (time-aware, not sum of all loads)
 *
 * The sizing cards are purely informational — click "+ Add Component" above to
 * open the AI Component Picker, which uses these same sizing values and offers
 * "Or let Watt build your entire system" for the conversational builder experience.
 */

import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import type { OffGridSystem, LocationProfile } from "@/lib/systemData";

interface Props {
  system: OffGridSystem;
  locationProfile?: LocationProfile | null;
  dailyWh?: number;
  sunHours?: number;
  peakLoadW?: number;
  dcWh?: number;
  acWh?: number;
  /** Real concurrent peak from Power Planner — time-aware, not sum of all loads */
  concurrentPeakW?: number;
  /** AC-only concurrent peak from Power Planner — for inverter sizing */
  acConcurrentPeakW?: number;
  /** Sum of all enabled AC loads regardless of scheduling — worst-case unscheduled peak */
  acUnscheduledPeakW?: number;
  /** Number of enabled AC loads — for overlap detection */
  acCount?: number;
}

interface DbPanel {
  id: string;
  brand: string;
  model_name: string;
  watt_peak_wp: number;
  voltage_v: number;
}

interface DbBattery {
  id: string;
  brand: string;
  model_name: string;
  capacity_ah: number;
  voltage_v: number;
  chemistry: string | null;
}

function SizingCard({
  icon, label, value, sub, color, footer,
}: {
  icon: string; label: string; value: string; sub: string; color: string; footer?: string;
}) {
  return (
    <div
      className="flex flex-col p-4 rounded-xl border h-full"
      style={{ background: `color-mix(in srgb, ${color} 4%, var(--color-card))`, borderColor: `color-mix(in srgb, ${color} 15%, var(--color-border))` }}
    >
      <div className="flex items-start gap-3 flex-1">
        <div
          className="w-9 h-9 flex items-center justify-center rounded-lg flex-shrink-0"
          style={{ background: `color-mix(in srgb, ${color} 14%, transparent)` }}
        >
          <i className={`${icon} text-sm`} style={{ color }} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>{label}</p>
          <p className="text-sm font-extrabold mt-0.5" style={{ color: "var(--color-ink)" }}>{value}</p>
          <p className="text-[10px] leading-relaxed mt-0.5" style={{ color: "var(--color-ink-muted)" }}>{sub}</p>
        </div>
      </div>
      {footer && (
        <p className="text-[9px] mt-2 pt-2 border-t" style={{ color: "var(--color-ink-faint)", borderColor: `color-mix(in srgb, ${color} 12%, var(--color-border))` }}>{footer}</p>
      )}
    </div>
  );
}

/** Estimate max roof watts by rig type */
function getMaxRoofWatts(rigType: string): number {
  switch (rigType) {
    case "van": return 600;
    case "rv": return 2000;
    case "caravan": return 1800;
    case "truck": return 800;
    case "camper_trailer": return 400;
    case "rooftop_tent": return 300;
    case "cabin": return 8000; // effectively unlimited
    case "marine": return 1000;
    case "skoolie": return 3000;
    default: return 600;
  }
}

function getRoofLabel(rigType: string): string {
  switch (rigType) {
    case "van": return "van roof";
    case "rv": return "motorhome roof";
    case "caravan": return "caravan roof";
    case "truck": return "ute tray/canopy";
    case "camper_trailer": return "trailer roof";
    case "rooftop_tent": return "vehicle roof";
    case "cabin": return "cabin roof";
    case "marine": return "deck/arch";
    case "skoolie": return "bus roof";
    default: return "roof";
  }
}

export default function ScratchBuildAdvisor({ system, locationProfile, dailyWh, sunHours, peakLoadW, dcWh, acWh, concurrentPeakW, acConcurrentPeakW, acUnscheduledPeakW, acCount }: Props) {
  const voltage = system.voltage ?? 12;
  const name = system.name ?? "your rig";
  const rigType = system.type ?? "van";

  // ── Max practical inverter size for this voltage (from inverter-sizer tool) ──
  const maxInverterWForVoltage = voltage === 12 ? 3000 : voltage === 24 ? 6000 : 10000;

  // ── Sizing inputs ──
  const effectiveDailyWh = dailyWh && dailyWh > 0 ? dailyWh : 0;
  const effectiveSunHours = sunHours && sunHours > 0 ? sunHours : 5;
  // Use ONLY concurrent peak — never fall back to sum of all loads
  const realPeakW = concurrentPeakW && concurrentPeakW > 0 ? concurrentPeakW : 0;
  const hasAnyData = effectiveDailyWh > 0;

  // ── Autonomy days: location profile seasonal settings → primaryUse → system.autonomyDays fallback ──
  const PRIMARY_USE_AUTONOMY: Record<string, number> = {
    weekend: 1,
    touring: 2,
    fulltime: 3,
    work: 2,
    emergency: 2,
  };
  // Maps string autonomy labels ("weekend", "week", "fulltime") to numeric days
  const AUTONOMY_STRING_MAP: Record<string, number> = {
    weekend: 1, week: 2, fulltime: 3, work: 2, emergency: 2,
  };
  const autonomyDays = useMemo(() => {
    // 1. Per-season autonomy from location profile wizard step 3 — may be strings or numbers
    const seasonalAut = locationProfile?.seasonalAutonomy;
    if (seasonalAut && typeof seasonalAut === "object") {
      const vals = Object.values(seasonalAut as Record<string, unknown>)
        .map((v) => {
          if (typeof v === "number" && v > 0) return v;
          if (typeof v === "string") return AUTONOMY_STRING_MAP[v.toLowerCase()] ?? null;
          return null;
        })
        .filter((v): v is number => v !== null && v > 0);
      if (vals.length > 0) return Math.max(1, Math.min(...vals));
    }
    // 2. Derive from primaryUse (weekend trips = 1 day, touring = 2, full-time = 3)
    if (system.primaryUse) return Math.max(1, PRIMARY_USE_AUTONOMY[system.primaryUse] ?? 2);
    // 3. system.autonomyDays only when explicitly overridden (ignore DB default of 2)
    if (system.autonomyDays && system.autonomyDays !== 2) return Math.max(1, system.autonomyDays);
    return 2;
  }, [locationProfile?.seasonalAutonomy, system.primaryUse, system.autonomyDays]);

  // ── Trip duration label from primaryUse ──
  const PRIMARY_USE_LABELS: Record<string, string> = {
    weekend: "Weekend trip",
    touring: "Week trip",
    fulltime: "Full-time",
    work: "Work trip",
    emergency: "Emergency",
  };
  const tripLabel = system.primaryUse ? (PRIMARY_USE_LABELS[system.primaryUse] ?? null) : null;

  // ── AC-only peak (for inverter sizing) + DC peak (for battery draw) ──
  const realAcPeakW = acConcurrentPeakW && acConcurrentPeakW > 0 ? acConcurrentPeakW : 0;
  const dcPeakW = Math.max(0, realPeakW - realAcPeakW); // approximate — peaks may not align in time, but safe overestimate
  const acUnscheduledPeak = acUnscheduledPeakW && acUnscheduledPeakW > 0 ? acUnscheduledPeakW : 0;

  // ── Season label for sizing context (worst-case from location profile) ──
  const sizingSeason = useMemo(() => {
    const seasons = locationProfile?.selectedSeasons;
    if (!seasons || seasons.length === 0) return null;
    if (seasons.includes("winter")) return "winter";
    if (seasons.includes("autumn")) return "autumn";
    return seasons[0];
  }, [locationProfile]);

  // ── Battery sizing: energy-based conceptual need ──
  const energyBasedAh = useMemo(() => {
    if (!hasAnyData || effectiveDailyWh <= 0) return null;
    const neededWh = effectiveDailyWh * autonomyDays;
    const neededAh = Math.ceil(neededWh / voltage / 0.9);
    return neededAh;
  }, [effectiveDailyWh, voltage, autonomyDays, hasAnyData]);

  // ── DB-driven battery: round up to real Ah options ──
  const [dbBatteries, setDbBatteries] = useState<DbBattery[]>([]);

  useEffect(() => {
    if (!hasAnyData) return;
    const load = async () => {
      const { data } = await supabase
        .from("products")
        .select("id, brand, model_name, capacity_ah, voltage_v, chemistry")
        .eq("status", "approved")
        .eq("category", "battery")
        .not("capacity_ah", "is", null)
        .gt("capacity_ah", 0)
        .order("capacity_ah", { ascending: true });
      if (data) setDbBatteries(data as unknown as DbBattery[]);
    };
    load();
  }, [hasAnyData]);

  // Round up raw Ah need to nearest real battery Ah option from DB
  const batteryRecommendation = useMemo(() => {
    if (!energyBasedAh) return null;
    const voltageMatched = dbBatteries.filter(
      (b) => !b.voltage_v || b.voltage_v === voltage || b.voltage_v === 0
    );
    const ahSizes = [...new Set(voltageMatched.map((b) => b.capacity_ah))].sort((a, b) => a - b);
    if (ahSizes.length === 0) {
      // Fallback: round up to nearest 50Ah
      const rounded = Math.ceil(energyBasedAh / 50) * 50;
      return { ah: rounded, config: `~${rounded}Ah LiFePO₄` };
    }
    // Try single battery first
    const single = ahSizes.find((a) => a >= energyBasedAh);
    if (single) {
      return { ah: single, config: `~${single}Ah LiFePO₄` };
    }
    // Multiple batteries: 2x largest available
    const largest = ahSizes[ahSizes.length - 1];
    const count = Math.ceil(energyBasedAh / largest);
    return { ah: largest * count, config: `~${largest * count}Ah LiFePO₄ (${count}× ${largest}Ah)` };
  }, [energyBasedAh, dbBatteries, voltage]);

  // ── Inverter discharge need from real peak (accounts for ~10% inverter loss on AC loads) ──
  const INV_EFF_FALLBACK = 0.9;
  const inverterDischargeNeedA = useMemo(() => {
    if (realPeakW <= 0) return null;
    const acAtBattery = realAcPeakW > 0 ? realAcPeakW / INV_EFF_FALLBACK : 0;
    const totalBatteryDrawW = dcPeakW + acAtBattery;
    if (totalBatteryDrawW <= 0) return null;
    return Math.ceil(totalBatteryDrawW / voltage);
  }, [realPeakW, realAcPeakW, dcPeakW, voltage]);

  // ── Inverter sizing — AC-only concurrent peak, round up to nearest 500W ──
  const recommendedInverterW = useMemo(() => {
    if (!hasAnyData || realAcPeakW <= 0) return null;
    const rounded = Math.ceil(realAcPeakW / 500) * 500;
    return rounded;
  }, [hasAnyData, realAcPeakW]);

  // ── Solar sizing — energy-based ──
  const energyBasedSolarW = useMemo(() => {
    if (!hasAnyData || effectiveDailyWh <= 0) return null;
    return Math.round(effectiveDailyWh / effectiveSunHours / 0.65);
  }, [hasAnyData, effectiveDailyWh, effectiveSunHours]);

  const maxRoofWatts = getMaxRoofWatts(rigType);
  const roofLabel = getRoofLabel(rigType);
  const solarExceedsRoof = energyBasedSolarW && energyBasedSolarW > maxRoofWatts;
  const solarNeedW = solarExceedsRoof ? maxRoofWatts : (energyBasedSolarW ?? null);
  const solarGapW = solarExceedsRoof ? (energyBasedSolarW ?? 0) - maxRoofWatts : 0;

  // ── DB-driven solar panel lookup ──
  const [dbPanels, setDbPanels] = useState<DbPanel[]>([]);

  useEffect(() => {
    if (!hasAnyData) return;
    const load = async () => {
      const { data } = await supabase
        .from("products")
        .select("id, brand, model_name, watt_peak_wp, voltage_v")
        .eq("status", "approved")
        .eq("category", "solar_panel")
        .not("watt_peak_wp", "is", null)
        .gt("watt_peak_wp", 0)
        .order("watt_peak_wp", { ascending: true });
      if (data) setDbPanels(data as unknown as DbPanel[]);
    };
    load();
  }, [hasAnyData]);

  // ── DB-driven solar recommendation: round up to real panel sizes, constrained by roof ──
  const solarRecommendation = useMemo(() => {
    if (!solarNeedW || solarNeedW <= 0 || dbPanels.length === 0) return null;
    const panelSizes = [...new Set(dbPanels.map((p) => p.watt_peak_wp))].sort((a, b) => a - b);
    if (panelSizes.length === 0) return null;
    // Single panel covers it all?
    const singleMatch = panelSizes.find((w) => w >= solarNeedW);
    if (singleMatch) {
      return { panelWatts: singleMatch, count: 1, totalW: singleMatch };
    }
    // Multiple panels — use the largest available that doesn't wildly exceed roof
    // prefer panels that allow ≤4 panels to keep it practical
    for (const panelW of [...panelSizes].reverse()) {
      const count = Math.ceil(solarNeedW / panelW);
      if (count <= 4 && panelW * count <= maxRoofWatts * 1.1) {
        return { panelWatts: panelW, count, totalW: panelW * count };
      }
    }
    // Fallback
    const largestW = panelSizes[panelSizes.length - 1];
    const count = Math.ceil(solarNeedW / largestW);
    return { panelWatts: largestW, count, totalW: largestW * count };
  }, [solarNeedW, dbPanels, maxRoofWatts]);

  return (
    <div className="flex flex-col gap-5">
      {/* ── Hero banner ── */}
      <div
        className="rounded-2xl p-6"
        style={{
          background: "linear-gradient(135deg, color-mix(in srgb, var(--color-build) 85%, #1a2a1a) 0%, color-mix(in srgb, var(--color-build) 55%, #2a3a2a) 100%)",
        }}
      >
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 flex items-center justify-center rounded-2xl flex-shrink-0" style={{ background: "rgba(255,255,255,0.12)" }}>
            <i className="ri-sparkling-2-line text-xl" style={{ color: "var(--color-warning)" }} />
          </div>
          <div className="flex-1">
            <h3 className="text-base font-black text-white">Nothing in {name} yet</h3>
            {hasAnyData ? (
              <p className="text-[11px] text-white/60 mt-1 leading-relaxed">
                Your rig has {Math.round(effectiveDailyWh)}Wh/day of loads configured — here&apos;s what you need to power them in the real world.
              </p>
            ) : (
              <p className="text-[11px] text-white/60 mt-1 leading-relaxed">
                Start by adding your daily appliances in the Loads tab, or let Watt build your complete system from scratch.
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-3 mt-5">
          {!hasAnyData && (
            <button
              onClick={() => { try { sessionStorage.setItem("active_tab", "loads"); } catch { /* ignore */ } window.dispatchEvent(new CustomEvent("navigate-to-loads")); }}
              className="flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-bold cursor-pointer whitespace-nowrap transition-all hover:opacity-80"
              style={{ background: "rgba(255,255,255,0.10)", color: "white", border: "1px solid rgba(255,255,255,0.15)" }}
            >
              <i className="ri-plug-line" />
              Add loads first
            </button>
          )}
          {hasAnyData && (
            <p className="text-white/60 text-xs">Click <strong className="text-white">+ Add Component</strong> above to start building — Watt will recommend sizes based on your loads.</p>
          )}
        </div>
      </div>

      {/* ── Sizing guidance cards ── */}
      {hasAnyData && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {/* Battery card — conceptual, rounded up to real DB sizes */}
          {batteryRecommendation && (
            <SizingCard
              icon="ri-battery-2-charge-line"
              label="Recommended Battery"
              value={batteryRecommendation.config}
              sub={`Based on a ${sizingSeason ? sizingSeason + " " : ""}${tripLabel?.toLowerCase() ?? "trip"} with ${autonomyDays} day${autonomyDays !== 1 ? "s" : ""} autonomy at ${voltage}V · ${Math.round(effectiveDailyWh)}Wh/day`}
              color="var(--color-success)"
              footer={inverterDischargeNeedA && inverterDischargeNeedA > 0 && realAcPeakW > 0
                ? `Battery must supply ${inverterDischargeNeedA}A concurrent (${dcPeakW}W DC + ${Math.round(realAcPeakW / INV_EFF_FALLBACK)}W from inverter at ~10% loss) — ensure BMS can handle this`
                : `Pick a LiFePO₄ ≥${batteryRecommendation.ah}Ah with BMS rated for your peak draw`}
            />
          )}

          {/* Solar card — DB-driven, rounded up to real panel sizes */}
          {solarNeedW && (
            <SizingCard
              icon="ri-sun-line"
              label="Recommended Solar"
              value={`~${solarNeedW}W solar`}
              sub={`Based on ~${effectiveSunHours}h PSH · ${roofLabel} capacity: est. ${maxRoofWatts}W${solarExceedsRoof ? ` · need ${energyBasedSolarW}W total` : ""}`}
              color="var(--color-warning)"
              footer={solarExceedsRoof
                ? `Roof can only fit ~${maxRoofWatts}W — ${solarGapW}W shortfall: supplement with portable panels, DC-DC charging while driving, or AC shore power`
                : `Covers ~65% of rated after flat-roof derating · note: roof capacity is an estimate`}
            />
          )}

          {/* Inverter card — sized from AC-only concurrent peak; greyed out if no AC loads */}
          {(() => {
            const hasAcLoads = (acWh ?? 0) > 0 || (acConcurrentPeakW ?? 0) > 0 || (acCount ?? 0) > 0;
            if (!hasAnyData) return null;

            // Build footer: always show unscheduled peak + warning when needed
            const inverterFooter = (() => {
              if (!hasAcLoads) return "Only needed if you have AC loads — DC-only systems don't need an inverter";
              // Determine warning states
              const showOverlapWarning = acUnscheduledPeak === realAcPeakW && (acCount ?? 0) >= 2;
              const showOverLimitWarning = acUnscheduledPeak > maxInverterWForVoltage;
              const schedulingSaves = acUnscheduledPeak > realAcPeakW ? acUnscheduledPeak - realAcPeakW : 0;
              // Build the footer
              const parts: string[] = [];
              if (acUnscheduledPeak > 0 && acUnscheduledPeak !== recommendedInverterW) {
                parts.push(`Potential max if all AC loads run together: ${acUnscheduledPeak.toLocaleString()}W`);
              }
              if (showOverLimitWarning) {
                parts.push(`Exceeds ${voltage}V practical max (~${maxInverterWForVoltage.toLocaleString()}W) — schedule loads in Power Planner to avoid overlap`);
              } else if (showOverlapWarning) {
                parts.push(`${acCount} AC loads would overlap at that peak — use Power Planner in Loads to stagger them`);
              } else if (schedulingSaves > 0) {
                parts.push(`Scheduling saves ${schedulingSaves.toLocaleString()}W`);
              }
              return parts.join(" · ") || `Based on scheduled AC loads only — unscheduled peak would be ${acUnscheduledPeak.toLocaleString()}W`;
            })();

            return (
              <div className={hasAcLoads && recommendedInverterW ? "" : "opacity-40 pointer-events-none select-none"}>
                <SizingCard
                  icon="ri-flashlight-line"
                  label="Recommended Inverter"
                  value={recommendedInverterW ? `~${recommendedInverterW}W concurrent` : "—"}
                  sub={hasAcLoads && realAcPeakW > 0
                    ? `Based on Power Planner in Loads · ${realAcPeakW.toLocaleString()}W AC peak concurrent · sized to nearest 500W above`
                    : hasAcLoads
                      ? "AC loads enabled but no concurrent peak computed"
                      : "No AC loads configured"}
                  color={hasAcLoads ? "var(--color-learn)" : "var(--color-ink-faint)"}
                  footer={inverterFooter}
                />
              </div>
            );
          })()}
        </div>
      )}

      {/* ── How it works ── */}
      <div
        className="rounded-2xl border p-5"
        style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
      >
        <div className="flex items-center gap-2 mb-3">
          <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-learn) 10%, transparent)" }}>
            <i className="ri-information-line text-xs" style={{ color: "var(--color-learn)" }} />
          </div>
          <p className="text-xs font-extrabold" style={{ color: "var(--color-ink)" }}>How this works</p>
        </div>
        <div className="flex flex-col gap-2.5">
          {[
            { step: "1", icon: "ri-plug-2-line", text: "Add your daily appliances in the Loads tab — fridge, lights, chargers, everything" },
            { step: "2", icon: "ri-cpu-line", text: "Click \"+ Add Component\" above, then pick \"Size & recommend for me\" — Watt shows exactly what you need based on your loads" },
            { step: "3", icon: "ri-shopping-cart-line", text: "Click any sizing card to browse matching products, or choose \"Let Watt build your entire system\" for a fully guided setup" },
          ].map((item) => (
            <div key={item.step} className="flex items-center gap-3">
              <div className="w-6 h-6 flex items-center justify-center rounded-full flex-shrink-0 text-[10px] font-black text-white" style={{ background: "var(--color-learn)" }}>
                {item.step}
              </div>
              <div className="flex items-center gap-2">
                <i className={`${item.icon} text-[10px]`} style={{ color: "var(--color-ink-faint)" }} />
                <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{item.text}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}