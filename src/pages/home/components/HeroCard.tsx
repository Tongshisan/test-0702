import { useState, useRef, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import OnboardingModal from "@/components/feature/OnboardingModal";
import { SEARCH_INDEX, TAG_STYLES } from "@/mocks/searchIndex";
import { tokenise } from "@/lib/smartSearch";
import { usePalette } from "@/hooks/usePalette";

// ── Local fuzzy search against SEARCH_INDEX ───────────────────────────────────
function localSearch(query: string) {
  const tokens = tokenise(query);
  if (tokens.length === 0) return [];

  return SEARCH_INDEX
    .map((item) => {
      const haystack = `${item.title} ${item.desc} ${item.tag} ${item.page}`.toLowerCase();
      let score = 0;
      for (const t of tokens) {
        if (item.title.toLowerCase().includes(t)) score += 3;
        else if (haystack.includes(t)) score += 1;
      }
      return { item, score };
    })
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 7)
    .map(({ item }) => item);
}

export default function HeroCard() {
  const navigate = useNavigate();
  const palette = usePalette();
  const ACCENT = palette.build;
  const [tourOpen, setTourOpen] = useState(false);

  // Search state
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<typeof SEARCH_INDEX>([]);
  const [activeIdx, setActiveIdx] = useState(0);
  const [open, setOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Close dropdown on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const handleChange = useCallback((val: string) => {
    setQuery(val);
    setActiveIdx(0);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (val.trim().length < 2) {
      setResults([]);
      setOpen(false);
      return;
    }
    debounceRef.current = setTimeout(() => {
      const found = localSearch(val);
      setResults(found);
      setOpen(found.length > 0);
    }, 180);
  }, []);

  const handleSelect = (to: string) => {
    setOpen(false);
    setQuery("");
    navigate(to);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!open) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIdx((i) => Math.min(i + 1, results.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIdx((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (results[activeIdx]) handleSelect(results[activeIdx].to);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  };

  return (
    <>
      {/* Overlap card — pulled up into the hero with negative margin */}
      <div className="relative z-30 w-full px-4 md:px-8" style={{ marginTop: "-72px" }}>
        <div
          className="max-w-3xl mx-auto rounded-2xl p-4 text-center"
          style={{
            background: "var(--color-card)",
            border: "1px solid var(--color-border-light)",
          }}
        >
          {/* CTA buttons */}
          <div className="flex flex-col sm:flex-row gap-2.5 justify-center mb-3">
            <button
              onClick={() => navigate("/new-rig")}
              className="inline-flex items-center justify-center gap-2 text-white font-bold text-sm px-6 py-2.5 rounded-lg transition-all cursor-pointer whitespace-nowrap"
              style={{ background: ACCENT }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.opacity = "0.85"; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.opacity = "1"; }}
            >
              <div className="w-4 h-4 flex items-center justify-center">
                <i className="ri-hammer-line" />
              </div>
              Start with Your Rig — 60 sec
            </button>
            <button
              onClick={() => setTourOpen(true)}
              className="inline-flex items-center justify-center gap-2 font-semibold text-sm px-6 py-2.5 rounded-lg transition-all cursor-pointer whitespace-nowrap"
              style={{ background: "var(--color-surface-muted)", border: "1px solid var(--color-border-light)", color: "var(--color-ink)" }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "var(--color-surface)"; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "var(--color-surface-muted)"; }}
            >
              <div className="w-4 h-4 flex items-center justify-center">
                <i className="ri-compass-3-line" style={{ color: ACCENT }} />
              </div>
              Where do I start?
            </button>
          </div>

          {/* Inline search bar with dropdown */}
          <div ref={containerRef} className="relative max-w-lg mx-auto">
            <div
              className="flex items-center gap-3 rounded-xl px-5 py-3.5 transition-all"
              style={{
                background: "#f8f6f1",
                border: `1px solid ${open ? "#a0b8a8" : "#e0dbd0"}`,
              }}
            >
              <div className="w-4 h-4 flex items-center justify-center flex-shrink-0">
                <i className="ri-search-line text-base" style={{ color: "var(--color-ink-faint)" }} />
              </div>
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => handleChange(e.target.value)}
                onKeyDown={handleKeyDown}
                onFocus={() => { if (results.length > 0) setOpen(true); }}
                placeholder="Search guides, tools, topics..."
                className="flex-1 bg-transparent text-sm focus:outline-none"
                style={{ color: "var(--color-ink)" }}
              />
              {query && (
                <button
                  onClick={() => { setQuery(""); setResults([]); setOpen(false); inputRef.current?.focus(); }}
                  className="w-4 h-4 flex items-center justify-center flex-shrink-0 cursor-pointer transition-colors"
                  style={{ color: "var(--color-ink-faint)" }}
                  onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "var(--color-ink-muted)"; }}
                  onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = "var(--color-ink-faint)"; }}
                >
                  <i className="ri-close-line text-sm" />
                </button>
              )}
            </div>

            {/* Dropdown results */}
            {open && results.length > 0 && (
              <div
                className="absolute left-0 right-0 top-full mt-1.5 rounded-xl overflow-hidden z-50"
                style={{ background: "var(--color-card)", border: "1px solid var(--color-border-light)" }}
              >
                {results.map((item, i) => (
                  <button
                    key={item.to}
                    onClick={() => handleSelect(item.to)}
                    className="w-full flex items-center gap-3 px-4 py-3 text-left transition-colors cursor-pointer border-b last:border-0"
                    style={{
                      borderColor: "var(--color-border-light)",
                      background: activeIdx === i ? "var(--color-surface-muted)" : "var(--color-card)",
                    }}
                    onMouseEnter={() => setActiveIdx(i)}
                  >
                    <div
                      className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0"
                      style={{ background: "var(--color-surface)" }}
                    >
                      <i className={`${item.icon} text-xs`} style={{ color: ACCENT }} />
                    </div>
                    <div className="flex-1 min-w-0 text-left">
                      <p className="text-sm font-semibold truncate" style={{ color: "var(--color-ink)" }}>{item.title}</p>
                      <p className="text-xs truncate" style={{ color: "var(--color-ink-faint)" }}>{item.desc}</p>
                    </div>
                    <span
                      className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full border flex-shrink-0 ${TAG_STYLES[item.tag] ?? "bg-white/8 text-white/40 border-white/10"}`}
                    >
                      {item.tag}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <OnboardingModal guestMode={tourOpen} onGuestClose={() => setTourOpen(false)} />
    </>
  );
}
