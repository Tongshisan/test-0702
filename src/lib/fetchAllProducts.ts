import { supabase } from "@/lib/supabase";
import { type ComponentResult } from "@/hooks/useComponentSearch";
import { type ProductCapability } from "@/lib/productCapabilities";

const voltageSensitive = new Set([
  "battery",
  "inverter",
  "mppt_charger",
  "charge_controller",
  "dc_dc_charger",
  "inverter_charger",
]);

/**
 * Fetch all approved products from Supabase with full spec mapping.
 * Used by both UnifiedPickerModal and WizardComponentStep so they share
 * one consistent data shape and one search engine.
 */
export async function fetchAllProducts(
  systemVoltage?: number
): Promise<ComponentResult[]> {
  const { data, error } = await supabase
    .from("products")
    .select(
      "id, brand, model_name, category, tier, price_aud, image_url, status, voltage_v, sku, canonical_product_id, " +
        "product_capabilities(capability), " +
        "product_specs(spec_key, spec_value, spec_text, unit), " +
        "product_regions(region_code, regional_sku, sku), " +
        "supported_system_voltages, controller_type, shared_negative, monitoring_connectivity, port_spec, inverter_type"
    )
    .eq("status", "approved")
    .order("brand", { ascending: true })
    .order("model_name", { ascending: true });

  if (error) {
    console.error("fetchAllProducts error:", error);
    return [];
  }
  if (!data) return [];

  return data.map((p: Record<string, unknown>) => {
    const caps = (
      (p.product_capabilities as Array<{ capability: string }>) ?? []
    ).map((c) => c.capability as ProductCapability);
    const specs = (
      (p.product_specs as Array<Record<string, unknown>>) ?? []
    ).map((s) => ({
      spec_key: s.spec_key as string,
      spec_value: s.spec_value as number | null,
      spec_text: s.spec_text as string | null,
      unit: s.unit as string | null,
    }));

    // Collect regional SKUs from product_regions — both regional_sku and sku fields
    const regions = (p.product_regions as Array<{ region_code: string | null; regional_sku: string | null; sku: string | null }> | undefined) ?? [];
    const regional_skus = Array.from(new Set([
      ...regions.map((r) => r.regional_sku).filter((s): s is string => s != null && s.length > 0),
      ...regions.map((r) => r.sku).filter((s): s is string => s != null && s.length > 0),
    ]));

    const getSpec = (key: string) => specs.find((s) => s.spec_key === key);
    const itemVoltage =
      (p.voltage_v as number | null) ??
      (getSpec("voltage")?.spec_value ?? null);
    const ssv = (p.supported_system_voltages as number[] | null) ?? null;

    const hasVoltageMismatch =
      !!(
        systemVoltage &&
        ssv !== null &&
        ssv.length > 0 &&
        !ssv.includes(systemVoltage)
      ) ||
      !!(
        systemVoltage &&
        ssv === null &&
        voltageSensitive.has((p.category as string) ?? "") &&
        itemVoltage !== null &&
        itemVoltage !== systemVoltage
      );

    return {
      id: p.id as string,
      brand: (p.brand as string) ?? "Unknown",
      model_name: (p.model_name as string) ?? "Unknown",
      category: (p.category as string) ?? "unknown",
      tier: (p.tier as string) ?? "standard",
      price_aud: (p.price_aud as number | null) ?? null,
      image_url: (p.image_url as string | null) ?? null,
      voltage_v: itemVoltage,
      supported_system_voltages: ssv,
      sku: (p.sku as string | null) ?? null,
      regional_skus: regional_skus.length > 0 ? regional_skus : undefined,
      capacity_ah: getSpec("capacity_ah")?.spec_value ?? null,
      continuous_watts: getSpec("continuous_watts")?.spec_value ?? null,
      peak_watts: getSpec("peak_watts")?.spec_value ?? null,
      max_pv_input_watts:
        getSpec("max_pv_input_watts")?.spec_value ?? null,
      mppt_charge_current_a:
        getSpec("mppt_charge_current")?.spec_value ?? null,
      output_current_a:
        getSpec("output_current_a")?.spec_value ??
        getSpec("output_current")?.spec_value ??
        null,
      chemistry: getSpec("chemistry")?.spec_text ?? null,
      warranty_years: getSpec("warranty_years")?.spec_value ?? null,
      max_discharge_current_a:
        getSpec("max_discharge_current")?.spec_value ??
        getSpec("max_discharge_current_a")?.spec_value ??
        null,
      max_charge_current_a:
        getSpec("max_charge_current")?.spec_value ??
        getSpec("max_charge_current_a")?.spec_value ??
        null,
      voc_v: getSpec("voc")?.spec_value ?? null,
      isc_a: getSpec("isc")?.spec_value ?? null,
      vmp_v: getSpec("vmp")?.spec_value ?? null,
      imp_a: getSpec("imp")?.spec_value ?? null,
      watt_peak_wp: getSpec("watt_peak")?.spec_value ?? null,
      input_voltage_v: getSpec("input_voltage")?.spec_value ?? null,
      output_voltage_v: getSpec("output_voltage")?.spec_value ?? null,
      inverter_type: getSpec("inverter_type")?.spec_text ?? null,
      max_pv_voltage_v:
        getSpec("max_pv_voltage")?.spec_value ?? null,
      battery_voltage_range: null,
      input_voltage_range_v:
        getSpec("input_voltage_range")?.spec_text ?? null,
      dual_battery_support: (() => {
        const v = getSpec("dual_battery_support");
        if (!v) return null;
        return (
          v.spec_value === 1 ||
          v.spec_text?.toLowerCase() === "true" ||
          v.spec_text?.toLowerCase() === "yes"
        );
      })(),
      smart_alternator_compatible: (() => {
        const v =
          getSpec("smart_alternator_compatible") ??
          getSpec("smart_alternator");
        if (!v) return null;
        return (
          v.spec_value === 1 ||
          v.spec_text?.toLowerCase() === "true" ||
          v.spec_text?.toLowerCase() === "yes"
        );
      })(),
      series_allowed: (() => {
        const v = getSpec("series_allowed");
        if (!v) return null;
        return v.spec_value === 1 || v.spec_text?.toLowerCase() === "true";
      })(),
      max_parallel_strings:
        getSpec("max_parallel_strings")?.spec_value ?? null,
      capabilities: caps,
      specs,
      notes: null,
      score: 0,
      // ── New capability fields from DB ──────────────────────────
      controller_type: (p.controller_type as string | null) ?? null,
      controllerType: (p.controller_type as string | null) ?? null,
      shared_negative: (p.shared_negative as boolean | null) ?? null,
      sharedNegative: (p.shared_negative as boolean | null) ?? null,
      monitoring_connectivity: (p.monitoring_connectivity as import("@/lib/atomicComponents").MonitoringConnectivity | null) ?? null,
      monitoringConnectivity: (p.monitoring_connectivity as import("@/lib/atomicComponents").MonitoringConnectivity | null) ?? null,
      port_spec: (p.port_spec as import("@/lib/atomicComponents").PortSchema | null) ?? null,
      portSpec: (p.port_spec as import("@/lib/atomicComponents").PortSchema | null) ?? null,
      cycle_life: (() => {
        const cl = getSpec("cycle_life") ?? getSpec("cycles");
        if (!cl) return null;
        if (cl.spec_text) return cl.spec_text;
        if (cl.spec_value != null) return `${Math.round(cl.spec_value).toLocaleString()} cycles`;
        return null;
      })(),
      canonical_product_id: (p.canonical_product_id as string | null) ?? null,
      _voltageMismatch: hasVoltageMismatch,
      ecosystemWarnings: hasVoltageMismatch
        ? [
            {
              message: `This product is rated for ${itemVoltage}V — your system is ${systemVoltage}V. Check compatibility before buying.`,
              severity: "warn" as const,
              type: "voltage_mismatch",
              target_brand: (p.brand as string) ?? "Unknown",
              target_model: (p.model_name as string) ?? "Unknown",
            },
          ]
        : [],
    };
  });
}

/** Session-level product cache shared across all consumers. */
export const SESSION_PRODUCT_CACHE = new Map<string, ComponentResult[]>();

/** Cache version — bump when product schema changes to invalidate stale caches */
const CACHE_VERSION = 3;

/** Track in-flight warm so multiple consumers don't fire parallel fetches */
let activeWarmPromise: Promise<void> | null = null;

/** Warm the session cache so the picker modal opens instantly. */
export async function warmSessionCache(systemVoltage?: number): Promise<void> {
  const key = `all-${systemVoltage ?? 12}`;
  const versionKey = `cache-version-${CACHE_VERSION}`;

  // Invalidate if cache version changed
  if (SESSION_PRODUCT_CACHE.has(key)) {
    const cachedVersion = SESSION_PRODUCT_CACHE.get(versionKey);
    if (cachedVersion && cachedVersion.length === 1 && cachedVersion[0]?.id === `v${CACHE_VERSION}`) {
      return;
    }
    // Version mismatch — clear and re-fetch
    SESSION_PRODUCT_CACHE.delete(key);
  }

  // Reuse an existing in-flight warm — prevents duplicate Supabase calls
  if (activeWarmPromise) {
    await activeWarmPromise;
    if (SESSION_PRODUCT_CACHE.has(key)) return;
  }

  activeWarmPromise = (async () => {
    const products = await fetchAllProducts(systemVoltage);
    SESSION_PRODUCT_CACHE.set(key, products);
    // Store version marker
    SESSION_PRODUCT_CACHE.set(versionKey, [{ id: `v${CACHE_VERSION}` }] as unknown as ComponentResult[]);
    activeWarmPromise = null;
  })();

  await activeWarmPromise;
}

/** Clear stale session cache — call when product schema changes are suspected */
export function invalidateSessionCache(): void {
  SESSION_PRODUCT_CACHE.clear();
}

/** Returns a promise that resolves when the cache is warm (without triggering a new fetch if one is already in-flight) */
export function waitForCacheWarm(systemVoltage?: number): Promise<void> {
  const key = `all-${systemVoltage ?? 12}`;
  if (SESSION_PRODUCT_CACHE.has(key)) return Promise.resolve();
  if (activeWarmPromise) return activeWarmPromise;
  return warmSessionCache(systemVoltage);
}