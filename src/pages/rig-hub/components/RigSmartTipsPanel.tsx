/**
 * RigSmartTipsPanel — Slide-out help drawer for the rig hub
 *
 * Contextual smart tips based on the rig's actual data.
 * P0 = critical (red), P1 = medium (amber), P2 = low (green)
 */

import { useMemo, useState } from "react";
import type { OffGridSystem, LocationProfile } from "@/lib/systemData";
import { SYSTEM_TYPE_META } from "@/lib/systemData";
import { getEffectiveComponents, systemHasPortableArray, systemTotalSolarW } from "@/lib/componentsBridge";

interface SmartTip {
  id: string;
  priority: "P0" | "P1" | "P2";
  icon: string;
  title: string;
  body: string;
  action: string;
  actionPath?: string;
}

export function generateSmartTips(system: OffGridSystem, locationProfile: LocationProfile | null): SmartTip[] {
  const tips: SmartTip[] = [];
  const ai = (system as Record<string, unknown>).atomicInventory as Record<string, unknown> | null | undefined;
  const ec = getEffectiveComponents(system);
  const systemType = system.type;
  const meta = SYSTEM_TYPE_META[systemType];

  // ── Inverter charger detection ──────────────────────────────────────────
  if (ai?.inverters && Array.isArray(ai.inverters) && ai.inverters.length > 0) {
    const inv = ai.inverters[0] as Record<string, unknown>;
    const modelName = ((inv.model as string) || "").toUpperCase();
    const isInverterCharger = modelName.includes("INVERTER CHARGER") || modelName.includes("HF") || modelName.includes("CHARGER") || modelName.includes("MULTIPLUS");
    if (isInverterCharger && !inv.hasCharger) {
      tips.push({
        id: "inverter-charger-undetected",
        priority: "P0",
        icon: "ri-flashlight-line",
        title: "Inverter charger not detected",
        body: `Your "${inv.model}" has a built-in AC charger but it\'s not flagged in the database. This affects your health score and shore power planning.`,
        action: "Fix in Components tab",
        actionPath: `/rigs/${system.id}?tab=components`,
      });
    }
  }

  // ── Array topology — bidirectional linking ─────────────────────────────
  // Checks controller→array (sourceSolarArrayIds) AND array→controller (linkedMpptId)
  // Skips DC-DC-only controllers that don't need solar panels
  if (ai?.chargeControllers && Array.isArray(ai.chargeControllers)) {
    const solarArrays = (ai.solarArrays as Array<Record<string, unknown>> | undefined) ?? [];
    const orphanControllers = (ai.chargeControllers as Array<Record<string, unknown>>).filter((c) => {
      const caps = (c.controllerType as string) || "";
      // Skip DC-DC-only / AC-only / non-solar controllers
      if (caps === "dcdc" || caps === "dcdc_ac" || caps === "ac_charger" || caps === "other") return false;
      // Check controller→array
      const hasSourceIds = Array.isArray(c.sourceSolarArrayIds) && (c.sourceSolarArrayIds as string[]).length > 0;
      if (hasSourceIds) return false;
      // Check array→controller (backward link)
      const hasBackwardLink = solarArrays.some((a) => a.linkedMpptId === c.id && a.isActive !== false);
      if (hasBackwardLink) return false;
      return true;
    });
    if (orphanControllers.length > 0 && solarArrays.length > 0) {
      const names = orphanControllers.map((c) => c.model as string).join(", ");
      tips.push({
        id: "orphan-controllers",
        priority: "P0",
        icon: "ri-cpu-line",
        title: "Charge controllers not linked to arrays",
        body: `${names} ${orphanControllers.length === 1 ? "has" : "have"} no solar arrays linked. Your MPPT total and health score will be wrong until this is fixed.`,
        action: "Fix in Components tab",
        actionPath: `/rigs/${system.id}?tab=components`,
      });
    }
  }

  // ── Unverified defaults ──────────────────────────────────────────────────
  const hasPanelTilt = (system.panelTilt !== null && system.panelTilt !== undefined)
    || (locationProfile?.tilt !== null && locationProfile?.tilt !== undefined);
  const hasRoofDirection = (system.roofDirection !== null && system.roofDirection !== undefined)
    || (locationProfile?.roofDirection !== null && locationProfile?.roofDirection !== undefined);
  const hasShadeRisk = (system.shadeRisk !== null && system.shadeRisk !== undefined)
    || (locationProfile?.shadeRisk !== null && locationProfile?.shadeRisk !== undefined);
  const hasSeasons = (locationProfile?.selectedSeasons?.length ?? 0) > 0;
  const hasAutonomy = (locationProfile?.autonomyDays !== null && locationProfile?.autonomyDays !== undefined)
    || (system.autonomyDays !== null && system.autonomyDays !== undefined);

  const unverifiedDefaults: string[] = [];
  if (!hasPanelTilt) unverifiedDefaults.push("tilt");
  if (!hasRoofDirection) unverifiedDefaults.push("azimuth");
  if (!hasShadeRisk) unverifiedDefaults.push("soiling");
  if (!hasSeasons) unverifiedDefaults.push("seasons");
  if (!hasAutonomy) unverifiedDefaults.push("autonomy");

  if (unverifiedDefaults.length > 0) {
    tips.push({
      id: "unverified-defaults",
      priority: "P1",
      icon: "ri-shield-check-line",
      title: `${unverifiedDefaults.length} wizard default${unverifiedDefaults.length !== 1 ? "s" : ""} not yet verified`,
      body: `Your rig is missing confirmed values for ${unverifiedDefaults.join(", ")}. Review them in your location or rig settings so solar forecasts and health scores are accurate.`,
      action: "Verify defaults in Dashboard",
      actionPath: `/rigs/${system.id}?tab=overview`,
    });
  }

  // ── Selected seasons ────────────────────────────────────────────────────
  const selectedSeasons = locationProfile?.selectedSeasons ?? [];
  if (selectedSeasons.length === 0) {
    tips.push({
      id: "no-seasons",
      priority: "P1",
      icon: "ri-calendar-2-line",
      title: "No seasons configured",
      body: "Your rig doesn\'t know when you travel. Solar forecasts and health scoring use worst-case season data. Set your seasons for accurate results.",
      action: "Set seasons in Location tab",
      actionPath: `/rigs/${system.id}?tab=location`,
    });
  }

  // ── Alternator default ──────────────────────────────────────────────────
  const alternatorData = (system as Record<string, unknown>).alternator as { amps: number; is_default?: boolean } | null;
  if (meta?.hasAlternator && ec.dcdc && alternatorData?.is_default === true) {
    tips.push({
      id: "alternator-default",
      priority: "P1",
      icon: "ri-car-line",
      title: "Alternator size is a default — verify it",
      body: `Your DC-DC charger needs your alternator size for accurate charging calculations. We\'ve defaulted to ${alternatorData.amps}A for a ${meta.label}. Update this if your vehicle is different.`,
      action: "Update in Identity tab",
      actionPath: `/rigs/${system.id}?tab=rig`,
    });
  }

  // ── Portable array without fixed coverage ──────────────────────────────
  const hasPortable = systemHasPortableArray(system);
  const totalSolar = systemTotalSolarW(system);
  const sunHours = locationProfile?.avgSunHours ?? 4;
  const fixedSolar = totalSolar - (hasPortable ? (ai?.solarArrays as Array<Record<string, unknown>> | undefined ?? []).filter((a) => a.mountType === "portable-ground" || a.mountType === "portable-roof").reduce((s, a) => s + (a.wattsPerPanel as number) * (a.qty as number), 0) : 0);
  if (hasPortable && fixedSolar > 0 && sunHours > 0) {
    const fixedDailyYield = fixedSolar * sunHours * 0.75;
    const likelyNeedsWh = Math.max(1000, fixedSolar * 2);
    if (fixedDailyYield < likelyNeedsWh) {
      const sunHoursNote = locationProfile
        ? `at ${sunHours}h peak sun${sunHours <= 2.5 ? " (location may be approximate — add a precise location for a better estimate)" : ""}`
        : "using a 4h default — add your location for a real number";

      tips.push({
        id: "portable-needed",
        priority: "P1",
        icon: "ri-tent-line",
        title: "Fixed panels alone may not cover your loads",
        body: `Your ${fixedSolar}W of fixed panels generates ~${Math.round(fixedDailyYield)}Wh/day (${sunHoursNote}). Consider deploying your portable array on low-sun days or add a load profile for a precise check.`,
        action: "Check solar forecast",
        actionPath: `/solar-forecast?systemId=${system.id}`,
      });
    }
  }

  // ── Location fine-tuning ────────────────────────────────────────────────
  if (locationProfile) {
    const sysTilt = system.panelTilt;
    const locTilt = locationProfile.tilt;
    if (sysTilt !== null && sysTilt !== undefined && locTilt !== null && locTilt !== undefined && sysTilt !== locTilt) {
      tips.push({
        id: "tilt-mismatch",
        priority: "P1",
        icon: "ri-sun-line",
        title: "Panel tilt mismatch detected",
        body: `Your location profile says ${locTilt}° tilt but your solar arrays use ${sysTilt}°. Update your location profile to match your actual panel angle for accurate forecasts.`,
        action: "Edit location profile",
        actionPath: `/rigs/${system.id}?tab=location`,
      });
    }

    if (locationProfile.avgSunHours !== null && locationProfile.avgSunHours <= 2.5) {
      const hasPreciseCoords = locationProfile.lat != null && locationProfile.lon != null;
      const locationName = locationProfile.locationName || locationProfile.name || "your area";
      const isBroadLocation = !hasPreciseCoords ||
        (locationName.split(",").length <= 1 && locationName.split(" ").length <= 2);

      const body = isBroadLocation
        ? `Your location uses ${locationProfile.avgSunHours}h peak sun hours. This looks like a broad region (e.g. "${locationName}") — add a more specific location like a city or suburb to get accurate ERA5 satellite sun hours for your exact area.`
        : `Your location uses ${locationProfile.avgSunHours}h peak sun hours. This may be a default value — ${locationName} likely gets more sun. Update your location profile for accurate solar forecasts.`;

      tips.push({
        id: "low-sun-hours",
        priority: "P1",
        icon: "ri-cloud-line",
        title: "Sun hours look very low",
        body,
        action: isBroadLocation ? "Add precise location" : "Update location profile",
        actionPath: `/rigs/${system.id}?tab=location`,
      });
    }
  }

  // ── Completion status items ──────────────────────────────────────────────
  const completion = (system as Record<string, unknown>).completion_status as Record<string, { completed: boolean }> | null;
  if (completion) {
    // Single build progress tip — wiring details moved to Project Hub
    const buildKeys = ["cable_runs", "fuse_sizing", "busbar", "grounding", "lvd"] as const;
    const pendingBuild = buildKeys.filter((k) => !completion[k]?.completed);
    if (pendingBuild.length > 0) {
      tips.push({
        id: "build-progress-incomplete",
        priority: "P2",
        icon: "ri-hammer-line",
        title: `${pendingBuild.length} wiring item${pendingBuild.length !== 1 ? "s" : ""} not yet completed`,
        body: `${pendingBuild.map((k) => k.replace(/_/g, " ")).join(", ")} — complete these in the Project Hub to improve your infrastructure score.`,
        action: "Open Project Hub",
        actionPath: "/project-hub",
      });
    }

    if (!completion.monitoring?.completed) {
      const isLifepo4 = ai?.batteries && Array.isArray(ai.batteries) && (ai.batteries as Array<Record<string, unknown>>).some((b) => b.chemistry === "lifepo4");
      tips.push({
        id: "monitoring-incomplete",
        priority: "P2",
        icon: "ri-bar-chart-box-line",
        title: isLifepo4 ? "No battery monitor configured — recommended for LiFePO4" : "No battery monitor configured",
        body: isLifepo4
          ? "LiFePO4 batteries benefit from a battery monitor or shunt for accurate SOC tracking. Without one, you\'re guessing your state of charge."
          : "A battery monitor lets you track your real state of charge and catch issues early.",
        action: "Add monitoring device",
        actionPath: `/rigs/${system.id}?tab=components`,
      });
    }
  }

  return tips;
}

const PRIORITY_CONFIG: Record<string, { color: string; bg: string; label: string }> = {
  P0: { color: "var(--color-danger)", bg: "color-mix(in srgb, var(--color-danger) 8%, var(--color-surface))", label: "Critical" },
  P1: { color: "var(--color-warning)", bg: "color-mix(in srgb, var(--color-warning) 8%, var(--color-surface))", label: "Recommended" },
  P2: { color: "var(--color-success)", bg: "color-mix(in srgb, var(--color-success) 8%, var(--color-surface))", label: "Low" },
};

interface Props {
  system: OffGridSystem;
  locationProfile: LocationProfile | null;
  open: boolean;
  onClose: () => void;
  onNavigate: (path: string) => void;
}

export default function RigSmartTipsPanel({ system, locationProfile, open, onClose, onNavigate }: Props) {
  const [dismissedTips, setDismissedTips] = useState<Set<string>>(new Set());

  const allTips = useMemo(() => generateSmartTips(system, locationProfile), [system, locationProfile]);
  const tips = allTips.filter((t) => !dismissedTips.has(t.id));

  const p0 = tips.filter((t) => t.priority === "P0");
  const p1 = tips.filter((t) => t.priority === "P1");
  const p2 = tips.filter((t) => t.priority === "P2");

  const handleDismiss = (id: string) => {
    setDismissedTips((prev) => new Set([...prev, id]));
  };

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-40 bg-black/20 backdrop-blur-sm"
          onClick={onClose}
        />
      )}

      <div
        className="fixed right-0 top-0 bottom-0 z-50 w-full max-w-[420px] overflow-y-auto transition-transform duration-300 ease-out"
        style={{
          background: "var(--color-surface)",
          borderLeft: "1px solid var(--color-border)",
          transform: open ? "translateX(0)" : "translateX(100%)",
        }}
      >
        <div
          className="sticky top-0 z-10 flex items-center justify-between px-5 py-4"
          style={{
            background: "var(--color-surface)",
            borderBottom: "1px solid var(--color-border)",
          }}
        >
          <div>
            <h2 className="text-base font-black" style={{ color: "var(--color-ink)" }}>Smart Tips</h2>
            <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>
              {tips.length} tip{tips.length !== 1 ? "s" : ""} · {p0.length} critical
            </p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer"
            style={{ background: "var(--color-surface-subtle)", color: "var(--color-ink-faint)" }}
          >
            <i className="ri-close-line text-sm" />
          </button>
        </div>

        <div className="p-5 space-y-3">
          {tips.length === 0 && (
            <div className="text-center py-10">
              <div className="w-12 h-12 flex items-center justify-center rounded-2xl mx-auto mb-3" style={{ background: "color-mix(in srgb, var(--color-success) 10%, var(--color-surface))" }}>
                <i className="ri-check-double-line text-xl" style={{ color: "var(--color-success)" }} />
              </div>
              <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>No tips right now</p>
              <p className="text-xs mt-1" style={{ color: "var(--color-ink-faint)" }}>Your rig looks complete. Keep it up!</p>
            </div>
          )}

          {[...p0, ...p1, ...p2].map((tip) => {
            const cfg = PRIORITY_CONFIG[tip.priority];
            return (
              <div
                key={tip.id}
                className="rounded-xl overflow-hidden"
                style={{ background: "var(--color-card)", border: `1px solid var(--color-border)` }}
              >
                <div className="p-4">
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: cfg.bg }}>
                      <i className={`${tip.icon} text-sm`} style={{ color: cfg.color }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full" style={{ background: cfg.bg, color: cfg.color }}>
                          {cfg.label}
                        </span>
                      </div>
                      <p className="text-xs font-bold mb-1" style={{ color: "var(--color-ink)" }}>{tip.title}</p>
                      <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{tip.body}</p>
                    </div>
                    <button
                      onClick={() => handleDismiss(tip.id)}
                      className="w-6 h-6 flex items-center justify-center rounded cursor-pointer flex-shrink-0 hover:opacity-70"
                      style={{ color: "var(--color-ink-faint)" }}
                      title="Dismiss"
                    >
                      <i className="ri-close-line text-xs" />
                    </button>
                  </div>

                  {tip.actionPath && (
                    <button
                      onClick={() => { onNavigate(tip.actionPath!); onClose(); }}
                      className="mt-3 flex items-center gap-1.5 text-[10px] font-bold px-3 py-1.5 rounded-lg cursor-pointer whitespace-nowrap hover:opacity-80"
                      style={{ background: cfg.bg, color: cfg.color, border: `1px solid ${cfg.color}25` }}
                    >
                      <i className="ri-external-link-line text-[10px]" />
                      {tip.action}
                    </button>
                  )}
                </div>
              </div>
            );
          })}

          <div className="pt-3 border-t" style={{ borderColor: "var(--color-border)" }}>
            <p className="text-[11px] font-bold mb-2" style={{ color: "var(--color-ink-muted)" }}>
              <i className="ri-question-line mr-1" />
              Understanding your health score
            </p>
            <div className="space-y-1.5 text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
              <p>• <strong>Battery</strong> — capacity for your daily loads + autonomy days</p>
              <p>• <strong>Solar</strong> — enough panels to cover worst-season daily needs</p>
              <p>• <strong>Inverter</strong> — sized for your peak AC load</p>
              <p>• <strong>AC charging</strong> — inverter/charger for shore power connection</p>
              <p>• <strong>DC-DC</strong> — alternator charger for driving charging</p>
              <p>• <strong>Distribution</strong> — cables, fuses, busbars, grounding logged</p>
              <p>• <strong>Monitoring</strong> — battery monitor or BMS configured</p>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}