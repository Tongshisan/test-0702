// ── Build Hub mock data — realistic off-grid build configurations ───────────

export type BuildMode = "assessment" | "planning";

export type DeviceType =
  | "standalone_inverter"
  | "inverter_charger"
  | "all_in_one"
  | "standalone_mppt"
  | "dcdc_with_mppt"
  | "standalone_dcdc"
  | "standalone_ac_charger"
  | "standalone_battery_charger"
  | "generator"
  | "shore_power"
  | "alternator"
  | "solar_panel"
  | "battery"
  | "bms"
  | "battery_balancer"
  | "battery_monitor"
  | "smart_shunt"
  | "display"
  | "auto_start_controller"
  | "lvd"
  | "transfer_switch"
  | "ats"
  | "ac_breaker_panel"
  | "surge_protector"
  | "cable_run"
  | "fuse"
  | "fuse_block"
  | "busbar"
  | "isolator"
  | "breaker"
  | "shunt"
  | "combiner_box"
  | "grounding"
  | "dc_load_center"
  | "temperature_sensor"
  | "battery_heater"
  | "load_device"
  | "location_profile";

export interface BuildDevice {
  id: string;
  type: DeviceType;
  brand: string;
  model: string;
  qty: number;
  // Capabilities this device provides (for combo units)
  provides: ("inverter" | "ac_charger" | "mppt" | "dcdc" | "battery" | "monitoring" | "distribution")[];
  // Primary category this device belongs to
  primaryCategory: string;
  // Key specs for display
  specs: Record<string, string | number>;
  // Install metadata
  installDate?: string;
  status: "active" | "bypassed" | "pending" | "decommissioned";
}

export interface BuildCategory {
  id: string;
  label: string;
  icon: string;
  color: string;
  description: string;
  devices: BuildDevice[];
  // For "Help me choose" — has the user completed a sizing flow?
  sizingComplete: boolean;
  // Warnings from dependency checks
  warnings: string[];
}

export interface BuildHubData {
  id: string;
  name: string;
  mode: BuildMode;
  systemType: string;
  voltage: number;
  healthScore: number;
  healthGrade: string;
  diagramMapped: number;
  diagramTotal: number;
  categories: BuildCategory[];
  lastUpdated: string;
}

// ── Mock: "Blue Beast" — 2008 Mercedes Sprinter, 12V system ──────────────────
export const MOCK_BUILD_HUB: BuildHubData = {
  id: "build-blue-beast-001",
  name: "Blue Beast",
  mode: "assessment",
  systemType: "van",
  voltage: 12,
  healthScore: 78,
  healthGrade: "B",
  diagramMapped: 6,
  diagramTotal: 8,
  lastUpdated: "2026-04-20T14:30:00Z",
  categories: [
    {
      id: "power_storage",
      label: "Power Storage",
      icon: "ri-battery-2-charge-line",
      color: "#22c55e",
      description: "Batteries, BMS, and balancers",
      sizingComplete: true,
      warnings: [],
      devices: [
        {
          id: "dev-batt-001",
          type: "battery",
          brand: "Battle Born",
          model: "BB10012",
          qty: 2,
          provides: ["battery"],
          primaryCategory: "power_storage",
          specs: { ah: 100, chemistry: "LiFePO4", voltage: 12, totalAh: 200 },
          installDate: "2025-03-15",
          status: "active",
        },
        {
          id: "dev-bms-001",
          type: "bms",
          brand: "Daly",
          model: "Smart BMS 100A",
          qty: 1,
          provides: ["battery"],
          primaryCategory: "power_storage",
          specs: { maxCurrent: 100, cells: 4, bluetooth: true },
          status: "active",
        },
      ],
    },
    {
      id: "power_conversion",
      label: "Power Conversion",
      icon: "ri-flashlight-line",
      color: "#f97316",
      description: "Inverters, inverter/chargers, and all-in-one units",
      sizingComplete: true,
      warnings: [],
      devices: [
        {
          id: "dev-inv-001",
          type: "inverter_charger",
          brand: "Victron",
          model: "MultiPlus 12/3000",
          qty: 1,
          provides: ["inverter", "ac_charger"],
          primaryCategory: "power_conversion",
          specs: { watts: 3000, chargeA: 120, transferSwitch: true },
          installDate: "2025-03-20",
          status: "active",
        },
      ],
    },
    {
      id: "solar_charging",
      label: "Solar Charging",
      icon: "ri-sun-line",
      color: "#eab308",
      description: "MPPTs, PWM controllers, and dual DC-DC+MPPT units",
      sizingComplete: true,
      warnings: ["MPPT #2 has no panels configured — add panel string in Power Generation"],
      devices: [
        {
          id: "dev-mppt-001",
          type: "standalone_mppt",
          brand: "Victron",
          model: "SmartSolar MPPT 100/50",
          qty: 1,
          provides: ["mppt"],
          primaryCategory: "solar_charging",
          specs: { maxChargeA: 50, maxPvV: 100, panelString: "Roof — 2x 175W" },
          installDate: "2025-03-18",
          status: "active",
        },
        {
          id: "dev-mppt-002",
          type: "standalone_mppt",
          brand: "Victron",
          model: "SmartSolar MPPT 75/15",
          qty: 1,
          provides: ["mppt"],
          primaryCategory: "solar_charging",
          specs: { maxChargeA: 15, maxPvV: 75, panelString: null },
          installDate: "2025-06-01",
          status: "active",
        },
      ],
    },
    {
      id: "dc_charging",
      label: "DC Charging",
      icon: "ri-car-line",
      color: "#38bdf8",
      description: "DC-DC chargers and alternator regulators",
      sizingComplete: false,
      warnings: [],
      devices: [],
    },
    {
      id: "ac_charging",
      label: "AC Charging",
      icon: "ri-plug-line",
      color: "#a78bfa",
      description: "Standalone AC chargers (or satisfied by inverter/charger)",
      sizingComplete: true,
      warnings: [],
      devices: [
        {
          id: "dev-ac-chg-001",
          type: "standalone_ac_charger",
          brand: "Victron",
          model: "MultiPlus 12/3000",
          qty: 1,
          provides: ["ac_charger"],
          primaryCategory: "ac_charging",
          specs: { chargeA: 120, source: "Via inverter/charger" },
          status: "active",
        },
      ],
    },
    {
      id: "power_generation",
      label: "Power Generation",
      icon: "ri-sun-cloudy-line",
      color: "#f59e0b",
      description: "Solar panels, alternators, generators, and shore power",
      sizingComplete: true,
      warnings: [],
      devices: [
        {
          id: "dev-panel-001",
          type: "solar_panel",
          brand: "Renogy",
          model: "175W Mono",
          qty: 2,
          provides: [],
          primaryCategory: "power_generation",
          specs: { watts: 175, voc: 24.5, isc: 9.2, totalW: 350 },
          installDate: "2025-03-18",
          status: "active",
        },
        {
          id: "dev-alt-001",
          type: "alternator",
          brand: "Mercedes",
          model: "OM651 180A",
          qty: 1,
          provides: [],
          primaryCategory: "power_generation",
          specs: { amps: 180, type: "smart", engine: "diesel" },
          status: "active",
        },
      ],
    },
    {
      id: "power_distribution",
      label: "Power Distribution",
      icon: "ri-node-tree",
      color: "#6b7280",
      description: "Cables, fuses, busbars, isolators, breakers, and shunts",
      sizingComplete: false,
      warnings: ["Double pole isolator not configured", "Main battery fuse not set"],
      devices: [
        {
          id: "dev-cable-001",
          type: "cable_run",
          brand: "Tinned Copper",
          model: "50mm²",
          qty: 1,
          provides: ["distribution"],
          primaryCategory: "power_distribution",
          specs: { mm2: 50, length: 2.5, from: "Battery", to: "Busbar" },
          status: "active",
        },
        {
          id: "dev-fuse-001",
          type: "fuse_block",
          brand: "Blue Sea",
          model: "ST Blade 6-circuit",
          qty: 1,
          provides: ["distribution"],
          primaryCategory: "power_distribution",
          specs: { circuits: 6, rating: "30A max per circuit" },
          status: "active",
        },
        {
          id: "dev-bus-001",
          type: "busbar",
          brand: "Victron",
          model: "Busbar 150A 4-way",
          qty: 1,
          provides: ["distribution"],
          primaryCategory: "power_distribution",
          specs: { maxCurrent: 150, ways: 4 },
          status: "active",
        },
      ],
    },
    {
      id: "monitoring",
      label: "Monitoring & Control",
      icon: "ri-dashboard-line",
      color: "#0ea5e9",
      description: "Battery monitors, displays, smart shunts, and controllers",
      sizingComplete: false,
      warnings: [],
      devices: [
        {
          id: "dev-mon-001",
          type: "battery_monitor",
          brand: "Victron",
          model: "BMV-712 Smart",
          qty: 1,
          provides: ["monitoring"],
          primaryCategory: "monitoring",
          specs: { shuntA: 500, bluetooth: true, veDirect: true },
          installDate: "2025-03-22",
          status: "active",
        },
      ],
    },
    {
      id: "ac_distribution",
      label: "AC Distribution",
      icon: "ri-outlet-line",
      color: "#ec4899",
      description: "AC breaker panels, transfer switches, ATS, and surge protection",
      sizingComplete: false,
      warnings: [],
      devices: [],
    },
    {
      id: "safety_protection",
      label: "Safety & Protection",
      icon: "ri-shield-check-line",
      color: "#ef4444",
      description: "Grounding, temperature sensors, battery heaters, and LVD",
      sizingComplete: false,
      warnings: [],
      devices: [],
    },
    {
      id: "automation",
      label: "Automation",
      icon: "ri-robot-2-line",
      color: "#6366f1",
      description: "Auto-start controllers, generator triggers, and smart relays",
      sizingComplete: false,
      warnings: [],
      devices: [],
    },
  ],
};

// ── Mock: Empty build (planning mode) ─────────────────────────────────────────
export const MOCK_BUILD_HUB_EMPTY: BuildHubData = {
  id: "build-planning-001",
  name: "New Van Build",
  mode: "planning",
  systemType: "van",
  voltage: 12,
  healthScore: 0,
  healthGrade: "—",
  diagramMapped: 0,
  diagramTotal: 8,
  lastUpdated: "2026-04-25T10:00:00Z",
  categories: [
    {
      id: "power_storage",
      label: "Power Storage",
      icon: "ri-battery-2-charge-line",
      color: "#22c55e",
      description: "Batteries, BMS, and balancers",
      sizingComplete: false,
      warnings: [],
      devices: [],
    },
    {
      id: "power_conversion",
      label: "Power Conversion",
      icon: "ri-flashlight-line",
      color: "#f97316",
      description: "Inverters, inverter/chargers, and all-in-one units",
      sizingComplete: false,
      warnings: [],
      devices: [],
    },
    {
      id: "solar_charging",
      label: "Solar Charging",
      icon: "ri-sun-line",
      color: "#eab308",
      description: "MPPTs, PWM controllers, and dual DC-DC+MPPT units",
      sizingComplete: false,
      warnings: [],
      devices: [],
    },
    {
      id: "dc_charging",
      label: "DC Charging",
      icon: "ri-car-line",
      color: "#38bdf8",
      description: "DC-DC chargers and alternator regulators",
      sizingComplete: false,
      warnings: [],
      devices: [],
    },
    {
      id: "ac_charging",
      label: "AC Charging",
      icon: "ri-plug-line",
      color: "#a78bfa",
      description: "Standalone AC chargers (or satisfied by inverter/charger)",
      sizingComplete: false,
      warnings: [],
      devices: [],
    },
    {
      id: "power_generation",
      label: "Power Generation",
      icon: "ri-sun-cloudy-line",
      color: "#f59e0b",
      description: "Solar panels, alternators, generators, and shore power",
      sizingComplete: false,
      warnings: [],
      devices: [],
    },
    {
      id: "power_distribution",
      label: "Power Distribution",
      icon: "ri-node-tree",
      color: "#6b7280",
      description: "Cables, fuses, busbars, isolators, breakers, and shunts",
      sizingComplete: false,
      warnings: [],
      devices: [],
    },
    {
      id: "monitoring",
      label: "Monitoring & Control",
      icon: "ri-dashboard-line",
      color: "#0ea5e9",
      description: "Battery monitors, displays, smart shunts, and controllers",
      sizingComplete: false,
      warnings: [],
      devices: [],
    },
    {
      id: "ac_distribution",
      label: "AC Distribution",
      icon: "ri-outlet-line",
      color: "#ec4899",
      description: "AC breaker panels, transfer switches, ATS, and surge protection",
      sizingComplete: false,
      warnings: [],
      devices: [],
    },
    {
      id: "safety_protection",
      label: "Safety & Protection",
      icon: "ri-shield-check-line",
      color: "#ef4444",
      description: "Grounding, temperature sensors, battery heaters, and LVD",
      sizingComplete: false,
      warnings: [],
      devices: [],
    },
    {
      id: "automation",
      label: "Automation",
      icon: "ri-robot-2-line",
      color: "#6366f1",
      description: "Auto-start controllers, generator triggers, and smart relays",
      sizingComplete: false,
      warnings: [],
      devices: [],
    },
  ],
};