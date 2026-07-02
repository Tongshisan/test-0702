import { useState, useRef } from "react";
import { useWatt } from "@/contexts/WattContext";
import { usePageHelp } from "@/contexts/PageHelpContext";
import { HelpButton } from "@/components/feature/PageHelpDrawer";

export interface PageContextBarProps {
  icon: string;
  heading: string;
  description: string;
  color: string;
  aiPage: string;
  className?: string;
}

export default function PageContextBar({
  icon,
  heading,
  description,
  color,
  aiPage,
  className = "",
}: PageContextBarProps) {
  const { openWatt } = useWatt();
  const { openDrawer } = usePageHelp();
  const [aiInputValue, setAiInputValue] = useState("");
  const [aiFocused, setAiFocused] = useState(false);
  const aiInputRef = useRef<HTMLInputElement>(null);

  const handleAiSubmit = () => {
    if (!aiInputValue.trim()) return;
    openWatt({ prefill: aiInputValue.trim(), page: aiPage, autoSend: true });
    setAiInputValue("");
    setAiFocused(false);
  };

  return (
    <div className={`border-b border-background-200/70 overflow-hidden ${className}`}>
      <div className="max-w-7xl mx-auto px-4 md:px-6 py-4">
        <div className="flex items-start justify-between gap-4 flex-wrap md:flex-nowrap">
          {/* Left: Icon + Heading + Description (stacked, matching RigTabShell) */}
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <div
              className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0 mt-1"
              style={{ background: `color-mix(in srgb, ${color} 12%, transparent)` }}
            >
              <i className={`${icon} text-lg`} style={{ color: color }} />
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="text-2xl font-black leading-snug" style={{ color: "var(--color-ink)" }}>
                {heading}
              </h2>
              <p className="text-sm leading-relaxed mt-1" style={{ color: "var(--color-ink-muted)" }}>
                {description}
              </p>
            </div>
          </div>

          {/* Right: AI Chat + Help */}
          <div className="flex items-center gap-2 flex-shrink-0 mt-2">
            <div
              className={`flex items-center gap-2 rounded-lg border transition-all overflow-hidden ${aiFocused ? "w-[220px]" : "w-[155px]"}`}
              style={{
                background: aiFocused ? "var(--color-card)" : "var(--color-surface-subtle)",
                borderColor: aiFocused
                  ? `color-mix(in srgb, ${color} 30%, var(--color-surface-border))`
                  : "var(--color-surface-border)",
              }}
            >
              <div className="w-6 h-6 flex items-center justify-center flex-shrink-0 ml-1.5">
                <i className="ri-robot-line text-[10px]" style={{ color }} />
              </div>
              <input
                ref={aiInputRef}
                type="text"
                value={aiInputValue}
                onChange={(e) => setAiInputValue(e.target.value)}
                onFocus={() => setAiFocused(true)}
                onBlur={() => {
                  setTimeout(() => setAiFocused(false), 200);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleAiSubmit();
                }}
                placeholder="Ask Watt..."
                className="flex-1 text-[11px] py-1.5 outline-none bg-transparent min-w-0"
                style={{ color: "var(--color-ink)" }}
              />
              {aiInputValue.trim() && (
                <button
                  onClick={handleAiSubmit}
                  onMouseDown={(e) => e.preventDefault()}
                  className="w-6 h-6 flex items-center justify-center rounded-md flex-shrink-0 mr-1 cursor-pointer transition-all"
                  style={{ background: `color-mix(in srgb, ${color} 10%, transparent)`, color }}
                >
                  <i className="ri-arrow-right-line text-[10px]" />
                </button>
              )}
            </div>

            <HelpButton onClick={openDrawer} color={color} />
          </div>
        </div>
      </div>
    </div>
  );
}