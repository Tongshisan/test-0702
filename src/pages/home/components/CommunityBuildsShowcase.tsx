import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/lib/supabase";

// ── Theme tokens — all CSS variables for palette-awareness ────────────────────
const ACCENT = "var(--color-learn)";
const AMBER = "var(--color-build)";
const TEXT = "var(--color-ink)";
const TEXT_MUTED = "var(--color-ink-muted)";
const TEXT_FAINT = "var(--color-ink-faint)";
const BG = "var(--color-surface-subtle)";
const BG_ALT = "var(--color-surface-muted)";
const BORDER = "var(--color-border-light)";
const WHITE = "var(--color-card)";

const BUILDS = [
  {
    id: "au-van-01",
    region: "AU",
    regionFlag: "🇦🇺",
    builderName: "Matt K.",
    buildName: "Troopy Overland Rig",
    systemType: "van",
    systemTypeLabel: "4WD / Troopy",
    systemTypeIcon: "ri-car-line",
    systemTypeColor: ACCENT,
    voltage: 12,
    location: "Perth, WA",
    avgSunHours: 6.2,
    autonomyDays: 3,
    totalCost: "$3,850",
    currency: "AUD",
    imageUrl: "https://readdy.ai/api/search-image?query=Toyota%20Land%20Cruiser%2070%20series%20Troopy%20overland%20expedition%20vehicle%20parked%20in%20Australian%20outback%20red%20dirt%20landscape%20with%20green%20spinifex%20grass%2C%20roof%20rack%20with%20solar%20panels%2C%20golden%20hour%20warm%20light%2C%20adventure%20off-grid%20build%2C%20wide%20angle%20photorealistic&width=600&height=380&seq=au-troopy-forest-2025&orientation=landscape",
    specs: {
      battery: "2× Battle Born 100Ah LiFePO4 (200Ah / 2.4kWh)",
      solar: "2× 200W Enerdrive ePOWER panels (400W total)",
      mppt: "Victron SmartSolar MPPT 100/30",
      inverter: "Victron Phoenix 12/1200 Pure Sine",
      dcdc: "Enerdrive ePOWER 40A DC-DC Charger",
    },
    totalWatts: 400,
    totalAh: 200,
    usableWh: 2400,
    tags: ["overland", "lifepo4", "victron", "4wd"],
    upvotes: 142,
    views: 2840,
    highlight: "6.2h sun · 3-day autonomy",
  },
  {
    id: "eu-van-01",
    region: "EU",
    regionFlag: "🇩🇪",
    builderName: "Lukas B.",
    buildName: "Sprinter Stealth Build",
    systemType: "van",
    systemTypeLabel: "Van / Campervan",
    systemTypeIcon: "ri-car-line",
    systemTypeColor: ACCENT,
    voltage: 12,
    location: "Munich, Bavaria",
    avgSunHours: 4.1,
    autonomyDays: 2,
    totalCost: "€2,950",
    currency: "EUR",
    imageUrl: "https://readdy.ai/api/search-image?query=Mercedes%20Sprinter%20campervan%20parked%20in%20lush%20European%20alpine%20forest%20clearing%2C%20tall%20pine%20trees%20surrounding%2C%20soft%20morning%20mist%2C%20solar%20panels%20on%20roof%2C%20peaceful%20nature%20setting%2C%20photorealistic%20warm%20light&width=600&height=380&seq=eu-sprinter-forest-2025&orientation=landscape",
    specs: {
      battery: "Victron LiFePO4 200Ah Smart (2.56kWh)",
      solar: "3× 175W Victron BlueSolar panels (525W total)",
      mppt: "Victron SmartSolar MPPT 75/15",
      inverter: "Victron MultiPlus-II 12/800",
      dcdc: "Victron Orion-Tr Smart 12/12-30A",
    },
    totalWatts: 525,
    totalAh: 200,
    usableWh: 2560,
    tags: ["stealth", "victron", "sprinter", "europe"],
    upvotes: 118,
    views: 2210,
    highlight: "Full Victron ecosystem · BT monitoring",
  },
  {
    id: "uk-narrowboat-01",
    region: "UK",
    regionFlag: "🇬🇧",
    builderName: "Sarah T.",
    buildName: "Canal Narrowboat Liveaboard",
    systemType: "marine",
    systemTypeLabel: "Narrowboat",
    systemTypeIcon: "ri-ship-line",
    systemTypeColor: AMBER,
    voltage: 12,
    location: "Oxford Canal, England",
    avgSunHours: 3.2,
    autonomyDays: 2,
    totalCost: "£2,200",
    currency: "GBP",
    imageUrl: "https://readdy.ai/api/search-image?query=traditional%20British%20narrowboat%20on%20English%20canal%20with%20solar%20panels%20on%20roof%2C%20colourful%20painted%20boat%2C%20lush%20green%20canal%20banks%2C%20weeping%20willows%2C%20peaceful%20English%20countryside%20waterway%2C%20summer%20afternoon%20golden%20light%2C%20photorealistic&width=600&height=380&seq=uk-narrowboat-forest-2025&orientation=landscape",
    specs: {
      battery: "2× Renogy 100Ah LiFePO4 (200Ah / 2.56kWh)",
      solar: "2× 175W Renogy Rigid panels (350W total)",
      mppt: "Renogy Wanderer Li 30A MPPT",
      inverter: "Renogy 1000W Pure Sine Inverter",
      dcdc: "Sterling Power BB1230 30A B2B",
    },
    totalWatts: 350,
    totalAh: 200,
    usableWh: 2560,
    tags: ["narrowboat", "liveaboard", "renogy", "marine"],
    upvotes: 97,
    views: 1890,
    highlight: "Liveaboard · engine alternator charging",
  },
  {
    id: "us-cabin-01",
    region: "US",
    regionFlag: "🇺🇸",
    builderName: "Jake R.",
    buildName: "Montana Off-Grid Cabin",
    systemType: "cabin",
    systemTypeLabel: "Off-Grid Cabin",
    systemTypeIcon: "ri-home-3-line",
    systemTypeColor: ACCENT,
    voltage: 12,
    location: "Bozeman, Montana",
    avgSunHours: 5.4,
    autonomyDays: 4,
    totalCost: "$4,200",
    currency: "USD",
    imageUrl: "https://readdy.ai/api/search-image?query=rustic%20off-grid%20log%20cabin%20in%20Montana%20wilderness%20with%20solar%20panels%20on%20metal%20roof%2C%20dense%20pine%20forest%20surrounding%2C%20snow-capped%20mountains%20in%20background%2C%20clear%20blue%20sky%2C%20warm%20afternoon%20light%2C%20remote%20homestead%2C%20photorealistic%20wide%20angle&width=600&height=380&seq=us-cabin-forest-2025&orientation=landscape",
    specs: {
      battery: "3× Battle Born 100Ah LiFePO4 (300Ah / 3.84kWh)",
      solar: "4× 200W Renogy Rigid panels (800W total)",
      mppt: "Victron SmartSolar MPPT 100/50",
      inverter: "Victron MultiPlus 12/2000/80",
      dcdc: "—",
    },
    totalWatts: 800,
    totalAh: 300,
    usableWh: 3840,
    tags: ["cabin", "off-grid", "battle-born", "montana"],
    upvotes: 203,
    views: 4120,
    highlight: "800W solar · 4-day autonomy",
  },
];

interface LiveBuild {
  id: string;
  title: string;
  system_type: string;
  voltage: number;
  location_name: string | null;
  components: Record<string, unknown>;
  total_cost_aud: number | null;
  upvotes: number;
  views: number;
  created_at: string;
  hero_image_url: string | null;
  profiles?: { display_name: string | null } | null;
}

function BuildCardSkeleton() {
  return (
    <div className="rounded-2xl overflow-hidden flex flex-col" style={{ background: "var(--color-surface-subtle)", border: "1px solid var(--color-border-light)" }}>
      <div className="h-44 animate-pulse" style={{ background: "linear-gradient(90deg, var(--color-surface-muted) 25%, var(--color-surface) 50%, var(--color-surface-muted) 75%)", backgroundSize: "200% 100%", animation: "shimmer 1.5s infinite" }} />
      <div className="p-4 flex flex-col gap-3">
        <div className="h-4 w-3/4 rounded-lg animate-pulse" style={{ background: "var(--color-surface-muted)" }} />
        <div className="h-3 w-1/2 rounded-lg animate-pulse" style={{ background: "var(--color-surface-muted)" }} />
        <div className="flex flex-col gap-2 mt-1">
          {[0,1,2,3].map(i => <div key={i} className="h-3 rounded animate-pulse" style={{ background: "var(--color-surface-muted)", width: `${70 + i * 5}%` }} />)}
        </div>
        <div className="flex gap-2 mt-1">
          {[0,1,2].map(i => <div key={i} className="h-6 w-12 rounded-lg animate-pulse" style={{ background: "var(--color-surface-muted)" }} />)}
        </div>
        <div className="flex justify-between pt-2" style={{ borderTop: "1px solid var(--color-border-light)" }}>
          <div className="h-3 w-16 rounded animate-pulse" style={{ background: "var(--color-surface-muted)" }} />
          <div className="h-3 w-16 rounded animate-pulse" style={{ background: "var(--color-surface-muted)" }} />
        </div>
      </div>
    </div>
  );
}

function useLiveBuilds() {
  const [builds, setBuilds] = useState<LiveBuild[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    supabase
      .from("community_rigs")
      .select("id, title, system_type, voltage, location_name, components, total_cost_aud, upvotes, views, created_at, hero_image_url, profiles(display_name)")
      .eq("status", "approved")
      .order("upvotes", { ascending: false })
      .limit(4)
      .then(({ data }) => {
        if (data && data.length > 0) setBuilds(data as LiveBuild[]);
        setLoaded(true);
      })
      .catch(() => setLoaded(true));
  }, []);

  return { builds, loaded };
}

const TYPE_META: Record<string, { label: string; icon: string; color: string }> = {
  van:    { label: "Van / Campervan", icon: "ri-car-line",    color: ACCENT },
  rv:     { label: "RV / Motorhome",  icon: "ri-car-line",    color: AMBER },
  marine: { label: "Marine / Boat",   icon: "ri-ship-line",   color: AMBER },
  ute:    { label: "4WD / ute",       icon: "ri-car-line",    color: ACCENT },
  cabin:  { label: "Off-Grid Cabin",  icon: "ri-home-3-line", color: ACCENT },
  shed:   { label: "Shed / Property", icon: "ri-home-3-line", color: AMBER },
};

export default function CommunityBuildsShowcase() {
  const { builds: liveBuilds, loaded } = useLiveBuilds();
  const displayBuilds = loaded && liveBuilds.length >= 4 ? null : BUILDS;
  const showSkeletons = !loaded;

  return (
    <section className="px-6 py-20" style={{ background: WHITE, borderBottom: `1px solid ${BORDER}` }}>
      <div className="max-w-6xl mx-auto">

        {/* Header */}
        <div className="flex items-end justify-between mb-12 flex-wrap gap-4">
          <div>
            <span
              className="inline-flex items-center gap-2 text-xs font-bold px-4 py-1.5 rounded-full mb-4 tracking-widest uppercase"
              style={{ background: `${ACCENT}10`, border: `1px solid ${ACCENT}20`, color: ACCENT }}
            >
              <i className="ri-community-line" />
              Community Builds
            </span>
            <h2 className="text-3xl md:text-4xl font-extrabold leading-tight" style={{ color: TEXT }}>
              Real Builds. Real People.
              <br />
              <span className="font-light text-2xl md:text-3xl" style={{ color: TEXT_FAINT }}>
                Shared by the community, for the community
              </span>
            </h2>
          </div>
          <Link
            to="/community-rigs"
            className="flex items-center gap-2 text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
            style={{ color: ACCENT }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.opacity = "0.7"; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.opacity = "1"; }}
          >
            Browse all builds <i className="ri-arrow-right-line" />
          </Link>
        </div>

        {/* Build cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 mb-10">
          {showSkeletons
            ? [0,1,2,3].map(i => <BuildCardSkeleton key={i} />)
            : displayBuilds
            ? displayBuilds.map((build) => (
              <Link
                key={build.id}
                to="/community-rigs"
                className="group rounded-2xl overflow-hidden flex flex-col transition-all duration-200 cursor-pointer"
                style={{ background: BG, border: `1px solid ${BORDER}` }}
                onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = `${ACCENT}40`; (e.currentTarget as HTMLElement).style.background = WHITE; }}
                onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = BORDER; (e.currentTarget as HTMLElement).style.background = BG; }}
              >
                {/* Image */}
                <div className="relative h-44 overflow-hidden flex-shrink-0">
                  <img
                    src={build.imageUrl}
                    alt={build.buildName}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-500 motion-reduce:group-hover:scale-100 motion-reduce:transition-none"
                  />
                  <div className="absolute inset-0" style={{ background: "linear-gradient(to top, color-mix(in srgb, var(--color-ink) 55%, transparent) 0%, transparent 60%)" }} />
                  {/* Type badge */}
                  <div className="absolute top-3 left-3">
                    <div
                      className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold backdrop-blur-sm"
                      style={{ backgroundColor: "rgba(255,255,255,0.9)", color: build.systemTypeColor, border: `1px solid ${build.systemTypeColor}30` }}
                    >
                      <i className={`${build.systemTypeIcon} text-[10px]`} />
                      {build.systemTypeLabel}
                    </div>
                  </div>
                  {/* Flag + voltage */}
                  <div className="absolute top-3 right-3 flex items-center gap-1.5">
                    <span className="text-sm leading-none">{build.regionFlag}</span>
                    <div
                      className="px-2 py-0.5 rounded-full text-[10px] font-bold backdrop-blur-sm"
                      style={{ background: "rgba(255,255,255,0.9)", color: TEXT }}
                    >
                      {build.voltage}V
                    </div>
                  </div>
                  {/* Cost */}
                  <div className="absolute bottom-3 left-3">
                    <span
                      className="text-sm font-black px-2.5 py-1 rounded-full backdrop-blur-sm"
                      style={{ background: "rgba(255,255,255,0.92)", color: ACCENT, border: `1px solid ${ACCENT}25` }}
                    >
                      {build.totalCost} {build.currency}
                    </span>
                  </div>
                </div>

                {/* Body */}
                <div className="p-4 flex flex-col flex-1">
                  <div className="mb-3">
                    <p className="text-sm font-bold leading-tight" style={{ color: TEXT }}>{build.buildName}</p>
                    <p className="text-[11px] mt-0.5 flex items-center gap-1.5" style={{ color: TEXT_FAINT }}>
                      <i className="ri-user-line text-[9px]" />{build.builderName}
                      <span style={{ color: BORDER }}>·</span>
                      <i className="ri-map-pin-line text-[9px]" />{build.location}
                    </p>
                  </div>

                  {/* Specs */}
                  <div className="space-y-1.5 mb-3 flex-1">
                    <SpecRow icon="ri-battery-2-charge-line" color={ACCENT} label={build.specs.battery} />
                    <SpecRow icon="ri-sun-line" color={AMBER} label={build.specs.solar} />
                    <SpecRow icon="ri-cpu-line" color={ACCENT} label={build.specs.mppt} />
                    <SpecRow icon="ri-flashlight-line" color={AMBER} label={build.specs.inverter} />
                    {build.specs.dcdc && build.specs.dcdc !== "—" && (
                      <SpecRow icon="ri-charging-pile-2-line" color={ACCENT} label={build.specs.dcdc} />
                    )}
                  </div>

                  {/* Stats grid */}
                  <div className="grid grid-cols-3 gap-1.5 mb-3">
                    <StatBox value={`${build.totalWatts}W`} label="Solar" color={ACCENT} />
                    <StatBox value={`${build.totalAh}Ah`} label="Battery" color={ACCENT} />
                    <StatBox value={`${build.autonomyDays}d`} label="Autonomy" color={AMBER} />
                  </div>

                  {/* Tags */}
                  <div className="flex flex-wrap gap-1 mb-3">
                    {build.tags.slice(0, 3).map((tag) => (
                      <span
                        key={tag}
                        className="text-[9px] font-semibold px-2 py-0.5 rounded-full"
                        style={{ background: `${ACCENT}08`, border: `1px solid ${ACCENT}15`, color: TEXT_FAINT }}
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>

                  {/* Footer */}
                  <div className="flex items-center justify-between pt-3" style={{ borderTop: `1px solid ${BORDER}` }}>
                    <div className="flex items-center gap-3">
                      <span className="flex items-center gap-1 text-xs" style={{ color: TEXT_FAINT }}>
                        <i className="ri-arrow-up-line text-[10px]" />{build.upvotes}
                      </span>
                      <span className="flex items-center gap-1 text-xs" style={{ color: TEXT_FAINT }}>
                        <i className="ri-eye-line text-[10px]" />{build.views.toLocaleString()}
                      </span>
                    </div>
                    <span
                      className="text-xs font-semibold flex items-center gap-1 whitespace-nowrap transition-colors"
                      style={{ color: ACCENT }}
                    >
                      View rig <i className="ri-arrow-right-line text-[10px]" />
                    </span>
                  </div>
                </div>
              </Link>
            ))
            : liveBuilds.map((build) => {
              const typeMeta = TYPE_META[build.system_type] ?? TYPE_META.van;
              const comps = build.components as Record<string, { model?: string } | null>;
              const specLines = [
                { icon: "ri-battery-2-charge-line", color: ACCENT, label: (comps.battery as { model?: string } | null)?.model ?? "Battery" },
                { icon: "ri-sun-line", color: AMBER, label: (comps.panels as { model?: string } | null)?.model ?? "Solar Panels" },
                { icon: "ri-cpu-line", color: ACCENT, label: (comps.mppt as { model?: string } | null)?.model ?? "MPPT Charger" },
                { icon: "ri-flashlight-line", color: AMBER, label: (comps.inverter as { model?: string } | null)?.model ?? "Inverter" },
              ];
              const builderName = (build.profiles as { display_name?: string | null } | null)?.display_name ?? "Community Builder";
              return (
                <Link
                  key={build.id}
                  to="/community-rigs"
                  className="group rounded-2xl overflow-hidden flex flex-col transition-all duration-200 cursor-pointer"
                  style={{ background: BG, border: `1px solid ${BORDER}` }}
                  onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = `${ACCENT}40`; (e.currentTarget as HTMLElement).style.background = WHITE; }}
                  onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = BORDER; (e.currentTarget as HTMLElement).style.background = BG; }}
                >
                  <div
                    className="relative h-44 overflow-hidden flex-shrink-0 flex items-center justify-center"
                    style={{ background: `linear-gradient(135deg, ${ACCENT}10, ${AMBER}08)` }}
                  >
                    {build.hero_image_url ? (
                      <img
                        src={build.hero_image_url}
                        alt={build.title}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-500 motion-reduce:group-hover:scale-100 motion-reduce:transition-none"
                      />
                    ) : (
                      <i className={`${typeMeta.icon} text-5xl`} style={{ color: `${typeMeta.color}25` }} />
                    )}
                    <div className="absolute inset-0" style={{ background: "linear-gradient(to top, color-mix(in srgb, var(--color-ink) 30%, transparent) 0%, transparent 60%)" }} />
                    <div className="absolute top-3 left-3">
                      <div
                        className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold"
                        style={{ backgroundColor: "rgba(255,255,255,0.9)", color: typeMeta.color, border: `1px solid ${typeMeta.color}30` }}
                      >
                        <i className={`${typeMeta.icon} text-[10px]`} />{typeMeta.label}
                      </div>
                    </div>
                    <div className="absolute top-3 right-3">
                      <div className="px-2 py-0.5 rounded-full text-[10px] font-bold" style={{ background: "rgba(255,255,255,0.9)", color: TEXT }}>
                        {build.voltage}V
                      </div>
                    </div>
                    {build.total_cost_aud && (
                      <div className="absolute bottom-3 left-3">
                        <span className="text-sm font-black px-2.5 py-1 rounded-full" style={{ background: "rgba(255,255,255,0.92)", color: ACCENT }}>
                          ${build.total_cost_aud.toLocaleString()} AUD
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="p-4 flex flex-col flex-1">
                    <div className="mb-3">
                      <p className="text-sm font-bold leading-tight" style={{ color: TEXT }}>{build.title}</p>
                      <p className="text-[11px] mt-0.5 flex items-center gap-1.5" style={{ color: TEXT_FAINT }}>
                        <i className="ri-user-line text-[9px]" />{builderName}
                        {build.location_name && (
                          <><span style={{ color: BORDER }}>·</span><i className="ri-map-pin-line text-[9px]" />{build.location_name}</>
                        )}
                      </p>
                    </div>
                    <div className="space-y-1.5 mb-3 flex-1">
                      {specLines.map((s, i) => <SpecRow key={i} icon={s.icon} color={s.color} label={s.label} />)}
                    </div>
                    <div className="flex items-center justify-between pt-3" style={{ borderTop: `1px solid ${BORDER}` }}>
                      <div className="flex items-center gap-3">
                        <span className="flex items-center gap-1 text-xs" style={{ color: TEXT_FAINT }}>
                          <i className="ri-arrow-up-line text-[10px]" />{build.upvotes}
                        </span>
                        <span className="flex items-center gap-1 text-xs" style={{ color: TEXT_FAINT }}>
                          <i className="ri-eye-line text-[10px]" />{build.views.toLocaleString()}
                        </span>
                      </div>
                      <span className="text-xs font-semibold flex items-center gap-1 whitespace-nowrap" style={{ color: ACCENT }}>
                        View rig <i className="ri-arrow-right-line text-[10px]" />
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })
          }
        </div>

        {/* Bottom CTA strip */}
        <div
          className="rounded-2xl p-6 flex flex-col md:flex-row items-start md:items-center gap-5"
          style={{ background: BG_ALT, border: `1px solid ${BORDER}` }}
        >
          <div className="w-12 h-12 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: `${ACCENT}12` }}>
            <i className="ri-community-line text-xl" style={{ color: ACCENT }} />
          </div>
          <div className="flex-1">
            <p className="text-sm font-bold mb-1" style={{ color: TEXT }}>Share your rig with the community</p>
            <p className="text-xs leading-relaxed" style={{ color: TEXT_MUTED }}>
              Every rig shared helps someone else plan theirs. The more real-world data we have, the better the recommendations get for everyone.
            </p>
          </div>
          <div className="flex items-center gap-3 flex-shrink-0 flex-wrap">
            <Link
              to="/community-rigs"
              className="flex items-center gap-2 text-white text-sm font-bold px-5 py-2.5 rounded-full transition-colors cursor-pointer whitespace-nowrap"
              style={{ background: ACCENT }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.opacity = "0.85"; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.opacity = "1"; }}
            >
              <i className="ri-add-circle-line" />
              Share Your Rig
            </Link>
            <Link
              to="/community-rigs"
              className="flex items-center gap-2 text-sm font-semibold px-5 py-2.5 rounded-full transition-colors cursor-pointer whitespace-nowrap"
              style={{ border: `1px solid ${BORDER}`, color: TEXT_MUTED, background: WHITE }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = `${ACCENT}40`; (e.currentTarget as HTMLElement).style.color = TEXT; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = BORDER; (e.currentTarget as HTMLElement).style.color = TEXT_MUTED; }}
            >
              Browse All Rigs
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

// ── Sub-components ────────────────────────────────────────────────────────────

function SpecRow({ icon, color, label }: { icon: string; color: string; label: string }) {
  return (
    <div className="flex items-start gap-2">
      <div className="w-4 h-4 flex items-center justify-center flex-shrink-0 mt-0.5">
        <i className={`${icon} text-[11px]`} style={{ color }} />
      </div>
      <span className="text-[11px] leading-tight" style={{ color: TEXT_MUTED }}>{label}</span>
    </div>
  );
}

function StatBox({ value, label, color }: { value: string; label: string; color: string }) {
  return (
    <div className="rounded-lg px-2 py-1.5 text-center" style={{ background: `${color}08`, border: `1px solid ${color}15` }}>
      <p className="text-xs font-black" style={{ color }}>{value}</p>
      <p className="text-[9px]" style={{ color: TEXT_FAINT }}>{label}</p>
    </div>
  );
}
