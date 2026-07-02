/**
 * RigLiveDataTab — Clean unified live data view.
 * Just the full-width monitor dashboard + diagnostic probe (Renogy only) + connections management.
 */

import { useState, useEffect, useCallback, useMemo } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import { useLiveMonitoring, PROVIDER_META, type MonitoringProvider, type DeviceMetric } from "@/hooks/useLiveMonitoring";
import type { OffGridSystem } from "@/lib/systemData";
import { deriveExistingComponents, type ExistingComponents } from "@/lib/systemData";
import { type AtomicInventory } from "@/lib/atomicComponents";
import RigTabShell from "./RigTabShell";
import PageHelpDrawer, { HelpButton } from "@/components/feature/PageHelpDrawer";
import { RIG_HUB_TAB_HELP } from "./RigHubHelpTab";
import BatteryMonitorDisplay from "./BatteryMonitorDisplay";
import type { HistoryChartData, ChargingSource, TimeRange, PowerTrendData, PowerTrendPoint, SolarYieldBar } from "./charts/types";
import { getBucketStart, getBucketLabel, preFillBuckets, getRangeBounds } from "./charts/utils";
import RenogyDiagnosticPanel from "./RenogyDiagnosticPanel";
import { useTankLevels } from "@/hooks/useTankLevels";
import { useTemperatureReadings } from "@/hooks/useTemperatureReadings";
import { useEnergyHistory } from "@/hooks/useEnergyHistory";

// ── Brand detection ──────────────────────────────────────────────────────────
function detectProviderFromSystem(system: OffGridSystem | undefined): MonitoringProvider | null {
  if (!system) return null;
  const ec: ExistingComponents = deriveExistingComponents(system);
  const ai = (system as Record<string, unknown>).atomicInventory as AtomicInventory | undefined;

  const brands: string[] = [];
  if (ec.battery?.brand) brands.push(ec.battery.brand.toLowerCase());
  if (ec.panels?.brand) brands.push(ec.panels.brand.toLowerCase());
  if (ec.mppt?.brand) brands.push(ec.mppt.brand.toLowerCase());
  if (ec.inverter?.brand) brands.push(ec.inverter.brand.toLowerCase());
  if (ec.dcdc?.brand) brands.push(ec.dcdc.brand.toLowerCase());

  if (ai?.monitoringDevices) {
    for (const d of ai.monitoringDevices) {
      if (d.brand) brands.push(d.brand.toLowerCase());
      if (d.model) brands.push(d.model.toLowerCase());
    }
  }
  if (ai?.integratedSystems) {
    for (const s of ai.integratedSystems) {
      if (s.brand) brands.push(s.brand.toLowerCase());
      if (s.model) brands.push(s.model.toLowerCase());
    }
  }

  const allBrands = brands.join(" ");
  if (allBrands.includes("renogy")) return "renogy_one";
  if (allBrands.includes("victron")) return "victron_vrm";
  if (allBrands.includes("ecoflow")) return "ecoflow";
  if (allBrands.includes("bluetti")) return "bluetti";
  return null;
}

function allRequiredFieldsFilled(provider: MonitoringProvider, formValues: Record<string, string>): boolean {
  const meta = PROVIDER_META[provider];
  return meta.fields.filter((f) => f.required !== false).every((f) => (formValues[f.key] ?? "").trim().length > 0);
}

// ─── Detect API-capable devices from system components ──────────────────────

interface ApiCapableDevice {
  brand: string;
  model: string;
  provider: MonitoringProvider;
  providerLabel: string;
}

const RENOGY_API_BRANDS = ["renogy"];
const RENOGY_API_MODELS = ["one core", "one m1", "bt-1", "bt1", "rover", "adventurer", "wanderer", "lycan"];
const VICTRON_API_BRANDS = ["victron", "victronenergy"];
const VICTRON_API_MODELS = ["cerbo", "venus", "ekrano", "quattro", "multiplus", "color control", "ccgx", "smartsolar", "bmv", "smartshunt"];
const ECOFLOW_API_BRANDS = ["ecoflow"];
const ECOFLOW_API_MODELS = ["delta pro", "delta max", "river pro", "delta 2", "power kit"];
const BLUETTI_API_BRANDS = ["bluetti"];
const BLUETTI_API_MODELS = ["ac300", "ac200", "ac200p", "ep500", "b230", "b300"];

function detectApiDevicesFromSystem(system: OffGridSystem): ApiCapableDevice[] {
  const ai = (system as Record<string, unknown>).atomicInventory as AtomicInventory | undefined;
  const ec = system.existingComponents;
  const results: ApiCapableDevice[] = [];
  const seen = new Set<string>();

  const check = (brand: string, model: string) => {
    if (!brand || !model) return;
    const b = brand.toLowerCase();
    const m = model.toLowerCase();
    const key = `${b}|||${m}`;
    if (seen.has(key)) return;
    seen.add(key);

    if (RENOGY_API_BRANDS.some((rb) => b.includes(rb)) || RENOGY_API_MODELS.some((rm) => m.includes(rm))) {
      results.push({ brand, model, provider: "renogy_one", providerLabel: "Renogy ONE Core" });
    } else if (VICTRON_API_BRANDS.some((vb) => b.includes(vb)) || VICTRON_API_MODELS.some((vm) => m.includes(vm))) {
      results.push({ brand, model, provider: "victron_vrm", providerLabel: "Victron VRM" });
    } else if (ECOFLOW_API_BRANDS.some((eb) => b.includes(eb)) || ECOFLOW_API_MODELS.some((em) => m.includes(em))) {
      results.push({ brand, model, provider: "ecoflow", providerLabel: "EcoFlow" });
    } else if (BLUETTI_API_BRANDS.some((bb) => b.includes(bb)) || BLUETTI_API_MODELS.some((bm) => m.includes(bm))) {
      results.push({ brand, model, provider: "bluetti", providerLabel: "Bluetti" });
    }
  };

  if (ai) {
    [...ai.batteries, ...ai.chargeControllers, ...(ai.monitoringDevices ?? []), ...(ai.integratedSystems ?? [])]
      .forEach((d) => check(d.brand, d.model));
  }
  if (ec) {
    const ecAny = ec as Record<string, unknown>;
    Object.values(ecAny).forEach((v) => {
      if (v && typeof v === "object" && "brand" in (v as object) && "model" in (v as object)) {
        const dev = v as { brand: string; model: string };
        check(dev.brand, dev.model);
      }
    });
  }

  return results;
}

// ─── Device metrics JSONB type ──────────────────────────────────────────────
interface DeviceMetricJson {
  deviceId: string;
  name: string;
  category: string;
  online: boolean;
  metrics: Record<string, unknown>;
  relays?: Array<Record<string, unknown>>;
}

interface HistoricalReading {
  recorded_at: string;
  soc_percent: number | null;
  battery_voltage: number | null;
  battery_current: number | null;
  pv_power_w: number | null;
  battery_power_w: number | null;
  ac_load_w: number | null;
  daily_yield_wh: number | null;
  battery_temp_c: number | null;
  aux_charge_w: number | null;
  aux_charge_amps: number | null;
  device_metrics: DeviceMetricJson[] | null;
}

// ─── Extract charging watts from device_metrics JSONB ──────────────────────
// v2.8: Reads solarWatts from controller/MPPT devices and aux charging watts
// from DC-DC charger devices, since pv_power_w/aux_charge_w may be NULL
// due to the edge function's cross-device overwrite bug (fixed in v2.8).
function extractChargingFromMetrics(metrics: DeviceMetricJson[] | null): { solarW: number; auxW: number; maxSolarW: number; maxAuxW: number } {
  let solarW = 0;
  let auxW = 0;
  let maxSolarW = 0;
  let maxAuxW = 0;

  if (!metrics || !Array.isArray(metrics)) return { solarW, auxW, maxSolarW, maxAuxW };

  for (const dm of metrics) {
    const cat = (dm.category ?? "").toLowerCase();
    const m = dm.metrics ?? {};

    if (cat.includes("controller") || cat.includes("mppt")) {
      const sw = Number(m.solarWatts ?? m.solarPower ?? m.chargePower ?? 0);
      if (sw > 0) {
        solarW += sw;
        if (sw > maxSolarW) maxSolarW = sw;
      }
    }

    if (cat.includes("dc-dc") || cat.includes("dc dc") || cat.includes("dcdc") || cat.includes("charger")) {
      const aw = Number(m.auxiliaryBatteryChargingWatts ?? m.auxChargeWatts ?? m.dcDcChargePower ?? 0);
      if (aw > 0) {
        auxW += aw;
        if (aw > maxAuxW) maxAuxW = aw;
      }
    }
  }

  return { solarW, auxW, maxSolarW, maxAuxW };
}

interface Props {
  systemId: string;
  system: OffGridSystem;
  activeSeason?: import("@/lib/seasonDetect").SeasonKey;
}

export default function RigLiveDataTab({ systemId, system, activeSeason }: Props) {
  const { user } = useAuth();

  const {
    connections,
    activeConnection,
    latestReading,
    isConnected,
    isLoading,
    isFetching,
    fetchError,
    deviceMetrics,
    refresh,
    saveConnection,
    deleteConnection,
    testConnection,
  } = useLiveMonitoring(systemId);

  const { tanks: tankLevels } = useTankLevels(systemId);
  const { readings: tempReadings } = useTemperatureReadings(systemId);

  const batteryCapacityAh = useMemo(() => {
    const ec = deriveExistingComponents(system);
    const ah = ec.battery?.ah ?? 0;
    const qty = ec.battery?.qty ?? 0;
    return ah * qty > 0 ? ah * qty : null;
  }, [system]);

  const batteryChemistry = useMemo(() => {
    const ec = deriveExistingComponents(system);
    return ec.battery?.chemistry ?? null;
  }, [system]);

  // ── Energy History ──
  const {
    summary: energySummary,
    records: energyRecords,
    isLoading: energyLoading,
    isFetching: energyFetching,
    daysBack: energyDaysBack,
    effectiveDaysBack: effectiveEnergyDaysBack,
    setDaysBack: setEnergyDaysBack,
    fetchHistory,
    backfillHistory,
    backfillProgress: energyBackfillProgress,
    hasMoreHistory: energyHasMoreHistory,
    reload: reloadEnergy,
  } = useEnergyHistory(systemId);

  // Auto-fetch energy history when connected & reading is live
  useEffect(() => {
    if (activeConnection && latestReading?.is_live) {
      fetchHistory(activeConnection.id);
    }
  }, [activeConnection?.id, latestReading?.is_live]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Charging sources from device metrics (sum of all devices that charge) ──
  const chargingSources = useMemo((): ChargingSource[] => {
    const sources: ChargingSource[] = [];
    for (const dm of deviceMetrics) {
      const cat = dm.category?.toLowerCase() ?? "";
      const name = dm.name ?? cat;
      const m = dm.metrics ?? {};
      let watts = 0;
      let amps: number | undefined;

      // Controller: solarWatts + solarAmps (with milliamp scaling)
      if (cat.includes("controller") || cat.includes("mppt")) {
        watts = Number(m.solarWatts ?? 0);
        let rawAmps = Number(m.solarAmps ?? m.solarChargingAmps ?? m.chargeAmps ?? 0);
        if (rawAmps > 1000) rawAmps = rawAmps / 1000;
        if (rawAmps > 0) amps = rawAmps;
      }
      // DC-DC charger: aux watts + aux amps (with milliamp scaling)
      else if (cat.includes("dc-dc") || cat.includes("dc dc") || cat.includes("dcdc") || cat.includes("charger")) {
        watts = Number(m.auxiliaryBatteryChargingWatts ?? 0);
        let rawAmps = Number(m.auxiliaryBatteryChargingAmps ?? 0);
        if (rawAmps > 100) rawAmps = rawAmps / 1000;
        if (rawAmps > 0) amps = rawAmps;
      }
      // Inverter/charger
      else if (cat.includes("inverter")) {
        watts = Number(m.chargePower ?? m.chargingPower ?? m.chargingWatts ?? 0);
      }

      if (watts > 0) {
        sources.push({ name, watts, amps });
      }
    }
    return sources;
  }, [deviceMetrics]);

  // ── Relay channels ──
  const relayChannels = useMemo(() => {
    const channels: Array<{ deviceId: string; deviceName: string; channelId: string; label: string; state: "on" | "off" | "unknown" }> = [];
    for (const dm of deviceMetrics) {
      if (dm.relays && dm.relays.length > 0) {
        for (const r of dm.relays) {
          channels.push({ deviceId: dm.deviceId, deviceName: dm.name, channelId: r.channelId, label: r.label, state: r.state });
        }
      }
    }
    return channels;
  }, [deviceMetrics]);

  // ── Device statuses ──
  const deviceStatuses = useMemo(() => {
    return deviceMetrics.map((dm: DeviceMetric) => ({
      deviceId: dm.deviceId,
      name: dm.name,
      category: dm.category,
      online: dm.online,
      primaryValue: dm.metrics?.solarWatts != null ? `${Math.round(Number(dm.metrics.solarWatts))}W`
        : dm.metrics?.loadWatts != null ? `${Math.round(Number(dm.metrics.loadWatts))}W`
        : undefined,
    }));
  }, [deviceMetrics]);

  // ── History state ──
  const [history, setHistory] = useState<HistoricalReading[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [timeRange, setTimeRange] = useState<"24h" | "7d" | "30d" | "90d">("24h");

  // ── Setup modal state ──
  const [setupOpen, setSetupOpen] = useState(false);
  const [selectedProvider, setSelectedProvider] = useState<MonitoringProvider | null>(null);
  const [formValues, setFormValues] = useState<Record<string, string>>({});
  const [testResult, setTestResult] = useState<{ success: boolean; error?: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const helpContent = RIG_HUB_TAB_HELP.livedata;

  // ── Relay toggle state ──
  const [isToggling, setIsToggling] = useState(false);
  const [togglingChannelId, setTogglingChannelId] = useState<string | null>(null);

  // ── Diagnostic panel state ──
  const [diagnosticOpen, setDiagnosticOpen] = useState(false);

  // ── v10: Time bucket helpers (imported from charts/utils) ────────────────

  // ── v10: SOC line chart data ───────────────────────────────────────────────
  function computeSocBars(history: HistoricalReading[], range: TimeRange) {
    const { intervalMinutes } = getRangeBounds(range);
    const buckets = preFillBuckets(range, (label, timestamp) => ({
      label, sum: 0, count: 0, timestamp,
    }));
    for (const r of history) {
      if (r.soc_percent == null) continue;
      const ts = new Date(r.recorded_at);
      const key = getBucketStart(ts, intervalMinutes);
      const b = buckets.get(key);
      if (!b) continue;
      b.sum += r.soc_percent;
      b.count++;
    }
    return Array.from(buckets.entries()).sort((a, b) => a[0] - b[0]).map(([, b]) => ({
      label: b.label,
      value: b.count > 0 ? Math.round(b.sum / b.count) : 0,
      timestamp: b.timestamp,
    }));
  }

  // ── v10: Current centered bar chart data ───────────────────────────────────
  function computeCurrentBars(history: HistoricalReading[], range: TimeRange) {
    const { intervalMinutes } = getRangeBounds(range);
    const buckets = preFillBuckets(range, (label, timestamp) => ({
      label, sum: 0, count: 0, peakPos: 0, peakNeg: 0, timestamp,
    }));
    for (const r of history) {
      if (r.battery_current == null) continue;
      const ts = new Date(r.recorded_at);
      const key = getBucketStart(ts, intervalMinutes);
      const b = buckets.get(key);
      if (!b) continue;
      b.sum += r.battery_current;
      b.count++;
      if (r.battery_current > b.peakPos) b.peakPos = r.battery_current;
      if (r.battery_current < b.peakNeg) b.peakNeg = r.battery_current;
    }
    return Array.from(buckets.entries()).sort((a, b) => a[0] - b[0]).map(([, b]) => ({
      label: b.label,
      value: b.count > 0 ? Math.round(b.sum / b.count * 10) / 10 : 0,
      peakPositive: b.peakPos > 0 ? Math.round(b.peakPos * 10) / 10 : null,
      peakNegative: b.peakNeg < 0 ? Math.round(b.peakNeg * 10) / 10 : null,
      timestamp: b.timestamp,
    }));
  }

  // ── v10: Charging stacked chart data ───────────────────────────────────────
  function computeChargingBars(history: HistoricalReading[], range: TimeRange) {
    const { intervalMinutes } = getRangeBounds(range);
    const buckets = preFillBuckets(range, (label, timestamp) => ({
      label,
      devices: new Map<string, { name: string; amps: number; watts: number; peakWatts: number; count: number }>(),
      timestamp,
    }));

    const bucketHours = intervalMinutes / 60;

    for (let i = 0; i < history.length; i++) {
      const r = history[i];
      const ts = new Date(r.recorded_at);
      const voltage = r.battery_voltage && r.battery_voltage > 0 ? r.battery_voltage : 12.8;

      const key = getBucketStart(ts, intervalMinutes);
      const b = buckets.get(key);
      if (!b) continue;

      let foundSolarInMetrics = false;
      let foundDcDcInMetrics = false;

      // Extract from device_metrics
      if (r.device_metrics) {
        for (const dm of r.device_metrics) {
          const cat = (dm.category ?? "").toLowerCase();
          const m = dm.metrics ?? {};
          const name = dm.name || "Unknown";

          let watts = 0;
          let amps: number | undefined;
          if (cat.includes("controller") || cat.includes("mppt")) {
            watts = Number(m.solarWatts ?? m.solarPower ?? m.chargePower ?? 0);
            let rawAmps = Number(m.solarAmps ?? m.chargeAmps ?? 0);
            // Renogy sometimes returns solarAmps in unscaled units (e.g. 13000 instead of 13.0)
            if (rawAmps > 1000) rawAmps = rawAmps / 1000;
            amps = rawAmps > 0 ? rawAmps : (voltage > 0 ? watts / voltage : 0);
            if (watts > 0) foundSolarInMetrics = true;
          } else if (cat.includes("dc-dc") || cat.includes("dcdc") || cat.includes("charger")) {
            watts = Number(m.auxiliaryBatteryChargingWatts ?? m.auxChargeWatts ?? m.dcDcChargePower ?? 0);
            let rawAmps = Number(m.auxiliaryBatteryChargingAmps ?? m.auxChargeAmps ?? m.dcDcChargeAmps ?? 0);
            if (rawAmps > 100) rawAmps = rawAmps / 1000;
            amps = rawAmps > 0 ? rawAmps : (voltage > 0 ? watts / voltage : 0);
            if (watts > 0) foundDcDcInMetrics = true;
          } else if (cat.includes("inverter")) {
            watts = Number(m.chargePower ?? m.chargingPower ?? m.chargingWatts ?? 0);
            let rawAmps = Number(m.chargeAmps ?? m.chargingAmps ?? 0);
            if (rawAmps > 1000) rawAmps = rawAmps / 1000;
            amps = rawAmps > 0 ? rawAmps : (voltage > 0 ? watts / voltage : 0);
          }

          if (watts > 0 && amps != null && amps > 0) {
            if (!b.devices.has(name)) b.devices.set(name, { name, amps: 0, watts: 0, peakWatts: 0, count: 0 });
            const d = b.devices.get(name)!;
            d.amps += amps;
            d.watts += watts;
            if (watts > d.peakWatts) d.peakWatts = watts;
            d.count++;
          }
        }
      }

      // Fallback: pv_power_w
      if (!foundSolarInMetrics && r.pv_power_w != null && r.pv_power_w > 0) {
        const name = "Solar";
        const amps = voltage > 0 ? r.pv_power_w / voltage : 0;
        if (!b.devices.has(name)) b.devices.set(name, { name, amps: 0, watts: 0, peakWatts: 0, count: 0 });
        const d = b.devices.get(name)!;
        d.amps += amps;
        d.watts += r.pv_power_w;
        if (r.pv_power_w > d.peakWatts) d.peakWatts = r.pv_power_w;
        d.count++;
      }

      // Fallback: aux_charge_w
      if (!foundDcDcInMetrics && r.aux_charge_w != null && r.aux_charge_w > 0) {
        const name = "DC-DC";
        const amps = r.aux_charge_amps != null ? r.aux_charge_amps : (voltage > 0 ? r.aux_charge_w / voltage : 0);
        if (!b.devices.has(name)) b.devices.set(name, { name, amps: 0, watts: 0, peakWatts: 0, count: 0 });
        const d = b.devices.get(name)!;
        d.amps += amps;
        d.watts += r.aux_charge_w;
        if (r.aux_charge_w > d.peakWatts) d.peakWatts = r.aux_charge_w;
        d.count++;
      }
    }

    return Array.from(buckets.entries()).sort((a, b) => a[0] - b[0]).map(([, b]) => {
      const devices = Array.from(b.devices.values()).map(d => ({
        name: d.name,
        amps: d.count > 0 ? Math.round(d.amps / d.count * 10) / 10 : 0,
        watts: d.count > 0 ? Math.round(d.watts / d.count) : 0,
        peakWatts: d.peakWatts,
        wh: d.count > 0 ? Math.round((d.watts / d.count) * bucketHours) : 0,
      }));
      const totalAmps = Math.round(devices.reduce((sum, d) => sum + d.amps, 0) * 10) / 10;
      const totalWatts = Math.round(devices.reduce((sum, d) => sum + d.watts, 0));
      const totalWh = Math.round(devices.reduce((sum, d) => sum + d.wh, 0));
      const totalPeakWatts = Math.max(...devices.map(d => d.peakWatts), 0);
      return { label: b.label, devices, totalAmps, totalWatts, totalWh, totalPeakWatts, timestamp: b.timestamp };
    });
  }

  // ── v10: Inverter dual chart data ──────────────────────────────────────────
  function computeInverterBars(history: HistoricalReading[], range: TimeRange) {
    const { intervalMinutes } = getRangeBounds(range);
    const buckets = preFillBuckets(range, (label, timestamp) => ({
      label, ampsSum: 0, ampsCount: 0, peakAmps: 0, peakWatts: 0, timestamp,
    }));

    for (let i = 0; i < history.length; i++) {
      const r = history[i];
      const ts = new Date(r.recorded_at);
      const voltage = r.battery_voltage && r.battery_voltage > 0 ? r.battery_voltage : 12.8;

      const key = getBucketStart(ts, intervalMinutes);
      const b = buckets.get(key);
      if (!b) continue;

      let loadW = 0;

      // From device_metrics (inverter devices only)
      if (r.device_metrics) {
        for (const dm of r.device_metrics) {
          const cat = (dm.category ?? "").toLowerCase();
          if (cat.includes("inverter")) {
            const m = dm.metrics ?? {};
            const lw = Number(m.loadWatts ?? m.acOutputWatts ?? m.loadPower ?? 0);
            if (lw > loadW) loadW = lw;
          }
        }
      }

      // Fallback to ac_load_w
      if (loadW === 0 && r.ac_load_w != null && r.ac_load_w > 0) {
        loadW = r.ac_load_w;
      }

      if (loadW > 0) {
        const amps = loadW / voltage;
        b.ampsSum += amps;
        b.ampsCount++;
        if (amps > b.peakAmps) b.peakAmps = amps;
        if (loadW > b.peakWatts) b.peakWatts = loadW;
      }
    }

    return Array.from(buckets.entries()).sort((a, b) => a[0] - b[0]).map(([, b]) => ({
      label: b.label,
      ampsUsed: b.ampsCount > 0 ? Math.round(b.ampsSum / b.ampsCount * 10) / 10 : 0,
      peakAmps: Math.round(b.peakAmps * 10) / 10,
      peakWatts: Math.round(b.peakWatts),
      timestamp: b.timestamp,
    }));
  }

  // ─── Power Trend: unified 24h multi-device line chart data ───────────────
  function getPowerTrendInterval(range: TimeRange): number {
    switch (range) {
      case "24h": return 5;   // 5-minute buckets  (~288 pts)
      case "7d":  return 60;  // hourly buckets    (~168 pts)
      case "30d": return 240; // 4-hour buckets    (~180 pts)
      case "90d": return 1440; // daily buckets    (~90 pts)
    }
  }

  function computePowerTrendData(history: HistoricalReading[], range: TimeRange): PowerTrendData {
    const intervalMinutes = getPowerTrendInterval(range);
    const msPerBucket = intervalMinutes * 60 * 1000;

    const now = new Date();
    const hours = range === "24h" ? 24 : range === "7d" ? 168 : range === "30d" ? 720 : 2160;
    const start = new Date(now.getTime() - hours * 60 * 60 * 1000);

    // Align start to bucket boundary
    const alignedStart = new Date(start);
    if (intervalMinutes >= 60 * 24) {
      alignedStart.setHours(0, 0, 0, 0);
    } else if (intervalMinutes >= 4 * 60) {
      alignedStart.setMinutes(0, 0, 0);
      alignedStart.setHours(Math.floor(alignedStart.getHours() / 4) * 4);
    } else if (intervalMinutes >= 60) {
      alignedStart.setMinutes(0, 0, 0);
    } else {
      alignedStart.setMinutes(Math.floor(alignedStart.getMinutes() / intervalMinutes) * intervalMinutes, 0, 0);
    }

    // Pre-fill buckets
    const buckets = new Map<number, {
      label: string; timestamp: number;
      roofPanelsW: number; roofCount: number;
      engineW: number; engineCount: number;
      batteryW: number; batteryCount: number;
      inverterW: number; inverterCount: number;
      socSum: number; socCount: number;
    }>();

    let t = alignedStart.getTime();
    const endMs = now.getTime();
    while (t <= endMs) {
      const label = (() => {
        const d = new Date(t);
        if (intervalMinutes >= 60 * 24) {
          const m = String(d.getMonth() + 1).padStart(2, "0");
          const day = String(d.getDate()).padStart(2, "0");
          return `${m}-${day}`;
        }
        if (intervalMinutes >= 60) {
          return `${String(d.getHours()).padStart(2, "0")}:00`;
        }
        return `${String(d.getHours()).padStart(2, "0")}:${String(Math.floor(d.getMinutes() / intervalMinutes) * intervalMinutes).padStart(2, "0")}`;
      })();
      buckets.set(t, {
        label, timestamp: t,
        roofPanelsW: 0, roofCount: 0,
        engineW: 0, engineCount: 0,
        batteryW: 0, batteryCount: 0,
        inverterW: 0, inverterCount: 0,
        socSum: 0, socCount: 0,
      });
      t += msPerBucket;
    }

    for (const r of history) {
      const ts = new Date(r.recorded_at);
      // Bucket key: align to interval
      const b = new Date(ts);
      if (intervalMinutes >= 60 * 24) {
        b.setHours(0, 0, 0, 0);
      } else if (intervalMinutes >= 4 * 60) {
        b.setMinutes(0, 0, 0);
        b.setHours(Math.floor(b.getHours() / 4) * 4);
      } else if (intervalMinutes >= 60) {
        b.setMinutes(0, 0, 0);
      } else {
        b.setMinutes(Math.floor(b.getMinutes() / intervalMinutes) * intervalMinutes, 0, 0);
      }
      const key = b.getTime();
      const bucket = buckets.get(key);
      if (!bucket) continue;

      // Solar from device_metrics
      if (r.device_metrics) {
        for (const dm of r.device_metrics) {
          const cat = (dm.category ?? "").toLowerCase();
          const m = dm.metrics ?? {};
          const sw = Number(m.solarWatts ?? 0);
          if (sw > 0 && (cat.includes("controller") || cat.includes("mppt"))) {
            bucket.roofPanelsW += sw;
            bucket.roofCount++;
          }
          const aw = Number(m.auxiliaryBatteryChargingWatts ?? 0);
          if (aw > 0 && (cat.includes("dc-dc") || cat.includes("dcdc") || cat.includes("charger"))) {
            bucket.engineW += aw;
            bucket.engineCount++;
          }
          const lw = Number(m.loadWatts ?? m.loadActiveWatts ?? 0);
          if (lw > 0 && cat.includes("inverter")) {
            bucket.inverterW += lw;
            bucket.inverterCount++;
          }
        }
      }

      // Fallbacks
      if (bucket.roofCount === 0 && r.pv_power_w != null && r.pv_power_w > 0) {
        bucket.roofPanelsW += r.pv_power_w;
        bucket.roofCount++;
      }
      if (bucket.engineCount === 0 && r.aux_charge_w != null && r.aux_charge_w > 0) {
        bucket.engineW += r.aux_charge_w;
        bucket.engineCount++;
      }
      if (bucket.inverterCount === 0 && r.ac_load_w != null && r.ac_load_w > 0) {
        bucket.inverterW += r.ac_load_w;
        bucket.inverterCount++;
      }

      // Battery power: V × I
      let bpw = r.battery_power_w ?? 0;
      if (bpw === 0 && r.battery_voltage != null && r.battery_current != null) {
        bpw = r.battery_voltage * r.battery_current;
      }
      bucket.batteryW += bpw;
      bucket.batteryCount++;

      // SOC
      if (r.soc_percent != null) {
        bucket.socSum += r.soc_percent;
        bucket.socCount++;
      }
    }

    const raw = Array.from(buckets.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([, b]) => ({
        timestamp: b.timestamp,
        label: b.label,
        roofPanelsW: b.roofCount > 0 ? Math.round(b.roofPanelsW / b.roofCount) : 0,
        engineW: b.engineCount > 0 ? Math.round(b.engineW / b.engineCount) : 0,
        batteryW: b.batteryCount > 0 ? Math.round(b.batteryW / b.batteryCount) : 0,
        inverterW: b.inverterCount > 0 ? Math.round(b.inverterW / b.inverterCount) : 0,
        socPct: b.socCount > 0 ? Math.round(b.socSum / b.socCount) : null,
      }));

    // Trim trailing all-zero buckets to avoid edge spikes
    let lastIdx = raw.length;
    while (lastIdx > 0) {
      const p = raw[lastIdx - 1];
      if (p.roofPanelsW === 0 && p.engineW === 0 && p.batteryW === 0 && p.inverterW === 0 && p.socPct == null) {
        lastIdx--;
      } else break;
    }
    const trimmed = raw.slice(0, Math.max(lastIdx, 1));

    const maxWatts = trimmed.reduce(
      (mx, p) => Math.max(mx, p.roofPanelsW, p.engineW, Math.abs(p.batteryW), p.inverterW),
      1
    );
    const socs = trimmed.map((p) => p.socPct).filter((s): s is number => s != null);
    const minSoc = socs.length > 0 ? Math.min(...socs) : 0;
    const maxSoc = socs.length > 0 ? Math.max(...socs) : 100;

    return { points: trimmed, maxWatts, minSoc, maxSoc, unit: "W" as const };
  }

  // ─── Power Trend from daily energy records (30d/90d) ─────────────────────
  function computePowerTrendDataFromEnergyDaily(
    energyRecs: typeof energyRecords,
    range: TimeRange
  ): PowerTrendData {
    if (!energyRecs || energyRecs.length === 0) {
      return { points: [], maxWatts: 1, minSoc: 0, maxSoc: 100, unit: "Wh" };
    }
    const days = range === "30d" ? 30 : 90;
    const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    const filtered = [...energyRecs]
      .filter((r) => new Date(r.date) >= cutoff)
      .sort((a, b) => a.date.localeCompare(b.date));

    const points: PowerTrendPoint[] = filtered.map((r) => ({
      timestamp: new Date(r.date).getTime(),
      label: r.date.slice(5),
      roofPanelsW: r.solar_yield_wh,
      engineW: r.alternator_charge_wh,
      batteryW: 0,
      inverterW: 0,
      socPct: r.max_soc ?? r.min_soc ?? null,
    }));

    const maxWatts = points.reduce(
      (mx, p) => Math.max(mx, p.roofPanelsW + p.engineW),
      1
    );
    const socs = points.map((p) => p.socPct).filter((s): s is number => s != null);

    return {
      points,
      maxWatts,
      minSoc: socs.length > 0 ? Math.min(...socs) : 0,
      maxSoc: socs.length > 0 ? Math.max(...socs) : 100,
      unit: "Wh",
    };
  }

  // ── Solar Yield: daily energy bar chart data from energy_records ──────────
  function computeSolarYieldData(energyRecs: typeof energyRecords): SolarYieldBar[] {
    if (!energyRecs || energyRecs.length === 0) return [];
    return energyRecs.map((r) => ({
      label: r.date.slice(5),
      date: r.date,
      solarWh: r.solar_yield_wh,
      alternatorWh: r.alternator_charge_wh,
      shoreWh: r.shore_charge_wh,
      timestamp: new Date(r.date).getTime(),
    }));
  }

  // ── v10: Shunt dual-axis chart data — net Wh bars + avg SOC line ────────
  function computeShuntBars(history: HistoricalReading[], range: TimeRange) {
    const { intervalMinutes } = getRangeBounds(range);
    const buckets = preFillBuckets(range, (label, timestamp) => ({
      label,
      netWh: 0,
      socSum: 0,
      socCount: 0,
      readingCount: 0,
      timestamp,
    }));

    let lastTimestamp: number | null = null;
    let lastPower: number | null = null;

    for (const r of history) {
      const ts = new Date(r.recorded_at);
      const key = getBucketStart(ts, intervalMinutes);
      const b = buckets.get(key);
      if (!b) continue;

      // Power: prefer battery_power_w, compute from V*I as fallback
      // v2: treat 0 as invalid when V*I is available — Renogy stores 0.0 in
      // battery_power_w when the reading has no real power data
      let power = r.battery_power_w ?? 0;
      if (power === 0 && r.battery_voltage != null && r.battery_current != null) {
        power = r.battery_voltage * r.battery_current;
      }

      // Trapezoid integration with PREVIOUS reading (cross-bucket continuity)
      if (lastTimestamp != null && lastPower != null) {
        const deltaSeconds = (ts.getTime() - lastTimestamp) / 1000;
        // Cap gaps > 1 hour to avoid spurious values after long outages
        if (deltaSeconds > 0 && deltaSeconds <= 3600) {
          const avgPower = (lastPower + power) / 2;
          b.netWh += (avgPower * deltaSeconds) / 3600;
        }
      }

      lastTimestamp = ts.getTime();
      lastPower = power;
      b.readingCount++;

      if (r.soc_percent != null) {
        b.socSum += r.soc_percent;
        b.socCount++;
      }
    }

    return Array.from(buckets.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([, b]) => ({
        label: b.label,
        netWh: Math.round(b.netWh * 10) / 10,
        avgSoc: b.socCount > 0 ? Math.round(b.socSum / b.socCount) : 0,
        readingCount: b.readingCount,
        timestamp: b.timestamp,
      }));
  }

  // ── v10: Chart data ────────────────────────────────────────────────────────
  const chartData = useMemo((): import("./charts/types").HistoryChartData => {
    const empty = { fiveMinute: undefined, hourly: undefined, daily: undefined };
    if (history.length < 2) return { soc: empty, current: empty, charging: empty, inverter: empty, shunt: empty };

    return {
      soc: {
        fiveMinute: undefined,
        hourly: timeRange === "24h" ? computeSocBars(history, timeRange) : undefined,
        daily: timeRange !== "24h" ? computeSocBars(history, timeRange) : computeSocBars(history, "30d"),
      },
      current: {
        fiveMinute: undefined,
        hourly: timeRange === "24h" ? computeCurrentBars(history, timeRange) : undefined,
        daily: timeRange !== "24h" ? computeCurrentBars(history, timeRange) : computeCurrentBars(history, "30d"),
      },
      charging: {
        fiveMinute: undefined,
        hourly: timeRange === "24h" ? computeChargingBars(history, timeRange) : undefined,
        daily: timeRange !== "24h" ? computeChargingBars(history, timeRange) : computeChargingBars(history, "30d"),
      },
      inverter: {
        fiveMinute: undefined,
        hourly: timeRange === "24h" ? computeInverterBars(history, timeRange) : undefined,
        daily: timeRange !== "24h" ? computeInverterBars(history, timeRange) : computeInverterBars(history, "30d"),
      },
      shunt: {
        fiveMinute: undefined,
        hourly: timeRange === "24h" ? computeShuntBars(history, timeRange) : undefined,
        daily: timeRange !== "24h" ? computeShuntBars(history, timeRange) : computeShuntBars(history, "30d"),
      },
    };
  }, [history, timeRange]);

  // Power trend data (unified multi-trace)
  const powerTrendData = useMemo(() => {
    if (timeRange === "30d" || timeRange === "90d") {
      return energyRecords && energyRecords.length >= 1
        ? computePowerTrendDataFromEnergyDaily(energyRecords, timeRange)
        : null;
    }
    return history.length >= 2 ? computePowerTrendData(history, timeRange) : null;
  }, [history, energyRecords, timeRange]);

  // Solar yield data (from energy records)
  const solarYieldData = useMemo(
    () => computeSolarYieldData(energyRecords),
    [energyRecords]
  );

  // ── Load history ──
  const loadHistory = useCallback(async () => {
    if (!user || !systemId) return;
    setHistoryLoading(true);

    const hours = timeRange === "24h" ? 24 : timeRange === "7d" ? 168 : timeRange === "30d" ? 720 : 2160;
    const limit = timeRange === "24h" ? 3000 : timeRange === "7d" ? 10000 : 30000;
    const since = new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();

    const { data } = await supabase
      .from("monitoring_readings")
      .select("recorded_at, soc_percent, battery_voltage, battery_current, pv_power_w, battery_power_w, ac_load_w, daily_yield_wh, battery_temp_c, aux_charge_w, aux_charge_amps, device_metrics")
      .eq("user_id", user.id)
      .eq("system_id", systemId)
      .gte("recorded_at", since)
      .order("recorded_at", { ascending: false })
      .limit(limit);

    // Reverse to chronological order — guarantees most-recent data is never clipped
    setHistory(data ? [...data].reverse() as HistoricalReading[] : []);
    setHistoryLoading(false);
  }, [user, systemId, timeRange]);

  useEffect(() => { loadHistory(); }, [loadHistory]);

  // ── Relay toggle ──
  const handleToggleRelay = useCallback(async (deviceId: string, channelId: string, currentState: "on" | "off") => {
    if (!activeConnection) return;
    setIsToggling(true);
    setTogglingChannelId(channelId);
    try {
      const { error } = await supabase.functions.invoke("control-renogy-device", {
        body: { connection_id: activeConnection.id, device_id: deviceId, channel_id: channelId, action: currentState === "on" ? "turn_off" : "turn_on" },
      });
      if (error) console.error("Relay toggle error:", error);
      setTimeout(() => refresh(), 2000);
    } catch (err) {
      console.error("Relay toggle failed:", err);
    } finally {
      setIsToggling(false);
      setTogglingChannelId(null);
    }
  }, [activeConnection, refresh]);

  // ── Connection setup ──
  const handleSetup = async () => {
    if (!selectedProvider) return;
    setSaving(true);
    setTestResult(null);
    const providerMeta = PROVIDER_META[selectedProvider];
    const connectionData: Record<string, unknown> = {
      provider: selectedProvider,
      system_id: systemId,
      display_name: `${providerMeta.label} — ${systemId.slice(0, 8)}`,
      is_active: true,
    };
    providerMeta.fields.forEach((f) => { connectionData[f.key] = formValues[f.key] || null; });
    const ok = await saveConnection(connectionData as Parameters<typeof saveConnection>[0]);
    if (ok) { setSetupOpen(false); setSelectedProvider(null); setFormValues({}); refresh(); }
    setSaving(false);
  };

  const handleTest = async () => {
    if (!activeConnection) return;
    setTestResult(null);
    const result = await testConnection(activeConnection.id);
    setTestResult({ success: result.success, error: result.error });
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Remove this monitoring connection?")) return;
    await deleteConnection(id);
  };

  const statusPill = isConnected && latestReading?.is_live
    ? { label: "LIVE", color: "var(--color-success)" }
    : isConnected
    ? { label: "STALE", color: "var(--color-warning)" }
    : { label: "DISCONNECTED", color: "var(--color-danger)" };

  const liveConnected = isConnected && activeConnection != null;

  const isRenogy = activeConnection?.provider === "renogy_one";

  // ── Detect API-capable devices in this rig's components ──
  const apiCapableDevices = useMemo(() => detectApiDevicesFromSystem(system), [system]);

  return (
    <>
      <RigTabShell
        icon="ri-pulse-line"
        title="What's happening right now?"
        description={liveConnected ? `${PROVIDER_META[activeConnection!.provider as MonitoringProvider]?.label ?? activeConnection!.provider} connected — monitoring live` : "Monitor battery SOC, voltage, solar input and temperature in real time."}
        color="var(--color-success)"
        headerBadges={
          <div className="flex items-center gap-2">
            {isRenogy && (
              <button
                onClick={() => setDiagnosticOpen((v) => !v)}
                className={`flex items-center gap-1 text-[9px] font-black px-2 py-0.5 rounded-full whitespace-nowrap cursor-pointer ${diagnosticOpen ? 'ring-1' : ''}`}
                style={{
                  background: diagnosticOpen ? 'color-mix(in srgb, var(--color-learn) 15%, transparent)' : 'color-mix(in srgb, var(--color-learn) 8%, transparent)',
                  color: 'var(--color-learn)',
                  border: '1px solid color-mix(in srgb, var(--color-learn) 25%, transparent)',
                  ringColor: 'color-mix(in srgb, var(--color-learn) 40%, transparent)',
                }}
                title="Renogy diagnostic probe"
              >
                <i className="ri-bug-line text-[9px]" />
                PROBE
              </button>
            )}
            <span
              className="text-[9px] font-black px-1.5 py-0.5 rounded-full whitespace-nowrap"
              style={{ background: `color-mix(in srgb, ${statusPill.color} 10%, transparent)`, color: statusPill.color }}
            >
              {statusPill.label}
            </span>
          </div>
        }
        headerAction={
          <div className="flex items-center gap-2">
            <button
              onClick={() => refresh()}
              disabled={isFetching}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-[11px] font-bold border cursor-pointer whitespace-nowrap"
              style={{ borderColor: "var(--color-surface-border)", color: "var(--color-ink-muted)", background: "var(--color-card)" }}
            >
              <i className={`ri-refresh-line text-xs ${isFetching ? "animate-spin" : ""}`} />
              {isFetching ? "Syncing..." : "Refresh"}
            </button>
            {!isConnected && (
              <button
                onClick={() => {
                  const d = detectProviderFromSystem(system);
                  if (d) setSelectedProvider(d);
                  setSetupOpen(true);
                }}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-[11px] font-bold text-white cursor-pointer whitespace-nowrap"
                style={{ background: "var(--color-build)" }}
              >
                <i className="ri-add-line text-xs" />
                Connect
              </button>
            )}
            <HelpButton onClick={() => setHelpOpen(true)} color="var(--color-success)" />
          </div>
        }
      >
        <div className="space-y-4">
          {/* ── Battery Monitor Display — full-width dashboard ── */}
          {latestReading && (() => {
            // Synthesize top-level reading fields from deviceMetrics when the DB
            // reading columns are null (occurs when device_metrics JSONB is populated
            // but the edge function failed to write top-level columns)
            const battDm = deviceMetrics.find((dm) => {
              const cat = (dm.category ?? "").toLowerCase();
              return cat.includes("battery") || cat.includes("monitor") || cat.includes("shunt");
            });
            const ctrlDm = deviceMetrics.find((dm) => {
              const cat = (dm.category ?? "").toLowerCase();
              return cat.includes("controller") || cat.includes("mppt");
            });

            const effectiveSoc = latestReading.soc_percent ??
              (battDm ? (Number(battDm.metrics?.soc ?? battDm.metrics?.batteryLevel ?? battDm.metrics?.presentSoc ?? "") || null) : null);
            const effectiveVoltage = latestReading.battery_voltage ??
              (battDm ? (Number(battDm.metrics?.batteryVolts ?? battDm.metrics?.presentVolts ?? battDm.metrics?.batteryVoltage ?? "") || null) : null);
            const rawCurrent = battDm?.metrics?.current ?? battDm?.metrics?.presentAmps ?? battDm?.metrics?.batteryCurrent;
            const effectiveCurrent = latestReading.battery_current ??
              (battDm && rawCurrent != null ? Number(rawCurrent) : null);
            const effectivePvPower = latestReading.pv_power_w ??
              (ctrlDm ? (Number(ctrlDm.metrics?.solarWatts ?? ctrlDm.metrics?.pvPower ?? "") || null) : null);

            const r = {
              ...latestReading,
              soc_percent: effectiveSoc,
              battery_voltage: effectiveVoltage,
              battery_current: effectiveCurrent,
              pv_power_w: effectivePvPower,
            };

            return (
            <BatteryMonitorDisplay
              socPercent={r.soc_percent}
              pvPowerW={r.pv_power_w}
              acLoadW={r.ac_load_w}
              dcLoadW={r.dc_load_w}
              batteryVoltage={r.battery_voltage}
              batteryCurrent={r.battery_current}
              batteryPowerW={r.battery_power_w}
              dailyYieldWh={r.daily_yield_wh}
              batteryTempC={r.battery_temp_c}
              chargeState={r.charge_state}
              providerLabel={activeConnection ? (PROVIDER_META[activeConnection.provider as MonitoringProvider]?.label ?? activeConnection.provider) : "Monitoring"}
              isLive={r.is_live}
              batteryCapacityAh={batteryCapacityAh}
              batteryChemistry={batteryChemistry}
              tankLevels={tankLevels.map((t) => ({ type: t.tank_type, label: t.label ?? t.tank_type, percent: t.percent, status: t.status }))}
              tempReadings={tempReadings.map((t) => ({ zone: t.zone, label: t.label, value: t.value, status: t.status }))}
              chargingSources={chargingSources}
              relayChannels={relayChannels}
              onToggleRelay={handleToggleRelay}
              isToggling={isToggling}
              togglingChannelId={togglingChannelId}
              deviceStatuses={deviceStatuses}
              deviceMetrics={deviceMetrics}
              timeRange={timeRange}
              onTimeRangeChange={setTimeRange as (r: "24h" | "7d" | "30d" | "90d") => void}
              historyLoading={historyLoading}
              chartData={chartData as any}
              powerTrendData={powerTrendData}
              solarYieldData={solarYieldData}
              onRefresh={refresh}
              isFetching={isFetching}
              lastRecordedAt={latestReading?.recorded_at ?? null}
              energyRecords={energyRecords as any}
              energySummary={energySummary as any}
              energyLoading={energyLoading}
              energyDaysBack={energyDaysBack}
              effectiveEnergyDaysBack={effectiveEnergyDaysBack}
              onEnergyDaysBackChange={setEnergyDaysBack}
              onBackfill={activeConnection ? (monthsBack: number) => backfillHistory(activeConnection.id, monthsBack) : undefined}
              backfillProgress={energyBackfillProgress}
              hasMoreHistory={energyHasMoreHistory}
              probeButton={
                isRenogy ? (
                  <button
                    onClick={() => setDiagnosticOpen((v) => !v)}
                    className={`flex items-center gap-1 text-[9px] font-black px-2 py-0.5 rounded-full whitespace-nowrap cursor-pointer ${diagnosticOpen ? 'ring-1' : ''}`}
                    style={{
                      background: diagnosticOpen ? 'color-mix(in srgb, var(--color-learn) 15%, transparent)' : 'color-mix(in srgb, var(--color-learn) 8%, transparent)',
                      color: 'var(--color-learn)',
                      border: '1px solid color-mix(in srgb, var(--color-learn) 25%, transparent)',
                    }}
                    title="Renogy diagnostic probe"
                  >
                    <i className="ri-bug-line text-[9px]" />
                    PROBE
                  </button>
                ) : undefined
              }
            />
            );
          })()}

          {/* ── Renogy Diagnostic Probe — triggered by single click on the Live status pill ── */}
          {diagnosticOpen && isRenogy && activeConnection && (
            <div className="rounded-2xl border overflow-hidden" style={{ borderColor: "var(--color-surface-border)" }}>
              <div className="flex items-center justify-between px-4 py-3" style={{ background: "var(--color-surface-subtle)", borderBottom: "1px solid var(--color-surface-border)" }}>
                <div className="flex items-center gap-2">
                  <i className="ri-bug-line text-xs" style={{ color: "var(--color-learn)" }} />
                  <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Renogy Diagnostic Probe</span>
                </div>
                <button onClick={() => setDiagnosticOpen(false)} className="w-6 h-6 flex items-center justify-center rounded-lg cursor-pointer" style={{ color: "var(--color-ink-faint)" }}>
                  <i className="ri-close-line text-sm" />
                </button>
              </div>
              <div className="p-4" style={{ background: "var(--color-card)" }}>
                <RenogyDiagnosticPanel connectionId={activeConnection.id} />
              </div>
            </div>
          )}

          {/* ── Connections management ── */}
          <div className="rounded-2xl border p-5" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <i className="ri-links-line text-sm" style={{ color: "var(--color-ink-muted)" }} />
                <p className="text-xs font-extrabold" style={{ color: "var(--color-ink)" }}>Connections</p>
              </div>
              <button
                onClick={() => {
                  const d = detectProviderFromSystem(system);
                  if (d) setSelectedProvider(d);
                  setSetupOpen(true);
                }}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap"
                style={{ background: "color-mix(in srgb, var(--color-build) 8%, transparent)", color: "var(--color-build)", border: "1px solid color-mix(in srgb, var(--color-build) 20%, transparent)" }}
              >
                <i className="ri-add-line text-[9px]" />
                Add Connection
              </button>
            </div>

            {connections.length === 0 ? (
              <div className="flex flex-col items-start justify-start gap-3">
                {/* Compatible device nudge */}
                {apiCapableDevices.length > 0 ? (
                  <div className="w-full rounded-xl border p-4" style={{ background: "color-mix(in srgb, var(--color-success) 4%, var(--color-card))", borderColor: "color-mix(in srgb, var(--color-success) 25%, var(--color-surface-border))" }}>
                    <div className="flex items-start gap-3">
                      <div className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-success) 12%, transparent)" }}>
                        <i className="ri-wifi-line text-sm" style={{ color: "var(--color-success)" }} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-bold mb-0.5" style={{ color: "var(--color-ink)" }}>You have a compatible device!</p>
                        <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                          {apiCapableDevices.length === 1
                            ? `Your ${apiCapableDevices[0].brand} ${apiCapableDevices[0].model} supports live API monitoring via ${apiCapableDevices[0].providerLabel}.`
                            : `${apiCapableDevices.length} of your components support live API monitoring.`}
                          {" "}Connect it to see real-time SOC, voltage, solar input, and more.
                        </p>
                        <div className="flex flex-wrap gap-1.5 mt-2">
                          {apiCapableDevices.map((d) => (
                            <button
                              key={`${d.brand}-${d.model}`}
                              onClick={() => { setSelectedProvider(d.provider); setSetupOpen(true); }}
                              className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[9px] font-bold cursor-pointer whitespace-nowrap transition-all hover:opacity-90"
                              style={{ background: "var(--color-success)", color: "white" }}
                            >
                              <i className="ri-plug-line text-[8px]" />
                              Connect {d.brand} {d.model}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="w-full flex flex-col items-center justify-center py-6 text-center">
                    <i className="ri-wifi-off-line text-xl mb-2" style={{ color: "var(--color-ink-faint)" }} />
                    <p className="text-xs font-semibold mb-1" style={{ color: "var(--color-ink)" }}>No connections yet</p>
                    <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>Connect Victron VRM, Renogy, EcoFlow, or Bluetti.</p>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                {connections.map((conn) => {
                  const meta = PROVIDER_META[conn.provider as MonitoringProvider];
                  const isActive = conn.id === activeConnection?.id;
                  return (
                    <div
                      key={conn.id}
                      className="flex items-center gap-3 p-3 rounded-xl border"
                      style={{
                        background: isActive ? "color-mix(in srgb, var(--color-success) 4%, var(--color-card))" : "var(--color-card)",
                        borderColor: isActive ? "color-mix(in srgb, var(--color-success) 25%, var(--color-surface-border))" : "var(--color-surface-border)",
                      }}
                    >
                      <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `color-mix(in srgb, ${meta?.color ?? "var(--color-build)"} 12%, transparent)` }}>
                        <i className={`${meta?.icon ?? "ri-cpu-line"} text-sm`} style={{ color: meta?.color ?? "var(--color-build)" }} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{meta?.label ?? conn.provider}</p>
                          {isActive && (
                            <span className="text-[8px] font-black px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-success) 10%, transparent)", color: "var(--color-success)" }}>ACTIVE</span>
                          )}
                        </div>
                        <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>{conn.display_name ?? conn.device_model ?? "Unnamed"}</p>
                      </div>
                      <div className="flex items-center gap-1 flex-shrink-0">
                        {isActive && (
                          <button onClick={handleTest} className="px-2 py-1 rounded-lg text-[9px] font-bold cursor-pointer whitespace-nowrap" style={{ background: "color-mix(in srgb, var(--color-build) 8%, transparent)", color: "var(--color-build)" }}>Test</button>
                        )}
                        <button onClick={() => handleDelete(conn.id)} className="w-6 h-6 flex items-center justify-center rounded-lg cursor-pointer" style={{ color: "var(--color-ink-faint)" }}>
                          <i className="ri-delete-bin-line text-[10px]" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {testResult && (
              <div className="mt-3 p-2.5 rounded-lg text-[11px] font-semibold" style={{ background: testResult.success ? "color-mix(in srgb, var(--color-success) 8%, transparent)" : "color-mix(in srgb, var(--color-danger) 8%, transparent)", color: testResult.success ? "var(--color-success)" : "var(--color-danger)" }}>
                {testResult.success ? "Connection test passed — data flowing" : `Test failed: ${testResult.error ?? "Unknown error"}`}
              </div>
            )}
          </div>
        </div>

        {/* ── Setup modal ── */}
        {setupOpen && (
          <div className="fixed inset-0 z-[300] flex items-center justify-center p-4">
            <div className="absolute inset-0" style={{ background: "rgba(28,43,30,0.45)", backdropFilter: "blur(8px)" }} onClick={() => { setSetupOpen(false); setSelectedProvider(null); setFormValues({}); setTestResult(null); }} />
            <div className="relative rounded-2xl border overflow-hidden w-full max-w-md" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)", animation: "modalEnter 220ms cubic-bezier(0.22, 1, 0.36, 1) forwards" }} onClick={(e) => e.stopPropagation()}>
              <div className="p-5">
                <div className="flex items-center justify-between mb-4">
                  <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Connect Monitoring</p>
                  <button onClick={() => { setSetupOpen(false); setSelectedProvider(null); setFormValues({}); setTestResult(null); }} className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer" style={{ color: "var(--color-ink-faint)" }}>
                    <i className="ri-close-line text-sm" />
                  </button>
                </div>

                {!selectedProvider ? (
                  <div className="grid grid-cols-2 gap-2">
                    {(Object.keys(PROVIDER_META) as MonitoringProvider[]).map((key) => {
                      const meta = PROVIDER_META[key];
                      return (
                        <button key={key} onClick={() => setSelectedProvider(key)} className="flex flex-col items-center gap-2 p-3 rounded-xl border text-center cursor-pointer transition-all" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
                          <div className="w-10 h-10 flex items-center justify-center rounded-lg" style={{ background: `color-mix(in srgb, ${meta.color} 12%, transparent)` }}>
                            <i className={`${meta.icon} text-lg`} style={{ color: meta.color }} />
                          </div>
                          <p className="text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>{meta.label}</p>
                          <p className="text-[9px] leading-tight" style={{ color: "var(--color-ink-muted)" }}>{meta.description}</p>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 mb-3">
                      <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: `color-mix(in srgb, ${PROVIDER_META[selectedProvider].color} 12%, transparent)` }}>
                        <i className={`${PROVIDER_META[selectedProvider].icon} text-sm`} style={{ color: PROVIDER_META[selectedProvider].color }} />
                      </div>
                      <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{PROVIDER_META[selectedProvider].label}</p>
                    </div>
                    <a href={PROVIDER_META[selectedProvider].setupUrl} target="_blank" rel="noopener noreferrer" className="text-[10px] font-bold flex items-center gap-1 mb-2 cursor-pointer" style={{ color: "var(--color-build)" }}>
                      <i className="ri-external-link-line text-[9px]" />
                      Get credentials from {PROVIDER_META[selectedProvider].label}
                    </a>
                    {PROVIDER_META[selectedProvider].fields.map((field) => (
                      <div key={field.key}>
                        <label className="text-[10px] font-bold block mb-1" style={{ color: "var(--color-ink)" }}>{field.label}</label>
                        <input type={field.type} value={formValues[field.key] ?? ""} onChange={(e) => setFormValues((p) => ({ ...p, [field.key]: e.target.value }))} placeholder={field.placeholder} className="w-full px-3 py-2 rounded-lg border text-sm" style={{ background: "var(--color-surface-subtle)", borderColor: "var(--color-surface-border)", color: "var(--color-ink)" }} />
                        <p className="text-[9px] mt-1" style={{ color: "var(--color-ink-faint)" }}>{field.hint}</p>
                      </div>
                    ))}
                    <div className="flex gap-2 mt-4">
                      <button onClick={() => setSelectedProvider(null)} className="flex-1 py-2.5 rounded-xl border text-sm font-semibold cursor-pointer whitespace-nowrap" style={{ borderColor: "var(--color-surface-border)", color: "var(--color-ink-muted)" }}>Back</button>
                      <button onClick={handleSetup} disabled={saving || !allRequiredFieldsFilled(selectedProvider, formValues)} className="flex-1 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap disabled:opacity-50" style={{ background: "var(--color-build)" }}>{saving ? "Saving..." : "Connect"}</button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </RigTabShell>

      <PageHelpDrawer open={helpOpen} onClose={() => setHelpOpen(false)} content={helpContent} />
    </>
  );
}