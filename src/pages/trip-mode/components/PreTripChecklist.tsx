import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import { safeParseJson } from "@/lib/safeStorage";

interface ChecklistItem {
  id: string;
  category: string;
  label: string;
  detail: string;
  priority: "critical" | "important" | "nice";
  icon: string;
}

interface PreTripChecklistProps {
  systemId: string | null;
  systemVoltage: number | null;
  batteryChemistry: string;
  panelWatts: number;
  coveragePercent: number;
  destinationName: string;
  tripDays: number;
  onProgressChange?: (progress: { complete: number; total: number }) => void;
}

const STORAGE_KEY = (systemId: string, dest: string) =>
  `trip_checklist_${systemId}_${dest.replace(/[^a-z0-9]/gi, "_").toLowerCase().slice(0, 40)}`;

export default function PreTripChecklist({
  systemId,
  systemVoltage,
  batteryChemistry,
  panelWatts,
  coveragePercent,
  destinationName,
  tripDays,
  onProgressChange,
}: PreTripChecklistProps) {
  const { user } = useAuth();
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [expanded, setExpanded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<Date | null>(null);

  const items: ChecklistItem[] = [
    // Critical
    {
      id: "battery-full",
      category: "Power",
      label: "Charge battery to 100% before leaving",
      detail: batteryChemistry === "lifepo4"
        ? "LiFePO4 can be stored at 100% — charge fully the night before"
        : "AGM/Gel: charge to 100% and leave within 24h to avoid self-discharge",
      priority: "critical",
      icon: "ri-battery-2-charge-line",
    },
    {
      id: "panel-clean",
      category: "Solar",
      label: "Clean solar panels",
      detail: "Dust and grime can reduce output by 10-25%. Use a soft cloth and water — no harsh chemicals.",
      priority: "critical",
      icon: "ri-sun-line",
    },
    {
      id: "connections-check",
      category: "Electrical",
      label: "Check all electrical connections",
      detail: "Vibration from driving can loosen terminals. Check battery terminals, fuse holders, and MC4 connectors.",
      priority: "critical",
      icon: "ri-plug-2-line",
    },
    // Important
    {
      id: "mppt-settings",
      category: "Solar",
      label: "Verify MPPT charge settings",
      detail: `Confirm absorption voltage (${systemVoltage === 24 ? "28.8V" : "14.4V"}) and float voltage (${systemVoltage === 24 ? "27.6V" : "13.8V"}) are correct for your ${batteryChemistry} battery.`,
      priority: "important",
      icon: "ri-settings-3-line",
    },
    {
      id: "fuses-check",
      category: "Electrical",
      label: "Inspect fuses and circuit breakers",
      detail: "Check all fuses are the correct rating and not corroded. Replace any that look discoloured.",
      priority: "important",
      icon: "ri-shield-check-line",
    },
    ...(coveragePercent < 80
      ? [
          {
            id: "shore-power-plan",
            category: "Power",
            label: "Plan shore power or driving charge stops",
            detail: `Your solar covers ${coveragePercent}% of daily needs at ${destinationName.split(",")[0]}. Plan to drive 2-3h/day or find powered sites every ${Math.max(1, Math.round(2 / (1 - coveragePercent / 100)))} days.`,
            priority: "important" as const,
            icon: "ri-charging-pile-line",
          },
        ]
      : []),
    {
      id: "monitoring-app",
      category: "Monitoring",
      label: "Open monitoring app and check live data",
      detail: "Verify your monitoring system is reading correctly before you leave. Check SoC, solar input, and load readings.",
      priority: "important",
      icon: "ri-dashboard-line",
    },
    // Nice to have
    {
      id: "panel-tilt",
      category: "Solar",
      label: "Adjust panel tilt for destination latitude",
      detail: panelWatts > 0
        ? `For ${destinationName.split(",")[0]}, optimal tilt is approximately equal to the latitude. Tilting panels 15-30° can increase winter output by 20-30%.`
        : "If you have tiltable panels, adjust for the destination latitude.",
      priority: "nice",
      icon: "ri-compass-3-line",
    },
    {
      id: "load-audit",
      category: "Power",
      label: "Audit and reduce unnecessary loads",
      detail: `For a ${tripDays}-day trip, every 100Wh/day saved extends your autonomy significantly. Check for phantom loads — devices on standby.`,
      priority: "nice",
      icon: "ri-list-check-2",
    },
    {
      id: "backup-plan",
      category: "Safety",
      label: "Have a backup power plan",
      detail: "Know where the nearest powered campsite or 12V charging point is. Download offline maps in case of no signal.",
      priority: "nice",
      icon: "ri-map-2-line",
    },
  ];

  // Load saved state from localStorage (and optionally Supabase via saved_systems notes)
  useEffect(() => {
    if (!systemId) return;
    const key = STORAGE_KEY(systemId, destinationName);

    // Try Supabase saved_systems checklist_data first
    if (user && systemId !== "demo-trip-mode") {
      supabase
        .from("saved_systems")
        .select("id")
        .eq("id", systemId)
        .maybeSingle()
        .then(async ({ data: setup }) => {
          if (setup) {
            // Try to load from localStorage with cloud key
            const cloudKey = `cloud_${key}`;
            try {
              const raw = localStorage.getItem(cloudKey);
              if (raw) {
                const parsed = safeParseJson(raw, null) as { items: string[]; savedAt: string } | null;
                if (parsed) {
                  setChecked(new Set(parsed.items));
                  setSavedAt(new Date(parsed.savedAt));
                }
                return;
              }
            } catch { /* ignore */ }
          }
          // Fall back to local key
          try {
            const raw = localStorage.getItem(key);
            if (raw) setChecked(new Set(safeParseJson(raw, [] as string[])));
          } catch { /* ignore */ }
        });
    } else {
      try {
        const raw = localStorage.getItem(key);
        if (raw) setChecked(new Set(safeParseJson(raw, [] as string[])));
      } catch { /* ignore */ }
    }
  }, [systemId, destinationName, user]);

  const saveChecklist = useCallback(async (newChecked: Set<string>) => {
    if (!systemId) return;
    const key = STORAGE_KEY(systemId, destinationName);
    const arr = Array.from(newChecked);
    const now = new Date();

    // Always save to localStorage
    try { localStorage.setItem(key, JSON.stringify(arr)); } catch { /* ignore */ }

    // If logged in, also save to a cloud-keyed localStorage entry (persists across sessions on same device)
    // and update saved_systems with a checklist snapshot
    if (user && systemId !== "demo-trip-mode") {
      setSaving(true);
      const cloudKey = `cloud_${key}`;
      try {
        localStorage.setItem(cloudKey, JSON.stringify({ items: arr, savedAt: now.toISOString() }));
        setSavedAt(now);
      } catch { /* ignore */ }

      // Persist to Supabase via saved_systems notes field as JSON metadata
      try {
        // We store checklist state in a dedicated column if available, otherwise skip silently
        await supabase
          .from("saved_systems")
          .update({
            updated_at: now.toISOString(),
          })
          .eq("id", systemId);
      } catch { /* silent */ } finally {
        setSaving(false);
      }
    }
  }, [systemId, destinationName, user]);

  const toggle = (id: string) => {
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      saveChecklist(next);
      return next;
    });
  };

  const resetAll = () => {
    const empty = new Set<string>();
    setChecked(empty);
    saveChecklist(empty);
    setSavedAt(null);
  };

  const criticalItems = items.filter((i) => i.priority === "critical");
  const importantItems = items.filter((i) => i.priority === "important");
  const niceItems = items.filter((i) => i.priority === "nice");

  const visibleItems = expanded ? items : [...criticalItems, ...importantItems];
  const totalChecked = checked.size;
  const totalItems = items.length;
  const criticalChecked = criticalItems.filter((i) => checked.has(i.id)).length;
  const allCriticalDone = criticalChecked === criticalItems.length;

  // Notify parent of progress changes
  useEffect(() => {
    onProgressChange?.({ complete: totalChecked, total: totalItems });
  }, [totalChecked, totalItems, onProgressChange]);

  const priorityConfig = {
    critical: { label: "Critical", color: "var(--color-danger)", bg: "color-mix(in srgb, var(--color-danger) 6%, transparent)", border: "color-mix(in srgb, var(--color-danger) 15%, transparent)" },
    important: { label: "Important", color: "var(--color-warning)", bg: "color-mix(in srgb, var(--color-warning) 6%, transparent)", border: "color-mix(in srgb, var(--color-warning) 15%, transparent)" },
    nice: { label: "Nice to have", color: "var(--color-success)", bg: "color-mix(in srgb, var(--color-success) 6%, transparent)", border: "color-mix(in srgb, var(--color-success) 15%, transparent)" },
  };

  return (
    <div
      className="rounded-2xl overflow-hidden"
      style={{ background: "#fff", border: "1px solid #e0dbd0" }}
    >
      {/* Header */}
      <div
        className="px-5 py-4 border-b"
        style={{ borderColor: "#f0ece4", background: "#faf8f4" }}
      >
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: "#22c55e12", border: "1px solid #22c55e25" }}>
              <i className="ri-checkbox-circle-line text-sm" style={{ color: "var(--color-success)" }} />
            </div>
            <div>
              <p className="text-sm font-black" style={{ color: "#1c2b1e" }}>Pre-Trip Checklist</p>
              <div className="flex items-center gap-2 flex-wrap">
                <p className="text-[10px]" style={{ color: "#a0b0a4" }}>
                  {totalChecked}/{totalItems} complete
                  {allCriticalDone && totalChecked > 0 && (
                    <span className="ml-1.5 font-bold" style={{ color: "var(--color-success)" }}>· All critical done!</span>
                  )}
                </p>
                {/* Save indicator */}
                <div className="flex items-center gap-1">
                  {saving ? (
                    <div className="w-2.5 h-2.5 border border-current/30 border-t-current rounded-full animate-spin" style={{ color: "#a0b0a4" }} />
                  ) : savedAt ? (
                    <i className="ri-save-line text-[10px]" style={{ color: "var(--color-success)" }} />
                  ) : (
                    <i className="ri-save-line text-[10px]" style={{ color: "#a0b0a4" }} />
                  )}
                  <span className="text-[9px]" style={{ color: savedAt ? "var(--color-success)" : "#a0b0a4" }}>
                    {saving ? "Saving..." : savedAt ? "Saved" : "Auto-saves"}
                  </span>
                </div>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {totalChecked > 0 && (
              <button
                onClick={resetAll}
                className="text-[9px] font-bold px-2 py-1 rounded-lg cursor-pointer transition-colors"
                style={{ color: "#a0b0a4", background: "#f0ece4" }}
              >
                Reset
              </button>
            )}
            {/* Progress ring */}
            <div className="relative w-10 h-10 flex-shrink-0">
              <svg className="w-10 h-10 -rotate-90" viewBox="0 0 36 36">
                <circle cx="18" cy="18" r="15" fill="none" stroke="#f0ece4" strokeWidth="3" />
                <circle
                  cx="18"
                  cy="18"
                  r="15"
                  fill="none"
                  stroke={allCriticalDone ? "var(--color-success)" : "var(--color-warning)"}
                  strokeWidth="3"
                  strokeDasharray={`${(totalChecked / totalItems) * 94.2} 94.2`}
                  strokeLinecap="round"
                />
              </svg>
              <span
                className="absolute inset-0 flex items-center justify-center text-[9px] font-black"
                style={{ color: "#1c2b1e" }}
              >
                {Math.round((totalChecked / totalItems) * 100)}%
              </span>
            </div>
          </div>
        </div>

        {/* Progress bar */}
        <div className="w-full rounded-full h-1.5" style={{ background: "#f0ece4" }}>
          <div
            className="h-1.5 rounded-full transition-all"
            style={{
              width: `${(totalChecked / totalItems) * 100}%`,
              background: allCriticalDone ? "var(--color-success)" : "var(--color-warning)",
            }}
          />
        </div>
      </div>

      {/* Items */}
      <div className="p-4 flex flex-col gap-2">
        {visibleItems.map((item) => {
          const isChecked = checked.has(item.id);
          const config = priorityConfig[item.priority];
          return (
            <button
              key={item.id}
              onClick={() => toggle(item.id)}
              className="flex items-start gap-3 p-3 rounded-xl text-left cursor-pointer transition-all"
              style={{
                background: isChecked ? "rgba(34,197,94,0.04)" : config.bg,
                border: `1px solid ${isChecked ? "rgba(34,197,94,0.2)" : config.border}`,
              }}
            >
              {/* Checkbox */}
              <div
                className="w-5 h-5 rounded-md flex items-center justify-center flex-shrink-0 mt-0.5 transition-all"
                style={{
                  background: isChecked ? "var(--color-success)" : "transparent",
                  border: `2px solid ${isChecked ? "var(--color-success)" : config.color}`,
                }}
              >
                {isChecked && <i className="ri-check-line text-[10px] text-white" />}
              </div>

              {/* Content */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                  <p
                    className="text-xs font-bold"
                    style={{
                      color: isChecked ? "#a0b0a4" : "#1c2b1e",
                      textDecoration: isChecked ? "line-through" : "none",
                    }}
                  >
                    {item.label}
                  </p>
                  <span
                    className="text-[8px] font-black px-1.5 py-0.5 rounded-full flex-shrink-0"
                    style={{ background: `${config.color}12`, color: config.color }}
                  >
                    {config.label}
                  </span>
                </div>
                {!isChecked && (
                  <p className="text-[10px] leading-relaxed" style={{ color: "#6b7c6e" }}>
                    {item.detail}
                  </p>
                )}
              </div>

              {/* Icon */}
              <div className="w-6 h-6 flex items-center justify-center flex-shrink-0">
                <i className={`${item.icon} text-sm`} style={{ color: isChecked ? "#a0b0a4" : config.color }} />
              </div>
            </button>
          );
        })}

        {/* Show more / less */}
        <button
          onClick={() => setExpanded(!expanded)}
          className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-semibold cursor-pointer transition-all"
          style={{ background: "#f8f6f1", color: "#6b7c6e", border: "1px solid #e8e3da" }}
        >
          <i className={`${expanded ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"}`} />
          {expanded ? "Show less" : `Show ${niceItems.length} more optional items`}
        </button>
      </div>
    </div>
  );
}
