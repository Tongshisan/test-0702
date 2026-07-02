import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import PageShell from "@/components/feature/PageShell";
import { ContentHero } from "@/components/feature/HeroShell";
import PageSEO from "@/components/base/PageSEO";
import LearnSidebar, { type LearnSidebarSection } from "@/components/feature/LearnSidebar";
import LearnSmartSearch from "@/components/feature/LearnSmartSearch";
import RelatedTopics from "@/components/feature/RelatedTopics";
import SectionFeedback from "@/components/feature/SectionFeedback";
import TryInCalculator from "@/components/feature/TryInCalculator";
import RelatedTroubleshooting from "@/components/feature/RelatedTroubleshooting";
import { SuggestContentButton } from "@/components/feature/LearnRequestModal";
import type { PageHelpContent } from "@/components/feature/PageHelpDrawer";
import SectionNotes from "@/components/feature/SectionNotes";
import LearnNotesPanel from "@/components/feature/LearnNotesPanel";
import { usePageHelp } from "@/contexts/PageHelpContext";
import RegionAwareLearnBanner from "@/components/feature/RegionAwareLearnBanner";
import GlossaryTerm from "@/components/feature/GlossaryTerm";
import LearnPathStrip from "@/components/feature/LearnPathStrip";
import SectionAnchor from "@/components/feature/SectionAnchor";
import LearnContinueStrip, { saveLastSection } from "@/components/feature/LearnContinueStrip";
import SectionReadMark from "@/components/feature/SectionReadMark";
import { useLearnSectionProgress } from "@/hooks/useLearnSectionProgress";
import LearnAIPanel from "@/components/feature/LearnAIPanel";
import { useRigContext as useBuildContext } from "@/hooks/useRigContext";

import {
  ESSENTIAL_FORMULAS,
  WIRE_TYPES,
  TOOLS_LIST,
  VOLTAGE_TABLE,
  DATASHEET_FIELDS,
  BATTERY_COMPARE,
  MPPT_VS_PWM,
  SIZING_STEPS,
  FUSE_HIERARCHY,
  BUILDS,
  DEEP_DIVE_MISTAKES,
} from "@/pages/electrical-deep-dive/deepDiveData";

const ALL_SIDEBAR_SECTIONS: (LearnSidebarSection & { filter: string })[] = [
  { id: "fundamentals", label: "Electrical Units & Basics", icon: "ri-flashlight-line", filter: "fundamentals" },
  { id: "formulas", label: "Essential Formulas", icon: "ri-calculator-line", filter: "fundamentals" },
  { id: "equipment", label: "Equipment Overview", icon: "ri-tools-line", filter: "fundamentals" },
  { id: "cable-sizing", label: "Cable Sizing Reference", icon: "ri-git-branch-line", filter: "fundamentals" },
  { id: "tools", label: "Required Tools", icon: "ri-hammer-line", filter: "fundamentals" },
  { id: "system-voltage", label: "System Voltage", icon: "ri-battery-2-charge-line", filter: "components" },
  { id: "solar-panels", label: "Solar Panels", icon: "ri-sun-line", filter: "components" },
  { id: "batteries", label: "Batteries", icon: "ri-battery-2-line", filter: "components" },
  { id: "charge-controllers", label: "Charge Controllers", icon: "ri-cpu-line", filter: "components" },
  { id: "inverters", label: "Inverters & AC", icon: "ri-plug-2-line", filter: "components" },
  { id: "system-sizing", label: "Sizing Your System", icon: "ri-ruler-line", filter: "design" },
  { id: "fuse-types", label: "Fuse Types", icon: "ri-shield-line", filter: "design" },
  { id: "monitoring-safety", label: "Monitoring & Safety", icon: "ri-shield-check-line", filter: "design" },
  { id: "vehicle-integration", label: "Vehicle Integration", icon: "ri-car-line", filter: "design" },
  { id: "build-guide", label: "Step-by-Step Build Guide", icon: "ri-tools-line", filter: "design" },
  { id: "common-mistakes", label: "Common Mistakes", icon: "ri-error-warning-line", filter: "mistakes" },
];

const READING_TIME_MINS = 35;

const SECTION_FILTERS = [
  { id: "all", label: "All Topics", icon: "ri-list-check-2" },
  { id: "fundamentals", label: "Fundamentals", icon: "ri-flashlight-line" },
  { id: "components", label: "Components", icon: "ri-cpu-line" },
  { id: "design", label: "System Design", icon: "ri-node-tree" },
  { id: "mistakes", label: "Mistakes", icon: "ri-error-warning-line" },
];

const DEEP_DIVE_HELP: PageHelpContent = {
  title: "Electrical Deep Dive — How to Use This Page",
  subtitle: "The complete technical reference for off-grid system design",
  icon: "ri-microscope-line",
  color: "var(--color-learn)",
  overview: "This is the advanced technical companion to Electrical Basics. It covers formulas, cable sizing tables, battery chemistry comparisons, MPPT vs PWM analysis, three complete worked build examples, and 10 advanced common mistakes. Use the sidebar to jump to any section.",
  steps: [
    { num: "1", icon: "ri-list-check-2", title: "Navigate with the sidebar", desc: "The left sidebar lists all 18 sections. Click any item to jump to it. The active section highlights as you scroll." },
    { num: "2", icon: "ri-filter-line", title: "Filter by topic area", desc: "Use the filter tabs in the sidebar to focus on one area. The sidebar updates to show only matching sections." },
    { num: "3", icon: "ri-calculator-line", title: "Use the formula tables", desc: "The Essential Formulas section has all 7 key calculations with worked examples." },
    { num: "4", icon: "ri-git-branch-line", title: "Compare the worked builds", desc: "The Build Guide section has 3 complete worked examples — Weekend Camper, Full-Time Van, and Off-Grid Cabin." },
    { num: "5", icon: "ri-error-warning-line", title: "Read the advanced mistakes", desc: "The Common Mistakes section covers 10 technical pitfalls — several are fire hazards." },
  ],
  tips: [
    { icon: "ri-time-line", text: "This is a 35-minute read. Use the sidebar to jump to the sections most relevant to your current build stage.", type: "info" },
    { icon: "ri-seedling-line", text: "New to off-grid? Start with Electrical Basics first — this page assumes you already understand the fundamentals.", type: "warning" },
    { icon: "ri-fire-line", text: "The 'No Class T Fuse on LiFePO4' and 'Undersized Inverter Cable' mistakes are the leading causes of van electrical fires. Read them carefully.", type: "warning" },
  ],
  relatedLinks: [
    { label: "Electrical Basics", to: "/electrical-basics", icon: "ri-book-open-line" },
    { label: "Cable & Fuse Checker", to: "/cable-checker", icon: "ri-git-branch-line" },
    { label: "My Systems", to: "/rigs", icon: "ri-stack-line" },
  ],
};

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

export default function ElectricalDeepDivePage() {
  const [activeFilter, setActiveFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [activeBuild, setActiveBuild] = useState(0);
  const [readProgress, setReadProgress] = useState(0);
  const [expandedMistake, setExpandedMistake] = useState<number | null>(null);

  const { registerHelp, clearHelp } = usePageHelp();
  const buildCtx = useBuildContext();
  const { readSections } = useLearnSectionProgress({
    page: "/electrical-deep-dive",
    sectionIds: ["fundamentals", "formulas", "equipment", "cable-sizing", "tools", "system-voltage", "solar-panels", "batteries", "charge-controllers", "inverters", "system-sizing", "fuse-types", "monitoring-safety", "vehicle-integration", "build-guide", "common-mistakes"],
  });

  useEffect(() => {
    registerHelp(DEEP_DIVE_HELP, "var(--color-learn)");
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

  useEffect(() => {
    const SECTION_LABELS: Record<string, string> = {
      fundamentals: "Electrical Units & Basics",
      formulas: "Essential Formulas",
      equipment: "Equipment Overview",
      "cable-sizing": "Cable Sizing Reference",
      tools: "Required Tools",
      "system-voltage": "System Voltage",
      "solar-panels": "Solar Panels",
      batteries: "Batteries",
      "charge-controllers": "Charge Controllers",
      inverters: "Inverters & AC",
      "system-sizing": "Sizing Your System",
      "fuse-types": "Fuse Types & Hierarchy",
      "monitoring-safety": "Monitoring & Safety",
      "vehicle-integration": "Vehicle Integration",
      "build-guide": "Step-by-Step Build Guide",
      "common-mistakes": "Common Technical Mistakes",
    };
    const sectionIds = Object.keys(SECTION_LABELS);
    const handleScroll = () => {
      for (let i = sectionIds.length - 1; i >= 0; i--) {
        const el = document.getElementById(sectionIds[i]);
        if (el && el.getBoundingClientRect().top <= 200) {
          saveLastSection({
            page: "/electrical-deep-dive",
            pageLabel: "Electrical Deep Dive",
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

  const build = BUILDS[activeBuild];
  const totalDaily = build.loads.reduce((sum, l) => sum + l.daily, 0);

  const visibleSections = activeFilter === "all"
    ? ALL_SIDEBAR_SECTIONS
    : ALL_SIDEBAR_SECTIONS.filter((s) => s.filter === activeFilter);

  const searchLower = search.toLowerCase();
  const filteredSections = search
    ? ALL_SIDEBAR_SECTIONS.filter((s) => s.label.toLowerCase().includes(searchLower))
    : visibleSections;

  return (
    <PageShell
      seoTitle="Off-Grid Electrical Deep Dive — Complete Technical Reference | DIY Off-Grid Advisor"
      seoDescription="The complete technical reference for off-grid solar system design. Covers electrical formulas, cable sizing tables, battery chemistry, MPPT vs PWM, inverter sizing, fuse hierarchy, and 10 advanced common mistakes."
      seoKeywords="off-grid electrical reference, solar system design formulas, cable sizing table, LiFePO4 vs AGM, MPPT sizing, inverter wiring, off-grid system mistakes"
      canonical="/electrical-deep-dive"
      hero={
        <ContentHero
          breadcrumbs={[
            { label: "Learn Hub", to: "/learn-hub" },
            { label: "Electrical Deep Dive" },
          ]}
          title="Off-Grid Electrical Deep Dive"
          subtitle="The complete technical reference — from electrical fundamentals and equipment through to system sizing, installation, and real worked examples."
          badge={{ label: "Complete Technical Reference", icon: "ri-microscope-line", color: "var(--color-learn)" }}
        />
      }
      sidebar={
        <LearnSidebar
          sections={filteredSections}
          filters={SECTION_FILTERS}
          activeFilter={activeFilter}
          onFilterChange={setActiveFilter}
          pageTitle="Electrical Deep Dive"
          readProgress={readProgress}
        />
      }
      sidebarPosition="left"
      maxWidth="max-w-7xl"
    >
      <PageSEO
        title="Off-Grid Electrical Deep Dive — Complete Technical Reference | DIY Off-Grid Advisor"
        description="The complete technical reference for off-grid solar system design. Covers electrical formulas, cable sizing tables, battery chemistry, MPPT vs PWM, inverter sizing, fuse hierarchy, and 10 advanced common mistakes."
        keywords="off-grid electrical reference, solar system design formulas, cable sizing table, LiFePO4 vs AGM, MPPT sizing, inverter wiring, off-grid system mistakes"
        canonical="/electrical-deep-dive"
        ogType="article"
        structuredData={{
          "@context": "https://schema.org",
          "@type": "Article",
          "headline": "Off-Grid Electrical Deep Dive — Complete Technical Reference",
          "description": "The complete technical reference for off-grid solar system design covering formulas, cable sizing, batteries, MPPT, inverters, system sizing, and common mistakes.",
          "url": "https://www.diyoffgridadvisor.com/electrical-deep-dive",
          "publisher": { "@type": "Organization", "name": "DIY Off-Grid Advisor", "url": "https://www.diyoffgridadvisor.com" },
          "dateModified": new Date().toISOString().split("T")[0],
        }}
      />
      <LearnPathStrip currentStep={2} />
      <LearnContinueStrip currentPage="/electrical-deep-dive" />
          <LearnSmartSearch
            value={search}
            onChange={setSearch}
            placeholder="Search topics — e.g. MPPT, cable sizing, BMS..."
            resultCount={search ? filteredSections.length : undefined}
            resultLabel="section"
            pageContext="Electrical Deep Dive technical reference covering formulas, cable sizing, batteries, MPPT, inverters, system sizing, and common mistakes"
          />

          <RegionAwareLearnBanner contentType="measurements" />

          <div className="py-4 border-b border-stone-200 mb-2">
            <div className="flex flex-wrap gap-2 items-center">
              {SECTION_FILTERS.map((f) => (
                <button
                  key={f.id}
                  onClick={() => setActiveFilter(f.id)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer whitespace-nowrap"
                  style={activeFilter === f.id
                    ? { background: "var(--color-learn-10)", borderColor: "var(--color-learn-20)", color: "var(--color-learn)" }
                    : { color: "#6b7280", borderColor: "#e5e7eb", background: "#fff" }
                  }
                >
                  <i className={`${f.icon} text-[10px]`} />
                  {f.label}
                </button>
              ))}
              <button
                onClick={() => window.print()}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer whitespace-nowrap ml-auto text-stone-500 border-stone-200 bg-white"
              >
                <i className="ri-printer-line text-[10px]" />
                Save as PDF
              </button>
            </div>
          </div>

          {/* ── FUNDAMENTALS ── */}
          {(activeFilter === "all" || activeFilter === "fundamentals") && (
            <>
              <section id="fundamentals" className="py-10 border-b border-stone-200">
                <SectionAnchor id="fundamentals" className="text-2xl font-black text-stone-800 mb-4"><SectionReadMark isRead={readSections.has("fundamentals")}>Electrical Units &amp; Basics</SectionReadMark></SectionAnchor>
                <p className="text-stone-500 text-sm leading-relaxed mb-8">You don&apos;t need an electrical engineering degree to design a safe off-grid system — but you do need to be comfortable with a handful of core concepts.</p>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-10">
                  {[
                    { unit: "Volt (V)", symbol: "V", style: { background: "color-mix(in srgb, var(--color-warning) 6%, transparent)", borderColor: "color-mix(in srgb, var(--color-warning) 20%, transparent)", color: "var(--color-warning)" }, desc: "Electrical pressure — the force that pushes current through a circuit. Higher voltage = same power at lower current." },
                    { unit: "Ampere (A)", symbol: "A", style: { background: "color-mix(in srgb, var(--color-build) 6%, transparent)", borderColor: "color-mix(in srgb, var(--color-build) 20%, transparent)", color: "var(--color-build)" }, desc: "Current — the rate of electron flow. High current = thick cables, big fuses, and heat if undersized." },
                    { unit: "Watt (W)", symbol: "W", style: { background: "color-mix(in srgb, var(--color-ink) 4%, transparent)", borderColor: "color-mix(in srgb, var(--color-ink) 12%, transparent)", color: "var(--color-ink-muted)" }, desc: "Power — the rate of energy use or production. W = V × A. Every device has a wattage rating." },
                    { unit: "Watt-hour (Wh)", symbol: "Wh", desc: "Energy — power over time. A 100W device running for 10 hours uses 1000Wh (1kWh). Batteries are sized in Wh or Ah.",
                      style: { background: "color-mix(in srgb, var(--color-success) 6%, transparent)", borderColor: "color-mix(in srgb, var(--color-success) 15%, transparent)", color: "var(--color-success)" } },
                  ].map((u) => (
                    <div key={u.unit} className="rounded-xl p-4" style={u.style}>
                      <div className="text-3xl font-black mb-2" style={{ color: u.style.color }}>{u.symbol}</div>
                      <p className="text-xs font-bold mb-1" style={{ color: u.style.color }}>{u.unit}</p>
                      <p className="text-xs text-stone-600 leading-relaxed">{u.desc}</p>
                    </div>
                  ))}
                </div>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
                  <div className="bg-white border border-stone-200 rounded-xl p-6">
                    <h3 className="text-base font-bold mb-3 text-stone-800">Understanding <GlossaryTerm term="Ah">Amp-hours (Ah)</GlossaryTerm></h3>
                    <p className="text-sm text-stone-500 leading-relaxed mb-4"><GlossaryTerm term="Ah">Amp-hours</GlossaryTerm> measure how much charge a battery can store — but the number only makes sense when paired with voltage. A 100<GlossaryTerm term="Ah">Ah</GlossaryTerm> battery at 12V stores 1200<GlossaryTerm term="Wh">Wh</GlossaryTerm>. The same 100Ah at 24V stores 2400Wh — twice the energy, same Ah rating.</p>
                    <div className="bg-stone-50 border border-stone-200 rounded-lg p-4 font-mono text-xs space-y-2">
                      <p className="text-stone-400">// Always convert to Wh when comparing batteries at different voltages</p>
                      <p><span className="text-[var(--color-build)]">100Ah @ 12V:</span> <span className="text-stone-800">= 1,200 Wh = 1.2 kWh</span></p>
                      <p><span className="text-[var(--color-build)]">100Ah @ 24V:</span> <span className="text-stone-800">= 2,400 Wh = 2.4 kWh</span></p>
                    </div>
                  </div>
                  <div className="bg-white border border-stone-200 rounded-xl p-6">
                    <h3 className="text-base font-bold mb-3 text-stone-800">Resistance &amp; <GlossaryTerm term="Voltage Drop">Voltage Drop</GlossaryTerm></h3>
                    <p className="text-sm text-stone-500 leading-relaxed mb-4">Every cable has resistance. Resistance causes <GlossaryTerm term="Voltage Drop">voltage drop</GlossaryTerm> and heat. The longer and thinner the cable, the higher the resistance.</p>
                    <div className="bg-stone-50 border border-stone-200 rounded-lg p-4 font-mono text-xs space-y-2">
                      <p className="text-stone-400">// Resistance of copper cable (approximate)</p>
                      <p><span className="text-[var(--color-info)]">4mm² × 10m run:</span> <span className="text-stone-800">R ≈ 0.044Ω (both ways)</span></p>
                      <p><span className="text-[var(--color-info)]">At 50A:</span> <span className="text-stone-800">Vdrop = 50 × 0.044 = <strong>2.2V</strong></span></p>
                      <p><span className="text-[var(--color-info)]">Power lost:</span> <span className="text-stone-800">50² × 0.044 = <strong>110W as heat</strong></span></p>
                    </div>
                  </div>
                </div>
                <AskCommunityShortcut sectionLabel="Electrical Units" tag="Fundamentals" />
                <LearnAIPanel
                  sectionTitle="Electrical Units & Basics"
                  sectionContent="Volt (V): electrical pressure — higher voltage = same power at lower current. Ampere (A): rate of electron flow — high current requires thick cables. Watt (W): power = V × A. Watt-hour (Wh): energy = power over time. Amp-hours (Ah): battery capacity — 100Ah at 24V = 2,400Wh. Resistance causes voltage drop and heat — the longer and thinner the cable, the higher the resistance."
                  buildContext={buildCtx.ready ? buildCtx : null}
                  pageId="electrical-deep-dive"
                  sectionId="fundamentals"
                />
              </section>

              <section id="formulas" className="py-10 border-b border-stone-200">
                <SectionAnchor id="formulas" className="text-2xl font-black text-stone-800 mb-4"><SectionReadMark isRead={readSections.has("formulas")}>Essential Formulas</SectionReadMark></SectionAnchor>
                <p className="text-stone-500 text-sm leading-relaxed mb-6">These seven formulas are the ones that come up on every single build. Master these and you can size any component in your system.</p>
                <div className="bg-white border border-stone-200 rounded-xl overflow-hidden mb-8">
                  <div className="px-5 py-4 border-b border-stone-200 bg-stone-50">
                    <h3 className="text-sm font-semibold text-stone-800">The Seven Essential Calculations</h3>
                  </div>
                  <div className="divide-y divide-stone-100">
                    {ESSENTIAL_FORMULAS.map((f) => (
                      <div key={f.name} className="px-5 py-4 grid grid-cols-1 md:grid-cols-3 gap-3 items-start">
                        <div>
                          <p className="text-xs font-semibold text-stone-800">{f.name}</p>
                          <p className="text-lg font-black font-mono mt-1" style={{ color: "var(--color-learn)" }}>{f.formula}</p>
                        </div>
                        <p className="text-xs text-stone-500 leading-relaxed">{f.desc}</p>
                        <div className="bg-stone-50 border border-stone-200 rounded-lg px-3 py-2">
                          <p className="text-[10px] uppercase tracking-wider text-stone-400 mb-1">Example</p>
                          <p className="text-xs text-stone-500 leading-relaxed">{f.example}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="rounded-xl p-5 flex flex-col md:flex-row items-start md:items-center gap-5 border" style={{ background: "var(--color-learn-10)", borderColor: "var(--color-learn-20)" }}>
                  <div className="w-12 h-12 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "var(--color-learn-20)" }}>
                    <i className="ri-calculator-line text-xl" style={{ color: "var(--color-learn)" }} />
                  </div>
                  <div className="flex-1">
                    <p className="text-base font-bold mb-1 text-stone-800">Skip the manual maths</p>
                    <p className="text-sm text-stone-500 leading-relaxed">Our DC Wire Calculator applies all of these formulas automatically — enter your load, cable length, and installation method and it returns the correct gauge, <GlossaryTerm term="Voltage Drop">voltage drop</GlossaryTerm>, and fuse size.</p>
                  </div>
                  <Link to="/cable-checker" className="flex items-center gap-2 text-white text-sm font-semibold px-5 py-2.5 rounded-full transition-opacity hover:opacity-80 cursor-pointer whitespace-nowrap flex-shrink-0" style={{ background: "var(--color-learn)" }}>
                    Open Cable Checker <i className="ri-arrow-right-line" />
                  </Link>
                </div>
                <TryInCalculator tool="cable-checker" label="Apply these formulas to your circuits" description="Enter your load, cable length, and system voltage — the Wire Calculator does all the maths." />
                <AskCommunityShortcut sectionLabel="Essential Formulas" tag="Sizing" />
                <LearnAIPanel
                  sectionTitle="Essential Formulas"
                  sectionContent="Seven essential calculations: Ohm's Law (V=IR), Power (W=VA), Daily energy budget (sum all loads × hours), Solar sizing (Daily Wh ÷ PSH × 1.25), Battery sizing (Daily Wh × days ÷ DoD), Cable sizing (Amps × resistance × length = voltage drop), MPPT sizing (Panel Watts ÷ Battery V × 1.25)."
                  buildContext={buildCtx.ready ? buildCtx : null}
                  pageId="electrical-deep-dive"
                  sectionId="formulas"
                />
              </section>

              <section id="equipment" className="py-10 border-b border-stone-200">
                <h2 className="text-2xl font-black text-stone-800 mb-4">Equipment Overview</h2>
                <p className="text-stone-500 text-sm leading-relaxed mb-8">The physical hardware that connects your system — wire types, termination hardware, and distribution components.</p>
                <h3 className="text-base font-bold mb-4 text-stone-800">Wire &amp; Cable Types</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
                  {WIRE_TYPES.map((w) => (
                    <div key={w.type} className="bg-white border border-stone-200 rounded-xl p-4">
                      <p className={`text-sm font-bold ${w.color} mb-1`}>{w.type}</p>
                      <p className="text-[10px] uppercase tracking-wider text-stone-400 mb-2">{w.use}</p>
                      <p className="text-xs text-stone-500 leading-relaxed">{w.note}</p>
                    </div>
                  ))}
                </div>
                <div className="bg-[color-mix(in_srgb,var(--color-danger)_5%,transparent)] border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] rounded-xl p-5">
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-danger) 12%, transparent)" }}>
                      <i className="ri-error-warning-line" style={{ color: "var(--color-danger)" }} />
                    </div>
                    <div>
                      <p className="text-sm font-semibold mb-2" style={{ color: "var(--color-danger)" }}>Crimp, don&apos;t solder high-current lugs</p>
                      <p className="text-xs text-stone-500 leading-relaxed">Solder wicks into the strands of flexible cable, making them rigid. Under vibration, the cable flexes at the solder boundary and breaks — often inside the insulation where you can&apos;t see it.</p>
                    </div>
                  </div>
                </div>
                <AskCommunityShortcut sectionLabel="Equipment Overview" tag="Fundamentals" />
              </section>

              <section id="cable-sizing" className="py-10 border-b border-stone-200">
                <SectionAnchor id="cable-sizing" className="text-2xl font-black text-stone-800 mb-4"><SectionReadMark isRead={readSections.has("cable-sizing")}>Cable Sizing Reference</SectionReadMark></SectionAnchor>
                <p className="text-stone-500 text-sm leading-relaxed mb-8 max-w-2xl">Cable sizing is a two-variable problem: current (Amps) and run length (metres). Get either wrong and you get resistive heating, voltage drop, or fire.</p>
                <div className="bg-white border border-stone-200 rounded-xl overflow-hidden mb-8">
                  <div className="px-5 py-4 border-b border-stone-200 bg-stone-50">
                    <h3 className="text-base font-bold text-stone-800">Ampacity Table — Flexible DC Cable</h3>
                    <p className="text-xs text-stone-400 mt-1">75°C rated conductor · single cable · free air · 30°C base · AU/EU: mm² · USA/CA: AWG</p>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-stone-200 bg-stone-50">
                          <th className="text-left py-2 px-2 font-medium text-stone-400">mm² (AU/EU/UK)</th>
                          <th className="text-left py-2 px-2 font-medium text-stone-400">AWG (USA/CA)</th>
                          <th className="text-left py-2 px-2 font-medium text-stone-400">Max Amps</th>
                          <th className="text-left py-2 px-2 font-medium text-stone-400">Resistance (mΩ/m)</th>
                          <th className="text-left py-2 px-2 font-medium text-stone-400">Typical application</th>
                        </tr>
                      </thead>
                      <tbody>
                        {[
                          { mm: "2.5mm²", awg: "AWG 14", amps: "25A",  res: "7.41",  use: "Branch circuits, lighting, USB hubs" },
                          { mm: "4mm²",   awg: "AWG 12", amps: "32A",  res: "4.61",  use: "MPPT battery cable (small), fridge" },
                          { mm: "6mm²",   awg: "AWG 10", amps: "40A",  res: "3.08",  use: "MPPT battery cable (mid), DC-DC charger" },
                          { mm: "10mm²",  awg: "AWG 8",  amps: "57A",  res: "1.83",  use: "MPPT battery cable (large), 600W inverter" },
                          { mm: "16mm²",  awg: "AWG 6",  amps: "76A",  res: "1.15",  use: "1000W inverter @ 24V, large battery interconnects" },
                          { mm: "25mm²",  awg: "AWG 4",  amps: "101A", res: "0.727", use: "1500W inverter @ 12V, battery to busbar" },
                          { mm: "35mm²",  awg: "AWG 2",  amps: "125A", res: "0.524", use: "2000W inverter @ 12V, large battery banks" },
                          { mm: "50mm²",  awg: "AWG 1/0",amps: "151A", res: "0.387", use: "2000W+ inverter @ 12V, commercial/high-current runs" },
                        ].map((row, i) => (
                          <tr key={row.mm} className={`border-b border-stone-100 ${i % 2 === 0 ? "" : "bg-stone-50/50"}`}>
                            <td className="py-2 px-2 font-bold" style={{ color: "var(--color-learn)" }}>{row.mm}</td>
                            <td className="py-2 px-2 font-semibold text-stone-500">{row.awg}</td>
                            <td className="py-2 px-2 font-semibold text-stone-800">{row.amps}</td>
                            <td className="py-2 px-2 text-[var(--color-info)] font-mono">{row.res}</td>
                            <td className="py-2 px-2 text-stone-500">{row.use}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
                <div className="rounded-xl p-5 flex flex-col md:flex-row items-start md:items-center gap-4 border" style={{ background: "var(--color-learn-10)", borderColor: "var(--color-learn-20)" }}>
                  <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "var(--color-learn-20)" }}>
                    <i className="ri-calculator-line text-lg" style={{ color: "var(--color-learn)" }} />
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-bold text-stone-800 mb-0.5">Wire Size Calculator</p>
                    <p className="text-xs text-stone-500 leading-relaxed">Enter current, run length, and system voltage — get the correct cable size, voltage drop percentage, and fuse rating instantly.</p>
                  </div>
                  <Link to="/cable-checker" className="flex items-center gap-2 text-white text-sm font-semibold px-5 py-2.5 rounded-full transition-opacity hover:opacity-80 cursor-pointer whitespace-nowrap flex-shrink-0" style={{ background: "var(--color-learn)" }}>
                    Open Cable Checker <i className="ri-arrow-right-line" />
                  </Link>
                </div>
                <AskCommunityShortcut sectionLabel="Cable Sizing" tag="Cable Sizing" />
                <LearnAIPanel
                  sectionTitle="Cable Sizing Reference"
                  sectionContent="Ampacity table for flexible DC cable: 2.5mm² (AWG14) = 25A, 4mm² (AWG12) = 32A, 6mm² (AWG10) = 40A, 10mm² (AWG8) = 57A, 16mm² (AWG6) = 76A, 25mm² (AWG4) = 101A, 35mm² (AWG2) = 125A, 50mm² (AWG1/0) = 151A. These are free-air ratings — derate for bundled, conduit, or engine bay installation."
                  buildContext={buildCtx.ready ? buildCtx : null}
                  pageId="electrical-deep-dive"
                  sectionId="cable-sizing"
                />
                {/* Fundamentals chapter feedback */}
                <SectionFeedback page="electrical-deep-dive" sectionId="ch-fundamentals" sectionLabel="Fundamentals & Equipment" theme="light" />
                <SectionNotes page="electrical-deep-dive" pageLabel="Electrical Deep Dive" sectionId="ch-fundamentals" sectionLabel="Fundamentals & Equipment" theme="light" />
              </section>

              <section id="tools" className="py-10 border-b border-stone-200">
                <h2 className="text-2xl font-black text-stone-800 mb-4">Required Tools</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {TOOLS_LIST.map((cat) => (
                    <div key={cat.cat} className="bg-white border border-stone-200 rounded-xl p-4">
                      <div className="flex items-center gap-2 mb-3">
                        <div className="w-7 h-7 flex items-center justify-center rounded-lg bg-stone-100">
                          <i className={`${cat.icon} ${cat.color} text-sm`} />
                        </div>
                        <p className={`text-sm font-bold ${cat.color}`}>{cat.cat}</p>
                      </div>
                      <ul className="space-y-1.5">
                        {cat.tools.map((t) => (
                          <li key={t} className="flex items-start gap-2">
                            <i className="ri-arrow-right-line text-[10px] text-stone-300 mt-1 flex-shrink-0" />
                            <p className="text-xs text-stone-500 leading-relaxed">{t}</p>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </section>
            </>
          )}

          {/* ── COMPONENTS ── */}
          {(activeFilter === "all" || activeFilter === "components") && (
            <>
              <section id="system-voltage" className="py-10 border-b border-stone-200">
                <h2 className="text-2xl font-black text-stone-800 mb-4">System Voltage</h2>
                <p className="text-stone-500 text-sm leading-relaxed mb-6">System voltage is the first decision — and one of the hardest to change later. The core principle: <strong className="text-stone-700">higher voltage = lower current for the same power</strong>, which means smaller, cheaper cable throughout the system.</p>
                <div className="flex flex-col gap-3 mb-8">
                  {[
                    { volt: "12V", color: "var(--color-build)", who: "Vehicles with existing 12V DC loads, simple weekend setups, small campers under 400Ah" },
                    { volt: "24V", color: "var(--color-warning)", who: "Most van builds, camper trailers, small cabins — the most balanced option for solar systems above 600W" },
                  ].map((r) => (
                    <div key={r.volt} className="flex gap-3 items-start rounded-lg p-3 bg-white border border-stone-200">
                      <span className={`text-xl font-black opacity-60`} style={{ color: r.color }}>{r.volt}</span>
                      <p className="text-sm text-stone-500 leading-relaxed">{r.who}</p>
                    </div>
                  ))}
                </div>
                <div className="overflow-x-auto mb-8">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-stone-200">
                        <th className="text-left py-2 px-3 font-medium text-stone-400">Factor</th>
                        <th className="text-center py-2 px-3 font-semibold text-[var(--color-build)]">12V</th>
                        <th className="text-center py-2 px-3 font-semibold text-stone-500">24V</th>
                      </tr>
                    </thead>
                    <tbody>
                      {VOLTAGE_TABLE.map((row, i) => (
                        <tr key={row.label} className={`border-b border-stone-100 ${i % 2 === 0 ? "bg-stone-50/50" : ""}`}>
                          <td className="py-2.5 px-3 font-medium text-sm text-stone-500">{row.label}</td>
                          <td className="py-2.5 px-3 text-center text-xs text-stone-500">{row.v12}</td>
                          <td className="py-2.5 px-3 text-center text-xs text-stone-500">{row.v24}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <AskCommunityShortcut sectionLabel="System Voltage" tag="Sizing" />
                <LearnAIPanel
                  sectionTitle="System Voltage"
                  sectionContent="Higher voltage = lower current for same power = smaller cheaper cable throughout the system. 12V: for vehicles with existing 12V DC loads, simple weekend setups, small campers. 24V: most van builds, camper trailers, small cabins — best for solar above 600W."
                  buildContext={buildCtx.ready ? buildCtx : null}
                  pageId="electrical-deep-dive"
                  sectionId="system-voltage"
                />
              </section>

              <section id="solar-panels" className="py-10 border-b border-stone-200">
                <h2 className="text-2xl font-black text-stone-800 mb-4">Solar Panels</h2>
                <p className="text-stone-500 text-sm leading-relaxed mb-6">Nearly all modern off-grid panels use monocrystalline silicon. The panel label (Pmax) is measured under Standard Test Conditions (<GlossaryTerm term="STC">STC</GlossaryTerm>): 1000W/m² irradiance at exactly 25°C. Real-world output is typically 75–85% of <GlossaryTerm term="STC">STC</GlossaryTerm>.</p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
                  <div className="rounded-xl p-4" style={{ background: "color-mix(in srgb, var(--color-warning) 8%, transparent)", border: "1px solid color-mix(in srgb, var(--color-warning) 20%, transparent)" }}>
                    <div className="flex items-start gap-2">
                      <div className="w-5 h-5 flex items-center justify-center flex-shrink-0 mt-0.5">
                        <i className="ri-alert-line text-[var(--color-warning)] text-sm" />
                      </div>
                      <div>
                        <p className="text-xs font-semibold mb-1 text-stone-800">The cold <GlossaryTerm term="Voc">Voc</GlossaryTerm> problem</p>
                        <p className="text-xs text-stone-500 leading-relaxed">Solar cell voltage <em>increases</em> as temperature drops — typically by 0.3–0.4% per °C below 25°C per IEC 62548 and NEC 690.47. Always apply the cold-temperature correction using the panel&apos;s <GlossaryTerm term="Voc">Voc</GlossaryTerm> temperature coefficient before selecting a controller.</p>
                      </div>
                    </div>
                  </div>
                  <div className="bg-white border border-stone-200 rounded-xl overflow-hidden">
                    <div className="p-4 border-b border-stone-200 bg-stone-50">
                      <h3 className="text-sm font-semibold text-stone-800">Reading the Datasheet</h3>
                    </div>
                    <div className="divide-y divide-stone-100">
                      {DATASHEET_FIELDS.map((f) => (
                        <div key={f.label} className="flex items-center px-4 py-2.5 gap-3">
                          <span className="text-xs font-mono font-semibold w-28 flex-shrink-0" style={{ color: "var(--color-learn)" }}>{f.label}</span>
                          <span className="text-xs w-20 flex-shrink-0 font-mono text-stone-400">{f.example}</span>
                          <span className="text-xs text-stone-500 leading-tight">{f.why}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
                <AskCommunityShortcut sectionLabel="Solar Panels" tag="Solar Panels" />
              </section>

              <section id="batteries" className="py-10 border-b border-stone-200">
                <SectionAnchor id="batteries" className="text-2xl font-black text-stone-800 mb-6"><SectionReadMark isRead={readSections.has("batteries")}>Batteries</SectionReadMark></SectionAnchor>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mb-8">
                  {BATTERY_COMPARE.map((b) => (
                    <div key={b.type} className={`border ${b.border} ${b.bg} rounded-xl p-5 flex flex-col`}>
                      <div className="flex items-center gap-3 mb-4">
                        <div className={`w-10 h-10 flex items-center justify-center ${b.bg} rounded-xl border ${b.border}`}>
                          <i className={`${b.icon} ${b.color} text-lg`} />
                        </div>
                        <h3 className={`text-base font-bold ${b.color}`}><GlossaryTerm term={b.type === "LiFePO4" ? "LiFePO4" : b.type === "AGM" ? "AGM" : b.type}>{b.type}</GlossaryTerm></h3>
                      </div>
                      <div className="grid grid-cols-2 gap-3 mb-4">
                        {[
                          { l: "Usable DoD", v: b.dod },
                          { l: "Cycle life", v: b.cycles },
                          { l: "Weight", v: b.weight },
                          { l: "Self-discharge", v: b.selfDischarge },
                        ].map((s) => (
                          <div key={s.l}>
                            <p className="text-[10px] uppercase tracking-wider text-stone-400">{s.l}</p>
                            <p className="text-xs font-semibold mt-0.5 text-stone-800">{s.v}</p>
                          </div>
                        ))}
                      </div>
                      <p className="text-xs text-stone-500 leading-relaxed flex-1">{b.notes}</p>
                      <div className={`mt-3 pt-3 border-t ${b.border}`}>
                        <p className="text-[10px] text-stone-400">Cost</p>
                        <p className="text-xs font-semibold text-stone-800">{b.cost}</p>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="bg-white border border-stone-200 rounded-xl p-5">
                  <h3 className="text-sm font-bold text-stone-800 mb-3">Key Battery Concepts</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    {[
                      { term: "DoD" as const, label: "Depth of Discharge", desc: "How much of the battery's capacity you can safely use. LiFePO4: 80–95%. AGM: 50%. Exceeding DoD shortens battery life." },
                      { term: "SoC" as const, label: "State of Charge", desc: "How full the battery is, expressed as a percentage. A shunt-based monitor is the only accurate way to track SoC on LiFePO4." },
                      { term: "C-rate" as const, label: "C-Rate", desc: "The rate of charge or discharge relative to capacity. 1C = full charge in 1 hour. Exceeding the C-rate reduces capacity and damages cells." },
                    ].map((item) => (
                      <div key={item.term} className="bg-stone-50 border border-stone-200 rounded-xl p-4">
                        <p className="text-xs font-bold text-stone-800 mb-1"><GlossaryTerm term={item.term}>{item.label}</GlossaryTerm></p>
                        <p className="text-xs text-stone-500 leading-relaxed">{item.desc}</p>
                      </div>
                    ))}
                  </div>
                </div>
                <AskCommunityShortcut sectionLabel="Batteries" tag="Battery" />
                <LearnAIPanel
                  sectionTitle="Battery Chemistry Deep Dive"
                  sectionContent="LiFePO4: 80-95% usable DoD, 2000-5000+ cycles, lightweight. AGM: 50% DoD, 300-500 cycles, heavy. Key concepts: DoD = how much you can safely use. SoC = state of charge — LiFePO4 needs a shunt monitor, voltage is useless. C-rate = charge/discharge rate relative to capacity — exceeding it damages cells."
                  buildContext={buildCtx.ready ? buildCtx : null}
                  pageId="electrical-deep-dive"
                  sectionId="batteries"
                />
              </section>

              <section id="charge-controllers" className="py-10 border-b border-stone-200">
                <SectionAnchor id="charge-controllers" className="text-2xl font-black text-stone-800 mb-4"><SectionReadMark isRead={readSections.has("charge-controllers")}>Charge Controllers</SectionReadMark></SectionAnchor>
                <p className="text-stone-500 text-sm leading-relaxed mb-6">A charge controller sits between your solar array and battery bank, preventing overcharging and managing charge stages.</p>
                <div className="overflow-x-auto mb-6">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-stone-200">
                        <th className="text-left py-2 px-3 font-medium text-stone-400">Aspect</th>
                        <th className="text-center py-2 px-3 font-semibold text-[var(--color-warning)]"><GlossaryTerm term="MPPT">MPPT</GlossaryTerm></th>
                        <th className="text-center py-2 px-3 font-semibold text-stone-500"><GlossaryTerm term="PWM">PWM</GlossaryTerm></th>
                      </tr>
                    </thead>
                    <tbody>
                      {MPPT_VS_PWM.map((row) => (
                        <tr key={row.aspect} className="border-b border-stone-100">
                          <td className="py-2.5 px-3 text-stone-500">{row.aspect}</td>
                          <td className={`py-2.5 px-3 text-center ${row.winner === "mppt" ? "text-[var(--color-warning)] font-semibold" : "text-stone-400"}`}>{row.mppt}</td>
                          <td className={`py-2.5 px-3 text-center ${row.winner === "pwm" ? "text-stone-800 font-semibold" : "text-stone-400"}`}>{row.pwm}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <AskCommunityShortcut sectionLabel="Charge Controllers" tag="MPPT" />
                <LearnAIPanel
                  sectionTitle="Charge Controllers — MPPT vs PWM"
                  sectionContent="MPPT: maximum power point tracking, 93-97% efficient, handles high panel voltage. PWM: 70-80% efficient, panel must match battery voltage, only for tiny systems. MPPT sizing: (Panel Watts ÷ Battery Voltage) × 1.25. Cold Voc warning: panel voltage rises in cold weather — check the controller's max input voltage. Use IEC 62548 or NEC 690.47 to calculate cold-corrected Voc from the panel's temperature coefficient."
                  buildContext={buildCtx.ready ? buildCtx : null}
                  pageId="electrical-deep-dive"
                  sectionId="charge-controllers"
                />
              </section>

              <section id="inverters" className="py-10 border-b border-stone-200">
                <h2 className="text-2xl font-black text-stone-800 mb-4">Inverters &amp; AC Systems</h2>
                <p className="text-stone-500 text-sm leading-relaxed mb-6">An inverter converts your DC battery bank into AC mains power.</p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-8">
                  {[
                    { type: "Standalone Inverter", color: "text-[var(--color-info)]", border: "border-[var(--color-info)]/20", bg: "bg-[var(--color-info)]/8", badge: "Simple builds", badgeBg: "bg-[var(--color-info)]/8 text-[var(--color-info)] border-[var(--color-info)]/20", desc: "Converts DC to AC only. No built-in charger. Best for systems where you only need AC occasionally.", when: "Use when: you have a dedicated solar charger and only need AC for occasional loads like a coffee machine or power tool." },
                    { type: "Inverter-Charger (Combi)", color: "text-[var(--color-warning)]", border: "border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]", bg: "bg-[color-mix(in_srgb,var(--color-warning)_5%,transparent)]", badge: "Full-time builds", badgeBg: "bg-[color-mix(in_srgb,var(--color-warning)_5%,transparent)] text-[var(--color-warning)] border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]", desc: "Combines a pure sine wave inverter with a multi-stage battery charger and shore power passthrough.", when: "Use when: you stay at campsites with shore power, or need a single unit to handle both inverting and charging." },
                    { type: "Pure Sine Wave", color: "var(--color-success)", border: "color-mix(in srgb, var(--color-success) 15%, transparent)", bg: "color-mix(in srgb, var(--color-success) 6%, transparent)", badge: "Always choose this", badgeBg: "color-mix(in srgb, var(--color-success) 8%, transparent)", desc: "Produces clean AC power identical to the grid. Required for sensitive electronics, motors, and all modern appliances.", when: "Required for: laptops, TVs, induction cooktops, power tools, CPAP machines." },
                    { type: "Modified Sine Wave", color: "var(--color-danger)", border: "color-mix(in srgb, var(--color-danger) 15%, transparent)", bg: "color-mix(in srgb, var(--color-danger) 6%, transparent)", badge: "Avoid", badgeBg: "color-mix(in srgb, var(--color-danger) 8%, transparent)", desc: "Produces a stepped waveform that approximates AC. Can damage sensitive electronics.", when: "Only acceptable for: simple resistive loads like incandescent lights. Avoid for anything with a motor or electronics." },
                  ].map((inv) => (
                    <div key={inv.type} className="rounded-xl p-5" style={{ background: inv.bg, border: `1px solid ${inv.border}` }}>
                      <div className="flex items-center justify-between mb-3">
                        <h3 className="text-sm font-bold" style={{ color: inv.color }}>{inv.type}</h3>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full border" style={{ background: inv.badgeBg, borderColor: inv.border, color: inv.color }}>{inv.badge}</span>
                      </div>
                      <p className="text-xs text-stone-500 leading-relaxed mb-3">{inv.desc}</p>
                      <div className="bg-white border border-stone-200 rounded-lg p-3 text-xs text-stone-400 leading-relaxed italic">{inv.when}</div>
                    </div>
                  ))}
                </div>
                <AskCommunityShortcut sectionLabel="Inverters" tag="Inverter" />
                {/* Components chapter feedback */}
                <SectionFeedback page="electrical-deep-dive" sectionId="ch-components" sectionLabel="Core Components" theme="light" />
                <SectionNotes page="electrical-deep-dive" pageLabel="Electrical Deep Dive" sectionId="ch-components" sectionLabel="Core Components" theme="light" />
              </section>
            </>
          )}

          {/* ── DESIGN ── */}
          {(activeFilter === "all" || activeFilter === "design") && (
            <>
              <section id="system-sizing" className="py-10 border-b border-stone-200">
                <SectionAnchor id="system-sizing" className="text-2xl font-black text-stone-800 mb-4"><SectionReadMark isRead={readSections.has("system-sizing")}>Sizing Your System</SectionReadMark></SectionAnchor>
                <p className="text-stone-500 text-sm leading-relaxed mb-6">The most common and costly mistakes in off-grid builds come from skipping the sizing process — buying components first and calculating later.</p>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 mb-10">
                  {SIZING_STEPS.map((s) => (
                    <div key={s.step} className={`border ${s.border} rounded-xl p-5 bg-white`}>
                      <div className="flex items-center gap-3 mb-3">
                        <span className={`text-3xl font-black ${s.color} opacity-40`}>{s.step}</span>
                        <h4 className={`text-sm font-bold ${s.color}`}>{s.title}</h4>
                      </div>
                      <p className="text-xs text-stone-500 leading-relaxed mb-3">{s.desc}</p>
                      <div className={`${s.bg} border ${s.border} rounded-lg p-3`}>
                        <p className="text-[10px] uppercase tracking-wider text-stone-400 mb-1">Pro tip</p>
                        <p className="text-xs text-stone-500 leading-relaxed">{s.tip}</p>
                      </div>
                    </div>
                  ))}
                </div>
                <AskCommunityShortcut sectionLabel="System Sizing" tag="Sizing" />
                <LearnAIPanel
                  sectionTitle="System Sizing"
                  sectionContent="Don't buy before calculating. Six steps: 1) Daily energy load (Watts × hours per device). 2) Location peak sun hours. 3) Solar = (Daily Wh ÷ PSH) × 1.25. 4) Battery = (Daily Wh × autonomy days) ÷ DoD. 5) MPPT = (Panel Watts ÷ Battery V) × 1.25. 6) Cable sizing for each circuit."
                  buildContext={buildCtx.ready ? buildCtx : null}
                  pageId="electrical-deep-dive"
                  sectionId="system-sizing"
                />
              </section>

              <section id="fuse-types" className="py-10 border-b border-stone-200">
                <SectionAnchor id="fuse-types" className="text-2xl font-black text-stone-800 mb-4"><SectionReadMark isRead={readSections.has("fuse-types")}>Fuse Types &amp; Hierarchy</SectionReadMark></SectionAnchor>
                <p className="text-stone-500 text-sm leading-relaxed mb-6">The most common cause of DC electrical fires is inadequate fusing. Use a <GlossaryTerm term="Class T">Class T fuse</GlossaryTerm> for the main battery cable on <GlossaryTerm term="LiFePO4">LiFePO4</GlossaryTerm> systems and an <GlossaryTerm term="ANL">ANL fuse</GlossaryTerm> for the main battery cable on <GlossaryTerm term="AGM">AGM</GlossaryTerm>. Size every fuse to the cable&apos;s <GlossaryTerm term="Ampacity">ampacity</GlossaryTerm>.</p>
                <h3 className="text-base font-bold mb-4 text-stone-800">The Fuse Hierarchy</h3>
                <div className="flex flex-col gap-3 mb-8">
                  {FUSE_HIERARCHY.map((f) => (
                    <div key={f.pos} className={`flex gap-4 items-start p-4 rounded-xl border ${f.bg} ${f.border}`}>
                      <div className={`w-8 h-8 flex items-center justify-center rounded-full ${f.bg} border ${f.border} flex-shrink-0`}>
                        <span className={`text-sm font-black ${f.color}`}>{f.pos}</span>
                      </div>
                      <div>
                        <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                          <p className="text-sm font-semibold text-stone-800">{f.location}</p>
                          <span className={`text-xs font-mono ${f.color} px-2 py-0.5 rounded-md border ${f.border} bg-white`}>{f.type}</span>
                        </div>
                        <p className="text-xs text-stone-500 leading-relaxed">{f.purpose}</p>
                      </div>
                    </div>
                  ))}
                </div>
                <AskCommunityShortcut sectionLabel="Fuse Types" tag="Fuses" />
                <LearnAIPanel
                  sectionTitle="Fuse Types & Hierarchy"
                  sectionContent="Fuse hierarchy: 1) Main battery fuse (Class T for LiFePO4 main battery cable, ANL for AGM) within 150-300mm of positive terminal. 2) Sub-panel feed fuse. 3) Individual circuit fuses (blade, MIDI). Class T: fast-blow, clears 20,000A+ in microseconds — MANDATORY for LiFePO4 main battery cables. Branch circuits do not require Class T. Always size fuse to cable ampacity, not device draw."
                  buildContext={buildCtx.ready ? buildCtx : null}
                  pageId="electrical-deep-dive"
                  sectionId="fuse-types"
                />
              </section>

              <section id="monitoring-safety" className="py-10 border-b border-stone-200">
                <h2 className="text-2xl font-black text-stone-800 mb-4">Monitoring &amp; Safety</h2>
                <p className="text-stone-500 text-sm leading-relaxed mb-6">A well-monitored system is a safe system.</p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <h3 className="text-base font-bold mb-4 text-stone-800"><GlossaryTerm term="BMS">BMS</GlossaryTerm> Protection Functions</h3>
                    <div className="space-y-2">
                      {[
                        { func: "Over-voltage protection (HVC)", desc: "Disconnects charging when any cell exceeds the maximum voltage (typically 3.65V for LiFePO4). Prevents overcharging and thermal runaway." },
                        { func: "Under-voltage protection (LVC)", desc: "Disconnects load when any cell drops below minimum voltage (typically 2.5V). Prevents deep discharge damage." },
                        { func: "Over-current protection", desc: "Disconnects if current exceeds the BMS rating. Protects cells from excessive discharge rates." },
                        { func: "Short circuit protection", desc: "Disconnects within microseconds of a short circuit. Essential for LiFePO4 which can deliver enormous fault currents." },
                        { func: "Temperature protection", desc: "Blocks charging below 0°C (prevents lithium plating) and above 60°C." },
                        { func: "Cell balancing", desc: "Equalises cell voltages to maximise usable capacity and extend pack life." },
                      ].map((p) => (
                        <div key={p.func} className="bg-white border border-stone-200 rounded-xl p-3">
                          <p className="text-xs font-semibold text-[var(--color-accent)] mb-1">{p.func}</p>
                          <p className="text-xs text-stone-500 leading-relaxed">{p.desc}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div>
                    <h3 className="text-base font-bold mb-4 text-stone-800">System Monitoring Options</h3>
                    <div className="space-y-3">
                      {[
                        { name: "Victron BMV-712", type: "Shunt-based monitor", color: "text-[var(--color-warning)]", desc: "The gold standard for off-grid monitoring. Tracks SoC, voltage, current, power, and time-to-go. Bluetooth app." },
                        { name: "Victron Cerbo GX", type: "System hub + monitor", color: "text-[var(--color-info)]", desc: "Connects all Victron components into one system. Touchscreen display, VRM cloud portal, remote monitoring." },
                        { name: "Victron SmartShunt", type: "Shunt-only (no display)", color: "text-[var(--color-success)]", desc: "Same accuracy as BMV-712 but without the physical display. Pairs with the Victron Connect app." },
                      ].map((m) => (
                        <div key={m.name} className="bg-white border border-stone-200 rounded-xl p-4">
                          <div className="flex items-center justify-between mb-1">
                            <h4 className={`text-sm font-semibold ${m.color}`}>{m.name}</h4>
                            <span className="text-xs text-stone-400">{m.type}</span>
                          </div>
                          <p className="text-xs text-stone-500 leading-relaxed">{m.desc}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
                <AskCommunityShortcut sectionLabel="Monitoring & Safety" tag="Troubleshooting" />
              </section>

              <section id="vehicle-integration" className="py-10 border-b border-stone-200">
                <h2 className="text-2xl font-black text-stone-800 mb-4">Vehicle Integration</h2>
                <p className="text-stone-500 text-sm leading-relaxed mb-6">Charging from a vehicle alternator is one of the most misunderstood topics in van and RV builds. A DC-DC charger (B2B) is the correct solution.</p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-6">
                  <div className="rounded-xl p-5" style={{ background: "color-mix(in srgb, var(--color-danger) 6%, transparent)", border: "1px solid color-mix(in srgb, var(--color-danger) 20%, transparent)" }}>
                    <h3 className="text-base font-bold mb-3" style={{ color: "var(--color-danger)" }}>Why VSRs Fail with Smart Alternators</h3>
                    <p className="text-xs text-stone-500 leading-relaxed mb-3">Modern vehicles use smart alternators that vary output voltage (11.5–15V) to improve fuel economy. A VSR triggers at a fixed voltage — but a smart alternator may never reach this threshold.</p>
                    <div className="space-y-2 text-xs text-stone-500">
                      {["Unreliable triggering with variable alternator voltage", "No charge profile — dumps raw alternator voltage into battery", "Can overload the alternator by drawing too much current"].map((t) => (
                        <div key={t} className="flex items-start gap-2"><i className="ri-close-line flex-shrink-0 mt-0.5" style={{ color: "var(--color-danger)" }} /><p>{t}</p></div>
                      ))}
                    </div>
                  </div>
                  <div className="bg-white border border-stone-200 rounded-xl p-5">
                    <h3 className="text-base font-bold text-stone-800 mb-3">DC-DC Charger Advantages</h3>
                    <p className="text-xs text-stone-500 leading-relaxed mb-3">A DC-DC charger uses a proper multi-stage charge profile, works with any alternator voltage, and limits current draw to protect the alternator.</p>
                    <div className="space-y-2 text-xs text-stone-500">
                      {["Works with smart alternators — triggers on D+ signal or voltage threshold", "Proper multi-stage charge profile for LiFePO4 or AGM", "Galvanic isolation — protects both batteries from each other", "Fixed output current — won't overload the alternator"].map((t) => (
                        <div key={t} className="flex items-start gap-2"><i className="ri-check-line flex-shrink-0 mt-0.5" style={{ color: "var(--color-success)" }} /><p>{t}</p></div>
                      ))}
                    </div>
                  </div>
                </div>
                <AskCommunityShortcut sectionLabel="Vehicle Integration" tag="DC-DC" />
                <LearnAIPanel
                  sectionTitle="Vehicle Integration"
                  sectionContent="DC-DC charger (recommended): proper multi-stage charge profile, works with smart alternators, galvanic isolation, fixed current won't overload alternator. VSR/split charge relay: avoid with LiFePO4 or smart alternators — simple on/off relay, unreliable with variable voltage. Modern vehicles (Euro 5/6) use smart alternators — VSR simply doesn't work."
                  buildContext={buildCtx.ready ? buildCtx : null}
                  pageId="electrical-deep-dive"
                  sectionId="vehicle-integration"
                />
              </section>

              <section id="build-guide" className="py-10 border-b border-stone-200">
                <h2 className="text-2xl font-black text-stone-800 mb-6">Step-by-Step Build Guide</h2>
                <p className="text-stone-500 text-sm leading-relaxed mb-6">Three complete worked examples — from a simple weekend camper through to a full off-grid cabin.</p>
                <div className="flex gap-2 mb-8 flex-wrap">
                  {BUILDS.map((b, i) => (
                    <button
                      key={b.id}
                      onClick={() => setActiveBuild(i)}
                      className="flex items-center gap-2 px-4 py-2.5 rounded-xl border text-sm font-semibold transition-all cursor-pointer whitespace-nowrap"
                      style={activeBuild === i
                        ? { background: "var(--color-learn-10)", borderColor: "var(--color-learn-20)", color: "var(--color-learn)" }
                        : { background: "#fff", borderColor: "#e5e7eb", color: "#6b7280" }
                      }
                    >
                      <span className={`text-xs px-2 py-0.5 rounded-full border ${b.tagBg} ${b.tagBorder} ${b.tagColor}`}>{b.tag}</span>
                      {b.title}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                  <div className="bg-white border border-stone-200 rounded-xl p-5">
                    <h4 className="text-sm font-bold text-stone-800 mb-2">{build.title}</h4>
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs">
                        <thead>
                          <tr className="border-b border-stone-200">
                            <th className="text-left py-2 px-2 font-medium text-stone-400">Device</th>
                            <th className="text-center py-2 px-2 font-medium text-stone-400">Watts</th>
                            <th className="text-center py-2 px-2 font-medium text-stone-400">Hrs/day</th>
                            <th className="text-right py-2 px-2 font-medium text-stone-400">Wh/day</th>
                          </tr>
                        </thead>
                        <tbody>
                          {build.loads.map((l, i) => (
                            <tr key={i} className="border-b border-stone-100">
                              <td className="py-2 px-2 text-stone-500">{l.device}</td>
                              <td className="py-2 px-2 text-center text-stone-400">{l.watts}W</td>
                              <td className="py-2 px-2 text-center text-stone-400">{l.hours}h</td>
                              <td className="py-2 px-2 text-right font-semibold text-stone-800">{l.daily.toLocaleString()}</td>
                            </tr>
                          ))}
                          <tr style={{ background: "var(--color-learn-10)" }}>
                            <td colSpan={3} className="py-2.5 px-2 text-xs font-bold" style={{ color: "var(--color-learn)" }}>Total daily load</td>
                            <td className="py-2.5 px-2 text-right text-sm font-black" style={{ color: "var(--color-learn)" }}>{totalDaily.toLocaleString()} Wh</td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>
                  <div>
                    <div className="bg-white border border-stone-200 rounded-xl overflow-hidden mb-4">
                      <div className="px-5 py-3 border-b border-stone-200 bg-stone-50">
                        <h4 className="text-sm font-bold text-stone-800">Component Selection</h4>
                        <p className="text-xs text-stone-400 mt-0.5">{build.subtitle}</p>
                      </div>
                      <div className="divide-y divide-stone-100">
                        {build.components.map((c, i) => (
                          <div key={i} className="px-5 py-3">
                            <div className="flex items-start gap-3">
                              <span className="text-[10px] font-semibold rounded px-1.5 py-0.5 whitespace-nowrap flex-shrink-0 mt-0.5" style={{ background: "var(--color-learn-10)", color: "var(--color-learn)", border: "1px solid var(--color-learn-20)" }}>{c.cat}</span>
                              <div>
                                <p className="text-xs font-semibold text-stone-800">{c.item}</p>
                                <p className="text-[10px] mt-0.5 text-stone-400">{c.detail}</p>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div className="bg-white border border-stone-200 rounded-xl p-4">
                      <h4 className="text-sm font-bold text-stone-800 mb-3">Key Design Decisions</h4>
                      <div className="space-y-2">
                        {build.notes.map((note, i) => (
                          <div key={i} className="flex items-start gap-2">
                            <div className="w-4 h-4 flex items-center justify-center flex-shrink-0 mt-0.5">
                              <i className="ri-arrow-right-line text-xs" style={{ color: "var(--color-learn)" }} />
                            </div>
                            <p className="text-xs text-stone-500 leading-relaxed">{note}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
                <AskCommunityShortcut sectionLabel="Build Guide" tag="Van" />
                {/* Design chapter feedback */}
                <SectionFeedback page="electrical-deep-dive" sectionId="ch-design" sectionLabel="System Design & Build Guide" theme="light" />
                <SectionNotes page="electrical-deep-dive" pageLabel="Electrical Deep Dive" sectionId="ch-design" sectionLabel="System Design & Build Guide" theme="light" />
              </section>
            </>
          )}

          {/* ── COMMON MISTAKES ── */}
          {(activeFilter === "all" || activeFilter === "mistakes") && (
            <section id="common-mistakes" className="py-10 border-b border-stone-200">
              <div className="flex items-center gap-4 mb-3">
                <div className="w-12 h-12 flex items-center justify-center rounded-2xl flex-shrink-0 bg-[color-mix(in_srgb,var(--color-danger)_5%,transparent)] border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]">
                  <i className="ri-error-warning-line text-[var(--color-danger)] text-xl" />
                </div>
                <div>
                  <span className="text-[var(--color-danger)] text-xs font-bold uppercase tracking-widest">Advanced Pitfalls</span>
                  <h2 className="text-2xl font-black text-stone-800 mt-1">Common Technical Mistakes</h2>
                </div>
              </div>
              <p className="text-stone-500 text-sm leading-relaxed mb-8 max-w-2xl">These are the mistakes that experienced members still make — and that beginners make constantly. Several of them are fire hazards. Read every one.</p>
              <div className="space-y-3">
                {DEEP_DIVE_MISTAKES.map((m) => {
                  const isOpen = expandedMistake === m.id;
                  const cfg = m.severity === "danger"
                    ? { bg: "color-mix(in srgb, var(--color-danger) 6%, transparent)", border: "color-mix(in srgb, var(--color-danger) 20%, transparent)", badge: "color-mix(in srgb, var(--color-danger) 8%, transparent)", badgeText: "var(--color-danger)", label: "Fire / Safety Hazard" }
                    : m.severity === "warning"
                    ? { bg: "color-mix(in srgb, var(--color-warning) 6%, transparent)", border: "color-mix(in srgb, var(--color-warning) 20%, transparent)", badge: "color-mix(in srgb, var(--color-warning) 8%, transparent)", badgeText: "var(--color-warning)", label: "System Damage" }
                    : { bg: "color-mix(in srgb, var(--color-ink) 4%, transparent)", border: "color-mix(in srgb, var(--color-ink) 12%, transparent)", badge: "color-mix(in srgb, var(--color-ink) 6%, transparent)", badgeText: "var(--color-ink-muted)", label: "Performance / Accuracy" };
                  return (
                    <div key={m.id} className="rounded-xl overflow-hidden" style={{ background: cfg.bg, border: `1px solid ${cfg.border}` }}>
                      <button onClick={() => setExpandedMistake(isOpen ? null : m.id)} className="w-full flex items-start gap-4 px-5 py-4 text-left cursor-pointer transition-colors">
                        <div className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0 mt-0.5" style={{ background: cfg.bg, border: `1px solid ${cfg.border}` }}>
                          <i className={`${m.icon} text-sm`} style={{ color: cfg.badgeText }} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border inline-block mb-1" style={{ background: cfg.badge, borderColor: cfg.border, color: cfg.badgeText }}>{cfg.label}</span>
                          <p className="text-sm font-bold text-stone-800">{m.title}</p>
                          <p className="text-xs mt-0.5 text-stone-500 leading-relaxed">{m.short}</p>
                        </div>
                        <div className="w-5 h-5 flex items-center justify-center flex-shrink-0 mt-1">
                          <i className={`text-sm text-stone-400 ${isOpen ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"}`} />
                        </div>
                      </button>
                      {isOpen && (
                        <div className="px-5 pb-5 border-t border-stone-200">
                          <p className="text-sm text-stone-500 leading-relaxed pt-4 mb-4">{m.detail}</p>
                          <div className="flex items-start gap-3 rounded-xl p-4" style={{ background: "color-mix(in srgb, var(--color-success) 6%, transparent)", border: "1px solid color-mix(in srgb, var(--color-success) 20%, transparent)" }}>
                            <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-success) 12%, transparent)" }}>
                              <i className="ri-check-line text-xs" style={{ color: "var(--color-success)" }} />
                            </div>
                            <div>
                              <p className="text-xs font-semibold mb-1" style={{ color: "var(--color-success)" }}>The Fix</p>
                              <p className="text-xs leading-relaxed" style={{ color: "var(--color-success))" }}>{m.fix}</p>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
              <AskCommunityShortcut sectionLabel="Common Mistakes" tag="Troubleshooting" />
              <SectionFeedback page="electrical-deep-dive" sectionId="common-mistakes" sectionLabel="Common Technical Mistakes" theme="light" />
              <SectionNotes page="electrical-deep-dive" pageLabel="Electrical Deep Dive" sectionId="common-mistakes" sectionLabel="Common Technical Mistakes" theme="light" />
            </section>
          )}

          {/* Bottom CTA */}
          <div className="mt-10 rounded-xl p-6 flex flex-col md:flex-row items-start md:items-center gap-5 border" style={{ background: "var(--color-learn-10)", borderColor: "var(--color-learn-20)" }}>
            <div className="w-12 h-12 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "var(--color-learn-20)" }}>
              <i className="ri-seedling-line text-xl" style={{ color: "var(--color-learn)" }} />
            </div>
            <div className="flex-1">
              <p className="text-base font-bold mb-1 text-stone-800">Ready to design your system?</p>
              <p className="text-sm text-stone-500 leading-relaxed">Use our guided Setup Wizard to size your complete system — panels, battery, controller, and cables.</p>
            </div>
            <Link to="/rigs" className="flex items-center gap-2 text-white text-sm font-semibold px-5 py-2.5 rounded-full transition-opacity hover:opacity-80 cursor-pointer whitespace-nowrap flex-shrink-0" style={{ background: "var(--color-learn)" }}>
              Open Setup Guide <i className="ri-arrow-right-line" />
            </Link>
          </div>

          <div className="pt-4 pb-8 flex items-center justify-between border-t border-stone-200 mt-4">
            <p className="text-xs text-stone-400">Something missing from this module?</p>
            <SuggestContentButton page="electrical-deep-dive" />
          </div>

          <RelatedTroubleshooting tags={["Battery", "MPPT", "Solar Panels", "Inverter", "Cable Sizing", "DC-DC"]} />
          <RelatedTopics currentPage="electrical-deep-dive" />

          <LearnNotesPanel currentPage="electrical-deep-dive" />
    </PageShell>
  );
}