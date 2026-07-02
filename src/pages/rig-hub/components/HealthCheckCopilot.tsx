import { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import Portal from "@/components/base/Portal";
import { useWatt } from "@/contexts/WattContext";
import { runCompatibilityCheck, getCompatSummaryForDisplay, getMonitoringApps, type CompatReport } from "@/lib/compatibilityEngine";
import { safeInventory } from "@/lib/atomicComponents";
import type { OffGridSystem, LocationProfile } from "@/lib/systemData";
import type { RigHubReadinessResult, ReadinessGap } from "@/hooks/useRigReadiness";
import { useAuth } from "@/contexts/AuthContext";
import SeasonCopilotModal from "./SeasonCopilotModal";
import LocationCopilotModal from "./LocationCopilotModal";

// ── Types ──────────────────────────────────────────────────────────────────

interface Props {
  system: OffGridSystem;
  locationProfile: LocationProfile | null;
  readiness: RigHubReadinessResult | null;
  acknowledgedGaps: Set<string>;
  onAcknowledgeGap: (gapId: string) => void;
  onClose: () => void;
  onSystemChanged?: () => void;
  /** Called when user wants to navigate to a specific tab */
  onTabChange?: (tab: string) => void;
  /** Called when user wants to open location wizard */
  onOpenLocationWizard?: () => void;
}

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

const COPILOT_STEPS = [
  { step: 1, label: "Defaults", icon: "ri-shield-check-line" },
  { step: 2, label: "Issues", icon: "ri-tools-line" },
  { step: 3, label: "Audit", icon: "ri-search-eye-line" },
  { step: 4, label: "Plan", icon: "ri-map-2-line" },
];

// ── Issue severity chip colour ──

function severityColor(severity: string): string {
  switch (severity) {
    case "critical": return "var(--color-danger)";
    case "important": return "var(--color-warning)";
    default: return "var(--color-ink-faint)";
  }
}

// ── Season config ──

type SeasonKey = "summer" | "autumn" | "winter" | "spring";

// ── Component ──────────────────────────────────────────────────────────────

export default function HealthCheckCopilot({
  system,
  locationProfile,
  readiness,
  acknowledgedGaps,
  onAcknowledgeGap,
  onClose,
  onSystemChanged,
  onTabChange,
  onOpenLocationWizard,
}: Props) {
  const { openWatt } = useWatt();
  const { user: _user } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [fixedIssues, setFixedIssues] = useState<Set<string>>(new Set());

  const voltage = system.voltage ?? 12;
  const systemCast = system as Record<string, unknown>;

  // ── Modal state ── (replace inline editors with proper modals)
  const [seasonModalOpen, setSeasonModalOpen] = useState(false);
  const [locationModalOpen, setLocationModalOpen] = useState(false);

  // ── Active issues ──
  const powerGaps = useMemo(
    () => (readiness?.gaps ?? []).filter((g) => !SKIP_GAP_IDS.has(g.id) && !BUILD_AND_CABLE_GAP_IDS.has(g.id)),
    [readiness?.gaps]
  );
  const activeIssues = useMemo(
    () => powerGaps.filter((g) => g.severity !== "optimise" && !acknowledgedGaps.has(g.id)),
    [powerGaps, acknowledgedGaps]
  );

  // ── Compatibility audit ──
  const compatReport = useMemo<CompatReport | null>(() => {
    const ai = safeInventory(system.atomicInventory);
    const mons = ai.monitoringDevices ?? [];
    const hasAnyComponents = ai.batteries.length > 0 || ai.solarArrays.length > 0 ||
      ai.chargeControllers.length > 0 || ai.inverters.length > 0 ||
      ai.dcdcChargers.length > 0 || mons.length > 0;
    if (!hasAnyComponents) return null;

    return runCompatibilityCheck({
      monitoringPreference: "app_simple",
      inventory: ai,
      systemVoltage: voltage,
      isDrivable: ["van", "rv", "truck", "marine", "skoolie"].includes(system.type),
    });
  }, [system, voltage]);

  const compatDisplay = compatReport ? getCompatSummaryForDisplay(compatReport) : null;
  const monitoringApps = useMemo(() => {
    const ai = safeInventory(system.atomicInventory);
    return getMonitoringApps(ai);
  }, [system]);

  // ── Defaults — prefer locationProfile as source of truth for seasons/autonomy ──
  const hasLocation = !!locationProfile;
  // Unified source: locationProfile.selectedSeasons > system.selected_seasons
  const seasons: SeasonKey[] = (locationProfile?.selectedSeasons as SeasonKey[] | undefined)
    ?? (systemCast.selected_seasons as SeasonKey[] | undefined)
    ?? [];
  // Unified source: locationProfile.autonomyDays > system.autonomyDays
  const autonomy = locationProfile?.autonomyDays ?? system.autonomyDays ?? 1;
  const locationBroad = hasLocation ? (locationProfile!.locationName ?? "").split(",")[0].trim() : "";
  // A location is considered "broad" only if the entire location name IS a state/country-level name
  // (not just contains it). E.g. "Highest, Victoria, Australia" is specific; "Victoria, Australia" is broad.
  const broadNames = ["victoria", "queensland", "new south wales", "western australia", "south australia", "tasmania", "northern territory", "act", "australian capital territory"];
  const locationNameLower = (locationProfile?.locationName ?? "").toLowerCase();
  // Only flag as broad if the first part (before the first comma) is itself a state name
  const firstPart = locationNameLower.split(",")[0].trim();
  const isBroad = !hasLocation || broadNames.includes(firstPart);

  const defaultChecks = useMemo(() => {
    const checks: { id: string; label: string; value: string; status: "ok" | "needs_action" | "missing"; action: string; icon: string; color: string }[] = [];

    // Voltage
    checks.push({
      id: "voltage", label: "System voltage", value: `${voltage}V`,
      status: voltage === 12 || voltage === 24 || voltage === 48 ? "ok" : "needs_action",
      action: "This is the core electrical voltage of your rig", icon: "ri-battery-line", color: "var(--color-build)",
    });

    // Location
    checks.push({
      id: "location", label: "Home base location",
      value: hasLocation ? (locationProfile!.locationName ?? "Set") : "Not set",
      status: hasLocation ? (isBroad ? "needs_action" : "ok") : "missing",
      action: hasLocation ? (isBroad ? "Refine to your town for better solar accuracy" : "Location confirmed — solar forecasts are accurate") : "Set your location for accurate solar data",
      icon: "ri-map-pin-line", color: "var(--color-travel)",
    });

    // Seasons
    checks.push({
      id: "seasons", label: "Travel seasons",
      value: seasons.length === 0 ? "Not set" : seasons.length === 4 ? "All year" : seasons.map((s) => s.charAt(0).toUpperCase() + s.slice(1)).join(", "),
      status: seasons.length > 0 ? "ok" : "needs_action",
      action: seasons.length > 0 ? "Seasons configured — estimates are accurate" : "Set your travel seasons for seasonal power estimates",
      icon: "ri-calendar-2-line", color: "#6b8e5a",
    });

    // Autonomy
    checks.push({
      id: "autonomy", label: "Autonomy days",
      value: `${autonomy} day${autonomy !== 1 ? "s" : ""}`,
      status: autonomy >= 1 ? "ok" : "needs_action",
      action: autonomy >= 1 ? "Autonomy set — battery sizing is accurate" : "Set autonomy days for accurate battery sizing",
      icon: "ri-battery-line", color: "var(--color-build)",
    });

    return checks;
  }, [voltage, hasLocation, locationProfile, seasons, autonomy, isBroad]);

  const okCount = defaultChecks.filter((c) => c.status === "ok").length;
  const needsActionCount = defaultChecks.filter((c) => c.status !== "ok").length;

  // Handlers for modal-based season/location editing
  const handleSeasonSave = () => {
    setSeasonModalOpen(false);
    onSystemChanged?.();
  };

  const handleLocationSave = () => {
    setLocationModalOpen(false);
    onSystemChanged?.();
  };

  // ── Issue handlers ──
  const handleFixIssue = (gap: ReadinessGap) => {
    setFixedIssues((prev) => new Set(prev).add(gap.id));

    // Always close the copilot first so any modals it triggers
    // render on top without z-index conflicts
    const closeAndNavigate = (fn: () => void) => {
      onClose();
      setTimeout(fn, 80);
    };

    if (gap.fixPath === "project-hub") {
      closeAndNavigate(() => navigate("/project-hub"));
      return;
    }
    if (gap.fixPath === "rig-components" || gap.fixPath === "rig") {
      closeAndNavigate(() => onTabChange?.(gap.fixPath === "rig-components" ? "components" : "rig"));
      return;
    }
    const isCriticalComponent = gap.severity === "critical" && (
      gap.id.startsWith("no-battery") || gap.id.startsWith("no-inverter") ||
      gap.id.startsWith("no-mppt") || gap.id.startsWith("no-panels")
    );
    if (isCriticalComponent) {
      closeAndNavigate(() => onTabChange?.("components"));
    } else if (gap.id === "no-monitoring") {
      // Monitoring gap: close copilot then navigate to components tab so
      // the LogDeviceModal opens cleanly without z-index fight
      closeAndNavigate(() => onTabChange?.("components"));
    } else if (gap.id.startsWith("no-location")) {
      closeAndNavigate(() => onOpenLocationWizard?.());
    } else if (gap.id.startsWith("no-loads")) {
      closeAndNavigate(() => onTabChange?.("loads"));
    } else {
      openWatt({
        prefill: `Help me fix this issue: "${gap.title}" — ${gap.message ?? ""}`,
        page: "rig-hub",
      });
    }
  };

  const handleDismissIssue = (gap: ReadinessGap) => {
    onAcknowledgeGap(gap.id);
    setFixedIssues((prev) => new Set(prev).add(gap.id));
  };

  const handleAskWattAboutIssue = (gap: ReadinessGap) => {
    openWatt({
      prefill: `I have an issue on my ${voltage}V ${system.type ?? "van"}: "${gap.title}" — ${gap.message ?? ""}. What should I do?`,
      page: "rig-hub",
    });
  };

  const handleOpenWattFullAudit = () => {
    openWatt({
      prefill: `Run a full health audit on my ${voltage}V ${system.type ?? "van"} named ${system.name ?? "My Rig"}. Here's the current status: ${okCount}/${defaultChecks.length} defaults confirmed, ${activeIssues.length} issues remaining, health score ${readiness?.totalScore ?? 0}/100. What should I fix first?`,
      page: "rig-hub",
    });
  };

  const TOTAL_STEPS = 4;
  const displayName = system.name ?? "your rig";

  return (
    <Portal>
    <div className="fixed inset-0 z-[500] flex items-center justify-center p-4" style={{ background: "rgba(0,0,0,0.45)", backdropFilter: "blur(8px)" }}>
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-3xl overflow-hidden" style={{ background: "var(--color-card)", border: "1px solid var(--color-border)", maxWidth: "min(42rem, calc(100vw - 2rem))" }}>
        {/* Header */}
        <div className="flex items-center gap-3 p-5 border-b flex-shrink-0" style={{ borderColor: "var(--color-border)", background: "linear-gradient(135deg, #2a1e1e 0%, #3a2a2a 100%)" }}>
          <div className="w-10 h-10 flex items-center justify-center rounded-2xl flex-shrink-0" style={{ background: "rgba(255,255,255,0.12)" }}>
            <i className="ri-stethoscope-line text-base" style={{ color: "var(--color-success)" }} />
          </div>
          <div className="flex-1">
            <h2 className="text-base font-black text-white">Health Check Assistant</h2>
            <p className="text-[11px] text-white/60">
              {activeIssues.length} issue{activeIssues.length !== 1 ? "s" : ""} · {okCount}/{defaultChecks.length} defaults confirmed
            </p>
          </div>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-full cursor-pointer flex-shrink-0" style={{ background: "rgba(255,255,255,0.10)" }}>
            <i className="ri-close-line text-sm text-white" />
          </button>
        </div>

        {/* Step indicator */}
        <div className="flex items-center gap-2 px-5 py-3 border-b flex-shrink-0" style={{ borderColor: "var(--color-border)" }}>
          {COPILOT_STEPS.map((ws) => (
            <div key={ws.step} className="flex items-center gap-2">
              <div
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold transition-all"
                style={{
                  background: step >= ws.step
                    ? `${step === ws.step ? "var(--color-success)" : "color-mix(in srgb, var(--color-success) 60%, transparent)"}`
                    : "transparent",
                  color: step >= ws.step ? "white" : "var(--color-ink-faint)",
                }}
              >
                <i className={`${ws.icon} text-[9px]`} />
                {ws.label}
              </div>
              {ws.step < TOTAL_STEPS && (
                <div className="w-4 h-px" style={{ background: step > ws.step ? "var(--color-success)" : "var(--color-border)" }} />
              )}
            </div>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto min-h-0">
          {/* ── STEP 1: Confirm Defaults ── */}
          {step === 1 && (
            <div className="p-5 flex flex-col gap-4">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-success) 10%, transparent)", color: "var(--color-success)" }}>
                  Step 1 of 4
                </span>
                <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Confirm Your Defaults</span>
              </div>

              <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                These settings were estimated during the wizard or auto-calculated. Confirm each one to make sure your system data is accurate.
              </p>

              {/* Progress bar */}
              <div className="flex items-center gap-3">
                <div className="flex-1 h-2 rounded-full overflow-hidden" style={{ background: "var(--color-surface-muted)" }}>
                  <div className="h-full rounded-full transition-all duration-700" style={{ width: `${defaultChecks.length > 0 ? (okCount / defaultChecks.length) * 100 : 0}%`, background: "var(--color-success)" }} />
                </div>
                <span className="text-[10px] font-bold whitespace-nowrap" style={{ color: "var(--color-success)" }}>
                  {okCount}/{defaultChecks.length} confirmed
                </span>
              </div>

              {/* Default cards */}
              <div className="flex flex-col gap-2">
                {defaultChecks.map((check) => (
                  <div key={check.id} className="flex flex-col gap-2 p-3 rounded-xl border" style={{
                    background: check.status === "ok" ? "color-mix(in srgb, var(--color-success) 3%, var(--color-surface))" : check.status === "missing" ? "color-mix(in srgb, var(--color-danger) 3%, var(--color-surface))" : "var(--color-surface-alt)",
                    borderColor: check.status === "ok" ? "var(--color-border)" : check.status === "missing" ? "color-mix(in srgb, var(--color-danger) 20%, var(--color-border))" : "color-mix(in srgb, var(--color-warning) 20%, var(--color-border))",
                  }}>
                    <div className="flex items-center gap-3">
                      <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `color-mix(in srgb, ${check.color} 12%, transparent)` }}>
                        <i className={`${check.icon} text-[10px]`} style={{ color: check.color }} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>{check.label}</p>
                          <span className="text-[10px] font-semibold" style={{ color: "var(--color-ink-muted)" }}>{check.value}</span>
                        </div>
                        <p className="text-[9px]" style={{ color: check.status === "ok" ? "var(--color-ink-faint)" : check.status === "missing" ? "var(--color-danger)" : "var(--color-warning)" }}>
                          {check.action}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 flex-shrink-0">
                        {check.status === "ok" ? (
                          <i className="ri-checkbox-circle-fill text-sm" style={{ color: "var(--color-success)" }} />
                        ) : (
                          <i className="ri-close-circle-fill text-sm" style={{ color: "var(--color-danger)" }} />
                        )}
                        {check.id !== "voltage" && (
                          <button
                            onClick={() => {
                              if (check.id === "seasons" || check.id === "autonomy") setSeasonModalOpen(true);
                              if (check.id === "location") setLocationModalOpen(true);
                            }}
                            className="w-6 h-6 flex items-center justify-center rounded-md cursor-pointer transition-all hover:opacity-80 flex-shrink-0"
                            style={{ color: "var(--color-ink-muted)", background: "var(--color-surface-subtle)" }}
                            title="Edit"
                          >
                            <i className="ri-edit-line text-[10px]" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {needsActionCount > 0 && (
                <div className="rounded-2xl p-4 flex items-start gap-3" style={{ background: "color-mix(in srgb, var(--color-warning) 5%, var(--color-surface))", border: "1px solid color-mix(in srgb, var(--color-warning) 18%, var(--color-border))" }}>
                  <i className="ri-lightbulb-line text-sm flex-shrink-0 mt-0.5" style={{ color: "var(--color-warning)" }} />
                  <div>
                    <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{needsActionCount} item{needsActionCount !== 1 ? "s" : ""} need{needsActionCount === 1 ? "s" : ""} attention</p>
                    <p className="text-[10px] leading-relaxed mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
                      Unconfirmed defaults mean your solar forecasts and battery sizing may be off by 15-30%.
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ── STEP 2: Issues ── */}
          {step === 2 && (
            <div className="p-5 flex flex-col gap-4">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-success) 10%, transparent)", color: "var(--color-success)" }}>
                  Step 2 of 4
                </span>
                <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Issues to Fix</span>
              </div>

              <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                {activeIssues.length === 0
                  ? "No critical issues — your rig is looking healthy. Let's run the audit."
                  : `I found ${activeIssues.length} issue${activeIssues.length !== 1 ? "s" : ""} with ${displayName}. Each one has a fix action and a "Ask Watt" button for guided help.`}
              </p>

              {activeIssues.length === 0 && (
                <div className="rounded-2xl p-5 text-center" style={{ background: "color-mix(in srgb, var(--color-success) 6%, var(--color-surface))", border: "1px solid color-mix(in srgb, var(--color-success) 20%, var(--color-border))" }}>
                  <div className="w-12 h-12 flex items-center justify-center rounded-full mx-auto mb-3" style={{ background: "color-mix(in srgb, var(--color-success) 15%, transparent)" }}>
                    <i className="ri-check-double-line text-xl" style={{ color: "var(--color-success)" }} />
                  </div>
                  <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>No issues found</p>
                  <p className="text-xs mt-1" style={{ color: "var(--color-ink-muted)" }}>
                    Health score: {readiness?.totalScore ?? 0}/100 — {readiness?.levelLabel ?? "Not Started"}
                  </p>
                </div>
              )}

              {activeIssues.map((gap) => {
                const isFixed = fixedIssues.has(gap.id);
                const color = severityColor(gap.severity);
                return (
                  <div
                    key={gap.id}
                    className="rounded-2xl border p-4 flex items-start gap-3 transition-all"
                    style={{
                      background: isFixed ? "color-mix(in srgb, var(--color-success) 4%, var(--color-surface))" : `color-mix(in srgb, ${color} 4%, var(--color-surface))`,
                      borderColor: isFixed ? "color-mix(in srgb, var(--color-success) 20%, var(--color-border))" : `color-mix(in srgb, ${color} 20%, var(--color-border))`,
                      opacity: isFixed ? 0.6 : 1,
                    }}
                  >
                    <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `color-mix(in srgb, ${isFixed ? "var(--color-success)" : color} 12%, transparent)` }}>
                      <i className={`${isFixed ? "ri-check-line" : gap.severity === "critical" ? "ri-error-warning-line" : "ri-alert-line"} text-sm`} style={{ color: isFixed ? "var(--color-success)" : color }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                        <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{gap.title}</p>
                        <span className="text-[9px] font-black px-2 py-0.5 rounded-full" style={{ background: `color-mix(in srgb, ${color} 12%, transparent)`, color }}>
                          {gap.severity.toUpperCase()}
                        </span>
                        {gap.scoreImpact != null && gap.scoreImpact > 0 && (
                          <span className="text-[9px] font-black px-2 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-success) 12%, transparent)", color: "var(--color-success)" }}>
                            +{gap.scoreImpact} pts
                          </span>
                        )}
                      </div>
                      {gap.message && (
                        <p className="text-[10px] leading-relaxed mb-2" style={{ color: "var(--color-ink-muted)" }}>{gap.message}</p>
                      )}
                      {gap.scoreImpact != null && gap.scoreImpact > 0 && (
                        <p className="text-[9px] mb-2" style={{ color: "var(--color-success)" }}>
                          <i className="ri-arrow-up-line text-[8px]" /> Fixing this adds ~{gap.scoreImpact} points to your {gap.lens} score
                        </p>
                      )}
                      {!isFixed && (
                        <div className="flex items-center gap-2 mt-1 flex-wrap">
                          <button
                            onClick={() => handleFixIssue(gap)}
                            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-bold text-white cursor-pointer whitespace-nowrap"
                            style={{ background: color }}
                          >
                            {gap.fixLabel ?? "Fix"}
                            <i className="ri-arrow-right-line text-[9px]" />
                          </button>
                          {gap.severity !== "critical" && (
                            <button
                              onClick={() => handleDismissIssue(gap)}
                              className="text-[9px] font-semibold cursor-pointer px-2 py-1.5 rounded-lg"
                              style={{ color: "var(--color-ink-faint)", background: "var(--color-surface-alt)" }}
                            >
                              Dismiss
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* ── STEP 3: Audit ── */}
          {step === 3 && (
            <div className="p-5 flex flex-col gap-4">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-success) 10%, transparent)", color: "var(--color-success)" }}>
                  Step 3 of 4
                </span>
                <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Component Compatibility</span>
              </div>

              {/* Health score summary */}
              <div className="rounded-2xl p-4" style={{ background: "linear-gradient(135deg, #1e2a1e 0%, #2a3a2a 100%)" }}>
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 flex items-center justify-center rounded-full flex-shrink-0" style={{ background: "rgba(255,255,255,0.10)" }}>
                    <span className="text-2xl font-black text-white">{readiness?.totalScore ?? 0}</span>
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-black text-white">{readiness?.levelLabel ?? "Not Started"}</p>
                    <p className="text-[10px] text-white/50 mt-1">
                      {activeIssues.length} issue{activeIssues.length !== 1 ? "s" : ""} remaining · {okCount}/{defaultChecks.length} defaults confirmed
                    </p>
                  </div>
                </div>
              </div>

              {/* Compatibility audit */}
              {compatReport ? (
                <div className="rounded-2xl border overflow-hidden" style={{ borderColor: `color-mix(in srgb, ${compatDisplay?.color ?? "var(--color-warning)"} 25%, var(--color-border))` }}>
                  <div className="flex items-center gap-2 px-4 py-3 border-b" style={{ background: `color-mix(in srgb, ${compatDisplay?.color ?? "var(--color-warning)"} 6%, var(--color-surface))`, borderColor: "var(--color-border)" }}>
                    <i className={`${compatDisplay?.icon ?? "ri-search-eye-line"} text-sm flex-shrink-0`} style={{ color: compatDisplay?.color ?? "var(--color-warning)" }} />
                    <span className="text-[10px] font-black uppercase tracking-wider" style={{ color: compatDisplay?.color ?? "var(--color-warning)" }}>
                      Component Compatibility
                    </span>
                  </div>
                  <div className="p-3">
                    <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{compatReport.summary}</p>
                    {compatReport.warnings.length > 0 && (
                      <div className="flex flex-col gap-1.5 mt-2">
                        {compatReport.warnings.slice(0, 5).map((w) => (
                          <div key={w.id} className="flex items-start gap-2 p-2 rounded-lg" style={{ background: "var(--color-surface-alt)" }}>
                            <i className={`${w.type === "error" ? "ri-close-circle-line" : w.type === "warn" ? "ri-alert-line" : "ri-information-line"} text-[10px] flex-shrink-0 mt-0.5`}
                              style={{ color: w.type === "error" ? "var(--color-danger)" : w.type === "warn" ? "var(--color-warning)" : "var(--color-ink-faint)" }}
                            />
                            <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>{w.title}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl p-4 text-center" style={{ background: "var(--color-surface-alt)", border: "1px solid var(--color-border)" }}>
                  <i className="ri-information-line text-sm" style={{ color: "var(--color-ink-faint)" }} />
                  <p className="text-xs mt-2" style={{ color: "var(--color-ink-muted)" }}>Add components to run a compatibility audit.</p>
                </div>
              )}

              {/* Monitoring apps — only shown when Bluetooth-enabled components exist */}
              {monitoringApps.length > 0 && (
                <div className="rounded-2xl p-3 border" style={{ background: "var(--color-surface)", borderColor: "var(--color-border)" }}>
                  <p className="text-[10px] font-bold uppercase tracking-wider mb-2" style={{ color: "var(--color-ink-faint)" }}>Monitoring Apps You&apos;ll Need</p>
                  <p className="text-[10px] mb-2" style={{ color: "var(--color-ink-muted)" }}>
                    These apps are needed because your components have Bluetooth or app connectivity.
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {monitoringApps.map((app) => (
                      <span key={app} className="text-[9px] font-bold px-2 py-1 rounded-full" style={{ background: "color-mix(in srgb, var(--color-learn) 10%, transparent)", color: "var(--color-learn)" }}>
                        {app}
                      </span>
                    ))}
                  </div>
                  {monitoringApps.length > 1 && (
                    <p className="text-[9px] mt-2" style={{ color: "var(--color-warning)" }}>
                      <i className="ri-alert-line text-[8px] mr-0.5" />
                      Multiple monitoring apps means checking different dashboards — consider unifying under one ecosystem.
                    </p>
                  )}
                </div>
              )}
              {monitoringApps.length === 0 && (
                <div className="rounded-2xl p-3 border" style={{ background: "var(--color-surface-subtle)", borderColor: "var(--color-border)" }}>
                  <div className="flex items-center gap-2">
                    <i className="ri-smartphone-line text-sm" style={{ color: "var(--color-ink-faint)" }} />
                    <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                      No Bluetooth-enabled components detected. Add a monitoring device (shunt, BMS, or smart controller) with Bluetooth to enable app monitoring.
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ── STEP 4: Action Plan ── */}
          {step === 4 && (
            <div className="p-5 flex flex-col gap-4">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-success) 10%, transparent)", color: "var(--color-success)" }}>
                  Step 4 of 4
                </span>
                <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Action Plan</span>
              </div>

              {/* Summary */}
              <div className="rounded-2xl p-4" style={{ background: "linear-gradient(135deg, #1e2a1e 0%, #2a3a2a 100%)" }}>
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 flex items-center justify-center rounded-full flex-shrink-0" style={{ background: "rgba(255,255,255,0.10)" }}>
                    <span className="text-2xl font-black text-white">{readiness?.totalScore ?? 0}</span>
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-black text-white">{readiness?.levelLabel ?? "Not Started"}</p>
                    <p className="text-[10px] text-white/50 mt-1">
                      {activeIssues.length} issue{activeIssues.length !== 1 ? "s" : ""} remaining · {okCount}/{defaultChecks.length} defaults confirmed
                    </p>
                  </div>
                </div>
              </div>

              {/* Action items */}
              <div className="flex flex-col gap-2">
                {activeIssues.length > 0 ? (
                  <>
                    <p className="text-[10px] font-black uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Priority Actions</p>
                    {activeIssues.slice(0, 3).map((gap, idx) => (
                      <div key={gap.id} className="flex items-start gap-3 p-3 rounded-xl border" style={{ background: "var(--color-surface)", borderColor: "var(--color-border)" }}>
                        <div className="w-6 h-6 flex items-center justify-center rounded-full flex-shrink-0 text-[10px] font-black text-white" style={{ background: idx === 0 ? "var(--color-danger)" : idx === 1 ? "var(--color-warning)" : "var(--color-ink-faint)" }}>
                          {idx + 1}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{gap.title}</p>
                          <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>{gap.message}</p>
                          {gap.scoreImpact != null && gap.scoreImpact > 0 && (
                            <p className="text-[9px] mt-1" style={{ color: "var(--color-success)" }}>Worth +{gap.scoreImpact} points</p>
                          )}
                        </div>
                        <button
                          onClick={() => handleFixIssue(gap)}
                          className="flex items-center gap-1 px-2 py-1 rounded-lg text-[9px] font-bold text-white cursor-pointer whitespace-nowrap flex-shrink-0"
                          style={{ background: idx === 0 ? "var(--color-danger)" : idx === 1 ? "var(--color-warning)" : "var(--color-ink-faint)" }}
                        >
                          Fix
                        </button>
                      </div>
                    ))}
                  </>
                ) : (
                  <div className="rounded-2xl p-4 text-center" style={{ background: "color-mix(in srgb, var(--color-success) 6%, var(--color-surface))", border: "1px solid color-mix(in srgb, var(--color-success) 20%, var(--color-border))" }}>
                    <i className="ri-check-double-line text-lg" style={{ color: "var(--color-success)" }} />
                    <p className="text-xs font-bold mt-2" style={{ color: "var(--color-ink)" }}>All clear!</p>
                    <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>No critical actions needed. Your rig is in good shape.</p>
                  </div>
                )}
              </div>

              {/* Deep audit CTA */}
              <button
                onClick={handleOpenWattFullAudit}
                className="w-full flex items-center gap-3 p-4 rounded-2xl border text-left cursor-pointer transition-all group"
                style={{ background: "var(--color-surface)", borderColor: "var(--color-border)" }}
              >
                <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-primary) 12%, transparent)" }}>
                  <i className="ri-robot-line text-base" style={{ color: "var(--color-primary)" }} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>Deep Audit with Watt</p>
                  <p className="text-[11px]" style={{ color: "var(--color-ink-muted)" }}>
                    Ask Watt for a detailed walkthrough of every issue and how to fix them in priority order.
                  </p>
                </div>
                <i className="ri-arrow-right-line text-sm flex-shrink-0 opacity-0 group-hover:opacity-60 transition-opacity" style={{ color: "var(--color-primary)" }} />
              </button>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t flex items-center gap-3 flex-shrink-0" style={{ borderColor: "var(--color-border)" }}>
          <button
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl text-sm font-bold border cursor-pointer whitespace-nowrap"
            style={{ background: "var(--color-surface-alt)", borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }}
          >
            Close
          </button>

          {step > 1 && (
            <button
              onClick={() => setStep(step - 1)}
              className="px-4 py-2.5 rounded-xl text-sm font-bold border cursor-pointer whitespace-nowrap"
              style={{ background: "var(--color-surface-alt)", borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }}
            >
              <i className="ri-arrow-left-line mr-1" />Back
            </button>
          )}

          <div className="flex-1" />

          {step < TOTAL_STEPS ? (
            <button
              onClick={() => setStep(step + 1)}
              className="px-6 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap"
              style={{ background: "var(--color-success)" }}
            >
              Next <i className="ri-arrow-right-line ml-1" />
            </button>
          ) : (
            <button
              onClick={onClose}
              className="px-6 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap"
              style={{ background: "var(--color-success)" }}
            >
              <i className="ri-check-line mr-1.5" />Done
            </button>
          )}
        </div>
      </div>
    </div>
    {/* ── Season Copilot Modal ── */}
    {seasonModalOpen && (
      <SeasonCopilotModal
        system={system}
        locationProfile={locationProfile ?? null}
        locationProfiles={[]}
        onSave={handleSeasonSave}
        onClose={() => setSeasonModalOpen(false)}
      />
    )}

    {/* ── Location Copilot Modal ── */}
    {locationModalOpen && (
      <LocationCopilotModal
        system={system}
        locationProfile={locationProfile ?? null}
        locationProfiles={locationProfile ? [locationProfile] : []}
        onSave={handleLocationSave}
        onClose={() => setLocationModalOpen(false)}
      />
    )}
    </Portal>
  );
}