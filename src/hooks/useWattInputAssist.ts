import { useState, useMemo, useCallback, useRef, useEffect } from "react";
import {
  getAllMakes,
  getAllModels,
  getAllVehicleNames,
  fuzzyFindVehicles,
  fuzzyFindMake,
  fuzzyFindModel,
  searchComponents,
  type VehicleDefaults,
} from "@/lib/vehicleDatabase";

export type SuggestionType = "make" | "model" | "vehicle" | "component" | "year";

export interface Suggestion {
  type: SuggestionType;
  label: string;
  value: string;
  description?: string;
  icon: string;
  vehicle?: VehicleDefaults;
}

export interface SpellCorrection {
  original: string;
  corrected: string;
  confidence: "high" | "medium" | "low";
}

export interface ParsedVehicleIdentity {
  make?: string;
  model?: string;
  year?: number;
}

const ALL_MAKES = getAllMakes();
const ALL_MODELS = getAllModels();
const ALL_VEHICLE_NAMES = getAllVehicleNames();

/** Extract last meaningful token from current cursor position */
function getActiveToken(text: string, cursorPos: number): string {
  const before = text.slice(0, cursorPos);
  const match = before.match(/([a-zA-Z0-9\-]+)\s*$/);
  return match ? match[1] : "";
}

/** Try to parse "make model year" from a full query */
export function parseVehicleIdentity(text: string): ParsedVehicleIdentity {
  const lower = text.toLowerCase();
  let make: string | undefined;
  let model: string | undefined;
  let year: number | undefined;

  // Year pattern: 4-digit number between 1980 and 2030
  const yearMatch = text.match(/\b(19[8-9]\d|20[0-3]\d)\b/);
  if (yearMatch) year = parseInt(yearMatch[1], 10);

  // Check each make
  for (const m of ALL_MAKES) {
    if (lower.includes(m.toLowerCase())) {
      make = m;
      break;
    }
  }

  // Check each model
  for (const mod of ALL_MODELS) {
    if (lower.includes(mod.toLowerCase())) {
      model = mod;
      break;
    }
  }

  return { make, model, year };
}

/** Generate suggestions based on current input */
function generateSuggestions(token: string, fullText: string): Suggestion[] {
  const trimmed = token.trim();
  if (!trimmed || trimmed.length < 2) return [];
  const lower = trimmed.toLowerCase();
  const results: Suggestion[] = [];
  const seen = new Set<string>();

  // If user already typed a make, suggest models for that make
  const identity = parseVehicleIdentity(fullText);
  if (identity.make && !identity.model) {
    const models = fuzzyFindModel(trimmed, identity.make);
    if (models) {
      const v = fuzzyFindVehicles(`${identity.make} ${models}`, 1)[0]?.vehicle;
      results.push({
        type: "model",
        label: models,
        value: models,
        description: v ? `${getYearRange(v)} · ${v.type}` : undefined,
        icon: "ri-caravan-line",
      });
    }
    // Also show all models for this make
    const makeVehicles = fuzzyFindVehicles(identity.make, 20)
      .filter((r) => r.vehicle.make.toLowerCase() === identity.make.toLowerCase());
    for (const r of makeVehicles.slice(0, 6)) {
      const key = `${r.vehicle.make} ${r.vehicle.model}`;
      if (seen.has(key)) continue;
      seen.add(key);
      results.push({
        type: "vehicle",
        label: `${r.vehicle.make} ${r.vehicle.model}`,
        value: key,
        description: `${getYearRange(r.vehicle)} · ${r.vehicle.type}`,
        icon: r.vehicle.type === "marine" ? "ri-ship-line" : r.vehicle.type === "4x4" ? "ri-roadster-line" : "ri-caravan-line",
        vehicle: r.vehicle,
      });
    }
  }

  // Vehicle fuzzy search
  const vehicleResults = fuzzyFindVehicles(trimmed, 5);
  for (const r of vehicleResults) {
    const key = `${r.vehicle.make} ${r.vehicle.model}`;
    if (seen.has(key)) continue;
    seen.add(key);
    results.push({
      type: "vehicle",
      label: `${r.vehicle.make} ${r.vehicle.model}`,
      value: key,
      description: `${getYearRange(r.vehicle)} · ${r.vehicle.type} · ${r.vehicle.baseVoltage}V · ${r.vehicle.alternatorAmps}A alt`,
      icon: r.vehicle.type === "marine" ? "ri-ship-line" : r.vehicle.type === "4x4" ? "ri-roadster-line" : "ri-caravan-line",
      vehicle: r.vehicle,
    });
  }

  // Make suggestions
  const makeMatch = fuzzyFindMake(trimmed);
  if (makeMatch && !seen.has(makeMatch)) {
    seen.add(makeMatch);
    const count = ALL_VEHICLE_NAMES.filter((n) => n.toLowerCase().startsWith(makeMatch.toLowerCase())).length;
    results.push({
      type: "make",
      label: makeMatch,
      value: makeMatch,
      description: `${count} model${count !== 1 ? "s" : ""} available`,
      icon: "ri-building-line",
    });
  }

  // Component search
  const compResults = searchComponents(trimmed, 4);
  for (const c of compResults) {
    const key = `${c.brand} ${c.model}`;
    if (seen.has(key)) continue;
    seen.add(key);
    results.push({
      type: "component",
      label: `${c.brand} ${c.model}`,
      value: key,
      description: c.category,
      icon: "ri-cpu-line",
    });
  }

  return results.slice(0, 8);
}

function getYearRange(v: VehicleDefaults): string {
  const [from, to] = v.years;
  return to >= new Date().getFullYear() ? `${from}–present` : `${from}–${to}`;
}

/** Find likely misspelled words against the vehicle/component dictionary */
function findSpellCorrections(text: string): SpellCorrection[] {
  const words = text.split(/[\s,.!?;:()/]+/).filter((w) => w.length >= 3);
  const corrections: SpellCorrection[] = [];
  const dictionary = new Set([
    ...ALL_MAKES.map((m) => m.toLowerCase()),
    ...ALL_MODELS.map((m) => m.toLowerCase()),
    ...ALL_VEHICLE_NAMES.map((n) => n.toLowerCase()),
    "victron", "redarc", "enerdrive", "mppt", "inverter", "battery", "solar", "panel",
    "lithium", "agm", "dcdc", "charger", "alternator", "sprinter", "transit", "hilux",
    "ranger", "crafter", "ducato", "master", "expanda", "silverline", "landcruiser",
    "prado", "navara", "patrol", "wrangler", "gladiator", "defender", "triton",
    "d-max", "mux", "everest", "raptor", "deliver", "b-tec", "smartshunt", "cerbo",
    "multiplus", "quattro", "orion", "bcdc", "goalzero", "jackery", "bluetti", "renogy",
    "ctek", "projecta", "baintech", "dometic", "thetford", "fusion", "navman",
  ]);

  for (const word of words) {
    const lower = word.toLowerCase();
    if (dictionary.has(lower)) continue;
    // Skip numbers
    if (/^\d+$/.test(word)) continue;

    let bestMatch: string | undefined;
    let bestDist = Infinity;
    for (const dictWord of dictionary) {
      const dist = levenshteinDistance(lower, dictWord);
      const threshold = Math.max(1, Math.floor(dictWord.length * 0.35));
      if (dist <= threshold && dist < bestDist) {
        bestDist = dist;
        bestMatch = dictWord;
      }
    }

    if (bestMatch && bestDist <= 2) {
      corrections.push({
        original: word,
        corrected: bestMatch,
        confidence: bestDist === 1 ? "high" : "medium",
      });
    }
  }

  return corrections.slice(0, 2);
}

function levenshteinDistance(a: string, b: string): number {
  const matrix: number[][] = [];
  for (let i = 0; i <= b.length; i++) matrix[i] = [i];
  for (let j = 0; j <= a.length; j++) matrix[0][j] = j;
  for (let i = 1; i <= b.length; i++) {
    for (let j = 1; j <= a.length; j++) {
      matrix[i][j] =
        b[i - 1] === a[j - 1]
          ? matrix[i - 1][j - 1]
          : Math.min(
              matrix[i - 1][j - 1] + 1,
              matrix[i][j - 1] + 1,
              matrix[i - 1][j] + 1
            );
    }
  }
  return matrix[b.length][a.length];
}

export function useWattInputAssist(text: string, cursorPos: number) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isOpen, setIsOpen] = useState(false);

  const token = useMemo(() => getActiveToken(text, cursorPos), [text, cursorPos]);

  const suggestions = useMemo(() => {
    const s = generateSuggestions(token, text);
    setActiveIndex(0);
    setIsOpen(s.length > 0);
    return s;
  }, [token, text]);

  const spellCorrections = useMemo(() => {
    if (!text.trim() || text.length < 4) return [];
    return findSpellCorrections(text);
  }, [text]);

  const selectSuggestion = useCallback(
    (suggestion: Suggestion) => {
      const before = text.slice(0, cursorPos);
      const after = text.slice(cursorPos);
      // Replace the active token with the suggestion
      const tokenRegex = new RegExp(`${token.replace(/[-/\\^$*+?.()|[\]]/g, "\\$&")}\\s*$`, "i");
      const newBefore = before.replace(tokenRegex, "");
      let insert = suggestion.value;

      // If it's a vehicle suggestion and user hasn't typed year yet, append year prompt
      if (suggestion.type === "vehicle" && suggestion.vehicle) {
        const identity = parseVehicleIdentity(text);
        if (!identity.year) {
          insert = `${suggestion.value} `;
        }
      }

      const newText = `${newBefore}${insert}${after}`;
      return newText;
    },
    [text, cursorPos, token]
  );

  const acceptSpellCorrection = useCallback(
    (correction: SpellCorrection) => {
      const regex = new RegExp(`\\b${correction.original.replace(/[-/\\^$*+?.()|[\]]/g, "\\$&")}\\b`, "gi");
      return text.replace(regex, correction.corrected);
    },
    [text]
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (!isOpen || suggestions.length === 0) return;
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIndex((i) => (i + 1) % suggestions.length);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIndex((i) => (i - 1 + suggestions.length) % suggestions.length);
      } else if (e.key === "Tab" || e.key === "Enter") {
        e.preventDefault();
        // Accept current suggestion
        const suggestion = suggestions[activeIndex];
        if (suggestion) {
          const newText = selectSuggestion(suggestion);
          // Return the new text so the caller can set it
          return newText;
        }
      } else if (e.key === "Escape") {
        setIsOpen(false);
      }
      return undefined;
    },
    [isOpen, suggestions, activeIndex, selectSuggestion]
  );

  const close = useCallback(() => setIsOpen(false), []);

  return {
    suggestions,
    spellCorrections,
    activeIndex,
    isOpen,
    setActiveIndex,
    selectSuggestion,
    acceptSpellCorrection,
    handleKeyDown,
    close,
    token,
  };
}

/** Check if the input contains a complete vehicle identity that could be auto-submitted */
export function hasCompleteVehicleIdentity(text: string): { complete: boolean; identity: ParsedVehicleIdentity } {
  const identity = parseVehicleIdentity(text);
  return {
    complete: !!(identity.make && identity.model && identity.year),
    identity,
  };
}