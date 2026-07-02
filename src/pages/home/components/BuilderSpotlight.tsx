import { useState } from "react";
import { Link } from "react-router-dom";
import { useScrollReveal } from "@/hooks/useScrollReveal";
import { trackEvent } from "@/lib/telemetry";

interface Spotlight {
  id: string;
  name: string;
  role: string;
  rig: string;
  location: string;
  quote: string;
  cta: string;
  ctaTo: string;
  image: string;
  avatar: string;
  stats: { label: string; value: string }[];
}

const SPOTLIGHTS: Spotlight[] = [
  {
    id: "sarah",
    name: "Sarah M.",
    role: "Full-time vanlifer",
    rig: "2019 Mercedes Sprinter 144",
    location: "Queensland, Australia",
    quote:
      "I was overwhelmed until I sized my system here. Now I haven't plugged into shore power in 8 months. The load calculator caught my fridge overdraw before it killed my battery.",
    cta: "See how she built it",
    ctaTo: "/community-rigs",
    image:
      "https://readdy.ai/api/search-image?query=A white Mercedes Sprinter camper van conversion parked at a remote desert campsite in Australia at golden hour sunset, solar panels glinting on the roof, camp chairs and a small table set up beside the van, vast red ochre landscape with sparse eucalyptus trees, warm amber and burnt sienna tones throughout, professional documentary travel photography, no blue or purple tones, shallow depth of field on the van, cinematic warm light",
    avatar:
      "https://readdy.ai/api/search-image?query=Portrait headshot of a young woman with sun-bleached hair and a warm natural smile, wearing a simple linen shirt, outdoor natural light, neutral warm earthy background, documentary style portrait photography, warm amber and ochre tones, no blue or purple",
    stats: [
      { label: "Months off-grid", value: "8" },
      { label: "System size", value: "400W / 200Ah" },
      { label: "Load audit time", value: "4 min" },
    ],
  },
  {
    id: "marcus",
    name: "Marcus T.",
    role: "Weekend warrior",
    rig: "Ford Transit Custom",
    location: "Cornwall, UK",
    quote:
      "I camp maybe 10 weekends a year. Didn't want to over-build. The wizard sized me at 200W and 100Ah — saved me £800 on battery I didn't need. First trip: 3 days, never dropped below 72%.",
    cta: "Browse weekend builds",
    ctaTo: "/community-rigs",
    image:
      "https://readdy.ai/api/search-image?query=A grey Ford Transit Custom camper van parked on a grassy clifftop overlooking the ocean in Cornwall UK at sunset, wildflowers in the foreground, warm golden light on the van body, solar panel visible on the roof, Atlantic ocean in the background with warm amber sunset reflections, no blue sky tones, earthy warm ochre and sage tones, professional travel documentary photography, cinematic composition",
    avatar:
      "https://readdy.ai/api/search-image?query=Portrait headshot of a middle-aged man with a short beard and friendly expression, wearing a casual flannel shirt, outdoor natural warm light, neutral earthy background, documentary style portrait photography, warm amber and brown tones, no blue or purple",
    stats: [
      { label: "Trips per year", value: "10" },
      { label: "System size", value: "200W / 100Ah" },
      { label: "Savings", value: "£800" },
    ],
  },
];

export default function BuilderSpotlight() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [ref, visible] = useScrollReveal<HTMLDivElement>({ threshold: 0.12 });
  const spotlight = SPOTLIGHTS[activeIndex];

  return (
    <section className="w-full py-14 md:py-20" style={{ background: "var(--color-surface)" }}>
      <div
        ref={ref}
        className={`max-w-6xl mx-auto px-4 md:px-6 transition-all duration-700 ${
          visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"
        }`}
      >
        {/* Section header */}
        <div className="text-center mb-10">
          <span
            className="inline-flex items-center gap-1.5 text-[10px] font-bold px-3 py-1 rounded-full mb-3"
            style={{
              background: "color-mix(in srgb, var(--color-build) 10%, var(--color-surface-muted))",
              color: "var(--color-build)",
            }}
          >
            <i className="ri-user-star-line text-[10px]" />
            Builder Spotlight
          </span>
          <h2 className="text-2xl md:text-3xl font-bold mb-2" style={{ color: "var(--color-ink)" }}>
            Real builds. Real results.
          </h2>
          <p className="text-sm max-w-lg mx-auto" style={{ color: "var(--color-ink-muted)" }}>
            Members who started exactly where you are — and now run their systems with confidence.
          </p>
        </div>

        {/* Spotlight card */}
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-0 rounded-2xl overflow-hidden border" style={{ borderColor: "var(--color-border-light)", background: "var(--color-card)" }}>
          {/* Image — 3 cols on desktop */}
          <div className="lg:col-span-3 relative min-h-[280px] lg:min-h-[400px] overflow-hidden">
            <img
              src={spotlight.image}
              alt={`${spotlight.name}'s ${spotlight.rig}`}
              className="w-full h-full object-cover object-top"
              loading="lazy"
            />
            <div
              className="absolute inset-0"
              style={{
                background: "linear-gradient(to top, color-mix(in srgb, var(--color-ink) 55%, transparent) 0%, transparent 50%)",
              }}
            />
            {/* Quote overlay on image */}
            <div className="absolute bottom-0 left-0 right-0 p-5 md:p-7">
              <p className="text-sm md:text-base text-white/95 leading-relaxed italic mb-3">
                &ldquo;{spotlight.quote}&rdquo;
              </p>
              <div className="flex items-center gap-3">
                <img
                  src={spotlight.avatar}
                  alt={spotlight.name}
                  className="w-10 h-10 rounded-full object-cover border-2 border-white/30"
                  loading="lazy"
                />
                <div>
                  <p className="text-sm font-bold text-white">{spotlight.name}</p>
                  <p className="text-xs text-white/60">
                    {spotlight.role} &middot; {spotlight.location}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Details — 2 cols on desktop */}
          <div className="lg:col-span-2 p-6 md:p-8 flex flex-col justify-between">
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: "var(--color-ink-faint)" }}>
                The Build
              </p>
              <h3 className="text-lg font-bold mb-1" style={{ color: "var(--color-ink)" }}>
                {spotlight.rig}
              </h3>
              <p className="text-sm mb-6" style={{ color: "var(--color-ink-muted)" }}>
                {spotlight.location}
              </p>

              {/* Stats */}
              <div className="grid grid-cols-3 gap-3 mb-6">
                {spotlight.stats.map((s) => (
                  <div
                    key={s.label}
                    className="text-center p-3 rounded-xl"
                    style={{ background: "var(--color-surface-muted)" }}
                  >
                    <p className="text-lg font-extrabold" style={{ color: "var(--color-build)" }}>
                      {s.value}
                    </p>
                    <p className="text-[10px] font-semibold uppercase tracking-wider mt-0.5" style={{ color: "var(--color-ink-faint)" }}>
                      {s.label}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <Link
              to={spotlight.ctaTo}
              onClick={() => trackEvent("builder_spotlight_cta_click", { builderId: spotlight.id })}
              className="inline-flex items-center justify-center gap-2 text-sm font-bold px-6 py-3 rounded-xl transition-all cursor-pointer whitespace-nowrap text-white"
              style={{ background: "var(--color-build)" }}
            >
              {spotlight.cta}
              <i className="ri-arrow-right-line text-xs" />
            </Link>
          </div>
        </div>

        {/* Pagination dots */}
        <div className="flex items-center justify-center gap-2 mt-6">
          {SPOTLIGHTS.map((_, i) => (
            <button
              key={i}
              onClick={() => setActiveIndex(i)}
              className="cursor-pointer transition-all duration-300"
              style={{
                width: activeIndex === i ? 24 : 8,
                height: 8,
                borderRadius: 999,
                background: activeIndex === i ? "var(--color-build)" : "var(--color-border-light)",
              }}
              aria-label={`View ${SPOTLIGHTS[i].name}'s spotlight`}
            />
          ))}
        </div>
      </div>
    </section>
  );
}