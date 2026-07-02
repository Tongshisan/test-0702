import { useState, useRef, useEffect } from "react";

interface AdvancedTab {
  id: string;
  label: string;
  icon: string;
  badge?: number;
}

const ADVANCED_TABS: AdvancedTab[] = [
  { id: "hourly", label: "24h Plan", icon: "ri-time-line" },
  { id: "daily", label: "Daily Adjuster", icon: "ri-sun-cloudy-line" },
  { id: "soc", label: "SOC Tracker", icon: "ri-battery-charge-line" },
  { id: "trip", label: "Trip Modes", icon: "ri-route-line" },
  { id: "shedding", label: "Load Shedding", icon: "ri-scissors-line" },
  { id: "versions", label: "Versions", icon: "ri-history-line" },
  { id: "share", label: "Share", icon: "ri-share-line" },
];

interface Props {
  activeTab: string;
  onSelect: (tab: string) => void;
  color: string;
  conflictCount: number;
}

export default function AdvancedTabDropdown({ activeTab, onSelect, color, conflictCount }: Props) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const isAdvancedActive = ADVANCED_TABS.some((t) => t.id === activeTab);
  const activeLabel = ADVANCED_TABS.find((t) => t.id === activeTab)?.label ?? "More";

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className={`flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold transition-all cursor-pointer whitespace-nowrap ${
          isAdvancedActive ? "bg-[var(--color-card)]" : "text-[var(--color-ink-secondary)] hover:text-[var(--color-ink-primary)]"
        }`}
        style={isAdvancedActive ? { color } : {}}
      >
        <div className="w-4 h-4 flex items-center justify-center">
          <i className="ri-apps-line text-sm" />
        </div>
        {activeLabel}
        <i className={`ri-arrow-down-s-line text-xs transition-transform ${open ? "rotate-180" : ""}`} />
        {conflictCount > 0 && activeTab !== "conflicts" && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] flex items-center justify-center rounded-full bg-[var(--color-danger)] text-white text-[10px] font-bold px-1">
            {conflictCount}
          </span>
        )}
      </button>

      {open && (
        <div
          className="absolute top-full right-0 mt-1 z-50 rounded-xl border shadow-lg overflow-hidden min-w-[200px]"
          style={{ background: "#fff", borderColor: "#e0dbd0" }}
        >
          {ADVANCED_TABS.map((tab) => (
            <button
              key={tab.id}
              onClick={() => {
                onSelect(tab.id);
                setOpen(false);
              }}
              className={`flex items-center gap-2.5 w-full px-4 py-2.5 text-left text-sm transition-all cursor-pointer ${
                activeTab === tab.id
                  ? "font-semibold"
                  : "text-[var(--color-ink-secondary)] hover:text-[var(--color-ink-primary)] hover:bg-[var(--color-surface)]"
              }`}
              style={activeTab === tab.id ? { color, background: `${color}08` } : {}}
            >
              <div className="w-4 h-4 flex items-center justify-center">
                <i className={`${tab.icon} text-sm`} />
              </div>
              {tab.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}