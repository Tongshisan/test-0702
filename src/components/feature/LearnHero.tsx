import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { SEARCH_INDEX, TAG_STYLES } from "@/mocks/searchIndex";

export { SEARCH_INDEX };

// ── Inline search bar ─────────────────────────────────────────────────────────
function InlineSearch() {
  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  const results = query.trim().length > 1
    ? SEARCH_INDEX.filter((item) =>
        item.title.toLowerCase().includes(query.toLowerCase()) ||
        item.desc.toLowerCase().includes(query.toLowerCase()) ||
        item.page.toLowerCase().includes(query.toLowerCase())
      ).slice(0, 7)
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
    <div className="relative w-full max-w-xl">
      <div className={`flex items-center gap-2.5 bg-white/20 border rounded-xl px-3.5 py-2.5 transition-all duration-200 ${focused ? "border-white/50 bg-white/25" : "border-white/30"}`}>
        <div className="w-4 h-4 flex items-center justify-center flex-shrink-0">
          <i className="ri-search-line text-white/60 text-sm" />
        </div>
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setTimeout(() => setFocused(false), 150)}
          placeholder="Search all topics, guides & tools..."
          className="flex-1 bg-transparent text-white text-sm placeholder:text-white/50 focus:outline-none"
        />
        {query ? (
          <button onClick={() => setQuery("")} className="w-4 h-4 flex items-center justify-center text-white/50 hover:text-white/80 cursor-pointer flex-shrink-0">
            <i className="ri-close-line text-sm" />
          </button>
        ) : (
          <kbd className="hidden sm:block text-[10px] text-white/40 bg-white/15 border border-white/25 rounded px-1.5 py-0.5 flex-shrink-0">⌘K</kbd>
        )}
      </div>

      {focused && results.length > 0 && (
        <div className="absolute top-full left-0 right-0 mt-1.5 bg-white border border-stone-200 rounded-xl overflow-hidden z-50 shadow-lg">
          {results.map((item, i) => (
            <button
              key={i}
              onMouseDown={() => handleSelect(item.to)}
              className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-stone-50 transition-colors cursor-pointer border-b border-stone-100 last:border-0"
            >
              <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "var(--color-learn-10)" }}>
                <i className={`${item.icon} text-xs`} style={{ color: "var(--color-learn)" }} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-stone-800 truncate">{item.title}</p>
                <p className="text-xs text-stone-400 truncate">{item.page} · {item.desc}</p>
              </div>
              <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full border flex-shrink-0 ${TAG_STYLES[item.tag] ?? "bg-stone-100 text-stone-500 border-stone-200"}`}>
                {item.tag}
              </span>
            </button>
          ))}
        </div>
      )}

      {focused && query.trim().length > 1 && results.length === 0 && (
        <div className="absolute top-full left-0 right-0 mt-1.5 bg-white border border-stone-200 rounded-xl px-4 py-3 z-50 shadow-lg">
          <p className="text-sm text-stone-400 text-center">No results for &quot;{query}&quot;</p>
        </div>
      )}
    </div>
  );
}

// ── LearnHero props ───────────────────────────────────────────────────────────
interface LearnHeroProps {
  /** Badge label and icon — colours now auto-use palette */
  badge: { label: string; icon: string; color?: string; bg?: string; border?: string };
  /** Main heading — can include a <span> for accent colour */
  title: React.ReactNode;
  /** Subtitle paragraph */
  subtitle: string;
  /** Background image URL */
  imageUrl: string;
  /** Stat blocks shown below subtitle — icon, value (number/string), label */
  stats?: { label: string; icon: string; value?: string }[];
  /** Whether to show the inline search bar */
  showSearch?: boolean;
  /** Optional action buttons / CTAs rendered below stats */
  actions?: React.ReactNode;
  /** @deprecated no longer used */
  showProgress?: boolean;
}

export default function LearnHero({
  badge,
  title,
  subtitle,
  imageUrl,
  stats,
  showSearch = false,
  actions,
}: LearnHeroProps) {
  return (
    <section className="relative overflow-hidden">
      {/* Background image */}
      <div className="absolute inset-0">
        <img
          src={imageUrl}
          alt=""
          className="w-full h-full object-cover object-top"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-black/45 to-black/65" />
      </div>

      {/* Content */}
      <div className="relative max-w-5xl mx-auto px-6 pt-20 pb-8 w-full">
        {/* Badge — uses palette variable */}
        <div
          className="inline-flex items-center gap-2 rounded-full px-3 py-1 mb-3 border"
          style={{
            background: "var(--color-learn-10)",
            borderColor: "var(--color-learn-20)",
          }}
        >
          <i className={`${badge.icon} text-xs`} style={{ color: "var(--color-learn)" }} />
          <span className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: "var(--color-learn)" }}>
            {badge.label}
          </span>
        </div>

        {/* Title */}
        <h1 className="text-3xl md:text-4xl font-black text-white mb-2 leading-tight">
          {title}
        </h1>

        {/* Subtitle + search */}
        <div className="flex flex-col md:flex-row md:items-end gap-4 mb-5">
          <p className="text-white/70 text-sm leading-relaxed max-w-xl flex-1">
            {subtitle}
          </p>
          {showSearch && (
            <div className="md:w-80 flex-shrink-0">
              <InlineSearch />
            </div>
          )}
        </div>

        {/* Stat blocks */}
        {stats && stats.length > 0 && (
          <div className="flex flex-wrap gap-3">
            {stats.map((s) => (
              <div key={s.label} className="flex items-center gap-2 bg-white/15 border border-white/25 rounded-full px-4 py-2.5">
                <div className="w-5 h-5 flex items-center justify-center flex-shrink-0">
                  <i className={`${s.icon} text-white text-sm`} />
                </div>
                <span className="text-sm font-semibold text-white whitespace-nowrap">
                  {s.value ? `${s.value} ${s.label}` : s.label}
                </span>
              </div>
            ))}
          </div>
        )}

        {/* Optional actions / CTAs */}
        {actions && (
          <div className="mt-5">
            {actions}
          </div>
        )}
      </div>
    </section>
  );
}
