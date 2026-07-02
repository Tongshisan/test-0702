// ── Build Mode Toggle — Assessment vs Planning ────────────────────────────────
// Stored per-build in DB. Follows user across devices.

import { useState, useCallback } from "react";

interface Props {
  mode: "assessment" | "planning";
  onChange: (mode: "assessment" | "planning") => void;
  disabled?: boolean;
}

export default function BuildModeToggle({ mode, onChange, disabled }: Props) {
  const [hovered, setHovered] = useState<"assessment" | "planning" | null>(null);

  const handleToggle = useCallback((newMode: "assessment" | "planning") => {
    if (disabled || newMode === mode) return;
    onChange(newMode);
  }, [disabled, mode, onChange]);

  return (
    <div
      className="inline-flex items-center rounded-full p-1 border"
      style={{ background: "#f5f2ec", borderColor: "#e0dbd0" }}
    >
      <button
        onClick={() => handleToggle("assessment")}
        onMouseEnter={() => setHovered("assessment")}
        onMouseLeave={() => setHovered(null)}
        className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold cursor-pointer whitespace-nowrap transition-all"
        style={mode === "assessment"
          ? { background: "#1c1c1c", color: "#fff" }
          : { background: "transparent", color: hovered === "assessment" ? "#1c1c1c" : "#a0a89e" }
        }
      >
        <i className="ri-search-eye-line text-[10px]" />
        Assessment
      </button>
      <button
        onClick={() => handleToggle("planning")}
        onMouseEnter={() => setHovered("planning")}
        onMouseLeave={() => setHovered(null)}
        className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold cursor-pointer whitespace-nowrap transition-all"
        style={mode === "planning"
          ? { background: "var(--color-learn)", color: "#fff" }
          : { background: "transparent", color: hovered === "planning" ? "#1c1c1c" : "#a0a89e" }
        }
      >
        <i className="ri-compass-3-line text-[10px]" />
        Planning
      </button>
    </div>
  );
}