/**
 * WhatIfPanel — One-toggle instant recalc on results
 * "What if I add a microwave?" → instant recalc, new numbers slide in.
 * 
 * v2: Rig-type-aware scenarios with realistic numbers and edge case warnings.
 * Each scenario explains WHY the number matters and links to the right tool.
 */

import { useState, useMemo, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { computeBatteryAh, computeSolarInstallW } from "@/lib/solarCapacity";

interface WhatIfLoad {
  id: string;
  label: string;
  icon: string;
  watts: number;
  hours: number;
  isAc: boolean;
  tag?: string;
  dutyCycle?: number;
  realityNote: string;
  whyItMatters: string;
}

// ── Scenario library by rig type ───────────────────────────────────────
// Each rig type gets relevant "what if" scenarios. No induction for RTT. No welder for van.

const SCENARIOS_BY_RIG: Record<string, WhatIfLoad[]> = {
  van: [
    { id: "whatif-induction", label: "Induction Cooktop", icon: "ri-fire-line", watts: 1800, hours: 0.3, isAc: true, tag: "Big draw", realityNote: "1800W single hob. 18 mins per meal. Needs 2000W+ inverter.", whyItMatters: "Induction replaces gas but needs a huge inverter upgrade. Your battery must handle 1800W sustained." },
    { id: "whatif-starlink", label: "Starlink Internet", icon: "ri-wifi-line", watts: 65, hours: 12, isAc: false, tag: "Remote work", realityNote: "Dishy draws 50-100W continuously. 12h = half day remote work.", whyItMatters: "Starlink is always-on power. 65W × 24h = 1.5kWh/day — bigger than your fridge." },
    { id: "whatif-projector", label: "Projector", icon: "ri-projector-line", watts: 150, hours: 3, isAc: true, tag: "Comfort", realityNote: "Mini projector: 100-200W. 3h = movie night.", whyItMatters: "Projector is lower wattage than a TV but needs a dark space and inverter overhead." },
    { id: "whatif-hairdryer", label: "Hair Dryer", icon: "ri-windy-line", watts: 1200, hours: 0.15, isAc: true, tag: "Luxury", realityNote: "Travel hair dryer: 800-1500W. 0.15h = 9 mins. Once every few days.", whyItMatters: "Hair dryer is the #1 reason small inverters trip. 1200W for 9 mins = 180Wh." },
    { id: "whatif-gaming", label: "Gaming Setup", icon: "ri-computer-line", watts: 400, hours: 3, isAc: true, tag: "Comfort", realityNote: "Gaming laptop + monitor: 300-500W. 3h session.", whyItMatters: "Gaming is continuous high draw. 400W × 3h = 1.2kWh — as much as your entire base system." },
    { id: "whatif-blender", label: "Blender", icon: "ri-blender-line", watts: 600, hours: 0.1, isAc: true, tag: "Comfort", realityNote: "NutriBullet style: 600W. 0.1h = 6 mins smoothie.", whyItMatters: "Short but sharp. 600W needs a decent inverter. Most blenders trip 1000W inverters on startup." },
    { id: "whatif-heater", label: "Extra Heater", icon: "ri-fire-line", watts: 30, hours: 10, isAc: false, tag: "Winter", realityNote: "Second diesel heater zone or 12V blanket. 10h = all night.", whyItMatters: "Winter heating doubles your overnight drain. If solar is weak, you need DCDC or shore power." },
    { id: "whatif-fridge-upgrade", label: "Bigger Fridge", icon: "ri-fridge-line", watts: 80, hours: 24, isAc: false, dutyCycle: 0.45, tag: "Upgrade", realityNote: "60L → 90L fridge. 80W × 24h × 45% = 864Wh. 40% more than a 40L unit.", whyItMatters: "Bigger fridge = bigger battery. Every 20L adds ~200Wh/day." },
  ],
  ute: [
    { id: "whatif-winch", label: "Winch Session", icon: "ri-anchor-line", watts: 5000, hours: 0.1, isAc: true, tag: "4WD", realityNote: "5000W peak for 6 mins recovery. Needs big battery + inverter.", whyItMatters: "Winch is the highest single load in any 4WD. 5000W × 0.1h = 500Wh. Your battery must not sag under this." },
    { id: "whatif-fridge", label: "Canopy Fridge", icon: "ri-fridge-line", watts: 50, hours: 24, isAc: false, dutyCycle: 0.38, tag: "Essential", realityNote: "40L Engel-style: 50W × 24h × 38% = 456Wh/day. Non-negotiable for remote touring.", whyItMatters: "Fridge is your biggest daily load in a ute. Hot canopy = higher duty cycle." },
    { id: "whatif-aircompressor", label: "Air Compressor", icon: "ri-windy-line", watts: 800, hours: 0.2, isAc: false, tag: "4WD", realityNote: "12V compressor: 800W for 12 mins (4 tyres). Most 4WD compressors are DC — no inverter needed.", whyItMatters: "Post-beach tyre inflation. Short but high draw. Direct DC means no inverter overhead." },
    { id: "whatif-lights", label: "Light Bar", icon: "ri-lightbulb-line", watts: 120, hours: 3, isAc: false, tag: "4WD", realityNote: "LED light bar: 100-200W. 3h night driving or camp setup.", whyItMatters: "Light bar is a big DC draw. 120W × 3h = 360Wh. Add to your base before sizing." },
    { id: "whatif-welder", label: "Field Welder", icon: "ri-flashlight-line", watts: 3500, hours: 0.2, isAc: true, tag: "Work", realityNote: "Stick welder: 3000-5000W. 0.2h = 12 mins. Needs 5000W+ inverter.", whyItMatters: "Welding in the bush needs serious power. 3500W × 0.2h = 700Wh. Most ute systems can't do this without generator." },
  ],
  rv: [
    { id: "whatif-ac", label: "Air Conditioning", icon: "ri-temp-cold-line", watts: 1500, hours: 3, isAc: true, tag: "Big draw", realityNote: "Rooftop RV AC: ~1500W is a common nameplate rating. 3h = afternoon cooling. Needs large battery + solar.", whyItMatters: "AC is the make-or-break load for RVs. 1500W × 3h = 4.5kWh — it can significantly increase your system size." },
    { id: "whatif-washing", label: "Washing Machine", icon: "ri-t-shirt-line", watts: 500, hours: 1, isAc: true, tag: "Comfort", realityNote: "Small RV washer: 500W avg, 1h cycle. Cold wash. Hot wash doubles it.", whyItMatters: "Washing machine is intermittent but power-hungry. 500Wh/cycle. Once every 2-3 days." },
    { id: "whatif-induction", label: "Induction Cooktop", icon: "ri-fire-line", watts: 1800, hours: 0.3, isAc: true, tag: "Big draw", realityNote: "1800W single hob. Needs 2000W+ inverter. Most RV inverters handle this.", whyItMatters: "Induction in an RV is realistic if you already have 2000W+ inverter. Just add the Wh." },
    { id: "whatif-hairdryer", label: "Hair Dryer", icon: "ri-windy-line", watts: 1200, hours: 0.15, isAc: true, tag: "Luxury", realityNote: "1200W travel dryer. 0.15h = 9 mins. Most RV inverters handle this fine.", whyItMatters: "Hair dryer is short duration. 180Wh. Not a system-breaker in an RV." },
    { id: "whatif-starlink", label: "Starlink", icon: "ri-wifi-line", watts: 65, hours: 12, isAc: false, tag: "Remote work", realityNote: "65W continuous. 12h = 780Wh. Full-time = 1.56kWh/day.", whyItMatters: "Starlink is a significant always-on load. If you work remote, factor 24h operation." },
  ],
  cabin: [
    { id: "whatif-washing", label: "Washing Machine", icon: "ri-t-shirt-line", watts: 500, hours: 1, isAc: true, tag: "Essential", realityNote: "500W avg, 1h cold cycle. 2-3 loads/week.", whyItMatters: "Cabin life needs laundry. 500Wh/load × 3/week = 1.5kWh/week. Small in the big picture." },
    { id: "whatif-hotwater", label: "Electric Hot Water", icon: "ri-drop-line", watts: 1200, hours: 2, isAc: true, tag: "Big draw", realityNote: "1200W element. 2h = one tank heat. Daily in winter.", whyItMatters: "Electric hot water is the #1 load in a cabin. Consider gas or solar thermal. 2.4kWh/day is huge." },
    { id: "whatif-tools", label: "Workshop Tools", icon: "ri-tools-line", watts: 1500, hours: 1, isAc: true, tag: "Work", realityNote: "Mixed tool use: grinder, drill, saw. 1h = busy workshop session.", whyItMatters: "Tools are intermittent but high-peak. Size inverter for the biggest tool, battery for total Wh." },
    { id: "whatif-welder", label: "Welder", icon: "ri-flashlight-line", watts: 3500, hours: 0.25, isAc: true, tag: "Work", realityNote: "Stick welder: 3500W. 0.25h = 15 mins. Needs 5000W+ inverter for surge.", whyItMatters: "Welding needs the biggest inverter of any cabin load. 3500W sustained, 5000W+ surge." },
    { id: "whatif-ac", label: "Air Con", icon: "ri-temp-cold-line", watts: 1500, hours: 4, isAc: true, tag: "Big draw", realityNote: "Mini-split or window unit. 1500W × 4h = 6kWh. Summer afternoons.", whyItMatters: "Cabin AC is a massive load. Consider passive cooling, shading, and cross-ventilation first." },
    { id: "whatif-pump", label: "Irrigation Pump", icon: "ri-drop-line", watts: 800, hours: 2, isAc: true, tag: "Cabin", realityNote: "Small irrigation pump: 800W. 2h = watering garden.", whyItMatters: "Garden irrigation in summer can add 1.6kWh/day. Size for seasonal peaks." },
  ],
  shed: [
    { id: "whatif-welder", label: "Welder", icon: "ri-flashlight-line", watts: 3500, hours: 0.25, isAc: true, tag: "Work", realityNote: "Stick welder: 3500W sustained. Needs 5000W+ inverter. 0.25h = 15 mins.", whyItMatters: "Welding is the defining load for a workshop. Everything else sizes around this." },
    { id: "whatif-compressor", label: "Air Compressor", icon: "ri-windy-line", watts: 1500, hours: 0.5, isAc: true, tag: "Work", realityNote: "2HP compressor: 1500W running. Cycles on/off. 0.5h actual runtime.", whyItMatters: "Compressor has high startup surge (3-5× running). Needs inverter with surge capacity." },
    { id: "whatif-grinder", label: "Angle Grinder", icon: "ri-hammer-line", watts: 800, hours: 0.25, isAc: true, tag: "Work", realityNote: "800W running. 3-5× surge on startup. 0.25h = 15 mins.", whyItMatters: "Angle grinder is short duration but brutal startup. Make sure your inverter handles 3000W+ surge." },
    { id: "whatif-charger", label: "EV/Tool Charger", icon: "ri-battery-charge-line", watts: 1500, hours: 3, isAc: true, tag: "Work", realityNote: "EV trickle charger or multiple tool battery chargers. 1500W × 3h = 4.5kWh.", whyItMatters: "EV charging from a shed is possible but serious. Even 1.4kW trickle charge needs a big system." },
    { id: "whatif-drill", label: "Drill Press / Table Saw", icon: "ri-hammer-line", watts: 1500, hours: 0.5, isAc: true, tag: "Work", realityNote: "Table saw or drill press: 1500W. 0.5h = 30 mins project time.", whyItMatters: "Stationary tools draw continuously while cutting. Size battery for the session, inverter for the tool." },
  ],
  marine: [
    { id: "whatif-watermaker", label: "Watermaker", icon: "ri-drop-line", watts: 400, hours: 3, isAc: true, tag: "Essential", realityNote: "12V watermaker: 400W. 3h = daily water production for 2 people.", whyItMatters: "Watermaker is life-critical offshore. 1.2kWh/day. Must be factored into every passage plan." },
    { id: "whatif-windlass", label: "Anchor Windlass", icon: "ri-anchor-line", watts: 1500, hours: 0.05, isAc: true, tag: "Safety", realityNote: "1500W for 3 mins. Short but high-draw. Battery must not sag.", whyItMatters: "Windlass is safety-critical. A sagging battery means you can't raise anchor." },
    { id: "whatif-icemaker", label: "Ice Maker", icon: "ri-fridge-line", watts: 100, hours: 4, isAc: true, tag: "Comfort", realityNote: "Small marine ice maker: 80-120W. 4h = party ice.", whyItMatters: "Ice maker is a luxury but 400Wh is meaningful on a boat. Consider if you really need it." },
    { id: "whatif-diving", label: "Dive Compressor", icon: "ri-windy-line", watts: 2000, hours: 1, isAc: true, tag: "Diving", realityNote: "Bauer-style dive compressor: 2-3kW. 1h fills 2 tanks.", whyItMatters: "Dive compressor is a massive single load. Most sailboats need generator for this." },
  ],
  // Fallback for unlisted rig types
  default: [
    { id: "whatif-microwave", label: "Microwave", icon: "ri-restaurant-line", watts: 1300, hours: 0.15, isAc: true, tag: "Popular", realityNote: "1300W input (not 900W output). 0.15h = 9 mins. Most common first AC load.", whyItMatters: "Microwave is the gateway AC appliance. Most people add it first. 195Wh is small but needs inverter headroom." },
    { id: "whatif-aircon", label: "Air Con", icon: "ri-temp-cold-line", watts: 1500, hours: 2, isAc: true, tag: "Big draw", realityNote: "1200-1800W realistic for small AC. 2h = afternoon cooling.", whyItMatters: "AC is the biggest load most people consider. 3kWh can double your system size. Think carefully." },
    { id: "whatif-induction", label: "Induction", icon: "ri-fire-line", watts: 1800, hours: 0.3, isAc: true, tag: "Big draw", realityNote: "1800W single hob. 0.3h = 18 mins. Needs 2000W+ inverter.", whyItMatters: "Induction replaces gas but needs a big inverter and battery. Popular but not trivial." },
    { id: "whatif-washing", label: "Washing", icon: "ri-t-shirt-line", watts: 500, hours: 1, isAc: true, tag: "Cabin", realityNote: "Small washer: 500W, 1h cold cycle.", whyItMatters: "Washing machine is intermittent but power-hungry. Great for cabins, overkill for vans." },
    { id: "whatif-projector", label: "Projector", icon: "ri-projector-line", watts: 150, hours: 3, isAc: true, tag: "Comfort", realityNote: "Mini projector: 150W. 3h movie night.", whyItMatters: "Projector is a fun comfort upgrade. Low wattage but needs inverter + dark space." },
    { id: "whatif-hairdryer", label: "Hair Dryer", icon: "ri-windy-line", watts: 1200, hours: 0.15, isAc: true, tag: "Luxury", realityNote: "1200W travel dryer. 0.15h = 9 mins.", whyItMatters: "Hair dryer is the #1 inverter-tripper. Short duration but brutal peak." },
    { id: "whatif-blender", label: "Blender", icon: "ri-blender-line", watts: 600, hours: 0.1, isAc: true, tag: "Comfort", realityNote: "600W. 0.1h = 6 mins smoothie.", whyItMatters: "Blender is short but sharp. Needs 1000W+ inverter for startup surge." },
  ],
};

// Map rig types to scenario keys
function getScenariosForRig(systemType: string): WhatIfLoad[] {
  if (SCENARIOS_BY_RIG[systemType]) return SCENARIOS_BY_RIG[systemType];
  // Map similar types
  const mapping: Record<string, string> = {
    camper_trailer: "van",
    caravan: "rv",
    motorhome: "rv",
    slide_on: "ute",
    truck_camper: "van",
    rooftop_tent: "ute",
    skoolie: "cabin",
    tiny_home: "cabin",
    houseboat: "marine",
    narrowboat: "marine",
  };
  return SCENARIOS_BY_RIG[mapping[systemType]] ?? SCENARIOS_BY_RIG.default;
}

interface WhatIfPanelProps {
  baseDailyWh: number;
  baseBatteryAh: number;
  baseSolarW: number;
  sunHours: number;
  voltage: number;
  systemType: string;
}

export default function WhatIfPanel({
  baseDailyWh,
  baseBatteryAh,
  baseSolarW,
  sunHours,
  voltage,
  systemType,
}: WhatIfPanelProps) {
  const [active, setActive] = useState<Set<string>>(new Set());
  const [showPanel, setShowPanel] = useState(true);
  const [showWhy, setShowWhy] = useState<string | null>(null);
  const navigate = useNavigate();

  const scenarios = useMemo(() => getScenariosForRig(systemType), [systemType]);

  const handleToggle = useCallback((id: string) => {
    setActive((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const recalc = useMemo(() => {
    const added = scenarios.filter((l) => active.has(l.id));
    const addedWh = added.reduce((sum, l) => sum + l.watts * l.hours * (l.dutyCycle ?? 1), 0);
    const newDailyWh = baseDailyWh + addedWh;
    // Use the same computeBatteryAh formula as the wizard (LiFePO4 95% DoD, 2-day autonomy, no cold factor)
    const newBatteryAh = computeBatteryAh(newDailyWh, 2, voltage, 0.95, 1.0);
    const newSolarW = computeSolarInstallW(newDailyWh, sunHours, 0.80);
    const addedCount = added.length;
    return { newDailyWh, newBatteryAh, newSolarW, addedCount, added };
  }, [active, baseDailyWh, sunHours, voltage, scenarios]);

  const diffBattery = recalc.newBatteryAh - baseBatteryAh;
  const diffSolar = recalc.newSolarW - baseSolarW;
  const diffDaily = recalc.newDailyWh - baseDailyWh;

  const hasChanges = recalc.addedCount > 0;

  // ── Surge warning calculation ────────────────────────────────────────────
  // Warn when added inductive loads exceed the implied inverter surge capacity
  const maxSurgeWatts = baseSolarW * 2; // rough proxy for inverter sizing
  const surgeWarnings = recalc.added.filter((l) => {
    if (l.watts <= 500) return false; // small loads don't need surge
    const surgeMult = l.watts > 2000 ? 3.0 : l.watts > 1000 ? 2.5 : 1.5;
    return l.watts * surgeMult > maxSurgeWatts;
  });
  const hasSurgeWarning = surgeWarnings.length > 0;

  return (
    <div
      className="rounded-2xl p-4 md:p-5 mb-5"
      style={{
        background: "var(--color-card)",
        border: "1px solid var(--color-border)",
        boxShadow: "var(--shadow-sm)",
      }}
    >
      {/* Header */}
      <button
        onClick={() => setShowPanel((s) => !s)}
        className="w-full flex items-center justify-between cursor-pointer"
      >
        <div className="flex items-center gap-2">
          <div
            className="w-8 h-8 flex items-center justify-center rounded-lg"
            style={{ background: "color-mix(in srgb, var(--color-build) 8%, var(--color-surface))" }}
          >
            <i className="ri-magic-line text-sm" style={{ color: "var(--color-build)" }} />
          </div>
          <div className="text-left">
            <span className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>
              What if I add...?
            </span>
            <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
              Toggle loads to see instant sizing changes
            </p>
          </div>
        </div>
        {showPanel ? (
          <i className="ri-arrow-up-s-line text-sm transition-transform duration-300" style={{ color: "var(--color-ink-faint)" }} />
        ) : (
          <i className="ri-arrow-down-s-line text-sm transition-transform duration-300" style={{ color: "var(--color-ink-faint)" }} />
        )}
      </button>

      {showPanel && (
        <div className="mt-4">
          {/* Quick load toggles */}
          <div className="flex flex-wrap gap-2 mb-4">
            {scenarios.map((load) => {
              const isOn = active.has(load.id);
              return (
                <button
                  key={load.id}
                  onClick={() => handleToggle(load.id)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] font-bold cursor-pointer whitespace-nowrap transition-all"
                  style={{
                    background: isOn
                      ? "color-mix(in srgb, var(--color-build) 10%, var(--color-surface))"
                      : "var(--color-surface-muted)",
                    color: isOn ? "var(--color-build)" : "var(--color-ink-muted)",
                    border: isOn ? "1px solid var(--color-build)" : "1px solid var(--color-surface-border)",
                    transform: isOn ? "translateY(-1px)" : "translateY(0)",
                  }}
                >
                  <i className={`${load.icon} text-[10px]`} />
                  {load.label}
                  {load.tag && (
                    <span
                      className="text-[8px] font-bold px-1 py-0.5 rounded"
                      style={{
                        background: isOn ? "var(--color-build)" : "var(--color-surface-border)",
                        color: isOn ? "#fff" : "var(--color-ink-faint)",
                      }}
                    >
                      {load.tag}
                    </span>
                  )}
                  {isOn && <i className="ri-check-line text-[10px] ml-0.5" />}
                </button>
              );
            })}
          </div>

          {/* Why it matters expandable */}
          {hasChanges && recalc.added.map((load) => (
            <div key={load.id} className="mb-2">
              <button
                onClick={() => setShowWhy(showWhy === load.id ? null : load.id)}
                className="w-full text-left flex items-center gap-2 text-[11px] cursor-pointer"
                style={{ color: "var(--color-ink-muted)" }}
              >
                <i className={`${showWhy === load.id ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} text-[10px]`} />
                <span>Why <strong style={{ color: "var(--color-build)" }}>{load.label}</strong> matters for your {systemType}</span>
              </button>
              {showWhy === load.id && (
                <div className="mt-1.5 p-2.5 rounded-lg text-[11px] leading-relaxed" style={{ background: "var(--color-surface-alt)", border: "1px solid var(--color-surface-border)" }}>
                  <p style={{ color: "var(--color-ink-muted)" }}>{load.whyItMatters}</p>
                  <p className="mt-1 text-[10px] italic" style={{ color: "var(--color-ink-faint)" }}>{load.realityNote}</p>
                </div>
              )}
            </div>
          ))}

          {/* Comparison table */}
          {hasChanges && (
            <div
              className="rounded-xl overflow-hidden mt-3"
              style={{ border: "1px solid var(--color-border)", background: "var(--color-surface-alt)" }}
            >
              <div className="grid grid-cols-3 gap-0">
                <div className="p-3 text-center" style={{ borderBottom: "1px solid var(--color-border)", borderRight: "1px solid var(--color-border)" }}>
                  <span className="text-[9px] font-bold uppercase tracking-wider block mb-1" style={{ color: "var(--color-ink-faint)" }}>
                    Daily Energy
                  </span>
                  <span className="text-sm font-black" style={{ color: "var(--color-ink)" }}>
                    {recalc.newDailyWh >= 1000 ? `${(recalc.newDailyWh / 1000).toFixed(1)}kWh` : `${Math.round(recalc.newDailyWh)}Wh`}
                  </span>
                  {diffDaily > 0 && (
                    <span className="text-[9px] font-bold block mt-0.5" style={{ color: "var(--color-warning)" }}>
                      +{diffDaily >= 1000 ? `${(diffDaily / 1000).toFixed(1)}kWh` : `${Math.round(diffDaily)}Wh`}
                    </span>
                  )}
                </div>
                <div className="p-3 text-center" style={{ borderBottom: "1px solid var(--color-border)", borderRight: "1px solid var(--color-border)" }}>
                  <span className="text-[9px] font-bold uppercase tracking-wider block mb-1" style={{ color: "var(--color-ink-faint)" }}>
                    Battery
                  </span>
                  <span className="text-sm font-black" style={{ color: "var(--color-ink)" }}>
                    {recalc.newBatteryAh}Ah
                  </span>
                  {diffBattery > 0 && (
                    <span className="text-[9px] font-bold block mt-0.5" style={{ color: "var(--color-warning)" }}>
                      +{diffBattery}Ah
                    </span>
                  )}
                </div>
                <div className="p-3 text-center" style={{ borderBottom: "1px solid var(--color-border)" }}>
                  <span className="text-[9px] font-bold uppercase tracking-wider block mb-1" style={{ color: "var(--color-ink-faint)" }}>
                    Solar
                  </span>
                  <span className="text-sm font-black" style={{ color: "var(--color-ink)" }}>
                    {recalc.newSolarW}W
                  </span>
                  {diffSolar > 0 && (
                    <span className="text-[9px] font-bold block mt-0.5" style={{ color: "var(--color-warning)" }}>
                      +{diffSolar}W
                    </span>
                  )}
                </div>
              </div>
              <div className="p-3">
                <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                  Adding {recalc.addedCount} load{recalc.addedCount !== 1 ? "s" : ""} bumps your system to{" "}
                  <strong style={{ color: "var(--color-build)" }}>
                    {recalc.newBatteryAh}Ah · {recalc.newSolarW}W
                  </strong>
                  . That&apos;s a{" "}
                  <strong>{Math.round((recalc.newDailyWh / Math.max(baseDailyWh, 1) - 1) * 100)}%</strong>{" "}
                  increase in daily energy.
                </p>
                {/* CTA to relevant tools */}
                <div className="flex items-center gap-2 mt-2 flex-wrap">
                  {recalc.added.some((l) => l.isAc) && (
                    <button
                      onClick={() => navigate("/inverter-sizer")}
                      className="text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                      style={{ color: "var(--color-learn)" }}
                    >
                      <i className="ri-external-link-line" /> Size inverter for AC loads
                    </button>
                  )}
                  {recalc.added.some((l) => l.watts > 2000) && (
                    <button
                      onClick={() => navigate("/installation")}
                      className="text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                      style={{ color: "var(--color-learn)" }}
                    >
                      <i className="ri-external-link-line" /> Check cables for high loads
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Surge warnings */}
          {hasSurgeWarning && (
            <div
              className="rounded-xl p-3 mb-3"
              style={{
                background: "color-mix(in srgb, var(--color-warning) 6%, var(--color-surface))",
                border: "1px solid color-mix(in srgb, var(--color-warning) 20%, var(--color-surface))",
              }}
            >
              <div className="flex items-start gap-2.5">
                <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5" style={{ background: "var(--color-warning-10)" }}>
                  <i className="ri-flashlight-line text-sm" style={{ color: "var(--color-warning)" }} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[11px] font-bold mb-1" style={{ color: "var(--color-warning)" }}>
                    Inverter surge warning
                  </p>
                  {surgeWarnings.map((load) => (
                    <p key={load.id} className="text-[10px] leading-relaxed mb-1" style={{ color: "var(--color-ink-muted)" }}>
                      <strong style={{ color: "var(--color-ink)" }}>{load.label}</strong> needs {Math.round(load.watts * (load.watts > 2000 ? 3 : load.watts > 1000 ? 2.5 : 1.5))}W surge capacity. Your current inverter likely can't handle the startup spike. Consider a bigger inverter or run this load directly from DC/generator.
                    </p>
                  ))}
                </div>
              </div>
            </div>
          )}

          {!hasChanges && (
            <p className="text-[11px] text-center py-3" style={{ color: "var(--color-ink-faint)" }}>
              Toggle any load above to see how it changes your sizing — and why it matters for your {systemType}
            </p>
          )}
        </div>
      )}
    </div>
  );
}