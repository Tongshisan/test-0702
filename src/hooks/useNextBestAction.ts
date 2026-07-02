/**
 * useNextBestAction — reads rig state and returns a single, clear next action.
 *
 * Priority order:
 * 1. Check readiness.gaps first — the most specific, actionable gap wins
 * 2. No loads → add first load
 * 3. Loads but no components → run component wizard
 * 4. Components but no location → set location
 * 5. Location but no monitoring → connect monitoring
 * 6. Everything good → plan first trip
 */

import { useMemo } from "react";
import type { OffGridSystem, LocationProfile } from "@/lib/systemData";
import type { ReadinessGap } from "@/hooks/useRigReadiness";
import { systemHasBattery, systemHasSolar, systemHasMppt, getEffectiveComponents } from "@/lib/componentsBridge";

export interface NextBestAction {
  id: string;
  headline: string;
  sub: string;
  cta: string;
  path: string;
  icon: string;
  color: string;
  /** 0–100 — how complete the rig is overall */
  completionPct: number;
  /** If this action came from a gap, the gap id */
  gapId?: string;
}

interface RigState {
  system: OffGridSystem | null;
  locationProfile: LocationProfile | null;
  hasLoads: boolean;
  isMonitoringConnected: boolean;
  /** Gaps from useRigReadiness — checked first for most specific action */
  gaps?: ReadinessGap[];
  /** User-acknowledged gap ids — these are skipped */
  acknowledgedGapIds?: Set<string>;
}

export function useNextBestAction(state: RigState): NextBestAction {
  return useMemo(() => {
    const { system, locationProfile, hasLoads, isMonitoringConnected, gaps = [], acknowledgedGapIds = new Set() } = state;

    const hasComponents = system
      ? systemHasBattery(system) || systemHasSolar(system) || systemHasMppt(system)
      : false;
    const hasLocation = !!locationProfile;

    // ── Hardware monitoring capability check ──
    // Only suggest connecting monitoring if the rig has hardware from a brand
    // that actually offers monitoring APIs (Victron, Renogy, EcoFlow, Bluetti)
    const ec = system ? getEffectiveComponents(system) : null;
    const componentBrands = [
      ec?.battery?.brand,
      ec?.panels?.brand,
      ec?.mppt?.brand,
      ec?.inverter?.brand,
      ec?.dcdc?.brand,
    ].filter(Boolean).map((b) => String(b).toLowerCase());

    const isPowerStation = system?.type === "powerstation" || system?.type === "portable_power";

    const hasMonitoringHardware = isPowerStation || componentBrands.some((b) =>
      b.includes("victron") ||
      b.includes("renogy") ||
      b.includes("ecoflow") ||
      b.includes("bluetti") ||
      b.includes("jackery") ||
      b.includes("goal zero")
    );

    // Calculate rough completion %
    let done = 0;
    if (hasLoads) done += 25;
    if (hasComponents) done += 25;
    if (hasLocation) done += 25;
    if (isMonitoringConnected) done += 25;

    // ── 1. Check unacknowledged gaps first — most specific, actionable ──
    const unackGaps = gaps.filter((g) => !acknowledgedGapIds.has(g.id));
    const topGap = unackGaps[0];
    if (topGap) {
      const gapColor = topGap.severity === "critical" ? "var(--color-danger)" : topGap.severity === "important" ? "var(--color-warning)" : "var(--color-ink-faint)";
      return {
        id: `gap-${topGap.id}`,
        headline: topGap.title,
        sub: topGap.message,
        cta: topGap.fixLabel ?? "Fix now",
        path: topGap.fixPath ?? "#components",
        icon: topGap.severity === "critical" ? "ri-error-warning-line" : "ri-alert-line",
        color: gapColor,
        completionPct: done,
        gapId: topGap.id,
      };
    }

    // ── 2. Static priority ladder (fallback when no gaps) ──
    if (!hasLoads) {
      // Use encouraging language when components are already configured (high completion)
      const rigHasComponents = system ? (systemHasBattery(system) || systemHasSolar(system) || systemHasMppt(system)) : false;
      return {
        id: "add-loads",
        headline: rigHasComponents
          ? "Add your loads to complete energy budgeting"
          : "Tell us what you want to power",
        sub: rigHasComponents
          ? "Your components are configured. Adding appliances lets us calculate daily energy use, autonomy days, and whether your solar covers your needs."
          : "List your appliances \u2014 fridge, lights, laptop, water pump. This drives every component recommendation downstream.",
        cta: "Add loads",
        path: "/rigs",
        icon: "ri-plug-line",
        color: "var(--color-accent)",
        completionPct: done,
      };
    }

    if (!hasComponents) {
      return {
        id: "run-wizard",
        headline: "Now let's size your battery and solar",
        sub: "Your loads are in. The Component Wizard uses them to recommend the right battery, panels, MPPT, and inverter — sized exactly for your setup.",
        cta: "Run Component Wizard",
        path: "/components",
        icon: "ri-magic-line",
        color: "var(--color-learn)",
        completionPct: done,
      };
    }

    if (!hasLocation) {
      return {
        id: "add-location",
        headline: "Add where you camp for solar forecasts",
        sub: "Without a location, we can't check if your solar array covers your loads or calculate your battery autonomy for real trips.",
        cta: "Set your location",
        path: "/rigs",
        icon: "ri-map-pin-add-line",
        color: "var(--color-info)",
        completionPct: done,
      };
    }

    if (!isMonitoringConnected && hasMonitoringHardware) {
      return {
        id: "connect-monitoring",
        headline: "Connect monitoring to track real-time stats",
        sub: "Pull live battery SOC, solar yield, and charge state from Victron VRM or Renogy ONE directly into your dashboard.",
        cta: "Connect monitoring",
        path: "/monitoring-connect",
        icon: "ri-wifi-line",
        color: "var(--color-success)",
        completionPct: done,
      };
    }

    return {
      id: "plan-trip",
      headline: "Your rig is dialled in — plan your first trip",
      sub: "Trip planner checks your battery capacity against the destination's solar hours and your daily loads. No nasty surprises.",
      cta: "Plan a trip",
      path: "/trip-planner",
      icon: "ri-map-2-line",
      color: "var(--color-connect)",
      completionPct: done,
    };
  }, [state]);
}
