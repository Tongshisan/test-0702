import { useWatt } from "@/contexts/WattContext";
import { getDisplayName } from "@/lib/systemData";
import type { OffGridSystem } from "@/lib/systemData";

interface Prompt {
  icon: string;
  label: string;
  question: string;
}

interface Props {
  system: OffGridSystem;
  prompts: Prompt[];
  /** Optional season override for season-specific questions */
  season?: string;
  /** Optional context label override for the section title (e.g. "Ask Watt about your loads") */
  contextLabel?: string;
}

export default function AskWattTabSection({ system, prompts, season, contextLabel }: Props) {
  const { openWatt } = useWatt();
  const displayName = getDisplayName(system);
  const title = contextLabel ?? (season ? `Ask Watt in ${season}` : "Ask Watt");

  return (
    <div
      className="rounded-2xl border p-4"
      style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
    >
      <div className="flex items-center gap-2 mb-3">
        <div
          className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0"
          style={{ background: "color-mix(in srgb, var(--color-build) 10%, transparent)" }}
        >
          <i className="ri-robot-line text-xs" style={{ color: "var(--color-build)" }} />
        </div>
        <p className="text-xs font-extrabold" style={{ color: "var(--color-ink)" }}>{title}</p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {prompts.map((item) => (
          <button
            key={item.label}
            onClick={() => openWatt({ prefill: item.question.replace(/\{name\}/g, displayName).replace(/\{season\}/g, season ?? "this season"), page: "rig-hub" })}
            className="flex items-center gap-2 p-2.5 rounded-xl border text-left cursor-pointer transition-all"
            style={{
              background: "var(--color-surface-subtle)",
              borderColor: "var(--color-surface-border)",
            }}
            onMouseEnter={(e) => {
              (e.currentTarget as HTMLElement).style.background = "color-mix(in srgb, var(--color-build) 5%, var(--color-surface-subtle))";
              (e.currentTarget as HTMLElement).style.borderColor = "color-mix(in srgb, var(--color-build) 25%, var(--color-surface-border))";
            }}
            onMouseLeave={(e) => {
              (e.currentTarget as HTMLElement).style.background = "var(--color-surface-subtle)";
              (e.currentTarget as HTMLElement).style.borderColor = "var(--color-surface-border)";
            }}
          >
            <i className={`${item.icon} text-xs flex-shrink-0`} style={{ color: "var(--color-build)" }} />
            <p className="text-[11px] font-semibold leading-snug" style={{ color: "var(--color-ink)" }}>
              {item.label}
            </p>
          </button>
        ))}
      </div>
    </div>
  );
}