import { useNavigate } from "react-router-dom";
import {
  OffGridSystem,
  SYSTEM_TYPE_META,
} from "@/lib/systemData";
import { formatWh } from "@/lib/formatWh";

/* ── Palette ── */
const P = {
  ink: "var(--color-ink)",
  inkMuted: "var(--color-ink-muted)",
  inkFaint: "var(--color-ink-faint)",
  ok: "var(--color-success)",
  critical: "var(--color-danger)",
  amber: "var(--color-warning)",
  cardBg: "var(--color-card)",
};

interface StatusSegment {
  label: string;
  value: string;
  icon: string;
  status: "ok" | "warn" | "critical" | "empty";
  onClick: () => void;
}

interface Props {
  system: OffGridSystem;
  healthScore: number;
  totalAh: number;
  totalSolarW: number;
  dailyWh: number;
  loadsCount: number;
  activeIssuesCount: number;
  criticalIssuesCount: number;
  locationName: string | null;
}

/* ═══════════════════════════════════════════════════════════════
   STATUS BAR BAND — Thin clickable strip below Rig Pulse.
   Segments tint amber/red if attention needed. Divided by
   subtle vertical rules.
   ═══════════════════════════════════════════════════════════════ */
export default function StatusBarBand({
  system,
  healthScore,
  totalAh,
  totalSolarW,
  dailyWh,
  loadsCount,
  activeIssuesCount,
  criticalIssuesCount,
  locationName,
}: Props) {
  const navigate = useNavigate();
  const meta = SYSTEM_TYPE_META[system.type];

  const segments: StatusSegment[] = [
    {
      label: "Health",
      value: healthScore > 0 ? `${healthScore}` : "Untracked",
      icon: "ri-heart-pulse-line",
      status: healthScore >= 80 ? "ok" : healthScore >= 60 ? "warn" : healthScore > 0 ? "critical" : "empty",
      onClick: () => navigate(`/rigs/${system.id}?tab=overview`),
    },
    {
      label: "Battery",
      value: totalAh > 0 ? `${totalAh}Ah` : "Not set",
      icon: "ri-battery-2-charge-line",
      status: totalAh > 0 ? "ok" : "empty",
      onClick: () => navigate(`/rigs/${system.id}?tab=overview`),
    },
    {
      label: "Solar",
      value: totalSolarW > 0 ? `${totalSolarW}W` : "Not set",
      icon: "ri-sun-line",
      status: totalSolarW > 0 ? "ok" : "empty",
      onClick: () => navigate(`/rigs/${system.id}?tab=overview`),
    },
    {
      label: "Load",
      value: dailyWh > 0 ? formatWh(dailyWh) : "Not set",
      icon: "ri-plug-2-line",
      status: dailyWh > 0 ? "ok" : "empty",
      onClick: () => navigate(`/rigs/${system.id}?tab=loads`),
    },
    {
      label: "Issues",
      value: activeIssuesCount > 0 ? `${activeIssuesCount}` : "All clear",
      icon: "ri-error-warning-line",
      status: criticalIssuesCount > 0 ? "critical" : activeIssuesCount > 0 ? "warn" : "ok",
      onClick: () => navigate(`/rigs/${system.id}?tab=overview`),
    },
    {
      label: "Location",
      value: locationName ?? "Not set",
      icon: "ri-map-pin-line",
      status: locationName ? "ok" : "empty",
      onClick: () => navigate(`/rigs/${system.id}?tab=location`),
    },
  ];

  const statusColor = (status: StatusSegment["status"]) => {
    switch (status) {
      case "ok":
        return P.ok;
      case "warn":
        return P.amber;
      case "critical":
        return P.critical;
      case "empty":
      default:
        return "#c0c8be";
    }
  };

  const statusBg = (status: StatusSegment["status"]) => {
    switch (status) {
      case "ok":
        return "color-mix(in srgb, var(--color-success) 6%, transparent)";
      case "warn":
        return "color-mix(in srgb, var(--color-warning) 6%, transparent)";
      case "critical":
        return "color-mix(in srgb, var(--color-danger) 6%, transparent)";
      case "empty":
      default:
        return "transparent";
    }
  };

  return (
    <div
      className="rounded-xl border overflow-hidden"
      style={{ background: P.cardBg, borderColor: "var(--color-surface-border)" }}
    >
      <div className="flex items-stretch overflow-x-auto">
        {segments.map((seg, i) => (
          <button
            key={seg.label}
            onClick={seg.onClick}
            className="flex items-center gap-2 px-4 md:px-5 py-3 md:py-3.5 flex-1 min-w-[120px] cursor-pointer transition-all hover:bg-black/[0.01] text-left whitespace-nowrap"
            style={{
              background: statusBg(seg.status),
              borderRight: i < segments.length - 1 ? "1px solid var(--color-surface-border)" : "none",
            }}
          >
            <i className={`${seg.icon} text-xs flex-shrink-0`} style={{ color: statusColor(seg.status) }} />
            <div className="min-w-0">
              <p className="text-[9px] font-black uppercase tracking-widest" style={{ color: P.inkFaint }}>
                {seg.label}
              </p>
              <p
                className="text-xs font-bold truncate"
                style={{ color: seg.status === "empty" ? P.inkFaint : P.ink }}
              >
                {seg.value}
              </p>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}