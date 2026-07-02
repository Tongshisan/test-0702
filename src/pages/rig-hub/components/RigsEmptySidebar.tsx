// ── RigsEmptySidebar — Sidebar shown when user has no rigs yet ──
// Shows community build inspiration cards + quick actions to get started

import { useNavigate } from "react-router-dom";
import { SYSTEM_TYPE_META } from "@/lib/systemData";

const COMMUNITY_BUILDS = [
  {
    type: "van",
    name: "Blue Beast",
    builder: "Jake M.",
    location: "Byron Bay, NSW",
    specs: "200Ah LiFePO4 · 400W solar · 12V",
    health: 94,
    image: "https://readdy.ai/api/search-image?query=Converted%20camper%20van%20parked%20at%20a%20scenic%20coastal%20lookout%20at%20golden%20hour%2C%20warm%20amber%20sunlight%2C%20professional%20photography%2C%20earthy%20warm%20tones%2C%20simple%20clean%20background%2C%20off-grid%20adventure%20lifestyle&width=280&height=160&seq=4001&orientation=landscape",
  },
  {
    type: "cabin",
    name: "The Retreat",
    builder: "Sarah K.",
    location: "Blue Mountains, NSW",
    specs: "400Ah LiFePO4 · 800W solar · 24V",
    health: 88,
    image: "https://readdy.ai/api/search-image?query=Rustic%20off-grid%20cabin%20surrounded%20by%20eucalyptus%20trees%20in%20Australian%20bush%2C%20warm%20golden%20afternoon%20light%2C%20peaceful%20remote%20setting%2C%20earthy%20warm%20color%20palette%2C%20simple%20natural%20background&width=280&height=160&seq=4002&orientation=landscape",
  },
  {
    type: "ute",
    name: "Weekend Warrior",
    builder: "Tom R.",
    location: "Snowy Mountains, NSW",
    specs: "120Ah LiFePO4 · 200W solar · 12V",
    health: 81,
    image: "https://readdy.ai/api/search-image?query=4WD%20ute%20with%20canopy%20setup%20parked%20in%20Australian%20outback%20at%20sunset%2C%20warm%20amber%20and%20gold%20tones%2C%20rugged%20adventure%20vehicle%2C%20simple%20earthy%20background%2C%20off-grid%20camping%20lifestyle&width=280&height=160&seq=4003&orientation=landscape",
  },
  {
    type: "marine",
    name: "Coastal Cruiser",
    builder: "Emma L.",
    location: "Whitsundays, QLD",
    specs: "300Ah LiFePO4 · 600W solar · 12V",
    health: 76,
    image: "https://readdy.ai/api/search-image?query=Small%20sailing%20boat%20anchored%20in%20calm%20turquoise%20bay%20at%20golden%20hour%2C%20warm%20amber%20reflections%20on%20water%2C%20peaceful%20coastal%20off-grid%20adventure%2C%20earthy%20warm%20tones%2C%20simple%20background&width=280&height=160&seq=4004&orientation=landscape",
  },
];

const SMART_TIPS = [
  { icon: "ri-battery-2-charge-line", tip: "LiFePO4 batteries give 90% usable capacity vs 50% for AGM — worth the upgrade." },
  { icon: "ri-sun-line", tip: "Panel tilt matters — adjusting seasonally can boost yield by 20%+" },
  { icon: "ri-car-line", tip: "DC-DC chargers protect your starter battery from deep discharge while driving." },
  { icon: "ri-map-pin-line", tip: "Add your location to get accurate solar forecasts and campsite recommendations." },
];

interface Props {
  onBuild: () => void;
}

export default function RigsEmptySidebar({ onBuild }: Props) {
  const navigate = useNavigate();
  const tipIndex = new Date().getDate() % SMART_TIPS.length;
  const todayTip = SMART_TIPS[tipIndex];

  return (
    <div className="flex flex-col gap-4">
      {/* ── Get Started CTA ── */}
      <div className="rounded-2xl border p-5 bg-white" style={{ borderColor: "var(--color-surface-border)" }}>
        <div className="flex items-center gap-2 mb-3">
          <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: "color-mix(in srgb, var(--color-build) 12%, transparent)" }}>
            <i className="ri-tools-line text-sm" style={{ color: "var(--color-build)" }} />
          </div>
          <div>
            <p className="text-xs font-extrabold" style={{ color: "var(--color-ink)" }}>Start your fleet</p>
            <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>Takes about 3 minutes</p>
          </div>
        </div>
        <button
          onClick={onBuild}
          className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap transition-all hover:opacity-90"
          style={{ background: "var(--color-build)" }}
        >
          <i className="ri-add-line" /> Build Your First Rig
        </button>
        <div className="flex items-center gap-3 mt-3">
          <button
            onClick={() => navigate("/community-rigs")}
            className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-[11px] font-semibold cursor-pointer border whitespace-nowrap transition-all"
            style={{ borderColor: "var(--color-surface-border)", color: "var(--color-ink-muted)", background: "var(--color-surface)" }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = "var(--color-build)"; (e.currentTarget as HTMLElement).style.color = "var(--color-build)"; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = "var(--color-surface-border)"; (e.currentTarget as HTMLElement).style.color = "var(--color-ink-muted)"; }}
          >
            <i className="ri-eye-line text-xs" /> Browse Builds
          </button>
          <button
            onClick={() => navigate("/rigs")}
            className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-[11px] font-semibold cursor-pointer border whitespace-nowrap transition-all"
            style={{ borderColor: "var(--color-surface-border)", color: "var(--color-ink-muted)", background: "var(--color-surface)" }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = "var(--color-build)"; (e.currentTarget as HTMLElement).style.color = "var(--color-build)"; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = "var(--color-surface-border)"; (e.currentTarget as HTMLElement).style.color = "var(--color-ink-muted)"; }}
          >
            <i className="ri-calculator-line text-xs" /> Solar Calc
          </button>
        </div>
      </div>

      {/* ── Community Build Inspiration ── */}
      <div className="rounded-2xl border p-5 bg-white" style={{ borderColor: "var(--color-surface-border)" }}>
        <div className="flex items-center justify-between mb-3">
          <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: "var(--color-ink-faint)" }}>Community Builds</p>
          <button
            onClick={() => navigate("/community-rigs")}
            className="text-[10px] font-bold cursor-pointer whitespace-nowrap"
            style={{ color: "var(--color-build)" }}
          >
            See all <i className="ri-arrow-right-line text-[9px]" />
          </button>
        </div>
        <div className="flex flex-col gap-3">
          {COMMUNITY_BUILDS.map((build) => {
            const meta = SYSTEM_TYPE_META[build.type];
            const healthColor = build.health >= 85 ? "var(--color-success)" : build.health >= 70 ? "var(--color-warning)" : "var(--color-danger)";
            return (
              <div
                key={build.name}
                className="rounded-xl border overflow-hidden cursor-pointer transition-all"
                style={{ borderColor: "var(--color-surface-border)" }}
                onClick={() => navigate("/community-rigs")}
                onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = "var(--color-build)"; (e.currentTarget as HTMLElement).style.transform = "translateY(-1px)"; }}
                onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = "var(--color-surface-border)"; (e.currentTarget as HTMLElement).style.transform = "translateY(0)"; }}
              >
                {/* Banner image */}
                <div className="relative h-20 overflow-hidden">
                  <img
                    src={build.image}
                    alt={build.name}
                    className="w-full h-full object-cover object-top"
                    loading="lazy"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />
                  {/* Health badge */}
                  <div
                    className="absolute top-1.5 right-1.5 flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[9px] font-bold"
                    style={{ background: "rgba(255,255,255,0.9)", color: healthColor }}
                  >
                    <i className="ri-heart-pulse-line" /> {build.health}%
                  </div>
                  {/* Type badge */}
                  <div className="absolute bottom-1.5 left-1.5 flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[9px] font-bold" style={{ background: `${meta.color}20`, color: meta.color, backdropFilter: "blur(4px)" }}>
                    <i className={`${meta.icon} text-[8px]`} /> {meta.label.split(" / ")[0]}
                  </div>
                </div>
                {/* Info */}
                <div className="px-3 py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold truncate" style={{ color: "var(--color-ink)" }}>{build.name}</p>
                    <p className="text-[9px] flex-shrink-0" style={{ color: "var(--color-ink-faint)" }}>{build.builder}</p>
                  </div>
                  <p className="text-[10px] mt-0.5 truncate" style={{ color: "var(--color-ink-faint)" }}>{build.specs}</p>
                  <p className="text-[9px] mt-0.5 flex items-center gap-1" style={{ color: "var(--color-ink-faint)" }}>
                    <i className="ri-map-pin-line text-[8px]" /> {build.location}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ── Smart Tip ── */}
      <div className="rounded-2xl border p-5 bg-white" style={{ borderColor: "var(--color-surface-border)" }}>
        <div className="flex items-center gap-2 mb-2">
          <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: "color-mix(in srgb, var(--color-learn) 12%, transparent)" }}>
            <i className={`${todayTip.icon} text-sm`} style={{ color: "var(--color-learn)" }} />
          </div>
          <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: "var(--color-ink-faint)" }}>Builder Tip</p>
        </div>
        <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
          {todayTip.tip}
        </p>
        <button
          onClick={() => navigate("/learn")}
          className="mt-2 text-[10px] font-bold cursor-pointer"
          style={{ color: "var(--color-learn)" }}
        >
          Learn more <i className="ri-arrow-right-line text-[9px]" />
        </button>
      </div>

      {/* ── What you unlock ── */}
      <div className="rounded-2xl border p-5 bg-white" style={{ borderColor: "var(--color-surface-border)" }}>
        <p className="text-[10px] font-bold uppercase tracking-widest mb-3" style={{ color: "var(--color-ink-faint)" }}>What you unlock</p>
        <div className="space-y-2.5">
          {[
            { icon: "ri-heart-pulse-line", color: "var(--color-success)", label: "Health score", desc: "Know exactly what's missing" },
            { icon: "ri-sun-line", color: "var(--color-build)", label: "Solar forecasts", desc: "Based on your location" },
            { icon: "ri-route-line", color: "var(--color-travel)", label: "Trip planning", desc: "Power viability for any route" },
            { icon: "ri-robot-line", color: "var(--color-learn)", label: "Watt AI", desc: "Advice specific to your rig" },
          ].map((item) => (
            <div key={item.label} className="flex items-center gap-2.5">
              <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `color-mix(in srgb, ${item.color} 10%, transparent)` }}>
                <i className={`${item.icon} text-xs`} style={{ color: item.color }} />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>{item.label}</p>
                <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{item.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}