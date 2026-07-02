import { createContext, useContext, useState, useEffect, useRef, ReactNode } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { useAdminView } from "@/contexts/AdminViewContext";
import { LoadItem, healOrphanedProfiles, loadAllLoadProfilesAsync } from "@/pages/rig-hub/loads/data";
import { DBProduct } from "@/pages/component-wizard/hooks/useProducts";
import { computeSeasonalDailyWh } from "@/components/feature/wizard/loads/calcEngine";

/** Inlined from the now-deleted PanelStringBuilder — kept here as WizardData depends on it */
export interface StringArrayResult {
  strings: Array<{ id: string; panelKey: string; seriesCount: number }>;
  arrayVoc: number | null;
  arrayVmp: number | null;
  arrayIsc: number | null;
  arrayImp: number | null;
  totalWp: number;
  totalPanels: number;
  issues: Array<{ type: "error" | "warn"; message: string }>;
}
import {
  getActiveSystem, OffGridSystem, getLocationProfilesForSystem,
  loadAllSystemsAsync, loadLocationProfilesAsync, LocationProfile,
} from "@/lib/systemData";
import { safeParseJson } from "@/lib/safeStorage";

export type { DBProduct };

interface RegionRow {
  product_id: string;
  region_code: string;
  sku: string | null;
}

interface PricingRow {
  product_id: string;
  region_code: string;
  currency_code: string;
  price_min: number | null;
  price_max: number | null;
  updated_at: string | null;
}

function attachRegionalData(
  products: DBProduct[],
  userRegion: string,
  data: { regions: RegionRow[]; pricing: PricingRow[] }
): DBProduct[] {
  const { regions, pricing } = data;
  const regionsByProduct: Record<string, RegionRow[]> = {};
  for (const r of regions) {
    if (!regionsByProduct[r.product_id]) regionsByProduct[r.product_id] = [];
    regionsByProduct[r.product_id].push(r);
  }
  const pricingByProduct: Record<string, PricingRow[]> = {};
  for (const p of pricing) {
    if (!pricingByProduct[p.product_id]) pricingByProduct[p.product_id] = [];
    pricingByProduct[p.product_id].push(p);
  }
  return products.map((product) => {
    const productRegions = regionsByProduct[product.id] ?? [];
    const productPricing = pricingByProduct[product.id] ?? [];
    const availableRegions = productRegions.map((r) => r.region_code);
    const exactRegionRow = productRegions.find((r) => r.region_code === userRegion);
    const globalRegionRow = productRegions.find((r) => r.region_code === "GLOBAL");
    const matchedRegionRow = exactRegionRow ?? globalRegionRow ?? null;
    const exactPricing = productPricing.find((p) => p.region_code === userRegion);
    const globalPricing = productPricing.find((p) => p.region_code === "GLOBAL");
    const matchedPricing = exactPricing ?? globalPricing ?? null;
    return {
      ...product,
      regional: {
        availableRegions,
        regionalSku: matchedRegionRow?.sku ?? null,
        priceMin: matchedPricing?.price_min ?? null,
        priceMax: matchedPricing?.price_max ?? null,
        currency: matchedPricing?.currency_code ?? null,
        priceUpdatedAt: matchedPricing?.updated_at ?? null,
      },
    };
  });
}

export interface SavedSetupSummary {
  id: string;
  name: string;
  system_type: string;
  system_label: string;
  system_color: string;
  voltage: number;
  selected_seasons: string[];
  avg_sun_hours: number | null;
  location_name: string;
  location_country: string | null;
  autonomy_days: number | null;
  saved_at: string;
  mount_type: string | null;
  tilt_angle: number | null;
  roof_direction: number | null;
  shade_risk: string | null;
  power_mode?: string;
  alternator_amps: number | null;
  alternator_type: string | null;
}

export interface LoadsSummary {
  dcLoads: LoadItem[];
  acLoads: LoadItem[];
  totalDcWh: number;
  totalAcWh: number;
  totalWh: number;
  enabledDcCount: number;
  enabledAcCount: number;
}

export type WizardMode = "new-build" | "upgrade";

export interface ExistingComponent {
  locked: boolean;
  productId: string | null;
  description: string;
  specValue: string;
  specUnit: string;
  chemistry?: string | null;
  qty: number;
}

export interface ExistingEquipment {
  battery: ExistingComponent | null;
  inverter: ExistingComponent | null;
  panels: ExistingComponent | null;
  mppt: ExistingComponent | null;
  dcdc: ExistingComponent | null;
}

export type WiringTopology = "single-busbar" | "split-ac-dc";
export type PurchaseMode = "technical" | "simplified";
export type BatteryWiringMode = "series-parallel" | "parallel-busbar";
export type MainFuseType = "class-t" | "anl" | "mega" | "mrbf";

export interface CableRunOverride {
  distanceM: number | null;
  cableSizeMm2: number | null;
  fuseRatingA: number | null;
}

export interface WiringConfig {
  topology: WiringTopology;
  purchaseMode: PurchaseMode;
  batteryWiringMode: BatteryWiringMode;
  mainFuseType: MainFuseType;
  inverterSecondFuse: boolean;
  cableRuns: Record<string, CableRunOverride>;
  complianceConfirmations: Record<string, boolean>;
}

const DEFAULT_WIRING_CONFIG: WiringConfig = {
  topology: "single-busbar",
  purchaseMode: "technical",
  batteryWiringMode: "parallel-busbar",
  mainFuseType: "class-t",
  inverterSecondFuse: false,
  cableRuns: {},
  complianceConfirmations: {},
};

export interface WizardData {
  selectedSetupId: string | null;
  selectedSetup: SavedSetupSummary | null;
  loads: LoadsSummary | null;
  wizardMode: WizardMode;
  existingEquipment: ExistingEquipment;
  brandPreferences: Record<string, string[]>;
  inverterModel: string;
  batteryModel: string;
  batteryQuantity: number;
  panelModel: string;
  panelQuantity: number;
  portablePanelModel: string;
  portablePanelQty: number;
  portableWiringMode: "direct" | "mppt-new" | "mppt-parallel";
  stringArrayResult: StringArrayResult | null;
  mpptChargerModel: string;
  dcDcModel: string;
  acChargerModel: string;
  monitoringOption: string;
  wiringConfig: WiringConfig;
}

export interface StoredLoadProfileMeta {
  id: string;
  name: string;
  dcLoads: LoadItem[];
  acLoads: LoadItem[];
  savedAt: string;
}

export interface SelectedProductFlags {
  inverterIsCharger: boolean;
  inverterIsAllInOne: boolean;
  allInOneMpptCurrentA: number | null;
  allInOneMpptMaxPvV: number | null;
  mpptIsDualDcDc: boolean;
}

interface WizardContextType {
  data: WizardData;
  savedSetups: SavedSetupSummary[];
  loadingSavedSetups: boolean;
  syncingCloud: boolean;
  loadError: boolean;
  retryLoadSetups: () => void;
  updateData: (partial: Partial<WizardData>) => void;
  selectSetup: (setup: SavedSetupSummary | null) => void;
  refreshLoads: () => void;
  setupLoadProfiles: StoredLoadProfileMeta[];
  activeLoadProfileId: string | null;
  switchLoadProfile: (profileId: string) => void;
  updateExistingComponent: (key: keyof ExistingEquipment, value: ExistingComponent | null) => void;
  allProducts: DBProduct[];
  productsLoading: boolean;
  productsError: boolean;
  retryLoadProducts: () => void;
  regionCode: string;
  setRegionCode: (code: string) => void;
  hasDraft: boolean;
  clearWizardDraft: () => void;
  saveStepIdx: (idx: number) => void;
  draftStepIdx: number;
  productFlags: SelectedProductFlags;
  activeOffGridSystem: OffGridSystem | null;
}

const WizardContext = createContext<WizardContextType | null>(null);

const STORAGE_KEY_SETUPS = "offgrid_saved_systems";
const STORAGE_KEY_ACTIVE_SETUP = "offgrid_active_setup_id";
const STORAGE_KEY_WIZARD_DRAFT = "offgrid_wizard_draft";

async function computeLoadsSummaryAsync(setupId: string): Promise<LoadsSummary | null> {
  try {
    const profiles = await loadAllLoadProfilesAsync(setupId);
    if (profiles.length === 0) return null;
    const activeProfileMap: Record<string, string> = safeParseJson(
      localStorage.getItem("offgrid_active_load_profile"), {} as Record<string, string>
    );
    const activeId = activeProfileMap[setupId] ?? null;
    const active = (activeId && profiles.find((p) => p.id === activeId)) || profiles[0];
    const { dcLoads, acLoads } = active;
    const enabledDc = dcLoads.filter((l) => l.enabled);
    const enabledAc = acLoads.filter((l) => l.enabled);
    const totalDcWh = enabledDc.reduce((s, l) => s + computeSeasonalDailyWh(l.watts, l.hoursPerDay, l.loadCycle, l.qty, false), 0);
    const totalAcWh = enabledAc.reduce((s, l) => s + computeSeasonalDailyWh(l.watts, l.hoursPerDay, l.loadCycle, l.qty, true), 0);
    return {
      dcLoads, acLoads, totalDcWh, totalAcWh,
      totalWh: totalDcWh + totalAcWh,
      enabledDcCount: enabledDc.length,
      enabledAcCount: enabledAc.length,
    };
  } catch {
    return null;
  }
}

const EMPTY_EXISTING_EQUIPMENT: ExistingEquipment = {
  battery: null, inverter: null, panels: null, mppt: null, dcdc: null,
};

const DEFAULT_DATA: WizardData = {
  selectedSetupId: null, selectedSetup: null, loads: null,
  wizardMode: "new-build", existingEquipment: EMPTY_EXISTING_EQUIPMENT,
  brandPreferences: {}, inverterModel: "", batteryModel: "", batteryQuantity: 1,
  panelModel: "", panelQuantity: 1, portablePanelModel: "", portablePanelQty: 1,
  portableWiringMode: "direct" as const, stringArrayResult: null,
  mpptChargerModel: "", dcDcModel: "", acChargerModel: "", monitoringOption: "",
  wiringConfig: DEFAULT_WIRING_CONFIG,
};

interface WizardDraft {
  setupId: string;
  brandPreferences: Record<string, string[]>;
  inverterModel: string; batteryModel: string; batteryQuantity: number;
  panelModel: string; panelQuantity: number;
  portablePanelModel: string; portablePanelQty: number;
  portableWiringMode: "direct" | "mppt-new" | "mppt-parallel";
  mpptChargerModel: string; dcDcModel: string; acChargerModel: string; monitoringOption: string;
  wizardMode: WizardMode; existingEquipment: ExistingEquipment;
  wiringConfig?: WiringConfig; stringArrayResult?: StringArrayResult | null;
  lastStepIdx?: number; savedAt: string;
}

function saveDraft(data: WizardData, lastStepIdx?: number): void {
  if (!data.selectedSetupId) return;
  try {
    const all: Record<string, WizardDraft> = safeParseJson(
      localStorage.getItem(STORAGE_KEY_WIZARD_DRAFT), {} as Record<string, WizardDraft>
    );
    const existing = all[data.selectedSetupId];
    all[data.selectedSetupId] = {
      setupId: data.selectedSetupId,
      brandPreferences: data.brandPreferences ?? {},
      inverterModel: data.inverterModel ?? "", batteryModel: data.batteryModel ?? "",
      batteryQuantity: data.batteryQuantity ?? 1, panelModel: data.panelModel ?? "",
      panelQuantity: data.panelQuantity ?? 1, portablePanelModel: data.portablePanelModel ?? "",
      portablePanelQty: data.portablePanelQty ?? 1,
      portableWiringMode: data.portableWiringMode ?? "direct",
      mpptChargerModel: data.mpptChargerModel ?? "", dcDcModel: data.dcDcModel ?? "",
      acChargerModel: data.acChargerModel ?? "",
      monitoringOption: data.monitoringOption ?? "", wizardMode: data.wizardMode ?? "new-build",
      existingEquipment: data.existingEquipment ?? EMPTY_EXISTING_EQUIPMENT,
      wiringConfig: data.wiringConfig ?? DEFAULT_WIRING_CONFIG,
      stringArrayResult: data.stringArrayResult ?? null,
      lastStepIdx: lastStepIdx ?? existing?.lastStepIdx ?? 0,
      savedAt: new Date().toISOString(),
    };
    localStorage.setItem(STORAGE_KEY_WIZARD_DRAFT, JSON.stringify(all));
  } catch { /* ignore */ }
}

function loadDraft(setupId: string): Partial<WizardData> | null {
  const all: Record<string, WizardDraft> = safeParseJson(
    localStorage.getItem(STORAGE_KEY_WIZARD_DRAFT), {} as Record<string, WizardDraft>
  );
  const draft = all[setupId];
  if (!draft) return null;
  return {
    brandPreferences: draft.brandPreferences ?? {},
    inverterModel: draft.inverterModel ?? "", batteryModel: draft.batteryModel ?? "",
    batteryQuantity: draft.batteryQuantity ?? 1, panelModel: draft.panelModel ?? "",
    panelQuantity: draft.panelQuantity ?? 1, portablePanelModel: draft.portablePanelModel ?? "",
    portablePanelQty: draft.portablePanelQty ?? 1,
    portableWiringMode: (draft.portableWiringMode as "direct" | "mppt-new" | "mppt-parallel") ?? "direct",
    mpptChargerModel: draft.mpptChargerModel ?? "", dcDcModel: draft.dcDcModel ?? "",
    acChargerModel: draft.acChargerModel ?? "",
    monitoringOption: draft.monitoringOption ?? "", wizardMode: draft.wizardMode ?? "new-build",
    existingEquipment: draft.existingEquipment ?? EMPTY_EXISTING_EQUIPMENT,
    wiringConfig: draft.wiringConfig ?? DEFAULT_WIRING_CONFIG,
    stringArrayResult: draft.stringArrayResult ?? null,
  };
}

function clearDraft(setupId: string): void {
  try {
    const all: Record<string, WizardDraft> = safeParseJson(
      localStorage.getItem(STORAGE_KEY_WIZARD_DRAFT), {} as Record<string, WizardDraft>
    );
    delete all[setupId];
    localStorage.setItem(STORAGE_KEY_WIZARD_DRAFT, JSON.stringify(all));
  } catch { /* ignore */ }
}

export function WizardProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { isViewingAs, viewedUser } = useAdminView();
  const [data, setData] = useState<WizardData>(DEFAULT_DATA);
  const [savedSetups, setSavedSetups] = useState<SavedSetupSummary[]>([]);
  const [loadingSavedSetups, setLoadingSavedSetups] = useState(false);
  const [syncingCloud, setSyncingCloud] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [setupLoadProfiles, setSetupLoadProfiles] = useState<StoredLoadProfileMeta[]>([]);
  const [activeLoadProfileId, setActiveLoadProfileIdState] = useState<string | null>(null);
  const [activeOffGridSystem, setActiveOffGridSystem] = useState<OffGridSystem | null>(null);

  useEffect(() => {
    const loadSystem = () => setActiveOffGridSystem(getActiveSystem());
    loadSystem();
    window.addEventListener("focus", loadSystem);
    return () => window.removeEventListener("focus", loadSystem);
  }, []);

  const [regionCode, setRegionCodeState] = useState<string>(() => {
    const cached = safeParseJson(localStorage.getItem("offgrid_region"), null) as { regionCode?: string } | null;
    return cached?.regionCode ?? "GLOBAL";
  });

  const [allProducts, setAllProducts] = useState<DBProduct[]>([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [productsError, setProductsError] = useState(false);
  const [productRetryCount, setProductRetryCount] = useState(0);
  const regionDataRef = useRef<{ regions: RegionRow[]; pricing: PricingRow[] }>({ regions: [], pricing: [] });

  const setRegionCode = (code: string) => {
    setRegionCodeState(code);
    try {
      const existing = safeParseJson(localStorage.getItem("offgrid_region"), {} as Record<string, unknown>);
      localStorage.setItem("offgrid_region", JSON.stringify({ ...existing, regionCode: code }));
    } catch { /* ignore */ }
    setAllProducts((prev) => attachRegionalData(prev, code, regionDataRef.current));
  };

  const retryLoadProducts = () => {
    setProductsLoading(true); setProductsError(false); setAllProducts([]);
    setProductRetryCount((c) => c + 1);
  };

  useEffect(() => {
    const controller = new AbortController();
    setProductsLoading(true); setProductsError(false);
    const supabaseUrl = import.meta.env.VITE_PUBLIC_SUPABASE_URL as string;
    const supabaseKey = import.meta.env.VITE_PUBLIC_SUPABASE_ANON_KEY as string;
    const headers = { apikey: supabaseKey, Authorization: `Bearer ${supabaseKey}`, "Content-Type": "application/json" };
    const timeoutId = setTimeout(() => {
      if (!controller.signal.aborted) { controller.abort(); setProductsError(true); setProductsLoading(false); }
    }, 20000);
    Promise.all([
      fetch(`${supabaseUrl}/rest/v1/products?status=eq.approved&order=brand.asc&select=*`, { signal: controller.signal, headers }).then((r) => r.json()),
      fetch(`${supabaseUrl}/rest/v1/product_regions?select=product_id,region_code,sku`, { signal: controller.signal, headers }).then((r) => r.json()),
      fetch(`${supabaseUrl}/rest/v1/product_pricing?select=product_id,region_code,currency_code,price_min,price_max,updated_at`, { signal: controller.signal, headers }).then((r) => r.json()),
    ])
      .then(([products, regions, pricing]: [DBProduct[], RegionRow[], PricingRow[]]) => {
        clearTimeout(timeoutId);
        if (controller.signal.aborted) return;
        regionDataRef.current = { regions, pricing };
        setAllProducts(attachRegionalData(products ?? [], regionCode, { regions, pricing }));
        setProductsLoading(false);
      })
      .catch((err) => {
        clearTimeout(timeoutId);
        if (controller.signal.aborted) return;
        console.error("WizardContext: products fetch error:", err);
        setProductsError(true); setProductsLoading(false);
      });
    return () => { clearTimeout(timeoutId); controller.abort(); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productRetryCount]);

  useEffect(() => {
    if (allProducts.length === 0) return;
    setAllProducts((prev) => attachRegionalData(prev, regionCode, regionDataRef.current));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [regionCode]);

  const syncProfilesForSetupAsync = async (setupId: string) => {
    try {
      const profiles = await loadAllLoadProfilesAsync(setupId);
      setSetupLoadProfiles(profiles);
      const activeMap: Record<string, string> = safeParseJson(
        localStorage.getItem("offgrid_active_load_profile"), {} as Record<string, string>
      );
      const activeId = activeMap[setupId] ?? (profiles[0]?.id ?? null);
      setActiveLoadProfileIdState(activeId);
    } catch {
      setSetupLoadProfiles([]); setActiveLoadProfileIdState(null);
    }
  };

  useEffect(() => {
    let isMounted = true;

    if (isViewingAs && viewedUser) {
      setLoadingSavedSetups(true); setSyncingCloud(true); setLoadError(false);
      setSavedSetups([]); setData(DEFAULT_DATA);

      const supabaseUrl = import.meta.env.VITE_PUBLIC_SUPABASE_URL as string;
      const supabaseKey = import.meta.env.VITE_PUBLIC_SUPABASE_ANON_KEY as string;
      const controller = new AbortController();
      const timeoutId = setTimeout(() => {
        if (!controller.signal.aborted) {
          controller.abort();
          if (isMounted) { setSyncingCloud(false); setLoadingSavedSetups(false); setLoadError(true); }
        }
      }, 15000);

      supabase.auth.getSession().then(({ data: sessionData }) => {
        if (controller.signal.aborted) return;
        const token = sessionData?.session?.access_token ?? supabaseKey;
        const setupsUrl = `${supabaseUrl}/rest/v1/saved_systems?user_id=eq.${encodeURIComponent(viewedUser.id)}&deleted_at=is.null&order=created_at.asc&select=*`;
        const locUrl = `${supabaseUrl}/rest/v1/location_profiles?user_id=eq.${encodeURIComponent(viewedUser.id)}&order=created_at.asc&select=*`;
        const hdrs = { apikey: supabaseKey, Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
        Promise.all([
          fetch(setupsUrl, { signal: controller.signal, headers: hdrs }).then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); }),
          fetch(locUrl, { signal: controller.signal, headers: hdrs }).then((r) => r.ok ? r.json() : []),
        ])
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          .then(async ([rows, locRows]: [any[], any[]]) => {
            clearTimeout(timeoutId);
            if (!isMounted || controller.signal.aborted) return;
            setSyncingCloud(false); setLoadingSavedSetups(false);
            const remoteSetups: SavedSetupSummary[] = (rows ?? []).map((r) => {
              const systemLocs = (locRows ?? []).filter((lp: Record<string, unknown>) => lp.system_id === r.id);
              const activeLoc = systemLocs.find((lp: Record<string, unknown>) => lp.id === r.active_location_profile_id) ?? systemLocs[0] ?? null;
              return {
                id: r.id, name: r.name, system_type: r.system_type, system_label: r.system_label,
                system_color: r.system_color, voltage: r.voltage_num ?? 12,
                selected_seasons: activeLoc?.selected_seasons ?? r.selected_seasons ?? [],
                avg_sun_hours: activeLoc?.avg_sun_hours ?? r.avg_sun_hours ?? null,
                location_name: activeLoc?.location_name ?? r.location_name ?? "",
                location_country: activeLoc?.country ?? r.location_country ?? null,
                autonomy_days: activeLoc?.autonomy_days ?? r.autonomy_days ?? null,
                saved_at: r.saved_at,
                mount_type: activeLoc?.selected_mount ?? r.mount_type ?? null,
                tilt_angle: activeLoc?.tilt ?? r.tilt_angle ?? null,
                roof_direction: activeLoc?.roof_direction ?? r.roof_direction ?? null,
                shade_risk: activeLoc?.shade_risk ?? r.shade_risk ?? null,
                power_mode: r.power_mode ?? "ac-dc",
                alternator_amps: r.alternator?.hasAlternator ? (r.alternator?.alternatorAmps ?? null) : null,
                alternator_type: r.alternator?.alternatorType ?? null,
              };
            });
            setSavedSetups(remoteSetups);
            if (remoteSetups.length > 0) {
              const firstSetup = remoteSetups[0];
              setData((prev) => ({ ...prev, selectedSetupId: firstSetup.id, selectedSetup: firstSetup, loads: null }));
              try {
                const profilesUrl = `${supabaseUrl}/rest/v1/load_profiles?user_id=eq.${encodeURIComponent(viewedUser.id)}&system_id=eq.${encodeURIComponent(firstSetup.id)}&select=dc_loads,ac_loads&order=created_at.asc&limit=1`;
                const profilesRes = await fetch(profilesUrl, { headers: { apikey: supabaseKey, Authorization: `Bearer ${token}`, "Content-Type": "application/json" } });
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                const profileRows: any[] = await profilesRes.json();
                const row = profileRows?.[0];
                if (row) {
                  const dcLoads: LoadItem[] = row.dc_loads ?? [];
                  const acLoads: LoadItem[] = row.ac_loads ?? [];
                  const enabledDc = dcLoads.filter((l) => l.enabled);
                  const enabledAc = acLoads.filter((l) => l.enabled);
                  const totalDcWh = enabledDc.reduce((s, l) => s + computeSeasonalDailyWh(l.watts, l.hoursPerDay, l.loadCycle, l.qty, false), 0);
                  const totalAcWh = enabledAc.reduce((s, l) => s + computeSeasonalDailyWh(l.watts, l.hoursPerDay, l.loadCycle, l.qty, true), 0);
                  if (isMounted) setData((prev) => ({ ...prev, loads: { dcLoads, acLoads, totalDcWh, totalAcWh, totalWh: totalDcWh + totalAcWh, enabledDcCount: enabledDc.length, enabledAcCount: enabledAc.length } }));
                }
              } catch { /* loads optional */ }
            }
          })
          .catch((err) => {
            clearTimeout(timeoutId);
            if (!isMounted || controller.signal.aborted) return;
            console.error("WizardContext (admin view): fetch error:", err);
            setSyncingCloud(false); setLoadingSavedSetups(false); setLoadError(true);
          });
      });
      return () => { isMounted = false; clearTimeout(timeoutId); controller.abort(); };
    }

    setLoadingSavedSetups(true); setLoadError(false);
    const storedActiveId = localStorage.getItem(STORAGE_KEY_ACTIVE_SETUP);

    loadAllSystemsAsync().then(async (systems) => {
      if (!isMounted) return;
      let allLocProfiles: LocationProfile[] = [];
      try { allLocProfiles = await loadLocationProfilesAsync(); } catch { /* ignore */ }

      const { newActiveId } = healOrphanedProfiles(systems.map((s) => ({ id: s.id })), storedActiveId);
      if (newActiveId) localStorage.setItem(STORAGE_KEY_ACTIVE_SETUP, newActiveId);

      const mappedSetups: SavedSetupSummary[] = systems.map((s) => {
        const locProfiles = allLocProfiles.filter((p) => p.systemId === s.id);
        const activeLoc = locProfiles.find((p) => p.id === s.activeLocationProfileId) ?? locProfiles[0] ?? null;
        return {
          id: s.id, name: s.name, system_type: s.type, system_label: s.type,
          system_color: s.color, voltage: s.voltage,
          selected_seasons: activeLoc?.selectedSeasons ?? [],
          avg_sun_hours: activeLoc?.avgSunHours ?? null,
          location_name: activeLoc?.locationName ?? "",
          location_country: activeLoc?.country ?? null,
          autonomy_days: activeLoc?.autonomyDays ?? 2,
          saved_at: s.updatedAt ?? s.createdAt,
          mount_type: activeLoc?.selectedMount ?? null,
          tilt_angle: activeLoc?.tilt ?? null,
          roof_direction: activeLoc?.roofDirection ?? null,
          shade_risk: activeLoc?.shadeRisk ?? null,
          power_mode: s.powerMode,
          alternator_amps: s.alternator?.hasAlternator ? (s.alternator?.alternatorAmps ?? null) : null,
          alternator_type: s.alternator?.alternatorType ?? null,
        };
      });

      let finalSetups = mappedSetups;
      if (finalSetups.length === 0) {
        try {
          const localRaw = safeParseJson(localStorage.getItem(STORAGE_KEY_SETUPS) || "[]");
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          finalSetups = localRaw.map((s: any) => ({
            id: s.id, name: s.name, system_type: s.setupType, system_label: s.setupLabel,
            system_color: s.setupColor,
            voltage: typeof s.voltage === "number" ? s.voltage : parseInt((s.voltage ?? "12V").replace("V", ""), 10),
            selected_seasons: s.selectedSeasons ?? [], avg_sun_hours: s.avgSunHours ?? null,
            location_name: s.locationName ?? "", location_country: s.locationCountry ?? null,
            autonomy_days: s.autonomyDays ?? null, saved_at: s.savedAt,
            mount_type: s.selectedMount ?? null,
            tilt_angle: typeof s.tilt === "number" ? s.tilt : null,
            roof_direction: typeof s.roofDirection === "number" ? s.roofDirection : null,
            shade_risk: s.shadeRisk ?? null, power_mode: s.powerMode ?? "ac-dc",
            alternator_amps: s.alternator?.hasAlternator ? (s.alternator?.alternatorAmps ?? null) : null,
            alternator_type: s.alternator?.alternatorType ?? null,
          }));
        } catch { /* ignore */ }
      }

      if (!isMounted) return;
      setSavedSetups(finalSetups); setLoadingSavedSetups(false); setSyncingCloud(false);

      const activeSetupId = newActiveId ?? storedActiveId;
      if (activeSetupId) {
        const activeSetup = finalSetups.find((s) => s.id === activeSetupId);
        if (activeSetup) {
          const loads = await computeLoadsSummaryAsync(activeSetup.id);
          if (!isMounted) return;
          await syncProfilesForSetupAsync(activeSetup.id);
          if (!isMounted) return;
          if (activeSetup.location_country) {
            const COUNTRY_TO_REGION: Record<string, string> = {
              AU: "AU", NZ: "AU", US: "US", CA: "CA", GB: "UK", IE: "UK",
              DE: "EU", FR: "EU", IT: "EU", ES: "EU", NL: "EU", BE: "EU",
              AT: "EU", CH: "EU", SE: "EU", NO: "EU", DK: "EU", FI: "EU", PT: "EU", PL: "EU",
            };
            setRegionCodeState(COUNTRY_TO_REGION[activeSetup.location_country.toUpperCase()] ?? "GLOBAL");
          }
          const draft = loadDraft(activeSetup.id);
          setData((prev) => ({ ...prev, selectedSetupId: activeSetup.id, selectedSetup: activeSetup, loads, ...(draft ?? {}) }));
        }
      }
    }).catch(() => {
      if (!isMounted) return;
      setLoadingSavedSetups(false); setSyncingCloud(false); setLoadError(true);
    });

    return () => { isMounted = false; };
  }, [user, retryCount, isViewingAs, viewedUser]);

  const retryLoadSetups = () => setRetryCount((c) => c + 1);

  useEffect(() => {
    if (data.selectedSetupId) saveDraft(data);
  }, [
    data.selectedSetupId, data.brandPreferences, data.inverterModel, data.batteryModel,
    data.batteryQuantity, data.panelModel, data.panelQuantity, data.portablePanelModel,
    data.portablePanelQty, data.portableWiringMode, data.mpptChargerModel, data.dcDcModel,
    data.acChargerModel, data.monitoringOption, data.wizardMode, data.existingEquipment,
    data.wiringConfig, data.stringArrayResult,
  ]);

  const hasDraft = !!data.selectedSetupId && (() => {
    const all = safeParseJson(localStorage.getItem(STORAGE_KEY_WIZARD_DRAFT), {} as Record<string, unknown>);
    return !!all[data.selectedSetupId!];
  })();

  const draftStepIdx = (() => {
    if (!data.selectedSetupId) return 0;
    const all = safeParseJson(localStorage.getItem(STORAGE_KEY_WIZARD_DRAFT), {} as Record<string, WizardDraft>);
    return all[data.selectedSetupId]?.lastStepIdx ?? 0;
  })();

  const saveStepIdx = (idx: number) => { if (data.selectedSetupId) saveDraft(data, idx); };
  const clearWizardDraft = () => { if (data.selectedSetupId) clearDraft(data.selectedSetupId); };

  const productFlags: SelectedProductFlags = (() => {
    const selectedInverter = allProducts.find((p) => p.category === "inverter" && `${p.brand} ${p.model_name}` === data.inverterModel) ?? null;
    const selectedMppt = allProducts.find((p) => p.category === "mppt_charger" && `${p.brand} ${p.model_name}` === data.mpptChargerModel) ?? null;
    const inverterIsAllInOne = selectedInverter?.inverter_type === "all-in-one";
    const inverterIsCharger = inverterIsAllInOne || selectedInverter?.inverter_type === "inverter-charger";
    return {
      inverterIsCharger, inverterIsAllInOne,
      allInOneMpptCurrentA: inverterIsAllInOne ? (selectedInverter?.built_in_mppt_current_a ?? null) : null,
      allInOneMpptMaxPvV: inverterIsAllInOne ? (selectedInverter?.built_in_mppt_max_pv_v ?? null) : null,
      mpptIsDualDcDc: selectedMppt?.is_dual_mppt_dcdc === true,
    };
  })();

  const updateData = (partial: Partial<WizardData>) => setData((prev) => ({ ...prev, ...partial }));

  const updateExistingComponent = (key: keyof ExistingEquipment, value: ExistingComponent | null) => {
    setData((prev) => ({ ...prev, existingEquipment: { ...prev.existingEquipment, [key]: value } }));
  };

  const selectSetup = (setup: SavedSetupSummary | null) => {
    if (setup) {
      localStorage.setItem(STORAGE_KEY_ACTIVE_SETUP, setup.id);
      syncProfilesForSetupAsync(setup.id).catch(() => { /* ignore */ });
      computeLoadsSummaryAsync(setup.id).then((loads) => {
        setData((prev) => ({ ...prev, loads }));
      }).catch(() => { /* ignore */ });

      if (setup.location_country) {
        const COUNTRY_TO_REGION: Record<string, string> = {
          AU: "AU", NZ: "AU", US: "US", CA: "CA", GB: "UK", IE: "UK",
          DE: "EU", FR: "EU", IT: "EU", ES: "EU", NL: "EU", BE: "EU",
          AT: "EU", CH: "EU", SE: "EU", NO: "EU", DK: "EU", FI: "EU", PT: "EU", PL: "EU",
        };
        const derived = COUNTRY_TO_REGION[setup.location_country.toUpperCase()] ?? "GLOBAL";
        setRegionCodeState(derived);
        try {
          const existing = safeParseJson(localStorage.getItem("offgrid_region"), {} as Record<string, unknown>);
          localStorage.setItem("offgrid_region", JSON.stringify({ ...existing, regionCode: derived }));
        } catch { /* ignore */ }
      }

      const draft = loadDraft(setup.id);
      const sys = getActiveSystem();
      setActiveOffGridSystem(sys);
      let autoEquipment: Partial<WizardData> = {};
      if (sys?.existingComponents) {
        const ec = sys.existingComponents;
        const eq: ExistingEquipment = {
          battery: ec.battery ? { locked: true, productId: null, description: `${ec.battery.brand} ${ec.battery.model} ${ec.battery.ah}Ah`, specValue: String(ec.battery.ah * ec.battery.qty), specUnit: "Ah", chemistry: ec.battery.chemistry, qty: ec.battery.qty } : null,
          inverter: ec.inverter ? { locked: true, productId: null, description: `${ec.inverter.brand} ${ec.inverter.model}`, specValue: String(ec.inverter.watts), specUnit: "W", qty: 1 } : null,
          panels: ec.panels ? { locked: true, productId: null, description: `${ec.panels.brand} ${ec.panels.model} ${ec.panels.watts}W`, specValue: String(ec.panels.watts), specUnit: "W", qty: ec.panels.qty } : null,
          mppt: ec.mppt ? { locked: true, productId: null, description: `${ec.mppt.brand} ${ec.mppt.model}`, specValue: String(ec.mppt.maxChargeA), specUnit: "A", qty: 1 } : null,
          dcdc: ec.dcdc ? { locked: true, productId: null, description: `${ec.dcdc.brand} ${ec.dcdc.model}`, specValue: String(ec.dcdc.outputA), specUnit: "A", qty: 1 } : null,
        };
        const hasAnyComponent = Object.values(eq).some(Boolean);
        const draftHasEquipment = draft && Object.values(draft.existingEquipment ?? {}).some(Boolean);
        if (hasAnyComponent && !draftHasEquipment) autoEquipment = { existingEquipment: eq, wizardMode: "upgrade" as const };
      }

      setData((prev) => ({ ...prev, selectedSetupId: setup.id, selectedSetup: setup, ...(draft ?? {}), ...autoEquipment }));
    } else {
      localStorage.removeItem(STORAGE_KEY_ACTIVE_SETUP);
      setSetupLoadProfiles([]); setActiveLoadProfileIdState(null);
      setData((prev) => ({ ...prev, selectedSetupId: null, selectedSetup: null, loads: null }));
    }
  };

  const refreshLoads = () => {
    const setupId = data.selectedSetupId;
    if (!setupId) return;
    computeLoadsSummaryAsync(setupId).then((loads) => {
      setData((prev) => (prev.selectedSetupId === setupId ? { ...prev, loads } : prev));
    }).catch(() => { /* ignore */ });
    syncProfilesForSetupAsync(setupId).catch(() => { /* ignore */ });
  };

  const switchLoadProfile = (profileId: string) => {
    const setupId = data.selectedSetupId;
    if (!setupId) return;
    try {
      const map: Record<string, string> = safeParseJson(
        localStorage.getItem("offgrid_active_load_profile"), {} as Record<string, string>
      );
      map[setupId] = profileId;
      localStorage.setItem("offgrid_active_load_profile", JSON.stringify(map));
    } catch { /* ignore */ }
    setActiveLoadProfileIdState(profileId);
    computeLoadsSummaryAsync(setupId).then((loads) => {
      setData((prev) => ({ ...prev, loads }));
    }).catch(() => { /* ignore */ });
  };

  return (
    <WizardContext.Provider value={{
      data, savedSetups, loadingSavedSetups, syncingCloud, loadError,
      retryLoadSetups, updateData, selectSetup, refreshLoads,
      setupLoadProfiles, activeLoadProfileId, switchLoadProfile,
      updateExistingComponent,
      allProducts, productsLoading, productsError, retryLoadProducts,
      regionCode, setRegionCode,
      hasDraft, clearWizardDraft, saveStepIdx, draftStepIdx,
      productFlags, activeOffGridSystem,
    }}>
      {children}
    </WizardContext.Provider>
  );
}

export function useWizard() {
  const ctx = useContext(WizardContext);
  if (!ctx) throw new Error("useWizard must be used inside WizardProvider");
  return ctx;
}