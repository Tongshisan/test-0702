/**
 * usePredictiveMaintenance — AI-powered maintenance predictions from monitoring patterns
 * Analyzes SOC trends, charge patterns, temperature data, and usage to predict:
 * - Battery degradation
 * - Panel soiling
 * - Connection corrosion
 * - Inverter overload risk
 * - Seasonal maintenance needs
 */
import { useState, useEffect, useCallback, useMemo } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

// ─── Types ────────────────────────────────────────────────────────────────────
export type MaintenancePredictionType =
  | "battery_degradation"
  | "panel_soiling"
  | "connection_corrosion"
  | "inverter_stress"
  | "seasonal_prep"
  | "cable_wear"
  | "charge_efficiency_drop"
  | "thermal_stress"
  | "deep_discharge"
  | "voltage_sag_connection";

export interface MaintenancePrediction {
  id: string;
  type: MaintenancePredictionType;
  title: string;
  description: string;
  severity: "info" | "watch" | "action" | "urgent";
  confidence: number; // 0-1
  estimatedDaysUntilIssue: number | null;
  recommendedAction: string;
  componentAffected: string | null;
  historicalEvidence: string[];
  createdAt: string;
}

export interface MonitoringTrend {
  metric: string;
  values: number[];
  timestamps: string[];
  slope: number; // rate of change per day
  r2: number; // goodness of fit
}

export interface UsePredictiveMaintenanceReturn {
  predictions: MaintenancePrediction[];
  trends: MonitoringTrend[];
  isLoading: boolean;
  lastAnalyzed: string | null;
  refresh: () => Promise<void>;
  dismissPrediction: (id: string) => void;
  overallHealth: "excellent" | "good" | "fair" | "poor" | "critical";
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getBatteryName(
  activeSystem: Record<string, unknown> | null,
  atomicInventory: Record<string, unknown> | null
): string | null {
  // Prefer atomic_inventory batteries for rich brand/model names
  const batteries = (atomicInventory?.batteries as Array<Record<string, unknown>>) ?? [];
  if (batteries.length > 0) {
    const b = batteries[0];
    const brand = (b.brand as string) ?? "";
    const model = (b.model as string) ?? "";
    const qty = (b.qty as number) ?? batteries.length;
    if (brand && model) return `${brand} ${model}${qty > 1 ? ` (${qty}x)` : ""}`;
    if (brand) return `${brand} Battery${qty > 1 ? ` (${qty}x)` : ""}`;
    return `Battery Bank${qty > 1 ? ` (${qty}x)` : ""}`;
  }
  // Fall back to existing_components
  if (activeSystem?.battery) return "Battery Bank";
  return null;
}

// ─── Analysis Engine ──────────────────────────────────────────────────────────

function analyzeSocTrend(readings: Array<{ soc_percent: number; recorded_at: string }>): MonitoringTrend | null {
  if (readings.length < 7) return null;
  const sorted = [...readings].sort((a, b) => new Date(a.recorded_at).getTime() - new Date(b.recorded_at).getTime());
  const values = sorted.map((r) => r.soc_percent);

  // Calculate linear regression
  const n = values.length;
  const x = values.map((_, i) => i);
  const sumX = x.reduce((a, b) => a + b, 0);
  const sumY = values.reduce((a, b) => a + b, 0);
  const sumXY = x.reduce((s, xi, i) => s + xi * values[i], 0);
  const sumXX = x.reduce((s, xi) => s + xi * xi, 0);
  const slope = (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX);
  const r2 = Math.pow((n * sumXY - sumX * sumY) / Math.sqrt((n * sumXX - sumX * sumX) * (n * sumY * sumY - sumY * sumY)), 2);

  return {
    metric: "soc_drift",
    values,
    timestamps: sorted.map((r) => r.recorded_at),
    slope: slope,
    r2: isNaN(r2) ? 0 : r2,
  };
}

function analyzeChargeEfficiency(readings: Array<{ pv_power_w: number; battery_current: number; battery_voltage: number; recorded_at: string }>): MonitoringTrend | null {
  if (readings.length < 10) return null;
  const valid = readings.filter((r) => r.pv_power_w > 0 && r.battery_current !== null && r.battery_voltage !== null);
  if (valid.length < 10) return null;

  // Charge efficiency = (battery power) / (pv power)
  const efficiency = valid.map((r) => {
    const battPower = Math.abs(r.battery_current) * r.battery_voltage;
    return (battPower / r.pv_power_w) * 100;
  }).filter((e) => e > 0 && e < 100);

  if (efficiency.length < 5) return null;

  const n = efficiency.length;
  const x = efficiency.map((_, i) => i);
  const sumX = x.reduce((a, b) => a + b, 0);
  const sumY = efficiency.reduce((a, b) => a + b, 0);
  const sumXY = x.reduce((s, xi, i) => s + xi * efficiency[i], 0);
  const sumXX = x.reduce((s, xi) => s + xi * xi, 0);
  const slope = (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX);

  return {
    metric: "charge_efficiency",
    values: efficiency,
    timestamps: valid.map((r) => r.recorded_at),
    slope: slope,
    r2: 0.5,
  };
}

function analyzeTemperatureStress(readings: Array<{ battery_temp_c: number | null; recorded_at: string }>): MonitoringTrend | null {
  const valid = readings.filter((r) => r.battery_temp_c !== null);
  if (valid.length < 14) return null;

  const temps = valid.map((r) => r.battery_temp_c!);
  const highTempDays = temps.filter((t) => t > 45).length;
  const veryHighTempDays = temps.filter((t) => t > 55).length;

  return {
    metric: "thermal_stress",
    values: temps,
    timestamps: valid.map((r) => r.recorded_at),
    slope: highTempDays / temps.length,
    r2: veryHighTempDays > 0 ? 0.8 : 0.3,
  };
}

function generatePredictions(
  socTrend: MonitoringTrend | null,
  chargeTrend: MonitoringTrend | null,
  thermalTrend: MonitoringTrend | null,
  readings: Array<Record<string, unknown>>,
  systemVoltage: number,
  activeSystem: Record<string, unknown> | null,
  atomicInventory: Record<string, unknown> | null
): MaintenancePrediction[] {
  const predictions: MaintenancePrediction[] = [];

  // Battery degradation from SOC drift
  if (socTrend && socTrend.slope < -0.5 && socTrend.r2 > 0.6) {
    const daysUntil = Math.max(7, Math.round(30 / Math.abs(socTrend.slope)));
    predictions.push({
      id: `bat-deg-${Date.now()}`,
      type: "battery_degradation",
      title: "Battery capacity may be declining",
      description: `Your average SOC has been dropping by ${Math.abs(socTrend.slope).toFixed(1)}% per day over the last ${readings.length} readings. This could indicate battery degradation or increased loads.`,
      severity: daysUntil < 14 ? "action" : "watch",
      confidence: socTrend.r2,
      estimatedDaysUntilIssue: daysUntil,
      recommendedAction: "Run a full capacity test: charge to 100%, then discharge at a known rate while monitoring voltage. Compare against original spec.",
      componentAffected: getBatteryName(activeSystem, atomicInventory),
      historicalEvidence: [`SOC slope: ${socTrend.slope.toFixed(2)}% per day`, `R² fit: ${(socTrend.r2 * 100).toFixed(0)}%`],
      createdAt: new Date().toISOString(),
    });
  }

  // Panel soiling from charge efficiency drop
  if (chargeTrend && chargeTrend.slope < -0.3) {
    predictions.push({
      id: `panel-soil-${Date.now()}`,
      type: "panel_soiling",
      title: "Solar panels may need cleaning",
      description: `Charge efficiency has dropped by ${Math.abs(chargeTrend.slope).toFixed(1)}% per reading. Dust, bird droppings, or pollen may be reducing panel output.`,
      severity: "watch",
      confidence: 0.7,
      estimatedDaysUntilIssue: 30,
      recommendedAction: "Inspect and clean panels. Check for shading from new vegetation. A 10% drop in yield often indicates soiling.",
      componentAffected: "Solar Panels",
      historicalEvidence: [`Efficiency slope: ${chargeTrend.slope.toFixed(2)}% per reading`],
      createdAt: new Date().toISOString(),
    });
  }

  // Thermal stress
  if (thermalTrend && thermalTrend.slope > 0.3) {
    predictions.push({
      id: `thermal-${Date.now()}`,
      type: "thermal_stress",
      title: "Battery experiencing thermal stress",
      description: `${Math.round(thermalTrend.slope * 100)}% of readings show battery temperature above 45°C. Sustained high temperatures accelerate lithium degradation and can trigger BMS thermal cutoffs.`,
      severity: thermalTrend.r2 > 0.5 ? "urgent" : "action",
      confidence: thermalTrend.r2,
      estimatedDaysUntilIssue: 14,
      recommendedAction: "Improve battery ventilation. Move battery away from heat sources. Consider adding a cooling fan or relocating the battery compartment.",
      componentAffected: getBatteryName(activeSystem, atomicInventory) ? `${getBatteryName(activeSystem, atomicInventory)} / BMS` : "Battery / BMS",
      historicalEvidence: [`High temp frequency: ${(thermalTrend.slope * 100).toFixed(0)}% of readings`],
      createdAt: new Date().toISOString(),
    });
  }

  // Voltage sag analysis with SOC correlation
  const nominalV = systemVoltage === 12 ? 12.0 : systemVoltage === 24 ? 24.0 : 48.0;
  const lowVoltageWithSoc = readings
    .filter((r) => {
      const v = r.battery_voltage as number;
      return v !== null && v < nominalV;
    })
    .map((r) => ({
      voltage: r.battery_voltage as number,
      soc: r.soc_percent as number | null,
      timestamp: r.recorded_at as string,
    }));

  if (lowVoltageWithSoc.length > 3) {
    const hasSoc = lowVoltageWithSoc.filter((r) => r.soc !== null);
    const lowSocEvents = hasSoc.filter((r) => r.soc! < 15);
    const healthySocEvents = hasSoc.filter((r) => r.soc! >= 15);
    const socAvailable = hasSoc.length > 0;
    const lowSocRatio = socAvailable ? lowSocEvents.length / hasSoc.length : 0;
    const healthySocRatio = socAvailable ? healthySocEvents.length / hasSoc.length : 0;
    const batteryName = getBatteryName(activeSystem, atomicInventory);

    // Pattern A: Low voltage with proportionally low SOC → normal deep discharge
    if (socAvailable && lowSocRatio >= 0.6) {
      const minSoc = Math.min(...lowSocEvents.map((r) => r.soc!));
      const minVoltage = Math.min(...lowVoltageWithSoc.map((r) => r.voltage));
      predictions.push({
        id: `deep-discharge-${Date.now()}`,
        type: "deep_discharge",
        title: "Battery reached deep discharge",
        description: `${lowVoltageWithSoc.length} readings show voltage dipping to ${minVoltage.toFixed(1)}V while SOC dropped as low as ${minSoc.toFixed(1)}%. This is expected behavior when a battery is deeply discharged — voltage naturally sags as SOC approaches zero.`,
        severity: lowSocEvents.filter((r) => r.soc! < 3).length > 0 ? "watch" : "info",
        confidence: Math.min(0.95, lowSocRatio),
        estimatedDaysUntilIssue: null,
        recommendedAction: "Battery reached end of discharge — this is normal if loads exceeded charging. Review your charging sources, reduce nightly loads, or consider adding more battery capacity if this happens frequently.",
        componentAffected: batteryName ?? "Battery Bank",
        historicalEvidence: [
          `SOC minimum: ${minSoc.toFixed(1)}%`,
          `Voltage minimum: ${minVoltage.toFixed(1)}V`,
          `${lowSocEvents.length} of ${hasSoc.length} low-voltage events had SOC below 15%`,
        ],
        createdAt: new Date().toISOString(),
      });
    }

    // Pattern B: Low voltage with healthy SOC → connection / cable issue
    if (socAvailable && healthySocRatio >= 0.3 && healthySocEvents.length >= 2) {
      const avgHealthySoc = healthySocEvents.reduce((s, r) => s + r.soc!, 0) / healthySocEvents.length;
      predictions.push({
        id: `volt-sag-connection-${Date.now()}`,
        type: "voltage_sag_connection",
        title: "Voltage sag with stable SOC — possible connection issue",
        description: `${healthySocEvents.length} readings show voltage sagging below ${nominalV}V while SOC remained healthy (avg ${avgHealthySoc.toFixed(0)}%). When voltage drops but SOC stays steady, this points to a connection problem — loose terminal, corroded lug, or high-resistance joint — not a depleted battery.`,
        severity: healthySocEvents.length > 5 ? "action" : "watch",
        confidence: 0.85,
        estimatedDaysUntilIssue: 3,
        recommendedAction: "Inspect all battery terminals, busbar connections, and cable lugs. Look for loose connections, corrosion, or heat discolouration. Tighten all terminals to spec and clean any corrosion. Check cable crimps for signs of overheating.",
        componentAffected: batteryName ? `${batteryName} — Terminals & Connections` : "Battery Connections",
        historicalEvidence: [
          `${healthySocEvents.length} voltage sag events at healthy SOC`,
          `Average SOC during sag: ${avgHealthySoc.toFixed(0)}%`,
          `Voltage dropped below ${nominalV}V with SOC > 15%`,
        ],
        createdAt: new Date().toISOString(),
      });
    }

    // Pattern C: No SOC data available — fall back to generic alert with caveat
    if (!socAvailable) {
      predictions.push({
        id: `volt-sag-${Date.now()}`,
        type: "inverter_stress",
        title: "Low voltage events detected (no SOC data)",
        description: `${lowVoltageWithSoc.length} readings show battery voltage below ${nominalV}V. Without SOC data at these timestamps, the root cause is uncertain — could be a flat battery or a connection issue.`,
        severity: lowVoltageWithSoc.length > 10 ? "urgent" : "action",
        confidence: 0.5,
        estimatedDaysUntilIssue: 7,
        recommendedAction: "Check battery SOC manually. If SOC is also low, this is normal discharge — charge the battery. If SOC is healthy, inspect all battery terminals, lugs, and cable connections for looseness or corrosion.",
        componentAffected: "Inverter / Battery",
        historicalEvidence: [`${lowVoltageWithSoc.length} low voltage events (no SOC correlation available)`],
        createdAt: new Date().toISOString(),
      });
    }
  }

  // Seasonal prep based on month
  const month = new Date().getMonth();
  if (month === 4 || month === 9) { // May or October — season change
    predictions.push({
      id: `seasonal-${Date.now()}`,
      type: "seasonal_prep",
      title: month === 4 ? "Winter preparation recommended" : "Summer preparation recommended",
      description: month === 4
        ? "Days are getting shorter. Verify your battery bank has enough capacity for reduced solar yield. Check heating loads are factored into calculations."
        : "High temperatures approaching. Verify panel ventilation, check battery thermal management, and ensure inverter derating is accounted for.",
      severity: "info",
      confidence: 0.85,
      estimatedDaysUntilIssue: null,
      recommendedAction: month === 4
        ? "Run a winter load calculation. Consider whether your current battery capacity provides enough autonomy for 2–3 cloudy days."
        : "Check panel clearance for airflow. Verify battery compartment ventilation. Review inverter derating at high ambient temperatures.",
      componentAffected: "Full System",
      historicalEvidence: ["Seasonal transition detected"],
      createdAt: new Date().toISOString(),
    });
  }

  return predictions.sort((a, b) => {
    const severityOrder = { urgent: 0, action: 1, watch: 2, info: 3 };
    return severityOrder[a.severity] - severityOrder[b.severity];
  });
}

// ─── Hook ────────────────────────────────────────────────────────────────────
export function usePredictiveMaintenance(systemId: string | null, systemVoltage: number = 12): UsePredictiveMaintenanceReturn {
  const { user } = useAuth();
  const [predictions, setPredictions] = useState<MaintenancePrediction[]>([]);
  const [trends, setTrends] = useState<MonitoringTrend[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [lastAnalyzed, setLastAnalyzed] = useState<string | null>(null);
  const [activeSystem, setActiveSystem] = useState<Record<string, unknown> | null>(null);

  const refresh = useCallback(async () => {
    if (!user || !systemId) return;

    // NEW: Quick check — if there are fewer than 5 monitoring readings, don't bother loading
    // This prevents the pink box spinner on brand new rigs with no monitoring data
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    const { count: readingCount, error: countError } = await supabase
      .from("monitoring_readings")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("system_id", systemId)
      .gte("recorded_at", thirtyDaysAgo);

    if (countError) {
      console.error("usePredictiveMaintenance: failed to count readings (30d) —", countError);
    }

    // If fewer than 5 readings in 30 days, try a 90-day lookback before giving up
    if (countError || (readingCount ?? 0) < 5) {
      const ninetyDaysAgo = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString();
      const { count: longCount, error: longError } = await supabase
        .from("monitoring_readings")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user.id)
        .eq("system_id", systemId)
        .gte("recorded_at", ninetyDaysAgo);

      if (longError) {
        console.error("usePredictiveMaintenance: failed to count readings (90d) —", longError);
      }

      if (longError || (longCount ?? 0) < 5) {
        setPredictions([]);
        setTrends([]);
        setIsLoading(false);
        return;
      }
    }

    setIsLoading(true);
    try {
      // Load system details — query both existing_components (legacy) and atomic_inventory (modern)
      const { data: systemData } = await supabase
        .from("saved_systems")
        .select("existing_components, atomic_inventory, voltage, name, type")
        .eq("id", systemId)
        .maybeSingle();
      setActiveSystem(systemData || null);

      // Load monitoring readings (last 30 days)
      const { data: readings } = await supabase
        .from("monitoring_readings")
        .select("soc_percent, battery_voltage, battery_current, pv_power_w, battery_temp_c, recorded_at")
        .eq("user_id", user.id)
        .eq("system_id", systemId)
        .gte("recorded_at", thirtyDaysAgo)
        .order("recorded_at", { ascending: true });

      if (!readings || readings.length < 5) {
        setPredictions([]);
        setTrends([]);
        setIsLoading(false);
        return;
      }

      // Run analyses
      const socTrend = analyzeSocTrend(readings);
      const chargeTrend = analyzeChargeEfficiency(readings);
      const thermalTrend = analyzeTemperatureStress(readings);

      const allTrends = [socTrend, chargeTrend, thermalTrend].filter(Boolean) as MonitoringTrend[];
      setTrends(allTrends);

      const atomicInventory = (systemData?.atomic_inventory as Record<string, unknown>) ?? null;
      const generated = generatePredictions(socTrend, chargeTrend, thermalTrend, readings, systemVoltage, systemData || null, atomicInventory);
      setPredictions(generated);
      setLastAnalyzed(new Date().toISOString());


    } catch (err) {
      console.error("Predictive maintenance analysis failed:", err);
    } finally {
      setIsLoading(false);
    }
  }, [user, systemId, systemVoltage]);

  const dismissPrediction = useCallback((id: string) => {
    setPredictions((prev) => prev.filter((p) => p.id !== id));
  }, []);

  const overallHealth = useMemo((): UsePredictiveMaintenanceReturn["overallHealth"] => {
    if (predictions.length === 0) return "excellent";
    const urgent = predictions.filter((p) => p.severity === "urgent").length;
    const action = predictions.filter((p) => p.severity === "action").length;
    const watch = predictions.filter((p) => p.severity === "watch").length;

    if (urgent > 0) return "critical";
    if (action > 1) return "poor";
    if (action === 1 || watch > 2) return "fair";
    if (watch > 0) return "good";
    return "excellent";
  }, [predictions]);

  useEffect(() => {
    if (systemId) refresh();
  }, [systemId, refresh]);

  return { predictions, trends, isLoading, lastAnalyzed, refresh, dismissPrediction, overallHealth };
}