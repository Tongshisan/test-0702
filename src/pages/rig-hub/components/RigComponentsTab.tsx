/**
 * RigComponentsTab — Wizard-style layout
 *
 * Top section: brand chips + category chips + product search (wizard-style)
 * Bottom section: existing items as simple flat rows (wizard-style)
 */

import { useState, useMemo, useCallback, useEffect, useRef } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import type { OffGridSystem, LocationProfile } from "@/lib/systemData";
import type { AtomicInventory, AtomicSolarArray } from "@/lib/atomicComponents";

import {
  batteryUsableWh,
  inverterDcDrawA,
  inventoryTotalSolarW,
  safeInventory,
} from "@/lib/atomicComponents";
import { refreshSnapshot } from "@/lib/wattSnapshot";

import type { ComponentResult } from "@/hooks/useComponentSearch";
import type { ProductCapability } from "@/lib/productCapabilities";
import SolarArrayConfigPanel from "@/components/feature/wizard/wiring/SolarArrayConfigPanel";
import { useSolarForecastData } from "@/hooks/useSolarForecastData";
import { useBrandPreferences } from "@/hooks/useBrandPreferences";
import AskWattTabSection from "./AskWattTabSection";
import ScratchBuildAdvisor from "./ScratchBuildAdvisor";
import RigTabShell from "./RigTabShell";
import PageHelpDrawer, { HelpButton } from "@/components/feature/PageHelpDrawer";
import { RIG_HUB_TAB_HELP } from "./RigHubHelpTab";
import { TYPE_META } from "@/components/feature/wizard/wiring/types";
import { fetchAllProducts, warmSessionCache } from "@/lib/fetchAllProducts";
import { resultToAtomic } from "@/components/feature/wizard/wiring/utils";
import { filterProductsByQuery } from "@/lib/productSearchFilter";
import { isVoltageCompatible } from "@/lib/voltageFilter";
import { useRegion } from "@/hooks/useRegion";
import AIComponentPicker from "./AIComponentPicker";
import AIComponentBuilder from "./AIComponentBuilder";

// ── Types ──────────────────────────────────────────────────────────────────

interface Props {
  system: OffGridSystem;
  locationProfile: LocationProfile | null;
  onSystemChanged: () => void;
  onLogDevice?: (categoryId?: string) => void;
  dailyWh?: number;
  sunHours?: number;
  peakLoadW?: number;
  dcWh?: number;
  acWh?: number;
  dcCount?: number;
  acCount?: number;
  activeSeason?: import("@/lib/seasonDetect").SeasonKey;
  /** Real concurrent peak from Power Planner — time-aware, not sum of all loads */
  concurrentPeakW?: number;
  /** AC-only concurrent peak — for inverter sizing */
  acConcurrentPeakW?: number;
  /** Sum of all enabled AC loads regardless of scheduling — worst-case unscheduled peak */
  acUnscheduledPeakW?: number;
  /** Region code from wizard — overrides the profile-derived region for brand/product filtering */
  wizardRegionCode?: string | null;
}

function categoryToCapability(category: string): ProductCapability | undefined {
  switch (category) {
    case "battery": return "battery_storage";
    case "solar_panel": return "solar_generation";
    case "mppt_charger": return "mppt_charging";
    case "inverter": return "ac_inversion";
    case "dc_dc_charger": return "mppt_charging";
    case "power_hub": return "portable_power_station";
    case "monitoring": return "monitoring";
    case "accessories": return "accessory";
    default: return undefined;
  }
}

function DeleteButton({ onConfirm }: { onConfirm: () => void }) {
  const [pending, setPending] = useState(false);
  if (pending) {
    return (
      <div className="flex items-center gap-1">
        <button
          onClick={() => setPending(false)}
          className="w-6 h-6 flex items-center justify-center rounded cursor-pointer"
          style={{ color: "var(--color-ink-muted)", background: "var(--color-surface-alt)", border: "1px solid var(--color-surface-border)" }}
        >
          <i className="ri-close-line text-[9px]" />
        </button>
        <button
          onClick={() => { onConfirm(); setPending(false); }}
          className="px-2 h-6 flex items-center justify-center rounded cursor-pointer text-[9px] font-bold whitespace-nowrap"
          style={{ color: "white", background: "var(--color-danger)" }}
        >
          Delete
        </button>
      </div>
    );
  }
  return (
    <button
      onClick={() => setPending(true)}
      className="w-6 h-6 flex items-center justify-center rounded cursor-pointer"
      style={{ color: "var(--color-ink-faint)" }}
    >
      <i className="ri-delete-bin-line text-[10px]" />
    </button>
  );
}

const SEASON_META: Record<string, { label: string; icon: string; color: string }> = {
  summer: { label: "Summer", icon: "ri-sun-line", color: "var(--color-warning)" },
  autumn: { label: "Autumn", icon: "ri-leaf-line", color: "var(--color-travel)" },
  winter: { label: "Winter", icon: "ri-snowflake-line", color: "var(--color-learn)" },
  spring: { label: "Spring", icon: "ri-flower-line", color: "var(--color-success)" },
};

function SolarConfigModal({
  array, systemVoltage, locationProfile, currentForecastTempC,
  batteryAhTotal, dailyLoadKwh, forecastYieldKwh, activeSystemId, activeSystemName, selectedSeasons,
  availableMpptList, onSave, onClose,
}: {
  array: AtomicSolarArray; systemVoltage: number; locationProfile: LocationProfile | null;
  currentForecastTempC?: number | null; batteryAhTotal?: number | null; dailyLoadKwh?: number | null;
  forecastYieldKwh?: number | null; activeSystemId?: string | null; activeSystemName?: string | null;
  selectedSeasons?: string[];
  availableMpptList?: Array<{ id: string; brand: string; model: string; maxChargeA: number; maxPvVoltage: number | null; maxPvWatts: number | null; isInverterCharger: boolean; linkedArrayCount?: number }>;
  onSave: (updated: AtomicSolarArray) => Promise<void>; onClose: () => void;
}) {
  const [pending, setPending] = useState<AtomicSolarArray>(array);
  const [saving, setSaving] = useState(false);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/30 backdrop-blur-sm">
      <div className="w-full max-w-xl rounded-2xl overflow-hidden"
        style={{ background: "var(--color-surface)", border: "1px solid var(--color-border)", maxHeight: "80vh", display: "flex", flexDirection: "column" }}>
        <div className="overflow-y-auto flex-1">
          <SolarArrayConfigPanel
            array={pending} systemVoltage={systemVoltage}
            onChange={setPending} onLiveChange={setPending} onClose={onClose}
            isPreAdd={false} isInsideModal
            locationLat={locationProfile?.lat ?? null} regionId={null} rigType={null}
            currentForecastTempC={currentForecastTempC} batteryAhTotal={batteryAhTotal}
            dailyLoadKwh={dailyLoadKwh} forecastYieldKwh={forecastYieldKwh}
            activeSystemId={activeSystemId} activeSystemName={activeSystemName}
            selectedSeasons={selectedSeasons}
            availableMpptList={availableMpptList}
          />
        </div>
        <div className="flex items-center gap-3 px-5 py-4 flex-shrink-0" style={{ borderTop: "1px solid var(--color-border)" }}>
          <button onClick={onClose} className="flex-1 py-3 rounded-xl text-sm font-bold cursor-pointer border whitespace-nowrap"
            style={{ borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }}>Cancel</button>
          <button
            onClick={async () => { setSaving(true); await onSave(pending); setSaving(false); onClose(); }}
            disabled={saving}
            className="flex-1 py-3 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap disabled:opacity-60"
            style={{ background: "var(--color-build)" }}>
            {saving ? <><i className="ri-loader-4-line animate-spin mr-1.5" />Saving...</> : <><i className="ri-check-line mr-1.5" />Save &amp; verify</>}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function RigComponentsTab({ system, locationProfile, onSystemChanged, onLogDevice, dailyWh, sunHours, peakLoadW, dcWh, acWh, dcCount, acCount, activeSeason, concurrentPeakW, acConcurrentPeakW, acUnscheduledPeakW, wizardRegionCode }: Props) {
  const voltage = system.voltage ?? 12;
  const { user } = useAuth();
  const { preferredBrands: savedBrands, allBrands, setWizardBrands } = useBrandPreferences();
  const region = useRegion();
  const hookRegionCode = region.regionCode && region.regionCode !== "GLOBAL" ? region.regionCode : null;
  const regionCode = wizardRegionCode ?? hookRegionCode;

  const forecastLat = locationProfile?.lat ?? 0;
  const forecastLon = locationProfile?.lon ?? 0;
  const { current: weatherCurrent } = useSolarForecastData(forecastLat, forecastLon, 0, 0);
  const currentForecastTempC = weatherCurrent?.tempC ?? null;

  const ai = safeInventory(system.atomicInventory);

  useEffect(() => {
    const target = sessionStorage.getItem("components_scroll_target");
    if (target) {
      const el = document.getElementById(target);
      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
      sessionStorage.removeItem("components_scroll_target");
    }
  }, []);

  const [activeBrands, setActiveBrands] = useState<string[]>([]);
  const [dynamicBrands, setDynamicBrands] = useState<string[]>([]);
  const [brandsLoading, setBrandsLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setBrandsLoading(true);
    const regionCode = region.regionCode && region.regionCode !== "GLOBAL" ? region.regionCode : null;
    Promise.all([
      supabase.from("brands").select("name, regions, popularity_score, selection_count").eq("is_active", true),
      supabase.from("products").select("brand").eq("status", "approved"),
    ]).then(([{ data: brandsData }, { data: productsData }]) => {
      if (cancelled) return;
      if (!brandsData) { setBrandsLoading(false); return; }
      const brandsWithProducts = new Set((productsData ?? []).map((p: { brand: string }) => p.brand));
      const regionBrands = brandsData.filter((b: { name: string; regions: string[] | null; popularity_score: number | null }) => {
        if (!brandsWithProducts.has(b.name)) return false;
        if (!regionCode) return true;
        if (!b.regions || b.regions.length === 0) return true;
        return b.regions.includes(regionCode);
      });
      const sorted = [...regionBrands]
        .sort((a: { name: string; popularity_score: number | null; selection_count: number | null }, b: { name: string; popularity_score: number | null; selection_count: number | null }) => {
          const popDiff = (b.popularity_score ?? 0) - (a.popularity_score ?? 0);
          if (popDiff !== 0) return popDiff;
          const selDiff = ((b as Record<string, unknown>).selection_count as number ?? 0) - ((a as Record<string, unknown>).selection_count as number ?? 0);
          if (selDiff !== 0) return selDiff;
          return a.name.localeCompare(b.name);
        })
        .map((b: { name: string }) => b.name);
      if (!cancelled) setDynamicBrands(sorted);
    }).catch(() => setDynamicBrands([])).finally(() => { if (!cancelled) setBrandsLoading(false); });
    return () => { cancelled = true; };
  }, [region.regionCode]);

  const [searchQuery, setSearchQuery] = useState("");
  const [allProducts, setAllProducts] = useState<ComponentResult[]>([]);
  const [productsLoading, setProductsLoading] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const searchContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    setProductsLoading(true);
    // Warm shared cache so AIComponentPicker opens instantly
    warmSessionCache(voltage).then(() => {
      if (cancelled) return;
      // Also load products for our inline search dropdown
      fetchAllProducts(voltage).then((products) => {
        if (cancelled) return;
        setAllProducts(products);
        // ── SKU backfill for legacy items ──────────────────────────────
        // Old atomic inventory items were saved before the sku field was added.
        // Match them by brand+model and populate the sku field silently.
        const inv = safeInventory(system.atomicInventory);
        const allItems = [
          ...inv.inverters.map((i) => ({ id: i.id, brand: i.brand, model: i.model, sku: i.sku, kind: "inverter" as const })),
          ...inv.batteries.map((b) => ({ id: b.id, brand: b.brand, model: b.model, sku: b.sku, kind: "battery" as const })),
          ...inv.chargeControllers.map((c) => ({ id: c.id, brand: c.brand, model: c.model, sku: c.sku, kind: "chargeController" as const })),
          ...inv.dcdcChargers.map((d) => ({ id: d.id, brand: d.brand, model: d.model, sku: d.sku, kind: "dcdcCharger" as const })),
          ...inv.solarArrays.map((a) => ({ id: a.id, brand: a.brand, model: a.model, sku: a.sku, kind: "solarArray" as const })),
          ...(inv.monitoringDevices ?? []).map((m) => ({ id: m.id, brand: m.brand, model: m.model, sku: m.sku, kind: "monitoring" as const })),
        ];
        const itemsWithoutSku = allItems.filter((item) => !item.sku);
        if (itemsWithoutSku.length === 0) return;
        // Build brand+model → sku lookup map from products
        const skuMap = new Map<string, string>();
        for (const p of products) {
          if (p.sku) {
            skuMap.set(`${p.brand}|||${p.model_name}`.toLowerCase(), p.sku);
          }
        }
        let changed = false;
        const newInv = { ...inv };
        for (const item of itemsWithoutSku) {
          const key = `${item.brand}|||${item.model}`.toLowerCase();
          const foundSku = skuMap.get(key);
          if (!foundSku) continue;
          changed = true;
          if (item.kind === "inverter") {
            newInv.inverters = newInv.inverters.map((i) => i.id === item.id ? { ...i, sku: foundSku } : i);
          } else if (item.kind === "battery") {
            newInv.batteries = newInv.batteries.map((b) => b.id === item.id ? { ...b, sku: foundSku } : b);
          } else if (item.kind === "chargeController") {
            newInv.chargeControllers = newInv.chargeControllers.map((c) => c.id === item.id ? { ...c, sku: foundSku } : c);
          } else if (item.kind === "dcdcCharger") {
            newInv.dcdcChargers = newInv.dcdcChargers.map((d) => d.id === item.id ? { ...d, sku: foundSku } : d);
          } else if (item.kind === "solarArray") {
            newInv.solarArrays = newInv.solarArrays.map((a) => a.id === item.id ? { ...a, sku: foundSku } : a);
          } else if (item.kind === "monitoring") {
            newInv.monitoringDevices = (newInv.monitoringDevices ?? []).map((m) => m.id === item.id ? { ...m, sku: foundSku } : m);
          }
        }
        if (changed) {
          void handleAtomicUpdate(newInv);
        }
      }).catch(() => {
        if (!cancelled) setAllProducts([]);
      }).finally(() => { if (!cancelled) setProductsLoading(false); });
    }).catch(() => {
      if (!cancelled) setProductsLoading(false);
    });
    return () => { cancelled = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [voltage]);

  const searchResults = useMemo(() => {
    if (searchQuery.length < 2 || allProducts.length === 0) return [];
    return filterProductsByQuery(allProducts, searchQuery, { limit: 8 })
      .filter((r) => isVoltageCompatible(r, voltage));
  }, [searchQuery, allProducts, voltage]);

  useEffect(() => { setSearchOpen(searchQuery.length >= 2); }, [searchResults, searchQuery]);

  useEffect(() => {
    if (!searchOpen) return;
    const handler = (e: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [searchOpen]);

  const [aiPickerOpen, setAiPickerOpen] = useState(false);
  const [aiBuilderOpen, setAiBuilderOpen] = useState(false);
  // AI picker in edit mode — for editing existing inventory items
  const [aiEditOpen, setAiEditOpen] = useState(false);
  const [aiEditItem, setAiEditItem] = useState<ComponentResult | null>(null);
  // AI picker for search results — opens product directly in config panel
  const [aiSearchItem, setAiSearchItem] = useState<ComponentResult | null>(null);
  const [aiSearchOpen, setAiSearchOpen] = useState(false);

  // ── Shared sizing computation (same formulas as ScratchBuildAdvisor) ──
  const effectiveDailyWh = (dailyWh ?? 0) > 0 ? dailyWh! : 0;
  const effectiveSunHours = (sunHours ?? 0) > 0 ? sunHours! : 5;
  const autonomyDays = Math.max(1, system.autonomyDays ?? 2);
  const acConcurrent = acConcurrentPeakW ?? 0;

  const sizingBatteryAh = useMemo(() => {
    if (effectiveDailyWh <= 0) return undefined;
    return Math.ceil(effectiveDailyWh * autonomyDays / voltage / 0.9);
  }, [effectiveDailyWh, voltage, autonomyDays]);

  const sizingSolarW = useMemo(() => {
    if (effectiveDailyWh <= 0) return undefined;
    return Math.round(effectiveDailyWh / effectiveSunHours / 0.65);
  }, [effectiveDailyWh, effectiveSunHours]);

  const sizingInverterW = useMemo(() => {
    if (acConcurrent <= 0) return undefined;
    return Math.ceil(acConcurrent / 500) * 500;
  }, [acConcurrent]);

  const sizingMpptA = useMemo(() => {
    if (!sizingSolarW || sizingSolarW <= 0) return undefined;
    return Math.ceil((sizingSolarW * 0.65) / voltage);
  }, [sizingSolarW, voltage]);

  const [configuringArrayId, setConfiguringArrayId] = useState<string | null>(null);
  const configuringArray = configuringArrayId ? ai.solarArrays.find((a) => a.id === configuringArrayId) ?? null : null;
  const [helpOpen, setHelpOpen] = useState(false);
  const helpContent = RIG_HUB_TAB_HELP.components;

  const handleAtomicUpdate = useCallback(async (newAi: AtomicInventory) => {
    const updated = { ...system, atomicInventory: newAi, updatedAt: new Date().toISOString() };
    try {
      await import("@/lib/systemData").then(({ upsertSystemAsync }) =>
        upsertSystemAsync(updated as OffGridSystem)
      );
      onSystemChanged();
      refreshSnapshot(system.id);
    } catch { /* silently ignore */ }
  }, [system, onSystemChanged]);

  const handleSaveArrayConfig = useCallback(async (updated: AtomicSolarArray) => {
    const oldArray = ai.solarArrays.find((a) => a.id === updated.id);
    const oldLinkedId = oldArray?.linkedMpptId;
    const newLinkedId = updated.linkedMpptId;

    // Update controllers bidirectionally when linkedMpptId changes
    let updatedControllers = ai.chargeControllers;
    if (oldLinkedId !== newLinkedId) {
      updatedControllers = ai.chargeControllers.map((c) => {
        // Remove from old controller
        if (c.id === oldLinkedId) {
          return { ...c, sourceSolarArrayIds: c.sourceSolarArrayIds.filter((sid) => sid !== updated.id) };
        }
        // Add to new controller
        if (c.id === newLinkedId) {
          return {
            ...c,
            sourceSolarArrayIds: c.sourceSolarArrayIds.includes(updated.id)
              ? c.sourceSolarArrayIds
              : [...c.sourceSolarArrayIds, updated.id],
          };
        }
        return c;
      });
    }

    const newAi = {
      ...ai,
      solarArrays: ai.solarArrays.map((a) => a.id === updated.id ? updated : a),
      chargeControllers: updatedControllers,
    };

    const cast = system as Record<string, unknown>;
    const currentVerified = ((cast.verified_defaults as Record<string, boolean> | null | undefined) ?? (cast.verifiedDefaults as Record<string, boolean> | null | undefined));
    const nextVerified = { ...currentVerified, [`solar_array_${updated.id}`]: true };
    const updatedSystem = { ...system, atomicInventory: newAi, verified_defaults: nextVerified, updatedAt: new Date().toISOString() };
    try {
      await import("@/lib/systemData").then(({ upsertSystemAsync }) =>
        upsertSystemAsync(updatedSystem as OffGridSystem)
      );
      onSystemChanged();
      refreshSnapshot(system.id);
    } catch { /* silently ignore */ }
    setConfiguringArrayId(null);
  }, [ai, system, onSystemChanged]);

  const hasAny = ai.batteries.length > 0 || ai.solarArrays.length > 0 || ai.chargeControllers.length > 0 || ai.inverters.length > 0 || ai.dcdcChargers.length > 0 || (ai.monitoringDevices ?? []).length > 0;

  const writeComponentSelection = async (item: ComponentResult) => {
    if (!item.id) return;
    if (!user) {
      // Guest: append to localStorage so selections survive refresh
      try {
        const raw = localStorage.getItem("offgrid_guest_component_selections");
        const existing: Array<{ id: string; category: string; at: string }> = raw ? JSON.parse(raw) : [];
        existing.push({ id: item.id, category: item.category, at: new Date().toISOString() });
        localStorage.setItem("offgrid_guest_component_selections", JSON.stringify(existing.slice(-50)));
      } catch { /* non-critical */ }
      return;
    }
    try {
      await supabase.from("component_selections").insert({
        product_id: item.id, category: item.category, setup_type: system.type,
        voltage_v: voltage, selected_at: new Date().toISOString(),
      });
    } catch { /* non-critical */ }
  };

  // ── Helper: add a ComponentResult to the atomic inventory (used by AIComponentPicker) ──
  const addComponentToInventory = useCallback((item: ComponentResult) => {
    const converted = resultToAtomic(item, voltage);
    if (!converted) return;
    const { type, data } = converted;
    if (type === "battery") {
      const bat = data as AtomicInventory["batteries"][0];
      // Use _configuredBattery override if present (from BatteryConfigPanel topology config)
      const configuredBat = (item as Record<string, unknown>)._configuredBattery as AtomicInventory["batteries"][0] | undefined;
      const finalBat = configuredBat ? { ...configuredBat, id: bat.id } : bat;
      // Carry monitoring device ID from import so live data links directly
      const _monDevIdB = (item as Record<string, unknown>)._monitoringDeviceId as string | undefined;
      if (_monDevIdB) finalBat.monitoringDeviceId = _monDevIdB;
      void handleAtomicUpdate({ ...ai, batteries: [...ai.batteries, finalBat] });
    } else if (type === "solar") {
      const arr = data as AtomicSolarArray;
      const configuredArr = (item as Record<string, unknown>)._configuredSolarArray as AtomicSolarArray | undefined;
      const finalArr = configuredArr ? { ...configuredArr, id: arr.id } : arr;
      // Carry monitoring device ID from import so live data links directly
      const _monDevId = (item as Record<string, unknown>)._monitoringDeviceId as string | undefined;
      if (_monDevId) finalArr.monitoringDeviceId = _monDevId;
      // Bidirectional: if this array has a linkedMpptId, add it to the controller's sourceSolarArrayIds
      const linkedCtrlId = finalArr.linkedMpptId;
      const updatedControllers = linkedCtrlId
        ? ai.chargeControllers.map((c) => {
            if (c.id !== linkedCtrlId) return c;
            return {
              ...c,
              sourceSolarArrayIds: c.sourceSolarArrayIds.includes(finalArr.id)
                ? c.sourceSolarArrayIds
                : [...c.sourceSolarArrayIds, finalArr.id],
            };
          })
        : ai.chargeControllers;
      void handleAtomicUpdate({ ...ai, solarArrays: [...ai.solarArrays, finalArr], chargeControllers: updatedControllers });
    } else if (type === "inverter") {
      const inv = data as AtomicInventory["inverters"][0];
      // Carry monitoring device ID from import so live data links directly
      const _monDevIdInv = (item as Record<string, unknown>)._monitoringDeviceId as string | undefined;
      if (_monDevIdInv) inv.monitoringDeviceId = _monDevIdInv;
      void handleAtomicUpdate({ ...ai, inverters: [...ai.inverters, inv] });
    } else if (type === "mppt") {
      const ctrl = data as AtomicInventory["chargeControllers"][0];
      // Carry monitoring device ID from import so live data links directly
      const _monDevIdCtrl = (item as Record<string, unknown>)._monitoringDeviceId as string | undefined;
      if (_monDevIdCtrl) ctrl.monitoringDeviceId = _monDevIdCtrl;
      void handleAtomicUpdate({ ...ai, chargeControllers: [...ai.chargeControllers, ctrl] });
    } else if (type === "dcdc") {
      const dcdc = data as AtomicInventory["dcdcChargers"][0];
      // Carry monitoring device ID from import so live data links directly
      const _monDevIdDc = (item as Record<string, unknown>)._monitoringDeviceId as string | undefined;
      if (_monDevIdDc) dcdc.monitoringDeviceId = _monDevIdDc;
      void handleAtomicUpdate({ ...ai, dcdcChargers: [...ai.dcdcChargers, dcdc] });
    } else if (type === "monitoring") {
      const mon = data as AtomicInventory["monitoringDevices"][0];
      // Carry monitoring device ID from import so live data links directly
      const _monDevIdMon = (item as Record<string, unknown>)._monitoringDeviceId as string | undefined;
      if (_monDevIdMon) mon.monitoringDeviceId = _monDevIdMon;
      const monBatteryIds = mon.sourceBatteryIds ?? [];
      // Bidirectional: update batteries with this monitoring device ID
      const updatedBatteries = monBatteryIds.length > 0
        ? ai.batteries.map((b) => {
            if (!monBatteryIds.includes(b.id)) return b;
            const existing = b.sourceMonitoringDeviceIds ?? [];
            return { ...b, sourceMonitoringDeviceIds: existing.includes(mon.id) ? existing : [...existing, mon.id] };
          })
        : ai.batteries;
      void handleAtomicUpdate({ ...ai, monitoringDevices: [...(ai.monitoringDevices ?? []), mon], batteries: updatedBatteries });
    } else if (type === "integrated") {
      const integ = data as AtomicInventory["integratedSystems"][0];
      // Carry monitoring device ID from import so live data links directly
      const _monDevIdInt = (item as Record<string, unknown>)._monitoringDeviceId as string | undefined;
      if (_monDevIdInt) integ.monitoringDeviceId = _monDevIdInt;
      void handleAtomicUpdate({ ...ai, integratedSystems: [...(ai.integratedSystems ?? []), integ] });
    }
  }, [ai, voltage, handleAtomicUpdate]);

  // ── Batch add: used by monitoring import to add multiple items atomically ──
  const addComponentsBatch = useCallback((items: ComponentResult[]) => {
    if (items.length === 0) return;
    // Build one merged inventory snapshot from all items — avoids stale-ai overwrite problem
    const newAi = { ...ai };
    for (const item of items) {
      const converted = resultToAtomic(item, voltage);
      if (!converted) continue;
      const { type, data } = converted;
      if (type === "battery") {
        const bat = data as AtomicInventory["batteries"][0];
        const configuredBat = (item as Record<string, unknown>)._configuredBattery as AtomicInventory["batteries"][0] | undefined;
        const finalBat = configuredBat ? { ...configuredBat, id: bat.id } : bat;
        // Carry monitoring device ID from import so live data links directly
        const _monDevIdBatchB = (item as Record<string, unknown>)._monitoringDeviceId as string | undefined;
        if (_monDevIdBatchB) finalBat.monitoringDeviceId = _monDevIdBatchB;
        newAi.batteries = [...(newAi.batteries ?? []), finalBat];
      } else if (type === "solar") {
        const arr = data as AtomicSolarArray;
        const configuredArr = (item as Record<string, unknown>)._configuredSolarArray as AtomicSolarArray | undefined;
        const finalArr = configuredArr ? { ...configuredArr, id: arr.id } : arr;
        // Carry monitoring device ID from import so live data links directly
        const _monDevIdBatchS = (item as Record<string, unknown>)._monitoringDeviceId as string | undefined;
        if (_monDevIdBatchS) finalArr.monitoringDeviceId = _monDevIdBatchS;
        newAi.solarArrays = [...(newAi.solarArrays ?? []), finalArr];
        // Bidirectional: if this array has a linkedMpptId, add to controller's sourceSolarArrayIds
        const linkedCtrlId = finalArr.linkedMpptId;
        if (linkedCtrlId) {
          newAi.chargeControllers = (newAi.chargeControllers ?? []).map((c) => {
            if (c.id !== linkedCtrlId) return c;
            return {
              ...c,
              sourceSolarArrayIds: c.sourceSolarArrayIds.includes(finalArr.id)
                ? c.sourceSolarArrayIds
                : [...c.sourceSolarArrayIds, finalArr.id],
            };
          });
        }
      } else if (type === "inverter") {
        // Carry monitoring device ID from import so live data links directly
        const _monDevIdBatchInv = (item as Record<string, unknown>)._monitoringDeviceId as string | undefined;
        const inv = data as AtomicInventory["inverters"][0];
        if (_monDevIdBatchInv) inv.monitoringDeviceId = _monDevIdBatchInv;
        newAi.inverters = [...(newAi.inverters ?? []), inv];
      } else if (type === "mppt") {
        // Carry monitoring device ID from import so live data links directly
        const _monDevIdBatchM = (item as Record<string, unknown>)._monitoringDeviceId as string | undefined;
        const ctrl = data as AtomicInventory["chargeControllers"][0];
        if (_monDevIdBatchM) ctrl.monitoringDeviceId = _monDevIdBatchM;
        newAi.chargeControllers = [...(newAi.chargeControllers ?? []), ctrl];
      } else if (type === "dcdc") {
        // Carry monitoring device ID from import so live data links directly
        const _monDevIdBatchD = (item as Record<string, unknown>)._monitoringDeviceId as string | undefined;
        const dcdc = data as AtomicInventory["dcdcChargers"][0];
        if (_monDevIdBatchD) dcdc.monitoringDeviceId = _monDevIdBatchD;
        newAi.dcdcChargers = [...(newAi.dcdcChargers ?? []), dcdc];
      } else if (type === "monitoring") {
        const mon = data as AtomicInventory["monitoringDevices"][0];
        const monBatteryIds = mon.sourceBatteryIds ?? [];
        // Carry monitoring device ID from import so live data links directly
        const _monDevIdBatchMon = (item as Record<string, unknown>)._monitoringDeviceId as string | undefined;
        if (_monDevIdBatchMon) mon.monitoringDeviceId = _monDevIdBatchMon;
        newAi.monitoringDevices = [...(newAi.monitoringDevices ?? []), mon];
        // Bidirectional: update batteries
        if (monBatteryIds.length > 0) {
          newAi.batteries = (newAi.batteries ?? []).map((b) => {
            if (!monBatteryIds.includes(b.id)) return b;
            const existing = b.sourceMonitoringDeviceIds ?? [];
            return { ...b, sourceMonitoringDeviceIds: existing.includes(mon.id) ? existing : [...existing, mon.id] };
          });
        }
      } else if (type === "integrated") {
        // Carry monitoring device ID from import so live data links directly
        const _monDevIdBatchInt = (item as Record<string, unknown>)._monitoringDeviceId as string | undefined;
        const integ = data as AtomicInventory["integratedSystems"][0];
        if (_monDevIdBatchInt) integ.monitoringDeviceId = _monDevIdBatchInt;
        newAi.integratedSystems = [...(newAi.integratedSystems ?? []), integ];
      }
    }
    void handleAtomicUpdate(newAi);
  }, [ai, voltage, handleAtomicUpdate]);


  // ── Update a component in the atomic inventory after editing ──────────────
  // Handles charge controllers (with sourceSolarArrayIds), inverters, batteries,
  // solar arrays, DC-DC chargers, and monitoring devices.
  const handleUpdateComponentInInventory = useCallback((item: ComponentResult, originalId: string) => {
    const configuredArr = (item as Record<string, unknown>)._configuredSolarArray as AtomicSolarArray | undefined;
    if (configuredArr) {
      const updatedArr = { ...configuredArr, id: originalId };
      const oldArray = ai.solarArrays.find((a) => a.id === originalId);
      const oldLinkedId = oldArray?.linkedMpptId;
      const newLinkedId = updatedArr.linkedMpptId;

      // Sync bidirectional controller linking when linkedMpptId changes
      let updatedControllers = ai.chargeControllers;
      if (oldLinkedId !== newLinkedId) {
        updatedControllers = ai.chargeControllers.map((c) => {
          if (c.id === oldLinkedId) {
            return { ...c, sourceSolarArrayIds: c.sourceSolarArrayIds.filter((sid) => sid !== originalId) };
          }
          if (c.id === newLinkedId) {
            return {
              ...c,
              sourceSolarArrayIds: c.sourceSolarArrayIds.includes(originalId)
                ? c.sourceSolarArrayIds
                : [...c.sourceSolarArrayIds, originalId],
            };
          }
          return c;
        });
      }

      const newAi = {
        ...ai,
        solarArrays: ai.solarArrays.map((a) => a.id === originalId ? updatedArr : a),
        chargeControllers: updatedControllers,
      };
      void handleAtomicUpdate(newAi);
      return;
    }
    const configuredBat = (item as Record<string, unknown>)._configuredBattery as import("@/lib/atomicComponents").AtomicBattery | undefined;
    if (configuredBat) {
      const newAi = { ...ai, batteries: ai.batteries.map((b) => b.id === originalId ? { ...configuredBat, id: originalId } : b) };
      void handleAtomicUpdate(newAi);
      return;
    }
    const cat = item.category ?? "";
    if (cat === "mppt_charger" || cat === "charge_controller" || cat === "dc_dc_charger" || item.capabilities?.includes("mppt_charging") || item.capabilities?.includes("dc_dc_charging")) {
      // Use the checkbox state from the modal as the source of truth
      const newSourceIds = item.sourceSolarArrayIds ?? [];

      // Update arrays bidirectionally: arrays in the new list get linked to this controller,
      // arrays that were previously linked to this controller but are no longer get unlinked
      const updatedArrays = ai.solarArrays.map((a) => {
        if (newSourceIds.includes(a.id)) {
          return { ...a, linkedMpptId: originalId };
        }
        if (a.linkedMpptId === originalId) {
          return { ...a, linkedMpptId: undefined };
        }
        return a;
      });

      // Recompute all controllers' sourceSolarArrayIds from the updated arrays
      const updatedControllers = ai.chargeControllers.map((c) => {
        if (c.id === originalId) {
          return {
            ...c,
            brand: item.brand ?? c.brand,
            model: item.model_name ?? c.model,
            maxChargeA: item.mppt_charge_current_a ?? item.output_current_a ?? c.maxChargeA,
            maxPvVoltage: item.max_pv_voltage_v ?? c.maxPvVoltage,
            sourceSolarArrayIds: newSourceIds,
            sourceAlternator: (item as Record<string, unknown>).sourceAlternator as boolean ?? c.sourceAlternator,
            hasDongle: (item as Record<string, unknown>).hasDongle as boolean ?? c.hasDongle,
            arrayConnectionTopology: (item as Record<string, unknown>).arrayConnectionTopology as import("@/lib/atomicComponents").AtomicChargeController["arrayConnectionTopology"] ?? c.arrayConnectionTopology,
          };
        }
        // Recompute other controllers' sourceSolarArrayIds from updated arrays
        return {
          ...c,
          sourceSolarArrayIds: updatedArrays.filter((a) => a.linkedMpptId === c.id).map((a) => a.id),
        };
      });

      const newAi = { ...ai, solarArrays: updatedArrays, chargeControllers: updatedControllers };
      void handleAtomicUpdate(newAi);
      return;
    }
    if (cat === "inverter" || cat === "inverter_charger") {
      const newAi = {
        ...ai,
        inverters: ai.inverters.map((inv) => {
          if (inv.id !== originalId) return inv;
          return {
            ...inv,
            brand: item.brand ?? inv.brand,
            model: item.model_name ?? inv.model,
            continuousW: item.continuous_watts ?? inv.continuousW,
            surgeW: item.peak_watts ?? inv.surgeW,
            hasCharger: (item as Record<string, unknown>).hasCharger as boolean ?? inv.hasCharger,
            chargerMaxA: item.max_charge_current_a ?? inv.chargerMaxA,
            hasDongle: (item as Record<string, unknown>).hasDongle as boolean ?? inv.hasDongle,
          };
        }),
      };
      void handleAtomicUpdate(newAi);
      return;
    }
    if (cat === "monitoring") {
      const newBatteryIds = ((item as Record<string, unknown>).sourceBatteryIds as string[]) ?? [];
      // Update monitoring devices: replace the edited one
      const updatedMonitors = (ai.monitoringDevices ?? []).map((m) => {
        if (m.id !== originalId) return m;
        return {
          ...m,
          brand: item.brand ?? m.brand,
          model: item.model_name ?? m.model,
          sourceBatteryIds: newBatteryIds.length > 0 ? newBatteryIds : undefined,
          hasDongle: (item as Record<string, unknown>).hasDongle as boolean ?? false,
        };
      });
      // Bidirectional: update all batteries — add this monitor to linked batteries, remove from unlinked
      const updatedBatteries = ai.batteries.map((b) => {
        const existing = b.sourceMonitoringDeviceIds ?? [];
        const inNew = newBatteryIds.includes(b.id);
        if (inNew && !existing.includes(originalId)) {
          return { ...b, sourceMonitoringDeviceIds: [...existing, originalId] };
        }
        if (!inNew && existing.includes(originalId)) {
          return { ...b, sourceMonitoringDeviceIds: existing.filter((mid) => mid !== originalId) };
        }
        return b;
      });
      const newAi = { ...ai, monitoringDevices: updatedMonitors, batteries: updatedBatteries };
      void handleAtomicUpdate(newAi);
      return;
    }
    if (cat === "battery") {
      const newAi = {
        ...ai,
        batteries: ai.batteries.map((b) => {
          if (b.id !== originalId) return b;
          return {
            ...b,
            brand: item.brand ?? b.brand,
            model: item.model_name ?? b.model,
            nominalAh: item.capacity_ah ?? b.nominalAh,
            nominalVoltage: item.voltage_v ?? b.nominalVoltage,
            chemistry: (item.chemistry as import("@/lib/atomicComponents").AtomicBattery["chemistry"]) ?? b.chemistry,
            qty: item.userQty ?? b.qty,
          };
        }),
      };
      void handleAtomicUpdate(newAi);
      return;
    }
    // Integrated systems (portable power stations) — update basic fields
    if (cat === "power_hub" || (item.capabilities ?? []).includes("portable_power_station")) {
      const newAi = {
        ...ai,
        integratedSystems: (ai.integratedSystems ?? []).map((integ) => {
          if (integ.id !== originalId) return integ;
          return {
            ...integ,
            brand: item.brand ?? integ.brand,
            model: item.model_name ?? integ.model,
          };
        }),
      };
      void handleAtomicUpdate(newAi);
      return;
    }
  }, [ai, handleAtomicUpdate]);


  // ── Build available MPPT list for solar array controller selection ──
  const availableMpptListForSolar = useMemo(() => {
    return ai.chargeControllers
      .filter((c) => {
        const ct = (c.controllerType ?? "") as string;
        const skipTypes = ["dcdc", "dcdc_ac", "ac_charger", "other"];
        return !skipTypes.includes(ct) && (
          c.maxPvVoltage != null || c.maxPvWatts != null ||
          ct.includes("mppt") || ct === "power_hub" || ct === "mppt_ac_inv"
        );
      })
      .map((c) => ({
        id: c.id,
        brand: c.brand,
        model: c.model,
        maxChargeA: c.maxChargeA,
        maxPvVoltage: c.maxPvVoltage ?? null,
        maxPvWatts: c.maxPvWatts ?? null,
        isInverterCharger: false,
        linkedArrayCount: ai.solarArrays.filter((a) => a.linkedMpptId === c.id || c.sourceSolarArrayIds?.includes(a.id)).length,
      }));
  }, [ai.chargeControllers, ai.solarArrays]);

  return (
    <>
      <RigTabShell
      icon="ri-cpu-line"
      title="What's in the Rig?"
      description="Browse, search, add, and edit every component — batteries, panels, controllers, inverters, the works."
      color="var(--color-build)"
      headerAction={
        <div className="flex items-center gap-2">
          <button
            onClick={() => setAiPickerOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-bold text-white cursor-pointer whitespace-nowrap transition-all hover:opacity-90"
            style={{ background: "var(--color-build)" }}
          >
            <i className="ri-add-line text-[9px]" />
            Add Component
          </button>
          <HelpButton onClick={() => setHelpOpen(true)} color="var(--color-build)" />
        </div>
      }
      headerBadges={
        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "var(--color-surface-subtle)", color: "var(--color-ink-muted)", border: "1px solid var(--color-surface-border)" }}>
          {hasAny ? `${ai.batteries.length + ai.solarArrays.length + ai.chargeControllers.length + ai.inverters.length + ai.dcdcChargers.length + (ai.integratedSystems?.length ?? 0) + (ai.monitoringDevices ?? []).length} items` : `${voltage}V`}
        </span>
      }
    >
      {/* ── Product search ── */}
      <div className="flex flex-col gap-3">
        {/* Search input only — no brand/category pills */}
        <div className="relative" ref={searchContainerRef}>
          <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-xs pointer-events-none" style={{ color: "var(--color-ink-faint)" }} />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onFocus={() => { if (searchQuery.length >= 2) setSearchOpen(true); }}
            placeholder={productsLoading ? "Loading products..." : "Search by brand, model, or spec..."}
            disabled={productsLoading}
            className="w-full h-9 pl-9 pr-10 rounded-lg text-xs outline-none border"
            style={{ background: "var(--color-card)", borderColor: "var(--color-border)", color: "var(--color-ink)" }}
          />
          {searchQuery && (
            <button onClick={() => { setSearchQuery(""); setSearchOpen(false); }} className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 flex items-center justify-center cursor-pointer">
              <i className="ri-close-line text-[10px]" style={{ color: "var(--color-ink-faint)" }} />
            </button>
          )}
          {searchOpen && searchQuery.length >= 2 && (
            <div className="absolute left-0 right-0 top-full mt-1.5 rounded-xl border overflow-hidden shadow-lg z-50 max-h-72 overflow-y-auto"
              style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
              {searchResults.length > 0 && (
                <div className="px-3 py-1.5 flex items-center gap-2"
                  style={{ background: "color-mix(in srgb, var(--color-learn) 6%, var(--color-surface))", borderBottom: "1px solid color-mix(in srgb, var(--color-learn) 12%, var(--color-border))" }}>
                  <i className="ri-flashlight-line text-[10px]" style={{ color: "var(--color-learn)" }} />
                  <span className="text-[10px] font-semibold" style={{ color: "var(--color-learn)" }}>Showing {voltage}V products</span>
                </div>
              )}
              {searchResults.map((item) => {
                const cap = categoryToCapability(item.category);
                const specPill = (() => {
                  if (item.capacity_ah) return `${item.capacity_ah}Ah`;
                  if (item.watt_peak_wp) return `${item.watt_peak_wp}W`;
                  if (item.continuous_watts) return `${item.continuous_watts}W`;
                  if (item.mppt_charge_current_a) return `${item.mppt_charge_current_a}A`;
                  if (item.output_current_a) return `${item.output_current_a}A`;
                  return null;
                })();
                return (
                  <button key={item.id}
                    onClick={async () => {
                      setSearchOpen(false);
                      setSearchQuery("");
                      const { data: fullProduct } = await supabase.from("products")
                        .select("id, brand, model_name, category, tier, price_aud, image_url, status, voltage_v, monitoring_connectivity, controller_type, shared_negative, port_spec, inverter_type, product_capabilities(capability), product_specs(spec_key, spec_value, spec_text, unit)")
                        .eq("id", item.id).eq("status", "approved").maybeSingle();
                      if (!fullProduct) return;
                      const caps = ((fullProduct.product_capabilities as Array<{ capability: string }>) ?? []).map((c) => c.capability as ProductCapability);
                      const specs = ((fullProduct.product_specs as Array<Record<string, unknown>>) ?? []).map((s) => ({ spec_key: s.spec_key as string, spec_value: s.spec_value as number | null, spec_text: s.spec_text as string | null, unit: s.unit as string | null }));
                      const getSpec = (key: string) => specs.find((s) => s.spec_key === key);
                      const fullResult: ComponentResult = {
                        id: fullProduct.id as string, brand: (fullProduct.brand as string) ?? item.brand,
                        model_name: (fullProduct.model_name as string) ?? item.model_name,
                        category: (fullProduct.category as string) ?? item.category,
                        tier: (fullProduct.tier as string) ?? "standard", price_aud: (fullProduct.price_aud as number | null) ?? null,
                        image_url: (fullProduct.image_url as string | null) ?? null,
                        voltage_v: (fullProduct.voltage_v as number | null) ?? (getSpec("voltage")?.spec_value ?? null),
                        monitoring_connectivity: (fullProduct.monitoring_connectivity as import("@/lib/atomicComponents").MonitoringConnectivity | null) ?? null,
                        monitoringConnectivity: (fullProduct.monitoring_connectivity as import("@/lib/atomicComponents").MonitoringConnectivity | null) ?? null,
                        controller_type: (fullProduct.controller_type as string | null) ?? null, controllerType: (fullProduct.controller_type as string | null) ?? null,
                        shared_negative: (fullProduct.shared_negative as boolean | null) ?? null, sharedNegative: (fullProduct.shared_negative as boolean | null) ?? null,
                        port_spec: (fullProduct.port_spec as import("@/lib/atomicComponents").PortSchema | null) ?? null, portSpec: (fullProduct.port_spec as import("@/lib/atomicComponents").PortSchema | null) ?? null,
                        capacity_ah: getSpec("capacity_ah")?.spec_value ?? null, continuous_watts: getSpec("continuous_watts")?.spec_value ?? null,
                        peak_watts: getSpec("peak_watts")?.spec_value ?? null, max_pv_input_watts: getSpec("max_pv_input_watts")?.spec_value ?? null,
                        mppt_charge_current_a: getSpec("mppt_charge_current")?.spec_value ?? null, output_current_a: getSpec("output_current")?.spec_value ?? getSpec("output_current_a")?.spec_value ?? null,
                        chemistry: getSpec("chemistry")?.spec_text ?? null, warranty_years: getSpec("warranty_years")?.spec_value ?? null,
                        max_discharge_current_a: getSpec("max_discharge_current")?.spec_value ?? getSpec("max_discharge_current_a")?.spec_value ?? null,
                        max_charge_current_a: getSpec("max_charge_current")?.spec_value ?? getSpec("max_charge_current_a")?.spec_value ?? null,
                        voc_v: getSpec("voc")?.spec_value ?? null, isc_a: getSpec("isc")?.spec_value ?? null,
                        vmp_v: getSpec("vmp")?.spec_value ?? null, imp_a: getSpec("imp")?.spec_value ?? null,
                        watt_peak_wp: getSpec("watt_peak")?.spec_value ?? null, input_voltage_v: getSpec("input_voltage")?.spec_value ?? null,
                        output_voltage_v: getSpec("output_voltage")?.spec_value ?? null, inverter_type: getSpec("inverter_type")?.spec_text ?? null,
                        max_pv_voltage_v: getSpec("max_pv_voltage")?.spec_value ?? null, battery_voltage_range: null,
                        input_voltage_range_v: getSpec("input_voltage_range")?.spec_text ?? null,
                        dual_battery_support: null, smart_alternator_compatible: null, series_allowed: null, max_parallel_strings: null,
                        notes: null, capabilities: caps, specs, ecosystemWarnings: [],
                      };
                      setAiSearchItem(fullResult);
                      setAiSearchOpen(true);
                    }}
                    className="w-full flex items-center gap-3 px-3 py-2.5 text-left cursor-pointer transition-all hover:opacity-80 border-b last:border-b-0"
                    style={{ borderColor: "var(--color-border-light)" }}>
                    <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "var(--color-surface-alt)" }}>
                      <i className="ri-box-3-line text-xs" style={{ color: "var(--color-ink-faint)" }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[10px] font-semibold whitespace-nowrap" style={{ color: "var(--color-ink-faint)" }}>{item.brand}</p>
                      <p className="text-xs font-bold truncate" style={{ color: "var(--color-ink)" }}>{item.model_name}</p>
                      <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
                        {specPill && (
                          <span className="text-[9px] font-bold px-1 py-0.5 rounded" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)" }}>{specPill}</span>
                        )}
                        <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>{item.category.replace(/_/g, " ")}</span>
                      </div>
                    </div>
                    <i className="ri-arrow-right-s-line text-xs flex-shrink-0" style={{ color: "var(--color-ink-faint)" }} />
                  </button>
                );
              })}
              {searchResults.length === 0 && !productsLoading && (
                <div className="p-4 flex flex-col gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "var(--color-surface-muted)" }}>
                      <i className="ri-search-line text-sm" style={{ color: "var(--color-ink-faint)" }} />
                    </div>
                    <div>
                      <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>&quot;{searchQuery}&quot; not in our database</p>
                      <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>You can add it manually with your specs</p>
                    </div>
                  </div>
                  <button
                    onClick={() => { setSearchOpen(false); setAiPickerOpen(true); }}
                    className="w-full flex items-center justify-center gap-2 py-2 rounded-xl text-xs font-semibold cursor-pointer border transition-all hover:opacity-80"
                    style={{ borderColor: "var(--color-border)", color: "var(--color-ink-muted)", background: "var(--color-surface-alt)" }}>
                    <i className="ri-search-line" />
                    Browse all products
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ── INVENTORY LIST ── */}
      {hasAny && (
        <div className="rounded-2xl border overflow-hidden" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
          <div className="px-4 py-3 flex items-center gap-2" style={{ background: "color-mix(in srgb, var(--color-learn) 5%, var(--color-surface))", borderBottom: "1px solid color-mix(in srgb, var(--color-learn) 12%, var(--color-border))" }}>
            <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: "color-mix(in srgb, var(--color-learn) 12%, var(--color-surface))" }}>
              <i className="ri-list-check text-xs" style={{ color: "var(--color-learn)" }} />
            </div>
            <span className="text-xs font-extrabold" style={{ color: "var(--color-ink)" }}>What you&apos;ve added</span>
          </div>

          {/* ── Inverting ── */}
          {ai.inverters.length > 0 && (
            <div>
              <div className="px-4 py-2 flex items-center gap-2" style={{ background: "color-mix(in srgb, var(--color-warning) 5%, var(--color-surface))" }}>
                <i className="ri-flashlight-line text-[10px]" style={{ color: "var(--color-warning)" }} />
                <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Inverting</span>
              </div>
              <div className="divide-y" style={{ borderColor: "var(--color-border-light)" }}>
                {ai.inverters.map((inv) => (
                  <div key={inv.id} className="flex items-center gap-3 px-4 py-3">
                    <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-warning) 10%, var(--color-surface))" }}>
                      <i className="ri-flashlight-line text-sm" style={{ color: "var(--color-warning)" }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold flex items-center gap-1.5 flex-wrap" style={{ color: "var(--color-ink)" }}>{inv.brand} {inv.model}{inv.sku && <span className="text-[9px] font-mono px-1.5 py-0.5 rounded font-bold" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-faint)" }}>{inv.sku}</span>}</p>
                      <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                        {inv.continuousW}W continuous · ~{inverterDcDrawA(inv, voltage)}A DC draw{inv.hasCharger ? " · built-in charger" : ""}
                      </p>
                    </div>
                    <button
                      onClick={() => {
                        void (async () => {
                          const { data: product } = await supabase
                            .from("products")
                            .select("monitoring_connectivity")
                            .eq("brand", inv.brand)
                            .eq("model_name", inv.model)
                            .eq("status", "approved")
                            .maybeSingle();
                          const mc = (product as Record<string, unknown> | null)?.monitoring_connectivity ?? null;
                          const editResult: ComponentResult = {
                            id: inv.id, brand: inv.brand, model_name: inv.model,
                            category: inv.hasCharger ? "inverter_charger" : "inverter",
                            capabilities: inv.hasCharger ? ["ac_inversion", "ac_charging"] : ["ac_inversion"],
                            continuous_watts: inv.continuousW, peak_watts: inv.surgeW, voltage_v: inv.nominalVoltage,
                            max_charge_current_a: inv.chargerMaxA, hasDongle: inv.hasDongle,
                            monitoring_connectivity: mc as import("@/lib/atomicComponents").MonitoringConnectivity | null,
                            monitoringConnectivity: mc as import("@/lib/atomicComponents").MonitoringConnectivity | null,
                            specs: [], ecosystemWarnings: [],
                          } as ComponentResult;
                          setAiEditItem(editResult); setAiEditOpen(true);
                        })();
                      }}
                      className="w-6 h-6 flex items-center justify-center rounded cursor-pointer flex-shrink-0"
                      style={{ color: "var(--color-ink-faint)" }} title="Edit inverter"
                    >
                      <i className="ri-pencil-line text-[10px]" />
                    </button>
                    <DeleteButton onConfirm={() => { void handleAtomicUpdate({ ...ai, inverters: ai.inverters.filter((i) => i.id !== inv.id) }); }} />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ── Battery ── */}
          {ai.batteries.length > 0 && (
            <div>
              <div className="px-4 py-2 flex items-center gap-2" style={{ background: "color-mix(in srgb, var(--color-success) 5%, var(--color-surface))" }}>
                <i className="ri-battery-2-charge-line text-[10px]" style={{ color: "var(--color-success)" }} />
                <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Battery</span>
              </div>
              <div className="divide-y" style={{ borderColor: "var(--color-border-light)" }}>
                {ai.batteries.map((bat) => (
                  <div key={bat.id} className="flex items-center gap-3 px-4 py-3">
                    <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-success) 10%, var(--color-surface))" }}>
                      <i className="ri-battery-2-charge-line text-sm" style={{ color: "var(--color-success)" }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold flex items-center gap-1.5 flex-wrap" style={{ color: "var(--color-ink)" }}>
                        {bat.qty}x {bat.brand} {bat.model}
                        {bat.sku && <span className="text-[9px] font-mono px-1.5 py-0.5 rounded font-bold" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-faint)" }}>{bat.sku}</span>}
                        {bat.monitoringConnectivity?.builtInBluetooth && (
                          <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full flex items-center gap-0.5 whitespace-nowrap" style={{ background: "color-mix(in srgb, var(--color-success) 10%, var(--color-surface))", color: "var(--color-success)", border: "1px solid color-mix(in srgb, var(--color-success) 25%, var(--color-border))" }}>
                            <i className="ri-bluetooth-line text-[7px]" />BT built-in
                          </span>
                        )}
                      </p>
                      <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                        {bat.nominalAh}Ah · {bat.chemistry.toUpperCase()} · {bat.nominalVoltage}V · {Math.round(batteryUsableWh(bat))}Wh usable
                      </p>
                    </div>
                    <button
                      onClick={() => {
                        const editResult: ComponentResult = {
                          id: bat.id, brand: bat.brand, model_name: bat.model, category: "battery",
                          capabilities: ["battery_storage"], capacity_ah: bat.nominalAh, voltage_v: bat.nominalVoltage,
                          chemistry: bat.chemistry, batteryChemistry: bat.chemistry,
                          tempBehavior: bat.bmsLogic?.hasSelfHeating ? "self_heating" : "standard",
                          userQty: bat.qty, seriesCount: bat.seriesCount, parallelCount: bat.parallelCount,
                          max_charge_current_a: bat.maxChargeA, max_discharge_current_a: bat.maxDischargeA,
                          wiring: bat.wiring, specs: [], ecosystemWarnings: [],
                        } as ComponentResult;
                        setAiEditItem(editResult); setAiEditOpen(true);
                      }}
                      className="w-6 h-6 flex items-center justify-center rounded cursor-pointer flex-shrink-0"
                      style={{ color: "var(--color-ink-faint)" }} title="Edit battery"
                    >
                      <i className="ri-pencil-line text-[10px]" />
                    </button>
                    <DeleteButton onConfirm={() => { void handleAtomicUpdate({ ...ai, batteries: ai.batteries.filter((b) => b.id !== bat.id) }); }} />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ── Charging (controllers + solar arrays + DC-DC) ── */}
          {(ai.chargeControllers.length > 0 || ai.solarArrays.length > 0 || ai.dcdcChargers.length > 0) && (
            <div>
              <div className="px-4 py-2 flex items-center gap-2" style={{ background: "color-mix(in srgb, var(--color-learn) 5%, var(--color-surface))" }}>
                <i className="ri-cpu-line text-[10px]" style={{ color: "var(--color-learn)" }} />
                <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Charging</span>
              </div>
              <div className="divide-y" style={{ borderColor: "var(--color-border-light)" }}>
                {ai.chargeControllers.map((ctrl) => {
                  // Use union of linkedMpptId (from array side) and sourceSolarArrayIds (from controller side)
                  const linkedArrays = ai.solarArrays.filter((a) =>
                    a.linkedMpptId === ctrl.id || ctrl.sourceSolarArrayIds.includes(a.id)
                  );
                  return (
                    <div key={ctrl.id}>
                      <div className="flex items-center gap-3 px-4 py-3">
                        <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-learn) 10%, var(--color-surface))" }}>
                          <i className="ri-cpu-line text-sm" style={{ color: "var(--color-learn)" }} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <p className="text-xs font-bold flex items-center gap-1.5 flex-wrap" style={{ color: "var(--color-ink)" }}>{ctrl.brand} {ctrl.model}{ctrl.sku && <span className="text-[9px] font-mono px-1.5 py-0.5 rounded font-bold" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-faint)" }}>{ctrl.sku}</span>}</p>
                            {/* Show "no panels" badge when MPPT controller has no linked solar arrays */}
                            {(ctrl.controllerType?.includes("mppt") || ctrl.controllerType === null || ctrl.controllerType === undefined) &&
                              linkedArrays.length === 0 && (
                              <span
                                className="text-[8px] font-bold px-1.5 py-0.5 rounded-full"
                                style={{ background: "color-mix(in srgb, var(--color-warning) 10%, var(--color-surface))", color: "var(--color-warning)", border: "1px solid color-mix(in srgb, var(--color-warning) 25%, var(--color-border))" }}
                              >
                                no panels
                              </span>
                            )}
                          </div>
                          <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                            {ctrl.controllerType?.toUpperCase().replace(/_/g, "-") ?? "MPPT"} · {ctrl.maxChargeA}A max
                            {linkedArrays.length > 0 ? ` · ${linkedArrays.length} array${linkedArrays.length !== 1 ? "s" : ""} linked` : ""}
                          </p>
                        </div>
                        <button
                          onClick={() => {
                            void (async () => {
                              const { data: product } = await supabase
                                .from("products")
                                .select("monitoring_connectivity, controller_type")
                                .eq("brand", ctrl.brand).eq("model_name", ctrl.model).eq("status", "approved").maybeSingle();
                              const mc = (product as Record<string, unknown> | null)?.monitoring_connectivity ?? null;
                              const editResult: ComponentResult = {
                                id: ctrl.id, brand: ctrl.brand, model_name: ctrl.model,
                                category: ctrl.controllerType === "mppt_dcdc" ? "dc_dc_charger" : "mppt_charger",
                                capabilities: ctrl.controllerType === "mppt_dcdc" ? ["mppt_charging", "dc_dc_charging"] : ["mppt_charging"],
                                mppt_charge_current_a: ctrl.mpptOnlyChargeA ?? ctrl.maxChargeA, output_current_a: ctrl.maxChargeA,
                                max_pv_voltage_v: ctrl.maxPvVoltage, max_pv_input_watts: ctrl.maxPvWatts,
                                // Union of both link fields — heals any drift between the two
                                sourceSolarArrayIds: [
                                  ...new Set([
                                    ...ai.solarArrays.filter((a) => a.linkedMpptId === ctrl.id).map((a) => a.id),
                                    ...ctrl.sourceSolarArrayIds,
                                  ])
                                ],
                                arrayConnectionTopology: ctrl.arrayConnectionTopology,
                                hasDongle: ctrl.hasDongle ?? false, lowSolarShutdownA: ctrl.lowSolarShutdownA ?? 7,
                                monitoring_connectivity: mc as import("@/lib/atomicComponents").MonitoringConnectivity | null,
                                monitoringConnectivity: mc as import("@/lib/atomicComponents").MonitoringConnectivity | null,
                                specs: [], ecosystemWarnings: [],
                              } as ComponentResult;
                              setAiEditItem(editResult); setAiEditOpen(true);
                            })();
                          }}
                          className="w-6 h-6 flex items-center justify-center rounded cursor-pointer flex-shrink-0"
                          style={{ color: "var(--color-ink-faint)" }} title="Edit charge controller"
                        >
                          <i className="ri-pencil-line text-[10px]" />
                        </button>
                        <DeleteButton onConfirm={() => {
                          void handleAtomicUpdate({
                            ...ai, chargeControllers: ai.chargeControllers.filter((c) => c.id !== ctrl.id),
                            // Unlink all arrays that referenced this controller via either field
                            solarArrays: ai.solarArrays.map((a) =>
                              a.linkedMpptId === ctrl.id || ctrl.sourceSolarArrayIds.includes(a.id)
                                ? { ...a, linkedMpptId: undefined }
                                : a
                            ),
                          });
                        }} />
                      </div>
                      {linkedArrays.map((arr) => (
                        <div key={arr.id} className="flex items-center gap-3 pl-10 pr-4 py-2" style={{ background: "color-mix(in srgb, var(--color-build) 4%, var(--color-surface))", borderTop: "1px solid color-mix(in srgb, var(--color-border) 50%, transparent)" }}>
                          <div className="w-2 h-2 flex-shrink-0" style={{ borderLeft: "2px solid color-mix(in srgb, var(--color-build) 40%, var(--color-border))", borderBottom: "2px solid color-mix(in srgb, var(--color-build) 40%, var(--color-border))", borderBottomLeftRadius: "3px", marginLeft: "2px" }} />
                          <div className="w-6 h-6 flex items-center justify-center rounded-md flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-build) 12%, var(--color-surface))" }}>
                            <i className="ri-sun-line text-[10px]" style={{ color: "var(--color-build)" }} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-[11px] font-semibold flex items-center gap-1.5 flex-wrap" style={{ color: "var(--color-ink)" }}>
                              {arr.name && arr.name !== `${arr.brand} ${arr.model}` ? arr.name : `${arr.qty}x ${arr.brand} ${arr.model}`}{arr.sku && <span className="text-[8px] font-mono px-1.5 py-0.5 rounded font-bold" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-faint)" }}>{arr.sku}</span>}<span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full flex items-center gap-0.5 whitespace-nowrap" style={{ background: "color-mix(in srgb, var(--color-learn) 10%, var(--color-surface))", color: "var(--color-learn)", border: "1px solid color-mix(in srgb, var(--color-learn) 25%, var(--color-border))" }}><i className="ri-arrow-right-line text-[7px]" />{ctrl.brand} {ctrl.model}</span>
                            </p>
                            <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
                              {arr.wattsPerPanel}W × {arr.qty} = {arr.qty * arr.wattsPerPanel}W · {arr.seriesCount}S×{arr.parallelCount}P{arr.mountType ? ` · ${(()=>{const m:Record<string,string>={['blanket-ground']:'solar blanket · ground',['blanket-propped']:'solar blanket · propped',['portable-ground']:'portable · ground',['flush-bonded']:'roof fixed',['flush-minimal-gap']:'roof fixed',['standoff-brackets']:'standoff brackets',['tilt-rack']:'tilt rack',['elevated-bimini']:'bimini mount'};return m[arr.mountType!]||arr.mountType;})()}` : arr.mounting ? ` · ${arr.mounting.replace(/_/g, " ")}` : ""}
                            </p>
                          </div>
                          <button
                            onClick={() => {
                              const arrResult: ComponentResult = {
                                id: arr.id, brand: arr.brand, model_name: arr.model, category: "solar_panel",
                                capabilities: ["solar_generation"], watt_peak_wp: arr.wattsPerPanel,
                                voc_v: arr.voc ?? null, isc_a: arr.isc ?? null, vmp_v: arr.vmp ?? null, imp_a: arr.imp ?? null,
                                userQty: arr.qty, seriesCount: arr.seriesCount, parallelCount: arr.parallelCount,
                                mounting: arr.mounting, mountType: arr.mountType ?? null,
                                tiltAngle: arr.tiltAngle, azimuth: arr.azimuth,
                                linkedMpptId: arr.linkedMpptId, specs: [], ecosystemWarnings: [],
                                // Pass full array config so SolarArrayConfigPanel initializes correctly
                                _configuredSolarArray: arr,
                              } as ComponentResult;
                              setAiEditItem(arrResult); setAiEditOpen(true);
                            }}
                            className="w-5 h-5 flex items-center justify-center rounded cursor-pointer flex-shrink-0"
                            style={{ color: "var(--color-ink-faint)" }} title="Edit solar array"
                          >
                            <i className="ri-pencil-line text-[9px]" />
                          </button>
                          <DeleteButton onConfirm={() => {
                            void handleAtomicUpdate({
                              ...ai, solarArrays: ai.solarArrays.filter((a) => a.id !== arr.id),
                              chargeControllers: ai.chargeControllers.map((c) => ({ ...c, sourceSolarArrayIds: c.sourceSolarArrayIds.filter((sid) => sid !== arr.id) })),
                            });
                          }} />
                        </div>
                      ))}
                      {/* Visual connector gap — MPPT controller with zero linked arrays */}
                      {(ctrl.controllerType?.includes("mppt") || ctrl.controllerType === null || ctrl.controllerType === undefined) && linkedArrays.length === 0 && (
                        <div className="flex items-center gap-3 pl-10 pr-4 py-3" style={{ background: "color-mix(in srgb, var(--color-warning) 3%, var(--color-surface))" }}>
                          <div className="w-2 h-4 flex-shrink-0" style={{ borderLeft: "2px dashed color-mix(in srgb, var(--color-warning) 35%, var(--color-border))", borderBottom: "2px dashed color-mix(in srgb, var(--color-warning) 35%, var(--color-border))", borderBottomLeftRadius: "3px", marginLeft: "2px" }} />
                          <div className="w-6 h-6 flex items-center justify-center rounded-md flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-warning) 8%, var(--color-surface))" }}>
                            <i className="ri-plug-line text-[10px]" style={{ color: "var(--color-warning)" }} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-[10px] font-semibold" style={{ color: "var(--color-warning)" }}>
                              <i className="ri-error-warning-line text-[9px] mr-1" />
                              No solar array connected — add panels to use this controller's PV input
                            </p>
                          </div>

                        </div>
                      )}
                    </div>
                  );
                })}

                {ai.solarArrays.filter((a) => !ai.chargeControllers.some((c) => c.sourceSolarArrayIds.includes(a.id) || a.linkedMpptId === c.id)).map((arr) => (
                  <div key={arr.id} className="flex items-center gap-3 px-4 py-3">
                    <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-build) 10%, var(--color-surface))" }}>
                      <i className="ri-sun-line text-sm" style={{ color: "var(--color-build)" }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="text-xs font-bold flex items-center gap-1.5 flex-wrap" style={{ color: "var(--color-ink)" }}>{arr.qty}x {arr.brand} {arr.model}{arr.sku && <span className="text-[9px] font-mono px-1.5 py-0.5 rounded font-bold" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-faint)" }}>{arr.sku}</span>}</p>
                        <span
                          className="text-[8px] font-bold px-1.5 py-0.5 rounded-full"
                          style={{ background: "color-mix(in srgb, var(--color-warning) 10%, var(--color-surface))", color: "var(--color-warning)", border: "1px solid color-mix(in srgb, var(--color-warning) 25%, var(--color-border))" }}
                        >no controller</span>
                      </div>
                      <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{arr.wattsPerPanel}W each · {arr.qty * arr.wattsPerPanel}W total{arr.mountType ? ` · ${(()=>{const m:Record<string,string>={['blanket-ground']:'solar blanket · ground',['blanket-propped']:'solar blanket · propped',['portable-ground']:'portable · ground',['flush-bonded']:'roof fixed',['flush-minimal-gap']:'roof fixed',['standoff-brackets']:'standoff brackets',['tilt-rack']:'tilt rack',['elevated-bimini']:'bimini mount'};return m[arr.mountType!]||arr.mountType;})()}` : arr.mounting ? ` · ${arr.mounting.replace(/_/g, " ")}` : ""}</p>
                    </div>
                    <button
                      onClick={() => {
                        const arrResult: ComponentResult = {
                          id: arr.id, brand: arr.brand, model_name: arr.model, category: "solar_panel",
                          capabilities: ["solar_generation"], watt_peak_wp: arr.wattsPerPanel,
                          voc_v: arr.voc ?? null, isc_a: arr.isc ?? null, vmp_v: arr.vmp ?? null, imp_a: arr.imp ?? null,
                          userQty: arr.qty, seriesCount: arr.seriesCount, parallelCount: arr.parallelCount,
                          mounting: arr.mounting, mountType: arr.mountType ?? null,
                          tiltAngle: arr.tiltAngle, azimuth: arr.azimuth,
                          linkedMpptId: arr.linkedMpptId, specs: [], ecosystemWarnings: [],
                          // Pass full array config so SolarArrayConfigPanel initializes correctly
                          _configuredSolarArray: arr,
                        } as ComponentResult;
                        setAiEditItem(arrResult); setAiEditOpen(true);
                      }}
                      className="w-6 h-6 flex items-center justify-center rounded cursor-pointer flex-shrink-0"
                      style={{ color: "var(--color-ink-faint)" }} title="Edit solar array"
                    >
                      <i className="ri-pencil-line text-[10px]" />
                    </button>
                    <DeleteButton onConfirm={() => { void handleAtomicUpdate({ ...ai, solarArrays: ai.solarArrays.filter((a) => a.id !== arr.id) }); }} />
                  </div>
                ))}

                {ai.dcdcChargers.map((dcdc) => (
                  <div key={dcdc.id} className="flex items-center gap-3 px-4 py-3">
                    <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-travel) 10%, var(--color-surface))" }}>
                      <i className="ri-car-line text-sm" style={{ color: "var(--color-travel)" }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold flex items-center gap-1.5 flex-wrap" style={{ color: "var(--color-ink)" }}>{dcdc.brand} {dcdc.model}{dcdc.sku && <span className="text-[9px] font-mono px-1.5 py-0.5 rounded font-bold" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-faint)" }}>{dcdc.sku}</span>}</p>
                      <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                        {dcdc.outputA}A output{dcdc.supportsSmartAlternator ? " · smart alternator" : ""}
                      </p>
                    </div>
                    <button
                      onClick={() => {
                        void (async () => {
                          const { data: product } = await supabase
                            .from("products").select("monitoring_connectivity, controller_type")
                            .eq("brand", dcdc.brand).eq("model_name", dcdc.model).eq("status", "approved").maybeSingle();
                          const mc = (product as Record<string, unknown> | null)?.monitoring_connectivity ?? null;
                          const editResult: ComponentResult = {
                            id: dcdc.id, brand: dcdc.brand, model_name: dcdc.model, category: "dc_dc_charger",
                            capabilities: dcdc.isDualMpptDcdc ? ["mppt_charging", "dc_dc_charging"] : ["dc_dc_charging"],
                            output_current_a: dcdc.outputA, smart_alternator_compatible: dcdc.supportsSmartAlternator,
                            hasDongle: dcdc.hasDongle ?? false,
                            monitoring_connectivity: mc as import("@/lib/atomicComponents").MonitoringConnectivity | null,
                            monitoringConnectivity: mc as import("@/lib/atomicComponents").MonitoringConnectivity | null,
                            specs: [], ecosystemWarnings: [],
                          } as ComponentResult;
                          setAiEditItem(editResult); setAiEditOpen(true);
                        })();
                      }}
                      className="w-6 h-6 flex items-center justify-center rounded cursor-pointer flex-shrink-0"
                      style={{ color: "var(--color-ink-faint)" }} title="Edit DC-DC charger"
                    >
                      <i className="ri-pencil-line text-[10px]" />
                    </button>
                    <DeleteButton onConfirm={() => { void handleAtomicUpdate({ ...ai, dcdcChargers: ai.dcdcChargers.filter((d) => d.id !== dcdc.id) }); }} />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ── All-in-one ── */}
          {(ai.integratedSystems?.length ?? 0) > 0 && (
            <div>
              <div className="px-4 py-2 flex items-center gap-2" style={{ background: "color-mix(in srgb, var(--color-build) 5%, var(--color-surface))" }}>
                <i className="ri-battery-charge-line text-[10px]" style={{ color: "var(--color-build)" }} />
                <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>All-in-one</span>
              </div>
              <div className="divide-y" style={{ borderColor: "var(--color-border-light)" }}>
                {ai.integratedSystems?.map((integ) => (
                  <div key={integ.id} className="flex items-center gap-3 px-4 py-3">
                    <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-build) 10%, var(--color-surface))" }}>
                      <i className="ri-battery-charge-line text-sm" style={{ color: "var(--color-build)" }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{integ.brand} {integ.model}</p>
                      <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                        {integ.batteryCapacityWh}Wh · {integ.inverterW}W inverter · {integ.solarInputW}W solar input
                      </p>
                    </div>
                    <button
                      onClick={() => {
                        const editResult: ComponentResult = {
                          id: integ.id, brand: integ.brand, model_name: integ.model, category: "power_hub",
                          capabilities: ["portable_power_station", "ac_inversion", "battery_storage"],
                          continuous_watts: integ.inverterW, specs: [], ecosystemWarnings: [],
                        } as ComponentResult;
                        setAiEditItem(editResult); setAiEditOpen(true);
                      }}
                      className="w-6 h-6 flex items-center justify-center rounded cursor-pointer flex-shrink-0"
                      style={{ color: "var(--color-ink-faint)" }} title="Edit integrated system"
                    >
                      <i className="ri-pencil-line text-[10px]" />
                    </button>
                    <DeleteButton onConfirm={() => { void handleAtomicUpdate({ ...ai, integratedSystems: (ai.integratedSystems ?? []).filter((i) => i.id !== integ.id) }); }} />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ── Monitoring ── */}
          {(ai.monitoringDevices ?? []).length > 0 && (
            <div>
              <div className="px-4 py-2 flex items-center gap-2" style={{ background: "color-mix(in srgb, var(--color-learn) 5%, var(--color-surface))" }}>
                <i className="ri-dashboard-line text-[10px]" style={{ color: "var(--color-learn)" }} />
                <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Monitoring</span>
              </div>
              <div className="divide-y" style={{ borderColor: "var(--color-border-light)" }}>
                {/* All monitoring devices flat — system monitor (ONE Core) first, then others */}
                {[...(ai.monitoringDevices ?? [])]
                  .sort((a, b) => {
                    const aScore = a.deviceType === "system_monitor" ? 0 : a.deviceType === "shunt" ? 1 : 2;
                    const bScore = b.deviceType === "system_monitor" ? 0 : b.deviceType === "shunt" ? 1 : 2;
                    return aScore - bScore;
                  })
                  .map((mon) => {
                    const linkedBatIds = mon.sourceBatteryIds ?? [];
                    // If there is exactly one battery and no explicit links on either side,
                    // auto-assume all monitors are monitoring that battery (common for imported devices)
                    const hasExplicitLink = linkedBatIds.length > 0 ||
                      ai.batteries.some((b) => (b.sourceMonitoringDeviceIds ?? []).includes(mon.id));
                    const linkedBatteries = ai.batteries.filter((b) =>
                      linkedBatIds.includes(b.id) ||
                      (b.sourceMonitoringDeviceIds ?? []).includes(mon.id) ||
                      (!hasExplicitLink && ai.batteries.length === 1)
                    );
                    return (
                      <div key={mon.id} className="flex items-center gap-3 px-4 py-3">
                        <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-learn) 10%, var(--color-surface))" }}>
                          <i className="ri-dashboard-line text-sm" style={{ color: "var(--color-learn)" }} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <p className="text-xs font-bold flex items-center gap-1.5 flex-wrap" style={{ color: "var(--color-ink)" }}>
                              {mon.brand} {mon.model}
                              {mon.sku && <span className="text-[9px] font-mono px-1.5 py-0.5 rounded font-bold" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-faint)" }}>{mon.sku}</span>}
                            </p>
                            {linkedBatteries.length === 0 && (
                              <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-warning) 10%, var(--color-surface))", color: "var(--color-warning)", border: "1px solid color-mix(in srgb, var(--color-warning) 25%, var(--color-border))" }}>no battery</span>
                            )}
                            {linkedBatteries.map((bat) => (
                              <span key={bat.id} className="text-[8px] font-bold px-1.5 py-0.5 rounded-full flex items-center gap-0.5 whitespace-nowrap" style={{ background: "color-mix(in srgb, var(--color-success) 10%, var(--color-surface))", color: "var(--color-success)", border: "1px solid color-mix(in srgb, var(--color-success) 25%, var(--color-border))" }}>
                                <i className="ri-arrow-right-line text-[7px]" />{bat.qty}x {bat.brand} {bat.model}
                              </span>
                            ))}
                          </div>
                          <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                            {mon.deviceType === "shunt" ? "Shunt monitor" : mon.deviceType === "system_monitor" ? "System monitor" : "Battery monitor"}
                            {mon.hasBluetooth ? " · Bluetooth" : ""}{mon.hasWifi ? " · WiFi" : ""}{mon.shuntA ? ` · ${mon.shuntA}A shunt` : ""}
                          </p>
                        </div>
                        <button
                          onClick={() => {
                            const editResult: ComponentResult = {
                              id: mon.id, brand: mon.brand, model_name: mon.model, category: "monitoring",
                              capabilities: mon.deviceType === "shunt" ? ["monitoring", "shunt"] : ["monitoring"],
                              monitoring_connectivity: mon.connectivity ?? null, monitoringConnectivity: mon.connectivity ?? null,
                              sourceBatteryIds: mon.sourceBatteryIds,
                              specs: [], ecosystemWarnings: [],
                            } as ComponentResult;
                            setAiEditItem(editResult); setAiEditOpen(true);
                          }}
                          className="w-6 h-6 flex items-center justify-center rounded cursor-pointer flex-shrink-0"
                          style={{ color: "var(--color-ink-faint)" }} title="Edit monitoring device"
                        >
                          <i className="ri-pencil-line text-[10px]" />
                        </button>
                        <DeleteButton onConfirm={() => {
                          const updatedBatteries = ai.batteries.map((b) => ({ ...b, sourceMonitoringDeviceIds: (b.sourceMonitoringDeviceIds ?? []).filter((mid) => mid !== mon.id) }));
                          void handleAtomicUpdate({ ...ai, monitoringDevices: (ai.monitoringDevices ?? []).filter((m) => m.id !== mon.id), batteries: updatedBatteries });
                        }} />
                      </div>
                    );
                  })}
              </div>
            </div>
          )}

          {/* Batteries WITHOUT monitoring — nudge shown below monitoring section */}
          {ai.batteries.filter((bat) => {
            const linked = (ai.monitoringDevices ?? []).filter((m) => (m.sourceBatteryIds ?? []).includes(bat.id) || (bat.sourceMonitoringDeviceIds ?? []).includes(m.id));
            return linked.length === 0;
          }).length > 0 && (ai.monitoringDevices ?? []).length > 0 && (
            <div>
              <div className="px-4 py-2 flex items-center gap-2" style={{ background: "color-mix(in srgb, var(--color-warning) 3%, var(--color-surface))", borderTop: "1px solid var(--color-border-light)" }}>
                <i className="ri-alert-line text-[10px]" style={{ color: "var(--color-warning)" }} />
                <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>
                  {ai.batteries.filter((bat) => {
                    const linked = (ai.monitoringDevices ?? []).filter((m) => (m.sourceBatteryIds ?? []).includes(bat.id) || (bat.sourceMonitoringDeviceIds ?? []).includes(m.id));
                    return linked.length === 0;
                  }).length} battery(s) not monitored
                </span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* AI Component Picker in EDIT mode — dark header, skips persona, goes straight to config */}
      {aiEditOpen && aiEditItem && (
        <AIComponentPicker
          system={system}
          locationProfile={locationProfile}
          editItem={aiEditItem}
          onClose={() => { setAiEditOpen(false); setAiEditItem(null); }}
          onSystemChanged={onSystemChanged}
          onSelectComponent={(item) => {
            handleUpdateComponentInInventory(item, aiEditItem.id);
            setAiEditOpen(false);
            setAiEditItem(null);
            onSystemChanged();
          }}
          availableMpptList={availableMpptListForSolar}
          regionCode={regionCode}
        />
      )}

      {/* AI Component Picker — persona-aware assistant */}
      {aiPickerOpen && (
        <AIComponentPicker
          system={system}
          locationProfile={locationProfile}
          dailyWh={dailyWh}
          sunHours={sunHours}
          concurrentPeakW={concurrentPeakW}
          acConcurrentPeakW={acConcurrentPeakW}
          batteryAh={sizingBatteryAh}
          solarW={sizingSolarW}
          inverterW={sizingInverterW}
          mpptA={sizingMpptA}
          onClose={() => setAiPickerOpen(false)}
          onSystemChanged={onSystemChanged}
          onSelectComponent={(item) => {
            void writeComponentSelection(item);
            addComponentToInventory(item);
            setAiPickerOpen(false);
          }}
          onAddComponentsBatch={(items) => {
            items.forEach((item) => void writeComponentSelection(item));
            addComponentsBatch(items);
            setAiPickerOpen(false);
          }}
          preferredBrands={savedBrands}
          onAskWattToBuild={() => setAiBuilderOpen(true)}
          regionCode={regionCode}
        />
      )}

      {/* AI Component Builder — conversational "build my system" */}
      {aiBuilderOpen && (
        <AIComponentBuilder
          system={system}
          locationProfile={locationProfile}
          dailyWh={dailyWh}
          sunHours={sunHours}
          peakLoadW={concurrentPeakW && concurrentPeakW > 0 ? concurrentPeakW : peakLoadW}
          onClose={() => setAiBuilderOpen(false)}
        />
      )}

      {/* AI Component Picker for search results — opens product directly in config panel */}
      {aiSearchOpen && aiSearchItem && (
        <AIComponentPicker
          system={system}
          locationProfile={locationProfile}
          editItem={aiSearchItem}
          isQuickAdd={true}
          onClose={() => { setAiSearchOpen(false); setAiSearchItem(null); }}
          onSystemChanged={onSystemChanged}
          onSelectComponent={(item) => {
            void writeComponentSelection(item);
            addComponentToInventory(item);
            setAiSearchOpen(false);
            setAiSearchItem(null);
          }}
          availableMpptList={availableMpptListForSolar}
          regionCode={regionCode}
        />
      )}

      {/* Solar config modal */}
      {configuringArray && (
        <SolarConfigModal
          array={configuringArray} systemVoltage={voltage} locationProfile={locationProfile}
          currentForecastTempC={currentForecastTempC}
          batteryAhTotal={ai.batteries.reduce((sum, b) => sum + b.nominalAh * b.parallelCount, 0) || null}
          dailyLoadKwh={null} forecastYieldKwh={null}
          activeSystemId={system.id} activeSystemName={system.name}
          selectedSeasons={(system as Record<string, unknown>).selectedSeasons as string[] | undefined}
          onSave={handleSaveArrayConfig} onClose={() => setConfiguringArrayId(null)}
          availableMpptList={availableMpptListForSolar}
        />
      )}

      {hasAny ? (
        <AskWattTabSection
          system={system}
          contextLabel="Ask Watt about your components"
          prompts={[
            { icon: "ri-cpu-line", label: "Are my components matched?", question: "Are my {name}'s components correctly matched? Check for compatibility issues." },
            { icon: "ri-alert-line", label: "Weakest link?", question: "What's the weakest link in my {name}'s electrical system and what should I upgrade first?" },
            { icon: "ri-sun-line", label: "Upgrade charge controller?", question: "Should I upgrade the charge controller on my {name} for better solar performance?" },
            { icon: "ri-add-circle-line", label: "What to add next?", question: "What component should I add next to improve my {name}'s reliability?" },
          ]}
        />
      ) : (
        <>
          <ScratchBuildAdvisor
            system={system}
            locationProfile={locationProfile}
            dailyWh={dailyWh}
            sunHours={sunHours}
            peakLoadW={peakLoadW}
            dcWh={dcWh}
            acWh={acWh}
            concurrentPeakW={concurrentPeakW}
            acConcurrentPeakW={acConcurrentPeakW}
            acUnscheduledPeakW={acUnscheduledPeakW}
            acCount={acCount}
          />
          <div className="mt-5">
            <AskWattTabSection
              system={system}
              contextLabel="Ask Watt about your components"
              prompts={[
                { icon: "ri-robot-2-line", label: "What should I add?", question: "What are the most important components to add first for my {name}?" },
                { icon: "ri-lightbulb-line", label: "System design help?", question: "How should I design my {name}'s electrical system from scratch?" },
                { icon: "ri-price-tag-3-line", label: "Budget-friendly build?", question: "What's the most cost-effective component setup for my {name}?" },
                { icon: "ri-shield-check-line", label: "Safety first?", question: "What safety components and protections does my {name} need?" },
              ]}
            />
          </div>
        </>
      )}
      </RigTabShell>

      <PageHelpDrawer open={helpOpen} onClose={() => setHelpOpen(false)} content={helpContent} />
    </>
  );
}