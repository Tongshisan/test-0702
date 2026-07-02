/**
 * quickAddParser — Smart natural-language parser for component quick-add
 *
 * Takes messy user input like "Victron SmartSolar 100/30" or "Renogy 200W mono"
 * and extracts structured data with a confidence score.
 */

export interface ParsedQuickAdd {
  brand: string;
  model: string;
  /** Key numeric spec inferred from input (e.g. 200 for watts, 100 for Ah) */
  primaryValue: number | null;
  /** What the primaryValue represents */
  primaryUnit: "ah" | "watts" | "amps" | "volts" | "va" | "watt_hours" | "watts_peak" | "amps_out" | null;
  /** Secondary parsed specs */
  specs: Record<string, number | string>;
  /** 0-1 confidence score */
  confidence: number;
  /** Human-readable summary of what we understood */
  summary: string;
}

// Known brands — used for extraction and first-word fallback
const KNOWN_BRANDS = new Set([
  "victron", "renogy", "redarc", "enerdrive", "baintech", "invicta",
  "sunpower", "dometic", "projecta", "giant", "ampere", "jinko",
  "canadian solar", "trina", "lg", "qcells", "rec", " Fullriver",
  "lifeline", "trojan", "battle born", "simpliphi", "lithium",
  "power queen", "eco-worthy", "jackery", "bluetti", "goal zero",
  "arkpak", "oztrail", "wanderer", "rover", "epever", "morningstar",
  "outback", "midnite", "solar charge", "pwm", "mppt",
]);

// Model patterns by category
const CATEGORY_PATTERNS: Record<string, RegExp[]> = {
  battery: [
    /(\d+)\s*ah/i,           // "100Ah"
    /(\d+)\s*amp[\s-]*hour/i,// "100 amp hour"
    /(\d+)\s*wh/i,            // "1000Wh"
    /(\d+)\s*watt[\s-]*hour/i,// "1000 watt hour"
    /(\d+)\s*v/i,             // voltage
  ],
  solar_panel: [
    /(\d+)\s*w/i,             // "200W"
    /(\d+)\s*watt/i,
    /(\d+)\s*watt[\s-]*peak/i,
    /(\d+)\s*wp/i,
  ],
  mppt: [
    /(\d+)\s*\/(\d+)/i,       // "100/30" → 30A
    /(\d+)\s*a/i,             // "30A"
    /(\d+)\s*amp/i,
  ],
  inverter: [
    /(\d+)\s*w/i,             // "2000W"
    /(\d+)\s*watt/i,
    /(\d+)\s*va/i,            // "3000VA"
    /(\d+)\s*k[wv]a/i,        // "3kVA"
  ],
  dcdc_charger: [
    /(\d+)\s*a/i,             // "40A"
    /(\d+)\s*amp/i,
    /(\d+)\s*\/(\d+)/i,       // "12/12-18" → 18A
  ],
};

// Unit mapping for detected values
function inferUnit(category: string, match: RegExpMatchArray, patternIndex: number): { unit: ParsedQuickAdd["primaryUnit"]; value: number } | null {
  const rawValue = parseInt(match[1], 10);
  if (Number.isNaN(rawValue)) return null;

  switch (category) {
    case "battery": {
      if (patternIndex <= 1) return { unit: "ah", value: rawValue };
      if (patternIndex <= 3) return { unit: "watt_hours", value: rawValue };
      return { unit: "volts", value: rawValue };
    }
    case "solar_panel":
      return { unit: "watts", value: rawValue };
    case "mppt": {
      if (patternIndex === 0 && match[2]) return { unit: "amps", value: parseInt(match[2], 10) };
      return { unit: "amps", value: rawValue };
    }
    case "inverter": {
      if (patternIndex >= 2) return { unit: "va", value: rawValue };
      return { unit: "watts", value: rawValue };
    }
    case "dcdc_charger": {
      if (patternIndex === 2 && match[2]) return { unit: "amps_out", value: parseInt(match[2], 10) };
      return { unit: "amps_out", value: rawValue };
    }
    default:
      return { unit: null, value: rawValue };
  }
}

/**
 * Extract brand from input.
 * Strategy: check known brands first (case-insensitive), else first word.
 */
function extractBrand(input: string): { brand: string; remainder: string } {
  const lower = input.toLowerCase().trim();

  // Check for multi-word brands first (longest match)
  const multiWordBrands = Array.from(KNOWN_BRANDS).filter((b) => b.includes(" "));
  multiWordBrands.sort((a, b) => b.length - a.length);
  for (const b of multiWordBrands) {
    if (lower.includes(b.toLowerCase())) {
      const idx = lower.indexOf(b.toLowerCase());
      const before = input.slice(0, idx).trim();
      const after = input.slice(idx + b.length).trim();
      return {
        brand: b.replace(/\b\w/g, (c) => c.toUpperCase()),
        remainder: `${before} ${after}`.trim(),
      };
    }
  }

  // Single-word brands
  const words = input.split(/\s+/);
  for (let i = 0; i < words.length; i++) {
    const w = words[i].toLowerCase().replace(/[^a-z0-9]/g, "");
    if (KNOWN_BRANDS.has(w)) {
      const before = words.slice(0, i).join(" ");
      const after = words.slice(i + 1).join(" ");
      return {
        brand: words[i].charAt(0).toUpperCase() + words[i].slice(1).toLowerCase(),
        remainder: `${before} ${after}`.trim(),
      };
    }
  }

  // Fallback: first non-numeric word
  const firstRealWord = words.find((w) => !/^\d/.test(w));
  if (firstRealWord) {
    const idx = words.indexOf(firstRealWord);
    return {
      brand: firstRealWord.charAt(0).toUpperCase() + firstRealWord.slice(1).toLowerCase(),
      remainder: words.slice(idx + 1).join(" ").trim(),
    };
  }

  return { brand: "", remainder: input };
}

/**
 * Extract all numeric specs from the remaining text after brand removal.
 */
function extractSpecs(remainder: string, category: string): { primaryValue: number | null; primaryUnit: ParsedQuickAdd["primaryUnit"]; specs: Record<string, number | string> } {
  const patterns = CATEGORY_PATTERNS[category] ?? [];
  const specs: Record<string, number | string> = {};
  let primaryValue: number | null = null;
  let primaryUnit: ParsedQuickAdd["primaryUnit"] = null;

  for (let i = 0; i < patterns.length; i++) {
    const match = remainder.match(patterns[i]);
    if (match) {
      const inferred = inferUnit(category, match, i);
      if (inferred) {
        specs[inferred.unit ?? "value"] = inferred.value;
        // First match wins as primary
        if (primaryValue === null) {
          primaryValue = inferred.value;
          primaryUnit = inferred.unit;
        }
      }
    }
  }

  // Extra: try to find voltage in any category
  const voltMatch = remainder.match(/(\d+)\s*v(?:olt)?s?\b/i);
  if (voltMatch) {
    specs.voltage = parseInt(voltMatch[1], 10);
  }

  return { primaryValue, primaryUnit, specs };
}

/**
 * Build a model string from what's left after removing brand and specs.
 */
function extractModel(remainder: string, specs: Record<string, number | string>): string {
  let model = remainder;
  // Remove spec numbers to clean up model
  const specValues = Object.values(specs).filter((v) => typeof v === "number");
  for (const v of specValues) {
    model = model.replace(new RegExp(String(v), "g"), "");
  }
  // Clean up
  model = model
    .replace(/\s+/g, " ")
    .replace(/^[^a-zA-Z0-9]+/, "")
    .replace(/[^a-zA-Z0-9\s\-_/.]+$/, "")
    .trim();
  return model;
}

/**
 * Main entry point.
 */
export function parseQuickAddInput(input: string, category: string): ParsedQuickAdd {
  const trimmed = input.trim();
  if (!trimmed) {
    return {
      brand: "", model: "", primaryValue: null, primaryUnit: null,
      specs: {}, confidence: 0, summary: "",
    };
  }

  const { brand, remainder } = extractBrand(trimmed);
  const { primaryValue, primaryUnit, specs } = extractSpecs(remainder, category);
  const model = extractModel(remainder, specs);

  // Build human summary
  let summary = "";
  if (brand) summary += brand;
  if (model) summary += (summary ? " " : "") + model;
  if (primaryValue != null && primaryUnit) {
    const unitLabel: Record<string, string> = {
      ah: "Ah", watts: "W", amps: "A", volts: "V", va: "VA",
      watt_hours: "Wh", watts_peak: "W peak", amps_out: "A output",
    };
    summary += ` — ${primaryValue}${unitLabel[primaryUnit] ?? ""}`;
  }

  // Confidence scoring
  let confidence = 0;
  if (brand) confidence += 0.4;
  if (model && model.length > 2) confidence += 0.3;
  if (primaryValue != null) confidence += 0.3;

  return {
    brand,
    model,
    primaryValue,
    primaryUnit,
    specs,
    confidence: Math.min(1, confidence),
    summary,
  };
}

/**
 * Get the prompt label for the primary spec question based on category.
 */
export function getPrimarySpecPrompt(category: string): string {
  const prompts: Record<string, string> = {
    battery: "How many amp-hours?",
    solar_panel: "How many watts each?",
    mppt: "Max charge current (amps)?",
    inverter: "Continuous wattage?",
    dcdc_charger: "Output current (amps)?",
  };
  return prompts[category] ?? "Key spec?";
}

/**
 * Get the default primary value when parsing fails.
 */
export function getDefaultPrimaryValue(category: string): number {
  const defaults: Record<string, number> = {
    battery: 100,
    solar_panel: 200,
    mppt: 30,
    inverter: 2000,
    dcdc_charger: 40,
  };
  return defaults[category] ?? 0;
}

/**
 * Build a display label for the parsed product.
 */
export function formatQuickAddLabel(parsed: ParsedQuickAdd): string {
  if (!parsed.brand && !parsed.model) return "";
  let label = "";
  if (parsed.brand) label = parsed.brand;
  if (parsed.model) label += (label ? " " : "") + parsed.model;
  return label;
}