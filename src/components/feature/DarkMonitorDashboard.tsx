import { useState, useMemo, useEffect } from "react";
import type { HourlySolarSlot, DailySolarSummary } from "@/hooks/useRigSolarForecast";
import type { LiveReading } from "@/hooks/useLiveMonitoring";
import type { SavedLoadProfile, LoadItem } from "@/pages/rig-hub/loads/data";

// ─── Types ───────────────────────────────────────────────────────────

interface ChargingSource {
  name: string;
  watts: number;
  amps?: number;
}

interface DeviceMetric {
  deviceId: string;
  name: string;
  category: string;
  online: boolean;
  metrics: Record<string, unknown>;
  relays?: Array<{ channelId: string; label: string; state: "on" | "off" | "unknown"; rawValue: unknown }>;
}

type MetricKey = 'volts' | 'charging' | 'current' | 'inverter' | 'ah_remaining' | 'to_empty' | 'battery_temp' | 'starter_volts' | 'solar_pv' | 'net_power' | 'daily_yield' | 'soc' | 'remaining_load' | 'remaining_solar' | 'tomorrow';

interface MetricDef {
  key: MetricKey;
  label: string;
  unit: string;
}

const ALL_METRICS: MetricDef[] = [
  { key: 'volts', label: 'Volts', unit: 'v' },
  { key: 'charging', label: 'Charging', unit: 'w' },
  { key: 'current', label: 'Current', unit: 'a' },
  { key: 'inverter', label: 'Inverter', unit: 'w' },
  { key: 'ah_remaining', label: 'Ah Remaining', unit: 'ah' },
  { key: 'to_empty', label: 'To Empty', unit: '' },
  { key: 'battery_temp', label: 'Battery Temp', unit: '°C' },
  { key: 'starter_volts', label: 'Starter Battery', unit: 'v' },
  { key: 'solar_pv', label: 'Solar PV', unit: 'w' },
  { key: 'net_power', label: 'Net Power', unit: 'w' },
  { key: 'daily_yield', label: 'Daily Yield', unit: 'Wh' },
  { key: 'soc', label: 'SOC', unit: '%' },
  { key: 'remaining_load', label: 'Remaining Load', unit: 'kWh' },
  { key: 'remaining_solar', label: 'Remaining Solar', unit: 'kWh' },
  { key: 'tomorrow', label: 'Tomorrow', unit: 'kWh' },
];

const DEFAULT_PILLS: MetricKey[] = ['soc', 'current', 'to_empty', 'remaining_load', 'remaining_solar', 'tomorrow'];

const METRIC_DEF_MAP = new Map(ALL_METRICS.map(m => [m.key, m]));

// ─── Scheduled load hours helper (shared with SixHourLoadPlanner logic) ──────

/** Determines the scheduled start/end hour for a load based on its label and hours/day.
 *  This mirrors the same heuristics used in SixHourLoadPlanner's projectLoadToHours. */
function getLoadScheduleHours(label: string, hoursPerDay: number): { startHour: number; endHour: number } {
  const l = label.toLowerCase();
  const hrs = hoursPerDay;
  // Always-on loads (fridge, router, wifi, bilge, etc.)
  const isAlways = l.includes("fridge") || l.includes("router") || l.includes("wifi") ||
    l.includes("bilge") || l.includes("vhf") || l.includes("security") || l.includes("gps");
  if (isAlways || hrs >= 22) return { startHour: 0, endHour: 24 };
  if (l.includes("heater") || l.includes("heat")) return { startHour: 18, endHour: (18 + hrs) % 24 };
  if (l.includes("ac ") || l.includes("air con") || l.includes("cool")) return { startHour: 11, endHour: (11 + hrs) % 24 };
  if (l.includes("light") || l.includes("lamp") || l.includes("led")) return { startHour: 19, endHour: (19 + hrs) % 24 };
  if (l.includes("coffee") || l.includes("kettle") || l.includes("toast")) return { startHour: 7, endHour: (7 + hrs) % 24 };
  if (l.includes("micro") || l.includes("induct") || l.includes("fryer")) return { startHour: 18, endHour: (18 + hrs) % 24 };
  if (l.includes("tv") || l.includes("screen") || l.includes("projector")) return { startHour: 19, endHour: (19 + hrs) % 24 };
  if (l.includes("laptop") || l.includes("computer")) return { startHour: 8, endHour: (8 + hrs) % 24 };
  if (l.includes("pump") || l.includes("water")) return { startHour: 7, endHour: (7 + hrs) % 24 };
  if (l.includes("phone") || l.includes("charg")) return { startHour: 21, endHour: (21 + hrs) % 24 };
  if (l.includes("fan") || l.includes("vent")) return { startHour: 21, endHour: (21 + hrs) % 24 };
  return { startHour: 8, endHour: Math.min(24, 8 + hrs) };
}

/** Compute remaining scheduled load energy (Wh) from now until midnight.
 *  For each load that has hours still running today, calculate watts × remaining hours.
 *  Falls back to uniform distribution if no loadProfile is provided.
 *  When a load has explicit `scheduledSegments`, those override heuristic start/end times. */
export function computeRemainingLoadWh(
  loadProfile: SavedLoadProfile | null,
  nowHour: number,
  dailyLoadWh: number,
): number {
  if (!loadProfile) {
    // Uniform distribution fallback
    const remainingHours = Math.max(0, 24 - nowHour);
    return (dailyLoadWh / 24) * remainingHours;
  }

  const allLoads: LoadItem[] = [
    ...(loadProfile.dcLoads ?? []).filter(l => l.enabled),
    ...(loadProfile.acLoads ?? []).filter(l => l.enabled),
  ];

  if (allLoads.length === 0) return 0;

  let totalRemainingWh = 0;

  for (const load of allLoads) {
    const effectiveWatts = (load.loadCycle != null ? load.watts * load.loadCycle : load.watts) * (load.qty || 1);

    // Use explicit scheduled segments if configured, otherwise fall back to heuristic
    const segments: { startHour: number; endHour: number }[] =
      load.scheduledSegments && load.scheduledSegments.length > 0
        ? load.scheduledSegments
        : [getLoadScheduleHours(load.label, load.hoursPerDay)];

    for (const { startHour, endHour } of segments) {
      // For always-on (0→24), remaining fraction from now until midnight
      if (startHour === 0 && endHour === 24) {
        const remainHours = Math.max(0, 24 - nowHour);
        totalRemainingWh += effectiveWatts * remainHours;
        continue;
      }

      // Wrapping loads (e.g. lights from 19→23, fan from 21→5)
      const wraps = endHour < startHour;
      if (!wraps) {
        // Simple window: only add the part after now
        if (nowHour < endHour) {
          const runStart = Math.max(nowHour, startHour);
          const runEnd = endHour;
          totalRemainingWh += effectiveWatts * Math.max(0, runEnd - runStart);
        }
      } else {
        // Load wraps midnight — two segments
        // Segment 1: startHour → 24 (tonight)
        if (nowHour < 24) {
          const runStart = Math.max(nowHour, startHour);
          if (runStart < 24) {
            totalRemainingWh += effectiveWatts * (24 - runStart);
          }
        }
        // Segment 2: 0 → endHour (tomorrow, not counted — we only go to midnight)
      }
    }
  }

  return totalRemainingWh;
}

// ─── Props ───────────────────────────────────────────────────────────

interface Props {
  /** Single live reading object — same source as home dashboard */
  liveReading: LiveReading | null;
  isLive: boolean;
  batteryCapacityAh: number | null;
  batteryChemistry?: string | null;
  chargingSources?: ChargingSource[];
  deviceMetrics?: DeviceMetric[];
  /** Load profile for scheduled remaining load computation */
  loadProfile?: SavedLoadProfile | null;
  /** Daily load Wh — used as fallback when no loadProfile */
  dailyLoadWh?: number;
  /** Solar forecast hourly slots for today — same source as DashboardGrid uses */
  solarHourlyToday?: HourlySolarSlot[] | null;
  /** Solar forecast for tomorrow — same source as DashboardGrid uses */
  solarTomorrow?: DailySolarSummary | null;
  // Legacy scalar props — kept for backward compatibility, but liveReading takes priority
  socPercent?: number | null;
  pvPowerW?: number | null;
  acLoadW?: number | null;
  dcLoadW?: number | null;
  batteryVoltage?: number | null;
  batteryCurrent?: number | null;
  batteryPowerW?: number | null;
  dailyYieldWh?: number | null;
  batteryTempC?: number | null;
  chargeState?: string | null;
  tomorrowWh?: number | null;
  /** Manual refresh callback from parent */
  onRefresh?: () => void;
  /** Whether a fetch is currently in progress */
  isFetching?: boolean;
  /** ISO timestamp of the last recorded reading */
  lastRecordedAt?: string | null;
}

// ─── Main Component ──────────────────────────────────────────────────

export default function DarkMonitorDashboard({
  liveReading,
  isLive,
  batteryCapacityAh,
  batteryChemistry,
  chargingSources,
  deviceMetrics,
  loadProfile,
  dailyLoadWh = 0,
  solarHourlyToday,
  solarTomorrow,
  // Legacy scalar props (fallback when liveReading is null)
  socPercent: legacySocPercent,
  pvPowerW: legacyPvW,
  acLoadW: legacyAcW,
  dcLoadW: legacyDcW,
  batteryVoltage: legacyVoltage,
  batteryCurrent: legacyCurrent,
  batteryPowerW: legacyPowerW,
  dailyYieldWh: legacyDailyYieldWh,
  batteryTempC: legacyBattTemp,
  chargeState: legacyChargeState,
  tomorrowWh: legacyTomorrowWh,
  onRefresh,
  isFetching = false,
  lastRecordedAt,
}: Props) {
  // ── Resolve values: liveReading takes priority over legacy scalar props ──
  const socPercent = liveReading?.soc_percent ?? legacySocPercent ?? null;
  const pvPowerW = liveReading?.pv_power_w ?? legacyPvW ?? null;
  const acLoadW = liveReading?.ac_load_w ?? legacyAcW ?? null;
  const dcLoadW = liveReading?.dc_load_w ?? legacyDcW ?? null;
  const batteryVoltage = liveReading?.battery_voltage ?? legacyVoltage ?? null;
  const batteryCurrent = liveReading?.battery_current ?? legacyCurrent ?? null;
  const batteryPowerW = liveReading?.battery_power_w ?? legacyPowerW ?? null;
  const dailyYieldWh = liveReading?.daily_yield_wh ?? legacyDailyYieldWh ?? null;
  const batteryTempC = liveReading?.battery_temp_c ?? legacyBattTemp ?? null;

  const hasAnyData = socPercent != null || batteryVoltage != null;

  const [pillSlots, setPillSlots] = useState<MetricKey[]>(DEFAULT_PILLS);
  const [centerSlot, setCenterSlot] = useState<MetricKey>('soc');
  const [pickerOpen, setPickerOpen] = useState<number | 'center' | null>(null);

  useEffect(() => {
    if (pickerOpen == null) return;
    const handler = (e: MouseEvent) => {
      const overlay = document.querySelector('[data-picker-overlay="true"]');
      if (overlay && !overlay.contains(e.target as Node)) {
        setPickerOpen(null);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [pickerOpen]);

  // ── Derived values ──
  const pct = socPercent != null ? Math.max(0, Math.min(100, socPercent)) : 0;
  const ahRemaining = socPercent != null && batteryCapacityAh != null
    ? Math.round(socPercent / 100 * batteryCapacityAh)
    : null;

  const chemLabel: Record<string, string> = { lifepo4: "LiFePO₄", agm: "AGM", "lead-acid": "Lead-Acid", gel: "Gel" };
  const chemShort = batteryChemistry ? (chemLabel[batteryChemistry] ?? batteryChemistry) : null;
  const isLithium = batteryChemistry === "lifepo4";

  const inverterDevice = deviceMetrics?.find(dm =>
    (dm.category ?? "").toLowerCase().includes("inverter")
  );
  const inverterOnline = inverterDevice?.online ?? false;
  const inverterLoadW = acLoadW ?? (inverterDevice?.metrics?.loadWatts != null ? Number(inverterDevice.metrics.loadWatts) : null);

  const dcdcDevice = deviceMetrics?.find(dm => {
    const cat = (dm.category ?? "").toLowerCase();
    return cat.includes("dc-dc") || cat.includes("dc dc") || cat.includes("dcdc") || cat.includes("charger");
  });
  const starterVolts = dcdcDevice?.metrics?.starterBatteryVoltage != null
    ? Number(dcdcDevice.metrics.starterBatteryVoltage)
    : dcdcDevice?.metrics?.auxBatteryVoltage != null
    ? Number(dcdcDevice.metrics.auxBatteryVoltage)
    : dcdcDevice?.metrics?.startingBatteryVoltage != null
    ? Number(dcdcDevice.metrics.startingBatteryVoltage)
    : dcdcDevice?.metrics?.starterVoltage != null
    ? Number(dcdcDevice.metrics.starterVoltage)
    : null;

  const controllerDevice = deviceMetrics?.find(dm => {
    const cat = (dm.category ?? "").toLowerCase();
    return cat.includes("controller") || cat.includes("mppt");
  });
  const solarPvW = controllerDevice?.metrics?.solarWatts != null
    ? Number(controllerDevice.metrics.solarWatts)
    : null;

  const totalChargingW = useMemo(() => {
    let w = 0;
    if (pvPowerW != null && pvPowerW > 0) w += pvPowerW;
    const sourceTotal = chargingSources ? chargingSources.reduce((sum, s) => sum + (s.watts > 0 ? s.watts : 0), 0) : 0;
    return Math.max(w, sourceTotal) > 0 ? Math.max(w, sourceTotal) : null;
  }, [pvPowerW, chargingSources]);

  // ── Unified Time to Empty / Full
  // Uses battery_current × battery_voltage — same raw API values, same threshold as live monitor.
  // Threshold: |current| > 0.05A (same as DarkMonitorDashboard original, lower than DashboardGrid's 10W)
  const timeEstimate = useMemo(() => {
    const soc = socPercent;
    const voltage = batteryVoltage ?? 12.8;
    const capacityAh = batteryCapacityAh ?? 100;
    const totalWh = voltage * capacityAh;
    // Use battery_current × battery_voltage as the power figure (most accurate from API)
    const power = batteryCurrent != null && batteryVoltage != null
      ? batteryCurrent * batteryVoltage
      : batteryPowerW;
    if (soc == null || power == null || Math.abs(power) < 0.65) return null; // ~0.05A × 13V
    if (power > 0) {
      const remainingWh = ((100 - soc) / 100) * totalWh;
      const hours = remainingWh / power;
      if (hours > 99) { const days = Math.floor(hours / 24); return { label: "To Full", value: `${days}d ${Math.floor(hours % 24)}h`, isCharging: true }; }
      return { label: "To Full", value: `${Math.floor(hours)}h ${Math.round((hours - Math.floor(hours)) * 60)}m`, isCharging: true };
    } else {
      const remainingWh = (soc / 100) * totalWh;
      const hours = remainingWh / Math.abs(power);
      if (hours > 99) { const days = Math.floor(hours / 24); return { label: "To Empty", value: `${days}d ${Math.floor(hours % 24)}h`, isCharging: false }; }
      return { label: "To Empty", value: `${Math.floor(hours)}h ${Math.round((hours - Math.floor(hours)) * 60)}m`, isCharging: false };
    }
  }, [socPercent, batteryVoltage, batteryCurrent, batteryPowerW, batteryCapacityAh]);

  const isDischarging = batteryCurrent != null && batteryCurrent < -0.05;
  const isCharging = batteryCurrent != null && batteryCurrent > 0.05;

  const netPower = batteryPowerW ?? (batteryVoltage != null && batteryCurrent != null ? batteryVoltage * batteryCurrent : null);

  // Sum of all aux charging amps
  const sumAuxAmps = useMemo(() => {
    let total = 0;
    for (const dm of (deviceMetrics ?? [])) {
      const cat = (dm.category ?? "").toLowerCase();
      if (cat.includes("dc-dc") || cat.includes("dcdc") || cat.includes("charger")) {
        const rawAmps = Number(dm.metrics?.auxiliaryBatteryChargingAmps ?? 0);
        total += rawAmps > 100 ? rawAmps / 1000 : rawAmps;
      }
    }
    return total;
  }, [deviceMetrics]);

  // ── Remaining Load from scheduled hours ──
  const nowHourFloat = new Date().getHours() + new Date().getMinutes() / 60;
  const remainingLoadWh = useMemo(() =>
    computeRemainingLoadWh(loadProfile ?? null, nowHourFloat, dailyLoadWh),
    [loadProfile, nowHourFloat, dailyLoadWh]
  );

  // ── Dynamic label for to_empty ──
  function getPillLabel(key: MetricKey): string {
    if (key === 'to_empty') return timeEstimate?.isCharging ? 'To Full' : 'To Empty';
    if (key === 'current') return 'Charging / Discharging';
    return METRIC_DEF_MAP.get(key)?.label ?? key;
  }

  // ── Metric value resolver ──
  function resolveMetric(key: MetricKey): { value: string; rawValue: number | null; accent: string; unit: string; subLabel?: string; totalFirst?: boolean } {
    switch (key) {
      case 'volts': {
        const v = batteryVoltage != null && batteryVoltage !== 0 ? batteryVoltage : null;
        return { value: v != null ? v.toFixed(2) : '--', rawValue: v, accent: '#ffffff', unit: 'v', subLabel: chemShort ?? undefined, totalFirst: true };
      }
      case 'charging': {
        const v = totalChargingW != null && totalChargingW !== 0 ? Math.round(totalChargingW) : null;
        const activeSources = chargingSources?.filter(s => s.watts > 0) ?? [];
        const breakdown = activeSources.length > 1
          ? activeSources.map(s => `${s.name}: ${Math.round(s.watts)}W`).join(' | ')
          : undefined;
        return { value: v != null ? String(v) : '--', rawValue: v, accent: v != null ? '#ffffff' : '#6b7280', unit: 'w', subLabel: breakdown, totalFirst: true };
      }
      case 'current': {
        const v = batteryCurrent != null && batteryCurrent !== 0 ? batteryCurrent : null;
        const isRed = isDischarging;
        const val = v != null ? `${v > 0 ? '+' : ''}${v.toFixed(1)}` : '--';
        return { value: val, rawValue: v, accent: val === '--' ? '#6b7280' : isRed ? '#e2554a' : '#22c55e', unit: 'a', totalFirst: true };
      }
      case 'inverter': {
        const raw = inverterLoadW != null ? Math.round(inverterLoadW) : null;
        if (!inverterOnline) return { value: 'OFF', rawValue: null, accent: '#6b7280', unit: '', totalFirst: true };
        return { value: raw != null ? String(raw) : '0', rawValue: raw, accent: raw != null ? '#ffffff' : '#6b7280', unit: 'w', totalFirst: true };
      }
      case 'ah_remaining': {
        const v = ahRemaining != null && ahRemaining !== 0 ? ahRemaining : null;
        const isRed = socPercent != null && socPercent <= 20;
        return { value: v != null ? String(v) : '--', rawValue: v, accent: v == null ? '#6b7280' : isRed ? '#e2554a' : '#ffffff', unit: 'ah', totalFirst: true };
      }
      case 'to_empty': {
        const val = timeEstimate?.value ?? '--';
        return { value: val, rawValue: null, accent: '#ffffff', unit: '', subLabel: undefined, totalFirst: true };
      }
      case 'battery_temp': {
        const v = batteryTempC != null ? batteryTempC : null;
        let accent = '#ffffff';
        if (v != null && isLithium) {
          if (v <= 0 || v >= 45) accent = '#ef4444';
          else if (v <= 5 || v >= 40) accent = '#f59e0b';
        }
        return { value: v != null ? `${v.toFixed(1)}` : '--', rawValue: v, accent, unit: '°C', totalFirst: true };
      }
      case 'starter_volts': {
        const v = starterVolts != null ? starterVolts : null;
        return { value: v != null ? v.toFixed(1) : '--', rawValue: v, accent: v != null ? '#ffffff' : '#6b7280', unit: 'v', totalFirst: true };
      }
      case 'solar_pv': {
        const v = solarPvW != null && solarPvW > 0 ? Math.round(solarPvW) : null;
        return { value: v != null ? String(v) : '--', rawValue: v, accent: v != null ? '#ffffff' : '#6b7280', unit: 'w', totalFirst: true };
      }
      case 'net_power': {
        const v = netPower != null ? netPower : null;
        const isDraining = v != null && v < -0.05;
        const isChargingNet = v != null && v > 0.05;
        const val = v != null ? `${isChargingNet ? '+' : ''}${Math.round(v)}` : '--';
        return { value: val, rawValue: v, accent: val === '--' ? '#6b7280' : isDraining ? '#e2554a' : '#ffffff', unit: 'w', totalFirst: true };
      }
      case 'daily_yield': {
        const v = dailyYieldWh != null && dailyYieldWh > 0 ? Math.round(dailyYieldWh) : null;
        return { value: v != null ? String(v) : '--', rawValue: v, accent: v != null ? '#ffffff' : '#6b7280', unit: 'Wh', totalFirst: true };
      }
      case 'soc': {
        const v = batteryVoltage != null && batteryVoltage !== 0 ? batteryVoltage : null;
        const sub = v != null ? `${v.toFixed(2)}V` : undefined;
        return { value: `${pct.toFixed(1)}%`, rawValue: pct, accent: '#ffffff', unit: '', subLabel: sub, totalFirst: true };
      }
      case 'remaining_load': {
        // Use scheduled load computation (same as DashboardGrid now uses)
        const v = remainingLoadWh > 0 ? remainingLoadWh / 1000 : null;
        const subLabel = loadProfile
          ? `${nowHourFloat}:00 → midnight · scheduled`
          : 'uniform est.';
        return { value: v != null ? v.toFixed(3) : '--', rawValue: v, accent: v != null ? '#ffffff' : '#6b7280', unit: 'kWh', subLabel, totalFirst: true };
      }
      case 'remaining_solar': {
        // Use solar forecast hourly data with fractional-hour proration (same as DashboardGrid)
        if (solarHourlyToday && solarHourlyToday.length > 0) {
          const now = new Date();
          const nowHourFloat = now.getHours() + now.getMinutes() / 60;
          const nowHourInt = Math.floor(nowHourFloat);
          const frac = 1 - (nowHourFloat - nowHourInt);
          let remainingWh = 0;
          for (const s of solarHourlyToday) {
            if (s.hour > nowHourInt) {
              remainingWh += (s.clippedPowerW ?? 0);
            } else if (s.hour === nowHourInt) {
              remainingWh += (s.clippedPowerW ?? 0) * frac;
            }
          }
          const v = remainingWh > 0 ? (remainingWh / 1000) : null;
          return { value: v != null ? v.toFixed(3) : '--', rawValue: v, accent: v != null ? '#ffffff' : '#6b7280', unit: 'kWh', totalFirst: true };
        }
        // Fallback: live monitoring daily yield
        const v = dailyYieldWh != null && dailyYieldWh > 0 ? (dailyYieldWh / 1000) : null;
        return { value: v != null ? v.toFixed(3) : '--', rawValue: v, accent: v != null ? '#ffffff' : '#6b7280', unit: 'kWh', totalFirst: true };
      }
      case 'tomorrow': {
        // Use solar forecast tomorrow (same as DashboardGrid)
        if (solarTomorrow?.totalWh != null && solarTomorrow.totalWh > 0) {
          const v = solarTomorrow.totalWh / 1000;
          return { value: v.toFixed(3), rawValue: v, accent: '#ffffff', unit: 'kWh', totalFirst: true };
        }
        // Fallback: legacy tomorrowWh
        return { value: '--', rawValue: null, accent: '#6b7280', unit: 'kWh', totalFirst: true };
      }
      default:
        return { value: '--', rawValue: null, accent: '#6b7280', unit: '', totalFirst: true };
    }
  }

  function pickMetric(targetSlot: number | 'center', pickedKey: MetricKey) {
    const existingPillIdx = pillSlots.indexOf(pickedKey);
    const isInCenter = centerSlot === pickedKey;

    if (targetSlot === 'center') {
      if (isInCenter) { setPickerOpen(null); return; }
      if (existingPillIdx >= 0) {
        setPillSlots(prev => {
          const next = [...prev];
          next[existingPillIdx] = centerSlot;
          return next;
        });
      }
      setCenterSlot(pickedKey);
    } else {
      if (pillSlots[targetSlot] === pickedKey) { setPickerOpen(null); return; }
      if (isInCenter) {
        const oldCenter = centerSlot;
        setCenterSlot(pickedKey);
        setPillSlots(prev => {
          const next = [...prev];
          next[targetSlot] = oldCenter;
          return next;
        });
      } else if (existingPillIdx >= 0) {
        setPillSlots(prev => {
          const next = [...prev];
          const tmp = next[existingPillIdx];
          next[existingPillIdx] = next[targetSlot];
          next[targetSlot] = tmp;
          return next;
        });
      } else {
        setPillSlots(prev => {
          const next = [...prev];
          next[targetSlot] = pickedKey;
          return next;
        });
      }
    }
    setPickerOpen(null);
  }

  let dialArcColor = "#22c55e";
  if (isLithium) {
    if (pct <= 10) dialArcColor = "#ef4444";
    else if (pct <= 30) dialArcColor = "#f59e0b";
  } else {
    if (pct <= 50) dialArcColor = "#ef4444";
    else if (pct <= 60) dialArcColor = "#f59e0b";
  }

  // ── Dial sizing ──
  const dialSize = 400;
  const dialRadius = 90;
  const dialCenter = 110;
  const dialStroke = 10;
  const rowH = 150;
  const gap = 16;
  const cardPad = 32;
  const labelFS = 20;
  const valueFS = 34;
  const unitFS = 17;
  const chemFS = 16;
  const socNumFS = 32;

  const centerMetric = resolveMetric(centerSlot);
  const centerPct = centerSlot === 'soc' ? pct
    : centerSlot === 'ah_remaining' ? (ahRemaining != null && batteryCapacityAh != null ? (ahRemaining / batteryCapacityAh) * 100 : 0)
    : 0;
  const circumference = 2 * Math.PI * dialRadius;
  const dashLen = (Math.min(100, Math.max(0, centerPct)) / 100) * circumference;

  const pillAlign: Array<'left' | 'right'> = ['left', 'right', 'left', 'right', 'left', 'right'];

  // ── Last-updated text (must be above early return — hook rules) ──
  const lastUpdatedText = useMemo(() => {
    if (!lastRecordedAt) return null;
    const now = Date.now();
    const then = new Date(lastRecordedAt).getTime();
    const diffMin = Math.floor((now - then) / 60000);
    if (diffMin < 1) return "just now";
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr}h ago`;
    const diffDay = Math.floor(diffHr / 24);
    return `${diffDay}d ago`;
  }, [lastRecordedAt]);

  if (!hasAnyData) {
    return (
      <div className="flex flex-col items-center justify-center py-14 text-center" style={{ background: "#0a0e16", borderRadius: 25 }}>
        <i className="ri-plug-line text-3xl mb-3" style={{ color: "#6b7280" }} />
        <span className="text-sm font-bold" style={{ color: "#e8e8e8" }}>Waiting for data</span>
        <span className="text-[11px] mt-1" style={{ color: "#6b7280" }}>Connect a monitoring source to see live readings</span>
      </div>
    );
  }

  return (
    <div className="relative" style={{ background: "#0a0e16", borderRadius: 25, padding: `${cardPad}px ${cardPad}px 20px`, maxWidth: 1200, margin: "0 auto", width: "100%" }}>
      {/* Header bar: status + last updated + refresh */}
      <div className="flex items-center justify-between mb-3 px-1">
        <div className="flex items-center gap-3">
          {isLive ? (
            <div className="flex items-center gap-1.5">
              <div className="relative w-2 h-2">
                <div className="absolute inset-0 rounded-full animate-ping opacity-60 bg-green-500" />
                <div className="relative w-2 h-2 rounded-full bg-green-500" />
              </div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-green-500">Live</span>
            </div>
          ) : (
            <div className="flex items-center gap-1.5">
              <div className="w-2 h-2 rounded-full bg-red-500" />
              <span className="text-[10px] font-bold uppercase tracking-wider text-red-500">Stale</span>
            </div>
          )}
          {lastUpdatedText && (
            <span className="text-[10px] font-semibold text-gray-500">
              Updated {lastUpdatedText}
            </span>
          )}
        </div>
        {onRefresh && (
          <button
            onClick={onRefresh}
            disabled={isFetching}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap transition-all"
            style={{
              background: isFetching ? "rgba(255,255,255,0.03)" : "rgba(255,255,255,0.06)",
              color: isFetching ? "#6b7280" : "#d1d5db",
              border: "1px solid rgba(255,255,255,0.1)",
            }}
          >
            <i className={`ri-refresh-line text-[11px] ${isFetching ? "animate-spin" : ""}`} />
            {isFetching ? "Syncing..." : "Refresh"}
          </button>
        )}
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gridTemplateRows: `${rowH}px ${rowH}px ${rowH}px`,
          gap: gap,
          position: "relative",
        }}
      >
        {pillSlots.map((key, i) => {
          const m = resolveMetric(key);
          const def = METRIC_DEF_MAP.get(key)!;
          const isRight = pillAlign[i] === 'right';
          const align = isRight ? 'flex-end' : 'flex-start';

          return (
            <div key={i} style={{ position: 'relative' }}>
              <button
                onClick={() => setPickerOpen(i)}
                className="w-full h-full cursor-pointer"
                style={{
                  background: "#161b26",
                  borderRadius: 17,
                  padding: i === 0 || i === 1 || i === 4 || i === 5 ? "14px 26px" : "11px 24px",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "center",
                  alignItems: align,
                  border: pickerOpen === i ? "1px solid rgba(255,255,255,0.2)" : "1px solid transparent",
                  transition: "border 0.15s",
                  textAlign: isRight ? 'right' : 'left',
                  gap: 2,
                }}
              >
                <span style={{ fontSize: labelFS, color: "#6b7280", letterSpacing: "0.5px", marginBottom: 2, textTransform: "uppercase", fontWeight: 600 }}>
                  {getPillLabel(key)}
                  <i className="ri-arrow-down-s-line text-[12px] ml-1.5 inline-block" style={{ color: "#4b5563" }} />
                </span>
                {m.subLabel && (
                  <span style={{ fontSize: chemFS, color: "#9ca3af", fontWeight: 400, whiteSpace: "nowrap" }}>
                    {m.subLabel}
                  </span>
                )}
                <span style={{ fontSize: valueFS, fontWeight: 600, color: m.accent, whiteSpace: "nowrap" }}>
                  {m.value}
                  {m.value !== '--' && m.value !== 'OFF' && def.unit && (
                    <span style={{ fontSize: unitFS, color: "#6b7280", fontWeight: 400, marginLeft: 8 }}>{def.unit}</span>
                  )}
                </span>
              </button>
            </div>
          );
        })}

        {/* Center dial */}
        <div
          style={{
            position: "absolute",
            top: "50%",
            left: "50%",
            transform: "translate(-50%, -50%)",
            zIndex: 5,
            width: dialSize,
            height: dialSize,
          }}
        >
          <button
            onClick={() => setPickerOpen('center')}
            className="cursor-pointer"
            style={{ width: dialSize, height: dialSize, background: "transparent", border: "none", position: "relative" }}
          >
            <svg width={dialSize} height={dialSize} viewBox={`0 0 ${dialCenter * 2} ${dialCenter * 2}`}>
              <circle cx={dialCenter} cy={dialCenter} r={dialCenter - 5} fill="#185fa5" />
              <circle cx={dialCenter} cy={dialCenter} r={dialRadius} stroke="#10355f" strokeWidth={dialStroke} fill="none" />
              <circle
                cx={dialCenter} cy={dialCenter} r={dialRadius}
                stroke={centerSlot === 'soc' || centerSlot === 'ah_remaining' ? dialArcColor : "#22c55e"}
                strokeWidth={dialStroke}
                strokeLinecap="round"
                fill="none"
                strokeDasharray={`${dashLen} ${circumference}`}
                strokeDashoffset="0"
                transform={`rotate(-90 ${dialCenter} ${dialCenter})`}
              />
              {/* 4-line center display */}
              <text x={dialCenter} y={dialCenter - 28} textAnchor="middle" fill="#ffffff" fontSize={socNumFS} fontWeight="700">
                {socPercent != null ? `${socPercent.toFixed(2)}%` : '--'}
              </text>
              <text x={dialCenter} y={dialCenter - 2} textAnchor="middle" fill="#a3bffa" fontSize={14} fontWeight="600">
                {sumAuxAmps > 0 ? `${sumAuxAmps.toFixed(1)}A aux` : ''}
              </text>
              <text x={dialCenter} y={dialCenter + 18} textAnchor="middle" fill="#a3bffa" fontSize={14} fontWeight="600">
                {batteryVoltage != null ? `${batteryVoltage.toFixed(2)}V` : '--'}
              </text>
              <text x={dialCenter} y={dialCenter + 38} textAnchor="middle" fill="#a3bffa" fontSize={14} fontWeight="600">
                {ahRemaining != null ? `${ahRemaining}Ah` : '--'}
              </text>
              <text x={dialCenter} y={dialCenter - 48} textAnchor="middle" fill="rgba(255,255,255,0.5)" fontSize={18}>
                <tspan>▾</tspan>
              </text>
            </svg>
          </button>
        </div>

        {/* Backdrop behind picker */}
        {pickerOpen != null && (
          <div
            className="absolute inset-0 cursor-pointer"
            style={{ background: "rgba(0,0,0,0.35)", borderRadius: 25, zIndex: 25 }}
            onClick={() => setPickerOpen(null)}
          />
        )}

        {/* Unified Picker Overlay */}
        {pickerOpen != null && (
          <div
            className="absolute z-30 rounded-2xl overflow-hidden shadow-2xl"
            data-picker-overlay="true"
            style={{
              background: "#141b2d",
              border: "1px solid rgba(255,255,255,0.15)",
              top: "50%",
              left: "50%",
              transform: "translate(-50%, -50%)",
              width: 360,
              maxHeight: 420,
              overflowY: 'auto',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-white/10">
              <span className="text-[13px] font-bold text-white">
                {pickerOpen === 'center' ? 'Select Center Dial' : `Select Metric for Slot ${(pickerOpen as number) + 1}`}
              </span>
              <span className="text-[11px] text-gray-400 ml-2">Click to swap</span>
            </div>
            <div className="py-1">
              {ALL_METRICS.map((metric) => {
                const isSelected = pickerOpen === 'center'
                  ? centerSlot === metric.key
                  : pillSlots[pickerOpen as number] === metric.key;
                const inCenter = centerSlot === metric.key;
                const inSlot = pillSlots.indexOf(metric.key);
                const preview = inCenter ? ' (center)' : inSlot >= 0 ? ` (slot ${inSlot + 1})` : '';
                const isDisabled = pickerOpen !== 'center' && inCenter;
                return (
                  <button
                    key={metric.key}
                    onClick={() => {
                      if (!isDisabled) {
                        pickMetric(pickerOpen as number | 'center', metric.key);
                      }
                    }}
                    className="w-full flex items-center justify-between px-4 py-3.5 text-left cursor-pointer whitespace-nowrap transition-colors hover:bg-white/5"
                    style={{
                      color: isSelected ? "#60a5fa" : isDisabled ? "#4b5563" : "#d1d5db",
                      cursor: isDisabled ? 'not-allowed' : 'pointer',
                      opacity: isDisabled ? 0.4 : 1,
                    }}
                  >
                    <span className="text-[15px] font-semibold">{metric.label}</span>
                    <span className="text-[12px]" style={{ color: isSelected ? "#60a5fa" : "#6b7280" }}>
                      {metric.unit}{preview}
                    </span>
                  </button>
                );
              })}
            </div>
            <button
              onClick={() => setPickerOpen(null)}
              className="w-full px-4 py-3.5 text-left cursor-pointer transition-colors hover:bg-white/5 border-t border-white/10"
              style={{ color: "#9ca3af" }}
            >
              <span className="text-[15px] font-semibold">Cancel</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}