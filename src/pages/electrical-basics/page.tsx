import { useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import PageSEO from "@/components/base/PageSEO";
import LearnSidebar, { type LearnSidebarSection } from "@/components/feature/LearnSidebar";
import LearnPageHeader from "@/components/feature/LearnPageHeader";
import LearnSmartSearch from "@/components/feature/LearnSmartSearch";
import RelatedTopics from "@/components/feature/RelatedTopics";
import RelatedTroubleshooting from "@/components/feature/RelatedTroubleshooting";
import PageShell from "@/components/feature/PageShell";
import { ContentHero } from "@/components/feature/HeroShell";
import SectionFeedback from "@/components/feature/SectionFeedback";
import TryInCalculator from "@/components/feature/TryInCalculator";
import { SuggestContentButton } from "@/components/feature/LearnRequestModal";
import SectionNotes from "@/components/feature/SectionNotes";
import BucketBreadcrumb from "@/components/base/BucketBreadcrumb";

import { usePageHelp } from "@/contexts/PageHelpContext";
import type { PageHelpContent } from "@/components/feature/PageHelpDrawer";
import RegionAwareLearnBanner from "@/components/feature/RegionAwareLearnBanner";
import GlossaryTerm from "@/components/feature/GlossaryTerm";
import LearnPathStrip from "@/components/feature/LearnPathStrip";
import SectionAnchor from "@/components/feature/SectionAnchor";
import LearnContinueStrip, { saveLastSection } from "@/components/feature/LearnContinueStrip";
import SectionReadMark from "@/components/feature/SectionReadMark";
import { useLearnSectionProgress } from "@/hooks/useLearnSectionProgress";
import LearnAIPanel from "@/components/feature/LearnAIPanel";
import { useRigContext as useBuildContext } from "@/hooks/useRigContext";
import WattPageIntroBanner from "@/components/feature/WattPageIntroBanner";
import ContentFreshness from "@/components/base/ContentFreshness";

// ── Section filter categories ──────────────────────────────────────────────
const SECTION_FILTERS = [
  { id: "all", label: "All Sections", icon: "ri-list-check-2" },
  { id: "fundamentals", label: "Fundamentals", icon: "ri-flashlight-line" },
  { id: "components", label: "Components", icon: "ri-cpu-line" },
  { id: "design", label: "Design", icon: "ri-node-tree" },
  { id: "mistakes", label: "Mistakes", icon: "ri-error-warning-line" },
  { id: "faqs", label: "FAQs", icon: "ri-question-answer-line" },
];

const ALL_SIDEBAR_SECTIONS: (LearnSidebarSection & { filter: string })[] = [
  { id: "s1-intro", label: "Fundamentals", icon: "ri-book-open-line", filter: "fundamentals" },
  { id: "s1-units", label: "Electrical Units", icon: "ri-flashlight-line", filter: "fundamentals" },
  { id: "s1-formulas", label: "Essential Formulas", icon: "ri-calculator-line", filter: "fundamentals" },
  { id: "s2-intro", label: "Core Components", icon: "ri-cpu-line", filter: "components" },
  { id: "s2-solar", label: "Solar Panels", icon: "ri-sun-line", filter: "components" },
  { id: "s2-batteries", label: "Batteries", icon: "ri-battery-2-charge-line", filter: "components" },
  { id: "s2-controllers", label: "Charge Controllers", icon: "ri-cpu-line", filter: "components" },
  { id: "s2-inverters", label: "Inverters", icon: "ri-plug-2-line", filter: "components" },
  { id: "s1-cable-sizing", label: "Cable Sizing", icon: "ri-ruler-line", filter: "fundamentals" },
  { id: "s1-fuses", label: "Fuse Types", icon: "ri-shield-line", filter: "fundamentals" },
  { id: "s3-intro", label: "System Design", icon: "ri-node-tree", filter: "design" },
  { id: "s3-sizing", label: "Sizing Your System", icon: "ri-bar-chart-line", filter: "design" },
  { id: "s3-monitoring", label: "Monitoring & Safety", icon: "ri-dashboard-line", filter: "design" },
  { id: "s3-vehicle", label: "Vehicle Integration", icon: "ri-car-line", filter: "design" },
  { id: "s3-build", label: "Build Guide", icon: "ri-git-branch-line", filter: "design" },
  { id: "common-mistakes", label: "Common Mistakes", icon: "ri-error-warning-line", filter: "mistakes" },
  { id: "faqs-basics", label: "Beginner FAQs", icon: "ri-question-answer-line", filter: "faqs" },
];

const READING_TIME_MINS = 18;

// ── Community Ask shortcut ────────────────────────────────────────────────────
function AskCommunityShortcut({ sectionLabel, tag }: { sectionLabel: string; tag: string }) {
  const navigate = useNavigate();
  const handleClick = () => {
    const params = new URLSearchParams({ modal: "ask", prefillTag: tag, prefillBody: `I'm reading the ${sectionLabel} section and I'm not sure about...` });
    navigate(`/community?${params.toString()}`);
  };
  return (
    <div className="mt-6 flex items-center gap-4 rounded-xl p-4 border" style={{ background: "var(--color-learn-10)", borderColor: "var(--color-learn-20)" }}>
      <div className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "var(--color-learn-20)" }}>
        <i className="ri-question-answer-line text-base" style={{ color: "var(--color-learn)" }} />
      </div>
      <div className="flex-1">
        <p className="text-sm font-semibold text-stone-800">Still confused about {sectionLabel}?</p>
        <p className="text-xs text-stone-500 mt-0.5">Ask the community — real members who&apos;ve done it will answer.</p>
      </div>
      <button
        onClick={handleClick}
        className="flex items-center gap-1.5 text-white text-xs font-semibold px-4 py-2 rounded-full transition-opacity hover:opacity-80 cursor-pointer whitespace-nowrap flex-shrink-0"
        style={{ background: "var(--color-learn)" }}
      >
        Ask a Question <i className="ri-arrow-right-line" />
      </button>
    </div>
  );
}

const BASICS_HELP: PageHelpContent = {
  title: "Electrical Basics — How to Use This Page",
  subtitle: "Your complete beginner guide to off-grid electrical systems",
  icon: "ri-book-open-line",
  color: "var(--color-learn)",
  overview: "This page covers everything you need to understand before buying a single component. Use the left sidebar to jump to any section — it stays with you as you scroll.",
  steps: [
    { num: "1", icon: "ri-list-check-2", title: "Use the sidebar to navigate", desc: "The left sidebar lists every section. Click any item to jump straight to it. The active section highlights as you scroll." },
    { num: "2", icon: "ri-flashlight-line", title: "Start with Fundamentals", desc: "If you're new, start at the top — Electrical Units, Formulas, and Equipment Overview. These concepts underpin everything else on the site." },
    { num: "3", icon: "ri-calculator-line", title: "Use the inline calculators", desc: "Blue 'Try in Calculator' buttons appear throughout the page. Click them to jump directly to the relevant tool." },
    { num: "4", icon: "ri-filter-line", title: "Filter by topic", desc: "Use the filter tabs in the sidebar to focus on one area at a time." },
    { num: "5", icon: "ri-error-warning-line", title: "Don't skip Common Mistakes", desc: "The Common Mistakes section covers the most dangerous and expensive errors in off-grid builds." },
  ],
  tips: [
    { icon: "ri-time-line", text: "This page is an 18-minute read end to end. You don't need to read it all at once — bookmark it and come back.", type: "info" },
    { icon: "ri-lightbulb-flash-line", text: "The formulas section has worked examples for every calculation. Use them as a reference when sizing your system.", type: "success" },
    { icon: "ri-error-warning-line", text: "The red 'Safety Risk' mistakes are fire hazards. Read them carefully.", type: "warning" },
  ],
  relatedLinks: [
    { label: "Electrical Deep Dive", to: "/electrical-deep-dive", icon: "ri-microscope-line" },
    { label: "My Systems", to: "/my-systems", icon: "ri-stack-line" },
    { label: "Cable & Fuse Checker", to: "/cable-checker", icon: "ri-git-branch-line" },
    { label: "Site Guide", to: "/site-guide", icon: "ri-map-2-line" },
  ],
};

const COMMON_MISTAKES = [
  { id: 1, severity: "danger", icon: "ri-fire-line", title: "Undersizing Cable", short: "Using cable that's too thin for the current it carries.", detail: "Undersized cable has too much resistance. That resistance turns into heat — and heat causes fires. The most common example is running a 1000W inverter on 6mm² cable when 25mm² is needed. Always calculate the current first (Watts ÷ Volts), then size the cable for that current with a safety margin.", fix: "Use our Wire Calculator to find the correct gauge for every circuit. When in doubt, go one size up.", fixIcon: "ri-calculator-line", fixLink: "/cable-checker" },
  { id: 2, severity: "danger", icon: "ri-shield-cross-line", title: "Wrong Fuse Rating", short: "Fitting a fuse that's too large — or in the wrong location.", detail: "A fuse protects the cable, not the device. If you fit a 100A fuse on a cable rated for 40A, the fuse won't blow before the cable overheats. The fuse must be sized to the cable's ampacity, not the device's draw. Also critical: the fuse must be within 150–300mm of the battery positive terminal.", fix: "Size fuses to the cable, not the load. Place them as close to the battery as physically possible.", fixIcon: "ri-information-line", fixLink: null },
  { id: 3, severity: "danger", icon: "ri-battery-charge-line", title: "Charging LiFePO4 with AGM Settings", short: "Using the wrong charge profile destroys lithium batteries.", detail: "LiFePO4 batteries require a specific charge voltage (typically 14.2–14.6V for 12V systems). AGM chargers often use 14.7–15V absorption and apply an equalisation charge at 15.5V+. Equalisation will permanently damage lithium cells.", fix: "Set every charging source (MPPT, DC-DC, inverter-charger) to LiFePO4 profile before connecting the battery.", fixIcon: "ri-settings-3-line", fixLink: null },
  { id: 4, severity: "warning", icon: "ri-sun-cloudy-line", title: "Sizing Solar for Summer Only", short: "A system that works in summer may fail completely in winter.", detail: "Peak sun hours drop by 30–60% in winter depending on your latitude. If you use your system year-round, size your solar array for your worst-case month — not the best.", fix: "Look up winter peak sun hours for your specific location and use that figure for sizing.", fixIcon: "ri-map-pin-line", fixLink: null },
  { id: 5, severity: "warning", icon: "ri-plug-line", title: "Forgetting Inverter Idle Draw", short: "A large inverter left on 24/7 can drain your battery overnight.", detail: "Inverters consume power even with no load connected. A 2000W inverter might draw 20–40W at idle. That's 480–960Wh per day just to keep the inverter on.", fix: "Switch the inverter off when not needed, or use a smart switch that turns it on only when a load is detected.", fixIcon: "ri-switch-line", fixLink: null },
  { id: 6, severity: "warning", icon: "ri-temp-cold-line", title: "Charging LiFePO4 Below 0°C", short: "Charging lithium in freezing temperatures causes permanent damage.", detail: "When lithium cells are charged below 0°C, metallic lithium plates onto the anode instead of intercalating into the graphite. This is irreversible and reduces capacity permanently.", fix: "Check your BMS has a low-temperature charge cutoff. Never charge a cold lithium battery that's been sitting in freezing temperatures.", fixIcon: "ri-information-line", fixLink: null },
  { id: 7, severity: "warning", icon: "ri-git-branch-line", title: "Mixing Old and New Batteries", short: "Adding a new battery to an old bank causes both to fail faster.", detail: "Batteries in parallel must be matched — same chemistry, same capacity, same age, and ideally the same brand and model.", fix: "Always replace all batteries in a bank at the same time. Never mix chemistries (e.g. AGM and LiFePO4) in the same bank.", fixIcon: "ri-information-line", fixLink: null },
  { id: 8, severity: "info", icon: "ri-link-m", title: "Loose or Unprotected Connections", short: "A loose terminal is a resistance heater waiting to start a fire.", detail: "Every connection in a DC system adds resistance. A loose lug on a busbar, a corroded terminal, or a poorly crimped connector creates a high-resistance joint. Under load, that joint heats up.", fix: "Torque all terminal bolts to spec. Use anti-oxidant compound on copper connections. Inspect annually for discolouration.", fixIcon: "ri-tools-line", fixLink: null },
  { id: 9, severity: "info", icon: "ri-eye-off-line", title: "No Battery Monitor", short: "Flying blind — you don't know how much power you actually have.", detail: "Without a shunt-based battery monitor, you're guessing your state of charge from voltage alone. For LiFePO4, this is almost useless — the voltage curve is so flat that a battery at 80% SoC and 20% SoC shows nearly the same voltage.", fix: "Install a shunt-based battery monitor before commissioning the system. It's the most important instrument in your build.", fixIcon: "ri-dashboard-3-line", fixLink: null },
  { id: 10, severity: "danger", icon: "ri-shopping-cart-line", title: "Buying CCA Cable or Cheap Fuses Online", short: "CCA cable and counterfeit fuses look identical to the real thing — but can cause fires.", detail: "CCA (Copper Clad Aluminium) cable has an aluminium core with a thin copper coating. It has roughly 60% of copper's conductivity, runs hotter, and drops more voltage for the same size. The amp ratings printed on CCA cable are based on copper conductivity and are misleading. Similarly, cheap Class T fuses from eBay or AliExpress may look identical to genuine Littelfuse fuses but have a fraction of the interrupt rating — they can arc and weld closed in a fault instead of clearing it.", fix: "Buy cable and fuses from reputable electrical suppliers. Stick to known brands: Littelfuse, Bussmann, Blue Sea Systems, Narva, REDARC. If the price seems too good to be true, it probably is.", fixIcon: "ri-shield-check-line", fixLink: "/cable-checker" },
];

function Tip({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-xl p-4 flex items-start gap-3 my-5" style={{ background: "color-mix(in srgb, var(--color-warning) 8%, transparent)", border: "1px solid color-mix(in srgb, var(--color-warning) 20%, transparent)" }}>
      <div className="w-5 h-5 flex items-center justify-center flex-shrink-0 mt-0.5">
        <i className="ri-lightbulb-flash-line text-sm" style={{ color: "var(--color-warning)" }} />
      </div>
      <p className="text-sm text-stone-600 leading-relaxed">{children}</p>
    </div>
  );
}

function Warning({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-xl p-4 flex items-start gap-3 my-5" style={{ background: "color-mix(in srgb, var(--color-danger) 6%, transparent)", border: "1px solid color-mix(in srgb, var(--color-danger) 20%, transparent)" }}>
      <div className="w-5 h-5 flex items-center justify-center flex-shrink-0 mt-0.5">
        <i className="ri-error-warning-line text-sm" style={{ color: "var(--color-danger)" }} />
      </div>
      <p className="text-sm text-stone-600 leading-relaxed">{children}</p>
    </div>
  );
}

export default function ElectricalBasicsPage() {
  const [activeFilter, setActiveFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [readProgress, setReadProgress] = useState(0);
  const [expandedMistake, setExpandedMistake] = useState<number | null>(null);

  const { registerHelp, clearHelp } = usePageHelp();
  const buildCtx = useBuildContext();
  const { readSections } = useLearnSectionProgress({
    page: "/electrical-basics",
    sectionIds: ["s1-intro", "s1-units", "s1-formulas", "s2-intro", "s2-solar", "s2-batteries", "s2-controllers", "s2-inverters", "s1-cable-sizing", "s1-fuses", "s3-intro", "s3-sizing", "s3-monitoring", "s3-vehicle", "s3-build", "common-mistakes", "faqs-basics"],
  });


  // SEO handled by PageSEO component below

  useEffect(() => {
    registerHelp(BASICS_HELP, "var(--color-learn)");
    return () => clearHelp();
  }, [registerHelp, clearHelp]);

  useEffect(() => {
    const handleScroll = () => {
      const scrollTop = window.scrollY;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      const progress = docHeight > 0 ? Math.min(100, Math.round((scrollTop / docHeight) * 100)) : 0;
      setReadProgress(progress);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Hash-based section deep links — scroll to section on mount if hash present
  useEffect(() => {
    const hash = window.location.hash.slice(1);
    if (!hash) return;
    const tryScroll = () => {
      const el = document.getElementById(hash);
      if (el) {
        window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 100, behavior: "smooth" });
      }
    };
    const timer = setTimeout(tryScroll, 400);
    return () => clearTimeout(timer);
  }, []);

  // E4 — Track last-read section for cross-page continuity
  useEffect(() => {
    const SECTION_LABELS: Record<string, string> = {
      "s1-intro": "Fundamentals & Equipment",
      "s1-units": "Electrical Units & Basics",
      "s1-formulas": "Essential Formulas",
      "s2-intro": "Core Components",
      "s2-solar": "Solar Panels",
      "s2-batteries": "Batteries",
      "s2-controllers": "Charge Controllers",
      "s2-inverters": "Inverters",
      "s1-cable-sizing": "Cable Sizing",
      "s1-fuses": "Fuse Types",
      "s3-intro": "System Design",
      "s3-sizing": "Sizing Your System",
      "s3-monitoring": "Monitoring & Safety",
      "s3-vehicle": "Vehicle Integration",
      "s3-build": "Build Guide",
      "common-mistakes": "Common Mistakes",
      "faqs-basics": "Beginner FAQs",
    };
    const sectionIds = Object.keys(SECTION_LABELS);
    const handleScroll = () => {
      for (let i = sectionIds.length - 1; i >= 0; i--) {
        const el = document.getElementById(sectionIds[i]);
        if (el && el.getBoundingClientRect().top <= 200) {
          saveLastSection({
            page: "/electrical-basics",
            pageLabel: "Electrical Basics",
            sectionId: sectionIds[i],
            sectionLabel: SECTION_LABELS[sectionIds[i]],
          });
          break;
        }
      }
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const FAQS = [
    { q: "Do I need an electrician?", a: "For DC-only systems under 50V, most regions allow DIY installation. Any 240V AC (AU/EU/UK) or 120V AC (USA/CA) wiring typically requires a licensed electrician. Always check your local regulations before starting." },
    { q: "12V or 24V — which should I choose?", a: "12V is simpler and more common for small builds. 24V carries the same power at half the current, so you can use thinner, cheaper cables. For systems above 600W of solar, 24V is usually the better choice." },
    { q: "How much solar do I actually need?", a: "Calculate your daily energy use in Watt-hours. Divide by your average peak sun hours for your location. Multiply by 1.25 to account for losses. That's your minimum panel wattage." },
    { q: "Can I run a fridge off solar?", a: "Yes — a 12V compressor fridge is one of the most common off-grid loads. A 100W panel and 100Ah LiFePO4 battery can typically run a small fridge for 1–2 days without sun." },
    { q: "What's the best battery for a van build?", a: "LiFePO4 (lithium iron phosphate) is the clear winner. It's lighter, lasts 3–5× longer than AGM, can be discharged to 80–100% DoD, and charges faster. Higher upfront cost, but lower lifetime cost." },
    { q: "Do I need a battery monitor?", a: "Yes — especially with LiFePO4. Lithium batteries have a flat voltage curve, so you can't tell state of charge from voltage alone. A shunt-based monitor like the Victron BMV-712 is essential." },
  ];

  const severityConfig = {
    danger: { bg: "bg-[color-mix(in_srgb,var(--color-danger)_6%,transparent)]", border: "border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]", badge: "bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)] text-[var(--color-danger)] border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]", label: "Safety Risk" },
    warning: { bg: "bg-[color-mix(in_srgb,var(--color-warning)_8%,transparent)]", border: "border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]", badge: "bg-[color-mix(in_srgb,var(--color-warning)_10%,transparent)] text-[var(--color-warning)] border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]", label: "Common Error" },
    info: { bg: "bg-stone-50", border: "border-stone-200", badge: "bg-stone-100 text-stone-600 border-stone-200", label: "Best Practice" },
  };

  const visibleSections = ALL_SIDEBAR_SECTIONS.filter(
    (s) => activeFilter === "all" || s.filter === activeFilter
  );

  const searchLower = search.toLowerCase();
  const filteredSections = search
    ? visibleSections.filter((s) => s.label.toLowerCase().includes(searchLower))
    : visibleSections;

  // ── Hero for PageShell ────────────────────────────────────────────
  const hero = (
    <div style={{ borderBottom: "1px solid var(--color-surface-border)" }}>
      <div className="max-w-7xl mx-auto px-4 md:px-6 py-8 md:py-10">
        <ContentHero
          breadcrumbs={[
            { label: "Learn Hub", to: "/learn-hub" },
            { label: "Electrical Basics" },
          ]}
          title="Off-Grid Electrical Basics — Start Here"
          subtitle="Everything you need to understand before you buy a single component. Plain language, no engineering degree required."
          badge={{ label: "Beginner Friendly", icon: "ri-seedling-line", color: "var(--color-learn)" }}
        />
        <div className="mt-5 h-0.5 rounded-full overflow-hidden" style={{ background: "var(--color-surface-muted)" }}>
          <div className="h-full transition-all duration-200" style={{ width: `${readProgress}%`, background: "var(--color-learn)" }} />
        </div>
      </div>
    </div>
  );

  const sidebar = (
    <LearnSidebar
      sections={filteredSections}
      filters={SECTION_FILTERS}
      activeFilter={activeFilter}
      onFilterChange={setActiveFilter}
      pageTitle="Electrical Basics"
      readProgress={readProgress}
    />
  );

  return (
    <PageShell
      seoTitle="Off-Grid Electrical Basics — DIY Solar Wiring Guide | DIY Off-Grid Advisor"
      seoDescription="Learn off-grid solar electrical basics — volts, amps, watts, cable sizing, fuse types, battery chemistry, MPPT controllers, and inverters. The complete beginner guide for DIY van, cabin, and boat builds."
      canonical="/electrical-basics"
      hero={hero}
      sidebar={sidebar}
      sidebarPosition="left"
      maxWidth="max-w-7xl"
      contentPadding="py-6"
    >
      <BucketBreadcrumb currentRoute="/electrical-basics" currentPageLabel="Electrical Basics" />
      <LearnPathStrip currentStep={1} />
      <LearnContinueStrip currentPage="/electrical-basics" />
      <WattPageIntroBanner pagePath="/electrical-basics" />

      {/* ── Main content ── */}
      <div className="pb-20">

        <LearnSmartSearch
          value={search}
          onChange={setSearch}
          placeholder="Search topics — e.g. cable sizing, LiFePO4, MPPT..."
          resultCount={search ? filteredSections.length : undefined}
          resultLabel="section"
          pageContext="Electrical 101 basics page covering fundamentals, components, system design, and common mistakes"
        />
        <RegionAwareLearnBanner contentType="measurements" />

        {/* Print / Save PDF */}
        <div className="py-3 border-b border-stone-200 mb-2 flex items-center justify-end">
          <button
            onClick={() => window.print()}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer whitespace-nowrap text-stone-500 border-stone-200 bg-white hover:border-stone-300 hover:text-stone-700"
          >
            <i className="ri-printer-line text-[10px]" />
            Save as PDF
          </button>
        </div>

        {/* ── FUNDAMENTALS ── */}
        {(activeFilter === "all" || activeFilter === "fundamentals") && (
          <>
            <section id="s1-intro" className="pt-10 pb-8 border-b border-stone-200">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "var(--color-learn-10)", border: "1px solid var(--color-learn-20)" }}>
                  <i className="ri-flashlight-line text-base" style={{ color: "var(--color-learn)" }} />
                </div>
                <SectionReadMark isRead={readSections.has("s1-intro")} className="text-2xl font-black text-stone-800">Fundamentals &amp; Equipment</SectionReadMark>
              </div>
              <p className="text-stone-500 text-sm leading-relaxed max-w-2xl">
                Before you buy anything, you need to understand the language of electricity. This section covers the core units, the formulas you&apos;ll use every day, and the physical components that make up a wiring system.
              </p>
              <LearnAIPanel
                sectionTitle="Fundamentals & Equipment"
                sectionContent="Before buying any components, understand the five core electrical units: Voltage (V) like water pressure, Current (A) like flow volume, Power (W) = V × A, Energy (Wh) = power over time, and Amp-hours (Ah) = battery capacity. These concepts underpin every decision in your build."
                buildContext={buildCtx.ready ? buildCtx : null}
                pageId="electrical-basics"
                sectionId="s1-intro"
              />
            </section>

            <section id="s1-units" className="py-10 border-b border-stone-200">
              <SectionAnchor id="s1-units" className="text-2xl font-black text-stone-800 mb-2"><SectionReadMark isRead={readSections.has("s1-units")}>Electrical Units &amp; Basics</SectionReadMark></SectionAnchor>
              <p className="text-stone-500 text-sm leading-relaxed mb-8">Every off-grid system is built around five core measurements. Once you understand these, everything else clicks into place.</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
                {[
                  { symbol: "V", name: "Voltage", unit: "Volts", color: "text-[var(--color-info)]", border: "border-[var(--color-info)]/20", bg: "bg-[var(--color-info)]/8", analogy: "Think of voltage as water pressure in a pipe. It's the force pushing electricity through the circuit.", example: "A car battery is 12V. Most van and RV solar systems run at 12V or 24V." },
                  { symbol: "A", name: "Current", unit: "Amps", color: "text-[var(--color-success)]", border: "border-[var(--color-success)]/20", bg: "bg-[var(--color-success)]/10", analogy: "Current is how much electricity is actually flowing — like the volume of water moving through the pipe.", example: "A 12V fridge might draw 4A. A 12V inverter running a kettle might draw 80A." },
                  { symbol: "W", name: "Power", unit: "Watts", color: "text-[var(--color-build)]", border: "border-[color-mix(in_srgb,var(--color-build)_20%,transparent)]", bg: "bg-[color-mix(in_srgb,var(--color-build)_8%,transparent)]", analogy: "Power is voltage × current combined. It tells you the rate at which energy is being used right now.", example: "12V × 4A = 48W. That's the fridge's power draw at any given moment." },
                  { symbol: "Wh", name: "Energy", unit: "Watt-hours", color: "text-[var(--color-success)]", border: "border-[color-mix(in_srgb,var(--color-success)_20%,transparent)]", bg: "bg-[color-mix(in_srgb,var(--color-success)_8%,transparent)]", analogy: "Energy is power over time. A 48W fridge running for 24 hours uses 1,152Wh of energy.", example: "Your daily energy budget is measured in Wh. This is the number everything else is built around." },
                  { symbol: "Ah", name: "Amp-hours", unit: "Amp-hours", color: "text-[var(--color-accent)]", border: "border-[var(--color-accent)]/20", bg: "bg-[var(--color-accent)]/8", analogy: "Battery capacity is measured in Ah. A 100Ah battery can deliver 10A for 10 hours — or 1A for 100 hours.", example: "To convert: Wh ÷ Voltage = Ah. A 1200Wh battery at 12V = 100Ah." },
                ].map((item) => (
                  <div key={item.symbol} className={`${item.bg} border ${item.border} rounded-xl p-5`}>
                    <div className={`text-3xl font-black ${item.color} mb-2`}>{item.symbol}</div>
                    <div className="flex items-baseline gap-2 mb-2">
                      <h3 className="text-sm font-bold text-stone-800">{item.name}</h3>
                      <span className={`text-xs font-mono font-bold px-2 py-0.5 rounded-full border ${item.bg} ${item.border} ${item.color}`}>{item.unit}</span>
                    </div>
                    <p className="text-xs text-stone-600 leading-relaxed mb-2">{item.analogy}</p>
                    <p className="text-[10px] text-stone-400 leading-relaxed italic">{item.example}</p>
                  </div>
                ))}
              </div>
              <Tip><strong className="text-stone-700">The key insight:</strong> Voltage and current together give you power (Watts). Power over time gives you energy (<GlossaryTerm term="Wh">Watt-hours</GlossaryTerm>). Your whole system design is about matching energy supply to energy demand.</Tip>
              <AskCommunityShortcut sectionLabel="Electrical Units" tag="Fundamentals" />
              <LearnAIPanel
                sectionTitle="Electrical Units & Basics"
                sectionContent="Voltage (V) is like water pressure. Current (A) is like water flow volume. Power (W) is voltage times current. Energy (Wh) is power over time. Amp-hours (Ah) is battery capacity. Key conversions: Wh = V × Ah."
                buildContext={buildCtx.ready ? buildCtx : null}
                pageId="electrical-basics"
                sectionId="s1-units"
              />
            </section>

            <section id="s1-formulas" className="py-10 border-b border-stone-200">
              <SectionAnchor id="s1-formulas" className="text-2xl font-black text-stone-800 mb-2"><SectionReadMark isRead={readSections.has("s1-formulas")}>Essential Formulas</SectionReadMark></SectionAnchor>
              <p className="text-stone-500 text-sm leading-relaxed mb-8">You only need a handful of formulas to design a complete off-grid system. Here they are, with practical examples for each.</p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="bg-white border border-stone-200 rounded-xl p-5">
                  <h4 className="text-sm font-bold text-stone-800 mb-1">Ohm&apos;s Law — The Foundation</h4>
                  <p className="text-xs text-stone-400 mb-4">Relates voltage, current, and resistance.</p>
                  <div className="bg-stone-50 border border-stone-200 rounded-lg p-4 font-mono text-sm text-center mb-3">
                    <span className="text-[var(--color-info)]">V</span><span className="text-stone-400"> = </span><span className="text-[var(--color-success)]">I</span><span className="text-stone-400"> × </span><span className="text-[var(--color-build)]">R</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-xs">
                    {[["Find Voltage", "V = I × R"], ["Find Current", "I = V ÷ R"], ["Find Resistance", "R = V ÷ I"]].map(([label, formula]) => (
                      <div key={label} className="bg-stone-50 border border-stone-200 rounded-lg p-3 text-center">
                        <p className="text-stone-400 mb-1">{label}</p>
                        <p className="font-mono text-stone-700">{formula}</p>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="bg-white border border-stone-200 rounded-xl p-5">
                  <h4 className="text-sm font-bold text-stone-800 mb-1">Power Formula — Used Constantly</h4>
                  <p className="text-xs text-stone-400 mb-4">Convert between watts, volts, and amps.</p>
                  <div className="bg-stone-50 border border-stone-200 rounded-lg p-4 font-mono text-sm text-center mb-3">
                    <span className="text-[var(--color-build)]">W</span><span className="text-stone-400"> = </span><span className="text-[var(--color-info)]">V</span><span className="text-stone-400"> × </span><span className="text-[var(--color-success)]">A</span>
                  </div>
                  <div className="bg-[var(--color-success)]/10 border border-[var(--color-success)]/20 rounded-lg p-3 text-xs text-stone-600">
                    <strong className="text-stone-700">Example:</strong> Your inverter is rated 1000W. At 12V, it draws 1000 ÷ 12 = <strong className="text-[var(--color-success)]">83A</strong>. That&apos;s why inverter cables need to be very thick.
                  </div>
                </div>
                <div className="bg-white border border-stone-200 rounded-xl p-5">
                  <h4 className="text-sm font-bold text-stone-800 mb-1">Daily Energy Budget</h4>
                  <p className="text-xs text-stone-400 mb-4">Add up all your loads to find how much energy you need each day.</p>
                  <div className="bg-stone-50 border border-stone-200 rounded-lg p-4 font-mono text-xs space-y-2">
                    <p className="text-stone-400">// For each appliance:</p>
                    <p><span className="text-[var(--color-success)]">Daily Wh</span> = Watts × Hours per day</p>
                    <p className="text-stone-600">Fridge 50W × 24h = <span className="text-stone-800">1,200Wh</span></p>
                    <p className="text-stone-600">Lights 20W × 5h = <span className="text-stone-800">100Wh</span></p>
                    <p className="text-stone-600">Laptop 60W × 4h = <span className="text-stone-800">240Wh</span></p>
                    <p><span className="text-[var(--color-success)]">Total Daily Load</span> = <strong className="text-stone-800">1,540Wh/day</strong></p>
                  </div>
                </div>
                <div className="bg-white border border-stone-200 rounded-xl p-5">
                  <h4 className="text-sm font-bold text-stone-800 mb-1">Solar Panel Sizing</h4>
                  <p className="text-xs text-stone-400 mb-4">Work backwards from your daily energy need.</p>
                  <div className="bg-stone-50 border border-stone-200 rounded-lg p-4 font-mono text-xs space-y-1.5">
                    <p><span className="text-[var(--color-build)]">Panel Watts</span> = (Daily <GlossaryTerm term="Wh">Wh</GlossaryTerm> ÷ <GlossaryTerm term="PSH">Peak Sun Hours</GlossaryTerm>) × 1.25</p>
                    <p className="text-stone-400">// 1.25 accounts for real-world losses</p>
                    <p className="text-stone-400 mt-2">// Example: 1,540Wh ÷ 5 hours × 1.25 =</p>
                    <p><span className="text-[var(--color-build)]">Minimum Solar</span> = <strong className="text-stone-800">385W</strong></p>
                  </div>
                </div>
              </div>
              <TryInCalculator tool="cable-checker" label="Apply these formulas to your circuits" description="Enter your load wattage, system voltage, and cable run length — the Wire Calculator does all the maths." />
              <TryInCalculator tool="loads" compact label="Calculate your daily Wh" />
              <AskCommunityShortcut sectionLabel="Essential Formulas" tag="Sizing" />
              <LearnAIPanel
                sectionTitle="Essential Formulas"
                sectionContent="Ohm's Law: V = I × R. Power formula: W = V × A. Daily energy budget: sum all loads (Watts × hours). Solar sizing: (Daily Wh ÷ Peak Sun Hours) × 1.25. Battery sizing: (Daily Wh × Autonomy Days) ÷ (Voltage × DoD)."
                buildContext={buildCtx.ready ? buildCtx : null}
                pageId="electrical-basics"
                sectionId="s1-formulas"
              />
              {/* Chapter 1 feedback — one per chapter */}
              <SectionFeedback page="electrical-basics" sectionId="ch1-fundamentals" sectionLabel="Fundamentals & Formulas" theme="light" />
              <SectionNotes page="electrical-basics" pageLabel="Electrical 101" sectionId="ch1-fundamentals" sectionLabel="Fundamentals & Formulas" theme="light" />
            </section>
          </>
        )}

        {/* ── CORE COMPONENTS ── */}
        {(activeFilter === "all" || activeFilter === "components") && (
          <>
            <section id="s2-intro" className="pt-10 pb-8 border-b border-stone-200">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "var(--color-learn-10)", border: "1px solid var(--color-learn-20)" }}>
                  <i className="ri-cpu-line text-base" style={{ color: "var(--color-learn)" }} />
                </div>
                <SectionReadMark isRead={readSections.has("s2-intro")} className="text-2xl font-black text-stone-800">Core Components</SectionReadMark>
              </div>
              <p className="text-stone-500 text-sm leading-relaxed max-w-2xl">Four main components make up every off-grid system. Understanding what each one does — and how to choose the right one — is the foundation of a good build.</p>
              <LearnAIPanel
                sectionTitle="Core Components"
                sectionContent="Four main components: Solar Panels convert sunlight to DC electricity. Batteries store energy for when sun isn't available. Charge Controllers regulate charging to prevent overcharge. Inverters convert DC to AC for normal appliances. Each component must be matched to your system voltage and properly sized for your loads."
                buildContext={buildCtx.ready ? buildCtx : null}
                pageId="electrical-basics"
                sectionId="s2-intro"
              />
            </section>

            <section id="s2-solar" className="py-10 border-b border-stone-200">
              <SectionAnchor id="s2-solar" className="text-2xl font-black text-stone-800 mb-2"><SectionReadMark isRead={readSections.has("s2-solar")}>Solar Panels</SectionReadMark></SectionAnchor>
              <p className="text-stone-500 text-sm leading-relaxed mb-6">Solar panels convert sunlight into DC electricity. The wattage rating on the label is measured under perfect lab conditions (<GlossaryTerm term="STC">STC</GlossaryTerm>) — in the real world, expect 75–85% of that figure on a good day.</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
                {[
                  { icon: "ri-sun-line", color: "text-[var(--color-build)]", bg: "bg-[color-mix(in_srgb,var(--color-build)_8%,transparent)]", border: "border-[color-mix(in_srgb,var(--color-build)_20%,transparent)]", title: "Monocrystalline", badge: "Best Efficiency", badgeBg: "bg-[color-mix(in_srgb,var(--color-build)_10%,transparent)] text-[var(--color-build)]", desc: "Made from a single silicon crystal. Highest efficiency (18–22%), best performance in low light, and the most compact. The right choice for most builds where roof space is limited." },
                  { icon: "ri-grid-line", color: "text-[var(--color-info)]", bg: "bg-[var(--color-info)]/8", border: "border-[var(--color-info)]/20", title: "Polycrystalline", badge: "Budget Option", badgeBg: "bg-[var(--color-info)]/10 text-[var(--color-info)]", desc: "Made from multiple silicon fragments. Slightly lower efficiency (15–17%) and larger for the same wattage. Cheaper, but the cost difference has narrowed." },
                  { icon: "ri-layout-masonry-line", color: "text-[var(--color-success)]", bg: "bg-[color-mix(in_srgb,var(--color-success)_8%,transparent)]", border: "border-[color-mix(in_srgb,var(--color-success)_20%,transparent)]", title: "Flexible / Thin Film", badge: "Specialist Use", badgeBg: "bg-[color-mix(in_srgb,var(--color-success)_10%,transparent)] text-[var(--color-success)]", desc: "Can be glued directly to curved surfaces. Lower efficiency and shorter lifespan than rigid panels. Only worth considering when a rigid panel physically won't fit." },
                ].map((p) => (
                  <div key={p.title} className={`${p.bg} border ${p.border} rounded-xl p-5`}>
                    <div className={`w-9 h-9 flex items-center justify-center ${p.bg} border ${p.border} rounded-xl mb-3`}><i className={`${p.icon} ${p.color} text-base`} /></div>
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="text-sm font-bold text-stone-800">{p.title}</h3>
                      <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${p.badgeBg}`}>{p.badge}</span>
                    </div>
                    <p className="text-xs text-stone-600 leading-relaxed">{p.desc}</p>
                  </div>
                ))}
              </div>
              <Tip><strong className="text-stone-700"><GlossaryTerm term="PSH">Peak Sun Hours</GlossaryTerm>:</strong> This is the number of hours per day your location receives full-strength sunlight — not daylight hours. Australia averages 4–6 hours. Southern Europe averages 4–5 hours. The UK averages 2–3 hours in winter. USA Southwest averages 5–7 hours.</Tip>
              <AskCommunityShortcut sectionLabel="Solar Panels" tag="Solar Panels" />
              <LearnAIPanel
                sectionTitle="Solar Panels"
                sectionContent="Monocrystalline: highest efficiency (18-22%), best low light, most compact. Polycrystalline: slightly lower efficiency (15-17%), cheaper. Flexible: curved surfaces, lower efficiency, shorter lifespan. Peak Sun Hours determine actual output — not daylight hours."
                buildContext={buildCtx.ready ? buildCtx : null}
                pageId="electrical-basics"
                sectionId="s2-solar"
              />
            </section>

            <section id="s2-batteries" className="py-10 border-b border-stone-200">
              <SectionAnchor id="s2-batteries" className="text-2xl font-black text-stone-800 mb-2"><SectionReadMark isRead={readSections.has("s2-batteries")}>Batteries</SectionReadMark></SectionAnchor>
              <p className="text-stone-500 text-sm leading-relaxed mb-6">Your battery bank stores the energy your panels generate. Choosing the right battery chemistry is one of the most important decisions in your build.</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 mb-6">
                {[
                  { type: "LiFePO4 (Lithium Iron Phosphate)", color: "text-[var(--color-success)]", border: "border-[color-mix(in_srgb,var(--color-success)_20%,transparent)]", bg: "bg-[color-mix(in_srgb,var(--color-success)_8%,transparent)]", badge: "Recommended", badgeBg: "bg-[color-mix(in_srgb,var(--color-success)_10%,transparent)] text-[var(--color-success)]", pros: ["2,000–5,000+ charge cycles", "80–100% usable capacity (DoD)", "Lightweight — roughly half the weight of AGM", "Fast charging — accepts high charge current", "Built-in BMS protects the cells"], cons: ["Higher upfront cost", "Requires compatible charger voltage settings", "Sensitive to charging below 0°C"] },
                  { type: "AGM (Sealed Lead-Acid)", color: "text-stone-600", border: "border-stone-200", bg: "bg-stone-50", badge: "Budget Option", badgeBg: "bg-stone-100 text-stone-600", pros: ["Lower upfront cost", "Widely available everywhere", "No special charger settings needed"], cons: ["Only 50% usable capacity", "300–500 cycle life", "Heavy — roughly double the weight of lithium", "Slow to charge"] },
                ].map((b) => (
                  <div key={b.type} className={`${b.bg} border ${b.border} rounded-xl p-5`}>
                    <div className="flex items-start justify-between mb-4">
                      <h3 className={`text-sm font-bold ${b.color} leading-snug flex-1 pr-2`}>{b.type}</h3>
                      <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full flex-shrink-0 ${b.badgeBg}`}>{b.badge}</span>
                    </div>
                    <div className="space-y-1.5 mb-4">{b.pros.map((p) => (<div key={p} className="flex items-start gap-2 text-xs text-stone-600"><i className="ri-check-line text-xs flex-shrink-0 mt-0.5" style={{ color: "var(--color-success)" }} />{p}</div>))}</div>
                    <div className="space-y-1.5">{b.cons.map((c) => (<div key={c} className="flex items-start gap-2 text-xs text-stone-400"><i className="ri-close-line text-xs flex-shrink-0 mt-0.5" style={{ color: "var(--color-danger)" }} />{c}</div>))}</div>
                  </div>
                ))}
              </div>
              <Tip>
                <strong className="text-stone-700"><GlossaryTerm term="DoD">Depth of Discharge</GlossaryTerm> matters:</strong> A 100<GlossaryTerm term="Ah">Ah</GlossaryTerm> <GlossaryTerm term="LiFePO4">LiFePO4</GlossaryTerm> battery at 80% <GlossaryTerm term="DoD">DoD</GlossaryTerm> gives you 80Ah of usable power. A 100Ah <GlossaryTerm term="AGM">AGM</GlossaryTerm> at 50% DoD gives you only 50Ah. You need twice the AGM capacity to match the same usable storage.
              </Tip>
              <AskCommunityShortcut sectionLabel="Batteries" tag="Battery" />
              <LearnAIPanel
                sectionTitle="Batteries"
                sectionContent="LiFePO4: 2000-5000+ cycles, 80-100% usable DoD, half the weight of AGM, fast charging, built-in BMS. AGM: 300-500 cycles, 50% usable DoD, widely available, cheaper upfront. Depth of Discharge matters: 100Ah LiFePO4 at 80% DoD = 80Ah usable. 100Ah AGM at 50% DoD = 50Ah usable."
                buildContext={buildCtx.ready ? buildCtx : null}
                pageId="electrical-basics"
                sectionId="s2-batteries"
              />
            </section>

            <section id="s2-controllers" className="py-10 border-b border-stone-200">
              <SectionAnchor id="s2-controllers" className="text-2xl font-black text-stone-800 mb-2"><SectionReadMark isRead={readSections.has("s2-controllers")}>Charge Controllers</SectionReadMark></SectionAnchor>
              <p className="text-stone-500 text-sm leading-relaxed mb-6">The charge controller sits between your solar panels and your battery. Its job is to regulate the charging process — preventing overcharging.</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 mb-6">
                {[
                  { type: "MPPT", full: "Maximum Power Point Tracking", color: "text-[var(--color-success)]", border: "border-[var(--color-success)]/20", bg: "bg-[var(--color-success)]/10", rec: true, desc: "Continuously adjusts its input to extract the maximum possible power from the panels. Typically 15–30% more efficient than PWM. The right choice for almost every build.", when: "Use MPPT when: your panel voltage is higher than your battery voltage, you have long cable runs, or your system is above 200W." },
                  { type: "PWM", full: "Pulse Width Modulation", color: "text-stone-500", border: "border-stone-200", bg: "bg-stone-50", rec: false, desc: "Forces the panel to operate at battery voltage, which wastes the potential power difference. Simpler and cheaper, but significantly less efficient.", when: "Only use PWM for: tiny systems under 100W, or when the panel Vmp is within 5V of the battery voltage." },
                ].map((c) => (
                  <div key={c.type} className={`${c.bg} border ${c.border} rounded-xl p-5`}>
                    <div className="flex items-center gap-3 mb-1">
                      <h3 className={`text-base font-bold ${c.color}`}><GlossaryTerm term={c.type}>{c.type}</GlossaryTerm></h3>
                      {c.rec && <span className="text-xs px-2 py-0.5 rounded-full border" style={{ background: "var(--color-learn-10)", color: "var(--color-learn)", borderColor: "var(--color-learn-20)" }}>Recommended</span>}
                    </div>
                    <p className={`text-xs ${c.color} opacity-70 mb-3`}>{c.full}</p>
                    <p className="text-xs text-stone-600 leading-relaxed mb-3">{c.desc}</p>
                    <div className="bg-white border border-stone-200 rounded-lg p-3 text-xs text-stone-400 leading-relaxed italic">{c.when}</div>
                  </div>
                ))}
              </div>
              <AskCommunityShortcut sectionLabel="Charge Controllers" tag="MPPT" />
              <LearnAIPanel
                sectionTitle="Charge Controllers"
                sectionContent="MPPT (Maximum Power Point Tracking): continuously adjusts input for max power, 15-30% more efficient than PWM. Use when panel voltage > battery voltage, long cable runs, or systems above 200W. PWM (Pulse Width Modulation): forces panel to battery voltage, simpler and cheaper but significantly less efficient. Only for tiny systems under 100W."
                buildContext={buildCtx.ready ? buildCtx : null}
                pageId="electrical-basics"
                sectionId="s2-controllers"
              />
            </section>

            <section id="s2-inverters" className="py-10 border-b border-stone-200">
              <SectionAnchor id="s2-inverters" className="text-2xl font-black text-stone-800 mb-2"><SectionReadMark isRead={readSections.has("s2-inverters")}>Inverters</SectionReadMark></SectionAnchor>
              <p className="text-stone-500 text-sm leading-relaxed mb-6">An inverter converts DC to AC so you can run normal appliances from your battery bank. Not every build needs one — if you only run 12V devices, you can skip it entirely.</p>
              <div className="space-y-4 mb-6">
                {[
                  { type: "Pure Sine Wave", color: "text-[var(--color-success)]", border: "border-[color-mix(in_srgb,var(--color-success)_20%,transparent)]", bg: "bg-[color-mix(in_srgb,var(--color-success)_8%,transparent)]", rec: true, desc: "Produces clean AC power identical to the grid. Required for sensitive electronics (laptops, TVs, medical equipment), motors, and most modern appliances. Always choose this type." },
                  { type: "Modified Sine Wave", color: "text-stone-500", border: "border-stone-200", bg: "bg-stone-50", rec: false, desc: "Produces a stepped waveform that approximates AC. Can damage sensitive electronics, cause motors to run hot, and make transformers buzz. Avoid unless you have a very specific, simple use case." },
                  { type: "Inverter-Charger (Combi)", color: "text-[var(--color-success)]", border: "border-[var(--color-success)]/20", bg: "bg-[var(--color-success)]/10", rec: false, desc: "Combines a pure sine wave inverter with a multi-stage battery charger and shore power passthrough. The best option for full-time van or boat builds." },
                ].map((inv) => (
                  <div key={inv.type} className={`${inv.bg} border ${inv.border} rounded-xl p-5`}>
                    <div className="flex items-center gap-3 mb-2">
                      <h3 className={`text-sm font-bold ${inv.color}`}>{inv.type}</h3>
                      {inv.rec && <span className="text-xs px-2 py-0.5 rounded-full border" style={{ background: "var(--color-learn-10)", color: "var(--color-learn)", borderColor: "var(--color-learn-20)" }}>Recommended</span>}
                    </div>
                    <p className="text-xs text-stone-600 leading-relaxed">{inv.desc}</p>
                  </div>
                ))}
              </div>
              <Warning>Inverter cables carry very high current. A 1000W inverter at 12V draws over 80A. Use the correct cable size and fuse the cable within 300mm of the battery (178mm / 7&quot; for marine per ABYC E-11). Undersized inverter cables are a leading cause of electrical fires in van builds.</Warning>
              <AskCommunityShortcut sectionLabel="Inverters" tag="Inverter" />
              <LearnAIPanel
                sectionTitle="Inverters"
                sectionContent="Pure Sine Wave: clean AC identical to grid, required for sensitive electronics, motors, modern appliances. Modified Sine Wave: stepped waveform, can damage electronics, avoid. Inverter-Charger (Combi): pure sine + multi-stage charger + shore power passthrough. Inverter cables carry very high current — 1000W at 12V = 83A. Size cables and fuses correctly."
                buildContext={buildCtx.ready ? buildCtx : null}
                pageId="electrical-basics"
                sectionId="s2-inverters"
              />
              {/* Chapter 2 feedback */}
              <SectionFeedback page="electrical-basics" sectionId="ch2-components" sectionLabel="Core Components" theme="light" />
              <SectionNotes page="electrical-basics" pageLabel="Electrical 101" sectionId="ch2-components" sectionLabel="Core Components" theme="light" />
            </section>
          </>
        )}

        {/* ── CABLE SIZING ── */}
        {(activeFilter === "all" || activeFilter === "fundamentals") && (
          <section id="s1-cable-sizing" className="py-10 border-b border-stone-200">
            <SectionAnchor id="s1-cable-sizing" className="text-2xl font-black text-stone-800 mb-2"><SectionReadMark isRead={readSections.has("s1-cable-sizing")}>Cable Sizing — How to Pick the Right Wire</SectionReadMark></SectionAnchor>
            <p className="text-stone-500 text-sm leading-relaxed mb-6">The most common cause of electrical fires in off-grid builds is undersized cable. <GlossaryTerm term="Ampacity">Ampacity</GlossaryTerm> — the maximum current a cable can safely carry — depends on the cable's cross-section, insulation rating, and how it's installed. There is no single universal answer: the same cable carries different current depending on where and how it's run.</p>

            {/* The 3 rules */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
              {[
                { icon: "ri-flashlight-line", color: "text-[var(--color-success)]", bg: "bg-[var(--color-success)]/10", border: "border-[var(--color-success)]/20", title: "Rule 1 — Size for Current", desc: "Calculate the current first: Amps = Watts ÷ Volts. A 1000W inverter on a 12V system draws 83A. Your cable must handle that current continuously without overheating." },
                { icon: "ri-ruler-line", color: "text-[var(--color-info)]", bg: "bg-[var(--color-info)]/10", border: "border-[var(--color-info)]/20", title: "Rule 2 — Size for Length", desc: "Longer cables have more resistance, which means more voltage drop and heat. Always factor in the full run length — both positive and negative combined." },
                { icon: "ri-temp-hot-line", color: "text-[var(--color-warning)]", bg: "bg-[color-mix(in_srgb,var(--color-warning)_10%,transparent)]", border: "border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]", title: "Rule 3 — Derate for Installation", desc: "A cable in free air carries more current than the same cable bundled with others, in conduit, or in a hot engine bay. Always apply derating factors for your actual installation." },
              ].map((r) => (
                <div key={r.title} className={`bg-white border ${r.border} rounded-xl p-5`}>
                  <div className="flex items-center gap-3 mb-3">
                    <div className={`w-8 h-8 flex items-center justify-center ${r.bg} rounded-lg border ${r.border}`}>
                      <i className={`${r.icon} ${r.color} text-sm`} />
                    </div>
                    <h3 className="text-sm font-bold text-stone-800">{r.title}</h3>
                  </div>
                  <p className="text-xs text-stone-600 leading-relaxed">{r.desc}</p>
                </div>
              ))}
            </div>

            {/* Installation method derating */}
            <div className="rounded-xl p-5 mb-6" style={{ background: "color-mix(in srgb, var(--color-warning) 8%, transparent)", border: "1px solid color-mix(in srgb, var(--color-warning) 20%, transparent)" }}>
              <h4 className="text-sm font-bold text-stone-800 mb-1">Installation Method Derating — The Factor Most Builders Ignore</h4>
              <p className="text-xs text-stone-500 leading-relaxed mb-4">Cable ampacity ratings assume ideal conditions — free air, 30°C ambient. Real installations are rarely ideal. Here's how much capacity you lose in common scenarios:</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {[
                  { method: "Free Air", factor: "×1.0", color: "text-[var(--color-success)]", bg: "bg-[color-mix(in_srgb,var(--color-success)_8%,transparent)]", border: "border-[color-mix(in_srgb,var(--color-success)_20%,transparent)]", note: "Full rated ampacity. Cable hanging freely with airflow on all sides." },
                  { method: "In Conduit", factor: "×0.80", color: "text-[var(--color-warning)]", bg: "bg-[color-mix(in_srgb,var(--color-warning)_8%,transparent)]", border: "border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]", note: "20% reduction. Heat can't escape as easily. Multiple cables in the same conduit require further derating." },
                  { method: "Bundled Together", factor: "×0.70", color: "text-[var(--color-warning)]", bg: "bg-[var(--color-warning)]/10", border: "border-[var(--color-warning)]/20", note: "30% reduction. The most common van/RV installation. Multiple cables zip-tied together heat each other. (AS/NZS 3008.1 Table 22 / IEC 60364-5-52 Table B.52.17)" },
                  { method: "Engine Bay", factor: "×0.60", color: "text-[var(--color-danger)]", bg: "bg-[color-mix(in_srgb,var(--color-danger)_6%,transparent)]", border: "border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]", note: "40% reduction. Ambient temperatures regularly exceed 60°C. Use XLPE or silicone cable — PVC softens." },
                  { method: "In Insulation", factor: "×0.50", color: "text-[var(--color-danger)]", bg: "bg-[color-mix(in_srgb,var(--color-danger)_6%,transparent)]", border: "border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]", note: "50% reduction. Worst case. Avoid routing high-current cables through spray foam or insulation panels." },
                ].map((item) => (
                  <div key={item.method} className={`${item.bg} border ${item.border} rounded-lg p-3`}>
                    <div className="flex items-center justify-between mb-1">
                      <p className={`text-xs font-bold ${item.color}`}>{item.method}</p>
                      <span className={`text-xs font-black ${item.color}`}>{item.factor}</span>
                    </div>
                    <p className="text-[10px] text-stone-500 leading-relaxed">{item.note}</p>
                  </div>
                ))}
              </div>
              <div className="mt-3 bg-white border rounded-lg p-3" style={{ borderColor: "color-mix(in srgb, var(--color-warning) 20%, transparent)" }}>
                <p className="text-xs text-stone-600 leading-relaxed">
                  <strong className="text-stone-700">Example:</strong> A 10mm² PVC cable is rated 38A in free air. In a bundled loom (×0.70), it can only safely carry 26A. If that same loom runs through an engine bay (×0.60), it drops to 22A. Size for your actual installation — not the datasheet maximum.
                </p>
              </div>
            </div>

            {/* Insulation types */}
            <div className="bg-white border border-stone-200 rounded-xl p-5 mb-6">
              <h4 className="text-sm font-bold text-stone-800 mb-1">Cable Insulation Types — They're Not All the Same</h4>
              <p className="text-xs text-stone-500 leading-relaxed mb-4">The insulation type determines the maximum operating temperature, which directly affects how much current the cable can carry. Higher temperature rating = more ampacity for the same conductor size.</p>
              <div className="space-y-3">
                {[
                  { type: "PVC (70°C)", badge: "Budget / Basic", badgeBg: "bg-stone-100 text-stone-600", desc: "Standard PVC insulation. Affordable and widely available. Rated to 70°C conductor temperature. Not suitable for engine bays (softens above 70°C) or marine environments (degrades in UV and salt). This is the baseline used in most cable sizing tables.", caution: "Avoid in engine bays and marine environments." },
                  { type: "XLPE / TFX (90°C)", badge: "Recommended", badgeBg: "bg-[color-mix(in_srgb,var(--color-success)_10%,transparent)] text-[var(--color-success)]", desc: "Cross-linked polyethylene. Rated to 90°C — the higher temperature rating means approximately 20% more ampacity than PVC for the same conductor size. More flexible, more durable, and better UV resistance. The standard for quality DC wiring in vehicles and cabins.", caution: null },
                  { type: "LSZH (90°C)", badge: "Enclosed Spaces", badgeBg: "bg-[var(--color-info)]/10 text-[var(--color-info)]", desc: "Low Smoke Zero Halogen. Same temperature rating as XLPE but emits far less toxic smoke if it burns. Required in some marine and commercial applications. Slightly stiffer than XLPE.", caution: null },
                  { type: "Tinned Marine (90°C)", badge: "Marine / Coastal", badgeBg: "bg-teal-100 text-teal-700", desc: "Copper strands individually tinned before insulation. Resists corrosion at terminations — essential in salt water environments. Usually XLPE or LSZH insulated. More expensive but non-negotiable for boats and coastal vehicles.", caution: "Bare copper corrodes rapidly in salt air — tinned copper is not optional for marine use." },
                  { type: "Silicone (180°C+)", badge: "Engine Bay", badgeBg: "bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)] text-[var(--color-danger)]", desc: "Rated to 180°C or higher. Used in engine bays and high-heat environments where PVC and XLPE would degrade. Very flexible. Significantly more expensive. Only necessary for cables that run through or very close to heat sources.", caution: null },
                ].map((ins) => (
                  <div key={ins.type} className="flex items-start gap-3 p-3 bg-stone-50 border border-stone-200 rounded-lg">
                    <div className="flex-shrink-0 pt-0.5">
                      <p className="text-xs font-bold text-stone-800">{ins.type}</p>
                      <span className={`text-[9px] font-semibold px-2 py-0.5 rounded-full ${ins.badgeBg}`}>{ins.badge}</span>
                    </div>
                    <div className="flex-1">
                      <p className="text-xs text-stone-600 leading-relaxed">{ins.desc}</p>
                      {ins.caution && (
                        <p className="text-[10px] mt-1 font-semibold" style={{ color: "var(--color-warning)" }}>{ins.caution}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Cable quality warnings */}
            <Warning>
              <strong className="text-stone-700">CCA (Copper Clad Aluminium) cable</strong> is widely sold on eBay, Amazon, and AliExpress as a cheap alternative to pure copper. It looks identical but has an aluminium core with only a thin copper coating. Aluminium has roughly 60% of copper&apos;s conductivity — meaning a CCA cable runs significantly hotter and drops more voltage than a genuine copper cable of the same size. The amp ratings printed on CCA cable are based on copper conductivity and are therefore misleading. Always buy from a reputable electrical supplier. If the price seems too good to be true, it&apos;s probably CCA.
            </Warning>
            <Warning>
              <strong className="text-stone-700">Welding cables and jumper leads</strong> are often advertised with very high amp ratings (e.g. 400A, 600A). These ratings are for short-duration, intermittent use only — not continuous DC loads. A welding cable rated 400A might only safely carry 80A continuously. Using them for permanent DC wiring is a fire risk. Always use purpose-made DC power cable (XLPE or PVC rated for continuous use).
            </Warning>

            {/* Cable standards */}
            <div className="bg-white border border-stone-200 rounded-xl p-5 mb-6">
              <h4 className="text-sm font-bold text-stone-800 mb-1">Cable Standards — Why the Numbers Differ by Country</h4>
              <p className="text-xs text-stone-500 leading-relaxed mb-4">Different countries use different standards for cable sizing. The ampacity numbers in these standards are not identical — a 6mm² cable is rated differently under AS/NZS vs ABYC. Always use the standard relevant to your country and application.</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
                {[
                  { std: "AS/NZS 3001.2:2022", region: "Australia / New Zealand (caravans/RVs)", desc: "The primary standard for electrical installations in Australian and NZ caravans and motorhomes. Cable sizing per AS/NZS 3008.1. Tycab V90 tinned copper (tycab.com.au) is the most common AU/NZ battery cable — rated using B&S sizing; JASO open-air figures derate ~30% for bundled use." },
                  { std: "AS/NZS 3008.1", region: "Australia / New Zealand (fixed)", desc: "Cable current-carrying capacity standard for fixed electrical installations. Table-based ampacity with derating factors. Used for off-grid cabins and sheds. Tycab V90 and Olex/Nexans cable are the typical products." },
                  { std: "IEC 60364-5-52 / IEC 60364-7-721", region: "International / Europe", desc: "International standard for cable sizing and low-voltage wiring. IEC 60364-7-721 specifically covers caravans and caravan sites. Nexans/Prysmian H07V-K or ÖLFLEX cable is typical." },
                  { std: "ABYC E-11", region: "Marine / RV (USA)", desc: "American Boat and Yacht Council standard. More conservative than AS/NZS — requires tinned copper (mandatory), stricter derating, and lower ampacity limits for engine spaces. Ancor Marine Grade (ancorproducts.com) is the standard US marine cable." },
                  { std: "NEC 310 / Article 690", region: "USA (land/fixed)", desc: "National Electrical Code. AWG-based. For US fixed off-grid solar installations. Not applied to mobile rigs — use ABYC E-11 for US boats and RVs." },
                  { std: "BS 7671:2018 (18th Edition)", region: "United Kingdom", desc: "UK IET Wiring Regulations. IEC-derived but UK-specific. Voltage drop max 3% from private LV source (Table 4Ab). BASEC/HAR approved flexible cable is standard." },
                ].map((s) => (
                  <div key={s.std} className="p-3 bg-stone-50 border border-stone-200 rounded-lg">
                    <p className="text-xs font-bold text-stone-800">{s.std}</p>
                    <p className="text-[9px] text-stone-400 mb-1">{s.region}</p>
                    <p className="text-[10px] text-stone-500 leading-relaxed">{s.desc}</p>
                  </div>
                ))}
              </div>
              <div className="bg-stone-50 border border-stone-200 rounded-lg p-3">
                <p className="text-[10px] text-stone-500 leading-relaxed">
                  <strong className="text-stone-700">Vehicle vs building installations:</strong> Van, caravan, and boat DC systems follow AS/NZS 3001.2 (AU/NZ) or ABYC E-11 (US marine/RV). Off-grid cabins and sheds follow AS/NZS 3000 (AU/NZ), IEC 60364 (EU), NEC (US), or BS 7671 (UK) as fixed installations — these have different earthing, bonding, and RCD requirements from mobile installations.
                  <br /><br />
                  <strong className="text-stone-700">Cable product by region:</strong> AU/NZ → Tycab V90 tinned copper (tycab.com.au, B&S sizing) · US Marine/RV → Ancor Marine Grade (ancorproducts.com, AWG sizing) · EU/UK → Nexans H07V-K or Prysmian flexible DC (nexans.com.au, IEC mm² sizing)
                </p>
              </div>
            </div>

            <div className="flex items-center gap-4 bg-white border border-stone-200 rounded-xl p-4">
              <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "var(--color-learn-10)" }}>
                <i className="ri-calculator-line" style={{ color: "var(--color-learn)" }} />
              </div>
              <div className="flex-1">
                <p className="text-sm font-semibold text-stone-800">Use the Cable &amp; Fuse Checker</p>
                <p className="text-xs text-stone-500 mt-0.5">Select your installation method and cable type — the calculator applies the correct derating automatically.</p>
              </div>
              <Link to="/cable-checker" className="flex items-center gap-1.5 text-white text-xs font-semibold px-4 py-2 rounded-full transition-opacity hover:opacity-80 cursor-pointer whitespace-nowrap flex-shrink-0" style={{ background: "var(--color-learn)" }}>
                Open Cable Checker <i className="ri-arrow-right-line" />
              </Link>
            </div>
            <AskCommunityShortcut sectionLabel="Cable Sizing" tag="Cable Sizing" />
            <LearnAIPanel
              sectionTitle="Cable Sizing"
              sectionContent="Three rules: 1) Size for current — Amps = Watts ÷ Volts. 2) Size for length — longer cables have more resistance and voltage drop. 3) Derate for installation — free air (×1.0), conduit (×0.80), bundled (×0.70 per AS/NZS 3008.1 Table 22 / IEC 60364-5-52 Table B.52.17), engine bay (×0.60), in insulation (×0.50). CCA cable has 60% of copper's conductivity and is a fire risk. Welding cable ratings are for intermittent use only."
              buildContext={buildCtx.ready ? buildCtx : null}
              pageId="electrical-basics"
              sectionId="s1-cable-sizing"
            />
          </section>
        )}

        {/* ── FUSE TYPES ── */}
        {(activeFilter === "all" || activeFilter === "fundamentals") && (
          <section id="s1-fuses" className="py-10 border-b border-stone-200">
            <SectionAnchor id="s1-fuses" className="text-2xl font-black text-stone-800 mb-2"><SectionReadMark isRead={readSections.has("s1-fuses")}>Fuse Types — Which One Goes Where</SectionReadMark></SectionAnchor>
            <p className="text-stone-500 text-sm leading-relaxed mb-8">Not all fuses are the same. Each type has a different current range, blow speed, and job in the system.</p>
            <div className="space-y-4 mb-8">
              {[
                { name: "Blade Fuse (ATO / ATC / Mini)", range: "5A – 40A", color: "text-[var(--color-warning)]", border: "border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]", bg: "bg-[color-mix(in_srgb,var(--color-warning)_8%,transparent)]", icon: "ri-flashlight-line", where: "Branch circuits — lights, fans, USB chargers, water pumps", desc: "The small coloured fuses you see in car fuse boxes. Cheap, widely available, and easy to replace. Use these for any low-current branch circuit in your system.", tip: "Always size to the cable, not the load. A 10A cable gets a 10A fuse — even if the device only draws 3A.", notFor: "Never use blade fuses on high-current runs (inverter, battery main)." },
                { name: "MIDI Fuse", range: "30A – 200A", color: "text-[var(--color-success)]", border: "border-[var(--color-success)]/20", bg: "bg-[var(--color-success)]/10", icon: "ri-shield-line", where: "Mid-range runs — MPPT controller feed, DC-DC charger, distribution panel feed", desc: "A step up from blade fuses. MIDI fuses handle higher currents and are commonly used for charge controller cables and DC-DC charger feeds.", tip: "MIDI fuses are a good choice for your MPPT controller's battery cable — typically 40A–80A.", notFor: null },
                { name: "ANL Fuse", range: "60A – 750A", color: "text-[var(--color-warning)]", border: "border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]", bg: "bg-[color-mix(in_srgb,var(--color-warning)_8%,transparent)]", icon: "ri-shield-check-line", where: "Main battery fuse for lead-acid (AGM/flooded) systems", desc: "A large, flat fuse that sits in a bolt-down ANL fuse holder. Semi-slow blow — designed to handle the surge currents of lead-acid batteries.", tip: "ANL fuses are fine for AGM systems. They're the most common main fuse in van builds using lead-acid batteries.", notFor: null },
                { name: "Class T Fuse", range: "60A – 400A", color: "text-[var(--color-danger)]", border: "border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]", bg: "bg-[color-mix(in_srgb,var(--color-danger)_6%,transparent)]", icon: "ri-error-warning-line", where: "Main battery fuse — mandatory for LiFePO4 main battery cables", desc: "A fast-blow fuse specifically designed for high-fault-current DC systems. Clears in microseconds — fast enough to interrupt the enormous fault currents a LiFePO4 battery can deliver on the main battery cable.", tip: "Littelfuse KLKD series is the most common Class T fuse used in van and RV builds. Install within 178–300mm of the battery positive terminal (178mm / 7\" for marine per ABYC E-11, 300mm for land installations per AS/NZS 3000 / NEC 310).", notFor: null },
              ].map((f) => (
                <div key={f.name} className={`${f.bg} border ${f.border} rounded-xl p-5`}>
                  <div className="flex items-start gap-4">
                    <div className={`w-10 h-10 flex items-center justify-center ${f.bg} border ${f.border} rounded-xl flex-shrink-0`}>
                      <i className={`${f.icon} ${f.color} text-base`} />
                    </div>
                    <div>
                      <div className="flex items-center gap-3 flex-wrap mb-1">
                        <h3 className={`text-sm font-bold ${f.color}`}>{f.name}</h3>
                        <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full border ${f.bg} ${f.border} ${f.color}`}>{f.range}</span>
                      </div>
                      <p className={`text-[10px] font-semibold uppercase tracking-wider ${f.color} opacity-70 mb-2`}>{f.where}</p>
                      <p className="text-xs text-stone-600 leading-relaxed mb-3">{f.desc}</p>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <div className="flex items-start gap-2 bg-white border border-stone-200 rounded-lg px-3 py-2 flex-1">
                          <i className="ri-lightbulb-line text-xs flex-shrink-0 mt-0.5" style={{ color: "var(--color-warning)" }} />
                          <p className="text-xs text-stone-500 leading-relaxed">{f.tip}</p>
                        </div>
                        {f.notFor && (
                          <div className="flex items-start gap-2 rounded-lg px-3 py-2 flex-1" style={{ background: "color-mix(in srgb, var(--color-danger) 6%, transparent)", border: "1px solid color-mix(in srgb, var(--color-danger) 20%, transparent)" }}>
                            <i className="ri-close-circle-line text-xs flex-shrink-0 mt-0.5" style={{ color: "var(--color-danger)" }} />
                            <p className="text-xs leading-relaxed" style={{ color: "var(--color-danger)" }}>{f.notFor}</p>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <Tip>
              <strong className="text-stone-700">The rule:</strong> Use a <GlossaryTerm term="Class T">Class T fuse</GlossaryTerm> on the main battery cable for any <GlossaryTerm term="LiFePO4">LiFePO4</GlossaryTerm> battery. Use an <GlossaryTerm term="ANL">ANL fuse</GlossaryTerm> on the main battery cable for <GlossaryTerm term="AGM">AGM</GlossaryTerm>. For branch circuits (MPPT, DC-DC, lights, etc.), use blade, MIDI, ANL or Mega fuses sized to the cable&apos;s <GlossaryTerm term="Ampacity">ampacity</GlossaryTerm>, not the device&apos;s draw.
            </Tip>

            {/* Fuse quality section */}
            <div className="rounded-xl p-5 mb-6" style={{ background: "color-mix(in srgb, var(--color-danger) 6%, transparent)", border: "1px solid color-mix(in srgb, var(--color-danger) 20%, transparent)" }}>
              <h4 className="text-sm font-bold text-stone-800 mb-1">Fuse Quality — Why Cheap Fuses Are Dangerous</h4>
              <p className="text-xs text-stone-500 leading-relaxed mb-4">
                Not all fuses are equal. A fuse that looks identical to a genuine Littelfuse Class T may have a fraction of the interrupt rating. If a cheap fuse fails to clear a fault, the element can arc and weld closed — turning the fuse into a conductor at the worst possible moment.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
                {[
                  { title: "Interrupt Rating", desc: "The maximum fault current a fuse can safely clear. A genuine Class T fuse clears 20,000A+ in microseconds. A cheap counterfeit may only handle 2,000A — and a LiFePO4 battery can deliver 10,000A+ into a dead short." },
                  { title: "Blow Speed", desc: "Class T fuses are fast-blow by design — they clear in microseconds. Slow-blow fuses (like some ANL copies) may not clear fast enough to protect lithium battery cables from the enormous fault currents involved." },
                  { title: "Fuse Holder Quality", desc: "The holder matters as much as the fuse. Cheap Mega fuse holders have thin contact plates that arc and overheat at high current. The holder can melt or catch fire even if the fuse itself is genuine." },
                  { title: "Counterfeit Fuses", desc: "Class T fuses from unknown brands on eBay or AliExpress may look identical to genuine Littelfuse KLKD fuses. If you can't find a datasheet with an interrupt rating, don't buy it." },
                ].map((item) => (
                  <div key={item.title} className="bg-white rounded-lg p-3" style={{ border: "1px solid color-mix(in srgb, var(--color-danger) 20%, transparent)" }}>
                    <p className="text-xs font-bold mb-1" style={{ color: "var(--color-danger)" }}>{item.title}</p>
                    <p className="text-[10px] text-stone-500 leading-relaxed">{item.desc}</p>
                  </div>
                ))}
              </div>
              <div className="bg-white rounded-lg p-3" style={{ border: "1px solid color-mix(in srgb, var(--color-success) 20%, transparent)" }}>
                <p className="text-xs font-bold mb-2" style={{ color: "var(--color-success)" }}>Trusted Fuse Brands</p>
                <p className="text-[10px] text-stone-500 leading-relaxed mb-2">Buy fuses from manufacturers who publish datasheets with interrupt ratings and are independently tested:</p>
                <div className="flex flex-wrap gap-1.5">
                  {["Littelfuse", "Bussmann (Eaton)", "Blue Sea Systems", "Narva", "Victron Energy", "REDARC", "Hella"].map((brand) => (
                    <span key={brand} className="text-[9px] font-semibold px-2 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-success) 8%, transparent)", color: "var(--color-success)", border: "1px solid color-mix(in srgb, var(--color-success) 20%, transparent)" }}>{brand}</span>
                  ))}
                </div>
              </div>
            </div>

            {/* Fuse standards */}
            <div className="bg-white border border-stone-200 rounded-xl p-5 mb-6">
              <h4 className="text-sm font-bold text-stone-800 mb-1">Fuse Standards — What the Certifications Mean</h4>
              <p className="text-xs text-stone-500 leading-relaxed mb-3">Fuses are tested to specific standards. A fuse that meets the standard has been independently verified to interrupt fault current safely at its rated voltage and current.</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {[
                  { std: "UL 248", region: "USA / North America", desc: "Underwriters Laboratories fuse testing standard. UL 248-15 covers Class T fuses specifically. Look for the UL mark on the fuse body or packaging." },
                  { std: "IEC 60269", region: "International / Europe", desc: "International Electrotechnical Commission standard for low-voltage fuses. Widely adopted in Europe, Asia, and Australia. Look for IEC 60269 compliance on the datasheet." },
                  { std: "AS/NZS 60269", region: "Australia / New Zealand", desc: "Australian adoption of IEC 60269. Required for electrical installations in Australia and New Zealand. Littelfuse and Bussmann products typically meet this standard." },
                ].map((s) => (
                  <div key={s.std} className="p-3 bg-stone-50 border border-stone-200 rounded-lg">
                    <p className="text-xs font-bold text-stone-800">{s.std}</p>
                    <p className="text-[9px] text-stone-400 mb-1">{s.region}</p>
                    <p className="text-[10px] text-stone-500 leading-relaxed">{s.desc}</p>
                  </div>
                ))}
              </div>
            </div>

            <AskCommunityShortcut sectionLabel="Fuse Types" tag="Fuses" />
            <LearnAIPanel
              sectionTitle="Fuse Types"
              sectionContent="Blade Fuse (ATO/ATC/Mini): 5-40A, branch circuits only. MIDI Fuse: 30-200A, mid-range runs like MPPT and DC-DC. ANL Fuse: 60-750A, main battery fuse for lead-acid. Class T Fuse: 60-400A, mandatory for main battery cables on LiFePO4 systems — fast-blow, clears in microseconds. Branch circuits on lithium do NOT require Class T. Size all fuses to cable ampacity, not device draw. Place main battery fuse within 178mm–300mm of battery positive (178mm / 7&quot; marine/ABYC E-11, 300mm land per AS/NZS 3000 / NEC 310). Cheap counterfeit fuses can arc and weld closed."
              buildContext={buildCtx.ready ? buildCtx : null}
              pageId="electrical-basics"
              sectionId="s1-fuses"
            />
          </section>
        )}

        {/* ── SYSTEM DESIGN ── */}
        {(activeFilter === "all" || activeFilter === "design") && (
          <>
            <section id="s3-intro" className="pt-10 pb-8 border-b border-stone-200">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "var(--color-learn-10)", border: "1px solid var(--color-learn-20)" }}>
                  <i className="ri-node-tree text-base" style={{ color: "var(--color-learn)" }} />
                </div>
                <SectionReadMark isRead={readSections.has("s3-intro")} className="text-2xl font-black text-stone-800">System Design &amp; Installation</SectionReadMark>
              </div>
              <p className="text-stone-500 text-sm leading-relaxed max-w-2xl">Now that you understand the components, it&apos;s time to put them together. This section walks you through sizing, safety, vehicle integration, and a practical build guide.</p>
              <LearnAIPanel
                sectionTitle="System Design & Installation"
                sectionContent="System design brings all components together: sizing your solar array for your location's peak sun hours, sizing your battery bank for your daily loads and desired autonomy days, selecting the right charge controller, sizing all cables and fuses for safety, adding monitoring instruments, and integrating vehicle charging if applicable. Follow the build sequence: plan, mount, run cables, connect & test, commission."
                buildContext={buildCtx.ready ? buildCtx : null}
                pageId="electrical-basics"
                sectionId="s3-intro"
              />
            </section>

            <section id="s3-sizing" className="py-10 border-b border-stone-200">
              <SectionAnchor id="s3-sizing" className="text-2xl font-black text-stone-800 mb-2"><SectionReadMark isRead={readSections.has("s3-sizing")}>Sizing Your System</SectionReadMark></SectionAnchor>
              <p className="text-stone-500 text-sm leading-relaxed mb-8">System sizing is a step-by-step process. Work through these steps in order — each one feeds into the next.</p>
              <div className="space-y-4">
                {[
                  { step: "01", color: "var(--color-learn)", title: "Calculate Your Daily Energy Load", desc: "List every electrical device you'll use. For each one, write down its wattage and how many hours per day you'll run it. Multiply to get Wh/day. Add them all up.", example: "Fridge 50W × 24h = 1,200Wh. Lights 20W × 5h = 100Wh. Laptop 60W × 4h = 240Wh. Total = 1,540Wh/day." },
                  { step: "02", color: "#b45309", title: "Find Your Peak Sun Hours", desc: "Look up the average peak sun hours for your location and the season you'll be using the system most. Use a conservative (lower) figure to avoid undersizing.", example: "Australia (QLD/WA): ~5–6h · Southern Europe: ~4–5h · UK/Northern Europe: ~1.5–3h · USA Southwest: ~5–7h" },
                  { step: "03", color: "#ca8a04", title: "Size Your Solar Array", desc: "Divide your daily Wh by your peak sun hours, then multiply by 1.25 for real-world losses.", example: "1,540Wh ÷ 6 hours × 1.25 = 321W minimum. Round up to the next standard size — 400W (2× 200W panels)." },
                  { step: "04", color: "#0284c7", title: "Size Your Battery Bank", desc: "Decide how many days of autonomy you need. Divide your daily Wh by your battery's usable DoD.", example: "2 days autonomy, LiFePO4 at 80% DoD: (1,540 × 2) ÷ 0.80 = 3,850Wh. At 24V: 3,850 ÷ 24 = 160Ah." },
                  { step: "05", color: "#7c3aed", title: "Size Your Charge Controller", desc: "Use the formula: (Total Panel Watts ÷ Battery Voltage) × 1.25. Round up to the next standard controller size.", example: "400W ÷ 24V × 1.25 = 20.8A. Use a 30A MPPT controller." },
                  { step: "06", color: "#059669", title: "Size Your Cables & Fuses", desc: "Every cable run needs to be sized for the maximum current it will carry. Use our Wire Calculator — don't guess.", example: "Battery to inverter: 1000W ÷ 12V = 83A. With 1.25 safety factor = 100A. Use 10mm² cable, fused at 120A within 300mm of the battery (178mm / 7&quot; for marine per ABYC E-11, 300mm for land per AS/NZS 3000 / NEC 310)." },
                ].map((s) => (
                  <div key={s.step} className="bg-white border border-stone-200 rounded-xl p-5">
                    <div className="flex items-start gap-4">
                      <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0 text-sm font-black" style={{ backgroundColor: `${s.color}15`, border: `1px solid ${s.color}35`, color: s.color }}>{s.step}</div>
                      <div className="flex-1">
                        <h4 className="text-sm font-bold text-stone-800 mb-2">{s.title}</h4>
                        <p className="text-xs text-stone-500 leading-relaxed mb-2">{s.desc}</p>
                        <div className="bg-stone-50 border border-stone-200 rounded-lg p-3 text-xs text-stone-500 leading-relaxed font-mono">{s.example}</div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              <TryInCalculator tool="setup-guide" label="Use My Systems to do this for you" description="Our guided wizard walks through every sizing step and does all the maths automatically." />
              <AskCommunityShortcut sectionLabel="System Sizing" tag="Sizing" />
              <LearnAIPanel
                sectionTitle="Sizing Your System"
                sectionContent="6-step process: 1) Calculate daily energy load — list all devices, Watts × hours. 2) Find peak sun hours for your location. 3) Size solar: (Daily Wh ÷ PSH) × 1.25. 4) Size battery: (Daily Wh × Autonomy) ÷ (Voltage × DoD). 5) Size MPPT: (Panel Watts ÷ Battery Voltage) × 1.25. 6) Size cables and fuses for max current."
                buildContext={buildCtx.ready ? buildCtx : null}
                pageId="electrical-basics"
                sectionId="s3-sizing"
              />
            </section>

            <section id="s3-monitoring" className="py-10 border-b border-stone-200">
              <SectionAnchor id="s3-monitoring" className="text-2xl font-black text-stone-800 mb-2"><SectionReadMark isRead={readSections.has("s3-monitoring")}>Monitoring &amp; Safety</SectionReadMark></SectionAnchor>
              <p className="text-stone-500 text-sm leading-relaxed mb-6">A well-monitored system is a safe system. These are the instruments that keep your build running reliably.</p>
              <div className="space-y-4">
                {[
                  { icon: "ri-dashboard-3-line", color: "text-[var(--color-info)]", bg: "bg-[var(--color-info)]/8", border: "border-[var(--color-info)]/20", title: "Battery Monitor (Shunt-based)", desc: "Tracks state of charge, voltage, current, and time-to-go. Essential for LiFePO4 — voltage alone is useless for SoC. Victron BMV-712 or SmartShunt are the most popular choices." },
                  { icon: "ri-shield-check-line", color: "text-[var(--color-success)]", bg: "bg-[color-mix(in_srgb,var(--color-success)_8%,transparent)]", border: "border-[color-mix(in_srgb,var(--color-success)_20%,transparent)]", title: "BMS (Battery Management System)", desc: "Built into most LiFePO4 batteries. Protects cells from overcharge, over-discharge, over-current, and temperature extremes. Never bypass the BMS." },
                  { icon: "ri-fire-line", color: "text-[var(--color-danger)]", bg: "bg-[color-mix(in_srgb,var(--color-danger)_6%,transparent)]", border: "border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]", title: "Smoke & CO Detector", desc: "Install a smoke detector near your battery bank. A CO detector is essential if you have a gas appliance or generator in an enclosed space." },
                ].map((item) => (
                  <div key={item.title} className={`${item.bg} border ${item.border} rounded-xl p-5`}>
                    <div className="flex items-start gap-4">
                      <div className={`w-9 h-9 flex items-center justify-center ${item.bg} border ${item.border} rounded-xl flex-shrink-0`}><i className={`${item.icon} ${item.color} text-base`} /></div>
                      <div>
                        <h3 className="text-sm font-bold text-stone-800 mb-2">{item.title}</h3>
                        <p className="text-xs text-stone-600 leading-relaxed">{item.desc}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              <Tip>
                A <GlossaryTerm term="Shunt">shunt</GlossaryTerm>-based battery monitor is the only reliable way to track <GlossaryTerm term="SoC">State of Charge</GlossaryTerm> on a <GlossaryTerm term="LiFePO4">LiFePO4</GlossaryTerm> battery. The voltage curve is so flat that voltage alone tells you almost nothing between 20% and 80% <GlossaryTerm term="SoC">SoC</GlossaryTerm>.
              </Tip>
              <LearnAIPanel
                sectionTitle="Monitoring & Safety"
                sectionContent="Three essential instruments: 1) Shunt-based battery monitor — tracks SoC, voltage, current, time-to-go. Essential for LiFePO4. 2) BMS — built into most LiFePO4, protects from overcharge, over-discharge, over-current, temperature extremes. 3) Smoke & CO detector — install near battery bank. Never bypass the BMS."
                buildContext={buildCtx.ready ? buildCtx : null}
                pageId="electrical-basics"
                sectionId="s3-monitoring"
              />
            </section>

            <section id="s3-vehicle" className="py-10 border-b border-stone-200">
              <SectionAnchor id="s3-vehicle" className="text-2xl font-black text-stone-800 mb-2"><SectionReadMark isRead={readSections.has("s3-vehicle")}>Vehicle Integration</SectionReadMark></SectionAnchor>
              <p className="text-stone-500 text-sm leading-relaxed mb-6">If your off-grid system is in a vehicle, you have an additional charging source: the alternator.</p>
              <div className="space-y-4 mb-6">
                {[
                  { icon: "ri-car-line", color: "text-[var(--color-info)]", bg: "bg-[var(--color-info)]/8", border: "border-[var(--color-info)]/20", title: "DC-DC Charger (Recommended)", desc: "A DC-DC charger takes the alternator's output and converts it to the correct charging voltage for your house battery. It's isolated, so it won't drain your starter battery.", note: "This is the correct solution for modern vehicles with smart alternators (Euro 5/6 engines)." },
                  { icon: "ri-switch-line", color: "text-stone-500", bg: "bg-stone-50", border: "border-stone-200", title: "VSR / Split Charge Relay (Older Vehicles Only)", desc: "A Voltage Sensitive Relay connects the starter and house batteries when the alternator voltage rises above a threshold. Simple and cheap, but not suitable for LiFePO4 or modern smart alternators.", note: "Only use a VSR with AGM batteries in older vehicles with conventional alternators." },
                ].map((item) => (
                  <div key={item.title} className={`${item.bg} border ${item.border} rounded-xl p-5`}>
                    <div className="flex items-start gap-4">
                      <div className={`w-9 h-9 flex items-center justify-center ${item.bg} border ${item.border} rounded-xl flex-shrink-0 mt-0.5`}><i className={`${item.icon} ${item.color} text-base`} /></div>
                      <div>
                        <h3 className="text-sm font-bold text-stone-800 mb-2">{item.title}</h3>
                        <p className="text-xs text-stone-600 leading-relaxed mb-3">{item.desc}</p>
                        <div className="bg-white border border-stone-200 rounded-lg p-3 text-xs text-stone-400 leading-relaxed italic">{item.note}</div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              <AskCommunityShortcut sectionLabel="Vehicle Integration" tag="DC-DC" />
              <LearnAIPanel
                sectionTitle="Vehicle Integration"
                sectionContent="Two charging methods from alternator: 1) DC-DC Charger — takes alternator output, converts to correct charging voltage for house battery. Isolated, won't drain starter battery. Correct for modern smart alternators (Euro 5/6). 2) VSR/Split Charge Relay — connects starter and house batteries when alternator voltage rises. Simple and cheap. Only for older vehicles with conventional alternators and AGM batteries."
                buildContext={buildCtx.ready ? buildCtx : null}
                pageId="electrical-basics"
                sectionId="s3-vehicle"
              />
            </section>

            <section id="s3-build" className="py-10 border-b border-stone-200">
              <SectionAnchor id="s3-build" className="text-2xl font-black text-stone-800 mb-2"><SectionReadMark isRead={readSections.has("s3-build")}>Step-by-Step Build Guide</SectionReadMark></SectionAnchor>
              <p className="text-stone-500 text-sm leading-relaxed mb-8">Here&apos;s the practical build sequence for a typical 12V or 24V off-grid system. Follow this order — it&apos;s designed to keep you safe and make testing easier at each stage.</p>
              <div className="space-y-3 mb-8">
                {[
                  { phase: "Plan", color: "#7c3aed", steps: ["Complete your load calculation and system sizing before buying anything", "Draw a simple wiring diagram showing every component and cable run", "List every cable run with its length, current, and required gauge"] },
                  { phase: "Mount Components", color: "#0284c7", steps: ["Mount the battery bank in a ventilated, accessible location", "Mount the charge controller near the battery (short cable run)", "Mount the inverter close to the battery (high current = short cable)"] },
                  { phase: "Run Cables", color: "var(--color-learn)", steps: ["Run all cables before connecting anything", "Use conduit wherever cables pass through panels or run near heat sources", "Label every cable at both ends before connecting"] },
                  { phase: "Connect & Test", color: "#b45309", steps: ["Connect the charge controller to the battery first (no panels yet)", "Connect the solar panels to the charge controller", "Connect the DC loads via the fuse box", "Connect the inverter last — test with a small load before a large one"] },
                  { phase: "Commission", color: "#059669", steps: ["Verify the battery monitor is reading correctly (zero current at rest)", "Check the charge controller is showing the correct battery voltage", "Run each load individually and check the current draw matches expectations"] },
                ].map((phase) => (
                  <div key={phase.phase} className="bg-white border border-stone-200 rounded-xl overflow-hidden">
                    <div className="flex items-center gap-3 px-5 py-3 border-b border-stone-100" style={{ backgroundColor: `${phase.color}08` }}>
                      <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: phase.color }} />
                      <span className="text-sm font-bold" style={{ color: phase.color }}>{phase.phase}</span>
                    </div>
                    <div className="px-5 py-4 space-y-2">
                      {phase.steps.map((step, i) => (
                        <div key={i} className="flex items-start gap-3">
                          <span className="text-xs font-mono text-stone-300 w-4 flex-shrink-0 mt-0.5">{i + 1}.</span>
                          <p className="text-xs text-stone-600 leading-relaxed">{step}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
              <LearnAIPanel
                sectionTitle="Step-by-Step Build Guide"
                sectionContent="5 phases: Plan — complete load calc and sizing before buying. Mount — battery in ventilated accessible location, controller near battery, inverter close to battery. Run Cables — all cables before connecting anything, use conduit, label both ends. Connect & Test — controller to battery first, then panels, then DC loads, then inverter. Commission — verify monitor reads zero at rest, check controller voltage, test each load individually."
                buildContext={buildCtx.ready ? buildCtx : null}
                pageId="electrical-basics"
                sectionId="s3-build"
              />
              {/* Chapter 3 feedback */}
              <SectionFeedback page="electrical-basics" sectionId="ch3-design" sectionLabel="System Design & Installation" theme="light" />
              <SectionNotes page="electrical-basics" pageLabel="Electrical 101" sectionId="ch3-design" sectionLabel="System Design & Installation" theme="light" />
            </section>
          </>
        )}

        {/* COMMON MISTAKES */}
        {(activeFilter === "all" || activeFilter === "mistakes") && (
          <section id="common-mistakes" className="py-10 border-b border-stone-200" style={{ scrollMarginTop: "100px" }}>
            <div className="flex items-center gap-3 mb-3">
              <div className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-danger) 8%, transparent)", border: "1px solid color-mix(in srgb, var(--color-danger) 20%, transparent)" }}>
                <i className="ri-error-warning-line text-base" style={{ color: "var(--color-danger)" }} />
              </div>
              <h2 className="text-2xl font-black text-stone-800">Common Beginner Mistakes</h2>
            </div>
            <p className="text-stone-500 text-sm leading-relaxed mb-8 max-w-2xl">These are the mistakes that show up again and again in off-grid builds — some are just expensive, some are genuinely dangerous.</p>
            <div className="space-y-3">
              {COMMON_MISTAKES.map((m) => {
                const cfg = severityConfig[m.severity as keyof typeof severityConfig];
                const isOpen = expandedMistake === m.id;
                return (
                  <div key={m.id} className={`${cfg.bg} border ${cfg.border} rounded-xl overflow-hidden transition-all`}>
                    <button onClick={() => setExpandedMistake(isOpen ? null : m.id)} className="w-full flex items-start gap-4 px-5 py-4 text-left cursor-pointer hover:bg-black/[0.02] transition-colors">
                      <div className={`w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0 mt-0.5 ${cfg.bg} border ${cfg.border}`}>
                        <i className={`${m.icon} text-sm ${cfg.badge.split(" ")[1]}`} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1 flex-wrap">
                          <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${cfg.badge}`}>{cfg.label}</span>
                        </div>
                        <p className="text-sm font-bold text-stone-800">{m.title}</p>
                        <p className="text-xs text-stone-500 mt-0.5 leading-relaxed">{m.short}</p>
                      </div>
                      <div className="w-5 h-5 flex items-center justify-center flex-shrink-0 mt-1">
                        <i className={`text-stone-400 text-sm transition-transform ${isOpen ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"}`} />
                      </div>
                    </button>
                    {isOpen && (
                      <div className="px-5 pb-5 border-t border-stone-200">
                        <p className="text-sm text-stone-600 leading-relaxed pt-4 mb-4">{m.detail}</p>
                        <div className="flex items-start gap-3 bg-white border border-stone-200 rounded-xl p-4">
                          <div className="w-7 h-7 flex items-center justify-center bg-[color-mix(in_srgb,var(--color-success)_20%,transparent)] rounded-lg flex-shrink-0">
                            <i className={`${m.fixIcon} text-[var(--color-success)] text-xs`} />
                          </div>
                          <div className="flex-1">
                            <p className="text-xs font-semibold text-[var(--color-success)] mb-1">The Fix</p>
                            <p className="text-xs text-stone-600 leading-relaxed">{m.fix}</p>
                          </div>
                          {m.fixLink && (
                            <Link to={m.fixLink} className="flex items-center gap-1 text-xs cursor-pointer whitespace-nowrap flex-shrink-0" style={{ color: "var(--color-success)" }}>
                              Open <i className="ri-arrow-right-line text-xs" />
                            </Link>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            <LearnAIPanel
              sectionTitle="Common Beginner Mistakes"
              sectionContent="10 critical mistakes: 1) Undersizing cable — resistance creates heat and fire risk. 2) Wrong fuse rating — fuse protects cable not device. 3) Charging LiFePO4 with AGM settings — equalisation destroys lithium cells. 4) Sizing solar for summer only — winter PSH drops 30-60%. 5) Forgetting inverter idle draw — 20-40W 24/7 drains battery. 6) Charging LiFePO4 below 0°C — permanent damage. 7) Mixing old and new batteries — both fail faster. 8) Loose connections — resistance heaters. 9) No battery monitor — flying blind on LiFePO4. 10) Buying CCA cable or cheap fuses — fire hazards."
              buildContext={buildCtx.ready ? buildCtx : null}
              pageId="electrical-basics"
              sectionId="common-mistakes"
            />
            <SectionFeedback page="electrical-basics" sectionId="common-mistakes" sectionLabel="Common Mistakes" theme="light" />
            <SectionNotes page="electrical-basics" pageLabel="Electrical 101" sectionId="common-mistakes" sectionLabel="Common Mistakes" theme="light" />
          </section>
        )}

        {/* FAQs */}
        {(activeFilter === "all" || activeFilter === "faqs") && (
          <section id="faqs-basics" className="py-10 border-b border-stone-200">
            <span className="text-stone-400 text-xs font-bold uppercase tracking-widest">Common Questions</span>
            <h2 className="text-2xl font-black text-stone-800 mt-2 mb-8">Beginner FAQs</h2>
            <div className="space-y-3">
              {FAQS.map((faq, i) => (
                <div key={i} className="bg-white border border-stone-200 rounded-xl overflow-hidden">
                  <button onClick={() => setOpenFaq(openFaq === i ? null : i)} className="w-full flex items-center gap-4 px-5 py-4 text-left cursor-pointer hover:bg-stone-50 transition-colors">
                    <div className="w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "var(--color-learn-10)" }}>
                      <i className="ri-question-line text-xs" style={{ color: "var(--color-learn)" }} />
                    </div>
                    <p className="text-sm font-semibold text-stone-800 flex-1">{faq.q}</p>
                    <div className="w-5 h-5 flex items-center justify-center flex-shrink-0">
                      <i className={`text-stone-400 text-sm transition-transform ${openFaq === i ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"}`} />
                    </div>
                  </button>
                  {openFaq === i && (
                    <div className="px-5 pb-5 border-t border-stone-100">
                      <p className="text-sm text-stone-600 leading-relaxed pt-4">{faq.a}</p>
                    </div>
                  )}
                </div>
              ))}
            </div>
            <AskCommunityShortcut sectionLabel="Beginner FAQs" tag="Fundamentals" />
            <LearnAIPanel
              sectionTitle="Beginner FAQs"
              sectionContent="Common questions answered: Do you need an electrician? DC under 50V usually allows DIY, 240V/120V AC typically requires licensed electrician. 12V vs 24V? 12V simpler for small builds, 24V halves current for same power allowing thinner cables — better above 600W solar. How much solar? Calculate daily Wh, divide by peak sun hours, multiply by 1.25. Can you run a fridge? Yes — 100W panel + 100Ah LiFePO4 typically runs a small fridge 1-2 days without sun. Best battery? LiFePO4 — lighter, 3-5x longer life, 80-100% DoD. Need a battery monitor? Yes — essential for LiFePO4 due to flat voltage curve."
              buildContext={buildCtx.ready ? buildCtx : null}
              pageId="electrical-basics"
              sectionId="faqs-basics"
            />
            <SectionFeedback page="electrical-basics" sectionId="faqs-basics" sectionLabel="Beginner FAQs" theme="light" />
          </section>
        )}

        {/* What's Next */}
        <section className="py-10">
          <h2 className="text-xl font-black text-stone-800 mb-6">What&apos;s Next?</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {[
              { icon: "ri-microscope-line", color: "var(--color-learn)", title: "Electrical Deep Dive", desc: "Go deeper on wiring standards, BMS configuration, and advanced system design.", to: "/electrical-deep-dive", cta: "Read Deep Dive" },
              { icon: "ri-calculator-line", color: "var(--color-build)", title: "Cable & Fuse Checker", desc: "Get the correct cable size, fuse rating, and voltage drop for every circuit in your build.", to: "/cable-checker", cta: "Open Checker" },
              { icon: "ri-stack-line", color: "var(--color-connect)", title: "My Systems", desc: "Define your system, add location profiles, and get compatibility analysis.", to: "/my-systems", cta: "Open My Systems" },
            ].map((item) => (
              <div key={item.title} className="bg-white border border-stone-200 rounded-xl p-5 flex flex-col">
                <div className="w-10 h-10 flex items-center justify-center rounded-xl mb-4 flex-shrink-0" style={{ backgroundColor: `${item.color}15`, border: `1px solid ${item.color}30` }}>
                  <i className={`${item.icon} text-base`} style={{ color: item.color }} />
                </div>
                <h3 className="text-sm font-bold text-stone-800 mb-2">{item.title}</h3>
                <p className="text-xs text-stone-500 leading-relaxed flex-1 mb-4">{item.desc}</p>
                <Link to={item.to} className="flex items-center justify-between w-full px-4 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap" style={{ backgroundColor: `${item.color}12`, border: `1px solid ${item.color}30`, color: item.color }}>
                  {item.cta}
                  <i className="ri-arrow-right-line text-xs" />
                </Link>
              </div>
            ))}
          </div>
        </section>

        <div className="pt-4 pb-8 flex items-center justify-between border-t border-stone-200 mt-4">
          <p className="text-xs text-stone-400">Something missing from this module?</p>
          <SuggestContentButton page="electrical-basics" />
        </div>
        <div className="mb-4">
          <ContentFreshness lastUpdated="2025-12-10" reviewedBy="DIY Off-Grid Advisor team" label="Technical content last verified" />
        </div>
        <RelatedTroubleshooting tags={["Fundamentals", "Battery", "Solar Panels", "MPPT", "Cable Sizing"]} />
        <RelatedTopics currentPage="electrical-basics" />
      </div>
    </PageShell>
  );
}
