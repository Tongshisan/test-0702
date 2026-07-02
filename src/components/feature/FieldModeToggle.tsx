// ── Field Mode Toggle — Simplified UI for no-signal areas ───────────────
// Phase C: Reduces UI complexity when offline. Shows only essential info.
// Rolls Royce: Elegant toggle, smooth transition, retains all power.

import { useState, useEffect, useCallback } from "react";

interface Props {
  isFieldMode: boolean;
  onToggle: (enabled: boolean) => void;
}

export default function FieldModeToggle({ isFieldMode, onToggle }: Props) {
  const [showTooltip, setShowTooltip] = useState(false);

  const handleToggle = useCallback(() => {
    onToggle(!isFieldMode);
  }, [isFieldMode, onToggle]);

  return (
    <div className="relative">
      <button
        onClick={handleToggle}
        onMouseEnter={() => setShowTooltip(true)}
        onMouseLeave={() => setShowTooltip(false)}
        className="flex items-center gap-2 px-3 py-2 rounded-xl border cursor-pointer transition-all whitespace-nowrap"
        style={{
          background: isFieldMode ? "rgba(249,115,22,0.08)" : "var(--color-card)",
          borderColor: isFieldMode ? "rgba(249,115,22,0.3)" : "var(--color-surface-border)",
        }}
      >
        <div
          className="w-6 h-6 flex items-center justify-center rounded-md transition-all"
          style={{ background: isFieldMode ? "rgba(249,115,22,0.15)" : "var(--color-surface-muted)" }}
        >
          <i
            className={isFieldMode ? "ri-compass-discover-line" : "ri-compass-line"}
            style={{ color: isFieldMode ? "#f97316" : "var(--color-ink-faint)", fontSize: 14 }}
          />
        </div>
        <span
          className="text-xs font-bold transition-colors"
          style={{ color: isFieldMode ? "#f97316" : "var(--color-ink-muted)" }}
        >
          {isFieldMode ? "Field Mode On" : "Field Mode"}
        </span>
        <div
          className="w-8 h-4 rounded-full relative transition-all"
          style={{ background: isFieldMode ? "#f97316" : "var(--color-surface-border)" }}
        >
          <div
            className="absolute top-0.5 w-3 h-3 rounded-full bg-white transition-all"
            style={{ left: isFieldMode ? "calc(100% - 14px)" : "2px" }}
          />
        </div>
      </button>

      {showTooltip && (
        <div className="absolute top-full mt-2 right-0 w-56 rounded-xl border p-3 z-50" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
          <p className="text-[10px] font-bold mb-1" style={{ color: "var(--color-ink)" }}>
            {isFieldMode ? "Field mode is active" : "What is field mode?"}
          </p>
          <p className="text-[9px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
            {isFieldMode
              ? "Simplified interface for offline use. Only essential controls and cached data shown."
              : "Strips down the UI to essentials when you have no signal. Wire guide, BMS data, and critical alerts only."}
          </p>
        </div>
      )}
    </div>
  );
}