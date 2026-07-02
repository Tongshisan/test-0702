/**
 * useOfflineAdventures — IndexedDB cache for adventure pins, photos, intel
 * Enables offline viewing of your adventure map in remote areas.
 */

import { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

const DB_NAME = "offgrid-adventures";
const DB_VERSION = 1;
const PINS_STORE = "pins";
const PHOTOS_STORE = "photos";
const INTEL_STORE = "intel";
const META_STORE = "meta";

interface AdventurePin {
  id: string;
  pin_type: "been_there" | "want_to_go";
  location_name: string;
  lat: number;
  lng: number;
  country: string | null;
  region: string | null;
  visit_date: string | null;
  notes: string | null;
  mood: string | null;
  photo_url: string | null;
  soc_on_arrival: number | null;
  soc_on_departure: number | null;
  avg_sun_hours: number | null;
  days_stayed: number | null;
  is_public: boolean;
  user_id: string;
}

interface PinPhoto {
  id: string;
  pin_id: string;
  photo_url: string;
  caption: string | null;
  sort_order: number;
}

interface PinIntel {
  id: string;
  pin_id: string;
  best_spot: string | null;
  mobile_coverage: string | null;
  water_source: string | null;
  warnings: string | null;
  facilities: string | null;
  access_type: string | null;
  max_rig_length: number | null;
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onerror = () => reject(req.error);
    req.onsuccess = () => resolve(req.result);
    req.onupgradeneeded = (e) => {
      const db = (e.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(PINS_STORE)) db.createObjectStore(PINS_STORE, { keyPath: "id" });
      if (!db.objectStoreNames.contains(PHOTOS_STORE)) db.createObjectStore(PHOTOS_STORE, { keyPath: "id" });
      if (!db.objectStoreNames.contains(INTEL_STORE)) db.createObjectStore(INTEL_STORE, { keyPath: "id" });
      if (!db.objectStoreNames.contains(META_STORE)) db.createObjectStore(META_STORE);
    };
  });
}

async function putAll<T>(storeName: string, items: T[]): Promise<void> {
  const db = await openDB();
  const tx = db.transaction(storeName, "readwrite");
  const store = tx.objectStore(storeName);
  await Promise.all(items.map((item) => new Promise<void>((resolve, reject) => {
    const req = store.put(item);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  })));
  db.close();
}

async function getAll<T>(storeName: string): Promise<T[]> {
  const db = await openDB();
  const tx = db.transaction(storeName, "readonly");
  const store = tx.objectStore(storeName);
  const result = await new Promise<T[]>((resolve, reject) => {
    const req = store.getAll();
    req.onsuccess = () => resolve(req.result as T[]);
    req.onerror = () => reject(req.error);
  });
  db.close();
  return result;
}

async function setMeta(key: string, value: unknown): Promise<void> {
  const db = await openDB();
  const tx = db.transaction(META_STORE, "readwrite");
  const store = tx.objectStore(META_STORE);
  await new Promise<void>((resolve, reject) => {
    const req = store.put(value, key);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
  db.close();
}

async function getMeta<T>(key: string): Promise<T | null> {
  const db = await openDB();
  const tx = db.transaction(META_STORE, "readonly");
  const store = tx.objectStore(META_STORE);
  const result = await new Promise<T | null>((resolve, reject) => {
    const req = store.get(key);
    req.onsuccess = () => resolve(req.result as T ?? null);
    req.onerror = () => reject(req.error);
  });
  db.close();
  return result;
}

export interface OfflineAdventuresState {
  pins: AdventurePin[];
  photos: PinPhoto[];
  intel: PinIntel[];
  isOffline: boolean;
  lastSynced: Date | null;
  isSyncing: boolean;
  sync: () => Promise<void>;
  clearCache: () => Promise<void>;
}

export function useOfflineAdventures(): OfflineAdventuresState {
  const { user } = useAuth();
  const [pins, setPins] = useState<AdventurePin[]>([]);
  const [photos, setPhotos] = useState<PinPhoto[]>([]);
  const [intel, setIntel] = useState<PinIntel[]>([]);
  const [isOffline, setIsOffline] = useState(false);
  const [lastSynced, setLastSynced] = useState<Date | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const syncInProgress = useRef(false);

  // Load from cache on mount
  useEffect(() => {
    if (!user) return;
    getAll<AdventurePin>(PINS_STORE).then((cached) => {
      const userPins = cached.filter((p) => p.user_id === user.id);
      if (userPins.length > 0) setPins(userPins);
    });
    getAll<PinPhoto>(PHOTOS_STORE).then(setPhotos);
    getAll<PinIntel>(INTEL_STORE).then(setIntel);
    getMeta<string>("last_synced").then((ts) => {
      if (ts) setLastSynced(new Date(ts));
    });
  }, [user]);

  // Network status listener
  useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    setIsOffline(!navigator.onLine);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  const sync = useCallback(async () => {
    if (!user || syncInProgress.current) return;
    syncInProgress.current = true;
    setIsSyncing(true);

    try {
      // Sync pins
      const { data: pinsData } = await supabase
        .from("adventure_pins")
        .select("*")
        .eq("user_id", user.id);
      const userPins = (pinsData ?? []) as AdventurePin[];
      if (userPins.length > 0) {
        await putAll(PINS_STORE, userPins);
        setPins(userPins);
      }

      // Sync photos for all user pins
      const pinIds = userPins.map((p) => p.id);
      if (pinIds.length > 0) {
        const { data: photosData } = await supabase
          .from("pin_photos")
          .select("*")
          .in("pin_id", pinIds);
        const userPhotos = (photosData ?? []) as PinPhoto[];
        if (userPhotos.length > 0) {
          await putAll(PHOTOS_STORE, userPhotos);
          setPhotos(userPhotos);
        }
      }

      // Sync intel for all user pins
      if (pinIds.length > 0) {
        const { data: intelData } = await supabase
          .from("pin_intel")
          .select("*")
          .in("pin_id", pinIds);
        const userIntel = (intelData ?? []) as PinIntel[];
        if (userIntel.length > 0) {
          await putAll(INTEL_STORE, userIntel);
          setIntel(userIntel);
        }
      }

      const now = new Date().toISOString();
      await setMeta("last_synced", now);
      setLastSynced(new Date(now));
    } catch {
      // Silently fail — we'll use cached data
    } finally {
      setIsSyncing(false);
      syncInProgress.current = false;
    }
  }, [user]);

  const clearCache = useCallback(async () => {
    const db = await openDB();
    const stores = [PINS_STORE, PHOTOS_STORE, INTEL_STORE, META_STORE];
    await Promise.all(stores.map((s) => new Promise<void>((resolve, reject) => {
      const tx = db.transaction(s, "readwrite");
      const req = tx.objectStore(s).clear();
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    })));
    db.close();
    setPins([]);
    setPhotos([]);
    setIntel([]);
    setLastSynced(null);
  }, []);

  return { pins, photos, intel, isOffline, lastSynced, isSyncing, sync, clearCache };
}