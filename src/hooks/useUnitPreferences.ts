import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { safeParseJson } from "@/lib/safeStorage";

export type TempUnit = "celsius" | "fahrenheit" | "auto";
export type DistanceUnit = "metric" | "imperial" | "auto";

export interface UnitPreferences {
  temperature: TempUnit;
  distance: DistanceUnit;
}

const DEFAULT_PREFS: UnitPreferences = { temperature: "auto", distance: "auto" };
const LOCAL_KEY = "offgrid_unit_prefs";

/** Detect the user's preferred temperature unit from browser locale */
export function detectTempUnit(): "celsius" | "fahrenheit" {
  const lang = navigator.language ?? "en";
  // Only US, Liberia (LR), Myanmar (MM) use Fahrenheit
  const fahrenheitLocales = ["en-US", "en-LR", "my-MM", "my"];
  if (fahrenheitLocales.some((l) => lang.startsWith(l.split("-")[0]) && lang.includes(l.split("-")[1] ?? ""))) {
    return "fahrenheit";
  }
  // Explicit check for en-US
  if (lang === "en-US") return "fahrenheit";
  return "celsius";
}

/** Detect the user's preferred distance unit from browser locale */
export function detectDistanceUnit(): "metric" | "imperial" {
  const lang = navigator.language ?? "en";
  // US and UK use imperial (miles), most others metric
  if (lang === "en-US" || lang === "en-GB" || lang === "en-MM") return "imperial";
  return "metric";
}

/** Resolve "auto" to actual unit based on browser locale */
export function resolveTempUnit(pref: TempUnit): "celsius" | "fahrenheit" {
  if (pref === "auto") return detectTempUnit();
  return pref;
}

export function resolveDistanceUnit(pref: DistanceUnit): "metric" | "imperial" {
  if (pref === "auto") return detectDistanceUnit();
  return pref;
}

export function useTempSymbol(pref: TempUnit): "°C" | "°F" {
  return resolveTempUnit(pref) === "fahrenheit" ? "°F" : "°C";
}

/** Hook: load/save unit preferences. Syncs with Supabase if logged in. */
export function useUnitPreferences(userId?: string | null) {
  const [prefs, setPrefs] = useState<UnitPreferences>(() => {
    const stored = localStorage.getItem(LOCAL_KEY);
    const parsed = safeParseJson(stored, null) as Partial<UnitPreferences> | null;
    return { ...DEFAULT_PREFS, ...(parsed ?? {}) };
  });
  const [saving, setSaving] = useState(false);

  // Load from Supabase on mount if logged in
  useEffect(() => {
    if (!userId) return;
    supabase
      .from("profiles")
      .select("unit_preferences")
      .eq("id", userId)
      .maybeSingle()
      .then(({ data }) => {
        if (data?.unit_preferences) {
          const merged = { ...DEFAULT_PREFS, ...data.unit_preferences };
          setPrefs(merged);
          localStorage.setItem(LOCAL_KEY, JSON.stringify(merged));
        }
      });
  }, [userId]);

  const updatePrefs = async (updates: Partial<UnitPreferences>) => {
    const next = { ...prefs, ...updates };
    setPrefs(next);
    localStorage.setItem(LOCAL_KEY, JSON.stringify(next));
    if (!userId) return;
    setSaving(true);
    await supabase.from("profiles").update({ unit_preferences: next }).eq("id", userId);
    setSaving(false);
  };

  return { prefs, updatePrefs, saving };
}
