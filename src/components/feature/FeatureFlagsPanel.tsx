/**
 * FeatureFlagsPanel — Dev/testing panel for viewing and overriding feature flags
 * Shows rollout state, A/B bucket assignment, and localStorage override toggles
 */
import { useState, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import {
  FEATURE_FLAGS,
  isFlagEnabled,
  setFlagOverride,
  clearFlagOverride,
  getAllOverrides,
  clearAllOverrides,
} from "@/lib/featureFlags";

export default function FeatureFlagsPanel({
  accent = "#1a5c3a",
  border = "#e0dbd0",
  text = "#1c2b1e",
  textMuted = "#6b7c6e",
  textFaint = "#a0b0a4",
  cardBg = "#ffffff",
}: {
  accent?: string;
  border?: string;
  text?: string;
  textMuted?: string;
  textFaint?: string;
  cardBg?: string;
}) {
  const { user } = useAuth();
  const userId = user?.id;
  const [overrides, setOverrides] = useState<Record<string, boolean | null>>(() => getAllOverrides());
  const [search, setSearch] = useState("");

  const refreshOverrides = useCallback(() => {
    setOverrides(getAllOverrides());
  }, []);

  const toggleOverride = (key: string) => {
    const current = overrides[key];
    if (current === true) {
      clearFlagOverride(key);
    } else {
      setFlagOverride(key, true);
    }
    refreshOverrides();
  };

  const forceDisable = (key: string) => {
    setFlagOverride(key, false);
    refreshOverrides();
  };

  const handleClearAll = () => {
    clearAllOverrides();
    refreshOverrides();
  };

  const flags = Object.values(FEATURE_FLAGS).filter(
    (f) =>
      search === "" ||
      f.key.toLowerCase().includes(search.toLowerCase()) ||
      f.description.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h3 className="text-lg font-extrabold" style={{ color: text }}>Feature Flags</h3>
          <p className="text-xs mt-0.5" style={{ color: textMuted }}>
            Runtime toggles for rollouts, A/B tests and kill-switches. Overrides apply per-browser.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleClearAll}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap transition-all"
            style={{ border: `1px solid ${border}`, color: textMuted, background: cardBg }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = "var(--color-danger)"; (e.currentTarget as HTMLElement).style.color = "var(--color-danger)"; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = border; (e.currentTarget as HTMLElement).style.color = textMuted; }}
          >
            <i className="ri-delete-bin-line text-xs" />
            Clear All Overrides
          </button>
        </div>
      </div>

      {/* Search */}
      <div className="relative">
        <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-xs" style={{ color: textFaint }} />
        <input
          type="text"
          placeholder="Search flags..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full pl-8 pr-3 py-2 rounded-xl text-xs border outline-none transition-colors"
          style={{ borderColor: border, color: text, background: cardBg }}
          onFocus={(e) => { e.currentTarget.style.borderColor = accent; }}
          onBlur={(e) => { e.currentTarget.style.borderColor = border; }}
        />
      </div>

      {/* Legend */}
      <div className="flex items-center gap-4 flex-wrap text-[10px]" style={{ color: textFaint }}>
        <div className="flex items-center gap-1.5">
          <div className="w-2 h-2 rounded-full" style={{ background: "var(--color-success)" }} />
          <span>Enabled</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-2 h-2 rounded-full" style={{ background: "var(--color-danger)" }} />
          <span>Disabled</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-2 h-2 rounded-full" style={{ background: "var(--color-community)" }} />
          <span>Overridden</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-2 h-2 rounded-full" style={{ background: "var(--color-warning)" }} />
          <span>Dev Only</span>
        </div>
      </div>

      {/* Flags table */}
      <div className="rounded-xl overflow-hidden" style={{ border: `1px solid ${border}` }}>
        <div className="grid grid-cols-12 gap-2 px-4 py-2.5 text-[10px] font-black uppercase tracking-wider" style={{ background: "#f2ede6", borderBottom: `1px solid ${border}`, color: textFaint }}>
          <div className="col-span-3">Flag</div>
          <div className="col-span-4">Description</div>
          <div className="col-span-2">Strategy</div>
          <div className="col-span-1 text-center">State</div>
          <div className="col-span-2 text-right">Override</div>
        </div>
        <div className="divide-y" style={{ borderColor: border }}>
          {flags.map((flag) => {
            const enabled = isFlagEnabled(flag.key, userId);
            const overridden = overrides[flag.key] !== null && overrides[flag.key] !== undefined;
            const overrideVal = overrides[flag.key];

            let statusColor = enabled ? "var(--color-success)" : "var(--color-danger)";
            if (overridden) statusColor = "var(--color-community)";
            if (flag.devOnly) statusColor = "var(--color-warning)";

            return (
              <div
                key={flag.key}
                className="grid grid-cols-12 gap-2 px-4 py-3 items-center"
                style={{ background: cardBg }}
              >
                <div className="col-span-3">
                  <p className="text-xs font-bold" style={{ color: text }}>{flag.key}</p>
                  {overridden && (
                    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "#a78bfa12", color: "var(--color-community)", border: "1px solid #a78bfa25" }}>
                      overridden
                    </span>
                  )}
                </div>
                <div className="col-span-4">
                  <p className="text-xs leading-relaxed" style={{ color: textMuted }}>{flag.description}</p>
                </div>
                <div className="col-span-2">
                  {flag.rolloutPercent !== null && flag.rolloutPercent !== undefined ? (
                    <span className="text-[10px] font-bold px-2 py-1 rounded-lg inline-block" style={{ background: `${accent}10`, color: accent }}>
                      {flag.rolloutPercent}% rollout
                    </span>
                  ) : flag.abBucket ? (
                    <span className="text-[10px] font-bold px-2 py-1 rounded-lg inline-block" style={{ background: "#a78bfa10", color: "var(--color-community)" }}>
                      A/B: {flag.abBucket}
                    </span>
                  ) : flag.devOnly ? (
                    <span className="text-[10px] font-bold px-2 py-1 rounded-lg inline-block" style={{ background: "#f9731610", color: "var(--color-warning)" }}>
                      Dev only
                    </span>
                  ) : (
                    <span className="text-[10px] font-bold px-2 py-1 rounded-lg inline-block" style={{ background: "#e0dbd0", color: textFaint }}>
                      Boolean
                    </span>
                  )}
                </div>
                <div className="col-span-1 flex justify-center">
                  <div
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ background: statusColor }}
                    title={enabled ? "Enabled" : "Disabled"}
                  />
                </div>
                <div className="col-span-2 flex items-center justify-end gap-2">
                  {overrideVal === true ? (
                    <button
                      onClick={() => toggleOverride(flag.key)}
                      className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap"
                      style={{ background: "#a78bfa12", color: "var(--color-community)", border: "1px solid #a78bfa25" }}
                    >
                      <i className="ri-toggle-fill text-xs" />
                      ON
                    </button>
                  ) : overrideVal === false ? (
                    <button
                      onClick={() => toggleOverride(flag.key)}
                      className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap"
                      style={{ background: "#ef444412", color: "var(--color-danger)", border: "1px solid #ef444425" }}
                    >
                      <i className="ri-toggle-line text-xs" />
                      OFF
                    </button>
                  ) : (
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => toggleOverride(flag.key)}
                        className="flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap transition-colors"
                        style={{ background: "#22c55e10", color: "var(--color-success)", border: "1px solid #22c55e20" }}
                        onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "#22c55e20"; }}
                        onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "#22c55e10"; }}
                      >
                        <i className="ri-toggle-fill text-xs" />
                        Force ON
                      </button>
                      <button
                        onClick={() => forceDisable(flag.key)}
                        className="flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap transition-colors"
                        style={{ background: "#ef444410", color: "var(--color-danger)", border: "1px solid #ef444420" }}
                        onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "#ef444420"; }}
                        onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "#ef444410"; }}
                      >
                        <i className="ri-toggle-line text-xs" />
                        OFF
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {flags.length === 0 && (
        <div className="text-center py-8">
          <p className="text-sm" style={{ color: textMuted }}>No flags match "{search}"</p>
        </div>
      )}
    </div>
  );
}