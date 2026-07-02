import type { SystemType } from "@/lib/systemData";

export interface TaskTemplate {
  id: string;
  label: string;
  priority: "high" | "medium" | "low";
  category: string;
  link?: string;
  dependsOn?: string[];
  rigTypes?: SystemType[];
}

// Base tasks every rig type needs
const BASE_TASKS: TaskTemplate[] = [
  { id: "loc", label: "Add a location profile for solar data", priority: "high", category: "Setup", link: "/locations" },
  { id: "loads", label: "Calculate your daily energy loads", priority: "high", category: "Sizing", link: "/rigs", dependsOn: ["loc"] },
  { id: "battery", label: "Size and log your battery bank", priority: "high", category: "Components", link: "/battery-bank", dependsOn: ["loads"] },
  { id: "panels", label: "Add your solar panels", priority: "medium", category: "Components", link: "/panel-checker", dependsOn: ["battery"] },
  { id: "mppt", label: "Size your MPPT charge controller", priority: "medium", category: "Components", link: "/mppt-sizer", dependsOn: ["panels"] },
  { id: "inverter", label: "Size and log your inverter", priority: "medium", category: "Components", link: "/inverter-sizer", dependsOn: ["loads"] },
  { id: "cable", label: "Run cable & fuse checker on all runs", priority: "medium", category: "Safety", link: "/cable-checker", dependsOn: ["battery", "mppt"] },
  { id: "journal", label: "Start your rig journal", priority: "low", category: "Documentation", link: "/build-journal" },
];

// Van-specific tasks
const VAN_TASKS: TaskTemplate[] = [
  { id: "dcdc", label: "Size your DC-DC charger for alternator charging", priority: "medium", category: "Components", link: "/dcdc-sizer", dependsOn: ["battery"] },
  { id: "panel_mount", label: "Plan roof panel mounting and cable entry", priority: "medium", category: "Installation", link: "/panel-positioner", dependsOn: ["panels"] },
  { id: "fuse_box", label: "Plan fuse box and distribution layout", priority: "medium", category: "Safety", link: "/cable-checker", dependsOn: ["cable"] },
  { id: "van_insulation", label: "Plan insulation before electrical install", priority: "high", category: "Build Order", dependsOn: ["loc"] },
  { id: "van_photos", label: "Document your rig build with before/during/after photos", priority: "low", category: "Documentation", link: "/project-hub" },
];

// Cabin-specific tasks
const CABIN_TASKS: TaskTemplate[] = [
  { id: "ground_mount", label: "Plan ground-mount or roof-mount solar array", priority: "high", category: "Installation", link: "/panel-positioner", dependsOn: ["panels"] },
  { id: "battery_room", label: "Plan battery room ventilation (lead-acid) or enclosure", priority: "high", category: "Safety", dependsOn: ["battery"] },
  { id: "ac_wiring", label: "Plan AC wiring and safety switches", priority: "high", category: "Safety", link: "/cable-checker", dependsOn: ["inverter"] },
  { id: "generator_backup", label: "Consider generator backup for cloudy periods", priority: "medium", category: "Resilience", dependsOn: ["battery"] },
  { id: "cabin_earthing", label: "Install proper earthing/grounding system", priority: "high", category: "Safety", dependsOn: ["cable"] },
];

// Marine-specific tasks
const MARINE_TASKS: TaskTemplate[] = [
  { id: "marine_battery", label: "Choose marine-rated battery (vibration, moisture)", priority: "high", category: "Components", link: "/battery-bank", dependsOn: ["loads"] },
  { id: "marine_cable", label: "Use tinned marine-grade cable throughout", priority: "high", category: "Safety", link: "/cable-checker" },
  { id: "bilge_pump", label: "Ensure bilge pump is on dedicated circuit", priority: "high", category: "Safety", dependsOn: ["cable"] },
  { id: "shore_power", label: "Plan shore power inlet and isolation", priority: "medium", category: "Components", dependsOn: ["inverter"] },
  { id: "marine_fusing", label: "Install ABYC-compliant fusing at battery", priority: "high", category: "Safety", dependsOn: ["battery"] },
];

// 4WD/Ute-specific tasks
const UTE_TASKS: TaskTemplate[] = [
  { id: "dcdc_ute", label: "Size DC-DC charger for dual battery system", priority: "high", category: "Components", link: "/dcdc-sizer", dependsOn: ["battery"] },
  { id: "canopy_panels", label: "Plan canopy or roof rack panel mounting", priority: "medium", category: "Installation", link: "/panel-positioner", dependsOn: ["panels"] },
  { id: "portable_panels", label: "Consider portable folding panels for camp use", priority: "low", category: "Components", dependsOn: ["panels"] },
  { id: "ute_fridge", label: "Size system for fridge + compressor loads", priority: "high", category: "Sizing", link: "/rigs", dependsOn: ["loads"] },
];

// RV-specific tasks
const RV_TASKS: TaskTemplate[] = [
  { id: "rv_shore", label: "Plan shore power hookup and transfer switch", priority: "high", category: "Components", dependsOn: ["inverter"] },
  { id: "rv_generator", label: "Integrate generator charging into system", priority: "medium", category: "Components", dependsOn: ["mppt"] },
  { id: "rv_monitoring", label: "Install battery monitor for SOC tracking", priority: "medium", category: "Components", link: "/monitoring-connect", dependsOn: ["battery"] },
  { id: "rv_levelling", label: "Plan panel tilt for levelled parking", priority: "low", category: "Installation", link: "/panel-positioner", dependsOn: ["panels"] },
];

// Shed-specific tasks
const SHED_TASKS: TaskTemplate[] = [
  { id: "shed_grid_tie", label: "Decide: grid-tied, off-grid, or hybrid", priority: "high", category: "Planning", dependsOn: ["loc"] },
  { id: "shed_earthing", label: "Install proper earthing and lightning protection", priority: "high", category: "Safety", dependsOn: ["cable"] },
  { id: "shed_metering", label: "Install energy meter for consumption tracking", priority: "medium", category: "Monitoring", link: "/monitoring-connect", dependsOn: ["battery"] },
  { id: "shed_expansion", label: "Plan for future panel/battery expansion", priority: "low", category: "Planning", dependsOn: ["battery"] },
];

const RIG_TYPE_TASKS: Partial<Record<SystemType, TaskTemplate[]>> = {
  van: VAN_TASKS,
  cabin: CABIN_TASKS,
  marine: MARINE_TASKS,
  ute: UTE_TASKS,
  rv: RV_TASKS,
  shed: SHED_TASKS,
};

export function getTaskTemplatesForRig(rigType: SystemType): TaskTemplate[] {
  const specific = RIG_TYPE_TASKS[rigType] ?? [];
  return [...BASE_TASKS, ...specific];
}

export function getTaskDependencies(taskId: string, allTasks: TaskTemplate[]): string[] {
  const task = allTasks.find((t) => t.id === taskId);
  return task?.dependsOn ?? [];
}

export function isTaskUnlocked(taskId: string, completedIds: Set<string>, allTasks: TaskTemplate[]): boolean {
  const deps = getTaskDependencies(taskId, allTasks);
  return deps.every((dep) => completedIds.has(dep));
}
