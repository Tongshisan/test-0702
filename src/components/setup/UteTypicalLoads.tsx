import { useState } from "react";

interface LoadEntry {
  icon: string;
  label: string;
  watts: string;
  type: "dc" | "ac";
  category: string;
  notes?: string;
}

const UTE_LOADS: LoadEntry[] = [
  // DC — Refrigeration
  { icon: "ri-temp-cold-line", label: "Dual Zone Fridge/Freezer (75L)", watts: "65W avg · 24h · ~38% duty", type: "dc", category: "Refrigeration", notes: "ARB, Engel, Dometic. The #1 ute load — size your battery around this first." },
  // DC — Lighting
  { icon: "ri-flashlight-line", label: "LED Work Light Bar", watts: "60W · 2h/day", type: "dc", category: "Lighting", notes: "Roof-mounted or rear-facing. Camp setup and work site use." },
  { icon: "ri-lightbulb-flash-line", label: "Canopy Interior LED", watts: "8W · 2h/day", type: "dc", category: "Lighting", notes: "Strip or dome light inside tray canopy." },
  { icon: "ri-flashlight-line", label: "Driving Spotlights (LED)", watts: "80W · 1h/day", type: "dc", category: "Lighting", notes: "Aux driving lights. Wired to aux battery to protect starter." },
  // DC — Electronics & Comms
  { icon: "ri-radio-line", label: "UHF CB Radio", watts: "10W TX · 3W RX · 6h/day", type: "dc", category: "Comms", notes: "80-channel UHF. Essential for convoy and remote comms." },
  { icon: "ri-map-pin-line", label: "GPS / Navigation Unit", watts: "10W · 8h/day", type: "dc", category: "Comms", notes: "Hema, Garmin or similar. Runs continuously while driving." },
  { icon: "ri-signal-tower-line", label: "Satellite Communicator", watts: "5W · 24h", type: "dc", category: "Comms", notes: "SPOT, Garmin inReach. Very low standby draw." },
  { icon: "ri-signal-tower-line", label: "4G/5G Mobile Router", watts: "15W · 16h/day", type: "dc", category: "Comms", notes: "Camp WiFi hotspot. Runs most of the day." },
  { icon: "ri-camera-line", label: "Dash Cam (4K front + rear)", watts: "8W · 10h/day", type: "dc", category: "Comms", notes: "Dual recording. Higher draw than basic units." },
  { icon: "ri-battery-2-charge-line", label: "Battery Monitor / Display", watts: "2W · 24h", type: "dc", category: "Comms", notes: "Victron BMV, Redarc. Negligible but always on." },
  { icon: "ri-smartphone-line", label: "USB Device Charging ×2", watts: "20W · 3h/day", type: "dc", category: "Comms", notes: "Phones, headlamps, handhelds." },
  // DC — Tools & Recovery
  { icon: "ri-hammer-line", label: "12V Air Compressor (tyre inflation)", watts: "180W · 15min/day", type: "dc", category: "Recovery", notes: "ARB, TJM. Tyre inflation/deflation on tracks. ~60% duty cycle." },
  { icon: "ri-tools-line", label: "Electric Winch", watts: "2000W peak · 3min use", type: "dc", category: "Recovery", notes: "Very high peak current. Size fuse and cable for peak, not average." },
  { icon: "ri-water-flash-line", label: "12V Water Transfer Pump", watts: "60W · 15min/day", type: "dc", category: "Recovery", notes: "Filling camp shower or transferring between tanks." },
  { icon: "ri-water-flash-line", label: "12V Camp Shower Pump", watts: "40W · 15min/day", type: "dc", category: "Recovery", notes: "Portable shower pump. Runs on demand only." },
  { icon: "ri-battery-charge-line", label: "12V Tool Battery Charger ×2", watts: "60W · 2h/day", type: "dc", category: "Recovery", notes: "Charging 18V/20V tool batteries from aux battery." },
  // DC — Comfort
  { icon: "ri-temp-hot-line", label: "Diesel Heater (fan only)", watts: "10W · 8h/day", type: "dc", category: "Comfort", notes: "Webasto, Espar, Autoterm. Glow plug startup ~80W for 30s." },
  { icon: "ri-temp-hot-line", label: "Rooftop Tent Fan / Vent", watts: "15W · 6h/day", type: "dc", category: "Comfort", notes: "Small 12V fan in RTT. Runs overnight for airflow." },
  { icon: "ri-temp-hot-line", label: "12V Electric Blanket", watts: "60W · 4h/day", type: "dc", category: "Comfort", notes: "Winter camping in the tray or RTT." },
  { icon: "ri-cup-line", label: "12V Kettle", watts: "120W · 15min/day", type: "dc", category: "Cooking", notes: "Quick boil without running the inverter." },
  // AC — Cooking
  { icon: "ri-cup-line", label: "Electric Kettle (240V)", watts: "2400W · 3min/boil", type: "ac", category: "Cooking", notes: "Fastest boil. High inverter demand — needs 2500W+ inverter." },
  { icon: "ri-fire-line", label: "Induction Cooktop (single)", watts: "2000W · 20min/day", type: "ac", category: "Cooking", notes: "Clean, efficient. Needs 2500W+ inverter." },
  { icon: "ri-cup-line", label: "Coffee Machine (drip)", watts: "1000W · 12min/day", type: "ac", category: "Cooking", notes: "Morning ritual. Most common AC load on a ute build." },
  { icon: "ri-restaurant-line", label: "Toaster Oven / Air Fryer", watts: "1500W · 30min/day", type: "ac", category: "Cooking", notes: "Versatile camp cooking. 70% duty cycle." },
  // AC — Power Tools
  { icon: "ri-tools-line", label: "Angle Grinder (4.5\")", watts: "1200W · 2400W surge", type: "ac", category: "Power Tools", notes: "Startup peak ~2×. Needs 2500W+ inverter with surge capacity." },
  { icon: "ri-tools-line", label: "Drill / Impact Driver (240V)", watts: "800W · 1600W surge", type: "ac", category: "Power Tools", notes: "Corded drill or impact. 30% duty cycle for typical site work." },
  { icon: "ri-tools-line", label: "Circular Saw (240V)", watts: "1400W · 2800W surge", type: "ac", category: "Power Tools", notes: "High startup peak. 35% duty cycle for cutting tasks." },
  { icon: "ri-hammer-line", label: "Air Compressor (240V small)", watts: "1100W · 3300W surge", type: "ac", category: "Power Tools", notes: "Startup peak ~3×. Needs 3000W+ inverter." },
  { icon: "ri-battery-charge-line", label: "Tool Battery Charger ×2 (240V)", watts: "120W · 3h/day", type: "ac", category: "Power Tools", notes: "Makita, DeWalt, Milwaukee. 60–120W per charger." },
  { icon: "ri-flashlight-line", label: "Inverter Welder (small)", watts: "2500W · 25% duty", type: "ac", category: "Power Tools", notes: "Field repairs. Needs 3000W+ inverter." },
  // AC — Electronics
  { icon: "ri-computer-line", label: "Laptop / Tablet Charger ×2", watts: "65W · 6h/day", type: "ac", category: "Electronics", notes: "Charging laptops and tablets on site." },
  { icon: "ri-bike-line", label: "E-Bike Charger", watts: "100W · 3h/day", type: "ac", category: "Electronics", notes: "Charging e-bikes at camp or on site." },
];

const CATEGORIES_DC = ["Refrigeration", "Lighting", "Comms", "Recovery", "Comfort", "Cooking"];
const CATEGORIES_AC = ["Cooking", "Power Tools", "Electronics"];

interface UteTypicalLoadsProps {
  color: string;
}

export default function UteTypicalLoads({ color }: UteTypicalLoadsProps) {
  const [activeTab, setActiveTab] = useState<"dc" | "ac">("dc");
  const [expandedLoad, setExpandedLoad] = useState<string | null>(null);

  const dcLoads = UTE_LOADS.filter((l) => l.type === "dc");
  const acLoads = UTE_LOADS.filter((l) => l.type === "ac");
  const loads = activeTab === "dc" ? dcLoads : acLoads;
  const categories = activeTab === "dc" ? CATEGORIES_DC : CATEGORIES_AC;

  return (
    <div className="mb-10">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-bold text-white flex items-center gap-2">
          <div className="w-6 h-6 flex items-center justify-center rounded-lg" style={{ backgroundColor: `${color}20` }}>
            <i className="ri-plug-2-line text-sm" style={{ color }} />
          </div>
          Typical 4WD / ute Loads
        </h3>
        <span className="text-[10px] text-white/30 bg-white/5 border border-white/10 rounded-full px-2.5 py-1 flex items-center gap-1">
          <i className="ri-information-line text-[10px]" />
          Common real-world loads
        </span>
      </div>

      {/* DC / AC tab switcher */}
      <div className="flex gap-2 mb-5 p-1 bg-white/5 border border-white/10 rounded-xl w-fit">
        {(["dc", "ac"] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className="px-4 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap"
            style={activeTab === tab
              ? { backgroundColor: color, color: "#fff" }
              : { backgroundColor: "transparent", color: "rgba(255,255,255,0.4)" }
            }
          >
            {tab === "dc" ? "DC Loads (12V/24V)" : "AC Loads (240V via inverter)"}
          </button>
        ))}
      </div>

      {/* Category sections */}
      <div className="flex flex-col gap-5">
        {categories.map((cat) => {
          const catLoads = loads.filter((l) => l.category === cat);
          if (catLoads.length === 0) return null;
          return (
            <div key={cat}>
              {/* Category label */}
              <div className="flex items-center gap-2 mb-2">
                <div className="h-px flex-1 bg-white/8" />
                <span className="text-[10px] font-bold uppercase tracking-widest text-white/30 px-2">{cat}</span>
                <div className="h-px flex-1 bg-white/8" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {catLoads.map((load) => {
                  const key = `${load.type}-${load.label}`;
                  const isExpanded = expandedLoad === key;
                  return (
                    <button
                      key={key}
                      onClick={() => setExpandedLoad(isExpanded ? null : key)}
                      className="flex items-start gap-3 p-3 rounded-xl border transition-all cursor-pointer text-left group"
                      style={isExpanded
                        ? { backgroundColor: `${color}12`, borderColor: `${color}40` }
                        : { backgroundColor: "rgba(255,255,255,0.03)", borderColor: "rgba(255,255,255,0.08)" }
                      }
                    >
                      <div
                        className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5"
                        style={{ backgroundColor: isExpanded ? `${color}20` : "rgba(255,255,255,0.06)" }}
                      >
                        <i
                          className={`${load.icon} text-sm`}
                          style={{ color: isExpanded ? color : "rgba(255,255,255,0.35)" }}
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-semibold text-white leading-tight">{load.label}</p>
                        <p className="text-[10px] mt-0.5 leading-relaxed" style={{ color: isExpanded ? color : "rgba(255,255,255,0.4)" }}>
                          {load.watts}
                        </p>
                        {isExpanded && load.notes && (
                          <p className="text-[10px] text-white/45 mt-1.5 leading-relaxed border-t border-white/8 pt-1.5">
                            {load.notes}
                          </p>
                        )}
                      </div>
                      <div className="w-4 h-4 flex items-center justify-center flex-shrink-0 mt-0.5">
                        <i
                          className={`${isExpanded ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} text-xs`}
                          style={{ color: "rgba(255,255,255,0.2)" }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Footer tip */}
      <div className="mt-4 flex items-start gap-2 bg-white/3 border border-white/8 rounded-xl px-4 py-3">
        <div className="w-4 h-4 flex items-center justify-center flex-shrink-0 mt-0.5">
          <i className="ri-lightbulb-line text-xs" style={{ color }} />
        </div>
        <p className="text-[10px] text-white/40 leading-relaxed">
          {activeTab === "dc"
            ? "DC loads run directly from your aux battery — no inverter needed. The fridge is your biggest overnight draw. Size your battery bank around it first, then add everything else."
            : "AC loads run via your inverter. Size your inverter for the highest surge load (usually the air compressor or angle grinder — 3–5× running watts on startup). A 3000W pure sine inverter covers most 4WD / ute trade builds."
          }
        </p>
      </div>
    </div>
  );
}
