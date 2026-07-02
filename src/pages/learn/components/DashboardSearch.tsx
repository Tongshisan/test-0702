import { useState, useRef, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { LEARN_MODULES } from "@/mocks/learnDashboard";

interface SearchResult {
  id: string;
  to: string;
  label: string;
  sub: string;
  icon: string;
  category: string;
}

const ALL_LEARN_CONTENT: SearchResult[] = [
  ...LEARN_MODULES.map((m) => ({
    id: m.id,
    to: m.to,
    label: m.label,
    sub: m.description,
    icon: m.icon,
    category: m.category,
  })),
  // Sub-sections that exist within pages
  { id: "cable-sizing", to: "/electrical-basics#s1-cable-sizing", label: "Cable Sizing", sub: "How to choose the right cable thickness", icon: "ri-copper-coin-line", category: "fundamentals" },
  { id: "fuse-types", to: "/electrical-basics#s1-fuse-types", label: "Fuse Types", sub: "Blade, ANL, MIDI, and breaker differences", icon: "ri-shield-check-line", category: "fundamentals" },
  { id: "batteries", to: "/electrical-basics#s2-batteries", label: "Batteries", sub: "AGM vs LiFePO4 vs Flooded — which for your build?", icon: "ri-battery-2-charge-line", category: "fundamentals" },
  { id: "mppt-basics", to: "/electrical-basics#s3-mppt", label: "MPPT Controllers", sub: "How charge controllers work and why you need one", icon: "ri-cpu-line", category: "fundamentals" },
  { id: "inverters", to: "/electrical-basics#s4-inverters", label: "Inverters", sub: "Pure sine vs modified sine, sizing, and efficiency", icon: "ri-flashlight-line", category: "fundamentals" },
  { id: "panels", to: "/electrical-basics#s5-panels", label: "Solar Panels", sub: "Mono vs poly, flexible vs rigid, and sizing", icon: "ri-sun-line", category: "fundamentals" },
  { id: "wiring-standards", to: "/electrical-deep-dive#wiring-standards", label: "Wiring Standards", sub: "BS 7671, NEC, AS/NZS — what applies to you", icon: "ri-shield-check-line", category: "reference" },
  { id: "bms-config", to: "/electrical-deep-dive#bms-config", label: "BMS Configuration", sub: "Cell balancing, over-current protection, and settings", icon: "ri-cpu-line", category: "reference" },
  { id: "derating", to: "/electrical-deep-dive#derating", label: "Derating Factors", sub: "Temperature, altitude, and cable run adjustments", icon: "ri-temp-hot-line", category: "reference" },
  { id: "van-wiring", to: "/guides#van-wiring", label: "Van Wiring Basics", sub: "Step-by-step wiring diagram for campervans", icon: "ri-hammer-line", category: "practical" },
  { id: "cabin-install", to: "/guides#cabin-install", label: "Cabin Installation", sub: "Off-grid cabin solar and battery setup", icon: "ri-home-4-line", category: "practical" },
  { id: "marine-setup", to: "/guides#marine-setup", label: "Marine Setup", sub: "Boat electrical with salt-water considerations", icon: "ri-ship-line", category: "practical" },
  { id: "no-charging", to: "/troubleshooting#no-charging", label: "Not Charging", sub: "Solar panels connected but battery not charging", icon: "ri-tools-line", category: "practical" },
  { id: "inverter-fault", to: "/troubleshooting#inverter-fault", label: "Inverter Faults", sub: "Overload, low voltage, and thermal shutdown", icon: "ri-flashlight-line", category: "practical" },
  { id: "bms-error", to: "/troubleshooting#bms-error", label: "BMS Errors", sub: "Understanding BMS fault codes and fixes", icon: "ri-battery-2-charge-line", category: "practical" },
];

export default function DashboardSearch() {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [highlighted, setHighlighted] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  const results = query.length >= 2
    ? ALL_LEARN_CONTENT.filter((item) =>
        item.label.toLowerCase().includes(query.toLowerCase()) ||
        item.sub.toLowerCase().includes(query.toLowerCase()) ||
        item.category.toLowerCase().includes(query.toLowerCase())
      ).slice(0, 6)
    : [];

  const handleSelect = useCallback((result: SearchResult) => {
    setOpen(false);
    setQuery("");
    navigate(result.to);
  }, [navigate]);

  useEffect(() => {
    setHighlighted(0);
  }, [query]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      }
      if (!open) return;
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setHighlighted((h) => Math.min(h + 1, results.length - 1));
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setHighlighted((h) => Math.max(h - 1, 0));
      }
      if (e.key === "Enter" && results[highlighted]) {
        e.preventDefault();
        handleSelect(results[highlighted]);
      }
      if (e.key === "Escape") {
        setOpen(false);
        inputRef.current?.blur();
      }
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [open, results, highlighted, handleSelect]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  return (
    <div ref={containerRef} className="relative">
      <div
        className="flex items-center gap-2 px-4 py-2.5 rounded-xl border transition-all cursor-text"
        style={{
          borderColor: open ? "var(--color-learn-30, rgba(45,106,79,0.3))" : "#e0dbd0",
          background: open ? "white" : "rgba(255,255,255,0.6)",
        }}
        onClick={() => { inputRef.current?.focus(); setOpen(true); }}
      >
        <i className="ri-search-line text-sm text-stone-400" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          placeholder="Search learn content..."
          className="flex-1 bg-transparent text-sm text-stone-700 placeholder:text-stone-400 outline-none min-w-0"
        />
        <kbd className="hidden sm:block text-[9px] rounded px-1.5 py-0.5 text-stone-400 border border-stone-200 bg-stone-50">
          ⌘K
        </kbd>
      </div>

      {open && results.length > 0 && (
        <div
          className="absolute left-0 right-0 top-[calc(100%+6px)] z-50 rounded-xl overflow-hidden border"
          style={{ background: "white", borderColor: "#e0dbd0", boxShadow: "0 8px 32px color-mix(in srgb, #0000.08)" }}
        >
          {results.map((result, i) => (
            <button
              key={result.id}
              onClick={() => handleSelect(result)}
              className="w-full flex items-center gap-3 px-4 py-3 text-left transition-colors cursor-pointer"
              style={{ background: i === highlighted ? "rgba(45,106,79,0.06)" : "transparent" }}
              onMouseEnter={() => setHighlighted(i)}
            >
              <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "rgba(45,106,79,0.08)" }}>
                <i className={`${result.icon} text-sm`} style={{ color: "var(--color-learn)" }} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-stone-700">{result.label}</p>
                <p className="text-[10px] text-stone-400 truncate">{result.sub}</p>
              </div>
              <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-stone-50 text-stone-400 border border-stone-200 flex-shrink-0 capitalize">
                {result.category}
              </span>
            </button>
          ))}
        </div>
      )}

      {open && query.length >= 2 && results.length === 0 && (
        <div
          className="absolute left-0 right-0 top-[calc(100%+6px)] z-50 rounded-xl overflow-hidden border p-4 text-center"
          style={{ background: "white", borderColor: "#e0dbd0" }}
        >
          <p className="text-xs text-stone-400">No results for "{query}"</p>
          <p className="text-[10px] text-stone-300 mt-1">Try "cable", "battery", or "MPPT"</p>
        </div>
      )}
    </div>
  );
}