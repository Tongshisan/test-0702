export interface TankInfo {
  type: string;
  label: string;
  percent: number | null;
  status: "ok" | "warning" | "critical" | "unknown";
}

export interface TempInfo {
  zone: string;
  label: string;
  value: number;
  status: "ok" | "warning" | "critical";
}

export interface RelayChannel {
  deviceId: string;
  deviceName: string;
  channelId: string;
  label: string;
  state: "on" | "off" | "unknown";
}

export interface DeviceStatusInfo {
  deviceId: string;
  name: string;
  category: string;
  online: boolean;
  primaryValue?: string;
}

export interface DeviceMetric {
  deviceId: string;
  name: string;
  category: string;
  online: boolean;
  metrics: Record<string, unknown>;
  relays?: Array<{ channelId: string; label: string; state: "on" | "off" | "unknown"; rawValue: unknown }>;
}

export interface ChargingSource {
  name: string;
  watts: number;
  amps?: number;
}

export interface SocBar {
  label: string;
  value: number;
  timestamp?: number; // v2: for time-aware x-axis positioning
}

export interface CurrentBar {
  label: string;
  value: number;
  peakPositive: number | null;
  peakNegative: number | null;
  timestamp?: number; // v2
}

export interface ChargingBar {
  label: string;
  devices: { name: string; amps: number; watts: number; peakWatts: number; wh: number }[];
  totalAmps: number;
  totalWatts: number;
  totalWh: number;
  totalPeakWatts: number;
  timestamp?: number; // v2
}

export interface InverterBar {
  label: string;
  ampsUsed: number;
  peakAmps: number;
  peakWatts: number;
  timestamp?: number; // v2
}

export interface ShuntBar {
  label: string;
  netWh: number;
  avgSoc: number;
  readingCount: number;
  timestamp?: number; // v2
}

export interface HistoryChartData {
  soc: { fiveMinute?: SocBar[]; hourly?: SocBar[]; daily?: SocBar[] };
  current: { fiveMinute?: CurrentBar[]; hourly?: CurrentBar[]; daily?: CurrentBar[] };
  charging: { fiveMinute?: ChargingBar[]; hourly?: ChargingBar[]; daily?: ChargingBar[] };
  inverter: { fiveMinute?: InverterBar[]; hourly?: InverterBar[]; daily?: InverterBar[] };
  shunt: { fiveMinute?: ShuntBar[]; hourly?: ShuntBar[]; daily?: ShuntBar[] };
}

export type ChartType = "power" | "solar" | "shunt" | "current" | "charging" | "inverter" | "energy";
export type TimeRange = "24h" | "7d" | "30d" | "90d";

export interface EnergyDailyRecord {
  date: string;
  solar_yield_wh: number;
  alternator_charge_wh: number;
  shore_charge_wh: number;
  total_charge_ah: number | null;
  total_discharge_ah: number | null;
  net_ah: number | null;
  peak_charge_a: number | null;
  peak_discharge_a: number | null;
  min_voltage: number | null;
  max_voltage: number | null;
  min_soc: number | null;
  max_soc: number | null;
  cycle_count: number | null;
  battery_temp_min_c: number | null;
  battery_temp_max_c: number | null;
}

export interface EnergyHistorySummary {
  todaySolarWh: number;
  todayAlternatorWh: number;
  todayShoreWh: number;
  todayTotalChargeWh: number;
  weekSolarWh: number;
  weekAlternatorWh: number;
  weekShoreWh: number;
  weekTotalChargeWh: number;
  weekMinSoc: number | null;
  weekMaxSoc: number | null;
  weekMinVoltage: number | null;
  weekMaxVoltage: number | null;
  weekNetAh: number | null;
  weekPeakChargeA: number | null;
  weekPeakDischargeA: number | null;
  weekCycleCount: number | null;
  weekTempMinC: number | null;
  weekTempMaxC: number | null;
}

export interface PowerTrendPoint {
  timestamp: number;
  label: string;
  roofPanelsW: number;
  engineW: number;
  batteryW: number;
  inverterW: number;
  socPct: number | null;
}

export interface PowerTrendData {
  points: PowerTrendPoint[];
  maxWatts: number;
  minSoc: number;
  maxSoc: number;
  unit?: "W" | "Wh";
}

export interface PowerTrendDevice {
  key: string;
  label: string;
  color: string;
  icon: string;
  getValue: (p: PowerTrendPoint) => number;
  hasRightAxis: boolean;
}

export interface SolarYieldBar {
  label: string;
  date: string;
  solarWh: number;
  alternatorWh: number;
  shoreWh: number;
  timestamp: number;
}