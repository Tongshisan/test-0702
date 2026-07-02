/**
 * SeasonSuggestionsEngine — contextual seasonal load suggestions
 * by rig type + season + climate (sun hours).
 */
import { type SeasonKey } from "@/lib/seasonDetect";
import { type QuickLoad } from "@/lib/rigTypeConfig";
import { type LoadEditWithSeasonal } from "./types";

export interface SeasonalSuggestion {
  id: string;
  label: string;
  reason: string;
  icon: string;
}

export const RIG_TYPE_SUGGESTIONS: Record<string, Record<SeasonKey, SeasonalSuggestion[]>> = {
  default: {
    summer: [
      { id: "ac", label: "Air Conditioner", reason: "Cooling for hot weather", icon: "ri-snowflake-line" },
      { id: "fan", label: "Extra Fan", reason: "Ventilation in heat", icon: "ri-windy-line" },
      { id: "fridge", label: "Fridge (higher duty)", reason: "Works harder in heat", icon: "ri-fridge-line" },
    ],
    winter: [
      { id: "heater", label: "Diesel Heater", reason: "Heating for cold nights", icon: "ri-fire-line" },
      { id: "hotwater", label: "Hot Water", reason: "Warm showers when cold", icon: "ri-drop-line" },
    ],
    autumn: [
      { id: "heater", label: "Diesel Heater", reason: "Chilly mornings & evenings", icon: "ri-fire-line" },
      { id: "hotwater", label: "Hot Water", reason: "Cooler mornings need warmth", icon: "ri-drop-line" },
    ],
    spring: [
      { id: "fan", label: "Ventilation Fan", reason: "Warmer days — airflow needed", icon: "ri-windy-line" },
      { id: "fridge", label: "Fridge (higher duty)", reason: "Warmer weather ahead", icon: "ri-fridge-line" },
    ],
  },
  boat: {
    summer: [
      { id: "fridge", label: "Marine Fridge", reason: "Higher duty in tropical heat", icon: "ri-fridge-line" },
      { id: "pump", label: "Bilge Pump", reason: "More frequent in summer storms", icon: "ri-drop-line" },
      { id: "fan", label: "Cabin Fan", reason: "Airflow below deck in heat", icon: "ri-windy-line" },
    ],
    winter: [
      { id: "heater", label: "Cabin Heater", reason: "Cold damp nights on the water", icon: "ri-fire-line" },
      { id: "phone", label: "Battery Maintainer", reason: "Cold reduces capacity", icon: "ri-battery-line" },
      { id: "pump", label: "Dehumidifier Drain", reason: "Moisture control in cabin", icon: "ri-drop-line" },
    ],
    autumn: [
      { id: "heater", label: "Cabin Heater", reason: "Cool evening passages", icon: "ri-fire-line" },
      { id: "pump", label: "Bilge Pump", reason: "Autumn storms & rain", icon: "ri-drop-line" },
    ],
    spring: [
      { id: "fridge", label: "Marine Fridge", reason: "Warmer days returning", icon: "ri-fridge-line" },
      { id: "fan", label: "Cabin Vent Fan", reason: "Spring humidity below deck", icon: "ri-windy-line" },
    ],
  },
  "4wd": {
    summer: [
      { id: "ac", label: "Portable AC", reason: "Cab cooling in extreme heat", icon: "ri-snowflake-line" },
      { id: "fan", label: "Roof Vent Fan", reason: "Critical airflow in parked sun", icon: "ri-windy-line" },
      { id: "fridge", label: "Fridge (higher duty)", reason: "Works harder in 40°C+", icon: "ri-fridge-line" },
    ],
    winter: [
      { id: "heater", label: "Diesel Heater", reason: "Essential in sub-zero camps", icon: "ri-fire-line" },
      { id: "hotwater", label: "Hot Water", reason: "Warmth in remote camps", icon: "ri-drop-line" },
      { id: "phone", label: "Battery Warmer", reason: "Cold saps LiFePO4 capacity", icon: "ri-battery-line" },
    ],
    autumn: [
      { id: "heater", label: "Diesel Heater", reason: "Chilly mountain mornings", icon: "ri-fire-line" },
      { id: "hotwater", label: "Hot Water", reason: "Cold-weather showers", icon: "ri-drop-line" },
    ],
    spring: [
      { id: "fan", label: "Ventilation Fan", reason: "Warm days, cool nights", icon: "ri-windy-line" },
      { id: "fridge", label: "Fridge (higher duty)", reason: "Warmer weather returning", icon: "ri-fridge-line" },
    ],
  },
  car: {
    summer: [
      { id: "fan", label: "Dash / Phone Fan", reason: "Phone overheating in sun", icon: "ri-windy-line" },
      { id: "fridge", label: "Portable Cooler", reason: "Day trips & beach days", icon: "ri-fridge-line" },
      { id: "phone", label: "Extra Chargers", reason: "Camping from the car", icon: "ri-battery-line" },
    ],
    winter: [
      { id: "heater", label: "12V Heated Blanket", reason: "Car camping warmth", icon: "ri-fire-line" },
      { id: "phone", label: "Jump Starter", reason: "Cold cranking support", icon: "ri-flashlight-line" },
    ],
    autumn: [
      { id: "heater", label: "12V Heated Blanket", reason: "Cool evening car camping", icon: "ri-fire-line" },
    ],
    spring: [
      { id: "fan", label: "Ventilation Fan", reason: "Warm days returning", icon: "ri-windy-line" },
      { id: "fridge", label: "Portable Cooler", reason: "Day trips & picnics", icon: "ri-fridge-line" },
    ],
  },
  caravan: {
    summer: [
      { id: "ac", label: "Roof AC Unit", reason: "Essential in caravan parks", icon: "ri-snowflake-line" },
      { id: "fridge", label: "Large Fridge/Freezer", reason: "Full-size RV appliance", icon: "ri-fridge-line" },
      { id: "fan", label: "Roof Vent Fan", reason: "Airflow in sealed caravan", icon: "ri-windy-line" },
    ],
    winter: [
      { id: "heater", label: "Gas / Electric Cabin Heater", reason: "Caravan heating essential", icon: "ri-fire-line" },
      { id: "hotwater", label: "Hot Water", reason: "Warm showers in cold", icon: "ri-drop-line" },
      { id: "phone", label: "Battery Warmer", reason: "Cold nights reduce range", icon: "ri-battery-line" },
    ],
    autumn: [
      { id: "heater", label: "Gas / Electric Cabin Heater", reason: "Cool autumn touring", icon: "ri-fire-line" },
      { id: "hotwater", label: "Hot Water", reason: "Still need warm showers", icon: "ri-drop-line" },
    ],
    spring: [
      { id: "fan", label: "Roof Vent Fan", reason: "Airflow as days warm", icon: "ri-windy-line" },
      { id: "fridge", label: "Large Fridge", reason: "Back on the road", icon: "ri-fridge-line" },
    ],
  },
  campervan: {
    summer: [
      { id: "fan", label: "Maxxair Roof Fan", reason: "Critical in small space", icon: "ri-windy-line" },
      { id: "fridge", label: "Compressor Fridge", reason: "Higher duty in van heat", icon: "ri-fridge-line" },
      { id: "ac", label: "Portable AC", reason: "Small space gets hot fast", icon: "ri-snowflake-line" },
    ],
    winter: [
      { id: "heater", label: "Diesel Heater", reason: "Small space, big cold", icon: "ri-fire-line" },
      { id: "hotwater", label: "Hot Water", reason: "Cold-weather van life", icon: "ri-drop-line" },
    ],
    autumn: [
      { id: "heater", label: "Diesel Heater", reason: "Chilly van mornings", icon: "ri-fire-line" },
    ],
    spring: [
      { id: "fan", label: "Roof Vent Fan", reason: "Spring warmth in van", icon: "ri-windy-line" },
      { id: "fridge", label: "Compressor Fridge", reason: "Warmer days returning", icon: "ri-fridge-line" },
    ],
  },
};

export const HOT_CLIMATE_EXTRA: SeasonalSuggestion[] = [
  { id: "ac", label: "Air Conditioner", reason: "Essential in hot climates", icon: "ri-snowflake-line" },
  { id: "fan", label: "Roof Vent Fan", reason: "Critical airflow", icon: "ri-windy-line" },
  { id: "fridge", label: "Fridge (higher duty)", reason: "Extreme heat duty cycle", icon: "ri-fridge-line" },
];

export const COLD_CLIMATE_EXTRA: SeasonalSuggestion[] = [
  { id: "heater", label: "Diesel Heater", reason: "Essential in cold climates", icon: "ri-fire-line" },
  { id: "hotwater", label: "Hot Water", reason: "Warmth needed", icon: "ri-drop-line" },
];

/** Build contextual seasonal load suggestions based on active season, region climate, and rig type */
export function getSeasonalSuggestions(
  season: SeasonKey,
  sunHours: number,
  systemType: string
): SeasonalSuggestion[] {
  const rigKey = systemType.toLowerCase().trim();
  const rigMapping: Record<string, string> = {
    boat: "boat",
    "4wd": "4wd",
    fourby: "4wd",
    "4x4": "4wd",
    car: "car",
    suv: "car",
    caravan: "caravan",
    rv: "caravan",
    motorhome: "caravan",
    campervan: "campervan",
    van: "campervan",
  };
  const mappedRig = rigMapping[rigKey] ?? "default";
  const base = RIG_TYPE_SUGGESTIONS[mappedRig]?.[season] ?? RIG_TYPE_SUGGESTIONS.default[season] ?? [];

  const isHot = sunHours >= 5.5;
  const isCold = sunHours <= 3.5;

  let extras: SeasonalSuggestion[] = [];
  if (isHot && season === "summer") {
    extras = [...extras, ...HOT_CLIMATE_EXTRA];
  }
  if (isCold && (season === "winter" || season === "autumn")) {
    extras = [...extras, ...COLD_CLIMATE_EXTRA];
  }

  const seen = new Set<string>();
  return [...base, ...extras].filter((s) => {
    if (seen.has(s.id)) return false;
    seen.add(s.id);
    return true;
  });
}

/** Check if a suggestion is relevant (load exists and not already seasonal-assigned to this season) */
export function isSuggestionRelevant(
  suggestion: SeasonalSuggestion,
  allLoads: QuickLoad[],
  selectedLoads: Set<string>,
  edits: Record<string, LoadEditWithSeasonal>,
  season: SeasonKey
): boolean {
  const loadExists = allLoads.some((l) => l.id === suggestion.id);
  if (!loadExists) return false;
  if (!selectedLoads.has(suggestion.id)) return true;
  const scope = edits[suggestion.id]?.scope;
  return scope !== "seasonal";
}