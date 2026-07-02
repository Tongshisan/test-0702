/**
 * InteractiveHero — F1: Pre-Signup Hook
 *
 * Replaces the default hero for guests with a "What are you building?" selector.
 * When they pick a type, it shows a live sample build preview + CTA to try tools
 * or sign up. This delivers value BEFORE signup — the Duolingo model.
 */

import { useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";

// ── Build type cards ──────────────────────────────────────────────────────────
interface BuildType {
  id: string;
  label: string;
  sublabel: string;
  icon: string;
  color: string;
  image: string;
  sampleWatts: number;
  sampleAh: number;
  sampleLoads: string[];
}

const BUILD_TYPES: BuildType[] = [
  {
    id: "van",
    label: "Van",
    sublabel: "Campervan / Sprinter",
    icon: "ri-car-line",
    color: "#f97316",
    image: "https://readdy.ai/api/search-image?query=white%20Mercedes%20Sprinter%20campervan%20with%20rooftop%20solar%20panels%20parked%20at%20a%20dramatic%20mountain%20sunrise%20vista%2C%20golden%20hour%20light%2C%20cinematic%20wide%20angle%20adventure%20photography%2C%20no%20people%2C%20photorealistic&width=600&height=400&seq=hero-van-01&orientation=landscape",
    sampleWatts: 400,
    sampleAh: 200,
    sampleLoads: ["Fridge", "LED lights", "Phone charger"],
  },
  {
    id: "caravan",
    label: "Caravan",
    sublabel: "RV / Motorhome",
    icon: "ri-caravan-line",
    color: "var(--color-warning-alt)",
    image: "https://readdy.ai/api/search-image?query=white%20modern%20caravan%20with%20solar%20panels%20on%20roof%20parked%20at%20a%20scenic%20lakeside%20campsite%2C%20golden%20sunset%20light%2C%20adventure%20lifestyle%20photography%20wide%20angle%2C%20no%20people%2C%20photorealistic&width=600&height=400&seq=hero-caravan-01&orientation=landscape",
    sampleWatts: 600,
    sampleAh: 300,
    sampleLoads: ["Fridge", "Aircon", "TV"],
  },
  {
    id: "cabin",
    label: "Cabin",
    sublabel: "Off-grid property",
    icon: "ri-home-3-line",
    color: "var(--color-success)",
    image: "https://readdy.ai/api/search-image?query=rustic%20timber%20off-grid%20cabin%20in%20a%20forest%20clearing%20with%20solar%20panels%20on%20metal%20roof%2C%20warm%20interior%20glow%20at%20dusk%2C%20wilderness%20mountain%20backdrop%2C%20no%20people%2C%20photorealistic&width=600&height=400&seq=hero-cabin-01&orientation=landscape",
    sampleWatts: 1200,
    sampleAh: 400,
    sampleLoads: ["Fridge", "Water pump", "Laptop"],
  },
  {
    id: "boat",
    label: "Boat",
    sublabel: "Marine / Yacht",
    icon: "ri-ship-line",
    color: "var(--color-info)",
    image: "https://readdy.ai/api/search-image?query=white%20sailing%20yacht%20with%20solar%20panels%20on%20bimini%20anchored%20in%20crystal%20clear%20tropical%20bay%2C%20coconut%20palms%2C%20perfect%20weather%2C%20no%20people%2C%20photorealistic&width=600&height=400&seq=hero-boat-01&orientation=landscape",
    sampleWatts: 500,
    sampleAh: 250,
    sampleLoads: ["Fridge", "Navigation", "Anchor winch"],
  },
  {
    id: "ute",
    label: "4WD / Ute",
    sublabel: "Canopy / Touring",
    icon: "ri-truck-line",
    color: "var(--color-danger)",
    image: "https://readdy.ai/api/search-image?query=rugged%20black%20dual-cab%20ute%20with%20rooftop%20tent%20and%20solar%20panels%20parked%20on%20outback%20red%20dirt%20track%20at%20sunset%2C%20orange%20sky%2C%20no%20people%2C%20photorealistic&width=600&height=400&seq=hero-ute-01&orientation=landscape",
    sampleWatts: 300,
    sampleAh: 150,
    sampleLoads: ["Fridge", "Camp lights", "Water pump"],
  },
  {
    id: "shed",
    label: "Shed",
    sublabel: "Workshop / Studio",
    icon: "ri-tools-line",
    color: "#a78bfa",
    image: "https://readdy.ai/api/search-image?query=rural%20corrugated%20iron%20workshop%20shed%20with%20large%20solar%20array%20on%20roof%2C%20green%20rolling%20hills%2C%20afternoon%20golden%20light%2C%20no%20people%2C%20photorealistic&width=600&height=400&seq=hero-shed-01&orientation=landscape",
    sampleWatts: 800,
    sampleAh: 300,
    sampleLoads: ["Power tools", "LED lights", "Fan"],
  },
];

const GUEST_STORAGE_KEY = "offgrid_guest_selection";

function saveGuestSelection(type: string) {
  try { sessionStorage.setItem(GUEST_STORAGE_KEY, type); } catch { /* ignore */ }
}

export function getGuestSelection(): string | null {
  try { return sessionStorage.getItem(GUEST_STORAGE_KEY); } catch { return null; }
}

// ── Component ─────────────────────────────────────────────────────────────────
export default function InteractiveHero() {
  const navigate = useNavigate();
  const [selected, setSelected] = useState<BuildType | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);

  const handleSelect = useCallback((bt: BuildType) => {
    setSelected(bt);
    saveGuestSelection(bt.id);
  }, []);

  const handleTryCalculator = useCallback(() => {
    navigate("/rigs");
  }, [navigate]);

  const handleSignup = useCallback(() => {
    navigate("/auth");
  }, [navigate]);

  return (
    <section className="relative overflow-hidden" style={{ background: "#f8f6f1" }}>
      {/* Background texture */}
      <div className="absolute inset-0 opacity-[0.03]" style={{
        backgroundImage: `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%231c2b1e' fill-opacity='1'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")`,
      }} />

      <div className="relative z-10 max-w-6xl mx-auto px-6 py-12 md:py-16">
        {/* Header */}
        <div className="text-center mb-10">
          <span className="inline-flex items-center gap-2 bg-[#a8d5b5]/15 border border-[#a8d5b5]/30 text-[#4a8c5c] text-[10px] font-black px-4 py-1.5 rounded-full tracking-widest uppercase mb-4">
            <i className="ri-flashlight-line" />
            Free Off-Grid Solar Planner
          </span>
          <h1 className="text-3xl md:text-5xl font-black leading-tight mb-3" style={{ color: "var(--color-ink)" }}>
            What are you building?
          </h1>
          <p className="text-sm md:text-base max-w-lg mx-auto" style={{ color: "var(--color-ink-muted)" }}>
            Pick your build type and we&apos;ll show you exactly what solar, battery and components you need — in 60 seconds.
          </p>
        </div>

        {/* Build type selector */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mb-8">
          {BUILD_TYPES.map((bt) => {
            const isSelected = selected?.id === bt.id;
            const isHovered = hovered === bt.id;
            return (
              <button
                key={bt.id}
                onClick={() => handleSelect(bt)}
                onMouseEnter={() => setHovered(bt.id)}
                onMouseLeave={() => setHovered(null)}
                className="relative flex flex-col items-center gap-2 p-4 rounded-xl border-2 text-center transition-all cursor-pointer"
                style={{
                  background: isSelected ? `${bt.color}08` : "#ffffff",
                  borderColor: isSelected ? bt.color : isHovered ? "#d0cbc0" : "#e0dbd0",
                  transform: isSelected ? "scale(1.02)" : isHovered ? "scale(1.01)" : "scale(1)",
                }}
              >
                <div
                  className="w-10 h-10 flex items-center justify-center rounded-xl transition-all"
                  style={{
                    background: isSelected ? `${bt.color}18` : "#f0ece4",
                  }}
                >
                  <i className={`${bt.icon} text-lg`} style={{ color: isSelected ? bt.color : "#a0b0a4" }} />
                </div>
                <div>
                  <p className="text-xs font-bold" style={{ color: isSelected ? "#1c2b1e" : "#6b7c6e" }}>
                    {bt.label}
                  </p>
                  <p className="text-[10px] mt-0.5" style={{ color: "#a0b0a4" }}>
                    {bt.sublabel}
                  </p>
                </div>
                {isSelected && (
                  <div
                    className="absolute top-2 right-2 w-5 h-5 flex items-center justify-center rounded-full"
                    style={{ background: bt.color }}
                  >
                    <i className="ri-check-line text-white text-[10px]" />
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {/* Selected preview */}
        {selected && (
          <div
            className="rounded-2xl border overflow-hidden mb-6"
            style={{ borderColor: "#e0dbd0", background: "#ffffff" }}
          >
            <div className="flex flex-col md:flex-row">
              {/* Image */}
              <div className="w-full md:w-[45%] h-48 md:h-auto relative flex-shrink-0">
                <img
                  src={selected.image}
                  alt={selected.label}
                  className="w-full h-full object-cover object-top"
                  loading="lazy"
                />
                <div
                  className="absolute inset-0"
                  style={{ background: "linear-gradient(to right, color-mix(in srgb, #000 30%, transparent) 0%, color-mix(in srgb, #000 10%, transparent) 60%, transparent 100%)" }}
                />
                <div className="absolute bottom-3 left-3">
                  <span
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold text-white"
                    style={{ background: `${selected.color}cc`, backdropFilter: "blur(4px)" }}
                  >
                    <i className={`${selected.icon} text-[9px]`} />
                    {selected.label} Build
                  </span>
                </div>
              </div>

              {/* Info */}
              <div className="flex-1 p-5 md:p-6">
                <h3 className="text-lg font-extrabold mb-1" style={{ color: "var(--color-ink)" }}>
                  Your {selected.label} needs
                </h3>
                <p className="text-xs mb-4" style={{ color: "var(--color-ink-muted)" }}>
                  Based on typical {selected.sublabel.toLowerCase()} loads in your region
                </p>

                <div className="grid grid-cols-3 gap-3 mb-4">
                  <div className="rounded-xl p-3" style={{ background: "#f8f6f1", border: "1px solid #e8e3da" }}>
                    <div className="flex items-center gap-1.5 mb-1">
                      <i className="ri-sun-line text-sm" style={{ color: selected.color }} />
                      <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "#a0a89e" }}>Solar</span>
                    </div>
                    <p className="text-base font-black" style={{ color: "var(--color-ink)" }}>{selected.sampleWatts}W</p>
                    <p className="text-[9px]" style={{ color: "#a0b0a4" }}>panels</p>
                  </div>
                  <div className="rounded-xl p-3" style={{ background: "#f8f6f1", border: "1px solid #e8e3da" }}>
                    <div className="flex items-center gap-1.5 mb-1">
                      <i className="ri-battery-line text-sm" style={{ color: selected.color }} />
                      <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "#a0a89e" }}>Battery</span>
                    </div>
                    <p className="text-base font-black" style={{ color: "var(--color-ink)" }}>{selected.sampleAh}Ah</p>
                    <p className="text-[9px]" style={{ color: "#a0b0a4" }}>LiFePO4</p>
                  </div>
                  <div className="rounded-xl p-3" style={{ background: "#f8f6f1", border: "1px solid #e8e3da" }}>
                    <div className="flex items-center gap-1.5 mb-1">
                      <i className="ri-plug-2-line text-sm" style={{ color: selected.color }} />
                      <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "#a0a89e" }}>Loads</span>
                    </div>
                    <p className="text-base font-black" style={{ color: "var(--color-ink)" }}>{selected.sampleLoads.length}</p>
                    <p className="text-[9px]" style={{ color: "#a0b0a4" }}>appliances</p>
                  </div>
                </div>

                {/* Load pills */}
                <div className="flex flex-wrap gap-1.5 mb-5">
                  {selected.sampleLoads.map((load) => (
                    <span
                      key={load}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-semibold"
                      style={{ background: `${selected.color}10`, color: selected.color, border: `1px solid ${selected.color}25` }}
                    >
                      <i className="ri-check-line text-[8px]" />
                      {load}
                    </span>
                  ))}
                </div>

                {/* CTAs */}
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <button
                    onClick={handleTryCalculator}
                    className="flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap transition-all"
                    style={{ background: selected.color }}
                    onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.opacity = "0.88"; }}
                    onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.opacity = "1"; }}
                  >
                    <i className="ri-calculator-line" />
                    Try Load Planner — Free
                  </button>
                  <button
                    onClick={handleSignup}
                    className="flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold border cursor-pointer whitespace-nowrap transition-all"
                    style={{ borderColor: "#e0dbd0", color: "#6b7c6e", background: "#ffffff" }}
                    onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = selected.color + "50"; (e.currentTarget as HTMLElement).style.color = selected.color; }}
                    onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = "#e0dbd0"; (e.currentTarget as HTMLElement).style.color = "#6b7c6e"; }}
                  >
                    <i className="ri-user-add-line" />
                    Save This Build — Sign Up
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Social proof strip */}
        <div className="flex flex-wrap items-center justify-center gap-4 text-xs" style={{ color: "#a0b0a4" }}>
          <div className="flex items-center gap-2">
            <div className="flex -space-x-2">
              {["https://i.pravatar.cc/80?img=1", "https://i.pravatar.cc/80?img=5", "https://i.pravatar.cc/80?img=8", "https://i.pravatar.cc/80?img=12"].map((src, i) => (
                <img
                  key={i}
                  src={src}
                  alt=""
                  className="w-6 h-6 rounded-full border-2 border-white object-cover"
                  loading="lazy"
                />
              ))}
            </div>
            <span className="text-[11px] font-semibold" style={{ color: "var(--color-ink-muted)" }}>
              Join 12,000+ members
            </span>
          </div>
          <span className="hidden sm:inline" style={{ color: "#d0cbc0" }}>·</span>
          <span className="flex items-center gap-1">
            <i className="ri-star-fill text-[10px]" style={{ color: "var(--color-warning-alt)" }} />
            <i className="ri-star-fill text-[10px]" style={{ color: "var(--color-warning-alt)" }} />
            <i className="ri-star-fill text-[10px]" style={{ color: "var(--color-warning-alt)" }} />
            <i className="ri-star-fill text-[10px]" style={{ color: "var(--color-warning-alt)" }} />
            <i className="ri-star-half-fill text-[10px]" style={{ color: "var(--color-warning-alt)" }} />
            <span className="ml-1 font-semibold" style={{ color: "var(--color-ink-muted)" }}>4.8/5</span>
          </span>
          <span className="hidden sm:inline" style={{ color: "#d0cbc0" }}>·</span>
          <span className="flex items-center gap-1">
            <i className="ri-shield-check-line text-sm" style={{ color: "var(--color-learn)" }} />
            <span>No credit card needed</span>
          </span>
        </div>
      </div>
    </section>
  );
}