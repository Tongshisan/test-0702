import { type ComponentResult } from "@/hooks/useComponentSearch";
import { isVoltageCompatible } from "@/lib/voltageFilter";

export interface RelevanceScore {
  score: number;
  reasons: string[];
}

export interface ScoredProduct {
  item: ComponentResult;
  relevance: RelevanceScore;
}

interface ScoringContext {
  query: string;
  queryTokens: string[];
  systemVoltage?: number;
  activeCap: string;
  preferredBrands: string[];
  existingProductIds: string[];
  inventorySummary?: {
    hasBattery: boolean;
    hasSolar: boolean;
    hasMppt: boolean;
    hasInverter: boolean;
    hasDcdc: boolean;
    batteryTargetAh?: number;
    targetBatteryAh?: number;
    solarTargetW?: number;
    targetSolarW?: number;
    peakLoadW?: number;
  };
  helpMeChoose: boolean;
}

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

function tokenise(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[\s\-_/]+/)
    .map((w) => w.trim())
    .filter((w) => w.length >= 2);
}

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

function fuzzyMatch(a: string, b: string, maxEdits = 2): boolean {
  if (a.includes(b) || b.includes(a)) return true;
  if (a.length <= 3 || b.length <= 3) return a === b;
  const dist = editDistance(a, b);
  const maxLen = Math.max(a.length, b.length);
  const allowed = maxLen <= 5 ? 1 : maxLen <= 8 ? 2 : 3;
  return dist <= Math.min(allowed, maxEdits);
}

function textMatchScore(item: ComponentResult, queryTokens: string[]): number {
  if (queryTokens.length === 0) return 50;
  const brandTokens = tokenise(item.brand);
  const modelTokens = tokenise(item.model_name);
  let score = 0;
  let matchedTokens = 0;

  for (const qt of queryTokens) {
    let tokenMatched = false;
    // Exact brand match is highest value
    for (const bt of brandTokens) {
      if (bt === qt) {
        score += 25;
        tokenMatched = true;
        break;
      }
      if (fuzzyMatch(bt, qt, 1)) {
        score += 15;
        tokenMatched = true;
        break;
      }
    }
    if (!tokenMatched) {
      for (const mt of modelTokens) {
        if (mt === qt) {
          score += 15;
          tokenMatched = true;
          break;
        }
        if (fuzzyMatch(mt, qt, 1)) {
          score += 8;
          tokenMatched = true;
          break;
        }
      }
    }
    if (tokenMatched) matchedTokens++;
  }

  // Bonus for matching all tokens
  if (matchedTokens === queryTokens.length && queryTokens.length > 0) {
    score += 10;
  }

  return score;
}

function voltageScore(item: ComponentResult, systemVoltage?: number): number {
  if (!systemVoltage) return 0;
  if (isVoltageCompatible(item, systemVoltage)) return 15;
  return -50; // Heavy penalty for incompatible voltage
}

function capabilityScore(item: ComponentResult, activeCap: string): number {
  if (activeCap === "all") return 0;
  const caps = item.capabilities ?? [];
  if (caps.includes(activeCap as never)) return 10;
  return -5;
}

function brandPreferenceScore(item: ComponentResult, preferredBrands: string[]): number {
  if (preferredBrands.length === 0) return 0;
  const firstBrandWord = item.brand.toLowerCase().split(/[\s\-_/]+/)[0];
  if (preferredBrands.some((pb) => pb.toLowerCase() === item.brand.toLowerCase())) return 12;
  if (BRAND_WORDS.has(firstBrandWord)) return 3;
  return 0;
}

function inventoryGapScore(
  item: ComponentResult,
  inventorySummary?: ScoringContext["inventorySummary"]
): number {
  if (!inventorySummary) return 0;
  const caps = item.capabilities ?? [];

  if (!inventorySummary.hasBattery && caps.includes("battery_storage")) return 30;
  if (!inventorySummary.hasSolar && caps.includes("solar_generation")) return 25;
  if (inventorySummary.hasSolar && !inventorySummary.hasMppt &&
      (caps.includes("mppt_charging") || caps.includes("dc_dc_charging"))) return 25;
  if (!inventorySummary.hasInverter && inventorySummary.peakLoadW &&
      caps.includes("ac_inversion")) return 20;
  if (!inventorySummary.hasDcdc && caps.includes("dc_dc_charging")) return 15;

  return 0;
}

function specProximityScore(
  item: ComponentResult,
  inventorySummary?: ScoringContext["inventorySummary"]
): number {
  if (!inventorySummary) return 0;
  const caps = item.capabilities ?? [];
  let score = 0;

  // Battery capacity proximity
  const batteryTarget = inventorySummary.batteryTargetAh ?? inventorySummary.targetBatteryAh;
  if (!inventorySummary.hasBattery && batteryTarget && batteryTarget > 0 && caps.includes("battery_storage")) {
    const cap = item.capacity_ah ?? 0;
    if (cap > 0) {
      for (let n = 1; n <= 4; n++) {
        const total = cap * n;
        const ratio = total / batteryTarget;
        if (ratio >= 0.9 && ratio <= 1.2) { score += 15; break; }
        if (ratio >= 0.7 && ratio < 0.9) { score += 8; break; }
        if (ratio > 1.2 && ratio <= 2.0) { score += 5; break; }
      }
    }
  }

  // Solar wattage proximity
  const solarTarget = inventorySummary.solarTargetW ?? inventorySummary.targetSolarW;
  if (!inventorySummary.hasSolar && solarTarget && solarTarget > 0 && caps.includes("solar_generation")) {
    const w = item.continuous_watts ?? item.watt_peak_wp ?? 0;
    if (w > 0) {
      for (let n = 1; n <= 4; n++) {
        const total = w * n;
        const ratio = total / solarTarget;
        if (ratio >= 0.85 && ratio <= 1.3) { score += 15; break; }
        if (ratio >= 0.6 && ratio < 0.85) { score += 8; break; }
        if (ratio > 1.3 && ratio <= 2.0) { score += 5; break; }
      }
    }
  }

  // Inverter proximity
  if (!inventorySummary.hasInverter && inventorySummary.peakLoadW && caps.includes("ac_inversion")) {
    const invW = item.continuous_watts ?? 0;
    if (invW >= inventorySummary.peakLoadW * 1.2) score += 12;
    else if (invW >= inventorySummary.peakLoadW) score += 10;
    else if (invW >= inventorySummary.peakLoadW * 0.7) score += 5;
  }

  return score;
}

function tierScore(item: ComponentResult): number {
  if (item.tier === "verified") return 8;
  if (item.tier === "community") return 3;
  return 0;
}

function existingProductPenalty(item: ComponentResult, existingIds: string[]): number {
  if (existingIds.includes(item.id)) return -20;
  return 0;
}

/**
 * Score a product for relevance given the current search context.
 * Higher score = more relevant. Negative scores indicate poor matches.
 */
export function scoreProduct(item: ComponentResult, context: ScoringContext): RelevanceScore {
  const reasons: string[] = [];
  let score = 50; // Base score

  // Text match
  const textScore = textMatchScore(item, context.queryTokens);
  score += textScore;
  if (textScore > 30) reasons.push("Strong name match");
  else if (textScore > 10) reasons.push("Partial name match");

  // Voltage compatibility
  const vScore = voltageScore(item, context.systemVoltage);
  score += vScore;
  if (vScore > 0) reasons.push("Voltage compatible");
  else if (vScore < 0) reasons.push("Voltage mismatch");

  // Capability match
  const capScore = capabilityScore(item, context.activeCap);
  score += capScore;
  if (capScore > 0) reasons.push("Capability match");

  // Brand preference
  const brandScore = brandPreferenceScore(item, context.preferredBrands);
  score += brandScore;
  if (brandScore > 10) reasons.push("Preferred brand");

  // Inventory gap filling
  if (context.helpMeChoose && context.inventorySummary) {
    const gapScore = inventoryGapScore(item, context.inventorySummary);
    score += gapScore;
    if (gapScore > 0) reasons.push("Fills a gap in your rig");

    const proxScore = specProximityScore(item, context.inventorySummary);
    score += proxScore;
    if (proxScore > 0) reasons.push("Size matches your target");
  }

  // Tier bonus
  const tScore = tierScore(item);
  score += tScore;
  if (tScore >= 8) reasons.push("Verified spec");

  // Existing penalty
  const existingPenalty = existingProductPenalty(item, context.existingProductIds);
  score += existingPenalty;
  if (existingPenalty < 0) reasons.push("Already in your rig");

  return { score: Math.round(score), reasons };
}

/**
 * Sort products by relevance score, descending.
 */
export function sortByRelevance(
  products: ComponentResult[],
  context: ScoringContext
): ScoredProduct[] {
  const scored = products.map((item) => ({
    item,
    relevance: scoreProduct(item, context),
  }));
  scored.sort((a, b) => b.relevance.score - a.relevance.score);
  return scored;
}

/**
 * Filter out poorly-scored products when a query is active.
 * Keeps all products when browsing (no query).
 */
export function filterByRelevanceThreshold(
  scored: ScoredProduct[],
  query: string,
  minScore = 20
): ScoredProduct[] {
  if (!query || query.trim().length < 2) return scored;
  return scored.filter((s) => s.relevance.score >= minScore);
}