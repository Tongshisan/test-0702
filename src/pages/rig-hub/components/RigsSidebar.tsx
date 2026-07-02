/**
 * RigsSidebar — Sidebar for the Rig List page (BuildListPage).
 * Uses standard SidebarWidget system for consistent card styling.
 * All data is real — no mock data anywhere.
 */

import { useNavigate } from "react-router-dom";
import {
  OffGridSystem,
  SYSTEM_TYPE_META,
  getDisplayName,
} from "@/lib/systemData";
import { getHealthScore } from "../lib/healthScore";
import {
  systemHasBattery,
  systemHasSolar,
} from "@/lib/componentsBridge";
import SidebarWidget from "@/components/feature/sidebar-widgets/SidebarWidget";
import InfoTipsWidget from "@/components/feature/sidebar-widgets/InfoTipsWidget";

// Smart tips sourced from learn content — factually verified, rotated by session
const SMART_TIPS = [
  "LiFePO4 batteries give you ~90% usable capacity vs ~50% for AGM — that\'s nearly double the real-world storage from the same Ah rating",
  "Panel tilt angle matters: tilting panels toward the winter sun angle can improve output by 15–25% in the cooler months",
  "A DC-DC charger (DCDC/BCDC) charges your house battery from the alternator using a controlled current — it does not \"protect\" your starter battery. Your vehicle\'s alternator and BMS do that",
  "Running a 2000W inverter on a 12V system draws ~167A from your battery — your cables and fuses must be sized for this peak current",
  "Your MPPT charge controller\'s maximum input voltage (Voc) is measured in cold weather, not hot — always check your panel\'s cold Voc before buying a controller",
  "Voltage drop in your wiring wastes power and can cause equipment to behave erratically — keep voltage drop under 3% on all runs",
  "Battery state-of-charge (SOC) based on voltage alone is unreliable — a shunt-based battery monitor gives you accurate SOC regardless of load",
  "Solar yield varies dramatically by season. A system that performs well in summer may only produce 40–60% of that in winter at the same location",
  "Series wiring of solar panels increases voltage; parallel wiring increases current. Your MPPT must handle both the combined Voc and total current",
  "For LiFePO4 batteries, you typically don\'t need absorption charging — charge to 100% and let the BMS balance. Overcharging wears them out faster",
  "A correctly sized busbar ensures all your components share a common reference — undersized busbars are a fire hazard",
  "Shore power via an inverter-charger lets you top up your battery at a campsite, but the charger must be sized for your battery bank\'s acceptable charge current",
  "A fuse should always be placed within 300mm of the positive terminal of your battery — its job is to protect the cable, not the load",
  "12V systems require much thicker cables than 24V or 48V for the same watt load — upgrading voltage can halve your cable costs",
  "Shade on even one panel in a series string reduces the output of the entire string — consider a string inverter or power optimisers if shading is unavoidable",
];

// Get a different tip each login session (not per page refresh)
function getSessionTipIndex(): number {
  try {
    const key = "offgrid_tip_session_index";
    const existing = sessionStorage.getItem(key);
    if (existing !== null) return parseInt(existing, 10) % SMART_TIPS.length;
    // New session — pick randomly, save it
    const idx = Math.floor(Math.random() * SMART_TIPS.length);
    sessionStorage.setItem(key, String(idx));
    return idx;
  } catch {
    return new Date().getHours() % SMART_TIPS.length;
  }
}

interface RigsSidebarProps {
  systems: OffGridSystem[];
  locationProfiles: import("@/lib/systemData").LocationProfile[];
}

export default function RigsSidebar({ systems, locationProfiles }: RigsSidebarProps) {
  const navigate = useNavigate();

  // Find a rig that needs attention for the upgrade nudge — uses componentsBridge
  const needsAttention = systems.find((s) => {
    const loc = locationProfiles.find((p) => p.systemId === s.id) ?? null;
    const { score } = getHealthScore(s, loc);
    return score < 60;
  });

  const todayTip = SMART_TIPS[getSessionTipIndex()];

  return (
    <div className="sidebar-widget-stack">
      {/* ── By Type ── */}
      {Object.keys(systems.reduce<Record<string, number>>((acc, s) => ({ ...acc, [s.type]: (acc[s.type] ?? 0) + 1 }), {})).length > 1 && (
        <SidebarWidget title="By Type" icon="ri-pie-chart-line">
          <div className="space-y-2.5">
            {Object.entries(
              systems.reduce<Record<string, number>>((acc, s) => {
                acc[s.type] = (acc[s.type] ?? 0) + 1;
                return acc;
              }, {})
            ).map(([type, count]) => {
              const m = SYSTEM_TYPE_META[type] ?? SYSTEM_TYPE_META.van;
              return (
                <div key={type} className="flex items-center gap-3">
                  <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-build) 10%, var(--color-surface))" }}>
                    <i className={`${m.icon} text-xs`} style={{ color: "var(--color-build)" }} />
                  </div>
                  <span className="text-xs flex-1" style={{ color: "var(--color-ink-muted)" }}>{m.label}</span>
                  <span className="text-xs font-bold px-2 py-0.5 rounded-md" style={{ color: "var(--color-build)", background: "color-mix(in srgb, var(--color-build) 10%, var(--color-surface))" }}>{count}</span>
                </div>
              );
            })}
          </div>
        </SidebarWidget>
      )}

      {/* ── Needs attention ── */}
      {needsAttention && (() => {
        const loc = locationProfiles.find((p) => p.systemId === needsAttention.id) ?? null;
        const { score } = getHealthScore(needsAttention, loc);
        const hasBattery = systemHasBattery(needsAttention);
        const hasSolar = systemHasSolar(needsAttention);
        const missing: string[] = [];
        if (!hasBattery) missing.push("battery");
        if (!hasSolar) missing.push("solar panels");
        if (!loc) missing.push("location profile");
        const suggestion = missing.length > 0
          ? `Adding ${missing.slice(0, 2).join(" and ")} could push this rig into the green.`
          : `Health score is ${score}%. Review the overview tab for specific improvements.`;
        return (
          <SidebarWidget title="Needs attention" icon="ri-alert-line">
            <button
              onClick={() => navigate(`/rigs/${needsAttention.id}?tab=healthcheck`)}
              className="w-full text-left cursor-pointer group"
            >
              <p className="text-xs font-bold mb-1" style={{ color: "var(--color-ink)" }}>{getDisplayName(needsAttention)}</p>
              <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{suggestion}</p>
              <div className="flex items-center gap-1 mt-2 text-xs font-semibold" style={{ color: "var(--color-build)" }}>
                Review now <i className="ri-arrow-right-line text-xs transition-transform group-hover:translate-x-1" />
              </div>
            </button>
          </SidebarWidget>
        );
      })()}

      {/* ── Smart Tip ── */}
      <InfoTipsWidget title="Smart Tip" icon="ri-lightbulb-line" tips={[todayTip]} color="var(--color-learn)" />
    </div>
  );
}