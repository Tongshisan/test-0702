import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import PageShell from "@/components/feature/PageShell";
import { ContentHero } from "@/components/feature/HeroShell";
import PageSEO from "@/components/base/PageSEO";
import type { PageHelpContent } from "@/components/feature/PageHelpDrawer";
import { usePageHelp } from "@/contexts/PageHelpContext";
import LearnSidebar, { type LearnSidebarSection } from "@/components/feature/LearnSidebar";
import LearnSmartSearch from "@/components/feature/LearnSmartSearch";
import GlossaryTerm from "@/components/feature/GlossaryTerm";
import RelatedTopics from "@/components/feature/RelatedTopics";
import { SuggestContentButton } from "@/components/feature/LearnRequestModal";
import SectionFeedback from "@/components/feature/SectionFeedback";
import RegionAwareLearnBanner from "@/components/feature/RegionAwareLearnBanner";
import LearnContinueStrip, { saveLastSection } from "@/components/feature/LearnContinueStrip";
import SectionAnchor from "@/components/feature/SectionAnchor";
import SectionReadMark from "@/components/feature/SectionReadMark";
import { useLearnSectionProgress } from "@/hooks/useLearnSectionProgress";

const REGS_HELP: PageHelpContent = {
  title: "Regulations & Compliance",
  subtitle: "What the rules actually require — region by region",
  icon: "ri-shield-check-line",
  color: "#f59e0b",
  overview: "Plain-language summaries of the electrical standards that apply to off-grid solar builds — AU/NZ, Europe, USA, Canada, India and Marine covered.",
  steps: [
    { num: "01", icon: "ri-earth-line", title: "Find your region", desc: "Use the sidebar to jump to AU/NZ, Europe, USA, or Marine sections." },
    { num: "02", icon: "ri-table-line", title: "Check the requirements table", desc: "Each region has a table of mandatory requirements with status indicators." },
    { num: "03", icon: "ri-checkbox-multiple-line", title: "Use the compliance checklist", desc: "Each region ends with a practical checklist you can use to verify your own installation." },
    { num: "04", icon: "ri-search-line", title: "Search by keyword", desc: "Use the search bar to find specific standards like 'RCD', 'Class T fuse', or 'AS/NZS 5033'." },
  ],
  tips: [
    { icon: "ri-information-line", type: "warning", text: "This is an educational summary only — always verify with a licensed electrician for your specific installation." },
    { icon: "ri-ship-2-line", type: "info", text: "Marine has the most stringent requirements — tinned copper cable and two-wire systems are mandatory." },
    { icon: "ri-shield-check-line", type: "info", text: "Insurance compliance often requires more than the minimum legal standard." },
  ],
  relatedLinks: [
    { label: "Electrical 101", to: "/electrical-basics", icon: "ri-flashlight-line" },
    { label: "Glossary", to: "/glossary", icon: "ri-book-open-line" },
    { label: "Cable & Fuse Checker", to: "/cable-checker", icon: "ri-git-branch-line" },
  ],
};

const SECTION_IDS = ["intro", "aunz", "europe", "usa", "canada", "india", "marine", "insurance", "disclaimer"];

const SIDEBAR_SECTIONS: LearnSidebarSection[] = [
  { id: "intro",      label: "Overview",                icon: "ri-map-2-line" },
  { id: "aunz",       label: "Australia & New Zealand", icon: "ri-earth-line" },
  { id: "europe",     label: "Europe (EU/UK)",          icon: "ri-government-line" },
  { id: "usa",        label: "United States",           icon: "ri-flag-2-line" },
  { id: "canada",     label: "Canada",                  icon: "ri-map-pin-2-line" },
  { id: "india",      label: "India",                   icon: "ri-sun-line" },
  { id: "marine",     label: "Marine / Boating",        icon: "ri-ship-2-line" },
  { id: "insurance",  label: "Insurance & Safety",      icon: "ri-shield-check-line" },
  { id: "disclaimer", label: "Disclaimer",              icon: "ri-information-line" },
];

const READING_TIME = 26;

function Callout({ icon, color, bg, border, title, children }: {
  icon: string; color: string; bg: string; border: string; title: string; children: React.ReactNode;
}) {
  return (
    <div className={`${bg} border ${border} rounded-xl p-5 my-5`}>
      <div className="flex items-start gap-3">
        <div className="w-6 h-6 flex items-center justify-center flex-shrink-0 mt-0.5">
          <i className={`${icon} ${color} text-sm`} />
        </div>
        <div>
          <p className={`text-sm font-bold ${color} mb-1`}>{title}</p>
          <div className="text-sm text-[var(--color-ink-muted)] leading-relaxed">{children}</div>
        </div>
      </div>
    </div>
  );
}

function StandardBadge({ code, status }: { code: string; status: "mandatory" | "recommended" | "informational" }) {
  const styles = { mandatory: "bg-[color-mix(in_srgb,var(--color-danger)_15%,transparent)] border-[color-mix(in_srgb,var(--color-danger)_30%,transparent)] text-[var(--color-danger)]", recommended: "bg-[color-mix(in_srgb,var(--color-warning)_15%,transparent)] border-[color-mix(in_srgb,var(--color-warning)_30%,transparent)] text-[var(--color-warning)]", informational: "bg-[var(--color-info)]/15 border-[var(--color-info)]/30 text-[var(--color-info)]" };
  const labels = { mandatory: "Mandatory", recommended: "Recommended", informational: "Informational" };
  return (
    <div className="inline-flex items-center gap-2 flex-wrap">
      <span className="font-mono text-sm font-bold text-[var(--color-ink)]">{code}</span>
      <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${styles[status]}`}>{labels[status]}</span>
    </div>
  );
}

function RequirementRow({ icon, label, detail, status }: { icon: string; label: string; detail: string; status: "required" | "conditional" | "note" }) {
  const colors = { required: { icon: "text-[var(--color-danger)]", dot: "bg-[var(--color-danger)]" }, conditional: { icon: "text-[var(--color-warning)]", dot: "bg-[var(--color-warning)]" }, note: { icon: "text-[var(--color-ink-faint)]", dot: "bg-[var(--color-ink-faint)]" } };
  const c = colors[status];
  return (
    <div className="flex items-start gap-3 py-3 border-b border-[var(--color-surface-border)] last:border-0">
      <div className="w-5 h-5 flex items-center justify-center flex-shrink-0 mt-0.5"><i className={`${icon} ${c.icon} text-xs`} /></div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-[var(--color-ink)]">{label}</p>
        <p className="text-xs text-[var(--color-ink-muted)] leading-relaxed mt-0.5">{detail}</p>
      </div>
      <div className={`w-2 h-2 rounded-full flex-shrink-0 mt-1.5 ${c.dot}`} />
    </div>
  );
}

export default function RegulationsPage() {
  const [readProgress, setReadProgress] = useState(0);
  const [search, setSearch] = useState("");
  const { registerHelp, clearHelp } = usePageHelp();

  const { readSections } = useLearnSectionProgress({
    page: "/regulations",
    sectionIds: SECTION_IDS,
  });

  useEffect(() => {
    registerHelp(REGS_HELP, "#f59e0b");
    return () => clearHelp();
  }, [registerHelp, clearHelp]);

  useEffect(() => {
    const handleScroll = () => {
      for (let i = SECTION_IDS.length - 1; i >= 0; i--) {
        const el = document.getElementById(SECTION_IDS[i]);
        if (el && el.getBoundingClientRect().top <= 200) {
          const sec = SIDEBAR_SECTIONS.find(s => s.id === SECTION_IDS[i]);
          if (sec) saveLastSection({ page: "/regulations", pageLabel: "Regulations", sectionId: sec.id, sectionLabel: sec.label });
          break;
        }
      }
      const scrollTop = window.scrollY;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      setReadProgress(docHeight > 0 ? Math.min(100, Math.round((scrollTop / docHeight) * 100)) : 0);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const handleSidebarNav = (id: string) => {
    const el = document.getElementById(id);
    if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 100, behavior: "smooth" });
  };

  const searchLower = search.toLowerCase();
  const visibleSections = search
    ? SIDEBAR_SECTIONS.filter(s => s.label.toLowerCase().includes(searchLower))
    : SIDEBAR_SECTIONS;

  return (
    <PageShell
        seoTitle="Off-Grid Solar Regulations & Compliance Guide | DIY Off-Grid Advisor"
        seoDescription="Plain-language summaries of off-grid solar electrical standards for Australia, New Zealand, Europe, USA, Canada, India and Marine. AS/NZS 5033, NEC 690, IEC 62548 and more."
        seoKeywords="off-grid solar regulations, AS/NZS 5033, NEC Article 690, solar compliance, electrical standards, marine solar wiring"
        canonical="/regulations"
        hero={
          <ContentHero
            breadcrumbs={[{ label: "Learn", to: "/electrical-basics" }, { label: "Regulations" }]}
            title="Regulations & Compliance"
            subtitle="What the rules actually require — region by region. AU/NZ, Europe, USA, Canada, India and Marine covered with plain-language summaries of the standards that apply to off-grid solar builds."
            badge={{ label: "Compliance Guide", icon: "ri-shield-check-line", color: "var(--color-learn)" }}
          />
        }
        sidebar={
          <LearnSidebar
            sections={visibleSections}
            pageTitle="Regulations"
            readProgress={readProgress}
            activeFilter="all"
            onFilterChange={handleSidebarNav}
            filters={[]}
          />
        }
        sidebarPosition="left"
        maxWidth="max-w-7xl"
      >
        <PageSEO
          title="Off-Grid Solar Regulations & Compliance Guide | DIY Off-Grid Advisor"
          description="Plain-language summaries of off-grid solar electrical standards for Australia, New Zealand, Europe, USA, Canada, India and Marine. AS/NZS 5033, NEC 690, IEC 62548 and more."
          keywords="off-grid solar regulations, AS/NZS 5033, NEC Article 690, solar compliance, electrical standards, marine solar wiring"
          canonical="/regulations"
          ogType="article"
        />
        <LearnContinueStrip currentPage="/regulations" />

        {/* Disclaimer bar */}
      <div className="bg-[color-mix(in_srgb,var(--color-warning)_6%,transparent)] border-b border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]">
        <div className="max-w-7xl mx-auto px-4 md:px-6 py-2.5 flex items-start gap-3">
          <div className="w-4 h-4 flex items-center justify-center flex-shrink-0 mt-0.5">
            <i className="ri-information-line text-[var(--color-warning)] text-sm" />
          </div>
          <p className="text-xs text-[var(--color-ink-muted)] leading-relaxed">
            <strong className="text-[var(--color-warning)]">Educational summary only.</strong> Always consult a licensed electrician and/or the relevant authority for your specific installation. Regulations change — verify with current standards before building.
          </p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 md:px-6 py-6 flex gap-6 items-start">
        {/* Main content */}
        <main className="flex-1 min-w-0 pb-20">
          <LearnSmartSearch
            value={search}
            onChange={setSearch}
            placeholder="Search regions — e.g. Australia, marine, NEC, RCD..."
            resultCount={search ? visibleSections.length : undefined}
            resultLabel="section"
            pageContext="Regulations and compliance guide for off-grid solar: AU/NZ, Europe, USA, Marine, and insurance requirements"
          />

          <RegionAwareLearnBanner contentType="standards" />

          {/* Print + progress */}
          <div className="py-3 border-b border-[var(--color-surface-border)] mb-2 flex items-center justify-between">
            <p className="text-xs text-[var(--color-ink-faint)]">Read progress: <span className="font-semibold text-[var(--color-warning)]">{readProgress}%</span></p>
            <button onClick={() => window.print()} className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border border-[var(--color-surface-border)] bg-[var(--color-surface)] text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] hover:border-[var(--color-ink-faint)] transition-all cursor-pointer whitespace-nowrap">
              <i className="ri-printer-line text-[10px]" />Save as PDF
            </button>
          </div>

          {/* ── OVERVIEW ── */}
          <section id="intro" className="py-10 border-b border-[var(--color-surface-border)]">
            <SectionAnchor id="intro" className="text-2xl font-black text-[var(--color-ink)] mb-4">
              <SectionReadMark isRead={readSections.has("intro")}>Understanding the Landscape</SectionReadMark>
            </SectionAnchor>
            <p className="text-[var(--color-ink-muted)] text-sm leading-relaxed mb-6">Off-grid solar systems sit across multiple regulatory jurisdictions: electrical safety standards, vehicle construction standards, insurance requirements, and marine regulations. The right standard depends on <em className="text-stone-700">where</em> your system is installed.</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
              {[
                { icon: "ri-car-line", title: "Vehicle / Van / RV", desc: "Governed by vehicle construction standards (EU), state road transport rules (AU/NZ), and general DC electrical standards. Most DIY builds fall outside mandatory inspection scope but must be compliant for insurance.", color: "text-[var(--color-success)]", bg: "bg-[var(--color-success)]/8" },
                { icon: "ri-home-3-line", title: "Off-Grid Cabin / Property", desc: "Subject to building regulations and wiring standards. AS/NZS 3000 in AU/NZ, IEC 60364 in EU, NEC in the USA. Solar PV is additionally governed by solar-specific standards in all regions.", color: "text-[var(--color-info)]", bg: "bg-[var(--color-info)]/8" },
                { icon: "ri-ship-2-line", title: "Marine / Boating", desc: "The most heavily regulated environment. ABYC E-11 (USA), AS/NZS 3004 (AU/NZ), ISO 10133 (EU) apply. Marine environments demand tinned copper cable, two-wire systems, and rigorous overcurrent protection.", color: "text-[var(--color-success)]", bg: "bg-[color-mix(in_srgb,var(--color-success)_6%,transparent)]" },
                { icon: "ri-bus-2-line", title: "Caravan / Motorhome", desc: "Regulated as road vehicles AND electrical installations. AU/NZ: AS/NZS 3001.2. EU: ECE R123 / Low Voltage Directive. USA: NFPA 1192 / ANSI A119.2. Certification requirements vary by state/country.", color: "text-[var(--color-warning)]", bg: "bg-[color-mix(in_srgb,var(--color-warning)_6%,transparent)]" },
              ].map((item) => (
                <div key={item.title} className="bg-[var(--color-surface)] border border-[var(--color-surface-border)] rounded-xl p-5">
                  <div className={`w-9 h-9 flex items-center justify-center ${item.bg} rounded-xl mb-3`}><i className={`${item.icon} ${item.color} text-base`} /></div>
                  <h3 className={`text-sm font-bold ${item.color} mb-2`}>{item.title}</h3>
                  <p className="text-xs text-[var(--color-ink-muted)] leading-relaxed">{item.desc}</p>
                </div>
              ))}
            </div>
            <div className="bg-[var(--color-surface)] border border-[var(--color-surface-border)] rounded-xl overflow-hidden">
              <div className="px-5 py-3 border-b border-[var(--color-surface-border)] bg-[var(--color-surface-muted)]">
                <p className="text-xs font-bold text-[var(--color-ink-muted)] uppercase tracking-wider">Quick Reference — Standards by Region</p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-[var(--color-surface-border)]">
                      <th className="text-left px-5 py-3 text-[var(--color-ink-faint)] font-semibold">Region</th>
                      <th className="text-left px-4 py-3 text-[var(--color-ink-faint)] font-semibold">Solar PV</th>
                      <th className="text-left px-4 py-3 text-[var(--color-ink-faint)] font-semibold">Wiring</th>
                      <th className="text-left px-4 py-3 text-[var(--color-ink-faint)] font-semibold">Caravans</th>
                      <th className="text-left px-4 py-3 text-[var(--color-ink-faint)] font-semibold">Marine</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {[
                      { region: "Australia / NZ", solar: "AS/NZS 5033", wiring: "AS/NZS 3000", caravan: "AS/NZS 3001.2", marine: "AS/NZS 3004.2" },
                      { region: "European Union", solar: "IEC 62548 / EN 50549", wiring: "IEC 60364", caravan: "ECE R123", marine: "ISO 10133" },
                      { region: "United Kingdom", solar: "BS 7671 App 15", wiring: "BS 7671 (18th Ed.)", caravan: "BS 7671 App 14", marine: "ISO 13297" },
                      { region: "United States", solar: "NEC Article 690", wiring: "NEC 310", caravan: "NFPA 1192", marine: "ABYC E-11" },
                      { region: "Canada", solar: "CEC Part 1 Sec 64", wiring: "CEC", caravan: "CSA Z240 RV", marine: "TP 1332" },
                      { region: "India", solar: "IS 16221 / MNRE", wiring: "CEA Regs 2010", caravan: "—", marine: "—" },
                    ].map((row) => (
                      <tr key={row.region} className="hover:bg-[var(--color-surface-muted)] transition-colors">
                        <td className="px-5 py-3 font-semibold text-stone-700">{row.region}</td>
                        <td className="px-4 py-3 font-mono text-[var(--color-success)]">{row.solar}</td>
                        <td className="px-4 py-3 font-mono text-[var(--color-ink-muted)]">{row.wiring}</td>
                        <td className="px-4 py-3 font-mono text-[var(--color-ink-muted)]">{row.caravan}</td>
                        <td className="px-4 py-3 font-mono text-[var(--color-success)]">{row.marine}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          {/* ── AU/NZ ── */}
          <section id="aunz" className="py-10 border-b border-[var(--color-surface-border)]">
            <SectionAnchor id="aunz" className="text-2xl font-black text-[var(--color-ink)] mb-4">
              <SectionReadMark isRead={readSections.has("aunz")}>Australia &amp; New Zealand</SectionReadMark>
            </SectionAnchor>
            <p className="text-[var(--color-ink-faint)] text-sm mb-6">The most active region for off-grid van builds — these standards apply to the majority of our users.</p>
            <div className="space-y-6">
              <div className="bg-[var(--color-surface)] border border-[var(--color-surface-border)] rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-[var(--color-surface-border)]">
                  <StandardBadge code="AS/NZS 5033:2021" status="mandatory" />
                  <p className="text-[var(--color-ink-faint)] text-xs mt-2">Installation of photovoltaic (PV) arrays</p>
                </div>
                <div className="px-5 py-4">
                  <RequirementRow icon="ri-plug-2-line" label="Double-pole DC isolation" detail="A DC isolator must disconnect both positive AND negative conductors from the array. Single-pole isolation is not compliant." status="required" />
                  <RequirementRow icon="ri-sun-line" label="PV1-F rated cable for string wiring" detail="All cable between panels and the DC isolator must be double-insulated, UV-rated PV1-F cable rated to 1000V DC minimum." status="required" />
                  <RequirementRow icon="ri-shield-flash-line" label="String fusing for parallel arrays" detail="When two or more strings are connected in parallel, each string positive conductor must be individually fused (MC4 inline) at 1.56× Isc." status="required" />
                  <RequirementRow icon="ri-fire-line" label="Overcurrent protection — battery" detail="Battery positive cable must be fused as close as practicable to the battery terminal. Maximum fuse rating must not exceed cable ampacity." status="required" />
                  <RequirementRow icon="ri-home-gear-line" label="State licensing requirements" detail="ACT, VIC, QLD require licensed electrician for all PV work. NSW, WA, SA, NT: DIY allowed for genuine off-grid under specified conditions." status="note" />
                </div>
              </div>
              <Callout icon="ri-check-double-line" color="text-[var(--color-success)]" bg="bg-[color-mix(in_srgb,var(--color-success)_6%,transparent)]" border="border-[color-mix(in_srgb,var(--color-success)_20%,transparent)]" title="Practical AU/NZ compliance checklist">
                <ul className="space-y-1.5 mt-2">
                  {["Solar string: PV1-F cable, double-pole DC isolator, string fusing if parallel", `Battery: Class T fuse (LiFePO4) or ANL fuse (AGM) within 300mm of terminal`, "All DC wiring: V90 or better insulation, sized for ampacity", "AC output: 30mA RCD protection on all inverter-fed circuits", "Earthing: all metal chassis components bonded", "240V AC work (inverter-charger wiring): must be done by licensed electrician"].map((item) => (
                    <li key={item} className="flex items-start gap-2 text-xs"><i className="ri-checkbox-circle-line text-[var(--color-success)] text-xs flex-shrink-0 mt-0.5" />{item}</li>
                  ))}
                </ul>
              </Callout>
            </div>
            <SectionFeedback page="regulations" sectionId="aunz" sectionLabel="Australia & New Zealand" theme="light" />
          </section>

          {/* ── EUROPE ── */}
          <section id="europe" className="py-10 border-b border-[var(--color-surface-border)]">
            <SectionAnchor id="europe" className="text-2xl font-black text-[var(--color-ink)] mb-4">
              <SectionReadMark isRead={readSections.has("europe")}>Europe — EU &amp; UK</SectionReadMark>
            </SectionAnchor>
            <p className="text-[var(--color-ink-faint)] text-sm mb-6">The EU operates with harmonised standards; the UK follows BS 7671 post-Brexit but standards are largely aligned.</p>
            <div className="bg-[var(--color-surface)] border border-[var(--color-surface-border)] rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-[var(--color-surface-border)]">
                <StandardBadge code="IEC 62548:2023" status="mandatory" />
                <p className="text-[var(--color-ink-faint)] text-xs mt-2">Photovoltaic arrays — Design requirements (EU/international)</p>
              </div>
              <div className="px-5 py-4">
                <RequirementRow icon="ri-plug-2-line" label="String fusing for parallel arrays" detail="When ≥2 strings in parallel, each string must be individually fused. Fuse rating: 1.56× Isc of one string." status="required" />
                <RequirementRow icon="ri-sun-line" label="PV cable rating" detail="All outdoor PV string cables must be rated minimum 1000V DC, UV-resistant double insulation (IEC 62930 compliant)." status="required" />
                <RequirementRow icon="ri-shield-flash-line" label="Overvoltage protection" detail="For arrays with strings over 600V, surge protection devices (SPDs) are recommended." status="conditional" />
              </div>
            </div>
            <Callout icon="ri-lightbulb-flash-line" color="text-[var(--color-info)]" bg="bg-[var(--color-info)]/8" border="border-[var(--color-info)]/20" title="EU/UK key practical takeaways">
              The technical requirements for the actual electrical installation are nearly identical across EU, UK, AU, and NZ. The main differences are in the <strong className="text-stone-700">administrative requirements</strong> — who needs to certify, inspect, or approve the work.
            </Callout>
          </section>

          {/* ── USA ── */}
          <section id="usa" className="py-10 border-b border-[var(--color-surface-border)]">
            <SectionAnchor id="usa" className="text-2xl font-black text-[var(--color-ink)] mb-4">
              <SectionReadMark isRead={readSections.has("usa")}>United States</SectionReadMark>
            </SectionAnchor>
            <p className="text-[var(--color-ink-faint)] text-sm mb-6">The NEC is adopted at state level — requirements vary significantly between states.</p>
            <div className="bg-[var(--color-surface)] border border-[var(--color-surface-border)] rounded-xl overflow-hidden mb-4">
              <div className="px-5 py-4 border-b border-[var(--color-surface-border)]">
                <StandardBadge code="NEC Article 690 (2023)" status="mandatory" />
                <p className="text-[var(--color-ink-faint)] text-xs mt-2">National Electrical Code — Solar Photovoltaic Systems</p>
              </div>
              <div className="px-5 py-4">
                <RequirementRow icon="ri-plug-2-line" label="DC circuit disconnects" detail="A manual disconnect must be accessible within sight of the PV system. Must disconnect all current-carrying conductors." status="required" />
                <RequirementRow icon="ri-shield-flash-line" label="String overcurrent protection" detail="When ≥2 strings in parallel: each string must be fused. Fuse rating = 1.56× panel Isc." status="required" />
                <RequirementRow icon="ri-fire-line" label="AFCI — Arc Fault Circuit Interrupter" detail="NEC 690.11: Required for PV output circuits operating at >80V DC." status="required" />
                <RequirementRow icon="ri-home-gear-line" label="Permit requirements" detail="Most US municipalities require a permit for PV system installation. Off-grid RV systems are often exempt from building permit requirements but not safety codes." status="conditional" />
              </div>
            </div>
            <Callout icon="ri-map-pin-2-line" color="text-[var(--color-danger)]" bg="bg-[color-mix(in_srgb,var(--color-danger)_6%,transparent)]" border="border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]" title="State-by-state variation is significant">
              California, New York, and Florida have additional solar requirements beyond NEC. Always check your local jurisdiction — NEC adoption year and local amendments vary substantially.
            </Callout>
          </section>

          {/* ── CANADA ── */}
          <section id="canada" className="py-10 border-b border-[var(--color-surface-border)]">
            <SectionAnchor id="canada" className="text-2xl font-black text-[var(--color-ink)] mb-4">
              <SectionReadMark isRead={readSections.has("canada")}>Canada</SectionReadMark>
            </SectionAnchor>
            <p className="text-[var(--color-ink-faint)] text-sm mb-6">Canada uses the Canadian Electrical Code (CEC) — closely aligned with the NEC but with important differences in adoption and local amendments.</p>
            <div className="bg-[var(--color-surface)] border border-[var(--color-surface-border)] rounded-xl overflow-hidden mb-4">
              <div className="px-5 py-4 border-b border-[var(--color-surface-border)]">
                <StandardBadge code="CEC Part 1 — Section 64" status="mandatory" />
                <p className="text-[var(--color-ink-faint)] text-xs mt-2">Canadian Electrical Code — Renewable Energy Systems</p>
              </div>
              <div className="px-5 py-4">
                <RequirementRow icon="ri-plug-2-line" label="DC disconnect required" detail="A manual disconnect must be accessible within sight of the PV array. Must disconnect all current-carrying conductors." status="required" />
                <RequirementRow icon="ri-shield-flash-line" label="String overcurrent protection" detail="When 2+ strings in parallel: each string must be individually fused. Fuse rating = 1.56× panel Isc." status="required" />
                <RequirementRow icon="ri-earth-line" label="Grounding and bonding" detail="All PV array frames, mounting hardware, and equipment must be bonded and grounded per CEC Section 10." status="required" />
                <RequirementRow icon="ri-home-gear-line" label="Provincial permit requirements" detail="Most provinces require an electrical permit for PV installations. Check with your provincial authority." status="conditional" />
              </div>
            </div>
            <Callout icon="ri-map-pin-2-line" color="text-[var(--color-warning)]" bg="bg-[color-mix(in_srgb,var(--color-warning)_6%,transparent)]" border="border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]" title="Provincial variation is significant">
              Like US states, Canadian provinces adopt the CEC at different times and with local amendments. British Columbia, Ontario, and Quebec have additional requirements. Always check with your provincial electrical authority before starting work.
            </Callout>
          </section>

          {/* ── INDIA ── */}
          <section id="india" className="py-10 border-b border-[var(--color-surface-border)]">
            <SectionAnchor id="india" className="text-2xl font-black text-[var(--color-ink)] mb-4">
              <SectionReadMark isRead={readSections.has("india")}>India</SectionReadMark>
            </SectionAnchor>
            <p className="text-[var(--color-ink-faint)] text-sm mb-6">India has a rapidly growing off-grid solar sector governed by MNRE guidelines and CEA regulations. AC voltage is 230V at 50Hz — same as AU/EU/UK.</p>
            <div className="bg-[var(--color-surface)] border border-[var(--color-surface-border)] rounded-xl overflow-hidden mb-4">
              <div className="px-5 py-4 border-b border-[var(--color-surface-border)]">
                <StandardBadge code="CEA Regulations 2010" status="mandatory" />
                <p className="text-[var(--color-ink-faint)] text-xs mt-2">Central Electricity Authority — Measures Relating to Safety and Electric Supply</p>
              </div>
              <div className="px-5 py-4">
                <RequirementRow icon="ri-earth-line" label="Earthing and bonding" detail="All metallic parts of the PV system must be earthed. Earthing must comply with IS 3043 (Code of Practice for Earthing)." status="required" />
                <RequirementRow icon="ri-shield-flash-line" label="Overcurrent protection" detail="All circuits must have overcurrent protection sized to the cable ampacity. Battery terminals must be fused as close as practicable to the battery." status="required" />
                <RequirementRow icon="ri-plug-2-line" label="Isolation" detail="A DC isolator must be provided between the solar array and charge controller. AC circuits from an inverter must have a main switch." status="required" />
                <RequirementRow icon="ri-home-gear-line" label="Licensed electrician" detail="Any work on AC circuits (230V) must be performed by a licensed electrical contractor. DC-only off-grid systems have more flexibility for DIY." status="conditional" />
              </div>
            </div>
            <Callout icon="ri-information-line" color="text-[var(--color-warning)]" bg="bg-[color-mix(in_srgb,var(--color-warning)_6%,transparent)]" border="border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]" title="AC voltage in India">
              India uses <strong className="text-stone-700">230V AC at 50Hz</strong> — the same as Australia, New Zealand, and most of Europe. Inverters and appliances rated for AU/EU/UK use will work in India without modification.
            </Callout>
          </section>

          {/* ── MARINE ── */}
          <section id="marine" className="py-10 border-b border-[var(--color-surface-border)]">
            <SectionAnchor id="marine" className="text-2xl font-black text-[var(--color-ink)] mb-4">
              <SectionReadMark isRead={readSections.has("marine")}>Marine / Boating</SectionReadMark>
            </SectionAnchor>
            <p className="text-[var(--color-ink-faint)] text-sm mb-6">The highest standards of any off-grid application — salt water, corrosion, and safety at sea demand it.</p>
            <Callout icon="ri-error-warning-line" color="text-[var(--color-warning)]" bg="bg-[color-mix(in_srgb,var(--color-warning)_6%,transparent)]" border="border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]" title="Marine electrical is different">
              Marine environments present unique hazards: galvanic corrosion, hydrogen gas accumulation, vibration, and the consequences of electrical fire at sea. Marine electrical standards are substantially more rigorous than land-based standards.
            </Callout>
            <div className="bg-[var(--color-surface)] border border-[var(--color-surface-border)] rounded-xl overflow-hidden mt-6 mb-4">
              <div className="px-5 py-4 border-b border-[var(--color-surface-border)]">
                <StandardBadge code="ABYC E-11:2020" status="mandatory" />
                <p className="text-[var(--color-ink-faint)] text-xs mt-2">AC and DC Electrical Systems on Boats (USA — widely adopted internationally)</p>
              </div>
              <div className="px-5 py-4">
                <RequirementRow icon="ri-git-branch-line" label="Tinned copper cable mandatory" detail="All DC wiring on boats must use tinned (tin-coated) copper conductors. Bare copper oxidises rapidly in marine air." status="required" />
                <RequirementRow icon="ri-road-map-line" label="Two-wire system — no chassis return" detail="Unlike vehicles, boats must not use the hull as a return conductor. Every circuit requires a positive AND a negative conductor." status="required" />
                <RequirementRow icon="ri-shield-line" label="Overcurrent protection within 72 inches" detail="Every ungrounded (positive) conductor must be protected at the source or within 72 inches (183cm) of the power source." status="required" />
                <RequirementRow icon="ri-earth-line" label="Galvanic isolation and bonding" detail="ABYC E-2: all bonding of underwater metal parts to prevent galvanic corrosion. Galvanic isolators or isolation transformers required for shore power connections." status="required" />
              </div>
            </div>
            <Callout icon="ri-check-double-line" color="text-[var(--color-success)]" bg="bg-[color-mix(in_srgb,var(--color-success)_6%,transparent)]" border="border-[color-mix(in_srgb,var(--color-success)_20%,transparent)]" title="Marine compliance — universal checklist (all regions)">
              <ul className="space-y-1.5 mt-2">
                {["Tinned copper cable for ALL DC wiring — no exceptions", "Two-wire system — no hull/chassis return conductors", "Overcurrent protection within 72 inches (ABYC) / 500mm (AS/NZS) of battery terminal", "Class T fuse for LiFePO4 batteries", "30mA RCD on all AC inverter output circuits", "Galvanic isolator or isolation transformer on shore power connection"].map((item) => (
                  <li key={item} className="flex items-start gap-2 text-xs"><i className="ri-checkbox-circle-line text-[var(--color-success)] text-xs flex-shrink-0 mt-0.5" />{item}</li>
                ))}
              </ul>
            </Callout>
          </section>

          {/* ── INSURANCE ── */}
          <section id="insurance" className="py-10 border-b border-[var(--color-surface-border)]">
            <SectionAnchor id="insurance" className="text-2xl font-black text-[var(--color-ink)] mb-4">
              <SectionReadMark isRead={readSections.has("insurance")}>Insurance &amp; Safety Considerations</SectionReadMark>
            </SectionAnchor>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-8">
              {[
                { title: "AU/NZ Campervan Insurance", icon: "ri-car-line", color: "text-[var(--color-success)]", points: ["Most specialist insurers require AS/NZS 3001.2 compliance", "Some require licensed electrician certificate for AC wiring", "Battery type matters — some policies exclude non-OEM lithium", "Document your build with photos — critical for claims"] },
                { title: "Marine Insurance (All Regions)", icon: "ri-ship-2-line", color: "text-[var(--color-success)]", points: ["ABYC E-11 compliance often required for US bluewater coverage", "Marine survey typically required for lithium battery installation", "Two-wire system and tinned cable are non-negotiable for most insurers", "Keep all service records — survey audits are thorough"] },
                { title: "Off-Grid Cabin / Property", icon: "ri-home-3-line", color: "text-[var(--color-info)]", points: ["Home and contents insurance may exclude DIY electrical work", "Electrical Compliance Certificate (ECC) may be required for insurance in AU/NZ", "Battery storage (lithium) may require separate disclosure to insurer"] },
                { title: "Van Life & Travel Insurance", icon: "ri-road-map-line", color: "text-[var(--color-warning)]", points: ["Vehicle insurance may exclude fire damage if electrical install is non-compliant", "Some insurers require engineer's report for LiFePO4 installations over 200Ah", "Always disclose modifications to your insurer in writing"] },
              ].map((item) => (
                <div key={item.title} className="bg-[var(--color-surface)] border border-[var(--color-surface-border)] rounded-xl p-5">
                  <div className="flex items-center gap-2 mb-3">
                    <div className="w-5 h-5 flex items-center justify-center"><i className={`${item.icon} ${item.color} text-sm`} /></div>
                    <h3 className={`text-sm font-bold ${item.color}`}>{item.title}</h3>
                  </div>
                  <ul className="space-y-1.5">
                    {item.points.map((p) => (
                      <li key={p} className="flex items-start gap-2 text-xs text-[var(--color-ink-muted)]">
                        <i className="ri-arrow-right-s-line text-[var(--color-ink-faint)] flex-shrink-0 mt-0.5" />{p}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>

          {/* ── DISCLAIMER ── */}
          <section id="disclaimer" className="py-10">
            <SectionAnchor id="disclaimer" className="text-2xl font-black text-[var(--color-ink)] mb-4">
              <SectionReadMark isRead={readSections.has("disclaimer")}>Important Disclaimer</SectionReadMark>
            </SectionAnchor>
            <div className="bg-[color-mix(in_srgb,var(--color-warning)_6%,transparent)] border border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)] rounded-xl p-6 mb-8">
              <p className="text-sm text-[var(--color-ink-muted)] leading-relaxed mb-3">This guide is provided for educational and informational purposes only. It is a plain-language summary of publicly available standards and does not constitute professional electrical, legal, or insurance advice.</p>
              <p className="text-sm text-[var(--color-ink-muted)] leading-relaxed">For any installation that affects safety, insurance, or legal compliance — consult a licensed electrician and/or the relevant regulatory authority in your jurisdiction.</p>
            </div>
            <div className="rounded-xl p-6 flex flex-col md:flex-row items-start md:items-center gap-5 border" style={{ background: "var(--color-learn-10)", borderColor: "var(--color-learn-20)" }}>
              <div className="w-12 h-12 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "var(--color-learn-20)" }}>
                <i className="ri-file-list-3-line text-xl" style={{ color: "var(--color-learn)" }} />
              </div>
              <div className="flex-1">
                <p className="text-base font-bold text-[var(--color-ink)] mb-1">Need definitions for the terms used above?</p>
                <p className="text-sm text-[var(--color-ink-muted)] leading-relaxed">Visit our Glossary for plain-language definitions of every standard, fuse type, and technical term referenced on this page.</p>
              </div>
              <Link to="/glossary" className="flex items-center gap-2 text-white text-sm font-semibold px-5 py-2.5 rounded-full transition-opacity hover:opacity-80 cursor-pointer whitespace-nowrap flex-shrink-0" style={{ background: "var(--color-learn)" }}>
                Open Glossary <i className="ri-arrow-right-line" />
              </Link>
            </div>
          </section>

          <SectionFeedback page="regulations" sectionId="regulations-guide" sectionLabel="Regulations & Compliance Guide" />
          <div className="pt-4 pb-4 flex items-center justify-between border-t border-stone-100 mt-4">
            <p className="text-xs text-[var(--color-ink-faint)]">Something missing from this regulations guide?</p>
            <SuggestContentButton page="regulations" />
          </div>
        </main>
      </div>

        <RelatedTopics currentPage="regulations" />
      </PageShell>
  );
}
