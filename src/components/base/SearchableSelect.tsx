import { useState, useRef, useEffect, useCallback } from "react";

interface Option {
  value: string;
  label: string;
  icon?: string;
  sub?: string;
}

interface Props {
  options: Option[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  label?: string;
  accentColor?: string;
  disabled?: boolean;
  className?: string;
}

export default function SearchableSelect({
  options,
  value,
  onChange,
  placeholder = "Select…",
  label,
  accentColor,
  disabled = false,
  className = "",
}: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Use CSS var if no explicit accent passed
  const accent = accentColor ?? "var(--color-learn)";

  const selected = options.find((o) => o.value === value);

  const filtered = query.trim()
    ? options.filter(
        (o) =>
          o.label.toLowerCase().includes(query.toLowerCase()) ||
          (o.sub ?? "").toLowerCase().includes(query.toLowerCase())
      )
    : options;

  const handleOpen = () => {
    if (disabled) return;
    setOpen(true);
    setQuery("");
    setTimeout(() => inputRef.current?.focus(), 50);
  };

  const handleSelect = (opt: Option) => {
    onChange(opt.value);
    setOpen(false);
    setQuery("");
  };

  const handleClickOutside = useCallback((e: MouseEvent) => {
    if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
      setOpen(false);
      setQuery("");
    }
  }, []);

  useEffect(() => {
    if (open) document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open, handleClickOutside]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") { setOpen(false); setQuery(""); }
    };
    if (open) document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [open]);

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      {label && (
        <label className="block text-xs font-semibold mb-1.5 text-ink-muted">{label}</label>
      )}

      {/* Trigger */}
      <button
        type="button"
        onClick={handleOpen}
        disabled={disabled}
        className="w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm text-left transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed bg-surface border border-surface-border text-ink"
        style={{ borderColor: open ? accent : undefined }}
      >
        {selected?.icon && (
          <i className={`${selected.icon} text-sm flex-shrink-0`} style={{ color: accent }} />
        )}
        <span className={`flex-1 min-w-0 truncate ${!selected ? "text-ink-faint" : ""}`}>
          {selected ? selected.label : placeholder}
        </span>
        <i className={`${open ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} text-sm flex-shrink-0 text-ink-faint`} />
      </button>

      {/* Dropdown */}
      {open && (
        <div
          className="absolute z-[200] left-0 right-0 mt-1 rounded-xl overflow-hidden bg-surface border shadow-lg"
          style={{ borderColor: accent + "30", boxShadow: "0 8px 24px color-mix(in srgb, #000 10%, transparent)" }}
        >
          {/* Search input */}
          <div className="p-2 border-b border-surface-border-light">
            <div className="relative">
              <i className="ri-search-line absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-ink-faint" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Type to search…"
                className="w-full pl-7 pr-3 py-1.5 text-xs rounded-lg focus:outline-none bg-surface-subtle border border-surface-border text-ink"
              />
            </div>
          </div>

          <div className="max-h-64 overflow-y-auto overscroll-contain">
            {filtered.length === 0 ? (
              <div className="px-4 py-4 text-xs text-center text-ink-faint">No results found</div>
            ) : (
              filtered.map((opt) => {
                const isSelected = opt.value === value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => handleSelect(opt)}
                    className="w-full flex items-center gap-2.5 px-3 text-left text-sm transition-colors cursor-pointer hover:bg-surface-subtle"
                    style={{
                      minHeight: "44px",
                      paddingTop: "10px",
                      paddingBottom: "10px",
                      background: isSelected ? accent + "10" : undefined,
                      color: isSelected ? accent : undefined,
                    }}
                  >
                    {opt.icon && (
                      <i
                        className={`${opt.icon} text-sm flex-shrink-0`}
                        style={{ color: isSelected ? accent : undefined }}
                      />
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="truncate font-medium">{opt.label}</div>
                      {opt.sub && <div className="text-[10px] truncate text-ink-faint">{opt.sub}</div>}
                    </div>
                    {isSelected && <i className="ri-check-line text-sm flex-shrink-0" style={{ color: accent }} />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
