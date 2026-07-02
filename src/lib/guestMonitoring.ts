import { supabase } from "./supabase";

// ─── Types ───────────────────────────────────────────────────────────────────

export interface GuestCredentials {
  provider: "renogy_one";
  renogy_access_key: string;
  renogy_secret_key: string;
  renogy_device_id?: string;
  savedAt: string;
}

export interface GuestLiveReading {
  soc_percent: number | null;
  battery_voltage: number | null;
  battery_current: number | null;
  battery_power_w: number | null;
  pv_power_w: number | null;
  daily_yield_wh: number | null;
  ac_load_w: number | null;
  dc_load_w: number | null;
  charge_state: string | null;
  battery_temp_c: number | null;
  aux_charge_w: number | null;
  aux_charge_amps: number | null;
  recorded_at: string;
  provider: string;
  is_live: boolean;
  hub_name: string;
  hub_online: boolean;
}

export interface UseGuestMonitoringReturn {
  credentials: GuestCredentials | null;
  latestReading: GuestLiveReading | null;
  isConnected: boolean;
  isFetching: boolean;
  fetchError: string | null;
  refresh: () => Promise<void>;
  saveCredentials: (creds: GuestCredentials) => Promise<void>;
  clearCredentials: () => Promise<void>;
}

// ─── IndexedDB store ───────────────────────────────────────────────────────────

const DB_NAME = "guest_monitoring";
const DB_VERSION = 1;
const STORE_NAME = "credentials";

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onerror = () => reject(req.error);
    req.onsuccess = () => resolve(req.result);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "provider" });
      }
    };
  });
}

// Simple XOR obfuscation — not encryption, but better than plaintext
const XOR_KEY = "offgrid-guest-v2";
function obfuscate(text: string): string {
  return btoa(
    Array.from(text)
      .map((c, i) => String.fromCharCode(c.charCodeAt(0) ^ XOR_KEY.charCodeAt(i % XOR_KEY.length)))
      .join(""),
  );
}
function deobfuscate(encoded: string): string {
  const decoded = atob(encoded);
  return Array.from(decoded)
    .map((c, i) => String.fromCharCode(c.charCodeAt(0) ^ XOR_KEY.charCodeAt(i % XOR_KEY.length)))
    .join("");
}

export async function saveGuestCredentials(creds: GuestCredentials): Promise<void> {
  const db = await openDB();
  const tx = db.transaction(STORE_NAME, "readwrite");
  const store = tx.objectStore(STORE_NAME);
  const obfuscated: GuestCredentials = {
    ...creds,
    renogy_access_key: obfuscate(creds.renogy_access_key),
    renogy_secret_key: obfuscate(creds.renogy_secret_key),
  };
  return new Promise((resolve, reject) => {
    const req = store.put(obfuscated);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export async function loadGuestCredentials(): Promise<GuestCredentials | null> {
  const db = await openDB();
  const tx = db.transaction(STORE_NAME, "readonly");
  const store = tx.objectStore(STORE_NAME);
  return new Promise((resolve, reject) => {
    const req = store.get("renogy_one");
    req.onsuccess = () => {
      const data = req.result as GuestCredentials | undefined;
      if (!data) { resolve(null); return; }
      resolve({
        ...data,
        renogy_access_key: deobfuscate(data.renogy_access_key),
        renogy_secret_key: deobfuscate(data.renogy_secret_key),
      });
    };
    req.onerror = () => reject(req.error);
  });
}

export async function clearGuestCredentials(): Promise<void> {
  const db = await openDB();
  const tx = db.transaction(STORE_NAME, "readwrite");
  const store = tx.objectStore(STORE_NAME);
  return new Promise((resolve, reject) => {
    const req = store.delete("renogy_one");
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

// ─── Guest hook (non-React, just state logic) ──────────────────────────────

export async function fetchGuestLiveData(creds: GuestCredentials): Promise<GuestLiveReading> {
  const { data, error } = await supabase.functions.invoke("fetch-monitoring-data-guest", {
    body: {
      provider: creds.provider,
      renogy_access_key: creds.renogy_access_key,
      renogy_secret_key: creds.renogy_secret_key,
      renogy_device_id: creds.renogy_device_id,
    },
  });

  if (error || !data?.success) {
    const msg = data?.error ?? error?.message ?? "Failed to fetch guest monitoring data";
    throw new Error(msg);
  }

  const r = data.reading;
  return {
    soc_percent: r?.soc_percent ?? null,
    battery_voltage: r?.battery_voltage ?? null,
    battery_current: r?.battery_current ?? null,
    battery_power_w: r?.battery_power_w ?? null,
    pv_power_w: r?.pv_power_w ?? null,
    daily_yield_wh: r?.daily_yield_wh ?? null,
    ac_load_w: r?.ac_load_w ?? null,
    dc_load_w: r?.dc_load_w ?? null,
    charge_state: r?.charge_state ?? null,
    battery_temp_c: r?.battery_temp_c ?? null,
    aux_charge_w: r?.aux_charge_w ?? null,
    aux_charge_amps: r?.aux_charge_amps ?? null,
    recorded_at: new Date().toISOString(),
    provider: "renogy_one",
    is_live: true,
    hub_name: data.hub_name ?? "Renogy ONE Core",
    hub_online: data.hub_online ?? false,
  };
}