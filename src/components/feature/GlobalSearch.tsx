import { useState, useRef, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { useAnalytics } from "@/hooks/useAnalytics";

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────
interface SearchResult {
  title: string;
  desc: string;
  to: string;
  tag: string;
  relevance?: string;
}

// ── Forest & Earth tokens ─────────────────────────────────────────────────────
const T = {
  accent: "var(--color-learn)",
  bg: "var(--color-surface)",
  cardBg: "var(--color-card)",
  border: "var(--color-surface-border)",
  borderLight: "var(--color-surface-border)",
  text: "var(--color-ink)",
  textMuted: "var(--color-ink-muted)",
  textFaint: "var(--color-ink-faint)",
  amber: "#e8a020",
};

const TAG_COLORS: Record<string, string> = {
  "101":       "bg-[color:color-mix(in_srgb,var(--color-learn)_10%,transparent)] text-[color:var(--color-learn)] border-[color:color-mix(in_srgb,var(--color-learn)_20%,transparent)]",
  "Deep":      "bg-[#e8a020]/10 text-[#e8a020] border-[#e8a020]/20",
  "Guide":     "bg-[color-mix(in_srgb,var(--color-warning)_10%,transparent)] text-[var(--color-warning)] border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]",
  "Fix":       "bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)] text-[var(--color-danger)] border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]",
  "FAQ":       "bg-[var(--color-info)]/10 text-[var(--color-info)] border-[var(--color-info)]/20",
  "Glossary":  "bg-[var(--color-accent)]/10 text-[var(--color-accent)] border-[var(--color-accent)]/20",
  "Buy":       "bg-yellow-500/10 text-yellow-600 border-yellow-500/20",
  "Regs":      "bg-[var(--color-ink-muted)]/10 text-[var(--color-ink-muted)] border-[var(--color-ink-muted)]/20",
  "Tool":      "bg-teal-500/10 text-teal-600 border-teal-500/20",
  "Community": "bg-pink-500/10 text-pink-600 border-pink-500/20",
  "Page":      "bg-[var(--color-ink-faint)]/10 text-[var(--color-ink-faint)] border-[var(--color-ink-faint)]/20",
};

const QUICK_LINKS = [
  { label: "Electrical 101", to: "/electrical-basics", icon: "ri-seedling-line", tag: "101" },
  { label: "Deep Dive", to: "/electrical-deep-dive", icon: "ri-microscope-line", tag: "Deep" },
  { label: "How-To Guides", to: "/guides", icon: "ri-hammer-line", tag: "Guide" },
  { label: "Troubleshooting", to: "/troubleshooting", icon: "ri-tools-line", tag: "Fix" },
  { label: "Cable Checker", to: "/cable-checker", icon: "ri-git-branch-line", tag: "Tool" },
  { label: "Component Wizard", to: "/components", icon: "ri-stack-line", tag: "Tool" },
  { label: "Community Q&A", to: "/community", icon: "ri-question-answer-line", tag: "Community" },
  { label: "FAQ", to: "/faq", icon: "ri-question-answer-line", tag: "FAQ" },
];

// ─────────────────────────────────────────────────────────────────────────────
// GlobalSearch overlay
// ─────────────────────────────────────────────────────────────────────────────
interface GlobalSearchProps {
  open: boolean;
  onClose: () => void;
}

export default function GlobalSearch({ open, onClose }: GlobalSearchProps) {
  const navigate = useNavigate();
  const { trackSearch } = useAnalytics();
  const inputRef = useRef<HTMLInputElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [answer, setAnswer] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 50);
      setQuery("");
      setResults([]);
      setAnswer(null);
      setError(false);
      setActiveIdx(0);
    }
  }, [open]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [onClose]);

  const runSearch = useCallback(async (q: string) => {
    if (q.trim().length < 2) {
      setResults([]);
      setAnswer(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(false);
    try {
      const { data, error: fnErr } = await supabase.functions.invoke("smart-search", {
        body: { query: q, context: "global site search", mode: "standard" },
      });
      if (fnErr) throw fnErr;
      setResults(data?.results ?? []);
      setAnswer(data?.answer ?? null);
    } catch {
      setError(true);
      setResults([]);
      setAnswer(null);
    } finally {
      setLoading(false);
    }
  }, []);

  const handleChange = (val: string) => {
    setQuery(val);
    setActiveIdx(0);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (val.trim().length < 2) {
      setResults([]);
      setAnswer(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    debounceRef.current = setTimeout(() => runSearch(val), 450);
  };

  const handleSelect = (to: string) => {
    trackSearch({ search_term: query, result_count: results.length });
    onClose();
    if (to.startsWith("/")) {
      navigate(to);
    } else {
      window.open(to, "_blank");
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    const list = query.trim().length < 2 ? QUICK_LINKS : results;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIdx((i) => Math.min(i + 1, list.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIdx((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const item = list[activeIdx];
      if (item) handleSelect(item.to);
    }
  };

  if (!open) return null;

  const showQuickLinks = query.trim().length < 2;
  const hasResults = results.length > 0 || answer;

  return (
    <div
      className="fixed inset-0 z-[200] flex items-start justify-center pt-[10vh] px-4"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      {/* Backdrop */}
      <div
        className="absolute inset-0 backdrop-blur-sm"
        style={{ background: "rgba(28,43,30,0.55)" }}
        onClick={onClose}
      />

      {/* Panel */}
      <div
        className="relative w-full max-w-2xl rounded-2xl overflow-hidden"
        style={{ background: T.cardBg, border: `1px solid ${T.border}` }}
      >
        {/* Search input row */}
        <div
          className="flex items-center gap-3 px-5 py-4"
          style={{ borderBottom: `1px solid ${T.border}` }}
        >
          <div className="w-5 h-5 flex items-center justify-center flex-shrink-0">
            {loading ? (
              <i className="ri-loader-4-line text-base animate-spin" style={{ color: T.accent }} />
            ) : (
              <i className="ri-search-line text-base" style={{ color: T.textFaint }} />
            )}
          </div>
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => handleChange(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Search everything — guides, tools, topics, FAQs..."
            className="flex-1 bg-transparent text-base focus:outline-none"
            style={{ color: T.text }}
          />
          <div className="flex items-center gap-2 flex-shrink-0">
            {/* AI badge */}
            <div
              className="hidden sm:flex items-center gap-1 rounded-full px-2 py-0.5"
              style={{ background: `${T.accent}10`, border: `1px solid ${T.accent}20` }}
            >
              <i className="ri-sparkling-line text-[10px]" style={{ color: T.accent }} />
              <span className="text-[9px] font-bold uppercase tracking-wider" style={{ color: T.accent }}>AI</span>
            </div>
            {query ? (
              <button
                onClick={() => handleChange("")}
                className="w-6 h-6 flex items-center justify-center transition-colors cursor-pointer"
                style={{ color: T.textFaint }}
                onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = T.text; }}
                onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = T.textFaint; }}
              >
                <i className="ri-close-line text-sm" />
              </button>
            ) : (
              <kbd
                className="hidden sm:block text-[10px] rounded px-1.5 py-0.5"
                style={{ color: T.textFaint, background: T.bg, border: `1px solid ${T.border}` }}
              >
                ESC
              </kbd>
            )}
          </div>
        </div>

        {/* Body */}
        <div className="max-h-[60vh] overflow-y-auto">

          {/* Quick links */}
          {showQuickLinks && (
            <div className="p-3">
              <p
                className="text-[10px] font-bold uppercase tracking-widest px-2 mb-2"
                style={{ color: T.textFaint }}
              >
                Quick Access
              </p>
              <div className="grid grid-cols-2 gap-1">
                {QUICK_LINKS.map((item, i) => (
                  <button
                    key={item.to}
                    onClick={() => handleSelect(item.to)}
                    className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-colors cursor-pointer"
                    style={{ background: activeIdx === i ? `${T.accent}08` : "transparent" }}
                    onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = `${T.accent}06`; }}
                    onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = activeIdx === i ? `${T.accent}08` : "transparent"; }}
                  >
                    <div
                      className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0"
                      style={{ background: `${T.accent}10` }}
                    >
                      <i className={`${item.icon} text-sm`} style={{ color: T.accent }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate" style={{ color: T.text }}>{item.label}</p>
                    </div>
                    <span
                      className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full border flex-shrink-0 ${TAG_COLORS[item.tag] ?? ""}`}
                    >
                      {item.tag}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Loading */}
          {!showQuickLinks && loading && (
            <div className="px-5 py-8 flex flex-col items-center gap-3">
              <div className="w-8 h-8 flex items-center justify-center">
                <i className="ri-loader-4-line text-xl animate-spin" style={{ color: T.accent }} />
              </div>
              <p className="text-sm" style={{ color: T.textMuted }}>Searching with AI...</p>
            </div>
          )}

          {/* Error */}
          {!showQuickLinks && error && !loading && (
            <div className="px-5 py-6 flex items-center gap-3">
              <div
                className="w-8 h-8 flex items-center justify-center rounded-xl"
                style={{ background: T.bg }}
              >
                <i className="ri-wifi-off-line text-base" style={{ color: T.textFaint }} />
              </div>
              <p className="text-sm" style={{ color: T.textMuted }}>AI search unavailable — try again in a moment</p>
            </div>
          )}

          {/* AI answer */}
          {!loading && answer && (
            <div
              className="px-5 py-4"
              style={{ borderBottom: `1px solid ${T.borderLight}`, background: `${T.accent}05` }}
            >
              <div className="flex items-start gap-3">
                <div className="w-6 h-6 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <i className="ri-sparkling-line text-sm" style={{ color: T.accent }} />
                </div>
                <div>
                  <p
                    className="text-[10px] font-bold uppercase tracking-wider mb-1.5"
                    style={{ color: T.accent }}
                  >
                    Quick Answer
                  </p>
                  <p className="text-sm leading-relaxed" style={{ color: T.textMuted }}>{answer}</p>
                </div>
              </div>
            </div>
          )}

          {/* Results */}
          {!loading && results.length > 0 && (
            <div>
              <div
                className="px-5 py-2.5"
                style={{ borderBottom: `1px solid ${T.borderLight}` }}
              >
                <p className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: T.textFaint }}>
                  {results.length} result{results.length !== 1 ? "s" : ""}
                </p>
              </div>
              {results.map((result, i) => (
                <button
                  key={i}
                  onClick={() => handleSelect(result.to)}
                  className="w-full flex items-start gap-3 px-5 py-3.5 text-left transition-colors cursor-pointer"
                  style={{
                    borderBottom: `1px solid ${T.borderLight}`,
                    background: activeIdx === i ? `${T.accent}06` : "transparent",
                  }}
                  onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = `${T.accent}05`; }}
                  onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = activeIdx === i ? `${T.accent}06` : "transparent"; }}
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                      <span className="text-sm font-semibold leading-snug" style={{ color: T.text }}>{result.title}</span>
                      <span className={`text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-full border flex-shrink-0 ${TAG_COLORS[result.tag] ?? ""}`}>
                        {result.tag}
                      </span>
                    </div>
                    <p className="text-xs leading-relaxed line-clamp-1" style={{ color: T.textFaint }}>{result.desc}</p>
                    {result.relevance && (
                      <p className="text-[10px] mt-0.5 italic" style={{ color: `${T.accent}80` }}>{result.relevance}</p>
                    )}
                  </div>
                  <div className="w-4 h-4 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <i className="ri-arrow-right-line text-xs" style={{ color: T.textFaint }} />
                  </div>
                </button>
              ))}
            </div>
          )}

          {/* No results */}
          {!loading && !error && !showQuickLinks && !hasResults && query.trim().length >= 2 && (
            <div className="px-5 py-10 text-center">
              <div
                className="w-10 h-10 flex items-center justify-center rounded-xl mx-auto mb-3"
                style={{ background: T.bg }}
              >
                <i className="ri-search-line text-lg" style={{ color: T.textFaint }} />
              </div>
              <p className="text-sm mb-1" style={{ color: T.textMuted }}>No results for &ldquo;{query}&rdquo;</p>
              <p className="text-xs" style={{ color: T.textFaint }}>Try different keywords or browse the quick links above</p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div
          className="px-5 py-2.5 flex items-center justify-between"
          style={{ borderTop: `1px solid ${T.border}`, background: T.bg }}
        >
          <div className="flex items-center gap-3">
            {[
              { keys: ["↑", "↓"], label: "navigate" },
              { keys: ["↵"], label: "open" },
              { keys: ["ESC"], label: "close" },
            ].map((group) => (
              <div key={group.label} className="flex items-center gap-1">
                {group.keys.map((k) => (
                  <kbd
                    key={k}
                    className="text-[9px] rounded px-1 py-0.5"
                    style={{ color: T.textFaint, background: "white", border: `1px solid ${T.border}` }}
                  >
                    {k}
                  </kbd>
                ))}
                <span className="text-[10px] ml-0.5" style={{ color: T.textFaint }}>{group.label}</span>
              </div>
            ))}
          </div>
          <div className="flex items-center gap-1">
            <i className="ri-sparkling-line text-[10px]" style={{ color: `${T.accent}50` }} />
            <p className="text-[10px]" style={{ color: T.textFaint }}>Powered by Off-Grid Advisor AI</p>
          </div>
        </div>
      </div>
    </div>
  );
}
