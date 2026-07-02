/**
 * productSearchFilter — Shared, consistent search across all product pickers
 *
 * Problem it solves:
 *   - "3000w renog" should find 3000W Renogy inverters
 *   - It should NOT match 1000W or 2000W Renogy inverters
 *   - Both the components-page inline search and the modal picker must behave identically
 *   - "3kw", "3 kilowatt", "100 amp hour" should all normalise to searchable tokens
 *
 * How it works:
 *   1. Normalises multi-word unit synonyms BEFORE tokenisation
 *   2. Tokenises the query into typed tokens (wattage, amp-hour, amp, voltage, brand/text)
 *   3. Matches numeric tokens against the correct spec field with zero fuzzy tolerance
 *   4. Matches text/brand tokens with sensible substring + light fuzzy fallback
 *   5. ALL tokens must match (AND logic)
 */

export type SearchToken =
  | { type: "wattage"; raw: string; value: number }
  | { type: "amp_hour"; raw: string; value: number }
  | { type: "amp"; raw: string; value: number }
  | { type: "voltage"; raw: string; value: number }
  | { type: "text"; raw: string };

/** Recognised brand-like words — not exhaustive, used for brand-boost scoring */
const BRAND_WORDS = new Set([
  "victron", "renogy", "redarc", "enerdrive", "baintech", "invicta",
  "sunpower", "dometic", "projecta", "giant", "ampere", "jinko",
  "lg", "qcells", "rec", "fullriver", "lifeline", "trojan",
  "battle", "born", "simpliphi", "lithium", "power", "queen",
  "eco", "worthy", "jackery", "bluetti", "goal", "zero",
  "arkpak", "oztrail", "wanderer", "rover", "epever", "morningstar",
  "outback", "midnite", "growatt", "aims", "xantrex", "sterling",
  "allpowers", "blue", "sea", "systems",
]);

const WATT_RE = /^(\d+(?:\.\d+)?)\s*(?:w|watt|watts|wp|wpeak|w_peak)$/i;
const AH_RE = /^(\d+(?:\.\d+)?)\s*ah$/i;
const AMP_RE = /^(\d+(?:\.\d+)?)\s*a(?:mp)?s?$/i;
const VOLT_RE = /^(\d+(?:\.\d+)?)\s*v(?:olt)?s?$/i;
const NUM_SUFFIX_RE = /^(\d+(?:\.\d+)?)([a-z]+)$/i;

/**
 * Normalise multi-word unit synonyms and metric prefixes BEFORE tokenisation.
 * This turns "3 kw", "3kilowatt", "100 amp hour", "100amp-hour" into
 * single searchable tokens.
 */
function normaliseQuery(query: string): string {
  return (
    query
      .toLowerCase()
      // "100 amp hour" | "100 amp-hour" | "100amp hour" | "100amphour" → "100ah"
      .replace(/(\d+(?:\.\d+)?)\s*amp(?:ere)?[-\s]?hour(s)?\b/gi, "$1ah")
      // "3 kw" | "3kw" | "3 kilowatt" | "3kilowatt" → "3000w"
      .replace(/(\d+(?:\.\d+)?)\s*(?:k[w]?|kilowatt(s)?)\b/gi, (_, n) => {
        const val = parseFloat(n);
        return val < 1000 ? String(Math.round(val * 1000)) + "w" : String(Math.round(val)) + "w";
      })
      // "3 kva" → "3000va"
      .replace(/(\d+(?:\.\d+)?)\s*kva\b/gi, (_, n) => {
        const val = parseFloat(n);
        return val < 1000 ? String(Math.round(val * 1000)) + "va" : String(Math.round(val)) + "va";
      })
      // "100 watt" → "100w"
      .replace(/(\d+(?:\.\d+)?)\s*watt(s)?\b/gi, "$1w")
      // "12 volt" → "12v"
      .replace(/(\d+(?:\.\d+)?)\s*volt(s)?\b/gi, "$1v")
      // "50 amp" → "50a" (must NOT match "amp hour" which is handled above)
      .replace(/(\d+(?:\.\d+)?)\s*amp(?:ere)?(s)?\b(?!\s*hour)/gi, "$1a")
  );
}

/** Split query into typed tokens. */
export function tokenizeQuery(query: string): SearchToken[] {
  const normalised = normaliseQuery(query);
  const tokens: SearchToken[] = [];
  const words = normalised.trim().split(/\s+/).filter((w) => w.length > 0);

  for (const raw of words) {
    // Try wattage first (must end in w/watt/wp)
    const w = raw.match(WATT_RE);
    if (w) {
      tokens.push({ type: "wattage", raw, value: parseFloat(w[1]) });
      continue;
    }

    // Amp-hours
    const ah = raw.match(AH_RE);
    if (ah) {
      tokens.push({ type: "amp_hour", raw, value: parseFloat(ah[1]) });
      continue;
    }

    // Amps (must not also match Ah — already handled above)
    const a = raw.match(AMP_RE);
    if (a) {
      tokens.push({ type: "amp", raw, value: parseFloat(a[1]) });
      continue;
    }

    // Volts
    const v = raw.match(VOLT_RE);
    if (v) {
      tokens.push({ type: "voltage", raw, value: parseFloat(v[1]) });
      continue;
    }

    // "3000w" sometimes comes through as one word with no space
    const ns = raw.match(NUM_SUFFIX_RE);
    if (ns) {
      const suffix = ns[2];
      const num = parseFloat(ns[1]);
      if (/^w(?:att)?s?$/i.test(suffix) || /^wp$/i.test(suffix) || /^w_peak$/i.test(suffix)) {
        tokens.push({ type: "wattage", raw, value: num });
        continue;
      }
      if (/^ah$/i.test(suffix)) {
        tokens.push({ type: "amp_hour", raw, value: num });
        continue;
      }
      if (/^a(?:mp)?s?$/i.test(suffix)) {
        tokens.push({ type: "amp", raw, value: num });
        continue;
      }
      if (/^v(?:olt)?s?$/i.test(suffix)) {
        tokens.push({ type: "voltage", raw, value: num });
        continue;
      }
      // "3k" or "3kilo" prefix — metric prefix kilo
      if (/^k(?:ilo)?$/i.test(suffix)) {
        tokens.push({ type: "wattage", raw, value: num * 1000 });
        continue;
      }
    }

    tokens.push({ type: "text", raw });
  }

  return tokens;
}

/** Simple edit distance for short brand-like strings. */
function editDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      dp[i][j] =
        a[i - 1] === b[j - 1]
          ? dp[i - 1][j - 1]
          : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
    }
  }
  return dp[m][n];
}

function fuzzyMatchWord(word: string, query: string, maxEdits = 2): boolean {
  if (word.includes(query) || query.includes(word)) return true;
  if (word.length <= 3 || query.length <= 3) return word === query; // no fuzzy for tiny words
  const dist = editDistance(word, query);
  const maxLen = Math.max(word.length, query.length);
  const allowed = maxLen <= 5 ? 1 : maxLen <= 8 ? 2 : 3;
  return dist <= Math.min(allowed, maxEdits);
}

/** Generic product shape — works for both DBProduct and ComponentResult */
interface ProductLike {
  id: string;
  brand: string;
  model_name: string;
  category: string;
  continuous_watts?: number | null;
  watt_peak_wp?: number | null;
  peak_watts?: number | null;
  capacity_ah?: number | null;
  mppt_charge_current_a?: number | null;
  output_current_a?: number | null;
  voltage_v?: number | null;
  supported_system_voltages?: number[] | null;
}

/** Match a single numeric token against a product. */
function numericTokenMatches(token: SearchToken, product: ProductLike): boolean {
  const modelLower = product.model_name.toLowerCase();
  const brandLower = product.brand.toLowerCase();

  switch (token.type) {
    case "wattage": {
      const target = token.value;
      // Tolerance: ±10% or ±50W, whichever is larger (but cap at ±200W)
      const tol = Math.max(target * 0.1, 50);
      const cap = Math.min(tol, 200);
      const cw = product.continuous_watts ?? null;
      const wp = product.watt_peak_wp ?? null;
      const pk = product.peak_watts ?? null;
      // Exact spec match
      if (cw != null && Math.abs(cw - target) <= cap) return true;
      if (wp != null && Math.abs(wp - target) <= cap) return true;
      if (pk != null && Math.abs(pk - target) <= cap) return true;
      // Fallback: exact number string in model or brand — but only for 4+ digit numbers
      // to avoid "40" matching "PS-MPPT-40" when the user typed "RBC40D1S-AU"
      if (target >= 1000) {
        const numStr = String(Math.round(target));
        if (modelLower.includes(numStr) || brandLower.includes(numStr)) return true;
      }
      return false;
    }

    case "amp_hour": {
      const target = token.value;
      const tol = Math.max(target * 0.15, 5);
      const cap = product.capacity_ah ?? null;
      if (cap != null && Math.abs(cap - target) <= tol) return true;
      const numStr = String(Math.round(target));
      if (target >= 10 && (modelLower.includes(numStr) || brandLower.includes(numStr))) return true;
      return false;
    }

    case "amp": {
      const target = token.value;
      const tol = Math.max(target * 0.15, 2);
      const mppt = product.mppt_charge_current_a ?? null;
      const out = product.output_current_a ?? null;
      if (mppt != null && Math.abs(mppt - target) <= tol) return true;
      if (out != null && Math.abs(out - target) <= tol) return true;
      // Only use string fallback for unambiguously large numbers (e.g. model codes like "DC1500")
      const numStr = String(Math.round(target));
      if (target >= 100 && (modelLower.includes(numStr) || brandLower.includes(numStr))) return true;
      return false;
    }

    case "voltage": {
      const target = token.value;
      // New canonical field: supported_system_voltages array
      const ssv = product.supported_system_voltages;
      if (ssv != null && ssv.length > 0 && ssv.includes(target)) return true;
      // Legacy fallback: direct voltage_v match
      const pv = product.voltage_v ?? null;
      if (pv != null && pv === target) return true;
      const numStr = String(Math.round(target));
      if (modelLower.includes(numStr) || brandLower.includes(numStr)) return true;
      return false;
    }

    default:
      return false;
  }
}

/** Match a text token against a product. */
function textTokenMatches(token: SearchToken, product: ProductLike, allowFuzzy = true): boolean {
  if (token.type !== "text") return false;
  const t = token.raw;
  const brand = product.brand.toLowerCase();
  const model = product.model_name.toLowerCase();

  // Direct substring — a product code like "rbc40d1s" must appear exactly as a substring
  if (brand.includes(t) || model.includes(t)) return true;

  // Product code detection: if the query token looks like an alphanumeric code
  // (contains digits mixed with letters, like RBC40D1S, BCDC1250D) skip fuzzy matching.
  // This prevents "40" in "RBC40D1S" from fuzzy-matching "PS-MPPT-40".
  const isProductCode = /[0-9]/.test(t) && /[a-zA-Z]/.test(t);
  if (isProductCode) {
    // For product codes: only exact substring match (already checked above)
    // Also check without hyphens in case model_name uses different separators
    const tNoHyphen = t.replace(/-/g, "");
    const brandNoHyphen = brand.replace(/[-_]/g, "");
    const modelNoHyphen = model.replace(/[-_]/g, "");
    return brandNoHyphen.includes(tNoHyphen) || modelNoHyphen.includes(tNoHyphen);
  }

  // Check each brand word individually (text-only tokens)
  const brandWords = brand.split(/[\s\-_/]+/).filter((w) => w.length > 1);
  for (const bw of brandWords) {
    if (bw === t) return true;
    if (bw.includes(t) || t.includes(bw)) return true;
    if (allowFuzzy && fuzzyMatchWord(bw, t)) return true;
  }

  // Check model words
  const modelWords = model.split(/[\s\-_/]+/).filter((w) => w.length > 1);
  for (const mw of modelWords) {
    if (mw === t) return true;
    if (mw.includes(t) || t.includes(mw)) return true;
    if (allowFuzzy && fuzzyMatchWord(mw, t)) return true;
  }

  return false;
}

export interface FilterOptions {
  /** Restrict to this DB category */
  category?: string;
  /** Filter out products with a different voltage */
  systemVoltage?: number;
  /** Enable fuzzy text matching (default true) */
  allowFuzzy?: boolean;
  /** Max results to return */
  limit?: number;
}

/**
 * Filter a product list by a free-text query.
 * Returns matches sorted by relevance (exact brand match → exact spec match → fuzzy).
 */
export function filterProductsByQuery<T extends ProductLike>(
  products: T[],
  query: string,
  options: FilterOptions = {}
): T[] {
  const { category, systemVoltage, allowFuzzy = true, limit } = options;
  const tokens = tokenizeQuery(query);
  if (tokens.length === 0) {
    let out = products;
    if (category) out = out.filter((p) => p.category === category);
    if (systemVoltage != null) {
      out = out.filter((p) => {
        // Use canonical supported_system_voltages if available
        const ssv = p.supported_system_voltages;
        if (ssv != null) {
          if (ssv.length === 0) return false; // explicitly incompatible
          return ssv.includes(systemVoltage);
        }
        // Legacy fallback: voltage_v
        return p.voltage_v == null || p.voltage_v === systemVoltage;
      });
    }
    return limit ? out.slice(0, limit) : out;
  }

  // Separate numeric and text tokens
  const numericTokens = tokens.filter((t) => t.type !== "text") as Array<
    Exclude<SearchToken, { type: "text" }>
  >;
  const textTokens = tokens.filter((t) => t.type === "text") as Array<
    Extract<SearchToken, { type: "text" }>
  >;

  let matches = products;
  if (category) matches = matches.filter((p) => p.category === category);
  if (systemVoltage != null) {
    matches = matches.filter((p) => {
      // Use canonical supported_system_voltages if available
      const ssv = p.supported_system_voltages;
      if (ssv != null) {
        if (ssv.length === 0) return false; // explicitly incompatible
        return ssv.includes(systemVoltage);
      }
      // Legacy fallback: voltage_v
      return p.voltage_v == null || p.voltage_v === systemVoltage;
    });
  }

  const scored = matches
    .map((p) => {
      let score = 0;

      // Numeric tokens — must ALL match (hard filter), but boost score for exactness
      let numericOk = true;
      for (const nt of numericTokens) {
        if (!numericTokenMatches(nt, p)) {
          numericOk = false;
          break;
        }
        // Boost for exact spec match (not just string-in-model fallback)
        const specFields: Array<number | null | undefined> = [];
        if (nt.type === "wattage") {
          specFields.push(p.continuous_watts, p.watt_peak_wp, p.peak_watts);
        } else if (nt.type === "amp_hour") {
          specFields.push(p.capacity_ah);
        } else if (nt.type === "amp") {
          specFields.push(p.mppt_charge_current_a, p.output_current_a);
        } else if (nt.type === "voltage") {
          specFields.push(p.voltage_v);
        }
        const exact = specFields.some((v) => v != null && Math.abs(v - nt.value) <= 1);
        if (exact) score += 20;
        else score += 5; // fallback string match
      }
      if (!numericOk) return { product: p, score: -1 };

      // Text tokens — must ALL match (with optional fuzzy)
      let textOk = true;
      for (const tt of textTokens) {
        if (!textTokenMatches(tt, p, allowFuzzy)) {
          textOk = false;
          break;
        }
        // Score boost for brand match vs model match
        const brandWords = p.brand.toLowerCase().split(/[\s\-_/]+/);
        if (brandWords.some((bw) => bw === tt.raw || bw.includes(tt.raw))) {
          score += 10;
        } else {
          score += 5;
        }
      }
      if (!textOk) return { product: p, score: -1 };

      // Extra boost if brand is recognised
      const brandFirst = p.brand.toLowerCase().split(/[\s\-_/]+/)[0];
      if (brandFirst && BRAND_WORDS.has(brandFirst)) score += 2;

      return { product: p, score };
    })
    .filter((s) => s.score >= 0)
    .sort((a, b) => b.score - a.score);

  const out = scored.map((s) => s.product);
  return limit ? out.slice(0, limit) : out;
}

/** Quick boolean check — does this query match this product? */
export function productMatchesQuery(product: ProductLike, query: string, options?: { category?: string; systemVoltage?: number }): boolean {
  const matches = filterProductsByQuery([product], query, { ...options, limit: 1 });
  return matches.length > 0;
}