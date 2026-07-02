import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { usePageHelp } from "@/contexts/PageHelpContext";
import type { PageHelpContent } from "@/components/feature/PageHelpDrawer";
import PageSEO from "@/components/base/PageSEO";
import PageShell from "@/components/feature/PageShell";
import { ContentHero } from "@/components/feature/HeroShell";
import LearnSidebar, { type LearnSidebarSection } from "@/components/feature/LearnSidebar";
import LearnSmartSearch from "@/components/feature/LearnSmartSearch";
import LearnContinueStrip, { saveLastSection } from "@/components/feature/LearnContinueStrip";
import RelatedTopics from "@/components/feature/RelatedTopics";
import { useUrlIntent } from "@/hooks/useUrlIntent";
import { SuggestContentButton } from "@/components/feature/LearnRequestModal";
import ContentFreshness from "@/components/base/ContentFreshness";
import SectionFeedback from "@/components/feature/SectionFeedback";
import RegionAwareLearnBanner from "@/components/feature/RegionAwareLearnBanner";
import { TERMS, CATEGORIES, CATEGORY_COLORS, CATEGORY_BG } from "@/pages/glossary/glossaryData";
import type { GlossaryTerm } from "@/pages/glossary/glossaryData";
import { getFuzzySuggestion } from "@/lib/fuzzySearch";

const GLOSSARY_HELP: PageHelpContent = {
  title: "Glossary",
  subtitle: "Every off-grid term defined in plain language",
  icon: "ri-book-open-line",
  color: "#a78bfa",
  overview: "150+ terms defined across 9 categories — every abbreviation, unit, and piece of jargon you'll encounter when designing an off-grid system.",
  steps: [
    { num: "01", icon: "ri-search-line", title: "Search any term", desc: "Type in the search bar to instantly find any term by name or definition content." },
    { num: "02", icon: "ri-filter-line", title: "Filter by category", desc: "Use the sidebar to show only terms from a specific category." },
    { num: "03", icon: "ri-sort-asc", title: "Jump by letter", desc: "Use the A–Z quick-jump bar to scroll directly to terms starting with a specific letter." },
    { num: "04", icon: "ri-links-line", title: "Follow related terms", desc: "Expand any term to see related terms — click them to jump directly to their definition." },
  ],
  tips: [
    { icon: "ri-flashlight-line", type: "info", text: "The Electrical 101 guide explains these concepts in context with worked examples." },
    { icon: "ri-shield-check-line", type: "info", text: "Standards terms (AS/NZS, NEC, ABYC) are in the 'Standards & Codes' category." },
    { icon: "ri-add-circle-line", type: "success", text: "Missing a term? Use the 'Suggest Content' button at the bottom of the page." },
  ],
  relatedLinks: [
    { label: "Electrical 101", to: "/electrical-basics", icon: "ri-flashlight-line" },
    { label: "Regulations & Compliance", to: "/regulations", icon: "ri-shield-check-line" },
    { label: "Electrical Deep Dive", to: "/electrical-deep-dive", icon: "ri-microscope-line" },
  ],
};

const SIDEBAR_SECTIONS: LearnSidebarSection[] = CATEGORIES.map((cat) => ({
  id: cat.id,
  label: cat.label,
  icon: cat.icon,
  count: cat.count,
}));

function slugToTerm(slug: string): string | null {
  const normalised = slug.toLowerCase().replace(/-/g, " ");
  const exact = TERMS.find((t) => t.term.toLowerCase() === normalised);
  if (exact) return exact.term;
  const acronym = TERMS.find((t) => t.term.toLowerCase().startsWith(normalised));
  if (acronym) return acronym.term;
  const contains = TERMS.find((t) => t.term.toLowerCase().includes(normalised));
  return contains?.term ?? null;
}

export default function GlossaryPage() {
  const [activeCategory, setActiveCategory] = useState("all");
  const [search, setSearch] = useState("");
  const [expandedTerm, setExpandedTerm] = useState<string | null>(null);
  const [copiedTerm, setCopiedTerm] = useState<string | null>(null);
  const [highlightedTerm, setHighlightedTerm] = useState<string | null>(null);
  const [readProgress, setReadProgress] = useState(0);
  const [fuzzySuggestion, setFuzzySuggestion] = useState<string | null>(null);

  const scrollToTerm = useCallback((termName: string) => {
    setSearch("");
    setActiveCategory("all");
    setExpandedTerm(termName);
    setHighlightedTerm(termName);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const el = document.querySelector(`[data-term="${CSS.escape(termName)}"]`);
        if (el) {
          window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 120, behavior: "smooth" });
        } else {
          const letter = termName[0].toUpperCase();
          const letterEl = document.getElementById(`letter-${letter}`);
          if (letterEl) window.scrollTo({ top: letterEl.getBoundingClientRect().top + window.scrollY - 100, behavior: "smooth" });
        }
      });
    });
    setTimeout(() => setHighlightedTerm(null), 2500);
  }, []);

  useUrlIntent({ term: (slug) => { const termName = slugToTerm(slug); if (termName) setTimeout(() => scrollToTerm(termName), 300); } }, []);

  const handleCopyDefinition = (term: GlossaryTerm, e: React.MouseEvent) => {
    e.stopPropagation();
    const text = `${term.term}: ${term.def}`;
    navigator.clipboard.writeText(text).then(() => { setCopiedTerm(term.term); setTimeout(() => setCopiedTerm(null), 2000); }).catch(() => {
      const el = document.createElement("textarea"); el.value = text; document.body.appendChild(el); el.select(); document.execCommand("copy"); document.body.removeChild(el);
      setCopiedTerm(term.term); setTimeout(() => setCopiedTerm(null), 2000);
    });
  };

  const { registerHelp, clearHelp } = usePageHelp();

  useEffect(() => { registerHelp(GLOSSARY_HELP, "#a78bfa"); return () => clearHelp(); }, [registerHelp, clearHelp]);

  useEffect(() => {
    const handleScroll = () => {
      const scrollTop = window.scrollY;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      setReadProgress(docHeight > 0 ? Math.min(100, Math.round((scrollTop / docHeight) * 100)) : 0);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    if (activeCategory !== "all") {
      const cat = CATEGORIES.find(c => c.id === activeCategory);
      if (cat) saveLastSection({ page: "/glossary", pageLabel: "Glossary", sectionId: activeCategory, sectionLabel: cat.label });
    }
  }, [activeCategory]);

  const filtered = TERMS.filter((t) => {
    const matchCat = activeCategory === "all" || t.category === activeCategory;
    const q = search.toLowerCase();
    const matchSearch = q === "" || t.term.toLowerCase().includes(q) || t.def.toLowerCase().includes(q) || (t.related ?? []).some((r) => r.toLowerCase().includes(q));
    return matchCat && matchSearch;
  });

  // Fuzzy suggestion when very few results
  useEffect(() => {
    if (!search || filtered.length >= 3) {
      setFuzzySuggestion(null);
      return;
    }
    const allTermNames = TERMS.map((t) => t.term);
    const suggestion = getFuzzySuggestion(search, allTermNames, 0.45);
    setFuzzySuggestion(suggestion && suggestion.toLowerCase() !== search.toLowerCase() ? suggestion : null);
  }, [search, filtered.length]);

  const grouped = filtered.reduce<Record<string, GlossaryTerm[]>>((acc, term) => {
    const letter = term.term[0].toUpperCase();
    if (!acc[letter]) acc[letter] = [];
    acc[letter].push(term);
    return acc;
  }, {});
  const letters = Object.keys(grouped).sort();

  useEffect(() => { setExpandedTerm(null); }, [search, activeCategory]);

  const handleSidebarFilter = (id: string) => {
    setActiveCategory(id);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const hero = (
    <div style={{ borderBottom: "1px solid var(--color-surface-border)" }}>
      <div className="max-w-6xl mx-auto px-4 md:px-6 py-8 md:py-10">
        <ContentHero
          breadcrumbs={[
            { label: "Learn Hub", to: "/learn-hub" },
            { label: "Glossary" },
          ]}
          title="Off-Grid Solar Glossary"
          subtitle={`${TERMS.length}+ terms defined — every abbreviation, unit, and piece of jargon you'll encounter when designing and building an off-grid system.`}
          badge={{ label: "Complete Reference", icon: "ri-file-list-3-line", color: "#a78bfa" }}
        />

        {/* Progress bar */}
        <div className="mt-5 h-0.5 rounded-full overflow-hidden" style={{ background: "var(--color-surface-muted)" }}>
          <div className="h-full transition-all duration-200" style={{ width: `${readProgress}%`, background: "#a78bfa" }} />
        </div>
      </div>
    </div>
  );

  const sidebar = (
    <LearnSidebar
      sections={SIDEBAR_SECTIONS}
      pageTitle="Glossary"
      readProgress={readProgress}
      activeFilter={activeCategory}
      onFilterChange={handleSidebarFilter}
      filters={[]}
    />
  );

  return (
    <PageShell
      seoTitle="Off-Grid Solar Glossary — 150+ Terms Defined | DIY Off-Grid Advisor"
      seoDescription="Complete glossary of off-grid solar terms — every abbreviation, unit, and piece of jargon explained in plain language. Covers batteries, MPPT, inverters, wiring, standards, and more."
      canonical="/glossary"
      hero={hero}
      sidebar={sidebar}
      sidebarPosition="left"
      maxWidth="max-w-7xl"
      contentPadding="py-6"
    >
      <LearnContinueStrip currentPage="/glossary" />

      <LearnSmartSearch
        value={search}
        onChange={setSearch}
        placeholder="Search terms — e.g. MPPT, SoC, Class T, voltage drop..."
        resultCount={search ? filtered.length : undefined}
        resultLabel="term"
        pageContext="Glossary of off-grid solar terms: electrical fundamentals, battery, solar, charge controllers, inverters, wiring, monitoring, vehicle, and standards"
      />

      <RegionAwareLearnBanner contentType="standards" />

      {/* Fuzzy "Did You Mean" banner */}
      {fuzzySuggestion && (
        <div className="mb-4 flex items-center gap-2 px-4 py-2.5 rounded-xl border" style={{ background: "rgba(249,115,22,0.06)", borderColor: "rgba(249,115,22,0.2)" }}>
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

      {/* Stats + clear */}
      <div className="flex items-center justify-between mb-4 py-3 border-b" style={{ borderColor: "var(--color-surface-border)" }}>
        <p className="text-sm" style={{ color: "var(--color-ink-muted)" }}>
          <span className="font-semibold" style={{ color: "var(--color-ink)" }}>{filtered.length}</span> term{filtered.length !== 1 ? "s" : ""}
          {activeCategory !== "all" && ` in ${CATEGORIES.find(c => c.id === activeCategory)?.label}`}
          {search && ` matching "${search}"`}
        </p>
        {(search || activeCategory !== "all") && (
          <button onClick={() => { setSearch(""); setActiveCategory("all"); }} className="text-xs cursor-pointer" style={{ color: "var(--color-learn)" }}>
            Clear filters
          </button>
        )}
      </div>

      {/* Alphabet quick-jump */}
      {!search && letters.length > 0 && (
        <div className="flex flex-wrap gap-1 mb-6">
          {letters.map((letter) => (
            <button
              key={letter}
              onClick={() => {
                const el = document.getElementById(`letter-${letter}`);
                if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 100, behavior: "smooth" });
              }}
              className="w-8 h-8 flex items-center justify-center rounded-lg text-xs font-bold transition-all cursor-pointer"
              style={{ color: "var(--color-ink-muted)", background: "var(--color-surface-muted)" }}
            >
              {letter}
            </button>
          ))}
        </div>
      )}

      {/* Terms */}
      {filtered.length === 0 ? (
        <div className="text-center py-20">
          <div className="w-14 h-14 flex items-center justify-center rounded-2xl mx-auto mb-4 border" style={{ background: "var(--color-surface-muted)", borderColor: "var(--color-surface-border)" }}>
            <i className="ri-search-line text-2xl" style={{ color: "var(--color-ink-faint)" }} />
          </div>
          <p className="text-sm" style={{ color: "var(--color-ink-muted)" }}>No terms matching your search</p>
        </div>
      ) : (
        <div className="space-y-8">
          {letters.map((letter) => (
            <div key={letter} id={`letter-${letter}`}>
              <div className="flex items-center gap-4 mb-4">
                <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0 border bg-[color-mix(in_srgb,var(--color-warning)_5%,transparent)] border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]">
                  <span className="text-lg font-black text-[var(--color-warning)]">{letter}</span>
                </div>
                <div className="flex-1 h-px" style={{ background: "var(--color-surface-border)" }} />
                <span className="text-xs" style={{ color: "var(--color-ink-faint)" }}>{grouped[letter].length} term{grouped[letter].length !== 1 ? "s" : ""}</span>
              </div>
              <div className="space-y-2">
                {grouped[letter].map((term) => {
                  const isExpanded = expandedTerm === term.term;
                  const catColor = CATEGORY_COLORS[term.category] ?? "text-stone-500";
                  const catBg = CATEGORY_BG[term.category] ?? "bg-stone-100 border-stone-200";
                  return (
                    <div
                      key={term.term}
                      data-term={term.term}
                      className="bg-white border rounded-xl overflow-hidden transition-all group"
                      style={{
                        borderColor: highlightedTerm === term.term ? "rgba(245,158,11,0.7)" : isExpanded ? "rgba(249,115,22,0.3)" : "var(--color-surface-border)",
                        boxShadow: highlightedTerm === term.term ? "0 0 0 3px rgba(245,158,11,0.18)" : "none",
                        transition: "border-color 0.3s ease, box-shadow 0.3s ease",
                      }}
                    >
                      <button
                        onClick={() => setExpandedTerm(isExpanded ? null : term.term)}
                        className="w-full flex items-start gap-4 px-5 py-4 text-left cursor-pointer hover:bg-[#faf8f4] transition-colors"
                      >
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                            <span className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{term.term}</span>
                            <span className={`text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${catBg} ${catColor}`}>
                              {CATEGORIES.find(c => c.id === term.category)?.label}
                            </span>
                          </div>
                          <p className="text-xs leading-relaxed" style={{ color: isExpanded ? "var(--color-ink-muted)" : "var(--color-ink-faint)" }}>
                            {isExpanded ? term.def : <span className="line-clamp-2">{term.def}</span>}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 flex-shrink-0 mt-0.5">
                          <button
                            onClick={(e) => handleCopyDefinition(term, e)}
                            className="flex items-center gap-1 text-[10px] font-semibold transition-colors cursor-pointer px-2 py-1 rounded-lg opacity-0 group-hover:opacity-100"
                            style={copiedTerm === term.term ? { color: "#16a34a", background: "rgba(34,197,94,0.08)", opacity: 1 } : { color: "var(--color-ink-faint)", background: "transparent" }}
                            title="Copy definition"
                          >
                            <i className={copiedTerm === term.term ? "ri-check-line" : "ri-clipboard-line"} />
                            <span className="hidden sm:inline">{copiedTerm === term.term ? "Copied" : "Copy"}</span>
                          </button>
                          <div className="w-5 h-5 flex items-center justify-center">
                            <i className={`text-sm transition-transform ${isExpanded ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"}`} style={{ color: "var(--color-ink-faint)" }} />
                          </div>
                        </div>
                      </button>

                      {isExpanded && (
                        <div className="px-5 pb-1 pt-2 flex items-center justify-end border-t" style={{ borderColor: "var(--color-surface-border)" }}>
                          <button
                            onClick={(e) => handleCopyDefinition(term, e)}
                            className="flex items-center gap-1.5 text-[11px] font-semibold transition-colors cursor-pointer px-2.5 py-1.5 rounded-lg"
                            style={copiedTerm === term.term ? { color: "#16a34a", background: "rgba(34,197,94,0.08)" } : { color: "var(--color-ink-faint)", background: "transparent" }}
                            title="Copy definition to clipboard"
                          >
                            <i className={copiedTerm === term.term ? "ri-check-line" : "ri-clipboard-line"} />
                            {copiedTerm === term.term ? "Copied!" : "Copy definition"}
                          </button>
                        </div>
                      )}
                      {isExpanded && term.related && term.related.length > 0 && (
                        <div className="px-5 pb-4 border-t" style={{ borderColor: "var(--color-surface-border)" }}>
                          <p className="text-[10px] font-semibold uppercase tracking-wider mt-3 mb-2" style={{ color: "var(--color-ink-faint)" }}>Related Terms</p>
                          <div className="flex flex-wrap gap-2">
                            {term.related.map((rel) => {
                              const relTerm = TERMS.find(t => t.term === rel);
                              if (!relTerm) return (
                                <span key={rel} className="text-xs px-2.5 py-1 rounded-lg border" style={{ background: "#faf8f4", borderColor: "#e8e2d8", color: "#c0c8be" }}>
                                  {rel}
                                </span>
                              );
                              return (
                                <button
                                  key={rel}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSearch(""); setActiveCategory("all"); setExpandedTerm(rel);
                                    requestAnimationFrame(() => { requestAnimationFrame(() => {
                                      const termEl = document.querySelector(`[data-term="${CSS.escape(rel)}"]`);
                                      if (termEl) { window.scrollTo({ top: termEl.getBoundingClientRect().top + window.scrollY - 120, behavior: "smooth" }); }
                                      else { const letterEl = document.getElementById(`letter-${rel[0].toUpperCase()}`); if (letterEl) window.scrollTo({ top: letterEl.getBoundingClientRect().top + window.scrollY - 100, behavior: "smooth" }); }
                                    }); });
                                  }}
                                  className="text-xs px-2.5 py-1 rounded-lg border cursor-pointer transition-all hover:bg-[#e8e2d8]"
                                  style={{ background: "#f0ece4", borderColor: "#e0dbd0", color: "#5a6b5c" }}
                                >
                                  {rel}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Bottom CTA */}
      <div className="mt-12 rounded-xl p-6 flex flex-col md:flex-row items-start md:items-center gap-5 border bg-[color-mix(in_srgb,var(--color-warning)_5%,transparent)] border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]">
        <div className="w-12 h-12 flex items-center justify-center rounded-xl flex-shrink-0 bg-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]">
          <i className="ri-book-open-line text-xl text-[var(--color-warning)]" />
        </div>
        <div className="flex-1">
          <p className="text-base font-bold mb-1 text-stone-800">Ready to go deeper?</p>
          <p className="text-sm leading-relaxed text-stone-500">The Electrical 101 guide explains all these concepts in context — with worked examples and real-world applications.</p>
        </div>
        <Link to="/electrical-basics" className="flex items-center gap-2 text-white text-sm font-semibold px-5 py-2.5 rounded-full transition-colors cursor-pointer whitespace-nowrap flex-shrink-0 bg-[var(--color-success)] hover:bg-[var(--color-success)]">
          Read Electrical 101 <i className="ri-arrow-right-line" />
        </Link>
      </div>

      <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { to: "/electrical-deep-dive", icon: "ri-microscope-line", color: "text-[#f97316]", bg: "bg-[var(--color-warning)]/10", label: "Deep Dive", sub: "Advanced technical reference" },
          { to: "/troubleshooting", icon: "ri-tools-line", color: "text-[var(--color-danger)]", bg: "bg-[color-mix(in_srgb,var(--color-danger)_5%,transparent)]", label: "Troubleshooting", sub: "Diagnose a problem" },
          { to: "/faq", icon: "ri-question-answer-line", color: "text-[var(--color-warning)]", bg: "bg-[color-mix(in_srgb,var(--color-warning)_5%,transparent)]", label: "FAQ", sub: "68+ questions answered" },
          { to: "/community", icon: "ri-discuss-line", color: "text-teal-600", bg: "bg-teal-50", label: "Ask the Community", sub: "Real builder experiences" },
        ].map((item) => (
          <Link key={item.to} to={item.to} className="flex flex-col items-center gap-2.5 bg-white border border-stone-200 hover:border-stone-300 rounded-xl p-4 text-center transition-colors cursor-pointer group">
            <div className={`w-9 h-9 flex items-center justify-center ${item.bg} rounded-xl`}>
              <i className={`${item.icon} ${item.color}`} />
            </div>
            <div>
              <p className="text-xs font-semibold text-stone-700 group-hover:text-stone-900 transition-colors">{item.label}</p>
              <p className="text-[10px] mt-0.5 text-stone-400">{item.sub}</p>
            </div>
          </Link>
        ))}
      </div>

      <div className="mt-6 border-t pt-4" style={{ borderColor: "var(--color-surface-border)" }}>
        <SectionFeedback page="glossary" sectionId="glossary-all" sectionLabel="Glossary" />
      </div>
      <div className="mt-2 flex items-center justify-between">
        <p className="text-xs" style={{ color: "var(--color-ink-faint)" }}>A term missing from the glossary?</p>
        <SuggestContentButton page="glossary" />
      </div>
      <div className="mt-4">
        <ContentFreshness lastUpdated="2025-12-05" reviewedBy="DIY Off-Grid Advisor team" label="Glossary last verified" />
      </div>

      <RelatedTopics currentPage="glossary" />
    </PageShell>
  );
}