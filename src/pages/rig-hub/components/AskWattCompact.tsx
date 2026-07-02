import { useState, useRef, useEffect } from "react";
import { useWatt } from "@/contexts/WattContext";
import { OffGridSystem, getDisplayName } from "@/lib/systemData";

/* ── Palette ── */
const P = {
  ink: "var(--color-ink)",
  inkMuted: "var(--color-ink-muted)",
  inkFaint: "var(--color-ink-faint)",
  a: "#b45309",
  aSoft: "rgba(180,83,9,0.06)",
  aText: "#92400e",
  cardBg: "#ffffff",
};

interface Props {
  system: OffGridSystem;
  activeIssuesCount: number;
  hasLoads: boolean;
  hasBattery: boolean;
  hasSolar: boolean;
  hasLocation: boolean;
}

/* ── Compact, contextual suggestions ── */
const SUGGESTION_PILLS = [
  { label: "Full check", icon: "ri-shield-check-line", q: (name: string) => `Walk me through all issues on my ${name} in priority order.` },
  { label: "What next?", icon: "ri-arrow-up-circle-line", q: (name: string) => `What component should I add next to my ${name}?` },
  { label: "Trip ready?", icon: "ri-road-map-line", q: (name: string) => `Is my ${name} ready for a trip?` },
  { label: "Battery life?", icon: "ri-battery-low-line", q: (name: string) => `How long will my battery last with my current loads?` },
  { label: "Size my solar", icon: "ri-sun-line", q: (name: string) => `How much solar do I need for my ${name}?` },
  { label: "Wiring check", icon: "ri-node-tree", q: (name: string) => `Check my ${name}'s wiring for common mistakes.` },
] as const;

/* ═══════════════════════════════════════════════════════════════
   ASK WATT — COMPACT FLOATING CHIP
   Small round avatar + input inline, suggestion pills compact.
   Lives above the main content area, not a full-width band.
   ═══════════════════════════════════════════════════════════════ */
export default function AskWattCompact({
  system,
  activeIssuesCount,
  hasLoads,
  hasBattery,
  hasSolar,
}: Props) {
  const { openWatt } = useWatt();
  const [focused, setFocused] = useState(false);
  const [inputValue, setInputValue] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const displayName = getDisplayName(system);

  const suggestions = SUGGESTION_PILLS.filter((_, i) => {
    if (i === 0 && activeIssuesCount === 0) return false;
    if (i === 2 && !hasBattery) return false;
    if (i === 3 && !hasBattery) return false;
    if (i === 4 && hasSolar) return false;
    if (i === 5 && !hasBattery) return false;
    return true;
  });

  const handleSubmit = () => {
    if (!inputValue.trim()) return;
    openWatt({ prefill: inputValue.trim(), page: "rig-hub", autoSend: true });
    setInputValue("");
    setFocused(false);
  };

  useEffect(() => {
    if (focused && inputRef.current) {
      inputRef.current.focus();
    }
  }, [focused]);

  return (
    <div
      className="rounded-2xl border overflow-hidden transition-all"
      style={{
        background: P.cardBg,
        borderColor: focused ? `${P.a}40` : "#e8e3da",
        boxShadow: focused ? "0 4px 24px rgba(180,83,9,0.08)" : "none",
      }}
    >
      <div className="p-4 md:p-5">
        {/* Compact header with robot avatar */}
        <div className="flex items-center gap-3">
          <div
            className="w-9 h-9 flex items-center justify-center rounded-full flex-shrink-0"
            style={{ background: P.aSoft }}
          >
            <i className="ri-robot-line text-sm" style={{ color: P.aText }} />
          </div>

          {/* Input inline with icon */}
          <div
            className="flex-1 flex items-center gap-2 px-3 py-2 rounded-xl border transition-all min-w-0"
            style={{
              background: focused ? "#fff" : "#faf8f4",
              borderColor: focused ? `${P.a}30` : "#e8e3da",
            }}
          >
            <i className="ri-search-line text-sm flex-shrink-0" style={{ color: P.inkFaint }} />
            <input
              ref={inputRef}
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onFocus={() => setFocused(true)}
              onBlur={() => {
                setTimeout(() => setFocused(false), 200);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleSubmit();
              }}
              placeholder={`Ask Watt about ${displayName}...`}
              className="flex-1 text-sm outline-none bg-transparent min-w-0"
              style={{ color: P.ink }}
            />
            {inputValue.trim() && (
              <button
                onClick={handleSubmit}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold text-white cursor-pointer whitespace-nowrap flex-shrink-0"
                style={{ background: P.a }}
              >
                Ask <i className="ri-arrow-right-line text-[9px]" />
              </button>
            )}
          </div>
        </div>

        {/* Suggestion pills — compact, friendlier */}
        <div className="flex flex-wrap gap-2 mt-3 pl-12">
          {suggestions.map((pill) => (
            <button
              key={pill.label}
              onClick={() => {
                openWatt({
                  prefill: pill.q(displayName),
                  page: "rig-hub",
                });
              }}
              className="flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-semibold border cursor-pointer transition-all whitespace-nowrap"
              style={{
                background: P.aSoft,
                borderColor: `${P.a}20`,
                color: P.aText,
              }}
              onMouseEnter={(e) => {
                (e.currentTarget as HTMLElement).style.background = `${P.a}12`;
                (e.currentTarget as HTMLElement).style.borderColor = `${P.a}35`;
              }}
              onMouseLeave={(e) => {
                (e.currentTarget as HTMLElement).style.background = P.aSoft;
                (e.currentTarget as HTMLElement).style.borderColor = `${P.a}20`;
              }}
            >
              <i className={`${pill.icon} text-[10px]`} />
              {pill.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}