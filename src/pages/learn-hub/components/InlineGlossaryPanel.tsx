import { useState } from "react";
import { Link } from "react-router-dom";
import { TERMS, CATEGORIES, CATEGORY_COLORS, CATEGORY_BG } from "@/pages/glossary/glossaryData";

interface InlineGlossaryPanelProps {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  expandedTerm: string | null;
  onExpandTerm: (term: string | null) => void;
}

export default function InlineGlossaryPanel({
  searchQuery,
  onSearchChange,
  expandedTerm,
  onExpandTerm,
}: InlineGlossaryPanelProps) {
  const [activeCategory, setActiveCategory] = useState("all");
  const [copiedTerm, setCopiedTerm] = useState<string | null>(null);

  const filtered = TERMS.filter((t) => {
    const matchCat = activeCategory === "all" || t.category === activeCategory;
    const q = searchQuery.toLowerCase();
    const matchSearch = !q || t.term.toLowerCase().includes(q) || t.def.toLowerCase().includes(q);
    return matchCat && matchSearch;
  });

  const grouped = filtered.reduce<Record<string, typeof TERMS>>((acc, term) => {
    const letter = term.term[0].toUpperCase();
    if (!acc[letter]) acc[letter] = [];
    acc[letter].push(term);
    return acc;
  }, {});
  const letters = Object.keys(grouped).sort();

  const handleCopy = (term: string, def: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const text = `${term}: ${def}`;
    navigator.clipboard.writeText(text).catch(() => {
      const el = document.createElement("textarea");
      el.value = text;
      document.body.appendChild(el);
      el.select();
      document.execCommand("copy");
      document.body.removeChild(el);
    });
    setCopiedTerm(term);
    setTimeout(() => setCopiedTerm(null), 2000);
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Header row */}
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-bold" style={{ color: "#1c2b1e" }}>Glossary</p>
          <p className="text-[10px]" style={{ color: "#a0b0a4" }}>{TERMS.length}+ terms — every abbreviation and piece of jargon</p>
        </div>
        <Link to="/glossary"
          className="flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full border cursor-pointer whitespace-nowrap transition-all"
          style={{ background: "rgba(45,106,79,0.06)", borderColor: "rgba(45,106,79,0.2)", color: "var(--color-learn)" }}>
          <i className="ri-external-link-line text-[10px]" />
          Full Glossary
        </Link>
      </div>

      {/* Search */}
      <div className="relative">
        <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-sm" style={{ color: "#a0b0a4" }} />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search terms — e.g. MPPT, SoC, Class T..."
          className="w-full pl-9 pr-4 py-3 rounded-xl text-sm focus:outline-none"
          style={{ background: "#fff", border: "1px solid #e0dbd0", color: "#1c2b1e" }}
        />
        {searchQuery && (
          <button onClick={() => onSearchChange("")}
            className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer"
            style={{ color: "#a0b0a4" }}>
            <i className="ri-close-line text-sm" />
          </button>
        )}
      </div>

      {/* Category filter pills */}
      <div className="flex flex-wrap gap-1.5">
        <button
          onClick={() => setActiveCategory("all")}
          className="px-3 py-1 rounded-full text-[10px] font-bold border transition-all cursor-pointer whitespace-nowrap"
          style={activeCategory === "all"
            ? { background: "var(--color-learn)", color: "#fff", borderColor: "var(--color-learn)" }
            : { background: "#fff", color: "#6b7c6e", borderColor: "#e0dbd0" }}>
          All ({TERMS.length})
        </button>
        {CATEGORIES.filter(c => c.id !== "all").map((cat) => (
          <button key={cat.id}
            onClick={() => setActiveCategory(cat.id)}
            className="flex items-center gap-1 px-3 py-1 rounded-full text-[10px] font-bold border transition-all cursor-pointer whitespace-nowrap"
            style={activeCategory === cat.id
              ? { background: "var(--color-learn)", color: "#fff", borderColor: "var(--color-learn)" }
              : { background: "#fff", color: "#6b7c6e", borderColor: "#e0dbd0" }}>
            <i className={`${cat.icon} text-[9px]`} />
            {cat.label}
          </button>
        ))}
      </div>

      {/* Stats row */}
      <div className="flex items-center justify-between py-2 border-b" style={{ borderColor: "#e0dbd0" }}>
        <p className="text-xs" style={{ color: "#a0b0a4" }}>
          <span className="font-bold" style={{ color: "#1c2b1e" }}>{filtered.length}</span> term{filtered.length !== 1 ? "s" : ""}
          {activeCategory !== "all" && ` in ${CATEGORIES.find(c => c.id === activeCategory)?.label}`}
          {searchQuery && ` matching "${searchQuery}"`}
        </p>
        {(searchQuery || activeCategory !== "all") && (
          <button onClick={() => { onSearchChange(""); setActiveCategory("all"); }}
            className="text-[10px] font-semibold cursor-pointer" style={{ color: "var(--color-learn)" }}>
            Clear
          </button>
        )}
      </div>

      {/* Alphabet quick-jump */}
      {!searchQuery && letters.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {letters.map((letter) => (
            <button key={letter}
              onClick={() => {
                const el = document.getElementById(`hub-letter-${letter}`);
                if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 130, behavior: "smooth" });
              }}
              className="w-7 h-7 flex items-center justify-center rounded-lg text-[10px] font-bold transition-all cursor-pointer"
              style={{ color: "#7a8a7c", background: "#f0ece4" }}>
              {letter}
            </button>
          ))}
        </div>
      )}

      {/* Terms list */}
      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center rounded-2xl" style={{ border: "1px dashed #e0dbd0" }}>
          <i className="ri-search-line text-3xl mb-3" style={{ color: "#c0c8c2" }} />
          <p className="text-sm font-bold" style={{ color: "#1c2b1e" }}>No terms match your search</p>
          <button onClick={() => { onSearchChange(""); setActiveCategory("all"); }}
            className="mt-3 text-xs font-semibold cursor-pointer" style={{ color: "var(--color-learn)" }}>
            Clear filters
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {letters.map((letter) => (
            <div key={letter} id={`hub-letter-${letter}`}>
              {/* Letter divider */}
              <div className="flex items-center gap-3 mb-3">
                <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0 border bg-[color-mix(in_srgb,var(--color-warning)_10%,transparent)] border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]">
                  <span className="text-sm font-black text-[var(--color-warning)]">{letter}</span>
                </div>
                <div className="flex-1 h-px" style={{ background: "#e0dbd0" }} />
                <span className="text-[10px]" style={{ color: "#a0a89e" }}>{grouped[letter].length}</span>
              </div>

              <div className="space-y-1.5">
                {grouped[letter].map((term) => {
                  const isExpanded = expandedTerm === term.term;
                  const catColor = CATEGORY_COLORS[term.category] ?? "text-stone-500";
                  const catBg = CATEGORY_BG[term.category] ?? "bg-stone-100 border-stone-200";

                  return (
                    <div key={term.term} data-hub-term={term.term}
                      className="bg-white border rounded-xl overflow-hidden transition-all group"
                      style={{ borderColor: isExpanded ? "rgba(249,115,22,0.3)" : "#e0dbd0" }}>
                      <button
                        onClick={() => onExpandTerm(isExpanded ? null : term.term)}
                        className="w-full flex items-start gap-3 px-4 py-3.5 text-left cursor-pointer hover:bg-[#faf8f4] transition-colors"
                      >
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                            <span className="text-sm font-bold" style={{ color: "#1c2b1e" }}>{term.term}</span>
                            <span className={`text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-full border ${catBg} ${catColor}`}>
                              {CATEGORIES.find(c => c.id === term.category)?.label}
                            </span>
                          </div>
                          <p className="text-xs leading-relaxed" style={{ color: isExpanded ? "#5a6b5c" : "#7a8a7c" }}>
                            {isExpanded ? term.def : <span className="line-clamp-2">{term.def}</span>}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 flex-shrink-0 mt-0.5">
                          <button
                            onClick={(e) => handleCopy(term.term, term.def, e)}
                            className="flex items-center gap-1 text-[10px] font-semibold transition-colors cursor-pointer px-2 py-1 rounded-lg opacity-0 group-hover:opacity-100"
                            style={copiedTerm === term.term
                              ? { color: "#16a34a", background: "rgba(34,197,94,0.08)", opacity: 1 }
                              : { color: "#a0a89e" }}
                            title="Copy definition">
                            <i className={copiedTerm === term.term ? "ri-check-line" : "ri-clipboard-line"} />
                          </button>
                          <div className="w-5 h-5 flex items-center justify-center">
                            <i className={`text-sm transition-transform ${isExpanded ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"}`} style={{ color: "#a0a89e" }} />
                          </div>
                        </div>
                      </button>

                      {/* Expanded: related terms */}
                      {isExpanded && term.related && term.related.length > 0 && (
                        <div className="px-4 pb-4 border-t" style={{ borderColor: "#e0dbd0" }}>
                          <p className="text-[10px] font-semibold uppercase tracking-wider mt-3 mb-2" style={{ color: "#a0a89e" }}>Related Terms</p>
                          <div className="flex flex-wrap gap-2">
                            {term.related.map((rel) => {
                              const relTerm = TERMS.find(t => t.term === rel);
                              if (!relTerm) return (
                                <span key={rel} className="text-xs px-2.5 py-1 rounded-lg border" style={{ background: "#faf8f4", borderColor: "#e8e2d8", color: "#c0c8be" }}>{rel}</span>
                              );
                              return (
                                <button key={rel}
                                  onClick={(e) => { e.stopPropagation(); onExpandTerm(rel); setTimeout(() => { const el = document.querySelector(`[data-hub-term="${CSS.escape(rel)}"]`); if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 130, behavior: "smooth" }); }, 50); }}
                                  className="text-xs px-2.5 py-1 rounded-lg border cursor-pointer transition-all hover:bg-[#e8e2d8]"
                                  style={{ background: "#f0ece4", borderColor: "#e0dbd0", color: "#5a6b5c" }}>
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
      <div className="mt-4 rounded-xl p-4 flex items-center gap-4 border" style={{ background: "rgba(45,106,79,0.03)", borderColor: "rgba(45,106,79,0.15)" }}>
        <div className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "rgba(45,106,79,0.08)" }}>
          <i className="ri-book-open-line text-sm" style={{ color: "var(--color-learn)" }} />
        </div>
        <div className="flex-1">
          <p className="text-xs font-bold" style={{ color: "#1c2b1e" }}>See all {TERMS.length}+ terms with full cross-references</p>
          <p className="text-[10px]" style={{ color: "#a0b0a4" }}>The full glossary page has A-Z navigation and related term linking</p>
        </div>
        <Link to="/glossary"
          className="flex items-center gap-1.5 text-xs font-bold px-3 py-2 rounded-xl text-white cursor-pointer whitespace-nowrap flex-shrink-0"
          style={{ background: "var(--color-learn)" }}>
          Open <i className="ri-arrow-right-line text-[10px]" />
        </Link>
      </div>
    </div>
  );
}
