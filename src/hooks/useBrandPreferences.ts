/**
 * useBrandPreferences — persists brand preferences to profiles.brand_interests
 * and exposes them app-wide for filtering community, learn, and component search.
 *
 * For guests: localStorage only.
 * For members: Supabase profiles.brand_interests (jsonb) + localStorage cache.
 *
 * brand_interests format: [{ brand: "Renogy", type: "owns" | "considering" | "following", source: "wizard" | "manual" }]
 */

import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

export interface BrandPreference {
  brand: string;
  type: "owns" | "considering" | "following";
  source: "wizard" | "manual" | "system";
}

const STORAGE_KEY = "offgrid_brand_preferences";

function readLocal(): BrandPreference[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as BrandPreference[];
  } catch {
    return [];
  }
}

function writeLocal(prefs: BrandPreference[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch { /* ignore */ }
}

interface UseBrandPreferencesResult {
  preferences: BrandPreference[];
  /** Just the brand names the user "owns" or is "considering" — for search filtering */
  preferredBrands: string[];
  /** All brand names regardless of type */
  allBrands: string[];
  loading: boolean;
  /** Add or update a brand preference */
  setBrandPreference: (brand: string, type: BrandPreference["type"], source?: BrandPreference["source"]) => Promise<void>;
  /** Remove a brand preference */
  removeBrandPreference: (brand: string) => Promise<void>;
  /** Bulk set from wizard (replaces wizard-sourced entries) */
  setWizardBrands: (brands: string[]) => Promise<void>;
  /** Bulk add multiple brands at once — atomic save, avoids stale-closure bugs in loops */
  saveMultipleBrands: (brands: string[], type?: BrandPreference["type"], source?: BrandPreference["source"]) => Promise<void>;
  /** Whether a brand is in the preferred list */
  hasBrand: (brand: string) => boolean;
}

export function useBrandPreferences(): UseBrandPreferencesResult {
  const { user, authReady } = useAuth();
  const [preferences, setPreferences] = useState<BrandPreference[]>([]);
  const [loading, setLoading] = useState(true);

  // Load on mount
  useEffect(() => {
    if (!authReady) return;

    const local = readLocal();

    if (!user) {
      setPreferences(local);
      setLoading(false);
      return;
    }

    // Load from Supabase
    supabase
      .from("profiles")
      .select("brand_interests")
      .eq("id", user.id)
      .maybeSingle()
      .then(({ data }) => {
        const remote = (data?.brand_interests as BrandPreference[] | null) ?? [];
        // Merge: remote wins, but keep local entries not in remote
        const merged = mergePreferences(local, remote);
        setPreferences(merged);
        writeLocal(merged);
        setLoading(false);
      })
      .catch(() => {
        setPreferences(local);
        setLoading(false);
      });
  }, [user, authReady]);

  const persist = useCallback(async (updated: BrandPreference[]) => {
    setPreferences(updated);
    writeLocal(updated);

    if (user) {
      await supabase
        .from("profiles")
        .update({ brand_interests: updated, updated_at: new Date().toISOString() })
        .eq("id", user.id);
    }
  }, [user]);

  const setBrandPreference = useCallback(async (
    brand: string,
    type: BrandPreference["type"],
    source: BrandPreference["source"] = "manual",
  ) => {
    const updated = preferences.filter((p) => p.brand !== brand);
    updated.push({ brand, type, source });
    await persist(updated);
  }, [preferences, persist]);

  const removeBrandPreference = useCallback(async (brand: string) => {
    const updated = preferences.filter((p) => p.brand !== brand);
    await persist(updated);
  }, [preferences, persist]);

  const setWizardBrands = useCallback(async (brands: string[]) => {
    // Keep manual entries, replace wizard-sourced ones
    const manual = preferences.filter((p) => p.source !== "wizard");
    const wizardEntries: BrandPreference[] = brands.map((b) => ({
      brand: b,
      type: "owns" as const,
      source: "wizard" as const,
    }));
    // Merge: don't duplicate brands already in manual
    const merged = [
      ...manual,
      ...wizardEntries.filter((w) => !manual.some((m) => m.brand === w.brand)),
    ];
    await persist(merged);
  }, [preferences, persist]);

  const saveMultipleBrands = useCallback(async (
    brands: string[],
    type: BrandPreference["type"] = "considering",
    source: BrandPreference["source"] = "manual",
  ) => {
    // Read the LATEST preferences (not stale closure) by passing a function
    // to setPreferences — but we need the current value. Use a ref workaround.
    // Instead, we grab the latest from localStorage + build additive list.
    const current = readLocal();
    const existing = new Map<string, BrandPreference>();
    for (const p of current) existing.set(p.brand, p);
    for (const b of brands) existing.set(b, { brand: b, type, source });
    const merged = Array.from(existing.values());
    await persist(merged);
  }, [persist]);

  const hasBrand = useCallback((brand: string) => {
    return preferences.some((p) => p.brand === brand);
  }, [preferences]);

  const preferredBrands = preferences
    .filter((p) => p.type === "owns" || p.type === "considering")
    .map((p) => p.brand);

  const allBrands = preferences.map((p) => p.brand);

  return {
    preferences,
    preferredBrands,
    allBrands,
    loading,
    setBrandPreference,
    removeBrandPreference,
    setWizardBrands,
    saveMultipleBrands,
    hasBrand,
  };
}

/** Merge local and remote preferences — remote wins on conflict */
function mergePreferences(local: BrandPreference[], remote: BrandPreference[]): BrandPreference[] {
  const map = new Map<string, BrandPreference>();
  for (const p of local) map.set(p.brand, p);
  for (const p of remote) map.set(p.brand, p); // remote overwrites
  return Array.from(map.values());
}