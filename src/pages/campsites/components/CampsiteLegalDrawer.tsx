import { useState } from "react";

interface CampsiteLegalDrawerProps {
  legalStatus: string;
  maxNightsLimit?: number | null;
  permitRequired?: boolean;
  permitUrl?: string | null;
  bylawSource?: string | null;
  nightRules?: string | null;
  seasonalRestrictions?: string | null;
  councilZone?: string | null;
  legalNotes?: string | null;
  legalLastVerified?: string | null;
}

export default function CampsiteLegalDrawer({
  legalStatus,
  maxNightsLimit,
  permitRequired,
  permitUrl,
  bylawSource,
  nightRules,
  seasonalRestrictions,
  councilZone,
  legalNotes,
  legalLastVerified,
}: CampsiteLegalDrawerProps) {
  const [expanded, setExpanded] = useState(false);

  const statusConfig: Record<string, { label: string; color: string; bg: string; icon: string; desc: string }> = {
    legal: {
      label: "Free & Legal Camping",
      color: "#16a34a",
      bg: "#f0fdf4",
      icon: "ri-check-double-line",
      desc: "This campsite allows free camping without a permit. Always follow Leave No Trace principles.",
    },
    restricted: {
      label: "Restricted Camping",
      color: "#ca8a04",
      bg: "#fefce8",
      icon: "ri-alert-line",
      desc: "Camping is allowed with restrictions. Check local bylaws for time limits and permit requirements.",
    },
    prohibited: {
      label: "Camping Prohibited",
      color: "#dc2626",
      bg: "#fef2f2",
      icon: "ri-close-circle-line",
      desc: "Camping is not permitted at this location. Consider nearby alternatives.",
    },
    unknown: {
      label: "Legal Status Unknown",
      color: "#6b7280",
      bg: "#f9fafb",
      icon: "ri-question-line",
      desc: "We don't have verified legal status for this site. Check with local authorities before camping.",
    },
  };

  const cfg = statusConfig[legalStatus] ?? statusConfig.unknown;

  return (
    <div className="rounded-xl border overflow-hidden" style={{ borderColor: "var(--color-border)", background: "var(--color-card)" }}>
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center gap-3 px-4 py-3 text-left cursor-pointer"
      >
        <div
          className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0"
          style={{ background: cfg.bg }}
        >
          <i className={`${cfg.icon} text-sm`} style={{ color: cfg.color }} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-bold" style={{ color: cfg.color }}>{cfg.label}</p>
          <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>{cfg.desc}</p>
        </div>
        <i className={`ri-arrow-down-s-line text-xs transition-transform ${expanded ? "rotate-180" : ""}`} style={{ color: "var(--color-ink-faint)" }} />
      </button>

      {expanded && (
        <div className="px-4 pb-4 pt-1 border-t" style={{ borderColor: "var(--color-border-light)" }}>
          <div className="grid grid-cols-2 gap-2 mt-2">
            {maxNightsLimit !== undefined && maxNightsLimit !== null && (
              <div className="p-2.5 rounded-lg" style={{ background: "var(--color-surface)" }}>
                <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Max Nights</p>
                <p className="text-sm font-black" style={{ color: "var(--color-ink)" }}>{maxNightsLimit} nights</p>
              </div>
            )}
            {permitRequired !== undefined && (
              <div className="p-2.5 rounded-lg" style={{ background: "var(--color-surface)" }}>
                <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Permit</p>
                <p className="text-sm font-black" style={{ color: permitRequired ? "#dc2626" : "#16a34a" }}>
                  {permitRequired ? "Required" : "Not Required"}
                </p>
              </div>
            )}
            {councilZone && (
              <div className="p-2.5 rounded-lg" style={{ background: "var(--color-surface)" }}>
                <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Zone</p>
                <p className="text-sm font-black" style={{ color: "var(--color-ink)" }}>{councilZone}</p>
              </div>
            )}
            {legalLastVerified && (
              <div className="p-2.5 rounded-lg" style={{ background: "var(--color-surface)" }}>
                <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Verified</p>
                <p className="text-sm font-black" style={{ color: "var(--color-ink)" }}>
                  {new Date(legalLastVerified).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" })}
                </p>
              </div>
            )}
          </div>

          {nightRules && (
            <div className="mt-3 p-3 rounded-lg" style={{ background: "var(--color-surface)" }}>
              <p className="text-[9px] font-bold uppercase tracking-wider mb-1" style={{ color: "var(--color-ink-faint)" }}>Night Rules</p>
              <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{nightRules}</p>
            </div>
          )}

          {seasonalRestrictions && (
            <div className="mt-2 p-3 rounded-lg" style={{ background: "var(--color-surface)" }}>
              <p className="text-[9px] font-bold uppercase tracking-wider mb-1" style={{ color: "var(--color-ink-faint)" }}>Seasonal Restrictions</p>
              <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{seasonalRestrictions}</p>
            </div>
          )}

          {legalNotes && (
            <div className="mt-2 p-3 rounded-lg" style={{ background: "var(--color-surface)" }}>
              <p className="text-[9px] font-bold uppercase tracking-wider mb-1" style={{ color: "var(--color-ink-faint)" }}>Notes</p>
              <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{legalNotes}</p>
            </div>
          )}

          {permitUrl && (
            <a
              href={permitUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 inline-flex items-center gap-1.5 text-xs font-bold cursor-pointer whitespace-nowrap"
              style={{ color: "var(--color-learn)" }}
            >
              <i className="ri-external-link-line" />
              Apply for permit
            </a>
          )}

          {bylawSource && (
            <p className="mt-2 text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
              Source: {bylawSource}
            </p>
          )}
        </div>
      )}
    </div>
  );
}