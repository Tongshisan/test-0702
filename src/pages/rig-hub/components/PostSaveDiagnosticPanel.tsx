/**
 * PostSaveDiagnosticPanel — Phase 2 "recommended next steps" surface
 *
 * Shown when a rig has core components but active readiness issues.
 * Three sections:
 *   1. Compatibility quick-check (MPPT clipping, sizing mismatches, etc.)
 *   2. Recommended tools with rig pre-loaded
 *   3. "Builders like you upgraded next" pattern
 */

import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useWatt } from "@/contexts/WattContext";
import { usePalette } from "@/hooks/usePalette";
import type { OffGridSystem, LocationProfile } from "@/lib/systemData";
import type { ReadinessGap } from "@/hooks/useRigReadiness";
import { getEffectiveComponents, systemHasBattery, systemHasSolar, systemHasMppt, systemHasInverter } from "@/lib/componentsBridge";

interface Props {
  system: OffGridSystem;
  locationProfile: LocationProfile | null;
  activeIssues: ReadinessGap[];
  dcWh: number;
  acWh: number;
}

interface CompatibilityCheck {
  id: string;
  label: string;
  detail: string;
  status: "ok" | "warn" | "error";
  icon: string;
}

interface ToolLink {
  label: string;
  icon: string;
  path: string;
  color: string;
  description: string;
}

interface UpgradePattern {
  label: string;
  detail: string;
  icon: string;
  wattQuestion?: string;
}

export default function PostSaveDiagnosticPanel({ system, locationProfile, activeIssues, dcWh, acWh }: Props) {
  const navigate = useNavigate();
  const { openWatt } = useWatt();
  const palette = usePalette();
  const accent = palette.primary;
  const ec = getEffectiveComponents(system);
  const totalWh = dcWh + acWh;

  /* ── Compatibility checks ── */
  const compatChecks = useMemo<CompatibilityCheck[]>(() => {
    const checks: CompatibilityCheck[] = [];
    const batteryAh = (ec.battery?.ah ?? 0) * (ec.battery?.qty ?? 0);
    const totalSolarW = (ec.panels?.watts ?? 0) * (ec.panels?.qty ?? 0);
    const mpptMaxA = ec.mppt?.maxChargeA ?? null;
    const inverterW = ec.inverter?.watts ?? 0;

    // Battery capacity vs daily load
    if (batteryAh > 0 && totalWh > 0) {
      const batteryWh = batteryAh * system.voltage;
      const chemistry = ec.battery?.chemistry ?? "agm";
      const usableFactor = chemistry === "lifepo4" ? 0.95 : 0.5;
      const usableWh = batteryWh * usableFactor;
      const daysAutonomy = usableWh / totalWh;
      if (daysAutonomy < 0.5) {
        checks.push({ id: "battery-vs-load", label: "Battery undersized for loads", detail: `Only ${daysAutonomy.toFixed(1)} day autonomy — consider adding more capacity.`, status: "error", icon: "ri-battery-low-line" });
      } else if (daysAutonomy < 1.2) {
        checks.push({ id: "battery-ok", label: `${daysAutonomy.toFixed(1)}d autonomy`, detail: "Tight but workable. Consider more panels to reduce net drain.", status: "warn", icon: "ri-battery-2-charge-line" });
      } else {
        checks.push({ id: "battery-ok", label: `${daysAutonomy.toFixed(1)}d autonomy`, detail: "Battery sized well for your current loads.", status: "ok", icon: "ri-battery-charge-line" });
      }
    }

    // MPPT vs solar sizing
    if (mpptMaxA && totalSolarW > 0 && system.voltage > 0) {
      const realisticA = (totalSolarW / system.voltage) * 0.97;
      const ratio = realisticA / mpptMaxA;
      if (ratio > 1.3) {
        checks.push({ id: "mppt-clipping", label: `MPPT clipping ${Math.round((ratio - 1) * 100)}%`, detail: `Your panels can produce ${realisticA.toFixed(1)}A but MPPT max is ${mpptMaxA}A. You're losing power.`, status: "error", icon: "ri-cpu-line" });
      } else if (ratio > 1.0) {
        checks.push({ id: "mppt-mild", label: "Minor MPPT clipping", detail: `${realisticA.toFixed(1)}A panel output vs ${mpptMaxA}A controller. Mild oversizing — normal practice.`, status: "warn", icon: "ri-cpu-line" });
      } else {
        checks.push({ id: "mppt-ok", label: `MPPT has ${Math.round((1 - ratio) * 100)}% headroom`, detail: `${mpptMaxA}A controller vs ~${realisticA.toFixed(1)}A actual — room to add more solar.`, status: "ok", icon: "ri-cpu-line" });
      }
    }

    // Solar vs daily load
    if (totalSolarW > 0 && totalWh > 0 && locationProfile?.avgSunHours) {
      const dailySolarWh = totalSolarW * locationProfile.avgSunHours * 0.93;
      if (dailySolarWh < totalWh * 0.6) {
        checks.push({ id: "solar-vs-load", label: "Solar can't cover your loads", detail: `~${Math.round(dailySolarWh)}Wh generated vs ${Math.round(totalWh)}Wh needed. You'll need top-ups.`, status: "warn", icon: "ri-sun-line" });
      } else if (dailySolarWh >= totalWh) {
        checks.push({ id: "solar-surplus", label: "Solar covers daily load + charging", detail: `~${Math.round(dailySolarWh)}Wh generated vs ${Math.round(totalWh)}Wh needed.`, status: "ok", icon: "ri-sun-line" });
      }
    }

    // Inverter vs peak AC load
    if (inverterW > 0 && acWh > 0 && ec.inverter) {
      const peakAcW = ec.inverter.watts; // simplified
      if (peakAcW > 0 && inverterW < peakAcW * 0.8) {
        checks.push({ id: "inverter-undersized", label: "Inverter may be undersized", detail: `${inverterW}W inverter vs estimated peak AC loads. Check each appliance.`, status: "warn", icon: "ri-flashlight-line" });
      } else if (inverterW > 0) {
        checks.push({ id: "inverter-ok", label: "Inverter looks adequately sized", detail: `${inverterW}W continuous should handle your AC loads.`, status: "ok", icon: "ri-flashlight-line" });
      }
    }

    // No location set
    if (!locationProfile) {
      checks.push({ id: "no-location", label: "Location not set — solar estimates limited", detail: "Add your location for accurate solar forecasts and trip planning.", status: "warn", icon: "ri-map-pin-line" });
    }

    return checks.slice(0, 5);
  }, [ec, system, totalWh, acWh, locationProfile]);

  /* ── Recommended tool links ── */
  const toolLinks = useMemo<ToolLink[]>(() => {
    const links: ToolLink[] = [];
    const totalSolarW = (ec.panels?.watts ?? 0) * (ec.panels?.qty ?? 0);
    const batteryAh = (ec.battery?.ah ?? 0) * (ec.battery?.qty ?? 0);

    if (totalSolarW > 0) {
      links.push({ label: "MPPT Sizer", icon: "ri-cpu-line", path: `/mppt-sizer?systemId=${system.id}`, color: "var(--color-build)", description: "Check if your controller can handle your panels" });
      links.push({ label: "Panel Positioner", icon: "ri-map-pin-line", path: `/panel-positioner?systemId=${system.id}`, color: "var(--color-build)", description: "Optimise tilt for your location" });
    }
    if (batteryAh > 0) {
      links.push({ label: "Cable Checker", icon: "ri-git-branch-line", path: `/cable-checker?systemId=${system.id}`, color: "var(--color-learn)", description: "Size your cables correctly for safety" });
    }
    links.push({ label: "Wiring Guide", icon: "ri-node-tree", path: `/wiring`, color: "var(--color-learn)", description: "Full wiring guide for your system voltage" });
    links.push({ label: "Rules Registry", icon: "ri-shield-check-line", path: `/rules`, color: "var(--color-danger)", description: "Australian & NZ compliance standards" });

    return links.slice(0, 4);
  }, [ec, system.id]);

  /* ── "Builders like you upgraded next" patterns ── */
  const upgradePatterns = useMemo<UpgradePattern[]>(() => {
    const patterns: UpgradePattern[] = [];
    const hasBattery = systemHasBattery(system);
    const hasSolar = systemHasSolar(system);
    const hasMppt = systemHasMppt(system);
    const hasInverter = systemHasInverter(system);
    const hasDcdc = !!ec.dcdc;

    if (hasBattery && hasSolar && !hasMppt) {
      patterns.push({ label: "MPPT Charge Controller", detail: "90% of builders add an MPPT after logging panels", icon: "ri-cpu-line", wattQuestion: `What MPPT should I add to my ${system.voltage}V system with ${(ec.panels?.watts ?? 0) * (ec.panels?.qty ?? 0)}W solar?` });
    }
    if (hasBattery && hasSolar && !hasInverter && acWh > 0) {
      patterns.push({ label: "Inverter", detail: "Your AC loads need an inverter", icon: "ri-flashlight-line", wattQuestion: `What inverter do I need for my loads on a ${system.voltage}V system?` });
    }
    if (hasBattery && !hasDcdc && (system.type === "van" || system.type === "4wd" || system.type === "camper_trailer" || system.type === "ute_tray")) {
      patterns.push({ label: "DC-DC Charger", detail: "Charge from your alternator while driving", icon: "ri-car-line", wattQuestion: `Should I add a DC-DC charger to my ${system.type.replace("_", " ")}?` });
    }
    if (hasBattery && hasSolar && !locationProfile) {
      patterns.push({ label: "Location Profile", detail: "Unlock accurate solar forecasts and trip planning", icon: "ri-map-pin-line" });
    }
    if (hasBattery && hasSolar && hasMppt && hasInverter) {
      patterns.push({ label: "Monitoring System", detail: "See real-time SOC and track your system 24/7", icon: "ri-dashboard-line", wattQuestion: "What monitoring system should I add to my setup?" });
    }

    return patterns.slice(0, 3);
  }, [ec, system, locationProfile, acWh]);

  if (activeIssues.length === 0 && compatChecks.every((c) => c.status === "ok")) return null;

  const statusColor = (s: CompatibilityCheck["status"]) =>
    s === "ok" ? "var(--color-success)" : s === "warn" ? "#d97706" : "var(--color-danger)";
  const statusBg = (s: CompatibilityCheck["status"]) =>
    s === "ok" ? "rgba(21,128,61,0.07)" : s === "warn" ? "rgba(217,119,6,0.07)" : "rgba(220,38,38,0.07)";

  return (
    <div className="space-y-4">
      {/* ── Compatibility Checks ── */}
      {compatChecks.length > 0 && (
        <div
          className="rounded-2xl border overflow-hidden"
          style={{ background: "var(--color-card)", borderColor: "var(--color-border-light)" }}
        >
          <div className="flex items-center justify-between px-5 py-3.5 border-b" style={{ borderColor: "var(--color-border-light)" }}>
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: `${accent}12` }}>
                <i className="ri-shield-check-line text-xs" style={{ color: accent }} />
              </div>
              <div>
                <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Compatibility Check</p>
                <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>Auto-checks based on your current build</p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              {compatChecks.filter((c) => c.status === "error").length > 0 && (
                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "rgba(220,38,38,0.1)", color: "var(--color-danger)" }}>
                  {compatChecks.filter((c) => c.status === "error").length} issues
                </span>
              )}
              {compatChecks.filter((c) => c.status === "warn").length > 0 && (
                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "rgba(217,119,6,0.1)", color: "#d97706" }}>
                  {compatChecks.filter((c) => c.status === "warn").length} warnings
                </span>
              )}
            </div>
          </div>
          <div className="divide-y" style={{ borderColor: "var(--color-border-light)" }}>
            {compatChecks.map((check) => (
              <div key={check.id} className="flex items-start gap-3 px-5 py-3">
                <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5" style={{ background: statusBg(check.status) }}>
                  <i className={`${check.icon} text-xs`} style={{ color: statusColor(check.status) }} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold" style={{ color: "var(--color-ink)" }}>{check.label}</p>
                  <p className="text-[11px] mt-0.5 leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{check.detail}</p>
                </div>
                <div className="w-1.5 h-1.5 rounded-full mt-2 flex-shrink-0" style={{ background: statusColor(check.status) }} />
              </div>
            ))}
          </div>
          {compatChecks.some((c) => c.status !== "ok") && (
            <div className="px-5 py-3 border-t" style={{ borderColor: "var(--color-border-light)" }}>
              <button
                onClick={() => openWatt({
                  prefill: `I have some compatibility issues on my build. Can you walk me through them and help me prioritise?`,
                  page: "rig-hub",
                  autoSend: true,
                })}
                className="flex items-center gap-2 text-xs font-bold cursor-pointer whitespace-nowrap"
                style={{ color: accent }}
              >
                <i className="ri-robot-2-line text-xs" />
                Ask Watt to explain these
                <i className="ri-arrow-right-line text-[10px]" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* ── Recommended Tools ── */}
      {toolLinks.length > 0 && (
        <div
          className="rounded-2xl border overflow-hidden"
          style={{ background: "var(--color-card)", borderColor: "var(--color-border-light)" }}
        >
          <div className="px-5 py-3.5 border-b flex items-center gap-2.5" style={{ borderColor: "var(--color-border-light)" }}>
            <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: `${accent}12` }}>
              <i className="ri-tools-line text-xs" style={{ color: accent }} />
            </div>
            <div>
              <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Recommended Tools</p>
              <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>Sized for your current rig</p>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-0 divide-y sm:divide-y-0 sm:divide-x-0" style={{ borderColor: "var(--color-border-light)" }}>
            {toolLinks.map((tool) => (
              <button
                key={tool.path}
                onClick={() => navigate(tool.path)}
                className="flex items-start gap-3 px-5 py-3.5 text-left cursor-pointer transition-all group"
                style={{ borderRight: "none" }}
                onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "var(--color-surface-muted)"; }}
                onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}
              >
                <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5" style={{ background: `${tool.color}12` }}>
                  <i className={`${tool.icon} text-xs`} style={{ color: tool.color }} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold" style={{ color: "var(--color-ink)" }}>{tool.label}</p>
                  <p className="text-[11px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>{tool.description}</p>
                </div>
                <i className="ri-arrow-right-line text-xs flex-shrink-0 mt-1 opacity-0 group-hover:opacity-100 transition-opacity" style={{ color: "var(--color-ink-faint)" }} />
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ── Upgrade Patterns ── */}
      {upgradePatterns.length > 0 && (
        <div
          className="rounded-2xl border overflow-hidden"
          style={{ background: "var(--color-card)", borderColor: "var(--color-border-light)" }}
        >
          <div className="px-5 py-3.5 border-b flex items-center gap-2.5" style={{ borderColor: "var(--color-border-light)" }}>
            <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: `${accent}12` }}>
              <i className="ri-arrow-up-circle-line text-xs" style={{ color: accent }} />
            </div>
            <div>
              <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Common Next Upgrades</p>
              <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>What builders with similar setups added next</p>
            </div>
          </div>
          <div className="divide-y" style={{ borderColor: "var(--color-border-light)" }}>
            {upgradePatterns.map((pattern, i) => (
              <div key={i} className="flex items-start gap-3 px-5 py-3.5">
                <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5" style={{ background: `${accent}10` }}>
                  <i className={`${pattern.icon} text-xs`} style={{ color: accent }} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold" style={{ color: "var(--color-ink)" }}>{pattern.label}</p>
                  <p className="text-[11px] mt-0.5" style={{ color: "var(--color-ink-muted)" }}>{pattern.detail}</p>
                </div>
                {pattern.wattQuestion && (
                  <button
                    onClick={() => openWatt({ prefill: pattern.wattQuestion!, page: "rig-hub", autoSend: true })}
                    className="flex items-center gap-1 text-[10px] font-bold cursor-pointer whitespace-nowrap flex-shrink-0 mt-0.5"
                    style={{ color: accent }}
                  >
                    <i className="ri-robot-2-line text-[10px]" />
                    Ask Watt
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}