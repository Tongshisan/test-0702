/**
 * DailyBriefingPanel — Watt Daily Briefing surfaced on Rig Overview
 *
 * Shows: rig-specific alerts, suggestions, task reminders, trip info,
 * and build milestones — all scoped to the active rig.
 */

import { useWattDailyBriefing } from "@/hooks/useWattDailyBriefing";

const P = {
  bg: "var(--color-card)",
  border: "var(--color-surface-border)",
  ink: "var(--color-ink)",
  inkMuted: "var(--color-ink-muted)",
  inkFaint: "var(--color-ink-faint)",
  a: "#b45309",
  aSoft: "rgba(180,83,9,0.06)",
  aText: "#92400e",
  critical: "var(--color-danger)",
  criticalBg: "color-mix(in srgb, var(--color-danger) 6%, transparent)",
  watch: "var(--color-warning)",
  watchBg: "color-mix(in srgb, var(--color-warning) 6%, transparent)",
  ok: "var(--color-success)",
  okBg: "color-mix(in srgb, var(--color-success) 6%, transparent)",
};

const TYPE_CONFIG: Record<string, { bg: string; color: string; icon: string }> = {
  alert: { bg: P.criticalBg, color: P.critical, icon: "ri-error-warning-line" },
  suggestion: { bg: P.watchBg, color: P.watch, icon: "ri-lightbulb-line" },
  task: { bg: `${P.a}08`, color: P.aText, icon: "ri-checkbox-circle-line" },
  info: { bg: "rgba(56,189,248,0.06)", color: "#38bdf8", icon: "ri-information-line" },
  weather: { bg: "rgba(139,92,246,0.06)", color: "#8b5cf6", icon: "ri-sun-cloudy-line" },
};

export default function DailyBriefingPanel() {
  const { items, lastUpdated, dismiss, hasUnread } = useWattDailyBriefing();

  return (
    <div className="rounded-2xl border p-4" style={{ background: P.bg, borderColor: P.border }}>
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${P.a}15` }}>
            <i className="ri-newspaper-line text-xs" style={{ color: P.aText }} />
          </div>
          <div>
            <p className="text-xs font-extrabold" style={{ color: P.ink }}>Daily Briefing</p>
            <p className="text-[9px]" style={{ color: P.inkFaint }}>
              {hasUnread ? `${items.length} items` : "All caught up"} · Updated {new Date(lastUpdated).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}
            </p>
          </div>
        </div>
        {hasUnread && (
          <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: P.a }} />
        )}
      </div>

      {items.length === 0 && (
        <div className="flex flex-col items-center justify-center py-4 text-center">
          <i className="ri-cup-line text-lg mb-1.5" style={{ color: P.ok }} />
          <p className="text-[11px] font-semibold" style={{ color: P.ink }}>You&apos;re all caught up</p>
          <p className="text-[10px]" style={{ color: P.inkMuted }}>No alerts or suggestions right now.</p>
        </div>
      )}

      <div className="flex flex-col gap-2">
        {items.slice(0, 5).map((item) => {
          const cfg = TYPE_CONFIG[item.type] ?? TYPE_CONFIG.info;
          return (
            <div
              key={item.id}
              className="flex items-start gap-2.5 p-2.5 rounded-xl border"
              style={{ background: cfg.bg, borderColor: `${cfg.color}25` }}
            >
              <div className="w-5 h-5 flex items-center justify-center rounded-md flex-shrink-0 mt-0.5" style={{ background: `${cfg.color}12` }}>
                <i className={`${cfg.icon} text-[9px]`} style={{ color: cfg.color }} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <p className="text-[11px] font-bold" style={{ color: P.ink }}>{item.title}</p>
                  <span className="text-[8px] font-black px-1 py-0.5 rounded flex-shrink-0" style={{ background: `${cfg.color}12`, color: cfg.color }}>
                    {item.type.toUpperCase()}
                  </span>
                </div>
                <p className="text-[10px] mt-0.5" style={{ color: P.inkMuted }}>{item.message}</p>
                <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                  {item.link && (
                    <a href={item.link} className="text-[10px] font-bold cursor-pointer whitespace-nowrap" style={{ color: cfg.color }}>
                      {item.linkLabel ?? "Go"} <i className="ri-arrow-right-line text-[9px]" />
                    </a>
                  )}
                  {item.dismissible && (
                    <button
                      onClick={() => dismiss(item.id)}
                      className="text-[9px] cursor-pointer ml-auto"
                      style={{ color: P.inkFaint }}
                    >
                      Dismiss
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {items.length > 5 && (
        <p className="text-[10px] text-center py-1.5" style={{ color: P.inkFaint }}>
          +{items.length - 5} more items
        </p>
      )}
    </div>
  );
}