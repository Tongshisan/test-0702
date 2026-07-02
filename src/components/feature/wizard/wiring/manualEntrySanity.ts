import { type ComponentResult } from "@/hooks/useComponentSearch";

export interface SanityWarning {
  message: string;
  severity: "warn" | "info";
  field?: string;
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      dp[i][j] = a[i - 1] === b[j - 1] ? dp[i - 1][j - 1] : Math.min(dp[i - 1][j - 1], dp[i][j - 1], dp[i - 1][j]) + 1;
    }
  }
  return dp[m][n];
}

function findClosestString(input: string, candidates: string[]): string | null {
  let best: string | null = null;
  let bestDist = Infinity;
  const lower = input.toLowerCase();
  for (const c of candidates) {
    if (c.toLowerCase() === lower) continue;
    const dist = levenshtein(lower, c.toLowerCase());
    const threshold = Math.max(1, Math.floor(c.length * 0.35));
    if (dist <= threshold && dist < bestDist) {
      bestDist = dist;
      best = c;
    }
  }
  return best;
}

const CATEGORY_MAP: Record<string, string> = {
  battery: "battery",
  solar: "solar_panel",
  mppt: "mppt_charger",
  inverter: "inverter",
  dcdc: "dc_dc_charger",
  ac_charger: "ac_charger",
  monitoring: "monitoring",
  integrated: "portable_power_station",
};

function getNumericSpec(products: ComponentResult[], category: string, key: string): number[] {
  return products
    .filter((p) => p.category === category)
    .map((p) => (p as Record<string, unknown>)[key])
    .filter((v): v is number => typeof v === "number" && !isNaN(v));
}

export function computeManualSanity(
  brand: string,
  model: string,
  selectedType: string,
  specs: Record<string, string>,
  dbProducts: ComponentResult[]
): SanityWarning[] {
  const warnings: SanityWarning[] = [];
  const dbCategory = CATEGORY_MAP[selectedType];

  // ── Brand spelling suggestion ───────────────────────────────────────
  if (brand.trim().length >= 2 && dbProducts.length > 0) {
    const knownBrands = [...new Set(dbProducts.map((p) => p.brand))].filter(Boolean);
    const closest = findClosestString(brand.trim(), knownBrands);
    if (closest && closest.toLowerCase() !== brand.trim().toLowerCase()) {
      warnings.push({
        message: `Did you mean "${closest}"?`,
        severity: "info",
        field: "brand",
      });
    }
  }

  // ── Model already exists in DB ──────────────────────────────────────
  if (brand.trim().length >= 2 && model.trim().length >= 2 && dbProducts.length > 0) {
    const matches = dbProducts.filter((p) => {
      const brandMatch = p.brand.toLowerCase() === brand.trim().toLowerCase();
      if (!brandMatch) return false;
      const m = model.trim().toLowerCase();
      const pm = p.model_name.toLowerCase();
      return pm.includes(m) || m.includes(pm) || levenshtein(pm, m) <= Math.max(2, Math.floor(m.length * 0.25));
    });
    if (matches.length > 0) {
      warnings.push({
        message: `"${brand} ${model}" is already in our database as "${matches[0].brand} ${matches[0].model_name}". Search for it instead of adding manually.`,
        severity: "info",
        field: "model",
      });
    }
  }

  // ── Solar-specific physics checks ───────────────────────────────────
  if (selectedType === "solar") {
    const wp = parseFloat(specs.watt_peak_wp);
    const vmp = parseFloat(specs.vmp_v);
    const imp = parseFloat(specs.imp_a);
    const voc = parseFloat(specs.voc_v);
    const isc = parseFloat(specs.isc_a);

    if (!isNaN(wp) && !isNaN(vmp) && !isNaN(imp) && wp > 0 && vmp > 0 && imp > 0) {
      const calcW = vmp * imp;
      const diff = Math.abs(calcW - wp) / wp;
      if (diff > 0.12) {
        warnings.push({
          message: `Vmp (${vmp}V) × Imp (${imp}A) = ${Math.round(calcW)}W — that's ${Math.round(diff * 100)}% off from your rated ${wp}W. Typical panels are within 10%.`,
          severity: "warn",
          field: "watt_peak_wp",
        });
      }
    }

    if (!isNaN(voc) && !isNaN(vmp) && vmp > 0) {
      const ratio = voc / vmp;
      if (ratio < 1.08) {
        warnings.push({
          message: `Voc (${voc}V) is only ${Math.round((ratio - 1) * 100)}% above Vmp (${vmp}V). Typical panels have Voc 15–30% higher than Vmp.`,
          severity: "warn",
          field: "voc_v",
        });
      } else if (ratio > 1.45) {
        warnings.push({
          message: `Voc (${voc}V) is ${Math.round((ratio - 1) * 100)}% above Vmp (${vmp}V). Typical panels have Voc 15–30% higher than Vmp.`,
          severity: "warn",
          field: "voc_v",
        });
      }
    }

    if (!isNaN(isc) && !isNaN(imp) && imp > 0) {
      const ratio = isc / imp;
      if (ratio < 1.01) {
        warnings.push({
          message: `Isc (${isc}A) is only ${Math.round((ratio - 1) * 100)}% above Imp (${imp}A). Typical panels have Isc 3–15% higher than Imp.`,
          severity: "warn",
          field: "isc_a",
        });
      } else if (ratio > 1.3) {
        warnings.push({
          message: `Isc (${isc}A) is ${Math.round((ratio - 1) * 100)}% above Imp (${imp}A). Typical panels have Isc 3–15% higher than Imp.`,
          severity: "warn",
          field: "isc_a",
        });
      }
    }

    // Compare watt_peak_wp against DB range
    const dbWp = getNumericSpec(dbProducts, "solar_panel", "watt_peak_wp");
    if (dbWp.length > 0 && !isNaN(wp)) {
      const min = Math.min(...dbWp);
      const max = Math.max(...dbWp);
      if (wp < min * 0.3 || wp > max * 3) {
        warnings.push({
          message: `Panel wattage of ${wp}W looks unusual — our database shows ${min}–${max}W. Double-check?`,
          severity: "warn",
          field: "watt_peak_wp",
        });
      }
    }
  }

  // ── General spec range checks per category ──────────────────────────
  const specChecks: Array<{ key: string; label: string }> = [
    { key: "voltage_v", label: "Voltage" },
    { key: "capacity_ah", label: "Capacity" },
    { key: "continuous_watts", label: "Continuous power" },
    { key: "mppt_charge_current_a", label: "Charge current" },
    { key: "output_current_a", label: "Output current" },
    { key: "max_pv_voltage_v", label: "Max PV voltage" },
    { key: "max_pv_input_watts", label: "Max PV input" },
    { key: "peak_watts", label: "Surge power" },
  ];

  for (const { key, label } of specChecks) {
    const val = parseFloat(specs[key]);
    if (isNaN(val)) continue;
    const dbValues = getNumericSpec(dbProducts, dbCategory, key);
    if (dbValues.length < 3) continue;
    const min = Math.min(...dbValues);
    const max = Math.max(...dbValues);
    if (val < min * 0.15 || val > max * 6) {
      warnings.push({
        message: `${label} of ${val} looks unusual — our ${dbCategory.replace(/_/g, " ")} database range is ${min}–${max}. Double-check?`,
        severity: "warn",
        field: key,
      });
    }
  }

  return warnings;
}

export function detectTypeFromPrefill(data: Record<string, unknown>): string | null {
  const cat = String(data.category ?? "").toLowerCase();
  if (cat.includes("solar") || cat.includes("panel")) return "solar";
  if (cat.includes("battery")) return "battery";
  if (cat.includes("mppt") || cat.includes("charge_controller")) return "mppt";
  if (cat.includes("inverter")) return "inverter";
  if (cat.includes("dcdc") || cat.includes("dc-dc")) return "dcdc";
  if (cat.includes("ac_charger") || cat.includes("charger")) return "ac_charger";
  if (cat.includes("monitor")) return "monitoring";
  if (cat.includes("integrated") || cat.includes("all_in_one") || cat.includes("power_station")) return "integrated";
  if (data.watt_peak_wp != null || data.voc_v != null || data.vmp_v != null) return "solar";
  if (data.capacity_ah != null) return "battery";
  if (data.mppt_charge_current_a != null) return "mppt";
  if (data.continuous_watts != null) return "inverter";
  if (data.output_current_a != null && (data.smart_alternator_compatible != null || data.category === "dc_dc_charger")) return "dcdc";
  return null;
}