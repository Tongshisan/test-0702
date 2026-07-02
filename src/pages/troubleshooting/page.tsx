import { useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import LearnAIPanel from "@/components/feature/LearnAIPanel";
import { useRigContext as useBuildContext } from "@/hooks/useRigContext";
import { getActiveSystem } from "@/lib/systemData";
import PageSEO from "@/components/base/PageSEO";
import type { PageHelpContent } from "@/components/feature/PageHelpDrawer";
import { usePageHelp } from "@/contexts/PageHelpContext";
import ReportPageIssue from "@/components/feature/ReportPageIssue";
import ContentFreshness from "@/components/base/ContentFreshness";
import { useWatt } from "@/contexts/WattContext";
import RelatedTopics from "@/components/feature/RelatedTopics";
import WattPageIntroBanner from "@/components/feature/WattPageIntroBanner";
import LearnSmartSearch from "@/components/feature/LearnSmartSearch";
import LearnSidebar, { type LearnSidebarSection } from "@/components/feature/LearnSidebar";
import { SuggestContentButton } from "@/components/feature/LearnRequestModal";
import SectionFeedback from "@/components/feature/SectionFeedback";
import LearnContinueStrip from "@/components/feature/LearnContinueStrip";
import SectionReadMark from "@/components/feature/SectionReadMark";
import { useLearnSectionProgress } from "@/hooks/useLearnSectionProgress";
import { ISSUES as ISSUES_DATA } from "@/pages/troubleshooting/issuesData";
import type { Issue } from "@/pages/troubleshooting/components/IssueCard";
import PageShell from "@/components/feature/PageShell";
import { ContentHero } from "@/components/feature/HeroShell";
import { IssueCard, IssueDetail, SEVERITY_CONFIG, CATEGORIES } from "@/pages/troubleshooting/components/IssueCard";
import { getFuzzySuggestion } from "@/lib/fuzzySearch";

const TROUBLESHOOTING_HELP: PageHelpContent = {
  title: "Troubleshooting — How to Use this Page",
  subtitle: "Diagnose and fix the most common off-grid system problems",
  icon: "ri-tools-line",
  color: "var(--color-danger)",
  overview: "This page covers 38 real-world problems across 9 categories — Solar, Battery, Inverter, DC-DC, BMS, Wiring, MPPT, and Monitoring. Each issue lists the most likely causes in order of likelihood, plus a quick fix. Click any card to expand the full diagnosis.",
  steps: [
    { num: "1", icon: "ri-grid-line", title: "Filter by system category", desc: "Use the left sidebar to filter by category — Solar, Battery, Inverter, etc. Or search for a keyword like 'not charging' or 'shutdown'." },
    { num: "2", icon: "ri-mouse-line", title: "Click an issue card to expand", desc: "Click any issue card to open the full diagnosis — causes listed in order of likelihood, plus a quick fix summary at the bottom." },
    { num: "3", icon: "ri-list-ordered", title: "Check causes in order", desc: "Causes are listed from most to least likely. Start at #1 and work down — this saves time and avoids unnecessary disassembly or component replacement." },
    { num: "4", icon: "ri-flashlight-line", title: "Use a multimeter to confirm", desc: "Most electrical faults can be confirmed with a multimeter. The Guides page has a step-by-step guide on using one for DC systems." },
    { num: "5", icon: "ri-user-voice-line", title: "Still stuck? Book a consult", desc: "If you can't find your issue or the fix isn't working, book a free 30-minute consultation at the bottom of the page." },
  ],
  tips: [
    { icon: "ri-error-warning-line", text: "Red 'High Priority' issues are safety hazards — burning smell, hot connections, or BMS faults. Stop using the system until these are resolved.", type: "warning" },
    { icon: "ri-ruler-2-line", text: "A clamp meter is the fastest way to diagnose most DC faults — it measures current without breaking the circuit.", type: "info" },
    { icon: "ri-lightbulb-flash-line", text: "Most 'not charging' issues are caused by wrong voltage settings, not faulty hardware. Check charger settings first before replacing anything.", type: "success" },
    { icon: "ri-search-line", text: "Use the search bar to find issues by symptom — try 'not charging', 'shutdown', 'hot', or 'Bluetooth'.", type: "info" },
  ],
  relatedLinks: [
    { label: "How-To Guides", to: "/guides", icon: "ri-hammer-line" },
    { label: "Electrical Deep Dive", to: "/electrical-deep-dive", icon: "ri-microscope-line" },
    { label: "Cable & Fuse Checker", to: "/cable-checker", icon: "ri-git-branch-line" },
    { label: "Site Guide", to: "/site-guide", icon: "ri-map-2-line" },
  ],
};

const ISSUES: Issue[] = ISSUES_DATA;

const SIDEBAR_SECTIONS: LearnSidebarSection[] = [
  { id: "all", label: "All Issues", icon: "ri-list-check-2" },
  { id: "solar", label: "Solar", icon: "ri-sun-line" },
  { id: "battery", label: "Battery", icon: "ri-battery-2-charge-line" },
  { id: "inverter", label: "Inverter", icon: "ri-plug-2-line" },
  { id: "dcdc", label: "DC-DC / Alternator", icon: "ri-car-line" },
  { id: "bms", label: "BMS", icon: "ri-shield-line" },
  { id: "wiring", label: "Wiring", icon: "ri-git-branch-line" },
  { id: "mppt", label: "MPPT", icon: "ri-cpu-line" },
  { id: "monitoring", label: "Monitoring", icon: "ri-dashboard-line" },
];

function AskCommunityShortcut({ sectionLabel, tag }: { sectionLabel: string; tag: string }) {
  const navigate = useNavigate();
  const handleClick = () => {
    const params = new URLSearchParams({ modal: "ask", prefillTag: tag, prefillBody: `I'm troubleshooting a ${sectionLabel} issue and I'm not sure about...` });
    navigate(`/community?${params.toString()}`);
  };
  return (
    <div className="mt-6 flex items-center gap-4 rounded-xl p-4 border bg-[color-mix(in_srgb,var(--color-danger)_5%,transparent)] border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]">
      <div className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0 bg-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]">
        <i className="ri-question-answer-line text-base text-[var(--color-danger)]" />
      </div>
      <div className="flex-1">
        <p className="text-sm font-semibold" style={{ color: "var(--color-ink)" }}>Still stuck on a {sectionLabel} issue?</p>
        <p className="text-xs mt-0.5" style={{ color: "var(--color-ink-muted)" }}>Ask the community — real members who&apos;ve fixed it will answer.</p>
      </div>
      <button
        onClick={handleClick}
        className="flex items-center gap-1.5 bg-[color-mix(in_srgb,var(--color-danger)_5%,transparent)]0 text-white text-xs font-semibold px-4 py-2 rounded-full transition-opacity hover:opacity-80 cursor-pointer whitespace-nowrap flex-shrink-0"
      >
        Ask a Question <i className="ri-arrow-right-line" />
      </button>
    </div>
  );
}

function CategorySection({ catId, issues, onOpen, isRead }: {
  catId: string;
  issues: Issue[];
  onOpen: (issue: Issue) => void;
  isRead?: boolean;
}) {
  const cat = CATEGORIES.find(c => c.id === catId);
  if (!cat || issues.length === 0) return null;
  const highCount = issues.filter(i => i.severity === "high").length;

  return (
    <section id={`cat-${catId}`} className="py-8 border-b" style={{ borderColor: "var(--color-surface-border)" }}>
      <div className="flex items-center gap-3 mb-5">
        <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "var(--color-learn-10)", border: "1px solid var(--color-learn-20)" }}>
          <i className={`${cat.icon} text-base`} style={{ color: "var(--color-learn)" }} />
        </div>
        <div>
          <SectionReadMark isRead={!!isRead} className="text-xl font-black" style={{ color: "var(--color-ink)" }}>{cat.label}</SectionReadMark>
          <div className="flex items-center gap-2 mt-0.5">
            <span className="text-xs" style={{ color: "var(--color-ink-faint)" }}>{issues.length} issue{issues.length !== 1 ? "s" : ""}</span>
            {highCount > 0 && (
              <span className="text-[10px] font-bold text-[var(--color-danger)] bg-[color-mix(in_srgb,var(--color-danger)_5%,transparent)] border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] px-1.5 py-0.5 rounded-full">
                {highCount} high priority
              </span>
            )}
          </div>
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {issues.map((issue) => (
          <IssueCard key={issue.id} issue={issue} onOpen={() => onOpen(issue)} resolved={false} />
        ))}
      </div>
      <AskCommunityShortcut sectionLabel={cat.label} tag={cat.label} />
    </section>
  );
}

export default function TroubleshootingPage() {
  const [activeCategory, setActiveCategory] = useState("all");
  const [openIssue, setOpenIssue] = useState<Issue | null>(null);
  const [resolvedIssues, setResolvedIssues] = useState<Set<number>>(new Set());
  const [search, setSearch] = useState("");
  const [readProgress, setReadProgress] = useState(0);
  const [systemFilterDismissed, setSystemFilterDismissed] = useState(false);
  const { registerHelp, clearHelp } = usePageHelp();
  const { openWatt } = useWatt();
  const activeSystem = getActiveSystem();

  const [fuzzySuggestion, setFuzzySuggestion] = useState<string | null>(null);

  const systemRelevantCategories = (() => {
    if (!activeSystem) return null;
    const ec = activeSystem.existingComponents;
    const cats: string[] = [];
    if (ec?.battery) { cats.push("battery"); cats.push("bms"); }
    if (ec?.panels || ec?.mppt) { cats.push("solar"); cats.push("mppt"); }
    if (ec?.inverter) cats.push("inverter");
    if (ec?.dcdc) cats.push("dcdc");
    if (ec?.monitoring) cats.push("monitoring");
    cats.push("wiring");
    return cats.length > 0 ? cats : null;
  })();

  const { readSections } = useLearnSectionProgress({
    page: "/troubleshooting",
    sectionIds: CATEGORIES.filter(c => c.id !== "all").map(c => `cat-${c.id}`),
  });

  useEffect(() => {
    registerHelp(TROUBLESHOOTING_HELP, "var(--color-danger)");
    return () => clearHelp();
  }, [registerHelp, clearHelp]);

  useEffect(() => {
    const handleScroll = () => {
      const scrollTop = window.scrollY;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      const progress = docHeight > 0 ? Math.min(100, Math.round((scrollTop / docHeight) * 100)) : 0;
      setReadProgress(progress);

      for (let i = CATEGORIES.length - 1; i >= 0; i--) {
        const cat = CATEGORIES[i];
        if (cat.id === "all") continue;
        const el = document.getElementById(`cat-${cat.id}`);
        if (el && el.getBoundingClientRect().top <= 150) {
          setActiveCategory(cat.id);
          return;
        }
      }
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const handleSidebarFilter = (id: string) => {
    setActiveCategory(id);
    if (id === "all") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      const el = document.getElementById(`cat-${id}`);
      if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 100, behavior: "smooth" });
    }
  };

  const filtered = ISSUES.filter((issue) => {
    const matchCat = activeCategory === "all" || issue.category === activeCategory;
    const matchSearch =
      search === "" ||
      issue.problem.toLowerCase().includes(search.toLowerCase()) ||
      issue.causes.some((c) => c.toLowerCase().includes(search.toLowerCase()));
    return matchCat && matchSearch;
  });

  // Fuzzy suggestion when few results
  useEffect(() => {
    if (!search || filtered.length >= 3) {
      setFuzzySuggestion(null);
      return;
    }
    const allProblems = ISSUES.map((i) => i.problem);
    const suggestion = getFuzzySuggestion(search, allProblems, 0.45);
    setFuzzySuggestion(suggestion && suggestion.toLowerCase() !== search.toLowerCase() ? suggestion : null);
  }, [search, filtered.length]);

  const sortedFiltered = (activeSystem && systemRelevantCategories && !systemFilterDismissed && activeCategory === "all" && !search)
    ? [...filtered].sort((a, b) => {
        const aRelevant = systemRelevantCategories.includes(a.category) ? 0 : 1;
        const bRelevant = systemRelevantCategories.includes(b.category) ? 0 : 1;
        return aRelevant - bRelevant;
      })
    : filtered;

  const categoryOrder = (activeSystem && systemRelevantCategories && !systemFilterDismissed && activeCategory === "all" && !search)
    ? [
        ...CATEGORIES.filter(c => c.id !== "all" && systemRelevantCategories.includes(c.id)),
        ...CATEGORIES.filter(c => c.id !== "all" && !systemRelevantCategories.includes(c.id)),
      ]
    : CATEGORIES.filter(c => c.id !== "all");

  const issuesByCategory = categoryOrder.map(cat => ({
    catId: cat.id,
    issues: sortedFiltered.filter(i => i.category === cat.id),
  })).filter(g => g.issues.length > 0);

  const sidebarSectionsWithCounts: LearnSidebarSection[] = SIDEBAR_SECTIONS.map(s => ({
    ...s,
    count: s.id === "all" ? ISSUES.length : ISSUES.filter(i => i.category === s.id).length,
  }));

  const hero = (
    <div style={{ borderBottom: "1px solid var(--color-surface-border)" }}>
      <div className="max-w-6xl mx-auto px-4 md:px-6 py-8 md:py-10">
        <ContentHero
          breadcrumbs={[
            { label: "Learn", to: "/electrical-basics" },
            { label: "Troubleshooting" },
          ]}
          title="Troubleshooting Off-Grid Systems"
          subtitle="Real-world problems and their most likely causes — based on the most common faults in van, camper, and off-grid cabin builds. Click any issue to expand the full diagnosis."
          badge={{ label: "Diagnostic Guide", icon: "ri-tools-line", color: "var(--color-danger)" }}
        />

        {/* Progress bar */}
        <div className="mt-5 h-0.5 rounded-full overflow-hidden" style={{ background: "var(--color-surface-muted)" }}>
          <div className="h-full transition-all duration-200" style={{ width: `${readProgress}%`, background: "var(--color-danger)" }} />
        </div>
      </div>
    </div>
  );

  const sidebar = (
    <LearnSidebar
      sections={sidebarSectionsWithCounts}
      pageTitle="Troubleshooting"
      readProgress={readProgress}
      activeFilter={activeCategory}
      onFilterChange={handleSidebarFilter}
      filters={[]}
    />
  );

  return (
    <PageShell
      seoTitle="Troubleshooting Off-Grid Solar Systems — DIY Diagnostic Guide | DIY Off-Grid Advisor"
      seoDescription="Diagnose and fix the most common off-grid solar problems. 38 real-world issues covering battery, inverter, MPPT, DC-DC charger, BMS, wiring, and solar faults."
      canonical="/troubleshooting"
      hero={hero}
      sidebar={sidebar}
      sidebarPosition="left"
      maxWidth="max-w-7xl"
      contentPadding="py-6"
    >
      <LearnContinueStrip currentPage="/troubleshooting" />

      {/* Watt intro */}
      <WattPageIntroBanner pagePath="/troubleshooting" />

      {/* System-aware banner */}
      {activeSystem && systemRelevantCategories && !systemFilterDismissed && (
        <div className="mb-4 flex items-start gap-3 px-4 py-3.5 rounded-xl" style={{ background: "color-mix(in srgb, var(--color-learn) 0.06)", border: "1px solid color-mix(in srgb, var(--color-learn) 0.2)" }}>
          <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-learn) 0.12)" }}>
            <i className="ri-stack-line text-sm" style={{ color: "var(--color-learn)" }} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Showing issues relevant to {activeSystem.name}</p>
            <p className="text-[11px] mt-0.5 leading-snug" style={{ color: "var(--color-ink-muted)" }}>
              Based on your {activeSystem.voltage}V system with {systemRelevantCategories.slice(0, 3).join(", ")} components.
            </p>
            <div className="flex items-center gap-3 mt-2 flex-wrap">
              <button onClick={() => { setActiveCategory("all"); setSystemFilterDismissed(true); }} className="text-[11px] font-semibold cursor-pointer whitespace-nowrap" style={{ color: "var(--color-learn)" }}>
                Show all {ISSUES.length} issues →
              </button>
              <button onClick={() => setSystemFilterDismissed(true)} className="text-[11px] cursor-pointer whitespace-nowrap" style={{ color: "var(--color-ink-faint)" }}>Dismiss</button>
            </div>
          </div>
        </div>
      )}

      {/* Watt-first diagnosis CTA */}
      <div className="rounded-2xl border p-5 mb-5" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
        <div className="flex flex-col sm:flex-row items-center gap-4">
          <div className="w-12 h-12 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-danger) 10%, transparent)" }}>
            <i className="ri-robot-line text-xl" style={{ color: "var(--color-danger)" }} />
          </div>
          <div className="flex-1 text-center sm:text-left">
            <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>What&apos;s going wrong? Ask Watt.</p>
            <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>Describe your symptoms and Watt will guide you through diagnosis — faster than browsing 38 issues.</p>
          </div>
          <button
            onClick={() => openWatt({ question: "Something's wrong with my off-grid system. Can you help me diagnose it?", page: "troubleshooting" })}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap flex-shrink-0"
            style={{ background: "var(--color-danger)" }}
          >
            <i className="ri-robot-line" />Start Diagnosis
          </button>
        </div>
      </div>

      <LearnSmartSearch
        value={search}
        onChange={setSearch}
        placeholder="Search issues — e.g. battery not charging, inverter shutdown..."
        accentColor="focus:border-[color-mix(in_srgb,var(--color-danger)_50%,transparent)]"
        resultCount={search ? filtered.length : undefined}
        resultLabel="issue"
        pageContext="Troubleshooting guide for off-grid solar systems: solar, battery, inverter, DC-DC, BMS, wiring, MPPT, and monitoring issues"
      />

      {/* Fuzzy "Did You Mean" banner */}
      {fuzzySuggestion && (
        <div className="mb-4 flex items-center gap-2 px-4 py-2.5 rounded-xl border" style={{ background: "color-mix(in srgb, var(--color-warning) 6%, transparent)", borderColor: "color-mix(in srgb, var(--color-warning) 20%, transparent)" }}>
          <i className="ri-question-line text-xs" style={{ color: "var(--color-warning)" }} />
          <span className="text-xs" style={{ color: "var(--color-ink-muted)" }}>
            Did you mean{" "}
            <button
              onClick={() => { setSearch(fuzzySuggestion); }}
              className="font-bold underline cursor-pointer"
              style={{ color: "var(--color-warning)" }}
            >
              {fuzzySuggestion}
            </button>
            ?
          </span>
        </div>
      )}

      {/* Filter bar */}
      <div className="py-3 border-b mb-2 flex items-center justify-between flex-wrap gap-3" style={{ borderColor: "var(--color-surface-border)" }}>
        <p className="text-sm" style={{ color: "var(--color-ink-muted)" }}>
          <span className="text-sm font-semibold" style={{ color: "var(--color-ink)" }}>{sortedFiltered.length}</span> issue{sortedFiltered.length !== 1 ? "s" : ""}
          {activeCategory !== "all" && ` in ${CATEGORIES.find(c => c.id === activeCategory)?.label ?? activeCategory}`}
          {activeSystem && systemRelevantCategories && !systemFilterDismissed && activeCategory === "all" && !search && (
            <span className="ml-2 text-[11px] font-semibold" style={{ color: "var(--color-learn)" }}>· sorted for {activeSystem.name}</span>
          )}
        </p>
        <div className="flex items-center gap-3 text-xs" style={{ color: "var(--color-ink-faint)" }}>
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[var(--color-danger)] inline-block" /> High</span>
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[var(--color-warning)] inline-block" /> Medium</span>
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[color-mix(in_srgb,var(--color-success)_5%,transparent)]0 inline-block" /> Low</span>
        </div>
      </div>

      {/* Issues content */}
      {sortedFiltered.length === 0 ? (
        <div className="text-center py-16">
          <div className="w-12 h-12 flex items-center justify-center rounded-xl mx-auto mb-4" style={{ background: "var(--color-surface-muted)" }}>
            <i className="ri-search-line text-xl" style={{ color: "var(--color-ink-faint)" }} />
          </div>
          <p className="text-sm" style={{ color: "var(--color-ink-faint)" }}>No issues matching your search</p>
          <button onClick={() => { setSearch(""); setActiveCategory("all"); }} className="mt-3 text-xs text-[var(--color-success)] hover:text-[var(--color-success)] cursor-pointer">
            Clear filters
          </button>
        </div>
      ) : search ? (
        <div className="py-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {sortedFiltered.map((issue) => (
              <IssueCard key={issue.id} issue={issue} onOpen={() => setOpenIssue(issue)} resolved={resolvedIssues.has(issue.id)} />
            ))}
          </div>
        </div>
      ) : activeCategory !== "all" ? (
        <div className="py-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {sortedFiltered.map((issue) => (
              <IssueCard key={issue.id} issue={issue} onOpen={() => setOpenIssue(issue)} resolved={resolvedIssues.has(issue.id)} />
            ))}
          </div>
          {filtered.length > 0 && (
            <AskCommunityShortcut
              sectionLabel={CATEGORIES.find(c => c.id === activeCategory)?.label ?? activeCategory}
              tag={CATEGORIES.find(c => c.id === activeCategory)?.label ?? activeCategory}
            />
          )}
        </div>
      ) : (
        <div>
          {issuesByCategory.map(({ catId, issues }) => (
            <CategorySection
              key={catId}
              catId={catId}
              issues={issues}
              onOpen={(issue) => setOpenIssue(issue)}
              isRead={readSections.has(`cat-${catId}`)}
            />
          ))}
        </div>
      )}

      {/* Section Feedback */}
      <div className="pt-8 mb-8" style={{ borderTop: `1px solid var(--color-surface-muted)` }}>
        <SectionFeedback page="troubleshooting" sectionId="all-issues" sectionLabel="Troubleshooting Guide" />
      </div>

      {/* Still stuck CTA */}
      <div className="pt-8" style={{ borderTop: `1px solid var(--color-surface-muted)` }}>
        <div className="rounded-2xl p-8 text-center" style={{ background: "var(--color-card)", border: "1px solid color-mix(in srgb, var(--color-success) 20%, transparent)" }}>
          <div className="w-12 h-12 flex items-center justify-center bg-[var(--color-success)]/10 rounded-xl mx-auto mb-4">
            <i className="ri-customer-service-2-line text-[var(--color-success)] text-xl" />
          </div>
          <h3 className="text-xl font-bold mb-2" style={{ color: "var(--color-ink)" }}>Still stuck?</h3>
          <p className="text-sm leading-relaxed mb-6 max-w-md mx-auto" style={{ color: "var(--color-ink-muted)" }}>
            Book a free 30-minute consultation with an off-grid expert. We&apos;ll diagnose your specific issue and walk you through the fix.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link to="/support-hub" className="inline-flex items-center justify-center gap-2 bg-[var(--color-success)] hover:bg-[var(--color-success)] text-white font-semibold text-sm px-6 py-3 rounded-full transition-colors whitespace-nowrap cursor-pointer">
              <i className="ri-calendar-check-line" />
              Book a Consultation
            </Link>
            <Link to="/faq" className="inline-flex items-center justify-center gap-2 font-semibold text-sm px-6 py-3 rounded-full transition-colors whitespace-nowrap cursor-pointer" style={{ border: `1px solid var(--color-border)`, color: "var(--color-ink-muted)" }}>
              <i className="ri-question-line" />
              Browse FAQs
            </Link>
            <Link to="/community?modal=ask" className="inline-flex items-center justify-center gap-2 font-semibold text-sm px-6 py-3 rounded-full transition-colors whitespace-nowrap cursor-pointer" style={{ border: `1px solid var(--color-border)`, color: "var(--color-ink-muted)" }}>
              <i className="ri-discuss-line" />
              Ask the Community
            </Link>
          </div>
        </div>
      </div>

      {/* What&apos;s Next */}
      <div className="pt-8 mt-8" style={{ borderTop: `1px solid var(--color-surface-muted)` }}>
        <p className="text-xs font-semibold uppercase tracking-wider mb-4" style={{ color: "var(--color-ink-faint)" }}>Continue Learning</p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { to: "/guides", icon: "ri-hammer-line", color: "text-[var(--color-warning)]", bg: "bg-[color-mix(in_srgb,var(--color-warning)_5%,transparent)]", hover: "hover:border-[color-mix(in_srgb,var(--color-warning)_30%,transparent)]", label: "How-To Guides", sub: "Step-by-step wiring guides" },
            { to: "/fault-codes", icon: "ri-error-warning-line", color: "text-[var(--color-danger)]", bg: "bg-[color-mix(in_srgb,var(--color-danger)_5%,transparent)]", hover: "hover:border-[color-mix(in_srgb,var(--color-danger)_30%,transparent)]", label: "Fault Codes", sub: "Victron, Renogy, REDARC" },
            { to: "/cable-checker", icon: "ri-git-branch-line", color: "text-[var(--color-info)]", bg: "bg-[var(--color-info)]/8", hover: "hover:border-[var(--color-info)]/30", label: "Cable Checker", sub: "Size cables & fuses" },
            { to: "/support-hub", icon: "ri-customer-service-2-line", color: "text-[var(--color-success)]", bg: "bg-[color-mix(in_srgb,var(--color-success)_5%,transparent)]", hover: "hover:border-[color-mix(in_srgb,var(--color-success)_30%,transparent)]", label: "Support Hub", sub: "Get help & diagnostics" },
          ].map((item) => (
            <Link key={item.to} to={item.to} className={`flex flex-col items-center gap-2.5 border ${item.hover} rounded-xl p-4 text-center transition-colors cursor-pointer group`} style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
              <div className={`w-9 h-9 flex items-center justify-center ${item.bg} rounded-xl`}>
                <i className={`${item.icon} ${item.color}`} />
              </div>
              <div>
                <p className={`text-xs font-semibold transition-colors`} style={{ color: "var(--color-ink)" }}>{item.label}</p>
                <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>{item.sub}</p>
              </div>
            </Link>
          ))}
        </div>
      </div>

      {/* Suggest Content */}
      <div className="pt-6 pb-4 flex items-center justify-between mt-6" style={{ borderTop: `1px solid var(--color-surface-muted)` }}>
        <p className="text-xs" style={{ color: "var(--color-ink-faint)" }}>Something missing from this module?</p>
        <SuggestContentButton page="troubleshooting" />
      </div>

      <div className="mb-4">
        <ContentFreshness lastUpdated="2025-12-01" reviewedBy="DIY Off-Grid Advisor team" label="Content last verified" />
      </div>
      <ReportPageIssue pageLabel="Troubleshooting Guide" defaultType="data" variant="banner" />

      <RelatedTopics currentPage="troubleshooting" />

      {/* Open issue modal */}
      {openIssue && (
        <IssueDetail
          issue={openIssue}
          onClose={() => setOpenIssue(null)}
          resolved={resolvedIssues.has(openIssue.id)}
          onToggleResolved={() => {
            setResolvedIssues((prev) => {
              const next = new Set(prev);
              if (next.has(openIssue.id)) next.delete(openIssue.id); else next.add(openIssue.id);
              return next;
            });
          }}
        />
      )}
    </PageShell>
  );
}