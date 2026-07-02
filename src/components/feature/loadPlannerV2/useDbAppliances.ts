/**
 * useDbAppliances — fetches appliance_specs from Supabase and merges into
 * LoadCatalogEntry[] format. Returns an array of extras not in the TS catalog.
 */
import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { type LoadCatalogEntry, type TimeSlot } from "./types";
import { LOAD_CATALOG } from "./catalog";

interface DbAppliance {
  id: string;
  label: string;
  category: string;
  type: "ac" | "dc";
  watts: number;
  hours_per_day: number | null;
  setup_types: string[];
  seasons: string[] | null;
  load_cycle: number | null;
  notes: string | null;
}

function getCategoryIcon(category: string): string {
  const map: Record<string, string> = {
    Climate:    "ri-temp-hot-line",
    Computing:  "ri-computer-line",
    Cooking:    "ri-cup-line",
    Lighting:   "ri-lightbulb-line",
    Refrigeration: "ri-fridge-line",
    Plumbing:   "ri-drop-line",
    Electronics: "ri-smartphone-line",
    Navigation: "ri-compass-3-line",
    Entertainment: "ri-tv-line",
    Laundry:    "ri-t-shirt-line",
    Tools:      "ri-tools-line",
    Water:      "ri-drop-line",
    Safety:     "ri-shield-check-line",
  };
  return map[category] ?? "ri-plug-line";
}

function guessTimeSlot(category: string, id: string): TimeSlot {
  const lc = id.toLowerCase();
  if (lc.includes("heater") || lc.includes("diesel-heat")) return "night";
  if (lc.includes("coffee") || lc.includes("kettle") || lc.includes("toaster")) return "early-morning";
  if (lc.includes("air-con") || lc.includes("ac") || lc.includes("split")) return "midday";
  if (lc.includes("tv") || lc.includes("microwave") || lc.includes("air-fryer") || lc.includes("airfryer")) return "evening";
  if (lc.includes("router") || lc.includes("starlink") || lc.includes("wifi")) return "all-day";
  if (lc.includes("fridge") || lc.includes("bilge") || lc.includes("camera")) return "all-day";
  if (lc.includes("fan") || lc.includes("vent")) return "all-day";
  if (lc.includes("pump") || lc.includes("water")) return "all-day";
  if (lc.includes("laptop") || lc.includes("computer")) return "midday";
  if (lc.includes("nav") || lc.includes("gps") || lc.includes("autopilot")) return "midday";
  if (category === "Cooking") return "evening";
  if (category === "Climate") return "afternoon";
  if (category === "Computing") return "midday";
  return "all-day";
}

/** IDs already in the TypeScript catalog — don't add duplicates */
const CATALOG_IDS = new Set(LOAD_CATALOG.map((e) => e.id));

export function useDbAppliances() {
  const [dbExtras, setDbExtras] = useState<LoadCatalogEntry[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    (async () => {
      try {
        const { data, error } = await supabase
          .from("appliance_specs")
          .select("id, label, category, type, watts, hours_per_day, setup_types, seasons, load_cycle, notes")
          .order("category")
          .order("label");

        if (error || !data || cancelled) return;

        const extras: LoadCatalogEntry[] = (data as DbAppliance[])
          .filter((row) => !CATALOG_IDS.has(row.id) && row.watts > 0)
          .map((row) => ({
            id: row.id,
            label: row.label,
            icon: getCategoryIcon(row.category),
            category: row.category,
            isAc: row.type === "ac",
            watts: row.watts,
            defaultHoursPerDay: row.hours_per_day ?? (row.type === "ac" ? 0.25 : 2),
            dutyCycle: row.load_cycle ?? 1,
            rigTypes: row.setup_types?.length ? row.setup_types : [],
            naturalSeasons: (row.seasons ?? []) as import("@/lib/seasonDetect").SeasonKey[],
            defaultTimeSlot: guessTimeSlot(row.category, row.id),
            tip: row.notes ?? `${row.watts}W ${row.type === "ac" ? "AC" : "DC"} load.`,
            priority: 30,
            fromDb: true,
          }));

        if (!cancelled) setDbExtras(extras);
      } catch {
        // Non-critical — TypeScript catalog is enough to function
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  return { dbExtras, loading };
}