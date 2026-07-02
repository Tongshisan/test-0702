/**
 * SampleRigPreview — The "show home" experience for new users
 *
 * Instead of telling users what they could have, we SHOW them.
 * A living, breathing sample rig dashboard that looks exactly like
 * what theirs will look like when complete.
 *
 * Philosophy: People buy furnished show homes, not floor plans.
 */

import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useToast } from "@/contexts/ToastContext";
import { SYSTEM_TYPE_META } from "@/lib/systemData";

interface SampleRig {
  name: string;
  builderName: string;
  type: string;
  typeLabel: string;
  location: string;
  sunHours: number;
  voltage: number;
  batteryAh: number;
  batteryChemistry: string;
  solarW: number;
  dailyKwh: number;
  healthScore: number;
  healthGrade: string;
  healthColor: string;
  autonomyDays: number;
  loads: { label: string; watts: number; hours: number; qty: number; category: string }[];
  components: { label: string; value: string; icon: string }[];
  imageUrl: string;
}

const SAMPLE_RIGS: Record<string, SampleRig> = {
  van: {
    name: "Blue Beast",
    builderName: "Sarah",
    type: "van",
    typeLabel: "Van",
    location: "Byron Bay, NSW",
    sunHours: 5.2,
    voltage: 12,
    batteryAh: 200,
    batteryChemistry: "LiFePO4",
    solarW: 400,
    dailyKwh: 1.8,
    healthScore: 87,
    healthGrade: "A",
    healthColor: "var(--color-success)",
    autonomyDays: 2.5,
    loads: [
      { label: "Compressor Fridge", watts: 45, hours: 8, qty: 1, category: "DC" },
      { label: "LED Lighting", watts: 15, hours: 4, qty: 1, category: "DC" },
      { label: "Laptop", watts: 45, hours: 3, qty: 1, category: "AC" },
      { label: "Phone Charging", watts: 10, hours: 3, qty: 2, category: "DC" },
      { label: "12V Fan", watts: 20, hours: 6, qty: 1, category: "DC" },
      { label: "Water Pump", watts: 60, hours: 0.5, qty: 1, category: "DC" },
    ],
    components: [
      { label: "Battery", value: "200Ah LiFePO4", icon: "ri-battery-line" },
      { label: "Solar", value: "2×200W panels", icon: "ri-sun-line" },
      { label: "MPPT", value: "30A charger", icon: "ri-charging-pile-line" },
      { label: "Inverter", value: "2000W pure sine", icon: "ri-flashlight-line" },
    ],
    imageUrl: "https://readdy.ai/api/search-image?query=converted%20campervan%20with%20rooftop%20solar%20panels%20parked%20at%20a%20coastal%20beach%20sunrise%2C%20warm%20golden%20light%2C%20cinematic%20photography%2C%20no%20people%2C%20amber%20and%20teal%20tones%2C%20photorealistic&width=800&height=400&seq=sample-rig-van-hero&orientation=landscape",
  },
  cabin: {
    name: "The Retreat",
    builderName: "Mike",
    type: "cabin",
    typeLabel: "Cabin",
    location: "Blue Mountains, NSW",
    sunHours: 4.8,
    voltage: 24,
    batteryAh: 400,
    batteryChemistry: "LiFePO4",
    solarW: 600,
    dailyKwh: 3.2,
    healthScore: 92,
    healthGrade: "A",
    healthColor: "var(--color-success)",
    autonomyDays: 3,
    loads: [
      { label: "Fridge/Freezer", watts: 80, hours: 8, qty: 1, category: "AC" },
      { label: "LED Lighting", watts: 30, hours: 5, qty: 1, category: "DC" },
      { label: "Water Pump", watts: 250, hours: 0.5, qty: 1, category: "AC" },
      { label: "Laptop", watts: 60, hours: 4, qty: 1, category: "AC" },
      { label: "TV", watts: 80, hours: 2, qty: 1, category: "AC" },
      { label: "Ceiling Fan", watts: 50, hours: 6, qty: 1, category: "AC" },
    ],
    components: [
      { label: "Battery", value: "400Ah LiFePO4", icon: "ri-battery-line" },
      { label: "Solar", value: "2×300W panels", icon: "ri-sun-line" },
      { label: "MPPT", value: "50A charger", icon: "ri-charging-pile-line" },
      { label: "Inverter", value: "3000W pure sine", icon: "ri-flashlight-line" },
    ],
    imageUrl: "https://readdy.ai/api/search-image?query=off-grid%20cabin%20in%20the%20mountains%20with%20solar%20panels%20on%20roof%2C%20misty%20morning%2C%20warm%20interior%20light%20glowing%20through%20windows%2C%20cinematic%20landscape%20photography%2C%20no%20people%2C%20earthy%20green%20and%20brown%20tones&width=800&height=400&seq=sample-rig-cabin-hero&orientation=landscape",
  },
  marine: {
    name: "Sea Legs",
    builderName: "Dave",
    type: "marine",
    typeLabel: "Boat",
    location: "Whitsundays, QLD",
    sunHours: 5.8,
    voltage: 12,
    batteryAh: 150,
    batteryChemistry: "AGM",
    solarW: 200,
    dailyKwh: 1.2,
    healthScore: 78,
    healthGrade: "B",
    healthColor: "var(--color-warning)",
    autonomyDays: 2,
    loads: [
      { label: "12V Fridge", watts: 45, hours: 8, qty: 1, category: "DC" },
      { label: "Navigation", watts: 30, hours: 6, qty: 1, category: "DC" },
      { label: "VHF Radio", watts: 6, hours: 8, qty: 1, category: "DC" },
      { label: "LED Lighting", watts: 15, hours: 4, qty: 1, category: "DC" },
      { label: "Laptop", watts: 45, hours: 2, qty: 1, category: "AC" },
      { label: "Bilge Pump", watts: 60, hours: 0.25, qty: 1, category: "DC" },
    ],
    components: [
      { label: "Battery", value: "150Ah AGM", icon: "ri-battery-line" },
      { label: "Solar", value: "2×100W panels", icon: "ri-sun-line" },
      { label: "MPPT", value: "20A charger", icon: "ri-charging-pile-line" },
      { label: "Inverter", value: "1000W pure sine", icon: "ri-flashlight-line" },
    ],
    imageUrl: "https://readdy.ai/api/search-image?query=sailing%20yacht%20with%20solar%20panels%20on%20deck%20arch%2C%20tropical%20turquoise%20water%2C%20golden%20hour%20sunset%2C%20cinematic%20marine%20photography%2C%20no%20people%2C%20warm%20amber%20and%20blue%20tones&width=800&height=400&seq=sample-rig-marine-hero&orientation=landscape",
  },
};

const RIG_TYPE_ORDER = ["van", "cabin", "marine"] as const;

function AnimatedNumber({ value, suffix = "" }: { value: number; suffix?: string }) {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    const duration = 1200;
    const start = Date.now();
    const from = 0;
    const animate = () => {
      const elapsed = Date.now() - start;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(from + (value - from) * eased));
      if (progress < 1) requestAnimationFrame(animate);
    };
    requestAnimationFrame(animate);
  }, [value]);

  return <>{display}{suffix}</>;
}

export default function SampleRigPreview() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [selectedType, setSelectedType] = useState<string>("van");
  const [animatedIn, setAnimatedIn] = useState(false);
  const [showDetails, setShowDetails] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setAnimatedIn(true), 100);
    return () => clearTimeout(timer);
  }, []);

  const rig = SAMPLE_RIGS[selectedType];
  const meta = SYSTEM_TYPE_META[selectedType as keyof typeof SYSTEM_TYPE_META];

  const handleMakeMine = useCallback(() => {
    navigate(`/rigs`);
  }, [navigate, selectedType]);

  const handleStartFromScratch = useCallback(() => {
    navigate("/rigs");
  }, [navigate]);

  const totalDcWh = rig.loads
    .filter((l) => l.category === "DC")
    .reduce((s, l) => s + l.watts * l.hours * l.qty, 0);
  const totalAcWh = rig.loads
    .filter((l) => l.category === "AC")
    .reduce((s, l) => s + l.watts * l.hours * l.qty, 0);

  return (
    <div className="space-y-6">
      {/* Type selector */}
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-[10px] font-bold uppercase tracking-widest" style={{ color: "#a0a89e" }}>
          See a sample:
        </span>
        {RIG_TYPE_ORDER.map((type) => {
          const tMeta = SYSTEM_TYPE_META[type];
          const isActive = type === selectedType;
          return (
            <button
              key={type}
              onClick={() => { setSelectedType(type); setShowDetails(false); }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold cursor-pointer transition-all whitespace-nowrap"
              style={isActive
                ? { background: `${tMeta.color}15`, color: tMeta.color, border: `1px solid ${tMeta.color}40` }
                : { background: "#faf8f4", color: "#a0b0a4", border: "1px solid #e8e3da" }
              }
            >
              <i className={`${tMeta.icon} text-xs`} />
              {tMeta.label.split(" / ")[0]}
            </button>
          );
        })}
      </div>

      {/* Sample rig card */}
      <div
        className="rounded-2xl border overflow-hidden transition-all duration-500"
        style={{
          background: "#ffffff",
          borderColor: "#e8e3da",
          opacity: animatedIn ? 1 : 0,
          transform: animatedIn ? "translateY(0)" : "translateY(12px)",
        }}
      >
        {/* Hero image */}
        <div className="relative h-48 overflow-hidden">
          <img
            src={rig.imageUrl}
            alt={`${rig.builderName}'s ${rig.typeLabel}`}
            className="w-full h-full object-cover object-top"
          />
          <div
            className="absolute inset-0"
            style={{
              background: "linear-gradient(to top, color-mix(in srgb, #000 70%, transparent) 0%, color-mix(in srgb, #000 20%, transparent) 50%, color-mix(in srgb, #000 5%, transparent) 100%)",
            }}
          />
          <div className="absolute bottom-0 left-0 right-0 p-4">
            <div className="flex items-end justify-between">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span
                    className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                    style={{ background: "rgba(255,255,255,0.15)", color: "#fff", border: "1px solid rgba(255,255,255,0.25)" }}
                  >
                    <i className="ri-eye-line text-[9px] mr-1" />
                    Sample Build
                  </span>
                  <span
                    className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                    style={{ background: `${rig.healthColor}25`, color: rig.healthColor, border: `1px solid ${rig.healthColor}40` }}
                  >
                    {rig.healthGrade} — {rig.healthScore}% health
                  </span>
                </div>
                <h3 className="text-lg font-black text-white">
                  {rig.name}
                </h3>
                <p className="text-xs text-white/70">
                  {rig.builderName}&apos;s {rig.typeLabel.toLowerCase()} in {rig.location}
                </p>
              </div>
              <div
                className="w-12 h-12 flex items-center justify-center rounded-xl flex-shrink-0"
                style={{ background: `${meta.color}25`, border: `1px solid ${meta.color}40` }}
              >
                <i className={`${meta.icon} text-xl`} style={{ color: meta.color }} />
              </div>
            </div>
          </div>
        </div>

        {/* Metrics row */}
        <div className="grid grid-cols-4 gap-0 border-b" style={{ borderColor: "#f0ece4" }}>
          {[
            { icon: "ri-battery-line", label: "Battery", value: `${rig.batteryAh}Ah`, sub: rig.batteryChemistry, color: "var(--color-success)" },
            { icon: "ri-sun-line", label: "Solar", value: `${rig.solarW}W`, sub: "panel array", color: "var(--color-warning-alt)" },
            { icon: "ri-flashlight-line", label: "Daily Use", value: `${rig.dailyKwh}kWh`, sub: "energy demand", color: "var(--color-warning)" },
            { icon: "ri-calendar-check-line", label: "Autonomy", value: `${rig.autonomyDays}d`, sub: "no sun", color: "#1a5c3a" },
          ].map((m) => (
            <div key={m.label} className="p-3 text-center border-r last:border-r-0" style={{ borderColor: "#f0ece4" }}>
              <div className="w-7 h-7 flex items-center justify-center rounded-lg mx-auto mb-1" style={{ background: `${m.color}10` }}>
                <i className={`${m.icon} text-sm`} style={{ color: m.color }} />
              </div>
              <p className="text-[9px] font-bold uppercase tracking-wider mb-0.5" style={{ color: "#a0a89e" }}>{m.label}</p>
              <p className="text-sm font-black" style={{ color: "var(--color-ink)" }}>{m.value}</p>
              <p className="text-[9px]" style={{ color: "#a0b0a4" }}>{m.sub}</p>
            </div>
          ))}
        </div>

        {/* Components + Loads preview */}
        <div className="p-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Components */}
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider mb-2" style={{ color: "#a0a89e" }}>Key Components</p>
              <div className="flex flex-col gap-1.5">
                {rig.components.map((c) => (
                  <div key={c.label} className="flex items-center gap-2 p-2 rounded-lg" style={{ background: "#faf8f4", border: "1px solid #e8e3da" }}>
                    <div className="w-6 h-6 flex items-center justify-center rounded-md flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-learn) 8%)" }}>
                      <i className={`${c.icon} text-xs`} style={{ color: "var(--color-learn)" }} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>{c.label}</p>
                      <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>{c.value}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Loads summary */}
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider mb-2" style={{ color: "#a0a89e" }}>Daily Loads</p>
              <div className="flex flex-col gap-1">
                {rig.loads.slice(0, 4).map((l) => (
                  <div key={l.label} className="flex items-center justify-between p-1.5 rounded-lg" style={{ background: "#faf8f4", border: "1px solid #e8e3da" }}>
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className="text-[9px] font-bold px-1.5 py-0.5 rounded flex-shrink-0"
                        style={{
                          background: l.category === "DC" ? "color-mix(in srgb, var(--color-learn) 10%)" : "rgba(249,115,22,0.1)",
                          color: l.category === "DC" ? "var(--color-learn)" : "var(--color-warning)",
                        }}
                      >
                        {l.category}
                      </span>
                      <span className="text-[11px] font-semibold truncate" style={{ color: "var(--color-ink)" }}>{l.label}</span>
                    </div>
                    <span className="text-[10px] font-bold flex-shrink-0" style={{ color: "var(--color-ink-muted)" }}>
                      {l.watts * l.hours * l.qty}Wh
                    </span>
                  </div>
                ))}
                {rig.loads.length > 4 && (
                  <p className="text-[10px] text-center py-1" style={{ color: "#a0b0a4" }}>
                    +{rig.loads.length - 4} more loads
                  </p>
                )}
              </div>
              <div className="mt-2 rounded-lg p-2" style={{ background: "rgba(34,197,94,0.05)", border: "1px solid rgba(34,197,94,0.15)" }}>
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold" style={{ color: "var(--color-ink)" }}>Total daily</span>
                  <span className="text-[11px] font-black" style={{ color: "var(--color-success)" }}>
                    <AnimatedNumber value={Math.round((totalDcWh + totalAcWh) / 1000 * 10) / 10} suffix="kWh" />
                  </span>
                </div>
                <div className="flex items-center gap-3 mt-1">
                  <span className="text-[9px]" style={{ color: "var(--color-ink-muted)" }}>
                    <i className="ri-plug-line text-[8px] mr-0.5" style={{ color: "var(--color-learn)" }} />
                    DC: {Math.round(totalDcWh)}Wh
                  </span>
                  <span className="text-[9px]" style={{ color: "var(--color-ink-muted)" }}>
                    <i className="ri-flashlight-line text-[8px] mr-0.5" style={{ color: "var(--color-warning)" }} />
                    AC: {Math.round(totalAcWh)}Wh
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Energy balance mini-chart */}
        <div className="px-4 pb-4">
          <div className="rounded-xl p-3" style={{ background: "#faf8f4", border: "1px solid #e8e3da" }}>
            <div className="flex items-center justify-between mb-2">
              <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "#a0a89e" }}>Energy Balance</p>
              <span className="text-[10px] font-bold" style={{ color: rig.healthColor }}>
                <i className="ri-check-line text-[9px] mr-0.5" />
                Well balanced
              </span>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex-1">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>Generation</span>
                  <span className="text-[10px] font-bold" style={{ color: "var(--color-warning-alt)" }}>
                    {Math.round(rig.solarW * rig.sunHours * 0.8 / 1000 * 10) / 10}kWh/day
                  </span>
                </div>
                <div className="h-2 rounded-full overflow-hidden" style={{ background: "color-mix(in srgb, #000 6%, transparent)" }}>
                  <div className="h-full rounded-full" style={{ width: "85%", background: "var(--color-warning-alt)" }} />
                </div>
              </div>
              <div className="flex-1">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>Demand</span>
                  <span className="text-[10px] font-bold" style={{ color: "var(--color-warning)" }}>{rig.dailyKwh}kWh/day</span>
                </div>
                <div className="h-2 rounded-full overflow-hidden" style={{ background: "color-mix(in srgb, #000 6%, transparent)" }}>
                  <div className="h-full rounded-full" style={{ width: "65%", background: "var(--color-warning)" }} />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* CTA area */}
        <div className="px-4 pb-4">
          <div className="rounded-xl p-4" style={{ background: "color-mix(in srgb, var(--color-learn) 4%)", border: "1px solid color-mix(in srgb, var(--color-learn) 15%)" }}>
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
              <div className="flex-1">
                <p className="text-sm font-bold mb-0.5" style={{ color: "var(--color-ink)" }}>
                  Want your dashboard to look like this?
                </p>
                <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>
                  Tell us your rig type, location, and what you want to power — we&apos;ll build your profile in under 3 minutes.
                </p>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <button
                  onClick={handleMakeMine}
                  className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap transition-all"
                  style={{ background: "var(--color-learn)" }}
                >
                  <i className="ri-magic-line text-xs" />
                  Make It Mine — 3 min
                </button>
                <button
                  onClick={handleStartFromScratch}
                  className="px-3 py-2.5 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap"
                  style={{ color: "#a0b0a4" }}
                >
                  Start Fresh
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* What you unlock (below the fold) */}
      <div>
        <p className="text-[10px] font-bold uppercase tracking-widest mb-3" style={{ color: "#a0a89e" }}>
          Once your rig is set up, you unlock
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {[
            { icon: "ri-cpu-line", label: "Component Wizard", desc: "Size every part precisely", color: "#1a5c3a" },
            { icon: "ri-battery-2-charge-line", label: "SOC Tracking", desc: "Daily check-ins & forecasts", color: "var(--color-success)" },
            { icon: "ri-map-pin-line", label: "Trip Planner", desc: "Campsite solar forecasts", color: "var(--color-warning-alt)" },
            { icon: "ri-group-line", label: "Community", desc: "Ask with your rig as context", color: "#0f4c2a" },
          ].map((f) => (
            <div
              key={f.label}
              className="flex items-start gap-2.5 p-3 rounded-xl border"
              style={{ background: "#ffffff", borderColor: "#e8e3da" }}
            >
              <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${f.color}10` }}>
                <i className={`${f.icon} text-sm`} style={{ color: f.color }} />
              </div>
              <div>
                <p className="text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>{f.label}</p>
                <p className="text-[10px] leading-snug" style={{ color: "var(--color-ink-muted)" }}>{f.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}