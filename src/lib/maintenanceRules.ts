/**
 * maintenanceRules — component ageing rules for the Maintenance tab.
 * Maps component type → interval → reminder message.
 */

export interface MaintenanceRule {
  id: string;
  componentType: string;
  label: string;
  intervalMonths: number;
  message: string;
  severity: "info" | "warning" | "critical";
  icon: string;
  color: string;
  actionLabel: string;
  actionPath?: string;
}

export const MAINTENANCE_RULES: MaintenanceRule[] = [
  // ── Battery ──────────────────────────────────────────────────────────────────
  {
    id: "agm-18mo",
    componentType: "agm",
    label: "AGM Battery — Capacity Check",
    intervalMonths: 18,
    message: "AGM batteries typically lose 20–30% capacity by 18 months. Consider a load test to check actual usable Ah.",
    severity: "warning",
    icon: "ri-battery-2-charge-line",
    color: "#f97316",
    actionLabel: "Learn about AGM testing",
    actionPath: "/electrical-basics",
  },
  {
    id: "agm-36mo",
    componentType: "agm",
    label: "AGM Battery — Replacement Due",
    intervalMonths: 36,
    message: "Most AGM batteries reach end-of-life at 3 years in off-grid use. Plan for replacement soon.",
    severity: "critical",
    icon: "ri-battery-2-charge-line",
    color: "#ef4444",
    actionLabel: "Size a new battery",
    actionPath: "/battery-bank",
  },
  {
    id: "lifepo4-24mo",
    componentType: "lifepo4",
    label: "LiFePO4 — BMS Firmware Check",
    intervalMonths: 24,
    message: "Check for BMS firmware updates and verify cell balance. LiFePO4 cells should be within 20mV of each other.",
    severity: "info",
    icon: "ri-battery-2-charge-line",
    color: "#22c55e",
    actionLabel: "Learn about LiFePO4 maintenance",
    actionPath: "/electrical-basics",
  },
  {
    id: "gel-24mo",
    componentType: "gel",
    label: "Gel Battery — Capacity Check",
    intervalMonths: 24,
    message: "Gel batteries should be load-tested at 2 years. Check for swelling, corrosion on terminals, and electrolyte levels.",
    severity: "warning",
    icon: "ri-battery-2-charge-line",
    color: "#f97316",
    actionLabel: "Learn about gel battery care",
    actionPath: "/electrical-basics",
  },
  // ── Solar Panels ─────────────────────────────────────────────────────────────
  {
    id: "panels-12mo",
    componentType: "solar_panel",
    label: "Solar Panels — Annual Clean",
    intervalMonths: 12,
    message: "Dirty panels can lose 15–25% output. Clean with water and a soft cloth. Check MC4 connectors for corrosion.",
    severity: "info",
    icon: "ri-sun-line",
    color: "#d97706",
    actionLabel: "Panel maintenance guide",
    actionPath: "/electrical-basics",
  },
  {
    id: "panels-36mo",
    componentType: "solar_panel",
    label: "Solar Panels — Connector Inspection",
    intervalMonths: 36,
    message: "MC4 connectors can degrade over 3 years. Inspect for cracking, corrosion, and loose connections. Check for delamination.",
    severity: "warning",
    icon: "ri-sun-line",
    color: "#f97316",
    actionLabel: "Check panel wiring",
    actionPath: "/cable-checker",
  },
  // ── MPPT ─────────────────────────────────────────────────────────────────────
  {
    id: "mppt-12mo",
    componentType: "mppt",
    label: "MPPT — Firmware Update",
    intervalMonths: 12,
    message: "Check for MPPT firmware updates. Victron and Renogy release updates that improve efficiency and fix bugs.",
    severity: "info",
    icon: "ri-cpu-line",
    color: "#0891b2",
    actionLabel: "MPPT maintenance guide",
    actionPath: "/electrical-basics",
  },
  // ── Inverter ─────────────────────────────────────────────────────────────────
  {
    id: "inverter-12mo",
    componentType: "inverter",
    label: "Inverter — Annual Inspection",
    intervalMonths: 12,
    message: "Check inverter torques, clean cooling fans and vents, inspect for loose connections. Verify transfer switch operation.",
    severity: "info",
    icon: "ri-flashlight-line",
    color: "#7c3aed",
    actionLabel: "Inverter maintenance guide",
    actionPath: "/electrical-basics",
  },
  // ── DC-DC ─────────────────────────────────────────────────────────────────────
  {
    id: "dcdc-12mo",
    componentType: "dcdc",
    label: "DC-DC Charger — Annual Check",
    intervalMonths: 12,
    message: "Inspect DC-DC charger connections, check for heat damage, and verify charge profile settings match your battery chemistry.",
    severity: "info",
    icon: "ri-charging-pile-2-line",
    color: "#22c55e",
    actionLabel: "DC-DC maintenance guide",
    actionPath: "/electrical-basics",
  },
  // ── Fuses & Cables ────────────────────────────────────────────────────────────
  {
    id: "fuses-24mo",
    componentType: "fuse",
    label: "Fuses & Connections — Inspection",
    intervalMonths: 24,
    message: "Inspect all fuse holders for corrosion, check terminal torques, and look for heat discolouration on cables.",
    severity: "warning",
    icon: "ri-shield-check-line",
    color: "#f97316",
    actionLabel: "Cable checker",
    actionPath: "/cable-checker",
  },
];

export function getRulesForComponent(componentType: string): MaintenanceRule[] {
  return MAINTENANCE_RULES.filter((r) => r.componentType === componentType);
}

export function getOverdueRules(
  componentType: string,
  installDate: string,
): MaintenanceRule[] {
  const installMs = new Date(installDate).getTime();
  const nowMs = Date.now();
  const monthsElapsed = (nowMs - installMs) / (1000 * 60 * 60 * 24 * 30.44);
  return getRulesForComponent(componentType).filter(
    (r) => monthsElapsed >= r.intervalMonths,
  );
}

export function getUpcomingRules(
  componentType: string,
  installDate: string,
  withinMonths = 3,
): MaintenanceRule[] {
  const installMs = new Date(installDate).getTime();
  const nowMs = Date.now();
  const monthsElapsed = (nowMs - installMs) / (1000 * 60 * 60 * 24 * 30.44);
  return getRulesForComponent(componentType).filter(
    (r) => monthsElapsed >= r.intervalMonths - withinMonths && monthsElapsed < r.intervalMonths,
  );
}
