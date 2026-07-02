/**
 * RigHealthValidator — Health score as framework readiness indicator
 *
 * Shows contextual warnings on tool pages when the active rig's health score
 * is below thresholds. The rig becomes the validator that other tools query.
 */

import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useActiveRig } from "@/hooks/useActiveRig";
import { useRigHealthScore } from "@/hooks/useRigHealthScore";
import { loadAllLocationProfiles } from "@/lib/systemData";
import { loadAllLoadProfiles } from "@/pages/rig-hub/loads/data";
import type { OffGridSystem } from "@/lib/systemData";

export type ValidatorSeverity = "info" | "warning" | "critical";

interface HealthBannerProps {
  /** Override: force a specific context instead of auto-detecting */
  context?: "loads" | "trip" | "mppt" | "battery" | "inverter" | "panels" | "general";
  className?: string;
  /** Override: use this system instead of the active rig from the hook */
  system?: OffGridSystem | null;
}

export default function RigHealthValidator({ context, className = "", system: systemProp }: HealthBannerProps) {
  const { activeRig: hookActiveRig, loading } = useActiveRig();
  const activeRig = systemProp ?? hookActiveRig;
  const navigate = useNavigate();
  const locationProfiles = loadAllLocationProfiles();
  const loadProfiles = loadAllLoadProfiles();
  const profile = loadProfiles.find((p) => p.setupId === activeRig?.id);
  const hasLoads = !!profile && (profile.dcLoads.some((l) => l.enabled) || profile.acLoads.some((l) => l.enabled));
  const dailyLoadWh = profile
    ? profile.dcLoads.filter((l) => l.enabled).reduce((s, l) => s + l.watts * l.hoursPerDay * l.qty, 0)
      + profile.acLoads.filter((l) => l.enabled).reduce((s, l) => s + l.watts * l.hoursPerDay * l.qty, 0)
    : 0;

  const health = useRigHealthScore(activeRig, locationProfiles, hasLoads, dailyLoadWh);

  const message = useMemo(() => {
    if (loading || !activeRig) {
      return {
        show: true,
        severity: "info" as ValidatorSeverity,
        text: "No active rig selected. Pick a rig to unlock personalised calculations.",
        action: { label: "Select Rig", path: "/rigs" },
      };
    }

    const ctx = context ?? detectContextFromUrl();
    const score = health.total;

    // Critical: rig is basically empty
    if (score < 20) {
      return {
        show: true,
        severity: "critical" as ValidatorSeverity,
        text: `${activeRig.name} is just getting started. Add core components before using ${ctx} tools.`,
        action: { label: "Complete Rig Setup", path: `/rigs/${activeRig.id}` },
      };
    }

    // Warning: missing key component for this context
    const missing = health.items.filter((i) => !i.isComplete);
    const relevantMissing = missing.filter((m) => isRelevantToContext(m.id, ctx));

    if (score < 60 && relevantMissing.length > 0) {
      const next = relevantMissing[0];
      return {
        show: true,
        severity: "warning" as ValidatorSeverity,
        text: `Missing ${next.label.toLowerCase()} — ${getContextImpact(next.id, ctx)}`,
        action: { label: `Add ${next.label}`, path: `/rigs/${activeRig.id}` },
      };
    }

    // Info: low score but nothing critical for this context
    if (score < 60) {
      return {
        show: true,
        severity: "info" as ValidatorSeverity,
        text: `${activeRig.name} health score is ${score}% — still building out. Calculations may use conservative estimates.`,
        action: health.nextBestAction
          ? { label: health.nextBestAction.label, path: health.nextBestAction.action }
          : undefined,
      };
    }

    return { show: false, severity: "info" as ValidatorSeverity, text: "", action: undefined };
  }, [activeRig, loading, health, context]);

  if (!message.show) return null;

  const styles = {
    info:    { bg: "var(--color-surface-subtle)", border: "var(--color-border)", icon: "ri-information-line",    iconColor: "var(--color-ink-faint)", textColor: "var(--color-ink-muted)" },
    warning: { bg: "bg-warning-50", border: "border-warning-300", icon: "ri-alert-line",           iconColor: "var(--color-warning)", textColor: "var(--color-warning)" },
    critical:{ bg: "bg-danger-50", border: "border-danger-300", icon: "ri-error-warning-line",   iconColor: "var(--color-danger)", textColor: "var(--color-danger)" },
  }[message.severity];

  return (
    <div
      className={`flex items-start gap-3 px-4 py-3 rounded-xl mb-4 ${className}`}
      style={{ background: styles.bg, border: `1px solid ${styles.border}` }}
    >
      <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5" style={{ background: `${styles.iconColor}15` }}>
        <i className={`${styles.icon} text-sm`} style={{ color: styles.iconColor }} />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-xs font-semibold leading-relaxed" style={{ color: styles.textColor }}>
          {message.text}
        </p>
        {message.action && (
          <button
            onClick={() => navigate(message.action!.path)}
            className="mt-1.5 text-[11px] font-bold cursor-pointer whitespace-nowrap"
            style={{ color: styles.iconColor }}
          >
            {message.action.label} <i className="ri-arrow-right-line text-[10px]" />
          </button>
        )}
      </div>
    </div>
  );
}

// ── Helpers ─────────────────────────────────────────────────────────────────

function detectContextFromUrl(): string {
  if (typeof window === "undefined") return "general";
  const path = window.location.pathname;
  if (path.includes("/rigs")) return "loads";
  if (path.includes("/trip")) return "trip";
  if (path.includes("/mppt") || path.includes("/solar")) return "mppt";
  if (path.includes("/battery")) return "battery";
  if (path.includes("/inverter")) return "inverter";
  if (path.includes("/panel")) return "panels";
  return "general";
}

function isRelevantToContext(itemId: string, context: string): boolean {
  const relevanceMap: Record<string, string[]> = {
    loads:     ["voltage", "battery", "power_mode"],
    trip:      ["battery", "solar", "loads", "location"],
    mppt:      ["solar", "voltage", "battery"],
    battery:   ["battery", "voltage", "solar"],
    inverter:  ["inverter", "voltage", "loads"],
    panels:    ["solar", "tilt_shade", "location"],
    general:   ["identity", "voltage", "battery", "solar", "loads"],
  };
  return (relevanceMap[context] ?? relevanceMap.general).includes(itemId);
}

function getContextImpact(itemId: string, context: string): string {
  const impacts: Record<string, Record<string, string>> = {
    loads: {
      voltage:    "calculations need voltage context for accurate sizing",
      battery:    "autonomy estimates won't be available",
      power_mode: "load pre-population and inverter sizing are disabled",
    },
    trip: {
      battery:    "autonomy and trip viability can't be estimated",
      solar:      "generation estimates won't include solar contribution",
      loads:      "power budget needs your load profile",
      location:   "solar forecasts and regional pricing unavailable",
    },
    mppt: {
      solar:      "no panel specs to match against controller limits",
      voltage:    "MPPT compatibility depends on system voltage",
      battery:    "charge rate calculations need battery capacity",
    },
    battery: {
      battery:    "no baseline capacity for upgrade calculations",
      voltage:    "battery bank configuration unknown",
      solar:      "can't estimate recharge time without panel data",
    },
    inverter: {
      inverter:   "no existing inverter to check compatibility against",
      voltage:    "inverter sizing depends on system voltage",
      loads:      "peak load calculations need your load profile",
    },
    panels: {
      solar:      "no panel specs for positioning calculations",
      tilt_shade: "optimal tilt uses default values instead of your setup",
      location:   "sun path calculations use default coordinates",
    },
    general: {
      identity:   "personalised features are disabled",
      voltage:    "all electrical calculations use defaults",
      battery:    "capacity and autonomy estimates unavailable",
      solar:      "generation estimates unavailable",
      loads:      "energy balance and daily forecasts disabled",
    },
  };
  return impacts[context]?.[itemId] ?? impacts.general?.[itemId] ?? "this feature works best with complete rig data";
}