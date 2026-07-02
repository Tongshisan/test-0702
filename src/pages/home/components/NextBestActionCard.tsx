/**
 * NextBestActionCard — Hero-sized NBA card for the bento dashboard
 * Powered by useNextBestAction hook. Prominent, actionable, with Watt link.
 *
 * NOTE: Urgency alerts (low battery SOC) are handled exclusively by UrgencyBanner
 * at the top of the dashboard. This card NEVER shows urgent overrides — it always
 * shows the next best action for rig completion, not duplicated battery alerts.
 */

import { useNavigate } from "react-router-dom";
import { useWatt } from "@/contexts/WattContext";
import { useNextBestAction } from "@/hooks/useNextBestAction";
import type { RigBriefingState } from "@/hooks/useRigBriefing";

interface Props {
  briefing: RigBriefingState;
}

export default function NextBestActionCard({ briefing }: Props) {
  const navigate = useNavigate();
  const { openWatt } = useWatt();

  const { rig, locationProfile, loadsCount, isMonitoringConnected } = briefing;

  const action = useNextBestAction({
    system: rig,
    locationProfile,
    hasLoads: loadsCount > 0,
    isMonitoringConnected,
  });

  const urgencyBorder = `color-mix(in srgb, ${action.color} 25%, transparent)`;
  const urgencyBg = `color-mix(in srgb, ${action.color} 5%, transparent)`;

  return (
    <div
      className="rounded-2xl overflow-hidden h-full flex flex-col"
      style={{
        background: urgencyBg,
        border: `1px solid ${urgencyBorder}`,
      }}
    >
      {/* Header */}
      <div
        className="px-4 py-3 flex items-center gap-2 border-b"
        style={{ borderColor: "var(--color-surface-border)" }}
      >
        <div
          className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0"
          style={{
            background: `color-mix(in srgb, ${action.color} 15%, transparent)`,
          }}
        >
          <i
            className="ri-sparkling-2-line"
            style={{ color: action.color, fontSize: 12 }}
          />
        </div>
        <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>
          Next Best Action
        </p>
        <div
          className="ml-auto text-[9px] font-bold px-2 py-0.5 rounded-full"
          style={{
            background: `color-mix(in srgb, ${action.color} 15%, transparent)`,
            color: action.color,
          }}
        >
          {Number.isFinite(action.completionPct) ? Math.round(action.completionPct) : 0}% complete
        </div>
      </div>

      {/* Content */}
      <div className="px-4 py-4 flex-1 flex flex-col gap-3">
        <div
          className="w-10 h-10 flex items-center justify-center rounded-xl"
          style={{ background: `color-mix(in srgb, ${action.color} 15%, transparent)` }}
        >
          <i className={action.icon} style={{ color: action.color, fontSize: 20 }} />
        </div>
        <div>
          <p className="text-base font-extrabold leading-tight" style={{ color: "var(--color-ink)" }}>
            {action.headline}
          </p>
          <p className="text-xs mt-1.5 leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
            {action.sub}
          </p>
        </div>

        {/* Progress bar */}
        <div>
          <div className="flex items-center justify-between mb-1">
            <span
              className="text-[9px] font-bold uppercase tracking-wider"
              style={{ color: "var(--color-ink-faint)" }}
            >
              Rig completion
            </span>
            <span className="text-[9px] font-bold" style={{ color: action.color }}>
              {Number.isFinite(action.completionPct) ? Math.round(action.completionPct) : 0}%
            </span>
          </div>
          <div className="h-1.5 rounded-full overflow-hidden" style={{ background: "var(--color-surface-muted)" }}>
            <div
              className="h-full rounded-full transition-all duration-700"
              style={{
                width: `${Number.isFinite(action.completionPct) ? action.completionPct : 0}%`,
                background: action.color,
              }}
            />
          </div>
        </div>

        <div className="flex flex-col gap-2 mt-auto">
          <button
            onClick={() => navigate(action.path)}
            className="flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap"
            style={{ background: action.color, color: "var(--color-card)" }}
          >
            <i className="ri-arrow-right-line" />
            {action.cta}
          </button>
          <button
            onClick={() => openWatt(action.headline)}
            className="flex items-center justify-center gap-2 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap"
            style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)" }}
          >
            <i className="ri-robot-2-line" />
            Ask Watt about this
          </button>
        </div>
      </div>
    </div>
  );
}