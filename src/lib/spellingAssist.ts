import { useState, useEffect, useCallback } from "react";

// ── Known brand and tech terms with common misspellings ────────────────────
const TERM_CORRECTIONS: Record<string, string[]> = {
  // Brands
  victron: ["victorn", "victronn", "victon", "victronnn", "victrin", "victro"],
  redarc: ["redarck", "redark", "redarcg", "redarcc", "redarce"],
  renogy: ["renogi", "renoggy", "renogyg", "renogye"],
  enerdrive: ["enerdriive", "enerdriv", "enerdrivve", "enerdriive"],
  "battle born": ["battle bornn", "battleborm", "battlebornn", "battel born"],
  projecta: ["projectta", "projectaa", "projectar"],
  baintech: ["bainteck", "baintex", "baintechh"],
  // Tech terms
  lifepo4: ["lifep04", "lifepo", "lifepo5", "life po4", "life po 4", "lifepo4b", "lifep04"],
  mppt: ["mpptt", "mptt"],
  pwm: ["pwwm", "pwmm", "pwmn"],
  alternator: ["alternater", "alternatorr", "alternater", "alternatoor"],
  inverter: ["inverrter", "invertor", "invertter", "invertee"],
  "charge controller": ["charge contoller", "charge controlller", "charge controler"],
  battery: ["batery", "batteryy", "bateryy", "batterry"],
  lithium: ["lithum", "lithiium", "lithiuum", "lithiim"],
  solar: ["sollarr", "solarr", "sollar"],
  panel: ["panell", "pannell", "panelll"],
  wattage: ["wattagee", "wattagge"],
  amperage: ["amperagee", "amperagge", "amperrge"],
  voltage: ["voltagee", "voltagge", "volttage"],
  alternator: ["alternater", "alternatoor", "alternatorr"],
};

// Region-specific spelling variants
const REGIONAL_VARIANTS: Record<string, { au: string; us: string; uk: string }> = {
  colour: { au: "colour", us: "color", uk: "colour" },
  fiber: { au: "fibre", us: "fiber", uk: "fibre" },
  tire: { au: "tyre", us: "tire", uk: "tyre" },
  center: { au: "centre", us: "center", uk: "centre" },
  aluminum: { au: "aluminium", us: "aluminum", uk: "aluminium" },
  organize: { au: "organise", us: "organize", uk: "organise" },
  realize: { au: "realise", us: "realize", uk: "realise" },
};

export interface SpellingSuggestion {
  word: string;
  suggestions: string[];
  isBrandOrTech: boolean;
  isRegional?: boolean;
  region?: string;
}

/**
 * Check text for spelling issues — returns suggestions for misspelled brands/tech terms.
 * Uses a simple fuzzy distance approach.
 */
export function checkSpelling(
  text: string,
  userRegion: string | null = null,
): SpellingSuggestion[] {
  const words = text.toLowerCase().split(/[\s,./;:!?()\-]+/).filter((w) => w.length >= 3);
  const found: SpellingSuggestion[] = [];
  const seen = new Set<string>();

  for (const word of words) {
    if (seen.has(word)) continue;
    seen.add(word);

    // Check brand/tech misspellings
    for (const [correct, misspellings] of Object.entries(TERM_CORRECTIONS)) {
      if (word === correct) continue;
      if (misspellings.includes(word)) {
        found.push({ word, suggestions: [correct], isBrandOrTech: true });
        break;
      }
      if (word.length >= 4 && correct.length >= 4) {
        const dist = levenshtein(word, correct);
        if (dist <= 2 && dist > 0) {
          const existing = found.find((f) => f.word === word);
          if (!existing) {
            found.push({ word, suggestions: [correct], isBrandOrTech: true });
          } else if (!existing.suggestions.includes(correct)) {
            existing.suggestions.push(correct);
          }
        }
      }
      for (const misspelling of misspellings) {
        if (word.length >= 4 && misspelling.length >= 4) {
          const dist = levenshtein(word, misspelling);
          if (dist <= 1) {
            const existing = found.find((f) => f.word === word);
            if (!existing) {
              found.push({ word, suggestions: [correct], isBrandOrTech: true });
            } else if (!existing.suggestions.includes(correct)) {
              existing.suggestions.push(correct);
            }
          }
        }
      }
    }

    // Check regional spelling variants
    if (userRegion) {
      for (const [canonical, regions] of Object.entries(REGIONAL_VARIANTS)) {
        const localForm = regions[userRegion as "au" | "us" | "uk"];
        if (!localForm) continue;
        const otherVariants = Object.values(regions).filter((v) => v !== localForm);
        if (otherVariants.includes(word)) {
          found.push({
            word,
            suggestions: [localForm],
            isBrandOrTech: false,
            isRegional: true,
            region: userRegion,
          });
        }
      }
    }
  }

  return found;
}

function levenshtein(a: string, b: string): number {
  const matrix: number[][] = [];
  for (let i = 0; i <= b.length; i++) matrix[i] = [i];
  for (let j = 0; j <= a.length; j++) matrix[0][j] = j;
  for (let i = 1; i <= b.length; i++) {
    for (let j = 1; j <= a.length; j++) {
      matrix[i][j] = b.charAt(i - 1) === a.charAt(j - 1)
        ? matrix[i - 1][j - 1]
        : Math.min(matrix[i - 1][j - 1] + 1, matrix[i][j - 1] + 1, matrix[i - 1][j] + 1);
    }
  }
  return matrix[b.length][a.length];
}

/**
 * React hook for live spelling assistance in a textarea.
 */
export function useSpellingAssist(text: string, region: string | null = null) {
  const [suggestions, setSuggestions] = useState<SpellingSuggestion[]>([]);

  useEffect(() => {
    if (!text || text.length < 3) {
      setSuggestions([]);
      return;
    }
    const t = setTimeout(() => {
      setSuggestions(checkSpelling(text, region));
    }, 400);
    return () => clearTimeout(t);
  }, [text, region]);

  const applySuggestion = useCallback(
    (word: string, replacement: string) => {
      const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const re = new RegExp(`\\b${escaped}\\b`, "gi");
      return text.replace(re, replacement);
    },
    [text],
  );

  return { suggestions, applySuggestion };
}