import { useState, useRef, useEffect } from "react";
import { useWatt } from "@/contexts/WattContext";
import {
  OffGridSystem,
  getDisplayName,
} from "@/lib/systemData";

/* ── Palette ── */
const P = {
  ink: "var(--color-ink)",
  inkMuted: "var(--color-ink-muted)",
  inkFaint: "var(--color-ink-faint)",
  a: "var(--color-build)",
  aSoft: "color-mix(in srgb, var(--color-build) 6%, transparent)",
  aText: "var(--color-build)",
  cardBg: "var(--color-card)",
};

interface Props {
  system: OffGridSystem;
  activeIssuesCount: number;
  hasLoads: boolean;
  hasBattery: boolean;
  hasSolar: boolean;
  hasLocation: boolean;
}

const SUGGESTION_PILLS = [
  { label: "Full check", icon: "ri-shield-check-line", q: (name: string) => `Walk me through all issues on my ${name} in priority order.` },
  { label: "What next?", icon: "ri-arrow-up-circle-line", q: (name: string) => `What component should I add next to my ${name}?` },
  { label: "Trip ready?", icon: "ri-road-map-line", q: (name: string) => `Is my ${name} ready for a trip?` },
  { label: "Battery life?", icon: "ri-battery-low-line", q: (name: string) => `How long will my battery last with my current loads?` },
  { label: "Size my solar", icon: "ri-sun-line", q: (name: string) => `How much solar do I need for my ${name}?` },
  { label: "Wiring check", icon: "ri-node-tree", q: (name: string) => `Check my ${name}'s wiring for common mistakes.` },
] as const;

/* ═══════════════════════════════════════════════════════════════
   ASK WATT — CONVERSATIONAL BAND
   Large search-style input with suggestion pills below.
   Expands upward into a chat panel on interaction.
   ═══════════════════════════════════════════════════════════════ */
export default function AskWattBand({
  system,
  activeIssuesCount,
  hasLoads,
  hasBattery,
  hasSolar,
  hasLocation,
}: Props) {
  const { openWatt } = useWatt();
  const [focused, setFocused] = useState(false);
  const [inputValue, setInputValue] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const displayName = getDisplayName(system);

  const suggestions = SUGGESTION_PILLS.filter((_, i) => {
    // Filter contextually relevant suggestions
    if (i === 0 && activeIssuesCount === 0) return false; // "Full check" only if issues exist
    if (i === 2 && !hasBattery) return false; // "Trip ready" needs battery
    if (i === 3 && !hasBattery) return false; // "Battery life" needs battery
    if (i === 4 && hasSolar) return false; // "Size solar" only if no solar
    if (i === 5 && !hasBattery) return false; // "Wiring check" needs some build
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
        borderColor: focused ? "color-mix(in srgb, var(--color-build) 40%, transparent)" : "var(--color-surface-border)",
        boxShadow: focused ? "0 4px 24px color-mix(in srgb, var(--color-build) 8%, transparent)" : "none",
      }}
    >
      <div className="p-4 md:p-5">
        {/* Header */}
        <div className="flex items-center gap-2 mb-3">
          <div
            className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0"
            style={{ background: P.aSoft }}
          >
            <i className="ri-robot-line text-xs" style={{ color: P.aText }} />
          </div>
          <div>
            <p className="text-xs font-extrabold" style={{ color: P.ink }}>Ask Watt</p>
            <p className="text-[10px]" style={{ color: P.inkFaint }}>
              Your off-grid advisor for {displayName}
            </p>
          </div>
        </div>

        {/* Input */}
        <div
          className="flex items-center gap-3 px-4 py-3 rounded-xl border transition-all"
          style={{
            background: focused ? "var(--color-card)" : "var(--color-surface-subtle)",
            borderColor: focused ? "color-mix(in srgb, var(--color-build) 30%, transparent)" : "var(--color-surface-border)",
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
              // Delay to allow pill clicks
              setTimeout(() => setFocused(false), 200);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleSubmit();
            }}
            placeholder={`Ask about ${displayName}...`}
            className="flex-1 text-sm outline-none bg-transparent min-w-0"
            style={{ color: P.ink }}
          />
          {inputValue.trim() && (
            <button
              onClick={handleSubmit}
              className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-[11px] font-bold text-white cursor-pointer whitespace-nowrap flex-shrink-0"
              style={{ background: P.a }}
            >
              Ask <i className="ri-arrow-right-line text-[10px]" />
            </button>
          )}
        </div>

        {/* Suggestion Pills */}
        <div className="flex flex-wrap gap-2 mt-3">
          {suggestions.map((pill) => (
            <button
              key={pill.label}
              onClick={() => {
                openWatt({
                  prefill: pill.q(displayName),
                  page: "rig-hub",
                });
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold border cursor-pointer transition-all whitespace-nowrap"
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