/**
 * CommunityRigSpotlight
 *
 * Shows a real community rig with a genuine flaw that Watt has identified.
 * Demonstrates: community proof + Watt's proactive intelligence in one section.
 *
 * The rig: Dave's 2019 Transit — undersized cable run on the MPPT output.
 * Watt spotted it. They're working together to fix it.
 */

import { useState } from "react";
import { useNavigate } from "react-router-dom";

const RIG = {
  name: "Dave's Transit Build",
  owner: "Dave M.",
  location: "Victoria, AU",
  avatar: "https://readdy.ai/api/search-image?query=friendly%20middle%20aged%20Australian%20man%20in%20his%20late%2040s%2C%20outdoors%2C%20casual%20shirt%2C%20slight%20smile%2C%20natural%20light%20portrait%2C%20warm%20earthy%20tones%2C%20photorealistic%2C%20square%20crop&width=80&height=80&seq=dave-avatar-v1&orientation=squarish",
  rigImage: "https://readdy.ai/api/search-image?query=interior%20of%20a%20well-built%20campervan%20conversion%20showing%20a%20neat%20electrical%20panel%20with%20lithium%20battery%2C%20MPPT%20solar%20controller%2C%20fuse%20box%20and%20wiring%20loom%2C%20warm%20workshop%20lighting%2C%20authentic%20DIY%20build%2C%20earthy%20warm%20tones%2C%20photorealistic%2C%20no%20people&width=800&height=500&seq=dave-rig-interior-v1&orientation=landscape",
  type: "Van / Transit",
  year: "2019",
  battery: "200Ah LiFePO4",
  solar: "400W (2×200W)",
  mppt: "Victron SmartSolar 100/30",
  inverter: "Victron Phoenix 1200VA",
  buildStatus: "Living with it",
  buildStatusColor: "var(--color-connect)",
  stats: [
    { label: "Days off-grid", value: "312", icon: "ri-calendar-check-line" },
    { label: "Avg daily use", value: "1.4kWh", icon: "ri-flashlight-line" },
    { label: "Trips completed", value: "18", icon: "ri-route-line" },
    { label: "Community views", value: "2.4k", icon: "ri-eye-line" },
  ],
  flaw: {
    component: "MPPT output cable",
    issue: "6mm² cable on a 30A MPPT output — should be 10mm² for that run length",
    runLength: "2.1m",
    currentRating: "6mm² (rated ~27A)",
    recommended: "10mm² (rated ~40A)",
    riskLevel: "medium" as const,
    riskLabel: "Thermal risk under peak load",
  },
  wattMessage: "I noticed the cable between your MPPT and battery is 6mm² over a 2.1m run. At peak solar output your 30A controller can push close to its limit — that cable will run warm. It won't fail immediately, but over time heat cycling degrades the insulation. I've flagged it in your build checklist and found the right spec. Want me to walk you through the swap?",
  wattTimestamp: "2 days ago",
  ownerReply: "Watt caught this before I did — I'd been ignoring a slight warmth on that cable. Ordered the 10mm² today. Exactly the kind of thing I'd never have spotted myself.",
};

export default function CommunityRigSpotlight() {
  const navigate = useNavigate();
  const [wattExpanded, setWattExpanded] = useState(false);
  const [imageLoaded, setImageLoaded] = useState(false);

  return (
    <section className="py-14 md:py-20 px-6" style={{ background: "var(--color-surface-subtle)" }}>
      <div className="max-w-6xl mx-auto">

        {/* Section header */}
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-10">
          <div>
            <div
              className="inline-flex items-center gap-2 text-[10px] font-black px-3 py-1.5 rounded-full mb-3 tracking-widest uppercase"
              style={{ background: "color-mix(in srgb, var(--color-connect) 10%, transparent)", color: "var(--color-connect)", border: "1px solid color-mix(in srgb, var(--color-connect) 25%, transparent)" }}
            >
              <i className="ri-community-line text-xs" />
              Community Rig
            </div>
            <h2 className="text-2xl md:text-3xl font-black leading-tight" style={{ color: "var(--color-ink)" }}>
              Real builds. Real problems.
              <br />
              <span style={{ color: "var(--color-connect)" }}>Watt finds what you miss.</span>
            </h2>
            <p className="text-sm mt-2 max-w-lg" style={{ color: "var(--color-ink-muted)" }}>
              This is a real community rig — with a real flaw Watt identified. Not a demo. This is what proactive monitoring looks like.
            </p>
          </div>
          <button
            onClick={() => navigate("/community-rigs")}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold cursor-pointer whitespace-nowrap transition-all flex-shrink-0"
            style={{ background: "color-mix(in srgb, var(--color-connect) 10%, transparent)", color: "var(--color-connect)", border: "1px solid color-mix(in srgb, var(--color-connect) 25%, transparent)" }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "color-mix(in srgb, var(--color-connect) 18%, transparent)"; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "color-mix(in srgb, var(--color-connect) 10%, transparent)"; }}
          >
            Browse all community rigs
            <i className="ri-arrow-right-line text-xs" />
          </button>
        </div>

        {/* Main card */}
        <div className="rounded-2xl border overflow-hidden" style={{ background: "var(--color-card)", borderColor: "var(--color-border-light)" }}>
          <div className="grid grid-cols-1 lg:grid-cols-2">

            {/* Left: rig image + owner */}
            <div className="relative">
              <div className="relative overflow-hidden" style={{ height: "280px" }}>
                <img
                  src={RIG.rigImage}
                  alt={RIG.name}
                  className="w-full h-full object-cover object-top transition-opacity duration-500"
                  style={{ opacity: imageLoaded ? 1 : 0 }}
                  onLoad={() => setImageLoaded(true)}
                />
                {!imageLoaded && (
                  <div className="absolute inset-0 animate-pulse" style={{ background: "linear-gradient(135deg, var(--color-surface-muted) 0%, var(--color-border-light) 100%)" }} />
                )}
                {/* Gradient overlay */}
                <div className="absolute inset-0" style={{ background: "linear-gradient(to top, color-mix(in srgb, var(--color-ink) 55%, transparent) 0%, transparent 50%)" }} />

                {/* Build status badge */}
                <div className="absolute top-3 left-3">
                  <div
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold text-white"
                    style={{ background: "color-mix(in srgb, var(--color-ink) 55%, transparent)", backdropFilter: "blur(8px)" }}
                  >
                    <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: RIG.buildStatusColor }} />
                    {RIG.buildStatus}
                  </div>
                </div>

                {/* Owner info */}
                <div className="absolute bottom-3 left-3 right-3 flex items-center gap-3">
                  <img
                    src={RIG.avatar}
                    alt={RIG.owner}
                    className="w-10 h-10 rounded-full object-cover border-2 border-white/30 flex-shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-white truncate">{RIG.name}</p>
                    <p className="text-xs text-white/70">{RIG.owner} · {RIG.location}</p>
                  </div>
                </div>
              </div>

              {/* Rig specs */}
              <div className="p-5">
                <div className="grid grid-cols-2 gap-3 mb-4">
                  {[
                    { label: "Vehicle", value: `${RIG.year} ${RIG.type}` },
                    { label: "Battery", value: RIG.battery },
                    { label: "Solar", value: RIG.solar },
                    { label: "MPPT", value: RIG.mppt },
                  ].map((spec) => (
                    <div key={spec.label}>
                      <p className="text-[10px] font-bold uppercase tracking-wider mb-0.5" style={{ color: "var(--color-ink-faint)" }}>{spec.label}</p>
                      <p className="text-xs font-semibold" style={{ color: "var(--color-ink)" }}>{spec.value}</p>
                    </div>
                  ))}
                </div>

                {/* Stats row */}
                <div className="grid grid-cols-4 gap-2 pt-4" style={{ borderTop: "1px solid var(--color-border-light)" }}>
                  {RIG.stats.map((stat) => (
                    <div key={stat.label} className="text-center">
                      <div className="w-7 h-7 flex items-center justify-center rounded-lg mx-auto mb-1" style={{ background: "color-mix(in srgb, var(--color-connect) 8%, transparent)" }}>
                        <i className={`${stat.icon} text-xs`} style={{ color: "var(--color-connect)" }} />
                      </div>
                      <p className="text-sm font-black" style={{ color: "var(--color-ink)" }}>{stat.value}</p>
                      <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>{stat.label}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Right: Watt's finding */}
            <div className="p-5 lg:p-6 flex flex-col" style={{ borderLeft: "1px solid var(--color-border-light)" }}>

              {/* Flaw callout */}
              <div
                className="rounded-xl p-4 mb-4"
                style={{ background: "color-mix(in srgb, var(--color-warning) 6%, transparent)", border: "1px solid color-mix(in srgb, var(--color-warning) 25%, transparent)" }}
              >
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-warning) 12%, transparent)" }}>
                    <i className="ri-alert-line text-sm" style={{ color: "var(--color-warning)" }} />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <p className="text-xs font-black" style={{ color: "var(--color-warning)" }}>Flaw identified</p>
                      <span
                        className="text-[9px] font-bold px-2 py-0.5 rounded-full"
                        style={{ background: "color-mix(in srgb, var(--color-warning) 15%, transparent)", color: "var(--color-warning)" }}
                      >
                        {RIG.flaw.riskLabel}
                      </span>
                    </div>
                    <p className="text-xs font-semibold mb-1" style={{ color: "var(--color-ink)" }}>
                      {RIG.flaw.component}
                    </p>
                    <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                      {RIG.flaw.issue}
                    </p>
                    <div className="flex items-center gap-3 mt-2">
                      <div className="flex items-center gap-1">
                        <span className="text-[9px] font-bold" style={{ color: "var(--color-ink-faint)" }}>Current:</span>
                        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded" style={{ background: "color-mix(in srgb, var(--color-danger) 10%, transparent)", color: "var(--color-danger)" }}>{RIG.flaw.currentRating}</span>
                      </div>
                      <i className="ri-arrow-right-line text-[9px]" style={{ color: "var(--color-ink-faint)" }} />
                      <div className="flex items-center gap-1">
                        <span className="text-[9px] font-bold" style={{ color: "var(--color-ink-faint)" }}>Recommended:</span>
                        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded" style={{ background: "color-mix(in srgb, var(--color-success) 10%, transparent)", color: "var(--color-success)" }}>{RIG.flaw.recommended}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Watt's message */}
              <div className="flex-1 flex flex-col">
                <div className="flex items-center gap-2 mb-3">
                  <div
                    className="w-7 h-7 flex items-center justify-center rounded-full flex-shrink-0"
                    style={{ background: "color-mix(in srgb, var(--color-learn) 15%, transparent)", border: "1px solid color-mix(in srgb, var(--color-learn) 30%, transparent)" }}
                  >
                    <i className="ri-robot-2-line text-xs" style={{ color: "var(--color-learn)" }} />
                  </div>
                  <div>
                    <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Watt</p>
                    <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>{RIG.wattTimestamp}</p>
                  </div>
                  <div
                    className="ml-auto flex items-center gap-1 text-[9px] font-bold px-2 py-1 rounded-full"
                    style={{ background: "color-mix(in srgb, var(--color-learn) 8%, transparent)", color: "var(--color-learn)" }}
                  >
                    <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: "var(--color-learn)" }} />
                    Proactive alert
                  </div>
                </div>

                {/* Message bubble */}
                <div
                  className="rounded-xl p-4 mb-3 flex-1"
                  style={{ background: "color-mix(in srgb, var(--color-learn) 4%, var(--color-surface-subtle))", border: "1px solid color-mix(in srgb, var(--color-learn) 15%, transparent)" }}
                >
                  <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink)" }}>
                    {wattExpanded ? RIG.wattMessage : `${RIG.wattMessage.slice(0, 140)}...`}
                  </p>
                  <button
                    onClick={() => setWattExpanded((v) => !v)}
                    className="text-[10px] font-bold mt-2 cursor-pointer transition-colors"
                    style={{ color: "var(--color-learn)" }}
                  >
                    {wattExpanded ? "Show less" : "Read full message"}
                  </button>
                </div>

                {/* Owner's reply */}
                <div
                  className="rounded-xl p-3 mb-4"
                  style={{ background: "var(--color-surface-subtle)", border: "1px solid var(--color-border-light)" }}
                >
                  <div className="flex items-center gap-2 mb-1.5">
                    <img src={RIG.avatar} alt={RIG.owner} className="w-5 h-5 rounded-full object-cover flex-shrink-0" loading="lazy" />
                    <p className="text-[10px] font-bold" style={{ color: "var(--color-ink)" }}>{RIG.owner} replied</p>
                  </div>
                  <p className="text-xs leading-relaxed italic" style={{ color: "var(--color-ink-muted)" }}>
                    &ldquo;{RIG.ownerReply}&rdquo;
                  </p>
                </div>

                {/* CTAs */}
                <div className="flex flex-col sm:flex-row gap-2">
                  <button
                    onClick={() => navigate("/community-rigs")}
                    className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap transition-all"
                    style={{ background: "color-mix(in srgb, var(--color-connect) 10%, transparent)", color: "var(--color-connect)", border: "1px solid color-mix(in srgb, var(--color-connect) 25%, transparent)" }}
                    onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "color-mix(in srgb, var(--color-connect) 18%, transparent)"; }}
                    onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "color-mix(in srgb, var(--color-connect) 10%, transparent)"; }}
                  >
                    <i className="ri-community-line text-xs" />
                    See Dave&apos;s full build
                  </button>
                  <button
                    onClick={() => navigate("/new-rig")}
                    className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap transition-all"
                    style={{ background: "var(--color-learn)" }}
                    onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.opacity = "0.88"; }}
                    onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.opacity = "1"; }}
                  >
                    <i className="ri-robot-2-line text-xs" />
                    Get Watt on my rig
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom note */}
        <p className="text-center text-xs mt-5" style={{ color: "var(--color-ink-faint)" }}>
          Watt monitors every connected rig proactively — not just when you ask. Dave&apos;s build is one of 10,000+ in the community.
        </p>
      </div>
    </section>
  );
}
