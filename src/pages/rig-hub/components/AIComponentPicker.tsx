import { useState, useEffect, useMemo, useCallback } from "react";
import { safeInventory, type AtomicSolarArray, type AtomicBattery, inventoryPeakInverterW } from "@/lib/atomicComponents";
import { isVoltageCompatible } from "@/lib/voltageFilter";
import { useBrandPreferences } from "@/hooks/useBrandPreferences";
import Portal from "@/components/base/Portal";
import { supabase } from "@/lib/supabase";
import { fetchAllProducts } from "@/lib/fetchAllProducts";
import ReportSpecIssue from "@/components/feature/picker/ReportSpecIssue";
import { type ComponentResult } from "@/hooks/useComponentSearch";
import { type ProductCapability } from "@/lib/productCapabilities";
import { resultToAtomic } from "@/components/feature/wizard/wiring/utils";
import SolarArrayConfigPanel from "@/components/feature/wizard/wiring/SolarArrayConfigPanel";
import BatteryConfigPanel from "@/components/feature/wizard/wiring/BatteryConfigPanel";
import CapabilityConfigPanel from "@/components/feature/picker/CapabilityConfigPanel";
import MonitoringImportStep from "./MonitoringImportStep";

type Persona = "sizing" | "know_what" | "own_gear";

interface InlineCategory {
  capability: ProductCapability | "portable_power_station" | "monitoring";
  title: string;
  icon: string;
  color: string;
  categories: string[];
  recommendedSize?: number;
  recommendedUnit?: string;
  recommendedLabel?: string;
}

interface SizingTarget {
  batteryAh: number | null;
  solarW: number | null;
  inverterW: number | null;
  mpptA: number | null;
  autonomyDays: number;
  dailyWh: number;
  sunHours: number;
  voltage: number;
  derivation: string;
}

interface DbBattery {
  id: string;
  brand: string;
  model_name: string;
  capacity_ah: number;
  voltage_v: number;
  chemistry: string;
}

interface DbPanel {
  id: string;
  brand: string;
  model_name: string;
  watt_peak_wp: number;
  voltage_v: number;
}

type ReviewData =
  | { type: "battery"; data: { battery: AtomicBattery; richConfigItem: ComponentResult } }
  | { type: "solar"; data: { array: AtomicSolarArray; richConfigItem: ComponentResult } }
  | { type: "other"; data: { item: ComponentResult } };

export interface Props {
  system: Record<string, unknown>;
  locationProfile?: Record<string, unknown> | null;
  dailyWh?: number;
  sunHours?: number;
  concurrentPeakW?: number;
  acConcurrentPeakW?: number;
  batteryAh?: number | null;
  solarW?: number | null;
  inverterW?: number | null;
  mpptA?: number | null;
  onClose: () => void;
  onSystemChanged?: (updated: Record<string, unknown>) => void;
  onSelectComponent?: (item: ComponentResult) => void;
  /** Batch add — used by monitoring import to add all items atomically */
  onAddComponentsBatch?: (items: ComponentResult[]) => void;
  onAskWattToBuild?: () => void;
  preferredBrands?: string[];
  /** When set, skip persona/brand steps and go straight to the config panel for this item */
  editItem?: ComponentResult | null;
  /** Rig region (AU, US, EU, etc.) — hides region-specific SKUs that don't match */
  regionCode?: string | null;
  /** When true, skip persona/brand and treat this as a quick add from search — uses simplified config */
  isQuickAdd?: boolean;
}

// ── Sort helpers ──────────────────────────────────────────────────────────
type SortKey = "watts_desc" | "watts_asc" | "ah_desc" | "ah_asc" | "amps_desc" | "amps_asc" | "cycles_desc" | "cycles_asc" | "default";

function getSortOptions(cat: InlineCategory): Array<{ key: SortKey; label: string }> {
  const isBat = cat.categories.includes("battery");
  const isInv = cat.categories.includes("inverter") || cat.categories.includes("inverter_charger");
  const isSolar = cat.categories.includes("solar_panel");
  const isCharger = cat.categories.some((c) => ["mppt_charger","dc_dc_charger","charge_controller","ac_charger","shore_power"].includes(c));
  if (isBat) return [{ key: "ah_desc", label: "Biggest first" },{ key: "ah_asc", label: "Smallest first" },{ key: "amps_desc", label: "Highest discharge" },{ key: "cycles_desc", label: "Longest cycle life" },{ key: "cycles_asc", label: "Shortest cycle life" }];
  if (isInv) return [{ key: "watts_desc", label: "Most powerful" },{ key: "watts_asc", label: "Smallest first" }];
  if (isSolar) return [{ key: "watts_desc", label: "Most powerful" },{ key: "watts_asc", label: "Smallest first" }];
  if (isCharger) return [{ key: "amps_desc", label: "Highest amps" },{ key: "amps_asc", label: "Lowest amps" }];
  return [];
}

function parseCycleLifeMax(cl: string | null | undefined): number {
  if (!cl) return 0;
  const nums = cl.match(/\d[\d,]*\d/g);
  if (!nums || nums.length === 0) return 0;
  return Math.max(...nums.map((n) => parseInt(n.replace(/,/g, ""), 10)));
}

function sortProducts(products: ComponentResult[], sortKey: SortKey): ComponentResult[] {
  const arr = [...products];
  switch (sortKey) {
    case "ah_desc": return arr.sort((a, b) => (b.capacity_ah ?? 0) - (a.capacity_ah ?? 0));
    case "ah_asc":  return arr.sort((a, b) => (a.capacity_ah ?? 0) - (b.capacity_ah ?? 0));
    case "watts_desc": return arr.sort((a, b) => (b.continuous_watts ?? b.watt_peak_wp ?? 0) - (a.continuous_watts ?? a.watt_peak_wp ?? 0));
    case "watts_asc":  return arr.sort((a, b) => (a.continuous_watts ?? a.watt_peak_wp ?? 0) - (b.continuous_watts ?? b.watt_peak_wp ?? 0));
    case "amps_desc": return arr.sort((a, b) => (b.max_discharge_current_a ?? b.mppt_charge_current_a ?? b.output_current_a ?? 0) - (a.max_discharge_current_a ?? a.mppt_charge_current_a ?? a.output_current_a ?? 0));
    case "amps_asc":  return arr.sort((a, b) => (a.max_discharge_current_a ?? a.mppt_charge_current_a ?? a.output_current_a ?? 0) - (b.max_discharge_current_a ?? b.mppt_charge_current_a ?? b.output_current_a ?? 0));
    case "cycles_desc": return arr.sort((a, b) => parseCycleLifeMax(b.cycle_life) - parseCycleLifeMax(a.cycle_life));
    case "cycles_asc":  return arr.sort((a, b) => parseCycleLifeMax(a.cycle_life) - parseCycleLifeMax(b.cycle_life));
    default: return arr;
  }
}

// ── Meets-target pill for all categories ─────────────────────────────────
function getMeetsTargetPill(item: ComponentResult, cat: InlineCategory, sizingTarget: {
  batteryAh: number | null; solarW: number | null; inverterW: number | null; mpptA: number | null;
} | null | undefined): { label: string; meets: boolean; qty?: number } | null {
  if (!sizingTarget) return null;
  const isBattery = cat.categories.includes("battery");
  const isInverter = cat.categories.includes("inverter") || cat.categories.includes("inverter_charger");
  const isSolar = cat.categories.includes("solar_panel");
  const isCharger = cat.categories.some((c) => ["mppt_charger","charge_controller"].includes(c));
  if (isBattery && sizingTarget.batteryAh && item.capacity_ah) {
    const needed = Math.ceil(sizingTarget.batteryAh / item.capacity_ah);
    const totalAh = needed * item.capacity_ah;
    const meets = totalAh >= sizingTarget.batteryAh * 0.9;
    if (needed === 1) return { label: "1 unit meets target", meets: true, qty: 1 };
    return { label: `${needed}× ${item.capacity_ah}Ah = ${totalAh}Ah meets ~${sizingTarget.batteryAh}Ah`, meets, qty: needed };
  }
  if (isInverter && sizingTarget.inverterW && item.continuous_watts) {
    const meets = item.continuous_watts >= sizingTarget.inverterW * 0.8;
    return { label: meets ? `${item.continuous_watts}W ✓ meets ~${sizingTarget.inverterW}W` : `${item.continuous_watts}W — ${sizingTarget.inverterW - item.continuous_watts}W short`, meets };
  }
  if (isSolar && sizingTarget.solarW && item.watt_peak_wp) {
    const needed = Math.ceil(sizingTarget.solarW / item.watt_peak_wp);
    const totalW = needed * item.watt_peak_wp;
    const meets = totalW >= sizingTarget.solarW * 0.85;
    if (needed === 1) return { label: `1 panel = ${item.watt_peak_wp}W meets ~${sizingTarget.solarW}W`, meets, qty: 1 };
    return { label: `${needed}× ${item.watt_peak_wp}W = ${totalW}W meets ~${sizingTarget.solarW}W`, meets, qty: needed };
  }
  if (isCharger && sizingTarget.mpptA && item.mppt_charge_current_a) {
    const meets = item.mppt_charge_current_a >= sizingTarget.mpptA * 0.8;
    return { label: meets ? `${item.mppt_charge_current_a}A ✓ meets ~${sizingTarget.mpptA}A` : `${item.mppt_charge_current_a}A — ${sizingTarget.mpptA - item.mppt_charge_current_a}A short`, meets };
  }
  return null;
}

// ── Cycle life label helper ─────────────────────────────────────────────
function getCycleLifeLabel(item: ComponentResult): string | null {
  // Prefer DB spec
  if (item.cycle_life) return item.cycle_life;
  // Chemistry-based fallback ranges
  const chem = (item.chemistry ?? "").toLowerCase();
  if (chem === "lifepo4") return "3,000–6,000 cycles";
  if (chem === "agm") return "300–600 cycles";
  if (chem === "gel") return "500–800 cycles";
  if (chem === "lead-acid") return "200–400 cycles";
  return null;
}

// ── Compare feature ──────────────────────────────────────────────────────
export interface CompareItem {
  item: ComponentResult;
  catColor: string;
  catIcon: string;
}

function CompareDrawer({
  items,
  voltage,
  onRemove,
  onClose,
  sizingTarget,
}: {
  items: CompareItem[];
  voltage: number;
  onRemove: (id: string) => void;
  onClose: () => void;
  sizingTarget?: { batteryAh: number | null; solarW: number | null; inverterW: number | null; mpptA: number | null } | null;
}) {
  if (items.length === 0) return null;

  const ROWS: Array<{
    key: string;
    label: string;
    getValue: (item: ComponentResult) => string | null;
  }> = [
    { key: "chemistry", label: "Chemistry", getValue: (i) => i.chemistry?.toUpperCase() ?? null },
    { key: "voltage", label: "Voltage", getValue: (i) => i.voltage_v != null ? `${i.voltage_v}V` : null },
    { key: "capacity", label: "Capacity", getValue: (i) => i.capacity_ah != null ? `${i.capacity_ah}Ah` : null },
    { key: "continuous", label: "Continuous", getValue: (i) => i.continuous_watts != null ? `${i.continuous_watts}W` : null },
    { key: "peak", label: "Peak / Surge", getValue: (i) => i.peak_watts != null ? `${i.peak_watts}W` : null },
    { key: "watt_peak", label: "Panel Watt-Peak", getValue: (i) => i.watt_peak_wp != null ? `${i.watt_peak_wp}Wp` : null },
    { key: "discharge", label: "Max Discharge", getValue: (i) => i.max_discharge_current_a != null ? `${i.max_discharge_current_a}A` : null },
    { key: "charge_rate", label: "Max Charge", getValue: (i) => i.max_charge_current_a != null ? `${i.max_charge_current_a}A` : null },
    { key: "mppt", label: "MPPT Amps", getValue: (i) => i.mppt_charge_current_a != null ? `${i.mppt_charge_current_a}A` : null },
    { key: "cycle_life", label: "Cycle Life", getValue: (i) => getCycleLifeLabel(i) },
    { key: "warranty", label: "Warranty", getValue: (i) => i.warranty_years != null ? `${i.warranty_years} yr` : null },
    { key: "price", label: "Price (AUD)", getValue: (i) => i.price_aud != null ? `$${i.price_aud.toLocaleString()}` : null },
  ];

  // Only show rows where at least one item has a value
  const activeRows = ROWS.filter((r) => items.some((ci) => r.getValue(ci.item) != null));

  return (
    <div
      className="fixed bottom-0 left-0 right-0 z-[600] border-t shadow-2xl"
      style={{ background: "var(--color-card)", borderColor: "var(--color-border)", maxHeight: "60vh" }}
    >
      <div className="flex items-center justify-between px-4 py-3 border-b" style={{ borderColor: "var(--color-border)" }}>
        <span className="text-sm font-black" style={{ color: "var(--color-ink)" }}>Comparing {items.length} products</span>
        <button onClick={onClose} className="w-7 h-7 flex items-center justify-center rounded-full cursor-pointer" style={{ background: "var(--color-surface-muted)" }}>
          <i className="ri-close-line text-sm" style={{ color: "var(--color-ink-muted)" }} />
        </button>
      </div>
      <div className="overflow-y-auto" style={{ maxHeight: "calc(60vh - 52px)" }}>
        {/* Product headers */}
        <div
          className="grid gap-0 sticky top-0"
          style={{
            gridTemplateColumns: `120px repeat(${items.length}, 1fr)`,
            background: "var(--color-card)",
            borderBottom: "1px solid var(--color-border)",
          }}
        >
          <div className="p-2" />
          {items.map((ci) => (
            <div key={ci.item.id} className="p-2 relative">
              <div className="flex items-start gap-1.5">
                <div className="w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `color-mix(in srgb, ${ci.catColor} 12%, var(--color-surface))` }}>
                  <i className={`${ci.catIcon} text-[10px]`} style={{ color: ci.catColor }} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[10px] font-black truncate" style={{ color: "var(--color-ink)" }}>{ci.item.brand}</p>
                  <p className="text-[9px] truncate" style={{ color: "var(--color-ink-muted)" }}>{ci.item.model_name}</p>
                </div>
                <button onClick={() => onRemove(ci.item.id)} className="w-4 h-4 flex items-center justify-center rounded-full cursor-pointer flex-shrink-0" style={{ background: "var(--color-surface-muted)" }}>
                  <i className="ri-close-line text-[8px]" style={{ color: "var(--color-ink-faint)" }} />
                </button>
              </div>
              {/* Meets-target dot */}
              {sizingTarget && (() => {
                const isBat = ci.item.category === "battery";
                const isInv = ci.item.category === "inverter" || ci.item.category === "inverter_charger";
                const isSolar = ci.item.category === "solar_panel";
                if (isBat && sizingTarget.batteryAh && ci.item.capacity_ah) {
                  const needed = Math.ceil(sizingTarget.batteryAh / ci.item.capacity_ah);
                  const total = needed * ci.item.capacity_ah;
                  const meets = total >= sizingTarget.batteryAh * 0.9;
                  return <span className="text-[8px] font-bold mt-0.5 block" style={{ color: meets ? "var(--color-success)" : "var(--color-warning)" }}>{meets ? `✓ ${total}Ah meets target` : `${total}Ah — short`}</span>;
                }
                if (isInv && sizingTarget.inverterW && ci.item.continuous_watts) {
                  const meets = ci.item.continuous_watts >= sizingTarget.inverterW * 0.8;
                  return <span className="text-[8px] font-bold mt-0.5 block" style={{ color: meets ? "var(--color-success)" : "var(--color-warning)" }}>{meets ? `✓ meets ${sizingTarget.inverterW}W target` : `short by ${sizingTarget.inverterW - ci.item.continuous_watts}W`}</span>;
                }
                if (isSolar && sizingTarget.solarW && ci.item.watt_peak_wp) {
                  const needed = Math.ceil(sizingTarget.solarW / ci.item.watt_peak_wp);
                  const total = needed * ci.item.watt_peak_wp;
                  const meets = total >= sizingTarget.solarW * 0.85;
                  return <span className="text-[8px] font-bold mt-0.5 block" style={{ color: meets ? "var(--color-success)" : "var(--color-warning)" }}>{meets ? `✓ ${needed}× meets target` : `short`}</span>;
                }
                return null;
              })()}
            </div>
          ))}
        </div>
        {/* Spec rows */}
        {activeRows.map((row, ri) => (
          <div
            key={row.key}
            className="grid gap-0"
            style={{
              gridTemplateColumns: `120px repeat(${items.length}, 1fr)`,
              background: ri % 2 === 0 ? "var(--color-surface-alt)" : "var(--color-card)",
            }}
          >
            <div className="p-2">
              <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>{row.label}</p>
            </div>
            {items.map((ci) => {
              const val = row.getValue(ci.item);
              return (
                <div key={ci.item.id} className="p-2">
                  <p className="text-[11px] font-bold" style={{ color: val ? "var(--color-ink)" : "var(--color-ink-faint)" }}>
                    {val ?? "—"}
                  </p>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Charger subtype grouping ──────────────────────────────────────────────
function getChargerSubtype(item: ComponentResult): string {
  const ct = item.controllerType ?? item.controller_type ?? "";
  const caps = item.capabilities ?? [];
  // Inverter products with charging capabilities show up in Chargers via capability match.
  // Label them clearly so users know they're looking at an inverter-charger, not a standalone charger.
  if (item.category === "inverter" || item.category === "inverter_charger") {
    if (caps.includes("mppt_charging") && caps.includes("ac_charging")) return "Inverter + Charger (MPPT + AC)";
    if (caps.includes("mppt_charging")) return "Inverter with MPPT";
    if (caps.includes("ac_charging")) return "Inverter + Charger";
  }
  if (ct === "mppt_dcdc" || ct === "mppt_dcdc_ac") return "MPPT + DC-DC";
  if (ct === "mppt_ac" || ct === "mppt_ac_inv") return "MPPT + AC";
  if (ct === "mppt_dual") return "Dual MPPT";
  if (ct === "mppt" || caps.includes("mppt_charging")) return "MPPT Solar";
  if (ct === "dcdc" || ct === "dcdc_ac" || caps.includes("dc_dc_charging")) return "DC-DC";
  if (ct === "ac_charger" || caps.includes("ac_charging")) return "AC Charger";
  return "Charger";
}

// ── Solar panel type detection ──────────────────────────────────────────
function getSolarPanelType(item: ComponentResult): string {
  const model = (item.model_name ?? "").toLowerCase();
  // Check specs for explicit panel type
  const panelTypeSpec = item.specs?.find((s) => s.spec_key === "panel_type" || s.spec_key === "type");
  if (panelTypeSpec?.spec_text) {
    const t = panelTypeSpec.spec_text.toLowerCase();
    if (t.includes("portable") || t.includes("folding")) return "Portable/Folding";
    if (t.includes("flexible")) return "Flexible";
    if (t.includes("rigid")) return "Rigid";
  }
  if (model.includes("portable") || model.includes("folding") || model.includes("foldable")) return "Portable/Folding";
  if (model.includes("flexible") || model.includes("flex")) return "Flexible";
  return "Rigid";
}

function getSolarVoltageRange(item: ComponentResult): string {
  const voc = item.voc_v;
  if (voc == null || voc <= 0) return "Unknown";
  if (voc >= 48) return "High voltage (48V+)";
  if (voc >= 36) return "24V panels (36-48V)";
  if (voc >= 18) return "12V panels (18-24V)";
  return "Other";
}

function isBifacial(item: ComponentResult): boolean {
  const model = (item.model_name ?? "").toLowerCase();
  if (model.includes("bifacial")) return true;
  const bifacialSpec = item.specs?.find((s) => s.spec_key === "bifacial");
  if (bifacialSpec?.spec_value === 1 || bifacialSpec?.spec_text?.toLowerCase() === "true") return true;
  return false;
}

// ── Region SKU detection ────────────────────────────────────────────
const KNOWN_REGION_CODES = ['US', 'AU', 'EU', 'UK', 'CA', 'NZ', 'ZA', 'JP', 'SC'];
function getSkuRegionCode(sku: string | null | undefined): string | null {
  if (!sku) return null;
  const parts = sku.toUpperCase().split('-');
  const last = parts[parts.length - 1];
  if (last && last.length === 2 && KNOWN_REGION_CODES.includes(last)) return last;
  return null;
}

function InlineBrowser({
  cat,
  voltage,
  onSelect,
  preferredBrands = [],
  sizingTarget,
  existingInverterW,
  system,
  existingSolarW = 0,
  existingSolarArrayCount = 0,
  hasInverterCharger = false,
  hasAlternator = false,
  regionCode,
}: {
  cat: InlineCategory;
  voltage: number;
  onSelect: (item: ComponentResult) => void;
  regionCode?: string | null;
  preferredBrands?: string[];
  system?: Record<string, unknown>;
  sizingTarget?: {
    batteryAh: number | null;
    solarW: number | null;
    inverterW: number | null;
    mpptA: number | null;
    autonomyDays: number;
    dailyWh: number;
    sunHours: number;
    voltage: number;
    derivation: string;
  } | null;
  existingInverterW?: number | null;
  existingSolarW?: number;
  existingSolarArrayCount?: number;
  hasInverterCharger?: boolean;
  hasAlternator?: boolean;
}) {
  const [products, setProducts] = useState<ComponentResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [filterChemistry, setFilterChemistry] = useState<string | null>(null);
  const [filterMinAh, setFilterMinAh] = useState<number | null>(null);
  const [filterBtOnly, setFilterBtOnly] = useState(false);
  const [filterWatts, setFilterWatts] = useState<number | null>(null);
  const [filterAmps, setFilterAmps] = useState<number | null>(null);
  const [filterInverterType, setFilterInverterType] = useState<string | null>(null);
  const [filterChargerType, setFilterChargerType] = useState<string | null>(null);
  const [sortKey, setSortKey] = useState<SortKey>("default");
  const [compareItems, setCompareItems] = useState<CompareItem[]>([]);
  const [showCompare, setShowCompare] = useState(false);
  const MAX_COMPARE = 3;

  // Solar panel filters
  const [filterSolarType, setFilterSolarType] = useState<string | null>(null);
  const [filterSolarVoltage, setFilterSolarVoltage] = useState<string | null>(null);
  const [filterBifacial, setFilterBifacial] = useState(false);

  // Spec fix modal
  const [specFixProduct, setSpecFixProduct] = useState<ComponentResult | null>(null);

  const toggleCompare = useCallback((item: ComponentResult) => {
    setCompareItems((prev) => {
      const exists = prev.find((ci) => ci.item.id === item.id);
      if (exists) return prev.filter((ci) => ci.item.id !== item.id);
      if (prev.length >= MAX_COMPARE) return prev;
      return [...prev, { item, catColor: cat.color, catIcon: cat.icon }];
    });
  }, [cat.color, cat.icon]);

  const isBatteryCategory = cat.categories.includes("battery");
  const isInverterCategory = cat.categories.includes("inverter") && !cat.categories.includes("mppt_charger");
  const isSolarCategory = cat.categories.includes("solar_panel");
  const isChargerCategory = cat.categories.some((c) => ["mppt_charger","dc_dc_charger","charge_controller","ac_charger","shore_power"].includes(c));

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    setFilterChemistry(null); setFilterMinAh(null); setFilterBtOnly(false);
    setFilterWatts(null); setFilterAmps(null); setFilterInverterType(null); setFilterChargerType(null);
    setFilterSolarType(null); setFilterSolarVoltage(null); setFilterBifacial(false);
    setSortKey(isBatteryCategory ? "ah_desc" : isInverterCategory ? "watts_desc" : isSolarCategory ? "watts_desc" : isChargerCategory ? "amps_desc" : "default");
    fetchAllProducts(voltage)
      .then((all) => {
        if (cancelled) return;
        const filtered = all.filter((p) => {
          let catMatch = cat.categories.includes(p.category);
          // Charger categories: also include inverter / inverter_charger products
          // that have actual charging capabilities (ac_charging, mppt_charging, dc_dc_charging).
          // This catches inverter-chargers whose DB category is "inverter" instead of "inverter_charger".
          if (!catMatch && isChargerCategory) {
            const caps = p.capabilities ?? [];
            catMatch = caps.includes("ac_charging") || caps.includes("mppt_charging") || caps.includes("dc_dc_charging");
          }
          // Rig-aware: DC-DC chargers only appear when the system has an alternator.
          // A DC-DC charger is useless without an alternator source.
          if (catMatch && isChargerCategory && !hasAlternator) {
            const caps = p.capabilities ?? [];
            // If the product's only charging capability is DC-DC, hide it
            const isDcdcOnly = caps.includes("dc_dc_charging") && !caps.includes("mppt_charging") && !caps.includes("ac_charging");
            const isDcdcCategory = p.category === "dc_dc_charger";
            if (isDcdcOnly || isDcdcCategory) catMatch = false;
          }
          const voltageOk = isVoltageCompatible(p, voltage);
          const brandOk = preferredBrands.length === 0 || preferredBrands.includes(p.brand);
          const regionOk = !regionCode || getSkuRegionCode(p.sku) === null || getSkuRegionCode(p.sku) === regionCode;
          return catMatch && voltageOk && brandOk && regionOk;
        });
        setProducts(filtered);
        setLoading(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "Failed to load");
        setLoading(false);
      });
    return () => { cancelled = true; };
  }, [cat, voltage, preferredBrands, isBatteryCategory, isInverterCategory, isSolarCategory, isChargerCategory, hasAlternator]);

  const filteredProducts = useMemo(() => {
    let result = [...products];
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter((p) => (p.brand + " " + p.model_name).toLowerCase().includes(q) || (p.chemistry ?? "").toLowerCase().includes(q));
    }
    if (isBatteryCategory) {
      if (filterChemistry) result = result.filter((p) => (p.chemistry ?? "").toLowerCase() === filterChemistry.toLowerCase());
      if (filterMinAh != null) result = result.filter((p) => (p.capacity_ah ?? 0) >= filterMinAh);
      if (filterBtOnly) result = result.filter((p) => { const mc = p.monitoringConnectivity ?? p.monitoring_connectivity; return mc && (mc.builtInBluetooth || mc.wifi); });
    }
    if (isInverterCategory) {
      if (filterWatts != null) result = result.filter((p) => (p.continuous_watts ?? 0) >= filterWatts);
      if (filterInverterType === "inverter_only") result = result.filter((p) => !p.max_charge_current_a && !(p.capabilities ?? []).includes("ac_charging"));
      else if (filterInverterType === "inverter_charger") result = result.filter((p) => !!(p.max_charge_current_a ?? 0) || (p.capabilities ?? []).includes("ac_charging"));
      else if (filterInverterType === "all_in_one") result = result.filter((p) => (p.capabilities ?? []).includes("mppt_charging") || (p.inverter_type ?? "").includes("all"));
    }
    if (isSolarCategory && filterWatts != null) result = result.filter((p) => (p.watt_peak_wp ?? 0) >= filterWatts);
    if (isSolarCategory && filterSolarType) result = result.filter((p) => getSolarPanelType(p) === filterSolarType);
    if (isSolarCategory && filterSolarVoltage) result = result.filter((p) => getSolarVoltageRange(p) === filterSolarVoltage);
    if (isSolarCategory && filterBifacial) result = result.filter((p) => isBifacial(p));
    if (isChargerCategory) {
      if (filterAmps != null) result = result.filter((p) => (p.mppt_charge_current_a ?? p.output_current_a ?? 0) >= filterAmps);
      if (filterChargerType) result = result.filter((p) => getChargerSubtype(p) === filterChargerType);
    }
    return sortProducts(result, sortKey);
  }, [products, searchQuery, filterChemistry, filterMinAh, filterBtOnly, filterWatts, filterAmps, filterInverterType, filterChargerType, sortKey, isBatteryCategory, isInverterCategory, isSolarCategory, isChargerCategory]);

  const getBtBadge = (item: ComponentResult): { label: string; color: string; icon: string } | null => {
    const mc = item.monitoringConnectivity ?? item.monitoring_connectivity;
    if (!mc) return null;
    if (mc.builtInBluetooth) return { label: "BT built-in", color: "var(--color-success)", icon: "ri-bluetooth-line" };
    if (mc.bluetoothModule) return { label: "BT dongle", color: "var(--color-warning)", icon: "ri-bluetooth-connect-line" };
    if (mc.wifi) return { label: "WiFi", color: "var(--color-success)", icon: "ri-wifi-line" };
    return null;
  };

  const chemistries = useMemo(() => {
    if (!isBatteryCategory) return [];
    const set = new Set<string>();
    for (const p of products) { if (p.chemistry) set.add(p.chemistry.toLowerCase()); }
    return [...set].sort();
  }, [products, isBatteryCategory]);

  const ahRanges = useMemo(() => {
    if (!isBatteryCategory) return [] as { label: string; minAh: number }[];
    const maxAh = Math.max(...products.map((p) => p.capacity_ah ?? 0), 0);
    const ranges: { label: string; minAh: number }[] = [];
    if (maxAh >= 100) ranges.push({ label: "100Ah+", minAh: 100 });
    if (maxAh >= 200) ranges.push({ label: "200Ah+", minAh: 200 });
    if (maxAh >= 300) ranges.push({ label: "300Ah+", minAh: 300 });
    return ranges;
  }, [products, isBatteryCategory]);

  const wattRanges = useMemo(() => {
    if (!isInverterCategory && !isSolarCategory) return [] as { label: string; minW: number }[];
    const wKey = isInverterCategory ? "continuous_watts" : "watt_peak_wp";
    const maxW = Math.max(...products.map((p) => (p[wKey] as number) ?? 0), 0);
    const ranges: { label: string; minW: number }[] = [];
    if (maxW >= 1000) ranges.push({ label: "1000W+", minW: 1000 });
    if (maxW >= 2000) ranges.push({ label: "2000W+", minW: 2000 });
    if (maxW >= 3000) ranges.push({ label: "3000W+", minW: 3000 });
    return ranges;
  }, [products, isInverterCategory, isSolarCategory]);

  // Solar panel type options
  const solarPanelTypes = useMemo(() => {
    if (!isSolarCategory) return [] as string[];
    const set = new Set<string>();
    for (const p of products) set.add(getSolarPanelType(p));
    return [...set].sort();
  }, [products, isSolarCategory]);

  // Solar voltage range options
  const solarVoltageRanges = useMemo(() => {
    if (!isSolarCategory) return [] as string[];
    const set = new Set<string>();
    for (const p of products) {
      const vr = getSolarVoltageRange(p);
      if (vr !== "Unknown" && vr !== "Other") set.add(vr);
    }
    return [...set].sort();
  }, [products, isSolarCategory]);

  // Bifacial count
  const bifacialCount = useMemo(() => {
    if (!isSolarCategory) return 0;
    return products.filter((p) => isBifacial(p)).length;
  }, [products, isSolarCategory]);

  const ampRanges = useMemo(() => {
    if (!isChargerCategory) return [] as { label: string; minA: number }[];
    const maxA = Math.max(...products.map((p) => p.mppt_charge_current_a ?? p.output_current_a ?? 0), 0);
    const ranges: { label: string; minA: number }[] = [];
    if (maxA >= 20) ranges.push({ label: "20A+", minA: 20 });
    if (maxA >= 40) ranges.push({ label: "40A+", minA: 40 });
    if (maxA >= 60) ranges.push({ label: "60A+", minA: 60 });
    return ranges;
  }, [products, isChargerCategory]);

  const chargerSubtypes = useMemo(() => {
    if (!isChargerCategory) return [] as string[];
    const set = new Set<string>();
    for (const p of products) set.add(getChargerSubtype(p));
    return [...set].sort();
  }, [products, isChargerCategory]);

  const inverterTypeFilters = isInverterCategory ? [
    { key: "inverter_only", label: "Inverter only" },
    { key: "inverter_charger", label: "Inverter + Charger" },
    { key: "all_in_one", label: "All-in-one" },
  ] : [];

  const sortOptions = getSortOptions(cat);
  const activeFilterCount = (filterChemistry ? 1 : 0) + (filterMinAh != null ? 1 : 0) + (filterBtOnly ? 1 : 0)
    + (filterWatts != null ? 1 : 0) + (filterAmps != null ? 1 : 0) + (filterInverterType ? 1 : 0) + (filterChargerType ? 1 : 0)
    + (filterSolarType ? 1 : 0) + (filterSolarVoltage ? 1 : 0) + (filterBifacial ? 1 : 0);
  const clearFilters = () => { setFilterChemistry(null); setFilterMinAh(null); setFilterBtOnly(false); setFilterWatts(null); setFilterAmps(null); setFilterInverterType(null); setFilterChargerType(null); setFilterSolarType(null); setFilterSolarVoltage(null); setFilterBifacial(false); };

  // ── Product card renderer — extracted so charger groups can reuse it ──
  const renderProductCard = (item: ComponentResult) => {
    const btBadge = getBtBadge(item);
    const isBattery = item.category === "battery";
    const isInverterItem = item.category === "inverter" || item.category === "inverter_charger";
    const maxDischargeA = item.max_discharge_current_a ??
      (item.capacity_ah ? Math.round(item.capacity_ah * ((item.chemistry?.toLowerCase() ?? "") === "lifepo4" ? 1.0 : (item.chemistry?.toLowerCase() ?? "") === "agm" ? 0.3 : 0.5)) : null);
    const targetPill = getMeetsTargetPill(item, cat, sizingTarget);
    const hasChargerCombo = isInverterItem && (!!item.max_charge_current_a || (item.capabilities ?? []).includes("ac_charging"));
    const chargerSubtype = isChargerCategory ? getChargerSubtype(item) : null;
    const invDrawContext = isBattery && existingInverterW && existingInverterW > 0
      ? `Existing ${existingInverterW}W inverter draws ~${Math.round((existingInverterW / voltage) * 1.1)}A DC`
      : null;
    const cycleLife = isBattery ? getCycleLifeLabel(item) : null;
    const isPinned = compareItems.some((ci) => ci.item.id === item.id);
    return (
      <div
        key={item.id}
        className="relative flex items-start gap-3 p-3 rounded-xl border transition-all"
        style={{ background: isPinned ? `color-mix(in srgb, ${cat.color} 5%, var(--color-surface-alt))` : "var(--color-surface-alt)", borderColor: isPinned ? `color-mix(in srgb, ${cat.color} 40%, var(--color-border))` : "var(--color-border)" }}
      >
        <button
          onClick={() => onSelect(item)}
          className="flex items-start gap-3 flex-1 text-left cursor-pointer"
          aria-label={`Select ${item.brand} ${item.model_name}`}
        >
          <div className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0 mt-0.5" style={{ background: `color-mix(in srgb, ${cat.color} 12%, var(--color-surface))` }}>
            <i className={`${cat.icon} text-sm`} style={{ color: cat.color }} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap pr-14">
              <p className="text-xs font-extrabold truncate" style={{ color: "var(--color-ink)" }}>{item.brand} {item.model_name}{item.sku && <span className="ml-1 text-[9px] font-mono px-1.5 py-0.5 rounded font-bold" style={{ background: "color-mix(in srgb, var(--color-ink-faint) 10%, var(--color-surface-muted))", color: "var(--color-ink-faint)" }}>{item.sku}</span>}</p>
              {isBattery && item.chemistry && (
                <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-success) 10%, var(--color-surface))", color: "var(--color-success)" }}>{item.chemistry.toUpperCase()}</span>
              )}
              {chargerSubtype && (
                <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-build) 10%, var(--color-surface))", color: "var(--color-build)" }}>{chargerSubtype}</span>
              )}
              {/* PWM controller type badge */}
              {item.controller_type === "pwm" && (
                <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full flex-shrink-0 flex items-center gap-0.5" style={{ background: "color-mix(in srgb, var(--color-warning) 10%, var(--color-surface))", color: "var(--color-warning)" }}>
                  <i className="ri-pulse-line text-[7px]" />PWM
                </span>
              )}
              {hasInverterCharger && isChargerCategory && chargerSubtype === "AC Charger" && (
                <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-success) 10%, var(--color-surface))", color: "var(--color-success)" }}>already covered</span>
              )}
            </div>
            <div className="flex items-center gap-2 mt-0.5 flex-wrap">
              {item.capacity_ah != null && <span className="text-[10px] font-bold" style={{ color: "var(--color-success)" }}>{item.capacity_ah}Ah</span>}
              {item.voltage_v != null && <span className="text-[10px] font-medium" style={{ color: "var(--color-ink-faint)" }}>{item.voltage_v}V</span>}
              {item.continuous_watts != null && <span className="text-[10px] font-semibold" style={{ color: "var(--color-warning)" }}>{item.continuous_watts}W</span>}
              {isInverterItem && item.peak_watts != null && <span className="text-[10px] font-medium" style={{ color: "var(--color-ink-faint)" }}>{item.peak_watts}W surge</span>}
              {isInverterItem && hasChargerCombo && item.max_charge_current_a != null && <span className="text-[10px] font-semibold" style={{ color: "var(--color-success)" }}>{item.max_charge_current_a}A chg</span>}
              {item.watt_peak_wp != null && !isInverterItem && <span className="text-[10px] font-semibold" style={{ color: "var(--color-warning)" }}>{item.watt_peak_wp}W</span>}
              {item.mppt_charge_current_a != null && <span className="text-[10px] font-semibold" style={{ color: "var(--color-success)" }}>{item.mppt_charge_current_a}A MPPT</span>}
              {item.output_current_a != null && !item.mppt_charge_current_a && <span className="text-[10px] font-semibold" style={{ color: "var(--color-success)" }}>{item.output_current_a}A</span>}
            </div>
            {isBattery && (
              <div className="flex items-center gap-2 mt-1 flex-wrap">
                {maxDischargeA != null && (
                  <span className="text-[9px] font-semibold flex items-center gap-0.5" style={{ color: "var(--color-ink-muted)" }}>
                    <i className="ri-arrow-down-circle-line text-[8px]" />{maxDischargeA}A dis{item.max_discharge_current_a == null && <span style={{ color: "var(--color-ink-faint)" }}>~</span>}
                  </span>
                )}
                {cycleLife && (
                  <span className="text-[9px] font-semibold flex items-center gap-0.5" style={{ color: "var(--color-learn)" }}>
                    <i className="ri-repeat-line text-[8px]" />{cycleLife}
                  </span>
                )}
                {btBadge && (
                  <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full flex items-center gap-0.5" style={{ background: `color-mix(in srgb, ${btBadge.color} 10%, var(--color-surface))`, color: btBadge.color }}>
                    <i className={`${btBadge.icon} text-[8px]`} />{btBadge.label}
                  </span>
                )}
                {!btBadge && <span className="text-[8px] font-semibold" style={{ color: "var(--color-ink-faint)" }}>no monitoring</span>}
              </div>
            )}
            {invDrawContext && (
              <p className="text-[9px] mt-0.5 flex items-center gap-0.5" style={{ color: "var(--color-learn)" }}>
                <i className="ri-flashlight-line text-[8px]" />{invDrawContext}
              </p>
            )}
            {targetPill && (
              <div className="mt-1.5">
                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: targetPill.meets ? "color-mix(in srgb, var(--color-success) 12%, var(--color-surface))" : "color-mix(in srgb, var(--color-warning) 12%, var(--color-surface))", color: targetPill.meets ? "var(--color-success)" : "var(--color-warning)" }}>
                  {targetPill.label}
                </span>
              </div>
            )}
          </div>
          <i className="ri-add-line text-sm flex-shrink-0 mt-1" style={{ color: "var(--color-ink-faint)" }} />
        </button>
        <button
          onClick={(e) => { e.stopPropagation(); toggleCompare(item); }}
          className="absolute top-2 right-8 w-6 h-6 flex items-center justify-center rounded-full cursor-pointer transition-all"
          title={isPinned ? "Remove from compare" : compareItems.length >= MAX_COMPARE ? "Max 3 items" : "Add to compare"}
          style={{
            background: isPinned ? cat.color : "var(--color-surface-muted)",
            opacity: !isPinned && compareItems.length >= MAX_COMPARE ? 0.3 : 1,
            pointerEvents: !isPinned && compareItems.length >= MAX_COMPARE ? "none" : "auto",
          }}
        >
          <i className={`${isPinned ? "ri-check-line" : "ri-scales-line"} text-[9px]`} style={{ color: isPinned ? "white" : "var(--color-ink-faint)" }} />
        </button>
        <button
          onClick={(e) => { e.stopPropagation(); setSpecFixProduct(item); }}
          className="absolute top-2 right-2 w-6 h-6 flex items-center justify-center rounded-full cursor-pointer transition-all"
          title="Report missing or incorrect spec"
          style={{ background: "var(--color-surface-muted)" }}
        >
          <i className="ri-flag-line text-[9px]" style={{ color: "var(--color-ink-faint)" }} />
        </button>
      </div>
    );
  };

  return (
    <div className="flex-1 flex flex-col min-h-0">
      {/* Header */}
      <div className="flex items-center gap-2 px-5 py-2.5 border-b flex-shrink-0" style={{ borderColor: "var(--color-border)" }}>
        <span className="text-[10px] font-bold" style={{ color: "var(--color-ink-muted)" }}>
          {filteredProducts.length} product{filteredProducts.length !== 1 ? "s" : ""}
          {preferredBrands.length > 0 && " · filtered"}
        </span>
      </div>

      {/* Search & Filters */}
      <div className="px-5 py-2.5 border-b space-y-2 flex-shrink-0" style={{ borderColor: "var(--color-border)" }}>
        <div className="flex items-center gap-2">
          <div className="flex-1 flex items-center gap-2 px-3 py-1.5 rounded-lg" style={{ background: "var(--color-surface-alt)", border: "1px solid var(--color-border)" }}>
            <i className="ri-search-line text-[10px]" style={{ color: "var(--color-ink-faint)" }} />
            <input type="text" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Search brand or model..." className="flex-1 text-[11px] font-semibold outline-none bg-transparent" style={{ color: "var(--color-ink)" }} />
            {searchQuery && <button onClick={() => setSearchQuery("")} className="cursor-pointer"><i className="ri-close-line text-[10px]" style={{ color: "var(--color-ink-faint)" }} /></button>}
          </div>
          {sortOptions.length > 0 && (
            <select value={sortKey} onChange={(e) => setSortKey(e.target.value as SortKey)} className="text-[9px] font-bold px-2 py-1.5 rounded-lg cursor-pointer outline-none whitespace-nowrap" style={{ background: "var(--color-surface-alt)", color: "var(--color-ink-muted)", border: "1px solid var(--color-border)" }}>
              {sortOptions.map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}
            </select>
          )}
          {activeFilterCount > 0 && (
            <button onClick={clearFilters} className="text-[9px] font-bold px-2 py-1 rounded-lg cursor-pointer whitespace-nowrap" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)", border: "1px dashed var(--color-border)" }}>
              <i className="ri-close-line mr-0.5" />Clear {activeFilterCount}
            </button>
          )}
        </div>
        {/* Battery filters */}
        {isBatteryCategory && (chemistries.length > 0 || ahRanges.length > 0) && (
          <div className="flex items-center gap-1.5 flex-wrap">
            {chemistries.map((chem) => { const active = filterChemistry === chem; return (
              <button key={chem} onClick={() => setFilterChemistry(active ? null : chem)} className="text-[8px] font-bold px-2 py-0.5 rounded-full cursor-pointer whitespace-nowrap transition-all" style={{ background: active ? "color-mix(in srgb, var(--color-success) 12%, var(--color-surface))" : "var(--color-surface-muted)", color: active ? "var(--color-success)" : "var(--color-ink-faint)", border: active ? "1px solid var(--color-success)" : "1px solid var(--color-border)" }}>{chem.toUpperCase()}</button>
            ); })}
            {ahRanges.map((range) => { const active = filterMinAh === range.minAh; return (
              <button key={range.label} onClick={() => setFilterMinAh(active ? null : range.minAh)} className="text-[8px] font-bold px-2 py-0.5 rounded-full cursor-pointer whitespace-nowrap transition-all" style={{ background: active ? "color-mix(in srgb, var(--color-warning) 12%, var(--color-surface))" : "var(--color-surface-muted)", color: active ? "var(--color-warning)" : "var(--color-ink-faint)", border: active ? "1px solid var(--color-warning)" : "1px solid var(--color-border)" }}>{range.label}</button>
            ); })}
            <button onClick={() => setFilterBtOnly((v) => !v)} className="text-[8px] font-bold px-2 py-0.5 rounded-full cursor-pointer whitespace-nowrap transition-all flex items-center gap-0.5" style={{ background: filterBtOnly ? "color-mix(in srgb, var(--color-learn) 12%, var(--color-surface))" : "var(--color-surface-muted)", color: filterBtOnly ? "var(--color-learn)" : "var(--color-ink-faint)", border: filterBtOnly ? "1px solid var(--color-learn)" : "1px solid var(--color-border)" }}>
              <i className="ri-bluetooth-line text-[7px]" />BT only
            </button>
          </div>
        )}
        {/* Inverter filters */}
        {isInverterCategory && (
          <div className="flex items-center gap-1.5 flex-wrap">
            {inverterTypeFilters.map((t) => { const active = filterInverterType === t.key; return (
              <button key={t.key} onClick={() => setFilterInverterType(active ? null : t.key)} className="text-[8px] font-bold px-2 py-0.5 rounded-full cursor-pointer whitespace-nowrap transition-all" style={{ background: active ? "color-mix(in srgb, var(--color-learn) 12%, var(--color-surface))" : "var(--color-surface-muted)", color: active ? "var(--color-learn)" : "var(--color-ink-faint)", border: active ? "1px solid var(--color-learn)" : "1px solid var(--color-border)" }}>{t.label}</button>
            ); })}
            {wattRanges.map((range) => { const active = filterWatts === range.minW; return (
              <button key={range.label} onClick={() => setFilterWatts(active ? null : range.minW)} className="text-[8px] font-bold px-2 py-0.5 rounded-full cursor-pointer whitespace-nowrap transition-all" style={{ background: active ? "color-mix(in srgb, var(--color-warning) 12%, var(--color-surface))" : "var(--color-surface-muted)", color: active ? "var(--color-warning)" : "var(--color-ink-faint)", border: active ? "1px solid var(--color-warning)" : "1px solid var(--color-border)" }}>{range.label}</button>
            ); })}
          </div>
        )}
        {/* Solar filters */}
        {isSolarCategory && (solarPanelTypes.length > 1 || wattRanges.length > 0 || solarVoltageRanges.length > 0 || bifacialCount > 0) && (
          <div className="space-y-1.5">
            {/* Panel type */}
            {solarPanelTypes.length > 1 && (
              <div className="flex items-center gap-1.5 flex-wrap">
                {solarPanelTypes.map((t) => { const active = filterSolarType === t; return (
                  <button key={t} onClick={() => setFilterSolarType(active ? null : t)} className="text-[8px] font-bold px-2 py-0.5 rounded-full cursor-pointer whitespace-nowrap transition-all" style={{ background: active ? "color-mix(in srgb, var(--color-learn) 12%, var(--color-surface))" : "var(--color-surface-muted)", color: active ? "var(--color-learn)" : "var(--color-ink-faint)", border: active ? "1px solid var(--color-learn)" : "1px solid var(--color-border)" }}>{t}</button>
                ); })}
              </div>
            )}
            {/* Voltage ranges */}
            {solarVoltageRanges.length > 0 && (
              <div className="flex items-center gap-1.5 flex-wrap">
                {solarVoltageRanges.map((vr) => { const active = filterSolarVoltage === vr; return (
                  <button key={vr} onClick={() => setFilterSolarVoltage(active ? null : vr)} className="text-[8px] font-bold px-2 py-0.5 rounded-full cursor-pointer whitespace-nowrap transition-all" style={{ background: active ? "color-mix(in srgb, var(--color-success) 12%, var(--color-surface))" : "var(--color-surface-muted)", color: active ? "var(--color-success)" : "var(--color-ink-faint)", border: active ? "1px solid var(--color-success)" : "1px solid var(--color-border)" }}>{vr}</button>
                ); })}
              </div>
            )}
            {/* Watt ranges + Bifacial */}
            <div className="flex items-center gap-1.5 flex-wrap">
              {wattRanges.map((range) => { const active = filterWatts === range.minW; return (
                <button key={range.label} onClick={() => setFilterWatts(active ? null : range.minW)} className="text-[8px] font-bold px-2 py-0.5 rounded-full cursor-pointer whitespace-nowrap transition-all" style={{ background: active ? "color-mix(in srgb, var(--color-warning) 12%, var(--color-surface))" : "var(--color-surface-muted)", color: active ? "var(--color-warning)" : "var(--color-ink-faint)", border: active ? "1px solid var(--color-warning)" : "1px solid var(--color-border)" }}>{range.label}</button>
              ); })}
              {bifacialCount > 0 && (
                <button onClick={() => setFilterBifacial((v) => !v)} className="text-[8px] font-bold px-2 py-0.5 rounded-full cursor-pointer whitespace-nowrap transition-all flex items-center gap-0.5" style={{ background: filterBifacial ? "color-mix(in srgb, var(--color-community) 12%, var(--color-surface))" : "var(--color-surface-muted)", color: filterBifacial ? "var(--color-community)" : "var(--color-ink-faint)", border: filterBifacial ? "1px solid var(--color-community)" : "1px solid var(--color-border)" }}>
                  <i className="ri-contrast-2-line text-[7px]" />Bifacial
                </button>
              )}
            </div>
          </div>
        )}
        {/* Charger filters */}
        {isChargerCategory && (chargerSubtypes.length > 1 || ampRanges.length > 0) && (
          <div className="flex items-center gap-1.5 flex-wrap">
            {chargerSubtypes.map((sub) => { const active = filterChargerType === sub; return (
              <button key={sub} onClick={() => setFilterChargerType(active ? null : sub)} className="text-[8px] font-bold px-2 py-0.5 rounded-full cursor-pointer whitespace-nowrap transition-all" style={{ background: active ? "color-mix(in srgb, var(--color-build) 12%, var(--color-surface))" : "var(--color-surface-muted)", color: active ? "var(--color-build)" : "var(--color-ink-faint)", border: active ? "1px solid var(--color-build)" : "1px solid var(--color-border)" }}>{sub}</button>
            ); })}
            {ampRanges.map((range) => { const active = filterAmps === range.minA; return (
              <button key={range.label} onClick={() => setFilterAmps(active ? null : range.minA)} className="text-[8px] font-bold px-2 py-0.5 rounded-full cursor-pointer whitespace-nowrap transition-all" style={{ background: active ? "color-mix(in srgb, var(--color-success) 12%, var(--color-surface))" : "var(--color-surface-muted)", color: active ? "var(--color-success)" : "var(--color-ink-faint)", border: active ? "1px solid var(--color-success)" : "1px solid var(--color-border)" }}>{range.label}</button>
            ); })}
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        {loading && (
          <div className="space-y-3 animate-pulse">
            {[0,1,2,3].map((i) => <div key={i} className="h-20 rounded-xl" style={{ background: "var(--color-surface-muted)" }} />)}
          </div>
        )}
        {error && (
          <div className="text-center py-8">
            <p className="text-xs font-semibold" style={{ color: "var(--color-danger)" }}>{error}</p>
            <button onClick={() => window.location.reload()} className="mt-2 text-[10px] font-bold underline" style={{ color: "var(--color-ink-faint)" }}>Retry</button>
          </div>
        )}
        {!loading && !error && filteredProducts.length === 0 && (
          <div className="text-center py-8">
            <div className="w-12 h-12 flex items-center justify-center rounded-2xl mx-auto mb-3" style={{ background: "var(--color-surface-muted)" }}>
              <i className="ri-inbox-line text-lg" style={{ color: "var(--color-ink-faint)" }} />
            </div>
            <p className="text-sm font-bold" style={{ color: "var(--color-ink-muted)" }}>No products found</p>
            <p className="text-[10px] mt-1" style={{ color: "var(--color-ink-faint)" }}>
              {searchQuery || activeFilterCount > 0 ? "Try clearing your filters" : "Try the full browser"}
            </p>
            {(searchQuery || activeFilterCount > 0) && (
              <button onClick={() => { setSearchQuery(""); clearFilters(); }} className="mt-3 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap" style={{ background: "var(--color-build)", color: "white" }}>
                <i className="ri-close-line mr-1" />Clear all
              </button>
            )}
          </div>
        )}
        {/* Compare bar */}
        {compareItems.length > 0 && (
          <div
            className="sticky bottom-0 mx-0 -mb-4 px-4 py-2.5 flex items-center gap-2 border-t"
            style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}
          >
            <div className="flex items-center gap-1.5 flex-wrap flex-1 min-w-0">
              {compareItems.map((ci) => (
                <span key={ci.item.id} className="text-[9px] font-bold px-2 py-0.5 rounded-full flex items-center gap-0.5 whitespace-nowrap" style={{ background: `color-mix(in srgb, ${ci.catColor} 12%, var(--color-surface))`, color: ci.catColor }}>
                  <i className={`${ci.catIcon} text-[8px]`} />
                  {ci.item.brand}
                  <button onClick={() => setCompareItems((prev) => prev.filter((x) => x.item.id !== ci.item.id))} className="ml-0.5 cursor-pointer"><i className="ri-close-line text-[8px]" /></button>
                </span>
              ))}
            </div>
            <button
              onClick={() => setShowCompare(true)}
              className="flex-shrink-0 text-[10px] font-bold px-3 py-1.5 rounded-xl cursor-pointer whitespace-nowrap"
              style={{ background: cat.color, color: "white" }}
            >
              <i className="ri-scales-line mr-1" />Compare {compareItems.length}
            </button>
          </div>
        )}
        {/* ── Total coverage progress bar — shown when adding 3rd+ array and there are already 2+ ── */}
        {isSolarCategory && existingSolarW > 0 && existingSolarArrayCount >= 2 && sizingTarget?.solarW && sizingTarget.solarW > 0 && (() => {
          const totalW = sizingTarget.solarW;
          const existingW = existingSolarW;
          const pct = Math.min(100, Math.round((existingW / totalW) * 100));
          const remaining = Math.max(0, totalW - existingW);
          return (
            <div className="mx-4 mt-2 mb-1 rounded-xl border p-3" style={{ background: "color-mix(in srgb, var(--color-warning) 5%, var(--color-surface))", borderColor: "color-mix(in srgb, var(--color-warning) 20%, var(--color-border))" }}>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Total array coverage</span>
                <span className="text-[9px] font-bold" style={{ color: pct >= 100 ? "var(--color-success)" : "var(--color-warning)" }}>{existingW}W of {totalW}W target</span>
              </div>
              <div className="w-full rounded-full h-1.5" style={{ background: "var(--color-surface-muted)" }}>
                <div className="h-1.5 rounded-full transition-all" style={{ width: `${pct}%`, background: pct >= 85 ? "var(--color-success)" : "var(--color-warning)" }} />
              </div>
              <p className="text-[9px] mt-1" style={{ color: "var(--color-ink-faint)" }}>
                {remaining > 0 ? `~${remaining}W more to reach target` : "Target met — adding more gives headroom"}
              </p>
            </div>
          );
        })()}

        {!loading && !error && filteredProducts.length > 0 && (() => {
          // For charger category: group by subtype with headers
          if (isChargerCategory) {
            type SubtypeGroup = { subtype: string; items: typeof filteredProducts };
            const groups: SubtypeGroup[] = [];
            const seen = new Map<string, SubtypeGroup>();
            for (const item of filteredProducts) {
              const sub = getChargerSubtype(item);
              const groupKey = sub;
              if (!seen.has(groupKey)) {
                const g = { subtype: groupKey, items: [] as typeof filteredProducts };
                seen.set(groupKey, g);
                groups.push(g);
              }
              seen.get(groupKey)!.items.push(item);
            }
            return (
              <div className="flex flex-col gap-4 pb-16">
                {groups.map((group) => (
                  <div key={group.subtype}>
                    <div className="flex items-center gap-2 px-1 mb-2">
                      <div className="h-px flex-1" style={{ background: "var(--color-border)" }} />
                      <span className="text-[9px] font-bold uppercase tracking-wider px-1.5" style={{ color: "var(--color-ink-faint)" }}>{group.subtype}</span>
                      <div className="h-px flex-1" style={{ background: "var(--color-border)" }} />
                    </div>
                    <div className="grid grid-cols-1 gap-2">
                      {group.items.map((item) => renderProductCard(item))}
                    </div>
                  </div>
                ))}
              </div>
            );
          }
          return (
          <div className="grid grid-cols-1 gap-2 pb-16">
            {filteredProducts.map((item) => renderProductCard(item))}
          </div>
          );
        })()}


      </div>

      {/* Compare drawer — rendered via Portal so it floats over everything */}
      {showCompare && compareItems.length >= 2 && (
        <Portal>
          <CompareDrawer
            items={compareItems}
            voltage={voltage}
            onRemove={(id) => setCompareItems((prev) => prev.filter((ci) => ci.item.id !== id))}
            onClose={() => setShowCompare(false)}
            sizingTarget={sizingTarget}
          />
        </Portal>
      )}

      {/* Spec fix modal */}
      {specFixProduct && (
        <ReportSpecIssue
          productId={specFixProduct.id}
          brand={specFixProduct.brand}
          modelName={specFixProduct.model_name}
          category={specFixProduct.category}
          visibleSpecs={[
            ...(specFixProduct.chemistry ? [{ label: "Chemistry", value: specFixProduct.chemistry }] : []),
            ...(specFixProduct.capacity_ah != null ? [{ label: "Capacity", value: `${specFixProduct.capacity_ah}Ah` }] : []),
            ...(specFixProduct.voltage_v != null ? [{ label: "Voltage", value: `${specFixProduct.voltage_v}V` }] : []),
            ...(specFixProduct.continuous_watts != null ? [{ label: "Continuous", value: `${specFixProduct.continuous_watts}W` }] : []),
            ...(specFixProduct.peak_watts != null ? [{ label: "Peak/Surge", value: `${specFixProduct.peak_watts}W` }] : []),
            ...(specFixProduct.watt_peak_wp != null ? [{ label: "Watt-Peak", value: `${specFixProduct.watt_peak_wp}Wp` }] : []),
            ...(specFixProduct.max_discharge_current_a != null ? [{ label: "Max Discharge", value: `${specFixProduct.max_discharge_current_a}A` }] : []),
            ...(specFixProduct.mppt_charge_current_a != null ? [{ label: "MPPT Amps", value: `${specFixProduct.mppt_charge_current_a}A` }] : []),
            ...(specFixProduct.max_charge_current_a != null ? [{ label: "Max Charge", value: `${specFixProduct.max_charge_current_a}A` }] : []),
            ...(getCycleLifeLabel(specFixProduct) ? [{ label: "Cycle Life", value: getCycleLifeLabel(specFixProduct)! }] : []),
            ...(specFixProduct.warranty_years != null ? [{ label: "Warranty", value: `${specFixProduct.warranty_years} yr` }] : []),
            ...(specFixProduct.price_aud != null ? [{ label: "Price", value: `$${specFixProduct.price_aud.toLocaleString()}` }] : []),
          ]}
          onClose={() => setSpecFixProduct(null)}
        />
      )}
    </div>
  );
}

const PRIMARY_USE_LABELS: Record<string, string> = {
  weekend: "Weekend trip",
  week: "Week trip",
  fulltime: "Full-time",
};

export default function AIComponentPicker({
  system,
  locationProfile,
  dailyWh,
  sunHours,
  concurrentPeakW,
  acConcurrentPeakW,
  batteryAh,
  solarW,
  inverterW,
  mpptA,
  onClose,
  onSystemChanged,
  onSelectComponent,
  onAddComponentsBatch,
  onAskWattToBuild,
  preferredBrands,
  editItem,
  regionCode,
  isQuickAdd,
}: Props) {
  const voltage = system.voltage ?? 12;
  const ai = safeInventory(system.atomicInventory);
  const name = system.name ?? "your rig";

  const { preferredBrands: savedPreferredBrands, setBrandPreference, removeBrandPreference, saveMultipleBrands } = useBrandPreferences();

  // Effective preferred brands: prop-passed or from user profile
  const effectivePreferredBrands = useMemo(() => {
    if (preferredBrands && preferredBrands.length > 0) return preferredBrands;
    return savedPreferredBrands;
  }, [preferredBrands, savedPreferredBrands]);

  // In edit mode we skip persona/brand steps entirely — go straight to config
  const [persona, setPersona] = useState<Persona>(editItem ? "own_gear" : null);
  // Track whether we're in edit mode so handleOtherConfigured saves directly
  const isEditItemMode = !!editItem;
  const [activeCategory, setActiveCategory] = useState<InlineCategory | null>(null);

  // When true, bypass saved brand filters and show all products
  const [ignoreBrandFilter, setIgnoreBrandFilter] = useState(false);

  // Brand discovery state — shown when user has no preferred brands
  const [pickBrandsStep, setPickBrandsStep] = useState(false);
  const [showMonitoringImport, setShowMonitoringImport] = useState(false);
  const [pickedBrands, setPickedBrands] = useState<string[]>([]);
  const [savingBrands, setSavingBrands] = useState(false);

  // All component brands from DB (for brand discovery) — sorted by product count descending
  const [allComponentBrands, setAllComponentBrands] = useState<{ brand: string; count: number }[]>([]);
  useEffect(() => {
    fetchAllProducts(voltage).then((products) => {
      const countMap = new Map<string, number>();
      for (const p of products) {
        if (p.brand && p.brand !== "Unknown") {
          countMap.set(p.brand, (countMap.get(p.brand) ?? 0) + 1);
        }
      }
      const sorted = [...countMap.entries()]
        .map(([brand, count]) => ({ brand, count }))
        .sort((a, b) => b.count - a.count || a.brand.localeCompare(b.brand));
      setAllComponentBrands(sorted);
    }).catch(() => {});
  }, [voltage]);

  const hasLoads = (dailyWh ?? 0) > 0;

  // ── Brand selection step (before category browsing) ──
  const [selectedBrands, setSelectedBrands] = useState<string[]>([]);
  // In edit mode, start at "category" so brand selection screen is skipped
  const [brandStep, setBrandStep] = useState<"category" | "brand" | "watt-briefing" | null>(editItem ? "category" : null);
  const [wattBriefingSeen, setWattBriefingSeen] = useState(false);

  const handleSavePickedBrands = useCallback(async () => {
    if (pickedBrands.length > 0) {
      setSavingBrands(true);
      try {
        await saveMultipleBrands(pickedBrands, "considering", "manual");
      } finally {
        setSavingBrands(false);
      }
    }
    setPickBrandsStep(false);
    // For sizing persona, go to watt briefing; otherwise straight to category
    if (persona === "sizing" && hasLoads && !wattBriefingSeen) {
      setSelectedBrands(pickedBrands.length > 0 ? pickedBrands : []);
      setBrandStep("watt-briefing");
    } else {
      setSelectedBrands(pickedBrands.length > 0 ? pickedBrands : []);
      setBrandStep("category");
    }
  }, [pickedBrands, saveMultipleBrands, persona, hasLoads, wattBriefingSeen]);
  const effectiveSunHours = sunHours && sunHours > 0 ? sunHours : 5;
  const effectiveDailyWh = dailyWh && dailyWh > 0 ? dailyWh : 0;
  // ── Autonomy mapping: only weekend (1), week (2), fulltime (3) ──
  const PRIMARY_USE_AUTONOMY: Record<string, number> = {
    weekend: 1,
    week: 2,
    fulltime: 3,
  };
  // Maps string autonomy labels from LocationCopilotModal to numeric days.
  // Only weekend (1), week (2), and fulltime (3) are used.
  const AUTONOMY_STRING_MAP: Record<string, number> = {
    weekend: 1, week: 2, fulltime: 3,
  };
  // Peel the worst-case sizing season from the location profile
  const sizingSeason = useMemo(() => {
    const seasons = locationProfile?.selectedSeasons;
    if (!seasons || seasons.length === 0) return null;
    if (seasons.includes("winter")) return "Winter";
    if (seasons.includes("autumn")) return "Autumn";
    const first = seasons[0];
    return first.charAt(0).toUpperCase() + first.slice(1);
  }, [locationProfile]);

  // Best season for derating display (most sun hours → best production)
  const bestSizingSeason = useMemo(() => {
    const seasons = locationProfile?.selectedSeasons;
    if (!seasons || seasons.length === 0) return "Summer";
    const priority = ["summer", "spring", "autumn", "winter"];
    for (const s of priority) {
      if (seasons.includes(s)) return s.charAt(0).toUpperCase() + s.slice(1);
    }
    return "Summer";
  }, [locationProfile]);

  // Derive autonomy from location profile's seasonalAutonomy.
  // Uses the MAXIMUM across seasons (worst case for battery sizing —
  // the longest trip length you need to support without charging).
  // Falls back to primaryUse, then system.autonomyDays, then 1 day minimum.
  const autonomyDays = useMemo(() => {
    // 1. Check seasonalAutonomy from the location profile (per-season settings from wizard step 3)
    const sa = locationProfile?.seasonalAutonomy;
    if (sa && typeof sa === "object" && Object.keys(sa).length > 0) {
      const vals = Object.entries(sa as Record<string, unknown>)
        .map(([, v]) => {
          if (typeof v === "number" && v > 0) return v;
          if (typeof v === "string") return AUTONOMY_STRING_MAP[v.toLowerCase().trim()] ?? null;
          return null;
        })
        .filter((v): v is number => v !== null && v > 0);
      if (vals.length > 0) return Math.max(1, Math.max(...vals));
    }
    // 2. Derive from primaryUse (weekend = 1, week = 2, fulltime = 3)
    if (system.primaryUse) {
      const mapped = PRIMARY_USE_AUTONOMY[system.primaryUse];
      if (mapped != null) return mapped;
    }
    // 3. system.autonomyDays only if explicitly overridden (ignore DB default of 2)
    if (system.autonomyDays && system.autonomyDays !== 2) return Math.max(1, system.autonomyDays);
    // 4. Absolute minimum safe default — never show 2 days as a confident default
    return 1;
  }, [locationProfile?.seasonalAutonomy, system.primaryUse, system.autonomyDays]);
  const primaryUseLabel = system.primaryUse ? PRIMARY_USE_LABELS[system.primaryUse] ?? null : null;

  // ── Autonomy source for honest UI display ──
  const autonomySource = useMemo(() => {
    const sa = locationProfile?.seasonalAutonomy;
    if (sa && typeof sa === "object" && Object.keys(sa).length > 0) {
      const entries = Object.entries(sa as Record<string, unknown>)
        .map(([season, v]) => {
          let days: number | null = null;
          if (typeof v === "number" && v > 0) days = v;
          if (typeof v === "string") days = AUTONOMY_STRING_MAP[v.toLowerCase().trim()] ?? null;
          return days != null ? { season, days } : null;
        })
        .filter((x): x is { season: string; days: number } => x != null);
      if (entries.length > 0) return { type: "seasonal" as const, entries, maxDays: Math.max(...entries.map((e) => e.days)) };
    }
    if (system.primaryUse && PRIMARY_USE_AUTONOMY[system.primaryUse] != null) {
      return { type: "primaryUse" as const, label: PRIMARY_USE_LABELS[system.primaryUse] ?? system.primaryUse, days: PRIMARY_USE_AUTONOMY[system.primaryUse] };
    }
    if (system.autonomyDays && system.autonomyDays !== 2) {
      return { type: "explicit" as const, days: system.autonomyDays };
    }
    return { type: "default" as const, days: 1 };
  }, [locationProfile?.seasonalAutonomy, system.primaryUse, system.autonomyDays]);

  // ── DB-driven sizing: fetch real products to round numbers (matching ScratchBuildAdvisor) ──
  const [dbBatteries, setDbBatteries] = useState<DbBattery[]>([]);
  const [dbPanels, setDbPanels] = useState<DbPanel[]>([]);

  useEffect(() => {
    if (!hasLoads) return;
    const load = async () => {
      const [batRes, panelRes] = await Promise.all([
        supabase.from("products").select("id, brand, model_name, capacity_ah, voltage_v, chemistry").eq("status", "approved").eq("category", "battery").not("capacity_ah", "is", null).gt("capacity_ah", 0).order("capacity_ah", { ascending: true }),
        supabase.from("products").select("id, brand, model_name, watt_peak_wp, voltage_v").eq("status", "approved").eq("category", "solar_panel").not("watt_peak_wp", "is", null).gt("watt_peak_wp", 0).order("watt_peak_wp", { ascending: true }),
      ]);
      if (batRes.data) setDbBatteries(batRes.data as unknown as DbBattery[]);
      if (panelRes.data) setDbPanels(panelRes.data as unknown as DbPanel[]);
    };
    load();
  }, [hasLoads]);

  // When persona is selected, check if we should show brand discovery
  const handlePersonaSelect = useCallback((p: Persona) => {
    setPersona(p);
    if (effectivePreferredBrands.length > 0) {
      // Has preferred brands → show brand picker gate
      setBrandStep(null); // goes to brand selection screen
    } else {
      // No preferred brands → show brand discovery step
      setPickBrandsStep(true);
    }
  }, [effectivePreferredBrands]);

  // ── Sizing values (same formulas as ScratchBuildAdvisor) ──
  const bAh = batteryAh ?? (effectiveDailyWh > 0 ? Math.ceil(effectiveDailyWh * autonomyDays / voltage / 0.9) : 0);
  const sW = solarW ?? (effectiveDailyWh > 0 ? Math.round(effectiveDailyWh / effectiveSunHours / 0.65) : 0);
  const iW = inverterW ?? (acConcurrentPeakW && acConcurrentPeakW > 0 ? Math.ceil(acConcurrentPeakW / 500) * 500 : 0);
  const mA = mpptA ?? (sW > 0 ? Math.ceil((sW * 0.65) / voltage) : 0);

  // Check if system already has an inverter charger (covers AC charging)
  const hasInverterCharger = useMemo(() => {
    const inv = ai.inverters.filter((i) => i.hasCharger).length > 0;
    const cc = ai.chargeControllers.filter((c) => {
      const ct = (c.controllerType ?? "") as string;
      return ct.includes("ac") || ct.includes("inv");
    }).length > 0;
    return inv || cc;
  }, [ai.inverters, ai.chargeControllers]);

  // Check if the rig has alternator charging — used to show/hide DC-DC chargers
  const hasAlternator = useMemo(() => {
    const alt = (system.alternator as { hasAlternator?: boolean } | undefined)?.hasAlternator === true;
    const dcdcPresent = ai.dcdcChargers.length > 0;
    const ccWithAlt = ai.chargeControllers.some((c) => c.sourceAlternator);
    return alt || dcdcPresent || ccWithAlt;
  }, [system.alternator, ai.dcdcChargers, ai.chargeControllers]);

  // Existing solar already in the rig — used to show remaining target when adding a second array
  const existingSolarW = useMemo(() => {
    return ai.solarArrays.filter((a) => a.isActive !== false).reduce((sum, a) => sum + (a.wattsPerPanel ?? 0) * (a.qty ?? 1), 0);
  }, [ai.solarArrays]);

  const hasExistingSolar = existingSolarW > 0;
  const remainingSolarW = Math.max(0, sW - existingSolarW);
  const existingSolarCoversPercent = sW > 0 ? Math.round(Math.min(100, (existingSolarW / sW) * 100)) : 0;

  // ── Sizing target for config panels (auto-configure topology) ──
  const sizingTarget = useMemo((): SizingTarget | null => {
    if (!hasLoads) return null;
    return {
      batteryAh: bAh || null,
      solarW: sW || null,
      inverterW: iW || null,
      mpptA: mA || null,
      autonomyDays,
      dailyWh: Math.round(effectiveDailyWh),
      sunHours: effectiveSunHours,
      voltage,
      derivation: [
        effectiveDailyWh >= 1000
          ? `${(effectiveDailyWh / 1000).toFixed(1)}kWh/day`
          : `${Math.round(effectiveDailyWh)}Wh/day`,
        `${autonomyDays} day${autonomyDays !== 1 ? "s" : ""} autonomy`,
        `${voltage}V system`,
      ].join(" · "),
    };
  }, [hasLoads, bAh, sW, iW, mA, autonomyDays, effectiveDailyWh, effectiveSunHours, voltage]);

  // ── Derivation strings per category ──
  const derivationBattery = useMemo(() => {
    if (!bAh || bAh <= 0) return null;
    return `${Math.round(effectiveDailyWh)}Wh/day × ${autonomyDays} days / ${voltage}V / 0.9 = ~${bAh}Ah`;
  }, [bAh, effectiveDailyWh, autonomyDays, voltage]);

  const derivationSolar = useMemo(() => {
    if (!sW || sW <= 0) return null;
    return `${Math.round(effectiveDailyWh)}Wh/day / ${effectiveSunHours}h / 0.65 = ~${sW}W`;
  }, [sW, effectiveDailyWh, effectiveSunHours]);

  const derivationSolarWithSeason = useMemo(() => {
    if (!sW || sW <= 0) return null;
    return `${sizingSeason ?? "Sizing"}: ${Math.round(effectiveDailyWh)}Wh/day / ${effectiveSunHours}h / 0.65 = ~${sW}W`;
  }, [sW, effectiveDailyWh, effectiveSunHours, sizingSeason]);

  const derivationInverter = useMemo(() => {
    if (!iW || iW <= 0) return null;
    return `${acConcurrentPeakW}W AC peak → ${iW}W inverter`;
  }, [iW, acConcurrentPeakW]);

  const derivationMppt = useMemo(() => {
    if (!mA || mA <= 0) return null;
    return `${sW}W solar × 0.65 / ${voltage}V = ~${mA}A MPPT`;
  }, [mA, sW, voltage]);

  // ── Review step state ──
  const [reviewData, setReviewData] = useState<ReviewData>(null);
  const [showSolarDerating, setShowSolarDerating] = useState(false);

  // Reset derating expander when review changes
  useEffect(() => { setShowSolarDerating(false); }, [reviewData]);

  // ── DB-rounded values (matching ScratchBuildAdvisor display) ──
  const dbRoundedBattery = useMemo(() => {
    if (!bAh || bAh <= 0 || dbBatteries.length === 0) return null;
    const voltageMatched = dbBatteries.filter((b) => !b.voltage_v || b.voltage_v === voltage || b.voltage_v === 0);
    const ahSizes = [...new Set(voltageMatched.map((b) => b.capacity_ah))].sort((a, b) => a - b);
    if (ahSizes.length === 0) return { config: `~${bAh}Ah LiFePO₄` };
    const single = ahSizes.find((a) => a >= bAh);
    if (single) return { config: `~${single}Ah LiFePO₄` };
    const largest = ahSizes[ahSizes.length - 1];
    const count = Math.ceil(bAh / largest);
    return { config: `~${largest * count}Ah LiFePO₄ (${count}× ${largest}Ah)` };
  }, [bAh, dbBatteries, voltage]);

  const dbRoundedSolar = useMemo(() => {
    if (!sW || sW <= 0 || dbPanels.length === 0) return null;
    const panelSizes = [...new Set(dbPanels.map((p) => p.watt_peak_wp))].sort((a, b) => a - b);
    if (panelSizes.length === 0) return null;
    const singleMatch = panelSizes.find((w) => w >= sW);
    if (singleMatch) return { config: `~${singleMatch}W (1× ${singleMatch}W panel)` };
    for (const panelW of [...panelSizes].reverse()) {
      const count = Math.ceil(sW / panelW);
      if (count <= 4) return { config: `~${panelW * count}W (${count}× ${panelW}W panels)` };
    }
    const largestW = panelSizes[panelSizes.length - 1];
    const count = Math.ceil(sW / largestW);
    return { config: `~${largestW * count}W (${count}× ${largestW}W panels)` };
  }, [sW, dbPanels]);

  // ── Unified categories — used for both sizing and browse personas ──
  // Order: Inverter, Battery, Solar Panels, Chargers (incl. AC chargers), Monitoring, All-in-one
  const allCategories = useMemo((): InlineCategory[] => {
    const base: InlineCategory[] = [
      {
        capability: "ac_inversion",
        title: "Inverter",
        icon: "ri-flashlight-line",
        color: "var(--color-learn)",
        categories: ["inverter", "inverter_charger"],
      },
      {
        capability: "battery_storage",
        title: "Battery",
        icon: "ri-battery-2-charge-line",
        color: "var(--color-success)",
        categories: ["battery"],
      },
      {
        capability: "solar_generation",
        title: "Solar Panels",
        icon: "ri-sun-line",
        color: "var(--color-warning)",
        categories: ["solar_panel"],
      },
      {
        capability: "mppt_charging",
        title: "Chargers",
        icon: "ri-cpu-line",
        color: "var(--color-build)",
        categories: ["mppt_charger", "dc_dc_charger", "charge_controller", "ac_charger", "shore_power", "inverter_charger"],
      },
      {
        capability: "monitoring",
        title: "Monitoring",
        icon: "ri-dashboard-line",
        color: "var(--color-travel)",
        categories: ["monitoring"],
      },
      {
        capability: "portable_power_station",
        title: "All-in-one",
        icon: "ri-battery-charge-line",
        color: "var(--color-community)",
        categories: ["power_hub", "portable_power_station"],
      },
    ];
    return base;
  }, []);

  // ── Sizing categories: all 6 categories with recommended labels on the 4 sized ones ──
  const sizingCategories = useMemo((): InlineCategory[] => {
    if (!hasLoads) return [];
    return allCategories.map((cat) => {
      if (cat.capability === "battery_storage") {
        return { ...cat, recommendedSize: bAh, recommendedUnit: "Ah", recommendedLabel: dbRoundedBattery?.config ?? (bAh > 0 ? `~${bAh}Ah LiFePO₄` : undefined) };
      }
      if (cat.capability === "solar_generation") {
        const baseLabel = dbRoundedSolar?.config ?? (sW > 0 ? `~${sW}W total` : undefined);
        const label = hasExistingSolar && baseLabel
          ? `${baseLabel} · ${remainingSolarW}W remaining`
          : baseLabel;
        return { ...cat, recommendedSize: sW, recommendedUnit: "W", recommendedLabel: label };
      }
      if (cat.capability === "ac_inversion" && iW > 0) {
        return { ...cat, recommendedSize: iW, recommendedUnit: "W", recommendedLabel: `~${iW}W pure sine` };
      }
      if (cat.capability === "mppt_charging" && mA > 0) {
        return { ...cat, recommendedSize: mA, recommendedUnit: "A", recommendedLabel: `~${mA}A MPPT` };
      }
      return cat;
    });
  }, [hasLoads, allCategories, bAh, sW, iW, mA, dbRoundedBattery, dbRoundedSolar]);

  // ── Browse categories (for "I know" / "Own gear" personas) ──
  const browseCategories: InlineCategory[] = allCategories;

  // ── Inline config panel state ──
  // When editItem is provided, go straight to config panel (skip browse/persona)
  const [configuringItem, setConfiguringItem] = useState<ComponentResult | null>(() => {
    if (!editItem) return null;
    const converted = resultToAtomic(editItem, (system.voltage as number) ?? 12);
    if (converted?.type === "solar" || converted?.type === "battery") return null;
    return editItem;
  });
  const [pendingSolarArray, setPendingSolarArray] = useState<AtomicSolarArray | null>(() => {
    if (!editItem) return null;
    const converted = resultToAtomic(editItem, (system.voltage as number) ?? 12);
    if (converted?.type !== "solar") return null;
    const base = converted.data as AtomicSolarArray;
    // _configuredSolarArray is the full saved atomic array — use it as the source of truth
    // for all fields including mountType and linkedMpptId to survive the edit round-trip
    const fullArr = (editItem as Record<string, unknown>)._configuredSolarArray as AtomicSolarArray | undefined;
    if (fullArr) {
      return { ...fullArr, id: editItem.id ?? fullArr.id };
    }
    return {
      ...base,
      id: editItem.id ?? base.id,
      tiltAngle: editItem.tiltAngle ?? base.tiltAngle,
      azimuth: editItem.azimuth ?? base.azimuth,
      mounting: (editItem.mounting as AtomicSolarArray["mounting"]) ?? base.mounting,
      mountType: ((editItem as Record<string, unknown>).mountType as AtomicSolarArray["mountType"]) ?? base.mountType,
      linkedMpptId: ((editItem as Record<string, unknown>).linkedMpptId as string | undefined) ?? base.linkedMpptId,
    };
  });
  const [pendingBattery, setPendingBattery] = useState<AtomicBattery | null>(() => {
    if (!editItem) return null;
    const converted = resultToAtomic(editItem, (system.voltage as number) ?? 12);
    if (converted?.type !== "battery") return null;
    const base = converted.data as AtomicBattery;
    return { ...base, id: editItem.id ?? base.id, seriesCount: editItem.seriesCount ?? base.seriesCount, parallelCount: editItem.parallelCount ?? base.parallelCount, qty: editItem.userQty ?? base.qty };
  });
  const [richConfigItem, setRichConfigItem] = useState<ComponentResult | null>(() => {
    if (!editItem) return null;
    const converted = resultToAtomic(editItem, (system.voltage as number) ?? 12);
    if (converted?.type === "solar" || converted?.type === "battery") return editItem;
    return null;
  });
  const [liveSolarArray, setLiveSolarArray] = useState<AtomicSolarArray | null>(null);

  const handleInlineConfig = useCallback((item: ComponentResult) => {
    const converted = resultToAtomic(item, voltage);
    if (converted?.type === "solar") {
      const arr = converted.data as AtomicSolarArray;
      setPendingSolarArray(arr);
      setPendingBattery(null);
      setRichConfigItem(item);
      setConfiguringItem(null);
    } else if (converted?.type === "battery") {
      const bat = converted.data as AtomicBattery;
      setPendingBattery(bat);
      setPendingSolarArray(null);
      setRichConfigItem(item);
      setConfiguringItem(null);
    } else {
      setPendingSolarArray(null);
      setPendingBattery(null);
      setRichConfigItem(null);
      setConfiguringItem(item);
    }
  }, [voltage]);

  const handleCancelInlineConfig = useCallback(() => {
    setConfiguringItem(null);
    setPendingSolarArray(null);
    setPendingBattery(null);
    setRichConfigItem(null);
    setLiveSolarArray(null);
  }, []);

  // ── Review step handlers ──
  const handleReviewConfirm = useCallback(() => {
    if (!reviewData) return;
    if (reviewData.type === "battery") {
      const { battery: bat, richConfigItem: rci } = reviewData.data;
      const enriched: ComponentResult = {
        ...rci,
        capacity_ah: bat.nominalAh,
        voltage_v: bat.nominalVoltage,
        chemistry: bat.chemistry,
        _configuredBattery: bat,
      } as ComponentResult & { _configuredBattery: AtomicBattery };
      if (onSelectComponent) onSelectComponent(enriched);
    } else if (reviewData.type === "solar") {
      const { array: arr, richConfigItem: rci } = reviewData.data;
      const enriched: ComponentResult = {
        ...rci,
        watt_peak_wp: arr.wattsPerPanel,
        voc_v: arr.voc,
        isc_a: arr.isc,
        vmp_v: arr.vmp,
        imp_a: arr.imp,
        _configuredSolarArray: arr,
      } as ComponentResult & { _configuredSolarArray: AtomicSolarArray };
      if (onSelectComponent) onSelectComponent(enriched);
    } else {
      if (onSelectComponent) onSelectComponent(reviewData.data.item);
    }
    setReviewData(null);
    handleCancelInlineConfig();
    onClose();
  }, [reviewData, onSelectComponent, onClose, handleCancelInlineConfig]);

  const handleReviewEdit = useCallback(() => {
    setReviewData(null);
    // Go back to the config panel (states are preserved)
  }, []);

  // ── Config panel onChange handlers (route through review for sizing, direct for own_gear) ──
  const handleBatteryConfigured = useCallback((bat: AtomicBattery) => {
    if (!richConfigItem) return;
    if (persona === "own_gear") {
      // Direct commit — own gear doesn't need review
      const enriched: ComponentResult = {
        ...richConfigItem,
        capacity_ah: bat.nominalAh,
        voltage_v: bat.nominalVoltage,
        chemistry: bat.chemistry,
        _configuredBattery: bat,
      } as ComponentResult & { _configuredBattery: AtomicBattery };
      if (onSelectComponent) onSelectComponent(enriched);
      handleCancelInlineConfig();
      onClose();
    } else {
      setReviewData({ type: "battery", data: { battery: bat, richConfigItem } });
    }
  }, [richConfigItem, persona, onSelectComponent, onClose, handleCancelInlineConfig]);

  const handleSolarConfigured = useCallback((arr: AtomicSolarArray) => {
    if (!richConfigItem) return;
    if (persona === "own_gear") {
      const enriched: ComponentResult = {
        ...richConfigItem,
        watt_peak_wp: arr.wattsPerPanel,
        voc_v: arr.voc,
        isc_a: arr.isc,
        vmp_v: arr.vmp,
        imp_a: arr.imp,
        _configuredSolarArray: arr,
      } as ComponentResult & { _configuredSolarArray: AtomicSolarArray };
      if (onSelectComponent) onSelectComponent(enriched);
      handleCancelInlineConfig();
      onClose();
    } else {
      setReviewData({ type: "solar", data: { array: arr, richConfigItem } });
    }
  }, [richConfigItem, persona, onSelectComponent, onClose, handleCancelInlineConfig]);

  const handleOtherConfigured = useCallback((result: ComponentResult) => {
    // Direct save in edit mode OR own_gear persona — no review step needed
    if (isEditItemMode || persona === "own_gear") {
      if (onSelectComponent) onSelectComponent(result);
      handleCancelInlineConfig();
      onClose();
    } else {
      setReviewData({ type: "other", data: { item: result } });
    }
  }, [isEditItemMode, persona, onSelectComponent, onClose, handleCancelInlineConfig]);

  const richPanelActive = !!(pendingSolarArray || pendingBattery);

  // ── Product select — show inline config or pass to parent ──
  const handleProductSelect = useCallback((item: ComponentResult) => {
    // Always use inline config panel within this modal.
    handleInlineConfig(item);
  }, [handleInlineConfig]);

  // ── Back logic ──
  const handleBack = useCallback(() => {
    // If review step is active, go back to config
    if (reviewData) { handleReviewEdit(); return; }
    // If inline config is active, cancel it first (go back to product list)
    if (configuringItem || richPanelActive) { handleCancelInlineConfig(); return; }
    if (activeCategory) { setActiveCategory(null); return; }
    if (brandStep === "category") { setBrandStep("watt-briefing"); setWattBriefingSeen(false); return; }
    if (brandStep === "watt-briefing") { setBrandStep(null); setSelectedBrands([]); return; }
    if (brandStep === null && persona) { setPersona(null); setPickBrandsStep(false); setSelectedBrands([]); return; }
    if (pickBrandsStep) { setPickBrandsStep(false); setPersona(null); return; }
    setPersona(null);
    setSelectedBrands([]);
    setBrandStep(null);
    setPickBrandsStep(false);
    setPickedBrands([]);
  }, [reviewData, handleReviewEdit, configuringItem, richPanelActive, handleCancelInlineConfig, activeCategory, brandStep, pickBrandsStep, persona]);

  // ── Dynamic header text ──
  const headerSub = (() => {
    if (editItem && (configuringItem || richConfigItem)) return `Update quantity, configuration, or settings · ${(system.voltage as number) ?? 12}V`;
    if (reviewData) return "Review configuration before adding to rig";
    if (configuringItem) return `Configure ${configuringItem.brand} ${configuringItem.model_name}`;
    if (richConfigItem) return `Configure ${richConfigItem.brand} ${richConfigItem.model_name}`;
    if (activeCategory) return `Showing ${activeCategory.title} — tap a product to add`;
    if (pickBrandsStep) return "Pick your brands — we'll save them to your profile";
    if (brandStep === null && persona && effectivePreferredBrands.length > 0) return "Select your brands — then we'll show what you need";
    if (brandStep === "watt-briefing") return "Watt's worst-case scenario for your rig";
    if (persona) return "Pick a category to browse products";
    return "How would you like to find components?";
  })();

  const personaCards = [
    {
      id: "sizing" as Persona,
      icon: "ri-sparkling-2-line",
      title: "Size & recommend for me",
      desc: hasLoads
        ? `Based on your ${Math.round(effectiveDailyWh)}Wh/day — I'll show exactly what you need`
        : "Add loads first, then come back for sizing",
      available: hasLoads,
    },
    {
      id: "monitoring_import" as const,
      icon: "ri-wifi-line",
      title: "Import from monitoring",
      desc: "Pull your existing devices from Victron VRM or Renogy DC Home",
      available: true,
    },
    {
      id: "know_what" as Persona,
      icon: "ri-search-line",
      title: "I know what I need",
      desc: "Browse by category — search and brand filters inside",
      available: true,
    },
    {
      id: "own_gear" as Persona,
      icon: "ri-box-3-line",
      title: "I already own this gear",
      desc: "Log brand and model you already have",
      available: true,
    },
  ];

  const categoriesToShow = persona === "sizing" ? sizingCategories : browseCategories;

  // The preferred brands to pass to InlineBrowser (effective = saved + prop)
  const effectiveBrandsForBrowser = selectedBrands.length > 0 ? selectedBrands : (ignoreBrandFilter ? [] : effectivePreferredBrands);

  return (
    <>
      <Portal>
        <div
          className="fixed inset-0 z-[500] flex items-center justify-center p-4"
          style={{ background: "rgba(0,0,0,0.48)", backdropFilter: "blur(10px)" }}
          onClick={onClose}
        >
          <div
            className="w-full max-w-lg rounded-3xl overflow-hidden flex flex-col"
            style={{
              background: "var(--color-card)",
              border: "1px solid var(--color-border)",
              height: "min(82vh, 640px)",
              maxWidth: "min(36rem, calc(100vw - 2rem))",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* ── Header ── */}
            <div
              className="flex items-center gap-3 px-5 py-4 border-b flex-shrink-0"
              style={{
                borderColor: "var(--color-border)",
                background: "linear-gradient(135deg, #1c2b1e 0%, #2d4a32 100%)",
              }}
            >
              {(persona || activeCategory) && (
                <button
                  onClick={handleBack}
                  className="w-8 h-8 flex items-center justify-center rounded-full flex-shrink-0 cursor-pointer"
                  style={{ background: "rgba(255,255,255,0.10)" }}
                >
                  <i className="ri-arrow-left-line text-sm text-white/80" />
                </button>
              )}
              {!persona && !activeCategory && (
                <div className="w-10 h-10 flex items-center justify-center rounded-2xl flex-shrink-0" style={{ background: "rgba(255,255,255,0.12)" }}>
                  <i className="ri-cpu-line text-base" style={{ color: "var(--color-warning)" }} />
                </div>
              )}
              {activeCategory && (
                <div
                  className="w-10 h-10 flex items-center justify-center rounded-2xl flex-shrink-0"
                  style={{ background: "rgba(255,255,255,0.12)" }}
                >
                  <i className={`${activeCategory.icon} text-base`} style={{ color: activeCategory.color }} />
                </div>
              )}
              <div className="flex-1">
                <h2 className="text-sm font-black text-white">
                  {editItem ? `Edit Component` : activeCategory ? activeCategory.title : brandStep === "watt-briefing" ? "Watt Briefing" : (brandStep === null && persona && preferredBrands && preferredBrands.length > 0 ? "Select brands" : "Component Assistant")}
                </h2>
                <p className="text-[10px] text-white/55">{headerSub}</p>
              </div>
              <button
                onClick={onClose}
                className="w-8 h-8 flex items-center justify-center rounded-full cursor-pointer flex-shrink-0"
                style={{ background: "rgba(255,255,255,0.10)" }}
              >
                <i className="ri-close-line text-sm text-white" />
              </button>
            </div>

            {/* ── Step 1: Persona selection OR Monitoring Import ── */}
            {!persona && !isEditItemMode && !showMonitoringImport && (
              <div className="flex-1 overflow-y-auto p-5 flex flex-col gap-3">
                {personaCards.map((card) => (
                  <button
                    key={card.id}
                    onClick={() => card.available && (card.id === "monitoring_import" ? setShowMonitoringImport(true) : handlePersonaSelect(card.id as Persona))}
                    disabled={!card.available}
                    className="flex items-start gap-4 p-4 rounded-2xl border text-left cursor-pointer transition-all hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed"
                    style={{ background: "var(--color-surface-alt)", borderColor: "var(--color-border)" }}
                  >
                    <div
                      className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0"
                      style={{ background: "color-mix(in srgb, var(--color-build) 12%, var(--color-surface))" }}
                    >
                      <i className={`${card.icon} text-base`} style={{ color: "var(--color-build)" }} />
                    </div>
                    <div className="flex-1">
                      <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>{card.title}</p>
                      <p className="text-[11px] leading-relaxed mt-0.5" style={{ color: "var(--color-ink-muted)" }}>{card.desc}</p>
                    </div>
                    <i className="ri-arrow-right-s-line text-sm flex-shrink-0 mt-2" style={{ color: "var(--color-ink-faint)" }} />
                  </button>
                ))}

                {!hasLoads && (
                  <div
                    className="rounded-2xl p-3.5 flex items-start gap-3"
                    style={{
                      background: "color-mix(in srgb, var(--color-warning) 5%, var(--color-surface))",
                      border: "1px solid color-mix(in srgb, var(--color-warning) 15%, var(--color-border))",
                    }}
                  >
                    <i className="ri-lightbulb-line text-sm mt-0.5 flex-shrink-0" style={{ color: "var(--color-warning)" }} />
                    <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                      <strong style={{ color: "var(--color-warning)" }}>Tip:</strong> Add your daily appliances in the Loads tab first — then "Size &amp; recommend" can match components to your exact energy needs.
                    </p>
                  </div>
                )}

                <button
                  onClick={() => { onClose(); }}
                  className="w-full py-2.5 rounded-xl text-xs font-bold border cursor-pointer whitespace-nowrap"
                  style={{ borderColor: "var(--color-border)", color: "var(--color-ink-muted)", background: "var(--color-surface-alt)" }}
                >
                  <i className="ri-close-line mr-1.5" />
                  Cancel
                </button>
              </div>
            )}

            {/* ── Monitoring Import ── */}
            {showMonitoringImport && (
              <MonitoringImportStep
                systemId={(system as Record<string, unknown>).id as string}
                systemVoltage={voltage}
                onAddComponents={(items) => {
                  if (onAddComponentsBatch) {
                    // Use batch add to commit all items atomically — avoids stale-snapshot overwrite
                    onAddComponentsBatch(items);
                  } else {
                    // Fallback: individual adds (may miss some items due to stale ai snapshot)
                    items.forEach((item) => { if (onSelectComponent) onSelectComponent(item); });
                  }
                  onClose();
                }}
                onClose={onClose}
                onSkip={() => setShowMonitoringImport(false)}
              />
            )}

            {/* ── Step 1b: Brand discovery (no preferred brands yet) ── */}
            {persona && pickBrandsStep && !brandStep && !isEditItemMode && (
              <>
                <div className="flex-1 overflow-y-auto p-5 flex flex-col gap-4">
                  <div>
                    <p className="text-xs font-black" style={{ color: "var(--color-ink)" }}>Do you have preferred brands?</p>
                    <p className="text-[11px] mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
                      <i className="ri-star-line mr-1" style={{ color: "var(--color-warning)" }} />
                      Select any brands you own or prefer — we'll save them and filter results
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {allComponentBrands.map(({ brand: b, count }) => {
                      const picked = pickedBrands.includes(b);
                      return (
                        <button
                          key={b}
                          onClick={() => setPickedBrands((prev) => picked ? prev.filter((x) => x !== b) : [...prev, b])}
                          className="flex items-center gap-2.5 p-2.5 rounded-xl border text-left cursor-pointer transition-all"
                          style={{
                            background: picked ? "color-mix(in srgb, var(--color-leaf) 10%, var(--color-surface-alt))" : "var(--color-surface-alt)",
                            borderColor: picked ? "var(--color-leaf)" : "var(--color-border)",
                            borderWidth: picked ? 1.5 : 1,
                          }}
                        >
                          <div
                            className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0"
                            style={{ background: picked ? "var(--color-leaf)" : "var(--color-surface-muted)" }}
                          >
                            <span className="text-[9px] font-extrabold" style={{ color: picked ? "white" : "var(--color-ink-muted)" }}>
                              {b.slice(0, 2).toUpperCase()}
                            </span>
                          </div>
                          <span className="text-xs font-bold flex-1 truncate" style={{ color: "var(--color-ink)" }}>{b}</span>
                          <span className="text-[9px] font-semibold flex-shrink-0 px-1 py-0.5 rounded" style={{ color: "var(--color-ink-faint)", background: "var(--color-surface-muted)" }}>{count}</span>
                          {picked && <i className="ri-check-line text-xs flex-shrink-0" style={{ color: "var(--color-leaf)" }} />}
                        </button>
                      );
                    })}
                  </div>
                </div>
                {/* Footer always visible outside scroll */}
                <div className="flex items-center gap-3 px-5 py-4 border-t flex-shrink-0" style={{ borderColor: "var(--color-border)", background: "var(--color-card)" }}>
                  <button
                    onClick={() => { setPickBrandsStep(false); setBrandStep("category"); }}
                    className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold border cursor-pointer whitespace-nowrap"
                    style={{ borderColor: "var(--color-border)", color: "var(--color-ink-muted)", background: "var(--color-surface-alt)" }}
                  >
                    Skip
                  </button>
                  <button
                    onClick={handleSavePickedBrands}
                    disabled={savingBrands}
                    className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap transition-all hover:opacity-90 disabled:opacity-50"
                    style={{ background: pickedBrands.length > 0 ? "var(--color-leaf)" : "var(--color-build)" }}
                  >
                    {savingBrands ? (
                      <><div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />Saving...</>
                    ) : pickedBrands.length > 0 ? (
                      <><i className="ri-search-line" />Browse {pickedBrands.length} filtered component{pickedBrands.length !== 1 ? "s" : ""}</>
                    ) : (
                      <><i className="ri-arrow-right-line" />Browse all brands</>
                    )}
                  </button>
                </div>
              </>
            )}

            {/* ── Step 2: Brand selection (multi-select, explicit Next) ── */}
            {persona && !brandStep && !pickBrandsStep && effectivePreferredBrands.length > 0 && !isEditItemMode && (
              <>
                <div className="flex-1 overflow-y-auto p-5 flex flex-col gap-3">
                  <p className="text-xs font-bold" style={{ color: "var(--color-ink-muted)" }}>
                    <i className="ri-price-tag-3-line mr-1" style={{ color: "var(--color-build)" }} />
                    Select your brands — check all that apply, then we'll filter results
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => setSelectedBrands((prev) => prev.length === 0 ? effectivePreferredBrands : [])}
                      className="flex items-center gap-3 p-3.5 rounded-2xl border text-left cursor-pointer transition-all hover:opacity-90"
                      style={{
                        background: selectedBrands.length === 0 ? "color-mix(in srgb, var(--color-leaf) 10%, var(--color-surface-alt))" : "var(--color-surface-alt)",
                        borderColor: selectedBrands.length === 0 ? "var(--color-leaf)" : "var(--color-border)",
                      }}
                    >
                      <div className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "var(--color-leaf)" }}>
                        <i className="ri-global-line text-base text-white" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>All brands</p>
                        <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>Browse everything</p>
                      </div>
                      {selectedBrands.length === 0 && <i className="ri-check-line text-sm flex-shrink-0" style={{ color: "var(--color-leaf)" }} />}
                    </button>
                    {effectivePreferredBrands.map((b) => {
                      const isPicked = selectedBrands.includes(b);
                      return (
                        <button
                          key={b}
                          onClick={() => setSelectedBrands((prev) => isPicked ? prev.filter((x) => x !== b) : [...prev, b])}
                          className="relative flex items-center gap-3 p-3.5 rounded-2xl border text-left cursor-pointer transition-all hover:opacity-90"
                          style={{
                            background: isPicked ? "color-mix(in srgb, var(--color-leaf) 10%, var(--color-surface-alt))" : "var(--color-surface-alt)",
                            borderColor: isPicked ? "var(--color-leaf)" : "var(--color-border)",
                          }}
                        >
                          <div className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "var(--color-build)" }}>
                            <span className="text-[10px] font-extrabold text-white">{b.slice(0, 2).toUpperCase()}</span>
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-extrabold truncate" style={{ color: "var(--color-ink)" }}>{b}</p>
                            <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                              {isPicked ? "Selected" : "Tap to select"}
                            </p>
                          </div>
                          {isPicked && <i className="ri-check-line text-sm flex-shrink-0" style={{ color: "var(--color-leaf)" }} />}
                          <button
                            onClick={(e) => { e.stopPropagation(); removeBrandPreference(b); }}
                            className="absolute top-2 right-2 w-5 h-5 flex items-center justify-center rounded-full cursor-pointer flex-shrink-0 z-10"
                            style={{ background: "var(--color-surface-muted)" }}
                            title={`Remove ${b} from saved brands`}
                          >
                            <i className="ri-close-line text-[10px]" style={{ color: "var(--color-ink-faint)" }} />
                          </button>
                        </button>
                      );
                    })}
                  </div>
                </div>
                {/* Footer: Skip (left) + Next (right) — swapped from original */}
                <div className="flex items-center gap-3 px-5 py-4 border-t flex-shrink-0" style={{ borderColor: "var(--color-border)", background: "var(--color-card)" }}>
                  <button
                    onClick={() => { setSelectedBrands([]); setIgnoreBrandFilter(true); setBrandStep("watt-briefing"); }}
                    className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold border cursor-pointer whitespace-nowrap"
                    style={{ borderColor: "var(--color-border)", color: "var(--color-ink-muted)", background: "var(--color-surface-alt)" }}
                  >
                    Skip — show all
                  </button>
                  <button
                    onClick={() => { setPickBrandsStep(true); setPickedBrands([...effectivePreferredBrands]); }}
                    className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold border cursor-pointer whitespace-nowrap"
                    style={{ borderColor: "var(--color-leaf)", color: "var(--color-leaf)", background: "color-mix(in srgb, var(--color-leaf) 8%, var(--color-surface-alt))" }}
                  >
                    <i className="ri-edit-2-line mr-1" />Edit saved
                  </button>
                  <button
                    onClick={() => {
                      setIgnoreBrandFilter(selectedBrands.length === 0);
                      // For sizing persona with loads, route through watt briefing
                      if (persona === "sizing" && hasLoads && !wattBriefingSeen) {
                        setBrandStep("watt-briefing");
                      } else {
                        setBrandStep("category");
                      }
                    }}
                    className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap transition-all hover:opacity-90"
                    style={{ background: selectedBrands.length > 0 ? "var(--color-leaf)" : "var(--color-build)" }}
                  >
                    {selectedBrands.length > 0 ? (
                      <><i className="ri-arrow-right-line" />Next — {selectedBrands.length} brand{selectedBrands.length !== 1 ? "s" : ""} selected</>
                    ) : (
                      <><i className="ri-arrow-right-line" />Next — all brands</>
                    )}
                  </button>
                </div>
              </>
            )}

            {/* ── Step 2b: Watt worst-case briefing (sizing persona, after brand selection) ── */}
            {persona === "sizing" && brandStep === "watt-briefing" && hasLoads && !isEditItemMode && !activeCategory && !configuringItem && !richPanelActive && (() => {
              const peakLoadW = Math.max((acConcurrentPeakW ?? 0), (concurrentPeakW ?? 0));
              const worstSeasonLabel = sizingSeason ?? "Winter";
              const worstSunHours = sunHours && sunHours > 0 ? sunHours : effectiveSunHours;
              const scenarioDesc = autonomySource.type === "seasonal"
                ? `${autonomySource.maxDays} day${autonomySource.maxDays !== 1 ? "s" : ""} without charging`
                : `${autonomyDays} day${autonomyDays !== 1 ? "s" : ""} autonomy`;
              const hasShore = !!(system as Record<string, unknown>)?.shorePower;
              const aiInv = safeInventory((system as Record<string, unknown>)?.atomicInventory);
              const hasAltCharging = (system as Record<string, unknown>)?.alternator?.hasAlternator === true
                || aiInv.dcdcChargers.length > 0
                || aiInv.chargeControllers.some((c) => c.sourceAlternator);
              const hasInvCharger = aiInv.inverters.some((i) => i.hasCharger) || aiInv.chargeControllers.some((c) => (c.controllerType as string).includes("ac"));
              return (
                <div className="flex-1 overflow-y-auto p-5 flex flex-col gap-4">
                  <div className="rounded-2xl p-4" style={{ background: "linear-gradient(135deg, #1c2b1e 0%, #2d4a32 100%)" }}>
                    <div className="flex items-center gap-2 mb-3">
                      <div className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "rgba(255,255,255,0.12)" }}>
                        <i className="ri-sparkling-2-line text-base" style={{ color: "var(--color-warning)" }} />
                      </div>
                      <div>
                        <p className="text-sm font-black text-white">Watt's worst-case briefing</p>
                        <p className="text-[10px] text-white/60">What you need to meet peak loads in the worst season</p>
                      </div>
                    </div>
                    <p className="text-[10px] leading-relaxed text-white/75 mb-4">
                      This assumes your worst-case scenario:{" "}
                      <strong className="text-white">{worstSeasonLabel}</strong> with{" "}
                      <strong className="text-white">{worstSunHours}h sun/day</strong>, covering{" "}
                      <strong className="text-white">{scenarioDesc}</strong>.
                      {autonomySource.type === "default" && (
                        <span className="text-[9px] text-white/50"> (default — set location for accuracy)</span>
                      )}
                    </p>
                    <div className="grid grid-cols-2 gap-2 mb-3">
                      <div className="rounded-xl p-2.5" style={{ background: "rgba(255,255,255,0.08)" }}>
                        <div className="flex items-center gap-1.5 mb-0.5">
                          <i className="ri-battery-2-charge-line text-[10px]" style={{ color: "var(--color-success)" }} />
                          <span className="text-[9px] font-bold uppercase tracking-wider text-white/50">Battery</span>
                        </div>
                        <p className="text-[11px] font-extrabold text-white">~{bAh > 0 ? `${bAh}Ah LiFePO₄` : "—"}</p>
                        <p className="text-[8px] text-white/45 mt-0.5">{bAh > 0 ? `${Math.round(effectiveDailyWh)}Wh/day × ${autonomyDays}d / ${voltage}V / 0.9` : "Add loads first"}</p>
                      </div>
                      <div className="rounded-xl p-2.5" style={{ background: "rgba(255,255,255,0.08)" }}>
                        <div className="flex items-center gap-1.5 mb-0.5">
                          <i className="ri-sun-line text-[10px]" style={{ color: "var(--color-warning)" }} />
                          <span className="text-[9px] font-bold uppercase tracking-wider text-white/50">Solar</span>
                        </div>
                        <p className="text-[11px] font-extrabold text-white">~{sW > 0 ? `${sW}W` : "—"}</p>
                        <p className="text-[8px] text-white/45 mt-0.5">{sW > 0 ? `${Math.round(effectiveDailyWh)}Wh/day / ${worstSunHours}h / 0.65` : "Add loads first"}</p>
                      </div>
                      <div className="rounded-xl p-2.5" style={{ background: "rgba(255,255,255,0.08)" }}>
                        <div className="flex items-center gap-1.5 mb-0.5">
                          <i className="ri-flashlight-line text-[10px]" style={{ color: "var(--color-learn)" }} />
                          <span className="text-[9px] font-bold uppercase tracking-wider text-white/50">Inverter</span>
                        </div>
                        <p className="text-[11px] font-extrabold text-white">~{iW > 0 ? `${iW}W` : "—"}</p>
                        <p className="text-[8px] text-white/45 mt-0.5">{peakLoadW > 0 ? `${peakLoadW}W AC peak` : "No AC loads detected"}</p>
                      </div>
                      <div className="rounded-xl p-2.5" style={{ background: "rgba(255,255,255,0.08)" }}>
                        <div className="flex items-center gap-1.5 mb-0.5">
                          <i className="ri-cpu-line text-[10px]" style={{ color: "var(--color-build)" }} />
                          <span className="text-[9px] font-bold uppercase tracking-wider text-white/50">MPPT Charger</span>
                        </div>
                        <p className="text-[11px] font-extrabold text-white">~{mA > 0 ? `${mA}A` : "—"}</p>
                        <p className="text-[8px] text-white/45 mt-0.5">{mA > 0 ? `${sW}W × 0.65 / ${voltage}V` : "Add solar first"}</p>
                      </div>
                    </div>
                    {(hasShore || hasAltCharging || hasInvCharger) && (
                      <div className="rounded-lg px-3 py-2 flex items-start gap-2" style={{ background: "rgba(255,255,255,0.06)" }}>
                        <i className="ri-plug-line text-[10px] mt-0.5 flex-shrink-0 text-white/50" />
                        <div className="text-[9px] leading-relaxed text-white/55">
                          Your rig has{" "}
                          {[hasAltCharging && "alternator charging", hasInvCharger && "inverter-charger", hasShore && "shore power"].filter(Boolean).join(" + ")}{" "}
                          &mdash; these can compensate for shortfalls while driving or plugged in.
                        </div>
                      </div>
                    )}
                  </div>
                  {hasLoads && (
                    <div className="rounded-xl border p-3.5" style={{ background: "var(--color-surface-alt)", borderColor: "var(--color-border)" }}>
                      <p className="text-[10px] font-bold mb-2" style={{ color: "var(--color-ink-muted)" }}>
                        <i className="ri-database-2-line mr-1" style={{ color: "var(--color-build)" }} />Real product match
                      </p>
                      <div className="space-y-1.5">
                        <div className="flex justify-between text-[10px]">
                          <span style={{ color: "var(--color-ink-faint)" }}>Battery</span>
                          <span className="font-semibold" style={{ color: "var(--color-success)" }}>{dbRoundedBattery?.config ?? `${bAh}Ah target`}</span>
                        </div>
                        <div className="flex justify-between text-[10px]">
                          <span style={{ color: "var(--color-ink-faint)" }}>Solar</span>
                          <span className="font-semibold" style={{ color: "var(--color-warning)" }}>{dbRoundedSolar?.config ?? `${sW}W target`}{hasExistingSolar && ` · ${existingSolarW}W existing`}</span>
                        </div>
                        {iW > 0 && (
                          <div className="flex justify-between text-[10px]">
                            <span style={{ color: "var(--color-ink-faint)" }}>Inverter</span>
                            <span className="font-semibold" style={{ color: "var(--color-learn)" }}>{iW}W pure sine</span>
                          </div>
                        )}
                        {mA > 0 && (
                          <div className="flex justify-between text-[10px]">
                            <span style={{ color: "var(--color-ink-faint)" }}>MPPT</span>
                            <span className="font-semibold" style={{ color: "var(--color-build)" }}>{mA}A</span>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                  {!hasLoads && (
                    <div className="rounded-xl border p-3.5 flex items-start gap-3" style={{ background: "color-mix(in srgb, var(--color-warning) 5%, var(--color-surface))", borderColor: "color-mix(in srgb, var(--color-warning) 15%, var(--color-border))" }}>
                      <i className="ri-alert-line text-sm mt-0.5 flex-shrink-0" style={{ color: "var(--color-warning)" }} />
                      <div>
                        <p className="text-xs font-bold" style={{ color: "var(--color-warning)" }}>No loads yet</p>
                        <p className="text-[10px] leading-relaxed mt-0.5" style={{ color: "var(--color-ink-muted)" }}>Add your appliances in the Loads tab first, then come back for accurate sizing recommendations.</p>
                      </div>
                    </div>
                  )}
                  <div className="flex items-center gap-3 pt-2">
                    <button onClick={() => { setBrandStep(null); setSelectedBrands([]); }} className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold border cursor-pointer whitespace-nowrap" style={{ borderColor: "var(--color-border)", color: "var(--color-ink-muted)", background: "var(--color-surface-alt)" }}>
                      <i className="ri-arrow-left-line text-xs" />Back
                    </button>
                    <button onClick={() => { setWattBriefingSeen(true); setBrandStep("category"); }} disabled={!hasLoads} className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap transition-all hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed" style={{ background: "var(--color-build)" }}>
                      <i className="ri-search-line" />Browse Products
                    </button>
                  </div>
                </div>
              );
            })()}

            {/* ── Step 2c: Category grid (brand selected or no preferred brands) ── */}
            {(brandStep === "category" || (persona && !pickBrandsStep && effectivePreferredBrands.length === 0)) && !activeCategory && !configuringItem && !richPanelActive && (
              <div className="flex-1 overflow-y-auto p-5 flex flex-col gap-4">
                {/* Active brand filter indicator + edit/clear */}
                {(selectedBrands.length > 0 || effectivePreferredBrands.length > 0) && (
                  <div className="flex items-center gap-2 flex-wrap">
                    {selectedBrands.length > 0 ? (
                      <>
                        {selectedBrands.map((b) => (
                          <div key={b} className="flex items-center gap-1.5 px-2.5 py-1 rounded-full" style={{ background: "color-mix(in srgb, var(--color-leaf) 10%, var(--color-surface-alt))", border: "1px solid var(--color-leaf)" }}>
                            <i className="ri-price-tag-3-line text-[9px]" style={{ color: "var(--color-leaf)" }} />
                            <span className="text-[9px] font-bold" style={{ color: "var(--color-leaf)" }}>{b}</span>
                            <button
                              onClick={() => setSelectedBrands((prev) => prev.filter((x) => x !== b))}
                              className="ml-0.5 w-3.5 h-3.5 flex items-center justify-center rounded-full cursor-pointer"
                              style={{ background: "var(--color-leaf)" }}
                            >
                              <i className="ri-close-line text-[8px] text-white" />
                            </button>
                          </div>
                        ))}
                      </>
                    ) : (
                      <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full" style={{ background: "var(--color-surface-muted)", border: "1px solid var(--color-border)" }}>
                        <i className="ri-global-line text-[9px]" style={{ color: "var(--color-ink-faint)" }} />
                        <span className="text-[9px] font-bold" style={{ color: "var(--color-ink-muted)" }}>All brands</span>
                      </div>
                    )}
                    <button
                      onClick={() => { setBrandStep(null); setSelectedBrands([]); setIgnoreBrandFilter(false); }}
                      className="text-[9px] font-bold px-2 py-1 rounded-full cursor-pointer whitespace-nowrap transition-all"
                      style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)", border: "1px dashed var(--color-border)" }}
                    >
                      <i className="ri-edit-2-line mr-0.5" />Change brands
                    </button>
                    {selectedBrands.length > 0 && (
                      <button
                        onClick={() => { setSelectedBrands([]); setIgnoreBrandFilter(true); }}
                        className="text-[9px] font-bold px-2 py-1 rounded-full cursor-pointer whitespace-nowrap transition-all"
                        style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-faint)", border: "1px solid var(--color-border)" }}
                      >
                        <i className="ri-close-line mr-0.5" />Clear filter
                      </button>
                    )}
                  </div>
                )}
                {/* Sizing summary for sizing persona */}
                {persona === "sizing" && hasLoads && (
                  <div
                    className="rounded-2xl p-4"
                    style={{ background: "linear-gradient(135deg, #1c2b1e 0%, #2d4a32 100%)" }}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-[10px] font-bold text-white/70 uppercase tracking-wider">
                        Sizing context
                      </p>
                      {autonomySource.type === "default" && (
                        <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "rgba(255,255,255,0.12)", color: "rgba(255,255,255,0.55)" }}>
                          default
                        </span>
                      )}
                    </div>
                    <p className="text-[10px] leading-relaxed text-white/80 mb-3">
                      {sizingSeason && <span className="capitalize">{sizingSeason} sizing</span>}
                      {sizingSeason && primaryUseLabel && " · "}
                      {primaryUseLabel}
                      {autonomySource.type === "seasonal" && (
                        <span>
                          {" · "}
                          {autonomySource.entries.length > 1
                            ? `up to ${autonomySource.maxDays} day${autonomySource.maxDays !== 1 ? "s" : ""} autonomy (${autonomySource.entries.map((e) => `${e.season}: ${e.days}`).join(", ")})`
                            : `${autonomySource.maxDays} day${autonomySource.maxDays !== 1 ? "s" : ""} autonomy`
                          }
                        </span>
                      )}
                      {autonomySource.type === "primaryUse" && (
                        <span>
                          {" · "}{autonomySource.label} = {autonomySource.days} day{autonomySource.days !== 1 ? "s" : ""} autonomy
                        </span>
                      )}
                      {autonomySource.type === "explicit" && (
                        <span>
                          {" · "}{autonomySource.days} day{autonomySource.days !== 1 ? "s" : ""} autonomy (manual)
                        </span>
                      )}
                      {autonomySource.type === "default" && (
                        <span>
                          {" · "}1 day autonomy (default — set in location for accuracy)
                        </span>
                      )}
                      {" — "}
                      {effectiveDailyWh >= 1000
                        ? `${(effectiveDailyWh / 1000).toFixed(1)}kWh/day`
                        : `${Math.round(effectiveDailyWh)}Wh/day`}
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      {sizingCategories.map((cat) => (
                        <div key={cat.capability} className="rounded-xl p-2.5 relative" style={{ background: "rgba(255,255,255,0.08)" }}>
                          {cat.recommendedLabel && (
                            <span className="absolute top-1.5 right-1.5 text-[7px] font-bold px-1 py-0.5 rounded-full" style={{ background: cat.color, color: "white" }}>
                              sized
                            </span>
                          )}
                          <div className="flex items-center gap-1.5 mb-0.5">
                            <i className={`${cat.icon} text-[10px]`} style={{ color: cat.color }} />
                            <span className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "rgba(255,255,255,0.5)" }}>{cat.title}</span>
                          </div>
                          <p className="text-[11px] font-extrabold text-white">{cat.recommendedLabel ?? "—"}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                  {categoriesToShow.map((cat) => (
                    <button
                      key={cat.capability}
                      onClick={() => setActiveCategory(cat)}
                      className="flex items-center gap-3 p-3.5 rounded-2xl border text-left cursor-pointer transition-all hover:opacity-90"
                      style={{
                        background: `color-mix(in srgb, ${cat.color} 5%, var(--color-surface-alt))`,
                        borderColor: `color-mix(in srgb, ${cat.color} 20%, var(--color-border))`,
                      }}
                    >
                      <div
                        className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0"
                        style={{ background: `color-mix(in srgb, ${cat.color} 14%, transparent)` }}
                      >
                        <i className={`${cat.icon} text-base`} style={{ color: cat.color }} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-extrabold" style={{ color: "var(--color-ink)" }}>{cat.title}</p>
                        {persona !== "sizing" && cat.recommendedLabel && (
                          <p className="text-[9px] font-semibold mt-0.5" style={{ color: cat.color }}>{cat.recommendedLabel}</p>
                        )}
                      </div>
                      <i className="ri-arrow-right-s-line text-sm flex-shrink-0" style={{ color: "var(--color-ink-faint)" }} />
                    </button>
                  ))}
                </div>

                {onAskWattToBuild && persona === "sizing" && (
                  <button
                    onClick={() => { onClose(); onAskWattToBuild(); }}
                    className="w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap transition-all hover:opacity-90"
                    style={{ background: "linear-gradient(135deg, var(--color-travel) 0%, color-mix(in srgb, var(--color-travel) 70%, var(--color-build)) 100%)" }}
                  >
                    <i className="ri-robot-2-line" />
                    Or let Watt build your entire system
                  </button>
                )}

                <button
                  onClick={() => { onClose(); }}
                  className="w-full py-2.5 rounded-xl text-xs font-bold border cursor-pointer whitespace-nowrap"
                  style={{ borderColor: "var(--color-border)", color: "var(--color-ink-muted)", background: "var(--color-surface-alt)" }}
                >
                  <i className="ri-close-line mr-1.5" />
                  Cancel
                </button>
              </div>
            )}

            {/* ── Step 3: Inline product browser ── */}
            {activeCategory && !configuringItem && !richPanelActive && !reviewData && (() => {
              const isSolar = activeCategory.categories.includes("solar_panel");
              const browserTarget = persona === "sizing" && sizingTarget
                ? (isSolar && hasExistingSolar
                  ? { ...sizingTarget, solarW: remainingSolarW || null, derivation: `${sizingTarget.derivation} · ${existingSolarW}W already from ${ai.solarArrays.length} existing array${ai.solarArrays.length !== 1 ? "s" : ""} (${existingSolarCoversPercent}% covered)` }
                  : sizingTarget)
                : undefined;
              return (
              <InlineBrowser
                cat={activeCategory}
                voltage={voltage}
                onSelect={handleProductSelect}
                preferredBrands={effectiveBrandsForBrowser}
                sizingTarget={browserTarget}
                existingInverterW={inventoryPeakInverterW(ai) > 0 ? inventoryPeakInverterW(ai) : (iW > 0 ? iW : null)}
                system={system}
                existingSolarW={existingSolarW}
                existingSolarArrayCount={ai.solarArrays.length}
                hasInverterCharger={hasInverterCharger}
                hasAlternator={hasAlternator}
                regionCode={regionCode}
              />
              );
            })()}

            {/* ── Review step ── */}
            {reviewData && (
              <div className="flex-1 overflow-y-auto p-5">
                {/* Battery review */}
                {reviewData.type === "battery" && (() => {
                  const { battery: bat, richConfigItem: rci } = reviewData.data;
                  const bankV = bat.nominalVoltage * bat.seriesCount;
                  const bankAh = bat.nominalAh * bat.parallelCount;
                  const chemLower = (bat.chemistry ?? "").toLowerCase();
                  const energyVoltage = chemLower === "lifepo4"
                    ? (bat.nominalVoltage <= 15 ? 12.8 : 25.6) * bat.seriesCount
                    : bankV;
                  const bankWh = energyVoltage * bankAh;
                  const usableWh = chemLower === "lifepo4" ? bankWh * 0.9 : bankWh * 0.5;
                  const totalUnits = bat.seriesCount * bat.parallelCount;
                  const targetAh = sizingTarget?.batteryAh;
                  const meetsTarget = targetAh != null ? bankAh >= targetAh * 0.9 : null;
                  return (
                    <div className="space-y-4">
                      <div className="rounded-2xl border p-4" style={{ background: "color-mix(in srgb, var(--color-success) 4%, var(--color-surface))", borderColor: "color-mix(in srgb, var(--color-success) 20%, var(--color-border))" }}>
                        <div className="flex items-center gap-2 mb-3">
                          <div className="w-8 h-8 flex items-center justify-center rounded-xl" style={{ background: "color-mix(in srgb, var(--color-success) 12%, var(--color-surface))" }}>
                            <i className="ri-battery-2-charge-line text-sm" style={{ color: "var(--color-success)" }} />
                          </div>
                          <div>
                            <p className="text-sm font-black" style={{ color: "var(--color-ink)" }}>{rci.brand} {rci.model_name}</p>
                            <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>{bat.seriesCount}S × {bat.parallelCount}P = {totalUnits} {totalUnits === 1 ? "unit" : "units"}</p>
                          </div>
                        </div>
                        {/* Target vs actual — prominent traffic light */}
                        {sizingTarget?.batteryAh && (
                          <div className="mb-3 rounded-xl p-3 flex items-center gap-3" style={{
                            background: bankAh >= sizingTarget.batteryAh * 0.9
                              ? "color-mix(in srgb, var(--color-success) 10%, var(--color-surface))"
                              : "color-mix(in srgb, var(--color-warning) 10%, var(--color-surface))",
                            border: `1.5px solid ${bankAh >= sizingTarget.batteryAh * 0.9 ? "var(--color-success)" : "var(--color-warning)"}`
                          }}>
                            <div className="w-8 h-8 flex items-center justify-center rounded-full flex-shrink-0" style={{ background: bankAh >= sizingTarget.batteryAh * 0.9 ? "var(--color-success)" : "var(--color-warning)" }}>
                              <i className={`${bankAh >= sizingTarget.batteryAh * 0.9 ? "ri-check-line" : "ri-alert-line"} text-sm text-white`} />
                            </div>
                            <div className="flex-1">
                              <p className="text-xs font-black" style={{ color: bankAh >= sizingTarget.batteryAh * 0.9 ? "var(--color-success)" : "var(--color-warning)" }}>
                                {bankAh >= sizingTarget.batteryAh * 0.9 ? `${bankAh}Ah — meets ~${sizingTarget.batteryAh}Ah target` : `${bankAh}Ah vs ~${sizingTarget.batteryAh}Ah target`}
                              </p>
                              {sizingTarget.derivation && (
                                <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>{sizingTarget.derivation}</p>
                              )}
                            </div>
                          </div>
                        )}
                        <div className="grid grid-cols-2 gap-x-3 gap-y-2">
                          <div><p className="text-lg font-black" style={{ color: "var(--color-ink)" }}>{bankV}V</p><p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>Bank voltage</p></div>
                          <div><p className="text-lg font-black" style={{ color: "var(--color-ink)" }}>{bankAh}Ah</p><p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>Capacity</p></div>
                          <div><p className="text-lg font-black" style={{ color: "var(--color-ink)" }}>{(bankWh / 1000).toFixed(1)}kWh</p><p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>Total</p></div>
                          <div><p className="text-lg font-black" style={{ color: "var(--color-success)" }}>{(usableWh / 1000).toFixed(1)}kWh</p><p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>Usable ({chemLower === "lifepo4" ? "90%" : "50%"} DoD)</p></div>
                        </div>
                      </div>

                      {/* Full compat check — discharge vs inverter draw */}
                      {(() => {
                        // Inverter draw compatibility
                        const existingInvW = inventoryPeakInverterW(ai);
                        const inverterDrawW = (existingInvW > 0 ? existingInvW : iW) || 0;
                        if (inverterDrawW <= 0) return null;
                        const invDcDrawA = Math.round((inverterDrawW / voltage) * 1.1);
                        const bankMaxDischargeA = bat.parallelCount * (bat.maxDischargeA ?? Math.round(bat.nominalAh * ((bat.chemistry ?? "").toLowerCase() === "lifepo4" ? 1.0 : 0.5)));
                        const exceedsDis = invDcDrawA > bankMaxDischargeA;
                        const closeToDis = !exceedsDis && invDcDrawA > bankMaxDischargeA * 0.85;
                        if (!exceedsDis && !closeToDis) return null;
                        return (
                          <div className="rounded-xl border p-3 flex items-start gap-2" style={{ background: exceedsDis ? "color-mix(in srgb, var(--color-danger) 6%, var(--color-surface))" : "color-mix(in srgb, var(--color-warning) 6%, var(--color-surface))", borderColor: exceedsDis ? "color-mix(in srgb, var(--color-danger) 30%, var(--color-border))" : "color-mix(in srgb, var(--color-warning) 30%, var(--color-border))" }}>
                            <i className={`${exceedsDis ? "ri-error-warning-line" : "ri-alert-line"} text-sm flex-shrink-0 mt-0.5`} style={{ color: exceedsDis ? "var(--color-danger)" : "var(--color-warning)" }} />
                            <div>
                              <p className="text-[11px] font-bold" style={{ color: exceedsDis ? "var(--color-danger)" : "var(--color-warning)" }}>
                                {exceedsDis ? "Bank max discharge exceeded by inverter" : "Inverter draw close to bank limit"}
                              </p>
                              <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
                                {existingInvW > 0 ? "Your" : "Proposed"} {inverterDrawW}W inverter draws ~{invDcDrawA}A DC
                                {" "}&mdash; bank max is {bankMaxDischargeA}A.
                                {exceedsDis ? ` Add ${Math.ceil((invDcDrawA - bankMaxDischargeA) / (bat.maxDischargeA ?? Math.round(bat.nominalAh)))} more parallel ${rci.brand} units, or consider 24V.` : " Little headroom for other loads."}
                              </p>
                            </div>
                          </div>
                        );
                      })()}

                      {/* Shortfall solutions based on rig charging sources */}
                      {meetsTarget === false && targetAh != null && (() => {
                        const shortfallAh = targetAh - bankAh;
                        const shortfallUnits = Math.ceil(shortfallAh / bat.nominalAh);
                        const hasShorePower = !!(system as Record<string, unknown>)?.shorePower;
                        const aiInv = safeInventory((system as Record<string, unknown>)?.atomicInventory);
                        const hasAlternator = (system as Record<string, unknown>)?.alternator?.hasAlternator === true
                          || aiInv.dcdcChargers.length > 0
                          || aiInv.chargeControllers.some((c) => c.sourceAlternator);
                        const hasInverterCharger = aiInv.inverters.some((i) => i.hasCharger) || aiInv.chargeControllers.some((c) => (c.controllerType as string).includes("ac"));
                        const solutions: Array<{ icon: string; text: string; color: string }> = [];
                        solutions.push({ icon: "ri-add-box-line", text: `Add ${shortfallUnits} more ${rci.brand} ${bat.nominalAh}Ah unit${shortfallUnits > 1 ? "s" : ""} in parallel to meet target`, color: "var(--color-success)" });
                        if (hasShorePower || hasInverterCharger) {
                          solutions.push({ icon: "ri-plug-line", text: "Your shore power inlet can compensate — connect at camp to top up overnight", color: "var(--color-learn)" });
                        }
                        if (hasAlternator) {
                          solutions.push({ icon: "ri-car-line", text: "Your alternator/DC-DC charger can recover deficit while driving", color: "var(--color-ink-muted)" });
                        }
                        if (!hasShorePower && !hasInverterCharger) {
                          solutions.push({ icon: "ri-plug-2-line", text: "No shore power detected — consider adding an AC charger or inverter-charger for campsite top-ups", color: "var(--color-warning)" });
                        }
                        if (!hasAlternator) {
                          solutions.push({ icon: "ri-car-line", text: "No alternator charging detected — a DC-DC charger would recover shortfall while driving", color: "var(--color-warning)" });
                        }
                        return (
                          <div className="rounded-xl border p-3 space-y-2" style={{ background: "color-mix(in srgb, var(--color-warning) 5%, var(--color-surface))", borderColor: "color-mix(in srgb, var(--color-warning) 20%, var(--color-border))" }}>
                            <p className="text-[10px] font-bold" style={{ color: "var(--color-warning)" }}>
                              <i className="ri-lightbulb-flash-line mr-1" />{shortfallAh}Ah short — options to meet target:
                            </p>
                            {solutions.slice(0, 3).map((s, i) => (
                              <div key={i} className="flex items-start gap-2">
                                <i className={`${s.icon} text-[10px] flex-shrink-0 mt-0.5`} style={{ color: s.color }} />
                                <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{s.text}</p>
                              </div>
                            ))}
                          </div>
                        );
                      })()}

                      {/* Cycle life on review */}
                      {(() => {
                        const cl = getCycleLifeLabel(rci);
                        if (!cl) return null;
                        return (
                          <div className="rounded-lg px-3 py-2 flex items-center gap-2" style={{ background: "color-mix(in srgb, var(--color-learn) 6%, var(--color-surface))", border: "1px solid color-mix(in srgb, var(--color-learn) 20%, var(--color-border))" }}>
                            <i className="ri-repeat-line text-sm flex-shrink-0" style={{ color: "var(--color-learn)" }} />
                            <div>
                              <p className="text-[10px] font-bold" style={{ color: "var(--color-learn)" }}>Cycle life: {cl}</p>
                              <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>LiFePO₄ outlasts AGM by 5–10× at same DoD</p>
                            </div>
                          </div>
                        );
                      })()}

                      {/* Sizing comparison */}
                      {sizingTarget && persona === "sizing" && (
                        <div className="rounded-2xl border p-4" style={{
                          background: meetsTarget === true
                            ? "color-mix(in srgb, var(--color-success) 6%, var(--color-surface))"
                            : meetsTarget === false
                              ? "color-mix(in srgb, var(--color-warning) 6%, var(--color-surface))"
                              : "var(--color-surface-alt)",
                          borderColor: meetsTarget === true
                            ? "color-mix(in srgb, var(--color-success) 25%, var(--color-border))"
                            : meetsTarget === false
                              ? "color-mix(in srgb, var(--color-warning) 25%, var(--color-border))"
                              : "var(--color-border)",
                        }}>
                          <div className="flex items-center gap-2 mb-2">
                            <i className={`${meetsTarget === true ? "ri-check-double-line" : meetsTarget === false ? "ri-alert-line" : "ri-information-line"} text-sm`}
                              style={{ color: meetsTarget === true ? "var(--color-success)" : meetsTarget === false ? "var(--color-warning)" : "var(--color-ink-faint)" }} />
                            <p className="text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>
                              vs Sizing Target
                            </p>
                          </div>
                          {targetAh != null && (
                            <div className="flex items-baseline gap-2 mb-2">
                              <span className="text-sm font-black" style={{ color: meetsTarget === true ? "var(--color-success)" : meetsTarget === false ? "var(--color-warning)" : "var(--color-ink)" }}>
                                ~{targetAh}Ah target
                              </span>
                              <span className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>→</span>
                              <span className="text-sm font-black" style={{ color: "var(--color-ink)" }}>
                                {bankAh}Ah configured
                              </span>
                              {meetsTarget === true && (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-success) 12%, var(--color-surface))", color: "var(--color-success)" }}>
                                  matched ✓
                                </span>
                              )}
                              {meetsTarget === false && (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-warning) 12%, var(--color-surface))", color: "var(--color-warning)" }}>
                                  {bankAh}Ah — {targetAh - bankAh}Ah short
                                </span>
                              )}
                            </div>
                          )}
                          {derivationBattery && (
                            <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
                              <i className="ri-lightbulb-flash-line mr-1" />
                              Based on: {derivationBattery}
                            </p>
                          )}
                        </div>
                      )}

                      {/* For know_what persona — compact summary without target comparison */}
                      {persona === "know_what" && sizingTarget && (
                        <div className="rounded-xl border p-3" style={{ background: "var(--color-surface-alt)", borderColor: "var(--color-border)" }}>
                          <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                            <i className="ri-crosshair-2-line mr-1" style={{ color: "var(--color-ink-faint)" }} />
                            {bankV}V · {bankAh}Ah · {(bankWh / 1000).toFixed(1)}kWh — {bat.seriesCount}S{bat.parallelCount}P topology
                          </p>
                        </div>
                      )}

                      <div className="flex items-center gap-2 pt-2">
                        <button
                          onClick={handleReviewEdit}
                          className="px-4 py-2.5 rounded-xl text-xs font-semibold border cursor-pointer whitespace-nowrap"
                          style={{ borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }}
                        >
                          <i className="ri-arrow-left-line mr-1" />Edit config
                        </button>
                        <button
                          onClick={handleReviewConfirm}
                          className="flex-1 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap"
                          style={{ background: "var(--color-success)" }}
                        >
                          <i className="ri-add-line mr-1" />Add to Rig
                        </button>
                      </div>
                    </div>
                  );
                })()}

                {/* Solar review */}
                {reviewData.type === "solar" && (() => {
                  const { array: arr, richConfigItem: rci } = reviewData.data;
                  const totalW = arr.wattsPerPanel * arr.qty;
                  const totalPanels = arr.seriesCount * arr.parallelCount;
                  const targetW = sizingTarget?.solarW;
                  const meetsTarget = targetW != null ? totalW >= targetW * 0.85 : null;
                  return (
                    <div className="space-y-4">
                      <div className="rounded-2xl border p-4" style={{ background: "color-mix(in srgb, var(--color-warning) 4%, var(--color-surface))", borderColor: "color-mix(in srgb, var(--color-warning) 20%, var(--color-border))" }}>
                        <div className="flex items-center gap-2 mb-3">
                          <div className="w-8 h-8 flex items-center justify-center rounded-xl" style={{ background: "color-mix(in srgb, var(--color-warning) 12%, var(--color-surface))" }}>
                            <i className="ri-sun-line text-sm" style={{ color: "var(--color-warning)" }} />
                          </div>
                          <div>
                            <p className="text-sm font-black" style={{ color: "var(--color-ink)" }}>{rci.brand} {rci.model_name}</p>
                            <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>{arr.seriesCount}S × {arr.parallelCount}P = {totalPanels} {totalPanels === 1 ? "panel" : "panels"}</p>
                          </div>
                          {sizingSeason && (
                            <span className="ml-auto text-[8px] font-bold px-2 py-0.5 rounded-full flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-learn) 12%, var(--color-surface))", color: "var(--color-learn)" }}>
                              <i className="ri-calendar-line mr-0.5" />{sizingSeason} sizing
                            </span>
                          )}
                        </div>
                        {/* Big numbers: total array power, Voc, Isc */}
                        <div className="grid grid-cols-3 gap-x-3 gap-y-1 mb-2">
                          <div>
                            <p className="text-xl font-black" style={{ color: "var(--color-warning)" }}>{totalW}W</p>
                            <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>Total array</p>
                          </div>
                          <div>
                            <p className="text-xl font-black" style={{ color: "var(--color-ink)" }}>{arr.voc != null ? `${arr.voc * arr.seriesCount}V` : "—"}</p>
                            <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>Array Voc</p>
                          </div>
                          <div>
                            <p className="text-xl font-black" style={{ color: "var(--color-ink)" }}>{arr.isc != null ? `${Math.round(arr.isc * arr.parallelCount * 10) / 10}A` : "—"}</p>
                            <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>Array Isc</p>
                          </div>
                        </div>
                        {/* Per-panel secondary line */}
                        <div className="flex items-center gap-3 flex-wrap text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                          <span>{arr.wattsPerPanel}W per panel</span>
                          {arr.voc != null && <span>Voc {arr.voc}V</span>}
                          {arr.isc != null && <span>Isc {arr.isc}A</span>}
                          {arr.vmp != null && <span>Vmp {arr.vmp}V</span>}
                          {arr.imp != null && <span>Imp {arr.imp}A</span>}
                        </div>
                      </div>

                      {sizingTarget && persona === "sizing" && (
                        <div className="rounded-2xl border p-4" style={{
                          background: meetsTarget === true ? "color-mix(in srgb, var(--color-success) 6%, var(--color-surface))" : meetsTarget === false ? "color-mix(in srgb, var(--color-warning) 6%, var(--color-surface))" : "var(--color-surface-alt)",
                          borderColor: meetsTarget === true ? "color-mix(in srgb, var(--color-success) 25%, var(--color-border))" : meetsTarget === false ? "color-mix(in srgb, var(--color-warning) 25%, var(--color-border))" : "var(--color-border)",
                        }}>
                          <div className="flex items-center gap-2 mb-2">
                            <i className={`${meetsTarget === true ? "ri-check-double-line" : meetsTarget === false ? "ri-alert-line" : "ri-information-line"} text-sm`}
                              style={{ color: meetsTarget === true ? "var(--color-success)" : meetsTarget === false ? "var(--color-warning)" : "var(--color-ink-faint)" }} />
                            <p className="text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>vs Sizing Target</p>
                          </div>
                          {targetW != null && (
                            <div className="flex items-baseline gap-2 mb-2">
                              <span className="text-sm font-black" style={{ color: meetsTarget === true ? "var(--color-success)" : meetsTarget === false ? "var(--color-warning)" : "var(--color-ink)" }}>
                                ~{targetW}W target
                              </span>
                              <span className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>→</span>
                              <span className="text-sm font-black" style={{ color: "var(--color-ink)" }}>{totalW}W configured</span>
                              {meetsTarget === true && (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-success) 12%, var(--color-surface))", color: "var(--color-success)" }}>matched ✓</span>
                              )}
                              {meetsTarget === false && (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-warning) 12%, var(--color-surface))", color: "var(--color-warning)" }}>
                                  {totalW}W — {targetW - totalW}W short
                                </span>
                              )}
                            </div>
                          )}
                          {derivationSolarWithSeason && (
                            <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
                              <i className="ri-lightbulb-flash-line mr-1" />{derivationSolarWithSeason}
                            </p>
                          )}
                          {/* Existing arrays awareness */}
                          {hasExistingSolar && sizingTarget?.solarW && (
                            <div className="mt-2 rounded-lg p-2.5 flex items-start gap-2" style={{ background: "color-mix(in srgb, var(--color-learn) 6%, var(--color-surface))", border: "1px solid color-mix(in srgb, var(--color-learn) 15%, var(--color-border))" }}>
                              <i className="ri-stack-line text-[10px] mt-0.5 flex-shrink-0" style={{ color: "var(--color-learn)" }} />
                              <div>
                                <p className="text-[10px] font-bold" style={{ color: "var(--color-learn)" }}>
                                  Existing {existingSolarW}W already configured
                                </p>
                                <p className="text-[9px] mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
                                  Total after adding: {existingSolarW + totalW}W vs ~{sizingTarget.solarW}W target ({sizingTarget.solarW > 0 ? Math.round((existingSolarW + totalW) / sizingTarget.solarW * 100) : 0}% of target)
                                </p>
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Derating explainer — expandable, panel-only */}
                      <div className="rounded-xl border overflow-hidden" style={{ borderColor: "var(--color-border)" }}>
                        <button
                          onClick={() => setShowSolarDerating(!showSolarDerating)}
                          className="w-full flex items-center justify-between px-4 py-2.5 cursor-pointer"
                          style={{ background: "var(--color-surface-alt)" }}
                        >
                          <div className="flex items-center gap-2">
                            <i className="ri-contrast-drop-2-line text-xs" style={{ color: "var(--color-learn)" }} />
                            <span className="text-[10px] font-bold" style={{ color: "var(--color-ink)" }}>Understand panel derating</span>
                          </div>
                          <i className={showSolarDerating ? "ri-arrow-up-s-line text-xs" : "ri-arrow-down-s-line text-xs"} style={{ color: "var(--color-ink-faint)" }} />
                        </button>
                        {showSolarDerating && (
                          <div className="px-4 py-3 space-y-3 border-t" style={{ borderColor: "var(--color-border)", background: "var(--color-card)" }}>
                            {/* The 0.65 breakdown */}
                            <div>
                              <p className="text-[9px] font-bold uppercase tracking-wider mb-1.5" style={{ color: "var(--color-ink-faint)" }}>How the {sW}W target is derived</p>
                              <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                                <strong style={{ color: "var(--color-ink)" }}>{Math.round(effectiveDailyWh)}Wh/day</strong> ÷ <strong style={{ color: "var(--color-ink)" }}>{effectiveSunHours}h sun</strong> ÷ <strong style={{ color: "var(--color-warning)" }}>0.65 efficiency</strong> = <strong style={{ color: "var(--color-ink)" }}>~{sW}W</strong> of panels needed
                              </p>
                              <p className="text-[9px] mt-1" style={{ color: "var(--color-ink-faint)" }}>
                                The 0.65 factor accounts for real-world losses: temperature (~85%), soiling (~94%), tilt/azimuth, age, wiring (~98%), MPPT (~97%), and battery charge efficiency (~99%).
                              </p>
                            </div>
                            {/* Reverse check */}
                            <div className="rounded-lg p-2.5" style={{ background: "var(--color-surface-alt)" }}>
                              <p className="text-[9px] font-bold uppercase tracking-wider mb-1" style={{ color: "var(--color-ink-faint)" }}>Verification (reverse math)</p>
                              <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                                {sW}W panels × {effectiveSunHours}h sun × 0.65 = <strong style={{ color: "var(--color-success)" }}>~{Math.round(sW * effectiveSunHours * 0.65)}Wh/day</strong> — covers your {Math.round(effectiveDailyWh)}Wh/day load
                              </p>
                            </div>
                            {/* Best-season note */}
                            <div className="rounded-lg p-2.5 flex items-start gap-2" style={{ background: "color-mix(in srgb, var(--color-learn) 4%, var(--color-surface))", border: "1px solid color-mix(in srgb, var(--color-learn) 15%, var(--color-border))" }}>
                              <i className="ri-sun-line text-[10px] mt-0.5 flex-shrink-0" style={{ color: "var(--color-learn)" }} />
                              <div>
                                <p className="text-[10px] font-bold" style={{ color: "var(--color-learn)" }}>{bestSizingSeason} is your best production season</p>
                                <p className="text-[9px] mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
                                  Derating losses are smaller in {bestSizingSeason.toLowerCase()} — panels run cooler, sun angles are better.
                                  {sizingSeason && sizingSeason !== bestSizingSeason ? ` Your sizing target uses ${sizingSeason} (worst case) to ensure year-round coverage.` : ""}
                                </p>
                              </div>
                            </div>
                            {/* Derating breakdown — panel only */}
                            <div>
                              <p className="text-[9px] font-bold uppercase tracking-wider mb-1.5" style={{ color: "var(--color-ink-faint)" }}>Panel-only derating breakdown</p>
                              <div className="space-y-1">
                                {[
                                  { label: "Temperature (ambient + heat rise)", pct: "~10-18%", note: "Panels heat up 25-45°C above ambient", color: "var(--color-warning)" },
                                  { label: "Tilt & azimuth mismatch", pct: "~5-15%", note: "Flat-mounted panels lose 10-15% vs optimal tilt", color: "var(--color-warning)" },
                                  { label: "Soiling (dust/dirt)", pct: "~2-6%", note: "Regular cleaning keeps this low", color: "var(--color-ink-muted)" },
                                  { label: "Panel aging (LID + degradation)", pct: "~0-3%", note: "New panels lose ~2% in year 1, then ~0.5%/yr", color: "var(--color-ink-muted)" },
                                  { label: "Fixed uncertainty buffer", pct: "~2%", note: "Connector losses, mismatch, manufacturing tolerance", color: "var(--color-ink-muted)" },
                                ].map((row, i) => (
                                  <div key={i} className="flex items-center justify-between px-2 py-1 rounded" style={{ background: i % 2 === 0 ? "var(--color-surface-alt)" : "transparent" }}>
                                    <div>
                                      <span className="text-[9px] font-semibold" style={{ color: "var(--color-ink)" }}>{row.label}</span>
                                      <span className="text-[8px] ml-2" style={{ color: "var(--color-ink-faint)" }}>{row.note}</span>
                                    </div>
                                    <span className="text-[9px] font-bold flex-shrink-0" style={{ color: row.color }}>{row.pct}</span>
                                  </div>
                                ))}
                              </div>
                              <p className="text-[8px] mt-2 px-2" style={{ color: "var(--color-ink-faint)" }}>
                                Combined effect: ~65% of nameplate power reaches the battery. This is why we oversize panels by ~1.5×.
                              </p>
                            </div>
                          </div>
                        )}
                      </div>

                      {persona === "know_what" && (
                        <div className="rounded-xl border p-3" style={{ background: "var(--color-surface-alt)", borderColor: "var(--color-border)" }}>
                          <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                            <i className="ri-crosshair-2-line mr-1" style={{ color: "var(--color-ink-faint)" }} />
                            {totalW}W · {arr.seriesCount}S{arr.parallelCount}P · {totalPanels} {totalPanels === 1 ? "panel" : "panels"}
                          </p>
                        </div>
                      )}

                      <div className="flex items-center gap-2 pt-2">
                        <button onClick={handleReviewEdit} className="px-4 py-2.5 rounded-xl text-xs font-semibold border cursor-pointer whitespace-nowrap" style={{ borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }}>
                          <i className="ri-arrow-left-line mr-1" />Edit config
                        </button>
                        <button onClick={handleReviewConfirm} className="flex-1 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap" style={{ background: "var(--color-warning)" }}>
                          <i className="ri-add-line mr-1" />Add to Rig
                        </button>
                      </div>
                    </div>
                  );
                })()}

                {/* Other review */}
                {reviewData.type === "other" && (() => {
                  const { item } = reviewData.data;
                  const cat = item.category ?? "";
                  const isInverter = cat === "inverter" || cat === "inverter_charger" || item.capabilities.includes("ac_inversion");
                  const isMppt = cat === "mppt_charger" || cat === "charge_controller" || item.capabilities.includes("mppt_charging");
                  const targetInverterW = sizingTarget?.inverterW;
                  const targetMpptA = sizingTarget?.mpptA;
                  const meetsInverter = isInverter && targetInverterW != null ? (item.continuous_watts ?? 0) >= targetInverterW * 0.8 : null;
                  const meetsMppt = isMppt && targetMpptA != null ? (item.mppt_charge_current_a ?? 0) >= targetMpptA * 0.8 : null;
                  return (
                    <div className="space-y-4">
                      <div className="rounded-2xl border p-4" style={{ background: "var(--color-surface-alt)", borderColor: "var(--color-border)" }}>
                        <div className="flex items-center gap-2 mb-3">
                          <div className="w-8 h-8 flex items-center justify-center rounded-xl" style={{ background: "var(--color-surface-muted)" }}>
                            <i className="ri-cpu-line text-sm" style={{ color: "var(--color-ink-muted)" }} />
                          </div>
                          <div>
                            <p className="text-sm font-black" style={{ color: "var(--color-ink)" }}>{item.brand} {item.model_name}</p>
                            <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>Qty: {item.userQty ?? 1}</p>
                          </div>
                        </div>
                        {item.continuous_watts != null && (
                          <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{item.continuous_watts}W continuous</p>
                        )}
                        {item.mppt_charge_current_a != null && (
                          <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{item.mppt_charge_current_a}A MPPT</p>
                        )}
                        {item.output_current_a != null && (
                          <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{item.output_current_a}A output</p>
                        )}
                      </div>

                      {sizingTarget && persona === "sizing" && (isInverter || isMppt) && (
                        <div className="rounded-2xl border p-4" style={{ background: "var(--color-surface-alt)", borderColor: "var(--color-border)" }}>
                          <div className="flex items-center gap-2 mb-2">
                            <i className="ri-crosshair-2-line text-sm" style={{ color: "var(--color-ink-faint)" }} />
                            <p className="text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>vs Sizing Target</p>
                          </div>
                          {isInverter && targetInverterW != null && (
                            <div className="flex items-baseline gap-2 mb-2">
                              <span className="text-sm font-black" style={{ color: meetsInverter === true ? "var(--color-success)" : meetsInverter === false ? "var(--color-warning)" : "var(--color-ink)" }}>
                                ~{targetInverterW}W target
                              </span>
                              <span className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>→</span>
                              <span className="text-sm font-black" style={{ color: "var(--color-ink)" }}>{item.continuous_watts ?? "?"}W</span>
                              {meetsInverter === true && <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-success) 12%, var(--color-surface))", color: "var(--color-success)" }}>matched ✓</span>}
                            </div>
                          )}
                          {isMppt && targetMpptA != null && (
                            <div className="flex items-baseline gap-2">
                              <span className="text-sm font-black" style={{ color: meetsMppt === true ? "var(--color-success)" : meetsMppt === false ? "var(--color-warning)" : "var(--color-ink)" }}>
                                ~{targetMpptA}A target
                              </span>
                              <span className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>→</span>
                              <span className="text-sm font-black" style={{ color: "var(--color-ink)" }}>{item.mppt_charge_current_a ?? "?"}A</span>
                              {meetsMppt === true && <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-success) 12%, var(--color-surface))", color: "var(--color-success)" }}>matched ✓</span>}
                            </div>
                          )}
                          {(isInverter && derivationInverter) && (
                            <p className="text-[9px] mt-1" style={{ color: "var(--color-ink-faint)" }}>
                              <i className="ri-lightbulb-flash-line mr-1" />{derivationInverter}
                            </p>
                          )}
                          {(isMppt && derivationMppt) && (
                            <p className="text-[9px] mt-1" style={{ color: "var(--color-ink-faint)" }}>
                              <i className="ri-lightbulb-flash-line mr-1" />{derivationMppt}
                            </p>
                          )}
                        </div>
                      )}

                      <div className="flex items-center gap-2 pt-2">
                        <button onClick={handleReviewEdit} className="px-4 py-2.5 rounded-xl text-xs font-semibold border cursor-pointer whitespace-nowrap" style={{ borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }}>
                          <i className="ri-arrow-left-line mr-1" />Edit config
                        </button>
                        <button onClick={handleReviewConfirm} className="flex-1 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap" style={{ background: "var(--color-build)" }}>
                          <i className="ri-add-line mr-1" />Add to Rig
                        </button>
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}

            {/* ── Step 4: Inline config panel (solar array) ── */}
            {pendingSolarArray && richConfigItem && !reviewData && (
              <div className="flex-1 overflow-y-auto flex flex-col">
                <div className="flex-1 overflow-y-auto p-5">
                  <SolarArrayConfigPanel
                    array={pendingSolarArray}
                    systemVoltage={voltage}
                    onChange={handleSolarConfigured}
                    onLiveChange={(arr) => setLiveSolarArray(arr)}
                    onClose={handleCancelInlineConfig}
                    isPreAdd={isQuickAdd || !isEditItemMode}
                    isInsideModal={isEditItemMode}
                    locationLat={locationProfile?.lat ?? null}
                    regionId={null}
                    rigType={null}
                    availableMpptList={ai.chargeControllers.filter((c) => {
                      const ct = (c.controllerType ?? '') as string;
                      const skipTypes = ['dcdc', 'dcdc_ac', 'ac_charger', 'other'];
                      return !skipTypes.includes(ct) && (c.maxPvVoltage != null || c.maxPvWatts != null || ct.includes('mppt') || ct === 'power_hub' || ct === 'mppt_ac_inv');
                    }).map((c) => ({
                      id: c.id,
                      brand: c.brand,
                      model: c.model,
                      maxChargeA: c.maxChargeA,
                      maxPvVoltage: c.maxPvVoltage,
                      maxPvWatts: c.maxPvWatts,
                      isInverterCharger: false,
                      // Union of both link fields so the count is accurate regardless of drift
                      linkedArrayCount: new Set([
                        ...(c.sourceSolarArrayIds ?? []),
                        ...ai.solarArrays.filter((a) => a.linkedMpptId === c.id).map((a) => a.id),
                      ]).size,
                    }))}
                    existingArrayNames={[]}
                    currentForecastTempC={null}
                    sizingTarget={persona === "sizing" ? sizingTarget : undefined}
                  />
                </div>
                {/* Edit mode footer — shown when SolarArrayConfigPanel hides its own buttons via isInsideModal */}
                {isEditItemMode && (
                  <div className="flex items-center gap-2 px-5 py-4 border-t flex-shrink-0" style={{ borderColor: "var(--color-border)", background: "var(--color-card)" }}>
                    <button
                      onClick={handleCancelInlineConfig}
                      className="px-4 py-2.5 rounded-xl text-xs font-semibold border cursor-pointer whitespace-nowrap"
                      style={{ borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }}
                    >
                      Cancel
                    </button>
                    <button
                      onClick={() => handleSolarConfigured(liveSolarArray ?? pendingSolarArray)}
                      className="flex-1 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap"
                      style={{ background: "var(--color-build)" }}
                    >
                      <i className="ri-check-line mr-1" />Save Changes
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* ── Step 4: Inline config panel (battery) ── */}
            {pendingBattery && richConfigItem && !reviewData && (
              <div className="flex-1 overflow-y-auto p-5">
                <BatteryConfigPanel
                  battery={pendingBattery}
                  systemVoltage={voltage}
                  onChange={handleBatteryConfigured}
                  onClose={handleCancelInlineConfig}
                  isPreAdd={true}
                  sizingTarget={persona === "sizing" ? sizingTarget : undefined}
                  inverterW={iW > 0 ? iW : null}
                  acConcurrentPeakW={acConcurrentPeakW && acConcurrentPeakW > 0 ? acConcurrentPeakW : null}
                />
              </div>
            )}

            {/* ── Step 4: Inline config panel (all other components) ── */}
            {configuringItem && !pendingSolarArray && !pendingBattery && !reviewData && (
              <div className="flex-1 overflow-y-auto p-5">
                <CapabilityConfigPanel
                  item={configuringItem}
                  systemVoltage={voltage}
                  solarArrays={ai.solarArrays}
                  chargeControllers={ai.chargeControllers.map((c) => ({ id: c.id, brand: c.brand, model: c.model, maxChargeA: c.maxChargeA, sourceSolarArrayIds: c.sourceSolarArrayIds }))}
                  batteries={ai.batteries.map((b) => ({ id: b.id, brand: b.brand, model: b.model, chemistry: b.chemistry }))}
                  isEditMode={!!editItem}
                  onConfirm={handleOtherConfigured}
                  onCancel={handleCancelInlineConfig}
                  onRemove={editItem ? () => { handleCancelInlineConfig(); onClose(); } : undefined}
                  locationLat={locationProfile?.lat ?? null}
                  sizingTarget={persona === "sizing" ? sizingTarget : undefined}
                />
              </div>
            )}
          </div>
        </div>
      </Portal>
    </>
  );
}