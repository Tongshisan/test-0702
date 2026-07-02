/**
 * RigHealthcheckTab — A senior analyst's diagnostic dashboard for the rig.
 *
 * Everything you need to bring a rig to peak health:
 *  1. Health score dial with breakdown across 5 lenses
 *  2. Verify-your-defaults checklist (moved from Trip Readiness)
 *  3. Issues requiring attention with fix actions (moved from Trip Readiness)
 *  4. Smart tips panel
 *  5. Inline progress tracking as items are resolved
 */

import { useState, useMemo, useCallback, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useWatt } from "@/contexts/WattContext";
import type { OffGridSystem, LocationProfile } from "@/lib/systemData";
import { SYSTEM_TYPE_META, getDisplayName } from "@/lib/systemData";
import type { RigHubReadinessResult, ReadinessGap } from "@/hooks/useRigReadiness";
import type { SavedLoadProfile } from "@/pages/rig-hub/loads/data";
import type { AtomicInventory } from "@/lib/atomicComponents";
import RigTabShell from "./RigTabShell";
import PageHelpDrawer, { HelpButton } from "@/components/feature/PageHelpDrawer";
import { RIG_HUB_TAB_HELP } from "./RigHubHelpTab";
import RigDefaultsChecklist from "./RigDefaultsChecklist";
import HealthCheckCopilot from "./HealthCheckCopilot";
import { formatWh } from "@/lib/formatWh";
import { systemTotalBatteryAh, systemTotalSolarW } from "@/lib/componentsBridge";

// ── Types ─────────────────────────────────────────────────────────────────────

const SKIP_GAP_IDS = new Set([
  "no-dims", "no-weight", "no-photo", "no-build-status", "no-primary-use", "no-alternator",
  "no-loads", "no-load-profile",
]);

// IDs that relate to cabling, build, or project — not rig-ID concerns
const BUILD_AND_CABLE_GAP_IDS = new Set([
  "completion-gaps",
  "distribution-incomplete",
  "cable_runs",
  "fuse_sizing",
  "busbar",
  "grounding",
  "lvd",
  "no-monitoring",
  "no-monitoring-nonbt",
  "no-battery",
  "no-panels",
  "no-mppt",
  "no-dcdc-vehicle",
  "no-inverter",
  "ac-loads-no-inverter",
  "no-charge-source",
  "mixed-chemistry",
  "lifepo4-no-temp",
  "single-battery",
  "orphaned-solar",
  "controller-no-arrays",
  "voc-risk",
  "solar-undersized",
  "mppt-current-low",
  "default-tilt",
  "default-shade",
  "inverter-undersized",
  "inverter-charger-no-ac",
  "c-rate-exceeded",
  "low-autonomy",
  "no-charging-diversity",
  "distribution-incomplete",
]);

// ── Score ring ─────────────────────────────────────────────────────────────────

function ScoreRing({
  score,
  size = 96,
  stroke = 7,
  color,
  grade,
  label,
}: {
  score: number;
  size?: number;
  stroke?: number;
  color: string;
  grade: string;
  label: string;
}) {
  const r = (size / 2) - stroke;
  const circ = 2 * Math.PI * r;
  const fill = Math.min(score, 100) / 100 * circ;
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-surface-muted)" strokeWidth={stroke} />
          <circle
            cx={size / 2} cy={size / 2} r={r}
            fill="none" stroke={color} strokeWidth={stroke}
            strokeDasharray={`${fill} ${circ}`} strokeLinecap="round"
            style={{ transition: "stroke-dasharray 800ms cubic-bezier(0.4,0,0.2,1)" }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-black tabular-nums" style={{ color }}>{score}</span>
          <span className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>{grade}</span>
        </div>
      </div>
      <p className="text-[10px] font-semibold" style={{ color: "var(--color-ink-muted)" }}>{label}</p>
    </div>
  );
}

// ── Lens score bar ─────────────────────────────────────────────────────────────

function LensBar({
  label,
  icon,
  score,
  color,
  summary,
  onFix,
}: {
  label: string;
  icon: string;
  score: number;
  color: string;
  summary: string;
  onFix?: () => void;
}) {
  const [hovered, setHovered] = useState(false);
  return (
    <div
      className="flex items-center gap-3 p-3 rounded-xl transition-all cursor-default"
      style={{
        background: hovered ? `color-mix(in srgb, ${color} 4%, var(--color-surface-subtle))` : "var(--color-surface-subtle)",
        border: `1px solid ${hovered ? color + "30" : "var(--color-surface-border)"}`,
      }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <div className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: `color-mix(in srgb, ${color} 12%, transparent)` }}>
        <i className={`${icon} text-xs`} style={{ color }} />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>{label}</span>
          <span className="text-[11px] font-black tabular-nums" style={{ color }}>{score}</span>
        </div>
        <div className="h-1.5 rounded-full overflow-hidden" style={{ background: "var(--color-surface-muted)" }}>
          <div
            className="h-full rounded-full transition-all duration-700"
            style={{ width: `${score}%`, background: color }}
          />
        </div>
        <p className="text-[9px] mt-1 truncate" style={{ color: "var(--color-ink-faint)" }}>{summary}</p>
      </div>
      {onFix && score < 80 && (
        <button
          onClick={onFix}
          className="flex items-center gap-1 px-2 py-1 rounded-lg text-[9px] font-bold cursor-pointer whitespace-nowrap transition-all hover:opacity-80 flex-shrink-0"
          style={{ background: `color-mix(in srgb, ${color} 10%, transparent)`, color }}
        >
          Fix <i className="ri-arrow-right-line text-[8px]" />
        </button>
      )}
    </div>
  );
}

// ── Issue card ────────────────────────────────────────────────────────────────

function IssueCard({
  gap,
  onFix,
  onDismiss,
  dismissed,
}: {
  gap: ReadinessGap;
  onFix: () => void;
  onDismiss?: () => void;
  dismissed?: boolean;
}) {
  const isCritical = gap.severity === "critical";
  const color = isCritical ? "var(--color-danger)" : "var(--color-warning)";

  if (dismissed) return null;

  return (
    <div
      className="flex flex-col gap-2.5 p-4 rounded-xl border"
      style={{
        background: `color-mix(in srgb, ${color} 4%, var(--color-surface))`,
        borderColor: `color-mix(in srgb, ${color} 20%, var(--color-surface-border))`,
      }}
    >
      <div className="flex items-start gap-3">
        <div
          className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5"
          style={{ background: `color-mix(in srgb, ${color} 12%, transparent)` }}
        >
          <i className={`${isCritical ? "ri-error-warning-line" : "ri-alert-line"} text-sm`} style={{ color }} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-0.5 flex-wrap">
            <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{gap.title}</p>
            <span
              className="text-[10px] font-black px-2 py-0.5 rounded-full"
              style={{ background: `color-mix(in srgb, ${color} 12%, transparent)`, color }}
            >
              {isCritical ? "CRITICAL" : "IMPORTANT"}
            </span>
            {gap.scoreImpact != null && gap.scoreImpact > 0 && (
              <span
                className="text-[10px] font-black px-2 py-0.5 rounded-full"
                style={{ background: "color-mix(in srgb, var(--color-success) 12%, transparent)", color: "var(--color-success)" }}
              >
                +{gap.scoreImpact} pts
              </span>
            )}
          </div>
          {gap.message && (
            <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{gap.message}</p>
          )}
        </div>
      </div>
      <div className="flex items-center justify-between">
        {onDismiss && (
          <button
            onClick={onDismiss}
            className="text-[9px] font-semibold cursor-pointer transition-all hover:opacity-70"
            style={{ color: "var(--color-ink-faint)" }}
          >
            Dismiss
          </button>
        )}
        <div className="flex-1" />
        <button
          onClick={onFix}
          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-bold text-white cursor-pointer whitespace-nowrap"
          style={{ background: color }}
        >
          {gap.fixLabel ?? "Fix"}
          <i className="ri-arrow-right-line text-[9px]" />
        </button>
      </div>
    </div>
  );
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
const _unused = ["cable_runs", "fuse_sizing"];

// ── Score ring ─────────────────────────────────────────────────────────────────

function StatTile({
  label,
  value,
  sub,
  icon,
  color,
  onClick,
}: {
  label: string;
  value: string;
  sub?: string;
  icon: string;
  color: string;
  onClick?: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="flex flex-col gap-1.5 p-4 rounded-2xl border text-left transition-all group"
      style={{
        background: "var(--color-card)",
        borderColor: "var(--color-surface-border)",
        cursor: onClick ? "pointer" : "default",
      }}
    >
      <div className="flex items-center gap-2">
        <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `color-mix(in srgb, ${color} 12%, transparent)` }}>
          <i className={`${icon} text-xs`} style={{ color }} />
        </div>
        <span className="text-[10px] font-black uppercase tracking-wider flex-1" style={{ color: "var(--color-ink-faint)" }}>{label}</span>
        {onClick && <i className="ri-arrow-right-line text-[9px] opacity-0 group-hover:opacity-60 transition-opacity" style={{ color }} />}
      </div>
      <p className="text-xl font-black tabular-nums" style={{ color: "var(--color-ink)" }}>{value}</p>
      {sub && <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>{sub}</p>}
    </button>
  );
}

// ── Main component ─────────────────────────────────────────────────────────────

interface Props {
  system: OffGridSystem;
  locationProfile: LocationProfile | null;
  loadProfile: SavedLoadProfile | null;
  loadsCount: number;
  dcWh: number;
  acWh: number;
  peakDailyWh?: number;
  readiness: RigHubReadinessResult | null;
  acknowledgedGaps: Set<string>;
  onAcknowledgeGap: (gapId: string) => void;
  onTabChange: (tab: string) => void;
  onOpenLocationWizard: () => void;
  onLogDevice?: (categoryId: string) => void;
  onEditChecklistItem?: (type: string) => void;
  onSystemChanged?: () => void;
  onOpenSmartTips?: () => void;
  smartTipCount?: number;
}

export default function RigHealthcheckTab({
  system,
  locationProfile,
  loadProfile,
  loadsCount,
  dcWh,
  acWh,
  peakDailyWh = 0,
  readiness,
  acknowledgedGaps,
  onAcknowledgeGap,
  onTabChange,
  onOpenLocationWizard,
  onLogDevice,
  onEditChecklistItem,
  onSystemChanged,
  onOpenSmartTips,
  smartTipCount = 0,
}: Props) {
  const { openWatt } = useWatt();
  const navigate = useNavigate();
  const [helpOpen, setHelpOpen] = useState(false);
  const [copilotOpen, setCopilotOpen] = useState(false);

  // Derived values — must come before headerActions which references healthColor
  const healthGrade = readiness?.levelLabel ?? "Not Started";
  const healthScore = readiness?.totalScore ?? 0;
  const healthColor = readiness?.levelColor ?? "var(--color-ink-faint)";

  // Header actions: copilot button + help button side by side
  const headerActions = (
    <div className="flex items-center gap-2">
      <button
        onClick={() => setCopilotOpen(true)}
        className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap transition-all hover:opacity-80"
        style={{ background: "color-mix(in srgb, var(--color-success) 10%, transparent)", color: "var(--color-success)", border: "1px solid color-mix(in srgb, var(--color-success) 25%, var(--color-surface-border))" }}
      >
        <i className="ri-stethoscope-line text-xs" />
        Assistant
      </button>
      <HelpButton onClick={() => setHelpOpen(true)} color={healthColor} />
    </div>
  );

  const meta = SYSTEM_TYPE_META[system.type];
  const displayName = getDisplayName(system);

  // Issues — only rig-ID relevant (exclude cabling / build / project)
  const powerGaps = useMemo(
    () => (readiness?.gaps ?? []).filter((g) => !SKIP_GAP_IDS.has(g.id) && !BUILD_AND_CABLE_GAP_IDS.has(g.id)),
    [readiness?.gaps]
  );
  const activeIssues = useMemo(
    () => powerGaps.filter((g) => g.severity !== "optimise" && !acknowledgedGaps.has(g.id)),
    [powerGaps, acknowledgedGaps]
  );
  const criticalIssues = activeIssues.filter((g) => g.severity === "critical");
  const importantIssues = activeIssues.filter((g) => g.severity === "important");
  const optimiseIssues = powerGaps.filter((g) => g.severity === "optimise" && !acknowledgedGaps.has(g.id));

  const totalAh = systemTotalBatteryAh(system);
  const totalSolarW = systemTotalSolarW(system);
  const dailyWh = dcWh + acWh;

  const ai = (system as Record<string, unknown>).atomicInventory as AtomicInventory | null | undefined;

  const handleFixIssue = useCallback((gap: ReadinessGap) => {
    if (gap.fixPath === "project-hub") { navigate("/project-hub"); return; }
    if (gap.fixPath === "rig") { onTabChange("rig"); return; }
    const isCriticalComponent = gap.severity === "critical" && (
      gap.id.startsWith("no-battery") || gap.id.startsWith("no-inverter") ||
      gap.id.startsWith("no-mppt") || gap.id.startsWith("no-panels")
    );
    if (isCriticalComponent) {
      const catId = gap.id.startsWith("no-battery") ? "power_storage" :
                    gap.id.startsWith("no-inverter") ? "power_conversion" :
                    gap.id.startsWith("no-mppt") ? "solar_charging" : "power_generation";
      onLogDevice?.(catId);
    } else if (gap.id.startsWith("no-location")) {
      onOpenLocationWizard();
    } else if (gap.id.startsWith("no-loads")) {
      onTabChange("loads");
    } else {
      openWatt({
        prefill: `Help me fix this issue on my ${displayName}: "${gap.title}" — ${gap.message ?? ""}`,
        page: "rig-hub",
      });
    }
  }, [onTabChange, onLogDevice, onOpenLocationWizard, openWatt, displayName]);

  // Lens scores — 6 total: 4 primary (count toward score) + 2 supplementary
  const primaryLenses = useMemo(() => {
    if (!readiness) return [];
    return [
      {
        label: "Rig",
        icon: "ri-car-line",
        score: readiness.rigScore.score,
        color: readiness.rigScore.color,
        summary: readiness.rigScore.summary,
        onFix: () => onTabChange("rig"),
      },
      {
        label: "Components",
        icon: "ri-cpu-line",
        score: readiness.buildScore.score,
        color: readiness.buildScore.color,
        summary: readiness.buildScore.summary,
        onFix: () => onTabChange("components"),
      },
      {
        label: "Location",
        icon: "ri-map-pin-line",
        score: readiness.locationScore.score,
        color: readiness.locationScore.color,
        summary: readiness.locationScore.summary,
        onFix: () => locationProfile ? onTabChange("location") : onOpenLocationWizard(),
      },
      {
        label: "Loads",
        icon: "ri-plug-line",
        score: readiness.loadScore.score,
        color: readiness.loadScore.color,
        summary: readiness.loadScore.summary,
        onFix: () => onTabChange("loads"),
      },
    ];
  }, [readiness, onTabChange, locationProfile, onOpenLocationWizard]);

  const supplementaryLenses = useMemo(() => {
    if (!readiness) return [];
    return [
      {
        label: "Infrastructure",
        icon: "ri-git-branch-line",
        score: readiness.infrastructureScore.score,
        color: readiness.infrastructureScore.color,
        summary: readiness.infrastructureScore.summary,
        onFix: () => onTabChange("components"),
      },
      {
        label: "Seasons",
        icon: "ri-calendar-2-line",
        score: readiness.seasonScore.score,
        color: readiness.seasonScore.color,
        summary: readiness.seasonScore.summary,
        onFix: () => onOpenLocationWizard(),
      },
    ];
  }, [readiness, onTabChange, onOpenLocationWizard]);

  // backwards compat alias
  const lenses = primaryLenses;

  // Trip readiness breakdown — computed from readiness result
  const tripBreakdown = readiness?.tripSeasonBreakdown ?? [];
  const tripReadinessScore = readiness?.tripReadinessScore ?? { score: 0, color: "var(--color-ink-faint)", summary: "" };
  const hasTripData = tripBreakdown.length > 0;

  const completedIssues = powerGaps.length - activeIssues.length - optimiseIssues.length;
  const totalIssues = powerGaps.length;

  return (
    <>
      <RigTabShell
        icon="ri-heart-pulse-line"
        title="Health Check"
        description="Fix issues, verify defaults, and track your rig toward a perfect score."
        color={healthColor}
        headerAction={headerActions}
      >



        {/* ── Score + lens breakdown ── */}
        <div
          className="rounded-2xl border overflow-hidden"
          style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
        >
          {/* Header row: big score + grade */}
          <div
            className="flex items-center gap-4 px-5 py-5 border-b"
            style={{ borderColor: "var(--color-surface-border)", background: `color-mix(in srgb, ${healthColor} 4%, var(--color-card))` }}
          >
            <ScoreRing
              score={healthScore}
              color={healthColor}
              grade={healthGrade}
              label="Overall"
              size={88}
            />
            <div className="flex-1 min-w-0">
              <p className="text-base font-black mb-1" style={{ color: "var(--color-ink)" }}>{displayName}</p>
              <p className="text-xs mb-3" style={{ color: "var(--color-ink-muted)" }}>
                {healthScore >= 80
                  ? "Your rig is well-specced and ready for planning."
                  : healthScore >= 50
                  ? "Getting there — a few key gaps to close."
                  : "Missing critical data — start with the issues below."}
              </p>
              {/* Progress strip */}
              <div className="flex items-center gap-2">
                <div className="flex-1 h-2 rounded-full overflow-hidden" style={{ background: "var(--color-surface-muted)" }}>
                  <div
                    className="h-full rounded-full transition-all duration-700"
                    style={{ width: `${healthScore}%`, background: healthColor }}
                  />
                </div>
                <span className="text-[10px] font-bold whitespace-nowrap" style={{ color: healthColor }}>{healthScore}/100</span>
              </div>
              {/* Issue counts */}
              {activeIssues.length > 0 && (
                <div className="flex items-center gap-2 mt-2 flex-wrap">
                  {criticalIssues.length > 0 && (
                    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-danger) 10%, transparent)", color: "var(--color-danger)" }}>
                      {criticalIssues.length} critical
                    </span>
                  )}
                  {importantIssues.length > 0 && (
                    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-warning) 10%, transparent)", color: "var(--color-warning)" }}>
                      {importantIssues.length} important
                    </span>
                  )}
                  {optimiseIssues.length > 0 && (
                    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-faint)" }}>
                      {optimiseIssues.length} optimise
                    </span>
                  )}
                </div>
              )}
              {activeIssues.length === 0 && (
                <div className="flex items-center gap-1.5 mt-2">
                  <i className="ri-check-double-line text-xs" style={{ color: "var(--color-secondary)" }} />
                  <span className="text-[10px] font-bold" style={{ color: "var(--color-secondary)" }}>No critical issues</span>
                </div>
              )}
            </div>
          </div>

          {/* Lens scores grid */}
          <div className="p-4 space-y-2">
            <p className="text-[10px] font-black uppercase tracking-wider mb-3" style={{ color: "var(--color-ink-faint)" }}>Score Breakdown</p>
            <div className="space-y-2">
              {lenses.map((lens) => (
                <LensBar
                  key={lens.label}
                  label={lens.label}
                  icon={lens.icon}
                  score={lens.score}
                  color={lens.color}
                  summary={lens.summary}
                  onFix={lens.score < 80 ? lens.onFix : undefined}
                />
              ))}
            </div>
            {/* Supplementary lenses — visible but excluded from total score */}
            {supplementaryLenses.length > 0 && (
              <details className="mt-2 cursor-pointer group">
                <summary className="text-[10px] font-bold flex items-center gap-1.5 py-1" style={{ color: "var(--color-ink-faint)" }}>
                  <i className="ri-add-circle-line text-xs" />
                  Supplementary lenses (informational — not counted in score)
                  <i className="ri-arrow-down-s-line text-[9px] group-open:hidden ml-auto" />
                  <i className="ri-arrow-up-s-line text-[9px] hidden group-open:inline ml-auto" />
                </summary>
                <div className="mt-2 space-y-2">
                  {supplementaryLenses.map((lens) => (
                    <LensBar
                      key={lens.label}
                      label={lens.label}
                      icon={lens.icon}
                      score={lens.score}
                      color={lens.color}
                      summary={lens.summary}
                      onFix={lens.score < 80 ? lens.onFix : undefined}
                    />
                  ))}
                  <p className="text-[9px] px-1" style={{ color: "var(--color-ink-faint)" }}>
                    These lenses track charging diversity and seasonal coverage. They don&apos;t affect your headline score but show how well-rounded your overall system is.
                  </p>
                </div>
              </details>
            )}

            {/* Score rubric — what points each component contributes */}
            <details className="mt-2 cursor-pointer group">
              <summary className="text-[10px] font-bold flex items-center gap-1.5" style={{ color: "var(--color-ink-faint)" }}>
                <i className="ri-information-line text-xs" />
                How are these scores calculated?
                <i className="ri-arrow-down-s-line text-[9px] group-open:hidden ml-auto" />
                <i className="ri-arrow-up-s-line text-[9px] hidden group-open:inline ml-auto" />
              </summary>
              <div className="mt-2 p-3 rounded-xl text-[10px] space-y-1.5" style={{ background: "var(--color-surface-subtle)", border: "1px solid var(--color-surface-border)" }}>
                <p style={{ color: "var(--color-ink)" }}><strong style={{ color: "var(--color-danger)" }}>Rig</strong> — Make/Model/Year 55pts + Alternator 20pts + Solar mounting 45pts (max 100)</p>
                <p style={{ color: "var(--color-ink)" }}><strong style={{ color: "var(--color-accent)" }}>Components</strong> — Battery presence &amp; consistency 25pts + Solar link &amp; sizing 20pts + Controller 15pts + Inverter (AC-aware) 15pts + DC-DC 10pts + Monitoring 10pts + Bonus 5pts</p>
                <p style={{ color: "var(--color-ink)" }}><strong style={{ color: "var(--color-travel)" }}>Location</strong> — Location set 50pts + Sun hours 20pts + Seasons 15pts + Shade risk 15pts</p>
                <p style={{ color: "var(--color-ink)" }}><strong style={{ color: "var(--color-warning)" }}>Loads</strong> — Load count (10-100pts based on count) + AC/DC mix bonus 5pts</p>
                <p className="text-[9px] mt-1 pt-1.5" style={{ color: "var(--color-ink-faint)", borderTop: "1px solid var(--color-surface-border)" }}>
                  Total = average of the 4 primary lenses only. Infrastructure &amp; Seasons are bonus lenses visible in the supplementary section above but excluded from the total to keep the score honest and consistent.
                </p>
              </div>
            </details>
          </div>
        </div>

        {/* ── Trip Readiness — per-season viability breakdown ── */}
        {hasTripData && (
          <div
            className="rounded-2xl border overflow-hidden"
            style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
          >
            <div
              className="flex items-center justify-between px-5 py-4 border-b"
              style={{ borderColor: "var(--color-surface-border)", background: `color-mix(in srgb, ${tripReadinessScore.color} 5%, var(--color-card))` }}
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: `color-mix(in srgb, ${tripReadinessScore.color} 12%, transparent)` }}>
                  <i className="ri-road-map-line text-sm" style={{ color: tripReadinessScore.color }} />
                </div>
                <div>
                  <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>Trip Readiness</p>
                  <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>Per-season solar viability vs configured trip duration</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-lg font-black tabular-nums" style={{ color: tripReadinessScore.color }}>{tripReadinessScore.score}</span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: `color-mix(in srgb, ${tripReadinessScore.color} 10%, transparent)`, color: tripReadinessScore.color }}>
                  /100
                </span>
              </div>
            </div>
            <div className="p-4 grid grid-cols-2 gap-2">
              {tripBreakdown.map((s) => (
                <div
                  key={s.season}
                  className="flex items-start gap-3 p-3 rounded-xl border"
                  style={{
                    background: s.passes ? `color-mix(in srgb, ${s.color} 6%, var(--color-surface-subtle))` : "color-mix(in srgb, var(--color-danger) 4%, var(--color-surface-subtle))",
                    borderColor: s.passes ? `${s.color}30` : "color-mix(in srgb, var(--color-danger) 25%, var(--color-surface-border))",
                  }}
                >
                  <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: s.passes ? `${s.color}15` : "color-mix(in srgb, var(--color-danger) 10%, transparent)" }}>
                    <i className={`${s.icon} text-xs`} style={{ color: s.passes ? s.color : "var(--color-danger)" }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <p className="text-[11px] font-bold" style={{ color: s.passes ? s.color : "var(--color-danger)" }}>{s.label}</p>
                      {s.passes ? (
                        <i className="ri-check-line text-xs" style={{ color: "var(--color-success)" }} />
                      ) : (
                        <i className="ri-close-line text-xs" style={{ color: "var(--color-danger)" }} />
                      )}
                    </div>
                    <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                      {s.passes ? (
                        <>Solar {s.solarCoverage}% · Battery {s.batteryAutonomyDays}d</>
                      ) : (
                        <span style={{ color: "var(--color-danger)" }}>{s.failureReason}</span>
                      )}
                    </p>
                    <p className="text-[9px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>
                      {s.tripDurationDays}d trip
                    </p>
                  </div>
                </div>
              ))}
            </div>
            <div className="px-4 pb-4">
              <p className="text-[9px] text-center" style={{ color: "var(--color-ink-faint)" }}>
                Trip Readiness is a supplementary lens — not counted in your headline score. It shows whether your solar + battery can sustain each season&apos;s configured trip duration.
              </p>
            </div>
          </div>
        )}

        {/* ── Quick stats ── */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <StatTile
            label="Battery"
            value={totalAh > 0 ? `${totalAh}Ah` : "—"}
            sub={totalAh > 0 ? `${system.voltage}V system` : "Not added"}
            icon="ri-battery-2-charge-line"
            color="var(--color-secondary)"
            onClick={totalAh === 0 ? () => onLogDevice?.("power_storage") : () => onTabChange("components")}
          />
          <StatTile
            label="Solar"
            value={totalSolarW > 0 ? `${totalSolarW}W` : "—"}
            sub={totalSolarW > 0 ? `${(ai?.solarArrays?.length ?? 0) || 1} array${(ai?.solarArrays?.length ?? 1) !== 1 ? "s" : ""}` : "Not added"}
            icon="ri-sun-line"
            color="var(--color-accent)"
            onClick={totalSolarW === 0 ? () => onLogDevice?.("power_generation") : () => onTabChange("components")}
          />
          <StatTile
            label="Daily loads"
            value={peakDailyWh > 0 ? formatWh(peakDailyWh) : dailyWh > 0 ? formatWh(dailyWh) : "—"}
            sub={loadsCount > 0 ? `${loadsCount} loads${peakDailyWh > 0 ? " (peak season)" : ""}` : "None added"}
            icon="ri-plug-line"
            color="var(--color-warning)"
            onClick={() => onTabChange("loads")}
          />
          <StatTile
            label="Location"
            value={locationProfile ? "Set" : "Missing"}
            sub={locationProfile?.locationName?.split(",")[0] ?? "Add for forecasts"}
            icon="ri-map-pin-line"
            color="var(--color-primary)"
            onClick={locationProfile ? () => onTabChange("location") : onOpenLocationWizard}
          />
        </div>

        {/* ── Verify your defaults (only shown when user has items to verify) ── */}
        {(() => {
          const ai = (system as Record<string, unknown>).atomicInventory as import("@/lib/atomicComponents").AtomicInventory | null | undefined;
          const hasArrays = (ai?.solarArrays?.length ?? 0) > 0;
          const hasLocation = !!locationProfile;
          const isGuestOrDemo = !!(system.rigOrigin === "guest" || (system as Record<string, unknown>).isDemo);
          // Check if location is broad (needs refine)
          const broadNames = ["victoria", "queensland", "new south wales", "western australia", "south australia", "tasmania", "northern territory", "act", "australian capital territory"];
          const locationNameLower = (locationProfile?.locationName ?? "").toLowerCase();
          const firstPart = locationNameLower.split(",")[0].trim();
          const isBroadLocation = hasLocation && broadNames.includes(firstPart);
          // Alternator check — shown if rig type has alternator and not yet confirmed
          const hasAlternator = meta?.hasAlternator ?? false;
          const altIsDefault = (system.alternator as Record<string, unknown> | null)?.is_default ?? false;
          const vehicleConfirmed = !!(system.vehicleMake && system.vehicleModel && system.vehicleYear);
          const hasAltToVerify = hasAlternator && (!vehicleConfirmed || altIsDefault);
          // At least one real checklist item
          const hasDefaultsToVerify = hasArrays || !hasLocation || isBroadLocation || isGuestOrDemo || hasAltToVerify;
          if (!hasDefaultsToVerify) return null;
          return (
        <div
          className="rounded-2xl border overflow-hidden"
          style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
        >
          <div
            className="flex items-center justify-between px-4 py-3 border-b"
            style={{ borderColor: "var(--color-surface-border)", background: "color-mix(in srgb, var(--color-accent) 4%, var(--color-card))" }}
          >
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 flex items-center justify-center rounded-xl" style={{ background: "color-mix(in srgb, var(--color-accent) 12%, transparent)" }}>
                <i className="ri-shield-check-line text-xs" style={{ color: "var(--color-accent)" }} />
              </div>
              <div>
                <p className="text-xs font-extrabold" style={{ color: "var(--color-ink)" }}>Verify Your Defaults</p>
                <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                  Wizard-estimated settings that need your confirmation
                </p>
              </div>
            </div>
          </div>
          <div className="p-4">
            <RigDefaultsChecklist
              system={system}
              locationProfile={locationProfile}
              onSystemChanged={onSystemChanged}
              onEditChecklistItem={onEditChecklistItem}
            />
          </div>
        </div>
          );
        })()}

        {/* ── Issues requiring attention ── */}
        {activeIssues.length > 0 && (
          <div
            className="rounded-2xl border overflow-hidden"
            style={{
              background: "color-mix(in srgb, var(--color-danger) 3%, var(--color-card))",
              borderColor: "var(--color-surface-border)",
              borderLeft: "4px solid var(--color-danger)",
            }}
          >
            <div
              className="flex items-center justify-between px-4 py-4 border-b"
              style={{ borderColor: "var(--color-surface-border)" }}
            >
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: "color-mix(in srgb, var(--color-danger) 12%, transparent)" }}>
                  <i className="ri-error-warning-line text-xs" style={{ color: "var(--color-danger)" }} />
                </div>
                <div>
                  <p className="text-xs font-extrabold" style={{ color: "var(--color-ink)" }}>Issues Requiring Attention</p>
                  <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                    {criticalIssues.length > 0 && `${criticalIssues.length} critical`}
                    {criticalIssues.length > 0 && importantIssues.length > 0 && " · "}
                    {importantIssues.length > 0 && `${importantIssues.length} important`}
                    {totalIssues > activeIssues.length && ` · ${totalIssues - activeIssues.length} resolved`}
                  </p>
                </div>
              </div>
              <button
                onClick={() => openWatt({
                  prefill: `I have ${activeIssues.length} issues on my ${displayName}. Walk me through fixing them in priority order.`,
                  page: "rig-hub",
                })}
                className="flex items-center gap-1 px-2 py-1 rounded-lg text-[9px] font-bold cursor-pointer whitespace-nowrap"
                style={{
                  background: "color-mix(in srgb, var(--color-primary) 8%, transparent)",
                  color: "var(--color-primary)",
                  border: "1px solid color-mix(in srgb, var(--color-primary) 20%, transparent)",
                }}
              >
                <i className="ri-robot-line text-[8px]" />
                Ask Watt
              </button>
            </div>
            <div className="p-4 flex flex-col gap-2">
              {/* Critical first, then important */}
              {[...criticalIssues, ...importantIssues].map((gap) => (
                <IssueCard
                  key={gap.id}
                  gap={gap}
                  onFix={() => handleFixIssue(gap)}
                  onDismiss={gap.severity !== "critical" ? () => onAcknowledgeGap(gap.id) : undefined}
                  dismissed={acknowledgedGaps.has(gap.id)}
                />
              ))}
            </div>
          </div>
        )}

        {/* ── Optimise tips ── */}
        {optimiseIssues.length > 0 && (
          <div
            className="rounded-2xl border overflow-hidden"
            style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
          >
            <div
              className="flex items-center justify-between px-4 py-3 border-b"
              style={{ borderColor: "var(--color-surface-border)" }}
            >
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: "color-mix(in srgb, var(--color-ink-faint) 10%, transparent)" }}>
                  <i className="ri-lightbulb-flash-line text-xs" style={{ color: "var(--color-ink-muted)" }} />
                </div>
                <p className="text-xs font-extrabold" style={{ color: "var(--color-ink)" }}>Optimise</p>
              </div>
              <span className="text-[9px] font-bold px-2 py-0.5 rounded-full" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-faint)" }}>
                {optimiseIssues.length} item{optimiseIssues.length !== 1 ? "s" : ""}
              </span>
            </div>
            <div className="divide-y" style={{ borderColor: "var(--color-surface-border)" }}>
              {optimiseIssues.map((gap) => (
                <div key={gap.id} className="flex items-center gap-3 px-4 py-3">
                  <i className="ri-information-line text-xs flex-shrink-0" style={{ color: "var(--color-ink-faint)" }} />
                  <div className="flex-1 min-w-0">
                    <p className="text-[11px] font-semibold" style={{ color: "var(--color-ink)" }}>{gap.title}</p>
                    {gap.message && <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{gap.message}</p>}
                  </div>
                  <button
                    onClick={() => handleFixIssue(gap)}
                    className="flex items-center gap-1 px-2 py-1 rounded-lg text-[9px] font-bold cursor-pointer whitespace-nowrap flex-shrink-0"
                    style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)" }}
                  >
                    Fix
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── Smart tips ── */}
        {smartTipCount > 0 && (
          <button
            onClick={onOpenSmartTips}
            className="w-full flex items-center gap-3 p-4 rounded-2xl border text-left cursor-pointer transition-all group"
            style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
          >
            <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-secondary) 12%, transparent)" }}>
              <i className="ri-lightbulb-line text-base" style={{ color: "var(--color-secondary)" }} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>
                {smartTipCount} Smart Tip{smartTipCount !== 1 ? "s" : ""} Available
              </p>
              <p className="text-[11px]" style={{ color: "var(--color-ink-muted)" }}>
                AI-powered suggestions based on your actual build — unlinked arrays, sizing gaps, monitoring blind spots.
              </p>
            </div>
            <div className="w-7 h-7 flex items-center justify-center rounded-full flex-shrink-0 group-hover:scale-110 transition-transform" style={{ background: "var(--color-secondary)" }}>
              <span className="text-[11px] font-black" style={{ color: "var(--color-card)" }}>{smartTipCount}</span>
            </div>
          </button>
        )}

        {/* ── All good state ── */}
        {activeIssues.length === 0 && optimiseIssues.length === 0 && smartTipCount === 0 && (
          <div
            className="rounded-2xl border p-6 text-center"
            style={{ background: "color-mix(in srgb, var(--color-secondary) 4%, var(--color-card))", borderColor: "color-mix(in srgb, var(--color-secondary) 20%, var(--color-surface-border))" }}
          >
            <div className="w-14 h-14 flex items-center justify-center rounded-full mx-auto mb-3" style={{ background: "color-mix(in srgb, var(--color-secondary) 12%, transparent)" }}>
              <i className="ri-check-double-line text-2xl" style={{ color: "var(--color-secondary)" }} />
            </div>
            <p className="text-sm font-extrabold mb-1" style={{ color: "var(--color-ink)" }}>Rig is healthy</p>
            <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>
              No issues detected. Keep your loads and components up to date for ongoing accuracy.
            </p>
          </div>
        )}


      </RigTabShell>
      {/* ── Health Check Assistant Modal ── */}
      {copilotOpen && (
        <HealthCheckCopilot
          system={system}
          locationProfile={locationProfile}
          readiness={readiness}
          acknowledgedGaps={acknowledgedGaps}
          onAcknowledgeGap={onAcknowledgeGap}
          onClose={() => setCopilotOpen(false)}
          onSystemChanged={onSystemChanged}
          onTabChange={onTabChange}
          onOpenLocationWizard={onOpenLocationWizard}
        />
      )}
      <PageHelpDrawer open={helpOpen} onClose={() => setHelpOpen(false)} content={RIG_HUB_TAB_HELP.healthcheck} />
    </>
  );
}