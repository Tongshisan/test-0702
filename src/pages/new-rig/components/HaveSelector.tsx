/**
 * HaveSelector — "What do you have right now?"
 *
 * Step 1 of the unified new-rig entry flow.
 * Big editorial cards, distinct photographic moods per card.
 * Order: Nothing yet → Some gear → Fully built → Factory-built rig (Coming Soon)
 */

import { useState, useEffect } from "react";
import { hapticManager } from "@/lib/hapticManager";
import { soundManager } from "@/lib/soundManager";

export type HaveType = "nothing" | "some_gear" | "factory_built" | "fully_built";

interface HaveOption {
  id: HaveType;
  icon: string;
  color: string;
  title: string;
  subtitle: string;
  desc: string;
  image: string;
  upgradeHint?: string;
  disabled?: boolean;
  disabledReason?: string;
}

// Detect country from browser locale for region-specific copy
function detectCountry(): string {
  try {
    const langs = navigator.languages?.length ? navigator.languages : [navigator.language || "en-AU"];
    for (const lang of langs) {
      const parts = lang.split("-");
      if (parts.length > 1) {
        const code = parts[parts.length - 1].toUpperCase();
        if (code.length === 2) return code;
      }
    }
    return "AU";
  } catch {
    return "AU";
  }
}

function getFullyBuiltOption(country: string): HaveOption {
  // Country-specific brand examples
  const brandsByCountry: Record<string, string> = {
    AU: "Jayco, Bushwakka, Patriot Campers",
    NZ: "Jayco, Trakmaster, Opus",
    US: "Airstream, Winnebago, Lance",
    CA: "Airstream, Northlander, Bigfoot",
    UK: "Bailey, Swift, Elddis",
    ZA: "Jurgens, Echo, Conqueror",
    DE: "Knaus, Dethleffs, Hobby",
    FR: "Trigano, Rapido, Adria",
    NL: "Knaus, Fendt, Adria",
  };

  const euCountries = new Set(["DE", "FR", "NL", "BE", "AT", "CH", "ES", "IT", "PT", "SE", "NO", "DK", "FI", "PL"]);
  const effectiveCountry = euCountries.has(country) ? country : (brandsByCountry[country] ? country : "AU");
  const brands = brandsByCountry[effectiveCountry] ?? brandsByCountry.AU;

  return {
    id: "factory_built",
    icon: "ri-roadster-line",
    color: "var(--color-build)",
    title: "Factory-built rig",
    subtitle: brands,
    desc: "You bought a factory-built caravan, camper trailer or motorhome. You want to import the known factory spec and see what's actually in it.",
    image: "https://readdy.ai/api/search-image?query=editorial%20photograph%20of%20a%20modern%20factory-built%20off-road%20caravan%20parked%20on%20a%20rugged%20mountain%20dirt%20road%20at%20late%20afternoon%2C%20rich%20earth%20tones%20with%20deep%20confident%20shadows%2C%20solid%20and%20established%20feeling%2C%20all-terrain%20tires%20and%20solar%20panels%20on%20roof%2C%20muted%20sophisticated%20palette%20of%20deep%20walnut%20brown%20and%20slate%2C%20no%20people%20no%20text&width=600&height=400&seq=have-factory-v4&orientation=landscape",
    disabled: true,
    disabledReason: "Coming soon — we're validating factory specs from the community",
  };
}

function buildHaveOptions(country: string): HaveOption[] {
  return [
    {
      id: "nothing",
      icon: "ri-seedling-line",
      color: "var(--color-learn)",
      title: "Nothing yet",
      subtitle: "Starting from scratch",
      desc: "You haven't bought anything yet. You want to figure out what you need before you spend a cent.",
      image: "https://readdy.ai/api/search-image?query=aspirational%20cool%20morning%20light%20streaming%20through%20large%20workshop%20windows%20onto%20a%20clean%20empty%20workbench%20with%20a%20fresh%20notebook%20and%20pencil%2C%20pale%20blue%20and%20soft%20white%20tones%20creating%20a%20dreamy%20beginning%20feeling%2C%20minimalist%20clean%20workspace%20filled%20with%20possibility%20and%20promise%2C%20desaturated%20sophisticated%20palette%2C%20documentary%20photography%20style%2C%20shallow%20depth%20of%20field%2C%20no%20people%20no%20text&width=600&height=400&seq=have-nothing-v4&orientation=landscape",
    },
    {
      id: "some_gear",
      icon: "ri-tools-line",
      color: "var(--color-success)",
      title: "Some gear / Upgrading",
      subtitle: "Battery, panels, inverter — bits and pieces",
      desc: "You've bought some stuff or you're part-way through a build. You want to check it all works together, figure out what's missing, or plan your next upgrade.",
      image: "https://readdy.ai/api/search-image?query=editorial%20photograph%20of%20a%20half-built%20camper%20van%20conversion%20interior%20mid-project%2C%20one%20side%20has%20fresh%20timber%20cabinetry%20and%20wiring%20partially%20installed%20while%20the%20other%20side%20is%20still%20bare%20metal%2C%20a%20lithium%20battery%20sits%20on%20the%20floor%20next%20to%20a%20solar%20charge%20controller%20still%20in%20its%20box%2C%20tools%20and%20cable%20rolls%20on%20a%20workbench%20nearby%2C%20warm%20workshop%20light%20casting%20soft%20shadows%2C%20the%20scene%20clearly%20shows%20an%20upgrade%20or%20build%20in%20progress%20not%20yet%20finished%2C%20muted%20sophisticated%20palette%20of%20warm%20timber%20honey%20and%20cool%20steel%20grey%2C%20no%20people%20no%20text&width=600&height=400&seq=have-gear-v9&orientation=landscape",
    },
    {
      id: "fully_built",
      icon: "ri-home-4-line",
      color: "var(--color-learn)",
      title: "Fully built",
      subtitle: "Already running, just need help",
      desc: "Your rig is done and working. You want to log it for monitoring, plan a trip, troubleshoot something, or upgrade a component.",
      image: "https://readdy.ai/api/search-image?query=cozy%20converted%20camper%20van%20interior%20at%20twilight%20with%20warm%20dim%20LED%20strip%20lighting%20illuminating%20timber%20cabinetry%20and%20soft%20furnishings%2C%20a%20small%20dining%20nook%20with%20cushions%20and%20a%20potted%20plant%2C%20solar%20monitoring%20tablet%20glowing%20softly%20on%20the%20wall%2C%20intimate%20lived-in%20home%20feeling%20with%20soft%20bokeh%20through%20the%20rear%20windows%20showing%20dusk%20sky%2C%20darker%20intimate%20atmosphere%20with%20muted%20sophisticated%20palette%20of%20deep%20charcoal%20warm%20amber%20glow%20and%20timber%20brown%2C%20no%20people%20no%20text&width=600&height=400&seq=have-built-v5&orientation=landscape",
    },
    getFullyBuiltOption(country),
  ];
}

interface Props {
  onSelect: (haveType: HaveType) => void;
}

export default function HaveSelector({ onSelect }: Props) {
  const [hovered, setHovered] = useState<HaveType | null>(null);
  const [country, setCountry] = useState<string>("AU");

  useEffect(() => {
    setCountry(detectCountry());
  }, []);

  const HAVE_OPTIONS = buildHaveOptions(country);

  return (
    <div className="w-full max-w-3xl mx-auto px-4 md:px-6 py-8 md:py-12">
      {/* Header */}
      <div className="text-center mb-10">
        <div
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full mb-4"
          style={{ background: "color-mix(in srgb, var(--color-success) 6%, transparent)", border: "1px solid color-mix(in srgb, var(--color-success) 15%, transparent)" }}
        >
          <i className="ri-add-circle-line text-xs" style={{ color: "var(--color-success)" }} />
          <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: "var(--color-success)" }}>
            New Rig
          </span>
        </div>
        <h1
          className="text-3xl md:text-4xl font-black mb-3 leading-tight"
          style={{ color: "var(--color-ink, #1c2b1e)", letterSpacing: "-0.02em" }}
        >
          What do you have right now?
        </h1>
        <p
          className="text-sm md:text-base max-w-md mx-auto leading-relaxed"
          style={{ color: "var(--color-ink-muted, #4a5d4e)" }}
        >
          Be honest — there's no wrong answer. This tells us where to start so we don't waste your time.
        </p>
        <p
          className="text-xs mt-2 inline-flex items-center gap-1.5 max-w-md mx-auto"
          style={{ color: "var(--color-ink-faint, #8a9a8e)" }}
        >
          <i className="ri-information-line" />
          Why we ask: Your starting point determines which tools we show you first — and what we skip.
        </p>
      </div>

      {/* Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-8">
        {HAVE_OPTIONS.map((opt) => {
          const isHovered = hovered === opt.id;
          const isDisabled = opt.disabled ?? false;
          return (
            <button
              key={opt.id}
              onClick={() => {
                if (isDisabled) return;
                hapticManager.trigger("buttonPress");
                soundManager.play("buttonClick");
                onSelect(opt.id);
              }}
              onMouseEnter={() => setHovered(opt.id)}
              onMouseLeave={() => setHovered(null)}
              disabled={isDisabled}
              className="group flex flex-col text-left rounded-2xl border-2 overflow-hidden cursor-pointer transition-all duration-300 relative disabled:cursor-not-allowed"
              style={{
                background: "var(--color-card, #faf8f4)",
                borderColor: isDisabled
                  ? "var(--color-border, #e8e4dc)"
                  : isHovered
                    ? `color-mix(in srgb, ${opt.color} 31%, var(--color-border))`
                    : "var(--color-border, #e8e4dc)",
                transform: isDisabled ? "none" : isHovered ? "translateY(-3px)" : "none",
                opacity: isDisabled ? 0.6 : 1,
              }}
            >
              {/* Image — taller when few cards, centered crop */}
              <div className="relative w-full h-[180px] overflow-hidden">
                <img
                  src={opt.image}
                  alt={opt.title}
                  className="w-full h-full object-cover object-center transition-transform duration-700 group-hover:scale-105"
                  loading="lazy"
                  style={{ filter: isDisabled ? "grayscale(60%)" : "none" }}
                />
                {/* Subtle gradient for text safety */}
                <div
                  className="absolute inset-0"
                  style={{
                    background: "linear-gradient(to top, rgba(0,0,0,0.25) 0%, transparent 50%)",
                  }}
                />
                {/* Coming Soon badge overlay */}
                {isDisabled && (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div
                      className="px-3 py-1.5 rounded-full text-[10px] font-black uppercase tracking-wider"
                      style={{
                        background: "rgba(255,255,255,0.92)",
                        color: "var(--color-ink-muted, #6b7c6e)",
                        border: "1px solid var(--color-border, #e8e4dc)",
                        backdropFilter: "blur(4px)",
                      }}
                    >
                      <i className="ri-time-line mr-1" />
                      Coming Soon
                    </div>
                  </div>
                )}
              </div>

              {/* Body */}
              <div className="flex flex-col flex-1 p-4 gap-2.5">
                {/* Title + subtitle */}
                <div>
                  <p
                    className="text-[10px] font-bold uppercase tracking-wider mb-0.5"
                    style={{ color: isDisabled ? "var(--color-ink-faint, #8a9a8e)" : opt.color }}
                  >
                    {opt.subtitle}
                  </p>
                  <h3
                    className="text-base font-extrabold leading-tight"
                    style={{ color: isDisabled ? "var(--color-ink-faint, #8a9a8e)" : "var(--color-ink, #1c2b1e)" }}
                  >
                    {opt.title}
                  </h3>
                </div>

                {/* Description */}
                <p
                  className="text-xs leading-relaxed flex-1"
                  style={{ color: isDisabled ? "var(--color-ink-faint, #8a9a8e)" : "var(--color-ink-muted, #4a5d4e)" }}
                >
                  {isDisabled ? opt.disabledReason : opt.desc}
                </p>

                {/* Upgrade hint badge */}
                {opt.upgradeHint && !isDisabled && (
                  <div
                    className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[10px] font-semibold"
                    style={{
                      background: `color-mix(in srgb, ${opt.color} 6%, transparent)`,
                      color: opt.color,
                      border: `1px solid color-mix(in srgb, ${opt.color} 13%, transparent)`,
                    }}
                  >
                    <i className="ri-shield-check-line text-[10px]" />
                    {opt.upgradeHint}
                  </div>
                )}

                {/* CTA row — unified */}
                <div
                  className="flex items-center justify-between pt-2.5 border-t"
                  style={{ borderColor: "var(--color-border-light, #f0ece4)" }}
                >
                  <span
                    className="text-[10px] font-semibold uppercase tracking-wider"
                    style={{ color: isDisabled ? "var(--color-ink-faint, #8a9a8e)" : opt.color }}
                  >
                    {isDisabled ? "Check back later" : "This is me"}
                  </span>
                  <div
                    className="w-6 h-6 flex items-center justify-center rounded-full border transition-all duration-200"
                    style={{
                      borderColor: isDisabled ? "var(--color-border, #e8e4dc)" : `color-mix(in srgb, ${opt.color} 25%, transparent)`,
                      background: "transparent",
                    }}
                  >
                    <i
                      className={isDisabled ? "ri-time-line text-xs" : "ri-arrow-right-line text-xs"}
                      style={{ color: isDisabled ? "var(--color-ink-faint, #8a9a8e)" : opt.color }}
                    />
                  </div>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Bottom hint */}
      <p className="text-center text-xs" style={{ color: "var(--color-ink-faint, #8a9a8e)" }}>
        Not sure? Pick the closest one — you can always change it later.
      </p>
    </div>
  );
}