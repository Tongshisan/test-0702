import { useMemo } from "react";
import { useWatt } from "@/contexts/WattContext";

interface Props {
  rigName: string;
  runCount: number;
  configuredCount: number;
  systemVoltage: number;
}

export default function CableSizingAssistant({ rigName, runCount, configuredCount, systemVoltage }: Props) {
  const { openWatt } = useWatt();

  const WIRING_PILLS = useMemo(() => [
    {
      icon: "ri-file-list-3-line",
      text: "What cables do I need?",
      q: `Give me a complete breakdown of every cable and fuse I need for my ${systemVoltage}V ${rigName} — include the cable sizes (mm²), fuse types and ratings, and exactly where each fuse should be placed in my system.`,
    },
    {
      icon: "ri-git-branch-line",
      text: "Check my cable sizes",
      q: `Check the cable sizes for all my ${systemVoltage}V runs — are any undersized or flagged?`,
    },
    {
      icon: "ri-ruler-line",
      text: "Long runs?",
      q: `Do any of my ${systemVoltage}V cable runs need upsizing because of length?`,
    },
    {
      icon: "ri-shield-check-line",
      text: "Fuse check",
      q: "Are my fuse sizes right for each run? Check all of them.",
    },
  ] as const, [rigName, systemVoltage]);

  const configPct = runCount > 0 ? Math.round((configuredCount / runCount) * 100) : 0;

  return (
    <div
      className="rounded-2xl border p-4"
      style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
    >
      <div className="flex items-center gap-2 mb-3">
        <div
          className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0"
          style={{ background: "color-mix(in srgb, var(--color-warning) 12%, transparent)" }}
        >
          <i className="ri-robot-line text-xs" style={{ color: "var(--color-warning)" }} />
        </div>
        <div>
          <p className="text-xs font-extrabold" style={{ color: "var(--color-ink)" }}>Wiring Assistant</p>
          {runCount > 0 && (
            <span
              className="text-[9px] font-bold px-1.5 py-0.5 rounded-full"
              style={{
                background: configPct === 100
                  ? "color-mix(in srgb, var(--color-success) 12%, transparent)"
                  : "color-mix(in srgb, var(--color-warning) 12%, transparent)",
                color: configPct === 100 ? "var(--color-success)" : "var(--color-warning)",
              }}
            >
              {configuredCount}/{runCount} sized
            </span>
          )}
        </div>
      </div>
      <p className="text-[10px] leading-relaxed mb-3" style={{ color: "var(--color-ink-muted)" }}>
        Still unsure about your wiring? Ask Watt to double-check your cable sizes, fuse placements, or anything else.
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {WIRING_PILLS.map((pill) => (
          <button
            key={pill.text}
            onClick={() => openWatt({ prefill: pill.q, page: "wiring-guide" })}
            className="flex items-center gap-2 p-2.5 rounded-xl border text-left cursor-pointer transition-all"
            style={{
              background: "var(--color-surface-subtle)",
              borderColor: "var(--color-surface-border)",
            }}
          >
            <i className={`${pill.icon} text-xs flex-shrink-0`} style={{ color: "var(--color-warning)" }} />
            <p className="text-[11px] font-semibold leading-snug" style={{ color: "var(--color-ink)" }}>
              {pill.text}
            </p>
          </button>
        ))}
      </div>
    </div>
  );
}