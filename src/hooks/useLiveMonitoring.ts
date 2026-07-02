import { useState, useEffect, useCallback, useRef } from "react";
import { supabase, safeGetSession } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

// ─── Types ────────────────────────────────────────────────────────────────────

export type MonitoringProvider = "victron_vrm" | "renogy_one" | "ecoflow" | "bluetti";

export interface MonitoringConnection {
  id: string;
  system_id: string;
  provider: MonitoringProvider;
  is_active: boolean;
  display_name: string | null;
  device_model: string | null;
  last_sync_at: string | null;
  last_error: string | null;
  sync_interval_minutes: number;
  // Victron
  vrm_token?: string | null;
  vrm_site_id?: string | null;
  vrm_user_id?: string | null;
  // Renogy
  renogy_access_key?: string | null;
  renogy_secret_key?: string | null;
  renogy_device_id?: string | null;
  // EcoFlow
  ecoflow_access_key?: string | null;
  ecoflow_secret_key?: string | null;
  // Bluetti
  bluetti_client_id?: string | null;
  bluetti_client_secret?: string | null;
}

export interface LiveReading {
  soc_percent: number | null;
  battery_voltage: number | null;
  battery_current: number | null;
  battery_power_w: number | null;
  pv_power_w: number | null;
  solar_charge_w: number | null;
  solar_charge_amps: number | null;
  daily_yield_wh: number | null;
  ac_load_w: number | null;
  dc_load_w: number | null;
  charge_state: string | null;
  battery_temp_c: number | null;
  aux_charge_w: number | null;
  aux_charge_amps: number | null;
  recorded_at: string;
  provider: MonitoringProvider;
  is_live: boolean;
}

export interface DeviceMetric {
  deviceId: string;
  name: string;
  category: string;
  online: boolean;
  metrics: Record<string, unknown>;
  relays?: Array<{
    channelId: string;
    label: string;
    state: "on" | "off" | "unknown";
    rawValue: unknown;
  }>;
}

export interface UseLiveMonitoringReturn {
  connections: MonitoringConnection[];
  activeConnection: MonitoringConnection | null;
  latestReading: LiveReading | null;
  isConnected: boolean;
  isLoading: boolean;
  isFetching: boolean;
  fetchError: string | null;
  lastSyncAt: string | null;
  deviceMetrics: DeviceMetric[];
  refresh: () => Promise<void>;
  loadConnections: () => Promise<void>;
  saveConnection: (connection: Partial<MonitoringConnection> & { provider: MonitoringProvider }) => Promise<boolean>;
  deleteConnection: (connectionId: string) => Promise<boolean>;
  testConnection: (connectionId: string) => Promise<{ success: boolean; error?: string; reading?: LiveReading }>;
}

const POLLING_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes
const STALE_THRESHOLD_MS = 15 * 60 * 1000; // 15 minutes = stale

// ─── Provider meta ────────────────────────────────────────────────────────────

export const PROVIDER_META: Record<MonitoringProvider, {
  label: string;
  icon: string;
  color: string;
  description: string;
  setupUrl: string;
  fields: { key: string; label: string; placeholder: string; type: "text" | "password"; hint: string; required?: boolean }[];
}> = {
  victron_vrm: {
    label: "Victron VRM",
    icon: "ri-battery-2-charge-line",
    color: "#005F8F",
    description: "Connect your Cerbo GX, Venus GX, or any Victron system connected to VRM Portal",
    setupUrl: "https://vrm.victronenergy.com/",
    fields: [
      {
        key: "vrm_token",
        label: "VRM Personal Access Token",
        placeholder: "e.g. vrmtoken_abc123...",
        type: "password",
        hint: "In VRM Portal → Preferences → Integrations → Access tokens → Add",
      },
      {
        key: "vrm_site_id",
        label: "Installation ID (Site ID)",
        placeholder: "e.g. 123456",
        type: "text",
        hint: "Found in your VRM Portal URL: vrm.victronenergy.com/installation/[ID]/",
      },
    ],
  },
  renogy_one: {
    label: "Renogy ONE Core",
    icon: "ri-cpu-line",
    color: "#E8651A",
    description: "Connect your Renogy ONE Core or M1 Hub via the Renogy Developer API",
    setupUrl: "https://platform.renogy.com/apikey/",
    fields: [
      {
        key: "renogy_access_key",
        label: "API Access Key",
        placeholder: "Your Renogy Access Key",
        type: "text",
        hint: "Go to platform.renogy.com → API Key Management → Create New Key. Copy the Access Key shown.",
      },
      {
        key: "renogy_secret_key",
        label: "API Secret Key",
        placeholder: "Your Renogy Secret Key",
        type: "password",
        hint: "Shown once when you create the key — copy it immediately. Never share it.",
      },
      {
        key: "renogy_device_id",
        label: "Device ID (optional — we can auto-detect)",
        placeholder: "Leave blank to auto-detect, or enter your device ID",
        type: "text",
        hint: "We'll auto-detect your ONE Core from your account. Only needed if you have multiple devices and want a specific one.",
        required: false,
      },
    ],
  },
  ecoflow: {
    label: "EcoFlow",
    icon: "ri-flashlight-line",
    color: "#3D8BE8",
    description: "Connect EcoFlow Delta or River series with solar panels",
    setupUrl: "https://developer-eu.ecoflow.com/",
    fields: [
      {
        key: "ecoflow_access_key",
        label: "App Access Key",
        placeholder: "Your EcoFlow Access Key",
        type: "text",
        hint: "EcoFlow Developer Portal → Create App → Access Key",
      },
      {
        key: "ecoflow_secret_key",
        label: "App Secret Key",
        placeholder: "Your EcoFlow Secret Key",
        type: "password",
        hint: "Found alongside your Access Key in the developer portal",
      },
    ],
  },
  bluetti: {
    label: "Bluetti",
    icon: "ri-battery-charge-line",
    color: "#1DBF73",
    description: "Connect Bluetti AC200/AC300 series power stations",
    setupUrl: "https://developer.bluettipower.com/",
    fields: [
      {
        key: "bluetti_client_id",
        label: "API Client ID",
        placeholder: "Your Bluetti Client ID",
        type: "text",
        hint: "Bluetti Developer Portal → My Apps → Client ID",
      },
      {
        key: "bluetti_client_secret",
        label: "API Client Secret",
        placeholder: "Your Bluetti Client Secret",
        type: "password",
        hint: "Found alongside Client ID in the developer portal",
      },
    ],
  },
};

// ─── Hook ─────────────────────────────────────────────────────────────────────

export function useLiveMonitoring(systemId: string): UseLiveMonitoringReturn {
  const { user, authReady } = useAuth();
  const [connections, setConnections] = useState<MonitoringConnection[]>([]);
  const [latestReading, setLatestReading] = useState<LiveReading | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isFetching, setIsFetching] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const pollingRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const lastFetchRef = useRef<number>(0);

  const [deviceMetrics, setDeviceMetrics] = useState<DeviceMetric[]>([]);

  const activeConnection = connections.find(
    (c) => c.system_id === systemId && c.is_active
  ) ?? null;

  const isConnected = activeConnection !== null;
  const lastSyncAt = activeConnection?.last_sync_at ?? null;

  // Load connections from DB
  const loadConnections = useCallback(async () => {
    if (!user || !authReady) return;
    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from("monitoring_connections")
        .select("id, system_id, provider, is_active, display_name, device_model, last_sync_at, last_error, sync_interval_minutes, vrm_site_id, vrm_user_id, renogy_device_id, ecoflow_access_key, ecoflow_secret_key, bluetti_client_id, bluetti_client_secret, discovered_capabilities, last_discovery_at")
        .eq("user_id", user.id)
        .eq("system_id", systemId);

      if (!error && data) {
        setConnections(data as MonitoringConnection[]);
      }
    } finally {
      setIsLoading(false);
    }
  }, [user, systemId]);

  // Load the most recent reading from DB (fast — no API call)
  const loadLatestReading = useCallback(async () => {
    if (!user || !authReady || !systemId) return;
    const { data } = await supabase
      .from("monitoring_readings")
      .select("*")
      .eq("user_id", user.id)
      .eq("system_id", systemId)
      .order("recorded_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (data) {
      const isStale = Date.now() - new Date(data.recorded_at).getTime() > STALE_THRESHOLD_MS;
      setLatestReading({
        soc_percent: data.soc_percent,
        battery_voltage: data.battery_voltage,
        battery_current: data.battery_current,
        battery_power_w: data.battery_power_w,
        pv_power_w: data.pv_power_w,
        solar_charge_w: data.solar_charge_w ?? data.pv_power_w,
        solar_charge_amps: data.solar_charge_amps ?? data.pv_current,
        daily_yield_wh: data.daily_yield_wh,
        ac_load_w: data.ac_load_w,
        dc_load_w: data.dc_load_w,
        charge_state: data.charge_state,
        battery_temp_c: data.battery_temp_c,
        aux_charge_w: data.aux_charge_w,
        aux_charge_amps: data.aux_charge_amps,
        recorded_at: data.recorded_at,
        provider: data.provider as MonitoringProvider,
        is_live: !isStale,
      });

      // Restore device_metrics from the last reading so offline == still see devices
      if (data.device_metrics && Array.isArray(data.device_metrics)) {
        setDeviceMetrics(data.device_metrics as DeviceMetric[]);
      }
    }
  }, [user, systemId]);

  // Fetch fresh data from monitoring API via edge function
  const refresh = useCallback(async () => {
    if (!user || !authReady || !activeConnection) return;

    // Rate limit: don't fetch more than once per minute
    if (Date.now() - lastFetchRef.current < 60 * 1000) return;
    lastFetchRef.current = Date.now();

    setIsFetching(true);
    setFetchError(null);

    try {
      const { data: sessionData } = await safeGetSession();
      const token = sessionData?.session?.access_token;
      if (!token) throw new Error("Not authenticated");

      const { data, error } = await supabase.functions.invoke("fetch-monitoring-data", {
        body: { connection_id: activeConnection.id, system_id: systemId },
      });

      if (error || !data?.success) {
        const msg = data?.error ?? error?.message ?? "Failed to fetch monitoring data";
        setFetchError(msg);
        // Update connection's last_error state locally
        setConnections((prev) =>
          prev.map((c) =>
            c.id === activeConnection.id ? { ...c, last_error: msg, last_sync_at: new Date().toISOString() } : c
          )
        );
        return;
      }

      if (data.reading) {
        const r = data.reading;
        const isStale = Date.now() - new Date(r.recorded_at).getTime() > STALE_THRESHOLD_MS;
        setLatestReading({
          soc_percent: r.soc_percent,
          battery_voltage: r.battery_voltage,
          battery_current: r.battery_current,
          battery_power_w: r.battery_power_w,
          pv_power_w: r.pv_power_w,
          solar_charge_w: r.solar_charge_w ?? r.pv_power_w,
          solar_charge_amps: r.solar_charge_amps ?? r.pv_current,
          daily_yield_wh: r.daily_yield_wh,
          ac_load_w: r.ac_load_w,
          dc_load_w: r.dc_load_w,
          charge_state: r.charge_state,
          battery_temp_c: r.battery_temp_c,
          aux_charge_w: r.aux_charge_w,
          aux_charge_amps: r.aux_charge_amps,
          recorded_at: r.recorded_at,
          provider: data.provider as MonitoringProvider,
          is_live: !isStale,
        });
      }

      if (data.device_metrics && Array.isArray(data.device_metrics)) {
        setDeviceMetrics(data.device_metrics as DeviceMetric[]);
      }

      // Refresh connection state
      setConnections((prev) =>
        prev.map((c) =>
          c.id === activeConnection.id
            ? { ...c, last_sync_at: new Date().toISOString(), last_error: null }
            : c
        )
      );
    } catch (err) {
      setFetchError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setIsFetching(false);
    }
  }, [user, activeConnection, systemId]);

  // Test a connection before saving
  const testConnection = useCallback(async (connectionId: string) => {
    if (!user || !authReady) return { success: false, error: "Not authenticated" };
    setIsFetching(true);
    try {
      const { data, error } = await supabase.functions.invoke("fetch-monitoring-data", {
        body: { connection_id: connectionId, system_id: systemId },
      });

      if (error) return { success: false, error: error.message };
      if (!data?.success) return { success: false, error: data?.error ?? "API returned no data" };

      return { success: true, reading: data.reading as LiveReading };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : "Unknown error" };
    } finally {
      setIsFetching(false);
    }
  }, [user, systemId]);

  // Save (upsert) a monitoring connection
  const saveConnection = useCallback(async (
    connection: Partial<MonitoringConnection> & { provider: MonitoringProvider }
  ): Promise<boolean> => {
    if (!user || !authReady) {
      console.error("saveConnection: no authenticated user");
      return false;
    }
    const targetSystemId = connection.system_id || systemId;
    if (!targetSystemId || targetSystemId.trim() === "") {
      console.error("saveConnection: systemId is empty — cannot save");
      return false;
    }
    try {
      const now = new Date().toISOString();
      const payload: Record<string, unknown> = {
        user_id: user.id,
        system_id: targetSystemId,
        provider: connection.provider,
        is_active: connection.is_active ?? true,
        display_name: connection.display_name ?? null,
        sync_interval_minutes: connection.sync_interval_minutes ?? 5,
        // Victron fields
        vrm_token: connection.vrm_token ?? null,
        vrm_site_id: connection.vrm_site_id ?? null,
        vrm_user_id: connection.vrm_user_id ?? null,
        // Renogy fields
        renogy_access_key: connection.renogy_access_key ?? null,
        renogy_secret_key: connection.renogy_secret_key ?? null,
        renogy_device_id: connection.renogy_device_id || null,
        // EcoFlow fields
        ecoflow_access_key: connection.ecoflow_access_key ?? null,
        ecoflow_secret_key: connection.ecoflow_secret_key ?? null,
        // Bluetti fields
        bluetti_client_id: connection.bluetti_client_id ?? null,
        bluetti_client_secret: connection.bluetti_client_secret ?? null,
        updated_at: now,
      };

      if (connection.id) {
        // Update
        const { error } = await supabase
          .from("monitoring_connections")
          .update(payload)
          .eq("id", connection.id)
          .eq("user_id", user.id);
        if (error) {
          console.error("saveConnection UPDATE error:", error.code, error.message, error.details);
          return false;
        }
      } else {
        // Insert — add created_at to prevent hangs if DB has no default
        payload.created_at = now;
        const { error } = await supabase
          .from("monitoring_connections")
          .insert(payload);
        if (error) {
          console.error("saveConnection INSERT error:", error.code, error.message, error.details);
          return false;
        }
      }

      await loadConnections();
      return true;
    } catch (err) {
      console.error("saveConnection exception:", err);
      return false;
    }
  }, [user, systemId, loadConnections]);

  // Delete a connection
  const deleteConnection = useCallback(async (connectionId: string): Promise<boolean> => {
    if (!user || !authReady) return false;
    const { error } = await supabase
      .from("monitoring_connections")
      .delete()
      .eq("id", connectionId)
      .eq("user_id", user.id);
    if (error) return false;
    setConnections((prev) => prev.filter((c) => c.id !== connectionId));
    setLatestReading(null);
    return true;
  }, [user]);

  // Initial load
  useEffect(() => {
    if (!user || !authReady || !systemId) return;
    loadConnections();
    loadLatestReading();
  }, [user, authReady, systemId, loadConnections, loadLatestReading]);

  // Set up polling when connected
  useEffect(() => {
    if (!isConnected || !user || !authReady) {
      if (pollingRef.current) { clearInterval(pollingRef.current); pollingRef.current = null; }
      return;
    }

    // Immediate first fetch if stale
    const interval = (activeConnection?.sync_interval_minutes ?? 5) * 60 * 1000;
    const isStale = !latestReading || Date.now() - new Date(latestReading.recorded_at).getTime() > STALE_THRESHOLD_MS;
    if (isStale) { refresh(); }

    pollingRef.current = setInterval(refresh, interval);
    return () => {
      if (pollingRef.current) { clearInterval(pollingRef.current); pollingRef.current = null; }
    };
  }, [isConnected, user, authReady, activeConnection, refresh]); // eslint-disable-line react-hooks/exhaustive-deps

  return {
    connections,
    activeConnection,
    latestReading,
    deviceMetrics,
    isConnected,
    isLoading,
    isFetching,
    fetchError,
    lastSyncAt,
    refresh,
    loadConnections,
    saveConnection,
    deleteConnection,
    testConnection,
  };
}
