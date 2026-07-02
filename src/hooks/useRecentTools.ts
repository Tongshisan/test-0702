import { safeParseJson } from "@/lib/safeStorage";

const RECENT_TOOLS_KEY = "offgrid_recent_tools";
const MAX_RECENT = 5;

export interface RecentTool {
  path: string;
  label: string;
  icon: string;
  visitedAt: number;
}

const TOOL_META: Record<string, { label: string; icon: string }> = {
  "/rigs": { label: "Load Planner", icon: "ri-plug-2-line" },
  "/component-wizard": { label: "Component Wizard", icon: "ri-cpu-line" },
  "/cable-checker": { label: "Cable & Fuse Checker", icon: "ri-git-branch-line" },
  "/panel-checker": { label: "Panel Checker", icon: "ri-checkbox-circle-line" },
  "/solar-wiring": { label: "Solar Wiring Config", icon: "ri-flow-chart" },
  "/battery-bank": { label: "Battery Bank Config", icon: "ri-stack-line" },
  "/inverter-load-plan": { label: "Inverter Load Planner", icon: "ri-calculator-line" },
  "/build-wizard": { label: "Build Wizard", icon: "ri-magic-line" },
  "/impact-calculator": { label: "Impact Calculator", icon: "ri-flashlight-line" },
  "/compare": { label: "Product Comparison", icon: "ri-bar-chart-horizontal-line" },
  "/trip-mode": { label: "Trip Mode", icon: "ri-road-map-line" },
  "/rigs": { label: "My Rigs", icon: "ri-tools-line" },
  "/build-journal": { label: "Build Journal", icon: "ri-book-open-line" },
  "/usage-tracker": { label: "Usage Tracker", icon: "ri-bar-chart-line" },
  "/upgrade-planner": { label: "Upgrade Planner", icon: "ri-map-pin-time-line" },
  "/price-tracker": { label: "Price Tracker", icon: "ri-price-tag-3-line" },
};

export function recordToolVisit(path: string): void {
  const meta = TOOL_META[path];
  if (!meta) return;
  try {
    const existing: RecentTool[] = safeParseJson(localStorage.getItem(RECENT_TOOLS_KEY), []);
    const filtered = existing.filter((t) => t.path !== path);
    const updated: RecentTool[] = [
      { path, label: meta.label, icon: meta.icon, visitedAt: Date.now() },
      ...filtered,
    ].slice(0, MAX_RECENT);
    localStorage.setItem(RECENT_TOOLS_KEY, JSON.stringify(updated));
  } catch { /* silent */ }
}

export function getRecentTools(): RecentTool[] {
  return safeParseJson(localStorage.getItem(RECENT_TOOLS_KEY), [] as RecentTool[]);
}