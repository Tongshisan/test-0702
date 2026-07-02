import { useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { SEARCH_INDEX } from "@/components/feature/LearnHero";

export { SEARCH_INDEX };

const TAG_STYLES: Record<string, string> = {
  "101":     "bg-[color-mix(in_srgb,var(--color-success)_20%,transparent)] text-[var(--color-success)] border-[color-mix(in_srgb,var(--color-success)_20%,transparent)]",
  "Deep":    "bg-[var(--color-success)]/10 text-[var(--color-success)] border-[var(--color-success)]/20",
  "Guide":   "bg-[color-mix(in_srgb,var(--color-warning)_20%,transparent)] text-[var(--color-warning)] border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]",
  "Fix":     "bg-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] text-[var(--color-danger)] border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]",
  "FAQ":     "bg-[var(--color-info)]/10 text-[var(--color-info)] border-[var(--color-info)]/20",
  "Glossary":"bg-[var(--color-accent)]/10 text-[var(--color-accent)] border-[var(--color-accent)]/20",
  "Buy":     "bg-yellow-100 text-yellow-700 border-yellow-200",
  "Regs":    "bg-[var(--color-surface-muted)] text-stone-600 border-[var(--color-surface-border)]",
  "Tool":    "bg-teal-100 text-teal-700 border-teal-200",
};

const TAG_LABELS: Record<string, string> = {
  "101":     "101",
  "Deep":    "Deep Dive",
  "Guide":   "Guide",
  "Fix":     "Fix",
  "FAQ":     "FAQ",
  "Glossary":"Glossary",
  "Buy":     "Buy",
  "Regs":    "Regs",
  "Tool":    "Tool",
};

function SearchInput() {
  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  const results = query.trim().length > 1
    ? SEARCH_INDEX.filter((item) =>
        item.title.toLowerCase().includes(query.toLowerCase()) ||
        item.desc.toLowerCase().includes(query.toLowerCase()) ||
        item.page.toLowerCase().includes(query.toLowerCase())
      ).slice(0, 8)
    : [];

  const handleSelect = (to: string) => {
    setQuery("");
    setFocused(false);
    const [path, hash] = to.split("#");
    navigate(path);
    if (hash) {
      setTimeout(() => {
        const el = document.getElementById(hash);
        if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 300);
    }
  };

  return (
    <div className="relative w-full">
      <div className={`flex items-center gap-3 bg-[var(--color-card)] border rounded-xl px-4 py-3 transition-all duration-200 ${focused ? "border-[var(--color-success)]/40 shadow-sm" : "border-[var(--color-surface-border)]"}`}>
        <div className="w-4 h-4 flex items-center justify-center flex-shrink-0">
          <i className="ri-search-line text-[var(--color-ink-faint)] text-base" />
        </div>
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setTimeout(() => setFocused(false), 150)}
          placeholder="Search all topics, guides & tools..."
          className="flex-1 bg-transparent text-[var(--color-ink)] text-sm placeholder:text-[var(--color-ink-faint)] focus:outline-none"
        />
        {query ? (
          <button onClick={() => setQuery("")} className="w-4 h-4 flex items-center justify-center text-[var(--color-ink-faint)] hover:text-[var(--color-ink-muted)] cursor-pointer flex-shrink-0">
            <i className="ri-close-line text-sm" />
          </button>
        ) : (
          <kbd className="hidden sm:block text-[10px] text-[var(--color-ink-faint)] bg-[var(--color-surface-muted)] border border-[var(--color-surface-border)] rounded px-1.5 py-0.5 flex-shrink-0">⌘K</kbd>
        )}
      </div>

      {focused && results.length > 0 && (
        <div className="absolute top-full left-0 right-0 mt-1.5 bg-[var(--color-card)] border border-[var(--color-surface-border)] rounded-xl overflow-hidden z-50 shadow-lg">
          {results.map((item, i) => (
            <button
              key={i}
              onMouseDown={() => handleSelect(item.to)}
              className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-[var(--color-surface)] transition-colors cursor-pointer border-b border-[var(--color-surface-border)] last:border-0"
            >
              <div className="w-7 h-7 flex items-center justify-center bg-[var(--color-success)]/10 rounded-lg flex-shrink-0">
                <i className={`${item.icon} text-[var(--color-success)] text-xs`} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-[var(--color-ink)] truncate">{item.title}</p>
                <p className="text-xs text-[var(--color-ink-faint)] truncate">{item.page} · {item.desc}</p>
              </div>
              <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full border flex-shrink-0 ${TAG_STYLES[item.tag] ?? "bg-[var(--color-surface-muted)] text-stone-500 border-[var(--color-surface-border)]"}`}>
                {TAG_LABELS[item.tag] ?? item.tag}
              </span>
            </button>
          ))}
        </div>
      )}

      {focused && query.trim().length > 1 && results.length === 0 && (
        <div className="absolute top-full left-0 right-0 mt-1.5 bg-[var(--color-card)] border border-[var(--color-surface-border)] rounded-xl px-4 py-3 z-50 shadow-lg">
          <p className="text-sm text-[var(--color-ink-faint)] text-center">No results for &quot;{query}&quot;</p>
        </div>
      )}
    </div>
  );
}

export default function LearnSearchBar() {
  return (
    <div className="bg-[var(--color-surface)]/90 backdrop-blur-sm border-b border-[var(--color-surface-border)] px-6 py-3">
      <div className="max-w-5xl mx-auto">
        <SearchInput />
      </div>
    </div>
  );
}
