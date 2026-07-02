/**
 * MonitoringImportStep — Import devices from connected monitoring APIs
 * (Victron VRM, Renogy One, etc.) and match them against the product database.
 *
 * Flow:
 * 1. Check for active monitoring connections
 *    → If NONE: go straight to "Set up API" with inline config fields
 *    → If ONE:  auto-fetch devices
 *    → If MANY: let user pick which connection
 * 2. Fetch device list from the monitoring API
 * 3. Match each device against the products DB (fuzzy brand+model+category)
 * 4. Show: confident matches (green), partial (yellow), unknown (grey)
 * 5. For unknown batteries: tell user honestly, direct to manual add
 * 6. Bulk-add matched items
 */

import { useState, useEffect, useCallback, useMemo } from "react";
import { supabase } from "@/lib/supabase";
import { fetchAllProducts } from "@/lib/fetchAllProducts";
import { matchDeviceSku, type SkuMatchResult } from "@/lib/skuMatcher";
import type { ComponentResult } from "@/hooks/useComponentSearch";
import ComponentSearchField from "@/components/feature/ComponentSearchField";

// ── Types ──────────────────────────────────────────────────────────────

interface MonitoringConnection {
  id: string;
  provider: string;
  display_name: string | null;
  renogy_device_id?: string | null;
  renogy_access_key?: string;
  renogy_secret_key?: string;
  discovered_capabilities?: Array<{
    deviceId: string;
    name: string;
    category: string;
    sku: string;
    onlineStatus: string;
  }> | null;
  last_sync_at?: string | null;
  last_discovery_at?: string | null;
}

type MatchConfidence = "sku_matched" | "matched" | "partial" | "unknown";

interface DeviceMatch {
  deviceId: string;
  deviceName: string;
  deviceCategory: string;
  deviceSku: string;
  isOnline: boolean;
  confidence: MatchConfidence;
  matchedProduct: ComponentResult | null;
  matchReason: string;
  knownFields: string[];
  unknownFields: string[];
  alternatives?: ComponentResult[];
  skuMatchType?: SkuMatchResult["matchType"] | null;
  matchedSku?: string | null;
  matchedSource?: "sku" | "regional_sku" | "alternate_sku" | "model_name" | null;
}

interface Props {
  systemId?: string;
  systemVoltage: number;
  onAddComponents: (items: ComponentResult[]) => void;
  onClose: () => void;
  onSkip: () => void;
}

// ── Provider config ───────────────────────────────────────────────────

interface ProviderConfig {
  id: string;
  label: string;
  icon: string;
  description: string;
  fields: Array<{
    key: string;
    label: string;
    placeholder: string;
    helpText?: string;
    type?: "text" | "password";
  }>;
}

const PROVIDERS: ProviderConfig[] = [
  {
    id: "renogy_one",
    label: "Renogy DC Home / ONE Core",
    icon: "ri-sun-line",
    description: "Connect your Renogy One Core hub or DC Home app to import all paired devices",
    fields: [
      {
        key: "renogy_access_key",
        label: "Access Key",
        placeholder: "Your Renogy API access key",
        helpText: "Found in the Renogy DC Home app under Account → API Settings",
      },
      {
        key: "renogy_secret_key",
        label: "Secret Key",
        placeholder: "Your Renogy API secret key",
        type: "password",
        helpText: "Keep this private — never share it with anyone",
      },
    ],
  },
  {
    id: "victron_vrm",
    label: "Victron VRM",
    icon: "ri-flashlight-line",
    description: "Pull all devices from your Victron VRM installation",
    fields: [
      {
        key: "vrm_token",
        label: "Personal Access Token",
        placeholder: "Your VRM bearer token",
        type: "password",
        helpText: "Create one at vrm.victronenergy.com → Users → Access Tokens",
      },
      {
        key: "installation_id",
        label: "Installation ID",
        placeholder: "e.g. 123456",
        helpText: "Found in the VRM URL when viewing your installation",
      },
    ],
  },
];

const PROVIDER_LABELS: Record<string, string> = {
  renogy_one: "Renogy DC Home / ONE Core",
  victron_vrm: "Victron VRM",
  generic_mqtt: "MQTT / Custom",
};

const PROVIDER_ICONS: Record<string, string> = {
  renogy_one: "ri-sun-line",
  victron_vrm: "ri-flashlight-line",
  generic_mqtt: "ri-wifi-line",
};

// ── Category mapping ──────────────────────────────────────────────────

function mapApiCategoryToDb(apiCategory: string): string[] {
  const cat = apiCategory.toLowerCase();
  if (cat.includes("battery") || cat.includes("bms")) return ["battery"];
  if (
    cat.includes("controller") ||
    cat.includes("mppt") ||
    cat.includes("solar charge") ||
    cat.includes("dc-dc") ||
    cat.includes("dcdc") ||
    cat.includes("engine/portable") ||
    cat.includes("engine") ||
    cat.includes("portable") ||
    cat.includes("dc charger") ||
    cat.includes("alternator")
  ) return ["dc_dc_charger", "mppt_charger", "charge_controller"];
  if (cat.includes("inverter") && (cat.includes("charger") || cat.includes("mppt"))) return ["inverter_charger", "inverter"];
  if (cat.includes("inverter")) return ["inverter"];
  if (cat.includes("solar panel") || cat.includes("pv")) return ["solar_panel"];
  if (cat.includes("shunt") || cat.includes("battery monitor") || cat.includes("smartshunt")) return ["monitoring"];
  if (cat.includes("hub") || cat.includes("gateway") || cat.includes("core") || cat.includes("renogy one")) return ["monitoring"];
  if (cat.includes("smart distribution") || cat.includes("relay")) return ["accessories"];
  return [];
}

function matchDeviceToProduct(
  device: { name: string; category: string; sku: string },
  products: ComponentResult[],
): { matchedProduct: ComponentResult | null; matchReason: string; knownFields: string[]; unknownFields: string[]; alternatives: ComponentResult[]; skuMatchType: SkuMatchResult["matchType"] | null; matchedSku: string | null; matchedSource: "sku" | "regional_sku" | "alternate_sku" | "model_name" | null } {
  const catMappings = mapApiCategoryToDb(device.category);

  // ── Priority 1: Exact SKU match ──
  if (device.sku && device.sku.trim().length >= 3) {
    const skuMatches = matchDeviceSku(device.sku, products, 70);
    const exact = skuMatches.find((m) => m.matchType === "exact");
    if (exact) {
      return {
        matchedProduct: exact.product,
        matchReason: `SKU exact match: ${exact.product.brand} ${exact.product.model_name} (${exact.matchedSku})`,
        knownFields: ["sku", "brand", "model", "category"],
        unknownFields: [],
        alternatives: skuMatches.filter((m) => m !== exact).map((m) => m.product),
        skuMatchType: "exact",
        matchedSku: exact.matchedSku,
        matchedSource: exact.matchedSource,
      };
    }
    const prefix = skuMatches.find((m) => m.matchType === "prefix");
    if (prefix && prefix.score >= 80) {
      return {
        matchedProduct: prefix.product,
        matchReason: `SKU prefix match: ${prefix.product.brand} ${prefix.product.model_name} (device SKU: ${device.sku}, matched: ${prefix.matchedSku})`,
        knownFields: ["sku", "brand", "model", "category"],
        unknownFields: [],
        alternatives: skuMatches.filter((m) => m !== prefix).map((m) => m.product),
        skuMatchType: "prefix",
        matchedSku: prefix.matchedSku,
        matchedSource: prefix.matchedSource,
      };
    }
    const fuzzy = skuMatches.find((m) => m.matchType === "fuzzy" && m.score >= 70);
    if (fuzzy) {
      return {
        matchedProduct: fuzzy.product,
        matchReason: `SKU fuzzy match: ${fuzzy.product.brand} ${fuzzy.product.model_name} (device SKU: ${device.sku}, matched: ${fuzzy.matchedSku}, score: ${fuzzy.score})`,
        knownFields: ["sku", "brand", "model", "category"],
        unknownFields: [],
        alternatives: skuMatches.filter((m) => m !== fuzzy).map((m) => m.product),
        skuMatchType: "fuzzy",
        matchedSku: fuzzy.matchedSku,
        matchedSource: fuzzy.matchedSource,
      };
    }

    // SKU exists but only weak matches — fall through to text matching but include alternatives
    const weakSkuAlts = skuMatches.length > 0 ? skuMatches.map((m) => m.product) : [];
    if (weakSkuAlts.length > 0 && catMappings.length > 0) {
      // Combine SKU weak matches with category text matching
      const textResult = textMatchDevice(device, products, catMappings);
      if (textResult.matchedProduct && textResult.matchedProduct.sku) {
        // Prefer text match if it has a SKU (more specific)
        return {
          ...textResult,
          alternatives: [...new Set([...weakSkuAlts, ...(textResult.alternatives ?? [])])],
          matchedSku: null,
          matchedSource: null,
        };
      }
      if (weakSkuAlts.length > 0) {
        return {
          matchedProduct: weakSkuAlts[0],
          matchReason: `Weak SKU match: ${weakSkuAlts[0].brand} ${weakSkuAlts[0].model_name} (device SKU: ${device.sku}) — verify`,
          knownFields: ["category"],
          unknownFields: getUnknownFieldsForCategory(device.category),
          alternatives: weakSkuAlts.slice(1),
          skuMatchType: "fuzzy",
          matchedSku: null,
          matchedSource: null,
        };
      }
    }
  }

  // ── Priority 2: Fallback to text-based matching ──
  if (catMappings.length > 0) {
    const textResult = textMatchDevice(device, products, catMappings);
    return { ...textResult, skuMatchType: null, matchedSku: null, matchedSource: null };
  }

  return {
    matchedProduct: null,
    matchReason: `Unrecognised device type: "${device.category}" — not a chargeable or monitorable component`,
    knownFields: [],
    unknownFields: ["category", "model", "specs"],
    alternatives: [],
    skuMatchType: null,
    matchedSku: null,
    matchedSource: null,
  };
}

function textMatchDevice(
  device: { name: string; category: string; sku: string },
  products: ComponentResult[],
  catMappings: string[],
): { matchedProduct: ComponentResult | null; matchReason: string; knownFields: string[]; unknownFields: string[]; alternatives: ComponentResult[] } {
  const categoryMatches = products.filter((p) => catMappings.includes(p.category ?? ""));

  if (categoryMatches.length === 0) {
    return {
      matchedProduct: null,
      matchReason: `No products in database for device type: ${device.category}`,
      knownFields: ["category"],
      unknownFields: ["brand", "model", "specs"],
      alternatives: [],
    };
  }

  const deviceNameLower = (device.name ?? "").toLowerCase();
  const deviceSkuLower = (device.sku ?? "").toLowerCase();

  const scored = categoryMatches.map((p) => {
    let score = 0;
    const brandLower = (p.brand ?? "").toLowerCase();
    const modelLower = (p.model_name ?? "").toLowerCase();

    if (brandLower && deviceNameLower.includes(brandLower)) score += 30;
    if (modelLower && deviceNameLower.includes(modelLower)) score += 40;
    if (modelLower && deviceSkuLower.includes(modelLower)) score += 25;
    if (brandLower && deviceSkuLower.includes(brandLower)) score += 15;
    if (modelLower === deviceNameLower) score += 50;
    const modelWords = modelLower.split(/[\s-]+/).filter((w) => w.length > 2);
    for (const w of modelWords) {
      if (deviceNameLower.includes(w)) score += 10;
    }

    return { product: p, score };
  });

  scored.sort((a, b) => b.score - a.score);

  const best = scored[0];
  const alternatives = scored.filter((s) => s.score > 20 && s !== best).map((s) => s.product);

  if (best && best.score >= 70) {
    return {
      matchedProduct: best.product,
      matchReason: `Matched ${best.product.brand} ${best.product.model_name}`,
      knownFields: ["brand", "model", "category"],
      unknownFields: [],
      alternatives,
    };
  }

  if (best && best.score >= 30) {
    return {
      matchedProduct: best.product,
      matchReason: `Best guess: ${best.product.brand} ${best.product.model_name} — confirm exact model`,
      knownFields: ["category"],
      unknownFields: getUnknownFieldsForCategory(device.category),
      alternatives,
    };
  }

  return {
    matchedProduct: null,
    matchReason: `Device "${device.name}" (${device.category}) could not be matched to any product in the database`,
    knownFields: [],
    unknownFields: getUnknownFieldsForCategory(device.category),
    alternatives: [],
  };
}

function getUnknownFieldsForCategory(apiCategory: string): string[] {
  const cat = apiCategory.toLowerCase();
  if (cat.includes("battery") || cat.includes("bms")) return ["capacity (Ah)", "chemistry", "count"];
  if (cat.includes("mppt") || cat.includes("solar")) return ["model", "amps"];
  if (cat.includes("inverter")) return ["model", "watts"];
  return ["model", "specs"];
}

// ── Component ──────────────────────────────────────────────────────────

export default function MonitoringImportStep({
  systemId,
  systemVoltage,
  onAddComponents,
  onClose,
  onSkip,
}: Props) {
  // Stage flow:
  // "loading-connections" → check DB first
  // "select-provider"     → no connections exist, pick which API to configure
  // "configure-api"       → fill in credentials for chosen provider
  // "saving-config"       → saving to Supabase
  // "select-api"          → multiple connections, pick one
  // "fetching"            → fetching devices from API
  // "results"             → show matched devices
  // "error"               → something went wrong
  const [stage, setStage] = useState<
    "loading-connections" | "select-provider" | "configure-api" | "saving-config" |
    "select-api" | "fetching" | "results" | "error"
  >("loading-connections");

  const [connections, setConnections] = useState<MonitoringConnection[]>([]);
  const [selectedConnection, setSelectedConnection] = useState<string | null>(null);
  const [selectedProvider, setSelectedProvider] = useState<ProviderConfig | null>(null);
  const [apiFieldValues, setApiFieldValues] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  const [deviceMatches, setDeviceMatches] = useState<DeviceMatch[]>([]);
  const [selectedDevices, setSelectedDevices] = useState<Set<string>>(new Set());
  const [addingDevices, setAddingDevices] = useState(false);
  const [overridingDeviceId, setOverridingDeviceId] = useState<string | null>(null);
  const [overrideSearch, setOverrideSearch] = useState("");

  const [products, setProducts] = useState<ComponentResult[]>([]);

  // ── Load connections + product DB ──
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setStage("loading-connections");

      // Load products for matching (background — don't block)
      fetchAllProducts(systemVoltage).then((all) => {
        if (!cancelled) setProducts(all);
      }).catch(() => {});

      // Check for monitoring connections
      const { data: conns, error: connErr } = await supabase
        .from("monitoring_connections")
        .select("id, provider, display_name, renogy_device_id, renogy_access_key, renogy_secret_key, discovered_capabilities, last_sync_at, last_discovery_at")
        .order("created_at", { ascending: false });

      if (cancelled) return;

      if (connErr) {
        setError(connErr.message);
        setStage("error");
        return;
      }

      if (!conns || conns.length === 0) {
        // ← KEY CHANGE: no connections → go straight to API setup, not a dead-end message
        setStage("select-provider");
        return;
      }

      setConnections(conns as unknown as MonitoringConnection[]);

      if (conns.length === 1) {
        setSelectedConnection(conns[0].id);
        // auto-fetch will be triggered by the selectedConnection effect
      } else {
        setStage("select-api");
      }
    };

    load();
    return () => { cancelled = true; };
  }, [systemVoltage]);

  // ── Auto-fetch when single connection is auto-selected ──
  useEffect(() => {
    if (selectedConnection && stage === "loading-connections") {
      fetchDevicesForConnection(selectedConnection);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedConnection]);

  // ── Save new API credentials ──
  const handleSaveApiConfig = useCallback(async () => {
    if (!selectedProvider) return;
    setStage("saving-config");
    setError(null);

    try {
      const { data: authData } = await supabase.auth.getUser();
      const userId = authData?.user?.id;
      if (!userId) throw new Error("Not logged in — sign in to save monitoring connections");

      const insertRow: Record<string, unknown> = {
        user_id: userId,
        provider: selectedProvider.id,
        display_name: selectedProvider.label,
      };

      for (const field of selectedProvider.fields) {
        if (apiFieldValues[field.key]?.trim()) {
          insertRow[field.key] = apiFieldValues[field.key].trim();
        }
      }

      const { data: newConn, error: insertErr } = await supabase
        .from("monitoring_connections")
        .insert(insertRow)
        .select("id, provider, display_name, renogy_device_id, renogy_access_key, renogy_secret_key, discovered_capabilities, last_sync_at, last_discovery_at")
        .maybeSingle();

      if (insertErr) throw new Error(insertErr.message);

      if (newConn) {
        setConnections([newConn as unknown as MonitoringConnection]);
        setSelectedConnection(newConn.id);
        await fetchDevicesForConnection(newConn.id, newConn as unknown as MonitoringConnection);
      } else {
        throw new Error("Connection saved but couldn't retrieve it — try refreshing");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setStage("error");
    }
  }, [selectedProvider, apiFieldValues]);

  // ── Fetch devices from a connection ──
  const fetchDevicesForConnection = useCallback(async (connId: string, overrideConn?: MonitoringConnection) => {
    const conn = overrideConn ?? connections.find((c) => c.id === connId);
    if (!conn) return;

    setStage("fetching");
    setError(null);

    try {
      // Ensure products are loaded before matching — prevents race condition
      // where fetchAllProducts hasn't resolved yet
      let prods = products;
      if (prods.length === 0) {
        prods = await fetchAllProducts(systemVoltage);
        setProducts(prods);
      }

      // Skip stale cache — always fetch live from the API so the ONE Core hub
      // (and any newly added devices) show up immediately after they're discovered.
      // The cache is only updated after a live fetch, so stale = missing hub.
      const caps = null; // force live fetch every time
      if (caps && caps.length > 0) {
        // Filter Zigbee and sort hub first
        const filteredCaps = caps.filter((cap) => {
          const skuUpper = (cap.sku ?? "").toUpperCase();
          const catLower = (cap.category ?? "").toLowerCase();
          if (skuUpper.startsWith("ZB-") || skuUpper.includes("ZIGBEE")) return false;
          if (catLower.includes("zigbee")) return false;
          return true;
        }).sort((a, b) => {
          const aIsHub = (a.category ?? "").toLowerCase().includes("core") ||
            (a.category ?? "").toLowerCase().includes("hub") ||
            (a.sku ?? "").toUpperCase().includes("RSHGWSN");
          const bIsHub = (b.category ?? "").toLowerCase().includes("core") ||
            (b.category ?? "").toLowerCase().includes("hub") ||
            (b.sku ?? "").toUpperCase().includes("RSHGWSN");
          if (aIsHub && !bIsHub) return -1;
          if (!aIsHub && bIsHub) return 1;
          return 0;
        });
        const matches = filteredCaps.map((cap) => buildDeviceMatch(cap, prods));
        setDeviceMatches(matches);
        const autoSelected = new Set(matches.filter((m) => m.confidence === "matched" || m.confidence === "sku_matched").map((m) => m.deviceId));
        setSelectedDevices(autoSelected);
        setStage("results");
        return;
      }

      // No cached caps — try live fetch for Renogy
      if (conn.provider === "renogy_one") {
        const { data, error: fnErr } = await supabase.functions.invoke("fetch-monitoring-data", {
          body: {
            action: "list_renogy_devices",
            renogy_access_key: (conn as unknown as Record<string, string>).renogy_access_key,
            renogy_secret_key: (conn as unknown as Record<string, string>).renogy_secret_key,
          },
        });

        if (fnErr) throw new Error(fnErr.message);

        const devices = (data?.devices ?? []) as Array<{
          deviceId: string;
          name: string;
          category: string;
          sku: string;
          onlineStatus: string;
        }>;

        if (devices.length === 0) {
          setError("No devices found on this Renogy account. Check your Access Key and make sure your hub is online.");
          setStage("error");
          return;
        }

        // Filter out Zigbee bridge/relay accessories — they're not electrical components
        const filteredDevices = devices.filter((d) => {
          const skuUpper = (d.sku ?? "").toUpperCase();
          const catLower = (d.category ?? "").toLowerCase();
          const nameLower = (d.name ?? "").toLowerCase();
          // Exclude Zigbee devices (SKU starts with ZB- or contains ZIGBEE)
          if (skuUpper.startsWith("ZB-") || skuUpper.includes("ZIGBEE")) return false;
          if (catLower.includes("zigbee") || nameLower.includes("zigbee")) return false;
          return true;
        });

        // Sort: hub/core device first (ONE Core parent device)
        const sortedDevices = [...filteredDevices].sort((a, b) => {
          const aIsHub = (a.category ?? "").toLowerCase().includes("core") ||
            (a.category ?? "").toLowerCase().includes("hub") ||
            (a.category ?? "").toLowerCase().includes("gateway") ||
            (a.sku ?? "").toUpperCase().includes("RSHGWSN");
          const bIsHub = (b.category ?? "").toLowerCase().includes("core") ||
            (b.category ?? "").toLowerCase().includes("hub") ||
            (b.category ?? "").toLowerCase().includes("gateway") ||
            (b.sku ?? "").toUpperCase().includes("RSHGWSN");
          if (aIsHub && !bIsHub) return -1;
          if (!aIsHub && bIsHub) return 1;
          return 0;
        });

        const matches = sortedDevices.map((d) => buildDeviceMatch(d, prods));
        setDeviceMatches(matches);
        const autoSelected = new Set(matches.filter((m) => m.confidence === "matched" || m.confidence === "sku_matched").map((m) => m.deviceId));
        setSelectedDevices(autoSelected);
        setStage("results");
        return;
      }

      // Other providers — try generic fetch
      const { data: liveData, error: fetchErr } = await supabase.functions.invoke("fetch-monitoring-data", {
        body: { connection_id: conn.id, system_id: systemId },
      });

      if (fetchErr) throw new Error(fetchErr.message);

      const deviceMetrics = (liveData?.device_metrics ?? []) as Array<{
        deviceId: string;
        name: string;
        category: string;
        online: boolean;
      }>;

      if (deviceMetrics.length === 0) {
        setError("No devices found from this monitoring connection. Try syncing your monitoring system first.");
        setStage("error");
        return;
      }

      const matches = deviceMetrics.map((dm) => buildDeviceMatch({ ...dm, sku: "", onlineStatus: dm.online !== false ? "online" : "offline" }, prods));
      setDeviceMatches(matches);
      const autoSelected = new Set(matches.filter((m) => m.confidence === "matched" || m.confidence === "sku_matched").map((m) => m.deviceId));
      setSelectedDevices(autoSelected);
      setStage("results");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setStage("error");
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connections, products, systemId, systemVoltage]);

  function buildDeviceMatch(d: { deviceId: string; name: string; category: string; sku: string; onlineStatus: string }, prods: ComponentResult[]): DeviceMatch {
    const result = matchDeviceToProduct({ name: d.name ?? "", category: d.category ?? "", sku: d.sku ?? "" }, prods);
    let confidence: MatchConfidence;
    if (result.skuMatchType === "exact" || result.skuMatchType === "prefix") {
      confidence = "sku_matched";
    } else if (result.matchedProduct) {
      confidence = result.unknownFields.length === 0 ? "matched" : "partial";
    } else {
      confidence = "unknown";
    }
    return {
      deviceId: d.deviceId ?? "",
      deviceName: d.name ?? d.deviceId ?? "Unknown device",
      deviceCategory: d.category ?? "unknown",
      deviceSku: d.sku ?? "",
      isOnline: d.onlineStatus !== "offline",
      confidence,
      matchedProduct: result.matchedProduct,
      matchReason: result.matchReason,
      knownFields: result.knownFields,
      unknownFields: result.unknownFields,
      alternatives: result.alternatives,
      skuMatchType: result.skuMatchType,
      matchedSku: result.matchedSku,
      matchedSource: result.matchedSource,
    };
  }

  // ── Handle add selected items ──
  const handleAddSelected = useCallback(async () => {
    setAddingDevices(true);
    try {
      const toAdd = deviceMatches
        .filter((m) => selectedDevices.has(m.deviceId) && m.matchedProduct)
        .map((m) => {
          const product = { ...m.matchedProduct! };
          // Auto-tick Bluetooth if the product has built-in Bluetooth monitoring or a BT module
          const mc = product.monitoring_connectivity ?? product.monitoringConnectivity;
          if (mc?.builtInBluetooth || mc?.bluetoothModule || product.bluetooth_monitoring === true) {
            product.hasDongle = true;
          }
          // Store the monitoring device ID so the atomic inventory item can be linked to live data
          (product as Record<string, unknown>)._monitoringDeviceId = m.deviceId;
          return product;
        });

      if (selectedConnection && deviceMatches.length > 0) {
        const caps = deviceMatches.map((m) => ({
          deviceId: m.deviceId,
          name: m.deviceName,
          category: m.deviceCategory,
          sku: m.deviceSku,
          onlineStatus: m.isOnline ? "online" : "offline",
        }));

        await supabase
          .from("monitoring_connections")
          .update({
            discovered_capabilities: caps,
            last_discovery_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          })
          .eq("id", selectedConnection);
      }

      if (toAdd.length > 0) {
        onAddComponents(toAdd);
      }
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setAddingDevices(false);
    }
  }, [deviceMatches, selectedDevices, selectedConnection, onAddComponents, onClose]);

  const toggleDevice = useCallback((deviceId: string) => {
    setSelectedDevices((prev) => {
      const next = new Set(prev);
      if (next.has(deviceId)) next.delete(deviceId);
      else next.add(deviceId);
      return next;
    });
  }, []);

  const handleOverrideAssign = useCallback((deviceId: string, product: ComponentResult) => {
    setDeviceMatches((prev) =>
      prev.map((m) => {
        if (m.deviceId !== deviceId) return m;
        return {
          ...m,
          confidence: "matched" as MatchConfidence,
          matchedProduct: product,
          matchReason: `Manually assigned: ${product.brand} ${product.model_name}`,
          knownFields: ["brand", "model", "category"],
          unknownFields: [],
          skuMatchType: null,
        };
      }),
    );
    setSelectedDevices((prev) => new Set(prev).add(deviceId));
    setOverridingDeviceId(null);
    setOverrideSearch("");
  }, []);

  const summary = useMemo(() => ({
    skuMatched: deviceMatches.filter((m) => m.confidence === "sku_matched").length,
    matched: deviceMatches.filter((m) => m.confidence === "matched").length,
    partial: deviceMatches.filter((m) => m.confidence === "partial").length,
    unknown: deviceMatches.filter((m) => m.confidence === "unknown").length,
    selected: selectedDevices.size,
    total: deviceMatches.length,
  }), [deviceMatches, selectedDevices]);

  const confidenceBadge = (conf: MatchConfidence) => {
    switch (conf) {
      case "sku_matched":
        return { label: "SKU Match", color: "var(--color-success)", bg: "color-mix(in srgb, var(--color-success) 12%, var(--color-surface))", icon: "ri-barcode-line" };
      case "matched":
        return { label: "Matched", color: "var(--color-success)", bg: "color-mix(in srgb, var(--color-success) 10%, var(--color-surface))", icon: "ri-check-double-line" };
      case "partial":
        return { label: "Partial match", color: "var(--color-warning)", bg: "color-mix(in srgb, var(--color-warning) 8%, var(--color-surface))", icon: "ri-alert-line" };
      case "unknown":
        return { label: "Unknown", color: "var(--color-ink-faint)", bg: "var(--color-surface-muted)", icon: "ri-question-line" };
    }
  };

  const allFieldsFilled = selectedProvider != null && selectedProvider.fields.every((f) => (apiFieldValues[f.key] ?? "").trim().length > 0);

  return (
    <div className="flex-1 overflow-y-auto p-5 flex flex-col gap-4">
      {/* ── Header ── */}
      <div>
        <p className="text-xs font-black" style={{ color: "var(--color-ink)" }}>Import from Monitoring</p>
        <p className="text-[11px] mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
          <i className="ri-wifi-line mr-1" style={{ color: "var(--color-build)" }} />
          Pull your existing devices from Victron VRM, Renogy DC Home, or other connected systems
        </p>
      </div>

      {/* ── Loading connections (brief spinner, usually sub-second) ── */}
      {stage === "loading-connections" && (
        <div className="flex items-center justify-center py-10">
          <div className="flex flex-col items-center gap-3">
            <div className="w-7 h-7 border-2 rounded-full animate-spin" style={{ borderColor: "var(--color-border)", borderTopColor: "var(--color-build)" }} />
            <p className="text-[11px]" style={{ color: "var(--color-ink-muted)" }}>Checking connections...</p>
          </div>
        </div>
      )}

      {/* ── Select provider — no existing connections, straight to setup ── */}
      {stage === "select-provider" && (
        <div className="flex flex-col gap-3">
          <div className="rounded-xl border p-3 flex items-start gap-2.5" style={{ background: "color-mix(in srgb, var(--color-build) 5%, var(--color-surface))", borderColor: "color-mix(in srgb, var(--color-build) 18%, var(--color-border))" }}>
            <i className="ri-information-line text-sm flex-shrink-0 mt-0.5" style={{ color: "var(--color-build)" }} />
            <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
              No monitoring system connected yet. Choose your system below to set it up and import your components.
            </p>
          </div>
          <p className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Which system do you use?</p>
          {PROVIDERS.map((provider) => (
            <button
              key={provider.id}
              onClick={() => { setSelectedProvider(provider); setApiFieldValues({}); setStage("configure-api"); }}
              className="flex items-center gap-3 p-4 rounded-2xl border text-left cursor-pointer transition-all hover:opacity-90"
              style={{ background: "var(--color-surface-alt)", borderColor: "var(--color-border)" }}
            >
              <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: `color-mix(in srgb, var(--color-build) 12%, var(--color-surface))` }}>
                <i className={`${provider.icon} text-base`} style={{ color: "var(--color-build)" }} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>{provider.label}</p>
                <p className="text-[10px] mt-0.5 leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{provider.description}</p>
              </div>
              <i className="ri-arrow-right-s-line text-sm flex-shrink-0" style={{ color: "var(--color-ink-faint)" }} />
            </button>
          ))}
          <button
            onClick={onSkip}
            className="w-full py-2.5 rounded-xl text-xs font-bold border cursor-pointer whitespace-nowrap"
            style={{ borderColor: "var(--color-border)", color: "var(--color-ink-muted)", background: "var(--color-surface-alt)" }}
          >
            Skip — browse components manually
          </button>
        </div>
      )}

      {/* ── Configure API credentials ── */}
      {stage === "configure-api" && selectedProvider && (
        <div className="flex flex-col gap-4">
          <button
            onClick={() => setStage("select-provider")}
            className="flex items-center gap-1.5 text-[10px] font-bold cursor-pointer w-fit"
            style={{ color: "var(--color-ink-faint)" }}
          >
            <i className="ri-arrow-left-line text-xs" />Back
          </button>

          <div className="flex items-center gap-3 p-3.5 rounded-2xl" style={{ background: "color-mix(in srgb, var(--color-build) 8%, var(--color-surface))", border: `1px solid color-mix(in srgb, var(--color-build) 20%, var(--color-border))` }}>
            <div className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: `color-mix(in srgb, var(--color-build) 14%, var(--color-surface))` }}>
              <i className={`${selectedProvider.icon} text-base`} style={{ color: "var(--color-build)" }} />
            </div>
            <div>
              <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>{selectedProvider.label}</p>
              <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>{selectedProvider.description}</p>
            </div>
          </div>

          <div className="flex flex-col gap-3">
            {selectedProvider.fields.map((field) => (
              <div key={field.key}>
                <label className="block text-[10px] font-bold uppercase tracking-wider mb-1.5" style={{ color: "var(--color-ink-muted)" }}>
                  {field.label}
                </label>
                <input
                  type={field.type ?? "text"}
                  value={apiFieldValues[field.key] ?? ""}
                  onChange={(e) => setApiFieldValues((prev) => ({ ...prev, [field.key]: e.target.value }))}
                  placeholder={field.placeholder}
                  className="w-full px-3 py-2.5 rounded-xl text-sm outline-none border"
                  style={{
                    background: "var(--color-surface-alt)",
                    borderColor: "var(--color-border)",
                    color: "var(--color-ink)",
                    fontSize: "13px",
                  }}
                />
                {field.helpText && (
                  <p className="text-[9px] mt-1 leading-relaxed" style={{ color: "var(--color-ink-faint)" }}>
                    <i className="ri-information-line mr-0.5" />{field.helpText}
                  </p>
                )}
              </div>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onSkip}
              className="px-4 py-2.5 rounded-xl text-xs font-bold border cursor-pointer whitespace-nowrap"
              style={{ borderColor: "var(--color-border)", color: "var(--color-ink-muted)", background: "var(--color-surface-alt)" }}
            >
              Skip
            </button>
            <button
              onClick={handleSaveApiConfig}
              disabled={!allFieldsFilled}
              className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap transition-all hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed"
              style={{ background: "var(--color-build)" }}
            >
              <i className="ri-plug-line" />Connect & import devices
            </button>
          </div>
        </div>
      )}

      {/* ── Saving config ── */}
      {stage === "saving-config" && (
        <div className="flex flex-col items-center gap-4 py-10">
          <div className="w-8 h-8 border-2 rounded-full animate-spin" style={{ borderColor: "var(--color-border)", borderTopColor: "var(--color-build)" }} />
          <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Connecting to {selectedProvider?.label}...</p>
          <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>Saving credentials and fetching your devices</p>
        </div>
      )}

      {/* ── Select API (multiple connections) ── */}
      {stage === "select-api" && (
        <div className="flex flex-col gap-3">
          <p className="text-[10px] font-semibold" style={{ color: "var(--color-ink-muted)" }}>
            Select which monitoring system to import from:
          </p>
          {connections.map((conn) => {
            const isSelected = selectedConnection === conn.id;
            const providerLabel = PROVIDER_LABELS[conn.provider] ?? conn.provider;
            const providerIcon = PROVIDER_ICONS[conn.provider] ?? "ri-wifi-line";
            const hasCapabilities = (conn.discovered_capabilities?.length ?? 0) > 0;
            return (
              <button
                key={conn.id}
                onClick={() => { setSelectedConnection(conn.id); fetchDevicesForConnection(conn.id); }}
                className="flex items-center gap-3 p-4 rounded-2xl border text-left cursor-pointer transition-all hover:opacity-90"
                style={{
                  background: isSelected ? `color-mix(in srgb, var(--color-build) 6%, var(--color-surface-alt))` : "var(--color-surface-alt)",
                  borderColor: isSelected ? "var(--color-build)" : "var(--color-border)",
                }}
              >
                <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: `color-mix(in srgb, var(--color-build) 12%, var(--color-surface))` }}>
                  <i className={`${providerIcon} text-base`} style={{ color: "var(--color-build)" }} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>{conn.display_name ?? providerLabel}</p>
                  <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                    {providerLabel}
                    {hasCapabilities ? ` · ${conn.discovered_capabilities!.length} devices cached` : ""}
                    {conn.last_sync_at ? ` · Last sync: ${new Date(conn.last_sync_at).toLocaleDateString()}` : ""}
                  </p>
                </div>
                <i className="ri-arrow-right-s-line text-sm flex-shrink-0" style={{ color: "var(--color-ink-faint)" }} />
              </button>
            );
          })}
          <button
            onClick={onSkip}
            className="w-full py-2.5 rounded-xl text-xs font-bold border cursor-pointer whitespace-nowrap"
            style={{ borderColor: "var(--color-border)", color: "var(--color-ink-muted)", background: "var(--color-surface-alt)" }}
          >
            Skip — browse manually
          </button>
        </div>
      )}

      {/* ── Fetching ── */}
      {stage === "fetching" && (
        <div className="flex flex-col items-center gap-4 py-10">
          <div className="relative">
            <div className="w-14 h-14 border-2 rounded-full animate-spin" style={{ borderColor: "var(--color-border)", borderTopColor: "var(--color-build)" }} />
            <div className="absolute inset-0 flex items-center justify-center">
              <i className="ri-search-line text-base" style={{ color: "var(--color-build)" }} />
            </div>
          </div>
          <div className="text-center">
            <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Scanning your devices...</p>
            <p className="text-[11px] mt-1" style={{ color: "var(--color-ink-muted)" }}>
              Fetching from {PROVIDER_LABELS[connections.find((c) => c.id === selectedConnection)?.provider ?? ""] ?? "your monitoring system"}
            </p>
          </div>
        </div>
      )}

      {/* ── Results ── */}
      {stage === "results" && (
        <>
          <div className="flex items-center gap-2 flex-wrap">
            {summary.skuMatched > 0 && (
              <span className="text-[9px] font-bold px-2 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-success) 12%, var(--color-surface))", color: "var(--color-success)" }}>
                <i className="ri-barcode-line mr-0.5" />{summary.skuMatched} SKU
              </span>
            )}
            {summary.matched > 0 && (
              <span className="text-[9px] font-bold px-2 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-success) 10%, var(--color-surface))", color: "var(--color-success)" }}>
                <i className="ri-check-double-line mr-0.5" />{summary.matched} matched
              </span>
            )}
            {summary.partial > 0 && (
              <span className="text-[9px] font-bold px-2 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-warning) 10%, var(--color-surface))", color: "var(--color-warning)" }}>
                <i className="ri-alert-line mr-0.5" />{summary.partial} partial
              </span>
            )}
            {summary.unknown > 0 && (
              <span className="text-[9px] font-bold px-2 py-0.5 rounded-full" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-faint)" }}>
                <i className="ri-question-line mr-0.5" />{summary.unknown} unknown
              </span>
            )}
            <button
              onClick={() => {
                const allSelectable = new Set(deviceMatches.filter((m) => m.matchedProduct).map((m) => m.deviceId));
                setSelectedDevices(allSelectable);
              }}
              className="ml-auto text-[9px] font-bold px-2 py-1 rounded-full cursor-pointer whitespace-nowrap"
              style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)" }}
            >
              Select all matchable
            </button>
          </div>

          <div className="flex flex-col gap-2">
            {deviceMatches.map((match) => {
              const badge = confidenceBadge(match.confidence);
              const isSelected = selectedDevices.has(match.deviceId);
              const canSelect = match.matchedProduct != null;
              const isBattery = match.deviceCategory?.toLowerCase().includes("battery") || match.deviceCategory?.toLowerCase().includes("bms");

              return (
                <div
                  key={match.deviceId}
                  className="rounded-xl border p-3.5 transition-all"
                  style={{
                    background: isSelected && canSelect
                      ? `color-mix(in srgb, ${badge.color} 6%, var(--color-surface))`
                      : "var(--color-surface-alt)",
                    borderColor: isSelected && canSelect ? badge.color : "var(--color-border)",
                    borderWidth: isSelected && canSelect ? 2 : 1,
                    opacity: canSelect ? 1 : 0.85,
                  }}
                >
                  <div className="flex items-start gap-3">
                    {canSelect && (
                      <button
                        onClick={() => toggleDevice(match.deviceId)}
                        className="w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 mt-0.5 cursor-pointer transition-all"
                        style={{
                          borderColor: isSelected ? badge.color : "var(--color-border)",
                          background: isSelected ? badge.color : "transparent",
                        }}
                      >
                        {isSelected && <i className="ri-check-line text-[9px] text-white" />}
                      </button>
                    )}

                    <div className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: `color-mix(in srgb, ${badge.color} 10%, var(--color-surface))` }}>
                      <i className={`${match.confidence === "matched" ? "ri-cpu-line" : "ri-smartphone-line"} text-sm`} style={{ color: badge.color }} />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap pr-14">
                        <p className="text-xs font-extrabold truncate" style={{ color: "var(--color-ink)" }}>
                          {match.matchedProduct
                            ? `${match.matchedProduct.brand} ${match.matchedProduct.model_name}`
                            : match.deviceName}
                        </p>
                        {match.matchedProduct?.sku && (
                          <span className="text-[8px] font-mono font-bold px-1.5 py-0.5 rounded flex-shrink-0" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-faint)" }}>
                            {match.matchedProduct.sku}
                          </span>
                        )}
                        {/* ── Match source badges ── */}
                        {match.confidence === "sku_matched" && match.skuMatchType && (
                          <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full flex-shrink-0" style={{ background: badge.bg, color: badge.color }}>
                            <i className={`${badge.icon} text-[7px] mr-0.5`} />
                            {match.skuMatchType === "exact" ? "Exact SKU" : match.skuMatchType === "prefix" ? "SKU Prefix" : "SKU Fuzzy"}
                            {match.matchedSource === "regional_sku" && (
                              <span className="ml-1 opacity-80">(regional: {match.matchedSku})</span>
                            )}
                            {match.matchedSource === "alternate_sku" && (
                              <span className="ml-1 opacity-80">(alt: {match.matchedSku})</span>
                            )}
                            {match.matchedSource === "sku" && (
                              <span className="ml-1 opacity-80">({match.matchedSku})</span>
                            )}
                          </span>
                        )}

                        {/* ── Superseded chip: newer version available ── */}
                        {match.matchedProduct?.canonical_product_id && (() => {
                          const canonical = products.find((p) => p.id === match.matchedProduct?.canonical_product_id);
                          if (!canonical) return null;
                          return (
                            <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full flex-shrink-0 flex items-center gap-0.5" style={{ background: "color-mix(in srgb, var(--color-learn) 10%, var(--color-surface))", color: "var(--color-learn)" }}>
                              <i className="ri-arrow-up-circle-line text-[7px]" />
                              Newer version: {canonical.brand} {canonical.model_name}
                            </span>
                          );
                        })()}

                        {/* ── Confidence badge ── */}
                        <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full flex-shrink-0" style={{ background: badge.bg, color: badge.color }}>
                          <i className={`${badge.icon} text-[7px] mr-0.5`} />{badge.label}
                        </span>

                        {!match.isOnline && (
                          <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full flex-shrink-0" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-faint)" }}>
                            offline
                          </span>
                        )}
                      </div>

                      {/* Device SKU code from API */}
                      {match.deviceSku && (
                        <p className="text-[9px] mt-0.5 font-mono" style={{ color: "var(--color-ink-faint)" }}>
                          <i className="ri-barcode-line mr-1 text-[8px]" />
                          Device SKU: <span className="font-bold" style={{ color: "var(--color-ink-muted)" }}>{match.deviceSku}</span>
                        </p>
                      )}

                      <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
                        {match.matchReason}
                      </p>

                      {match.unknownFields.length > 0 && (
                        <div className="mt-2 rounded-lg p-2.5" style={{ background: match.confidence === "unknown" ? "color-mix(in srgb, var(--color-warning) 5%, var(--color-surface))" : "var(--color-surface-muted)", border: `1px solid ${match.confidence === "unknown" ? "color-mix(in srgb, var(--color-warning) 15%, var(--color-border))" : "var(--color-border)"}` }}>
                          {match.confidence === "unknown" && isBattery ? (
                            <div>
                              <p className="text-[10px] font-bold" style={{ color: "var(--color-warning)" }}>
                                <i className="ri-lightbulb-line mr-1" />Battery detected — manual setup required
                              </p>
                              <p className="text-[9px] mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
                                We can see battery data from your monitoring system, but we can&apos;t determine the brand, model, capacity, chemistry, or count. This is normal for batteries without Bluetooth BMS — the shunt can see current but can&apos;t identify the batteries themselves.
                              </p>
                              <p className="text-[9px] mt-1 font-semibold" style={{ color: "var(--color-ink)" }}>
                                Add your batteries manually in the Battery category.
                              </p>
                            </div>
                          ) : match.confidence === "unknown" ? (
                            <div>
                              <p className="text-[10px] font-bold" style={{ color: "var(--color-ink-muted)" }}>
                                <i className="ri-information-line mr-1" />Not in our database
                              </p>
                              <p className="text-[9px] mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
                                This device isn&apos;t in our product database yet. You&apos;ll need to add it manually or request it be added.
                              </p>
                            </div>
                          ) : (
                            <div>
                              <p className="text-[10px] font-semibold" style={{ color: "var(--color-ink)" }}>
                                <i className="ri-information-line mr-1" />Still need to confirm:
                              </p>
                              <div className="flex flex-wrap gap-1 mt-1">
                                {match.unknownFields.map((f) => (
                                  <span key={f} className="text-[8px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-warning) 10%, var(--color-surface))", color: "var(--color-warning)" }}>
                                    {f}
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      {match.matchedProduct && match.confidence === "matched" && (
                        <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                          {match.matchedProduct.capacity_ah != null && (
                            <span className="text-[9px] font-bold" style={{ color: "var(--color-success)" }}>{match.matchedProduct.capacity_ah}Ah</span>
                          )}
                          {match.matchedProduct.voltage_v != null && (
                            <span className="text-[9px] font-semibold" style={{ color: "var(--color-ink-muted)" }}>{match.matchedProduct.voltage_v}V</span>
                          )}
                          {match.matchedProduct.watt_peak_wp != null && (
                            <span className="text-[9px] font-semibold" style={{ color: "var(--color-warning)" }}>{match.matchedProduct.watt_peak_wp}W</span>
                          )}
                          {match.matchedProduct.mppt_charge_current_a != null && (
                            <span className="text-[9px] font-semibold" style={{ color: "var(--color-success)" }}>{match.matchedProduct.mppt_charge_current_a}A MPPT</span>
                          )}
                        </div>
                      )}

                      {/* ── Override: manual product assignment for unknown/partial ── */}
                      {match.confidence !== "sku_matched" && match.confidence !== "matched" && (
                        <>
                          {match.alternatives && match.alternatives.length > 0 && (
                            <div className="mt-2">
                              <p className="text-[9px] font-bold mb-1" style={{ color: "var(--color-ink-faint)" }}>
                                <i className="ri-git-branch-line mr-0.5" />Alternatives:
                              </p>
                              <div className="flex flex-wrap gap-1">
                                {match.alternatives.map((alt) => (
                                  <button
                                    key={alt.id}
                                    onClick={() => handleOverrideAssign(match.deviceId, alt)}
                                    className="text-[9px] font-bold px-2 py-1 rounded-full border cursor-pointer whitespace-nowrap hover:opacity-80"
                                    style={{ borderColor: "var(--color-border)", background: "var(--color-surface)", color: "var(--color-ink)" }}
                                  >
                                    {alt.brand} {alt.model_name}
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}

                          {overridingDeviceId === match.deviceId ? (
                            <div className="mt-2 rounded-lg p-2" style={{ background: "var(--color-surface)", border: "1px solid var(--color-border)" }}>
                              <div className="flex items-center gap-1.5 mb-1.5">
                                <div className="flex-1 min-w-0">
                                  <ComponentSearchField
                                    products={products}
                                    placeholder="Search product..."
                                    systemVoltage={systemVoltage}
                                    onSelect={(product) => {
                                      handleOverrideAssign(match.deviceId, product);
                                    }}
                                    autoFocus
                                    usePortal
                                  />
                                </div>
                                <button
                                  onClick={() => { setOverridingDeviceId(null); setOverrideSearch(""); }}
                                  className="w-6 h-6 flex items-center justify-center rounded-full cursor-pointer flex-shrink-0"
                                  style={{ background: "var(--color-surface-muted)" }}
                                >
                                  <i className="ri-close-line text-[10px]" style={{ color: "var(--color-ink-faint)" }} />
                                </button>
                              </div>
                            </div>
                          ) : (
                            <button
                              onClick={() => { setOverridingDeviceId(match.deviceId); setOverrideSearch(""); }}
                              className="mt-2 text-[9px] font-bold px-2 py-1 rounded-lg border cursor-pointer whitespace-nowrap flex items-center gap-1 hover:opacity-80"
                              style={{ borderColor: "var(--color-border)", background: "var(--color-surface-muted)", color: "var(--color-ink-muted)" }}
                            >
                              <i className="ri-search-line text-[8px]" />Assign product manually
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {deviceMatches.length === 0 && (
            <div className="flex flex-col items-center gap-3 py-8">
              <div className="w-12 h-12 flex items-center justify-center rounded-2xl" style={{ background: "var(--color-surface-muted)" }}>
                <i className="ri-inbox-line text-lg" style={{ color: "var(--color-ink-faint)" }} />
              </div>
              <p className="text-sm font-bold" style={{ color: "var(--color-ink-muted)" }}>No devices found</p>
              <p className="text-[11px] text-center" style={{ color: "var(--color-ink-faint)" }}>
                No identifiable devices were found on this connection. Make sure your hub is online and devices are paired.
              </p>
            </div>
          )}

          {deviceMatches.length > 0 && (
            <div className="flex items-center gap-2 pt-2">
              <button
                onClick={onSkip}
                className="px-4 py-2.5 rounded-xl text-xs font-bold border cursor-pointer whitespace-nowrap"
                style={{ borderColor: "var(--color-border)", color: "var(--color-ink-muted)", background: "var(--color-surface-alt)" }}
              >
                Skip — browse manually
              </button>
              <button
                onClick={handleAddSelected}
                disabled={summary.selected === 0 || addingDevices}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap transition-all hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed"
                style={{ background: "var(--color-build)" }}
              >
                {addingDevices ? (
                  <><div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />Adding...</>
                ) : (
                  <><i className="ri-add-line" />Add {summary.selected > 0 ? `${summary.selected} matched` : "selected"}</>
                )}
              </button>
            </div>
          )}
        </>
      )}

      {/* ── Error ── */}
      {stage === "error" && (
        <div className="rounded-2xl p-4 flex items-start gap-3" style={{ background: "color-mix(in srgb, var(--color-danger) 6%, var(--color-surface))", border: "1px solid color-mix(in srgb, var(--color-danger) 20%, var(--color-border))" }}>
          <i className="ri-error-warning-line text-sm flex-shrink-0 mt-0.5" style={{ color: "var(--color-danger)" }} />
          <div>
            <p className="text-xs font-bold" style={{ color: "var(--color-danger)" }}>Something went wrong</p>
            <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-muted)" }}>{error}</p>
            <div className="flex items-center gap-2 mt-3">
              <button
                onClick={() => { setError(null); setStage(connections.length > 0 ? "select-api" : "select-provider"); }}
                className="text-[10px] font-bold px-3 py-1.5 rounded-lg border cursor-pointer whitespace-nowrap"
                style={{ borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }}
              >
                <i className="ri-arrow-left-line mr-1" />Try again
              </button>
              <button
                onClick={onSkip}
                className="text-[10px] font-bold px-3 py-1.5 rounded-lg cursor-pointer whitespace-nowrap"
                style={{ background: "var(--color-build)", color: "white" }}
              >
                Skip — browse manually
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}