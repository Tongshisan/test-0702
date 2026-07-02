import { type ComponentResult } from "@/hooks/useComponentSearch";

export interface SkuMatchResult {
  product: ComponentResult;
  score: number;       // 0-100, higher = better match
  matchType: "exact" | "prefix" | "token" | "fuzzy";
  /** The specific SKU that matched (primary, regional, alternate, or model name) */
  matchedSku: string;
  /** Where the matched SKU came from */
  matchedSource: "sku" | "regional_sku" | "alternate_sku" | "model_name";
}

/**
 * Normalize a SKU string for comparison:
 * - uppercase
 * - collapse whitespace
 * - strip common separators but preserve alphanumeric flow
 */
function normalizeSku(s: string): string {
  return s
    .toUpperCase()
    .replace(/[\s\-_\/]+/g, "")
    .trim();
}

/**
 * Tokenize a SKU into overlapping trigrams for fuzzy matching.
 */
function trigrams(s: string): Set<string> {
  const tokens = new Set<string>();
  const n = s.length;
  for (let i = 0; i <= n - 3; i++) {
    tokens.add(s.substring(i, i + 3));
  }
  // Also add the full string as a token for exact substring matching
  tokens.add(s);
  return tokens;
}

/**
 * Dice coefficient on trigrams — fast fuzzy similarity 0-1.
 */
function diceCoefficient(a: string, b: string): number {
  if (a === b) return 1;
  const ta = trigrams(a);
  const tb = trigrams(b);
  let intersection = 0;
  for (const t of ta) {
    if (tb.has(t)) intersection++;
  }
  const total = ta.size + tb.size;
  if (total === 0) return 0;
  return (2 * intersection) / total;
}

/**
 * Score how well a device SKU matches a product.
 * Returns null if there's no meaningful match.
 */
function scoreSkuMatch(deviceSku: string, product: ComponentResult): SkuMatchResult | null {
  const deviceNorm = normalizeSku(deviceSku);

  if (deviceNorm.length < 3) return null;

  // Try product.sku first, then regional_skus, then alternate_sku from product_specs, then model_name
  const candidates: Array<{ value: string; source: "sku" | "regional_sku" | "model_name" | "alternate_sku" }> = [];
  if (product.sku) {
    candidates.push({ value: product.sku, source: "sku" });
  }
  // Check regional_skus from product_regions
  if (product.regional_skus && product.regional_skus.length > 0) {
    for (const rs of product.regional_skus) {
      if (rs.length >= 3) {
        candidates.push({ value: rs, source: "regional_sku" });
      }
    }
  }
  // Check product_specs for alternate_sku entries
  const specs = (product as Record<string, unknown>).specs as Array<{ spec_key: string; spec_text?: string | null }> | undefined;
  if (specs) {
    for (const spec of specs) {
      if ((spec.spec_key === "alternate_sku" || spec.spec_key.startsWith("alternate_sku_")) && spec.spec_text) {
        candidates.push({ value: spec.spec_text, source: "alternate_sku" });
      }
    }
  }
  if (product.model_name) {
    const modelNorm = normalizeSku(product.model_name);
    if (modelNorm.length >= 3) {
      candidates.push({ value: modelNorm, source: "model_name" });
    }
  }

  if (candidates.length === 0) return null;

  let best: SkuMatchResult | null = null;

  for (const candidate of candidates) {
    const candidateNorm = candidate.source !== "model_name" ? normalizeSku(candidate.value) : candidate.value;

    if (candidateNorm.length < 3) continue;

    // ── Exact match ──
    if (deviceNorm === candidateNorm) {
      const score = candidate.source === "sku" ? 100 : candidate.source === "regional_sku" ? 97 : candidate.source === "alternate_sku" ? 95 : 92;
      const result: SkuMatchResult = {
        product,
        score,
        matchType: "exact",
        matchedSku: candidate.value,
        matchedSource: candidate.source,
      };
      if (!best || result.score > best.score) best = result;
      continue;
    }

    // ── One contains the other (prefix / substring) ──
    if (candidateNorm.includes(deviceNorm)) {
      const ratio = deviceNorm.length / candidateNorm.length;
      const baseScore = candidate.source === "sku" ? 70 : candidate.source === "regional_sku" ? 68 : candidate.source === "alternate_sku" ? 67 : 63;
      const result: SkuMatchResult = {
        product,
        score: baseScore + Math.round(ratio * 25),
        matchType: "prefix",
        matchedSku: candidate.value,
        matchedSource: candidate.source,
      };
      if (!best || result.score > best.score) best = result;
      continue;
    }
    if (deviceNorm.includes(candidateNorm)) {
      const ratio = candidateNorm.length / deviceNorm.length;
      const baseScore = candidate.source === "sku" ? 65 : candidate.source === "regional_sku" ? 63 : candidate.source === "alternate_sku" ? 62 : 58;
      const result: SkuMatchResult = {
        product,
        score: baseScore + Math.round(ratio * 25),
        matchType: "prefix",
        matchedSku: candidate.value,
        matchedSource: candidate.source,
      };
      if (!best || result.score > best.score) best = result;
      continue;
    }

    // ── Dice trigram similarity ──
    const dice = diceCoefficient(deviceNorm, candidateNorm);

    // Require at least 50% trigram overlap for a fuzzy match
    if (dice < 0.5) continue;

    const baseFuzzy = candidate.source === "sku" ? 20 : candidate.source === "regional_sku" ? 18 : candidate.source === "alternate_sku" ? 16 : 12;
    const result: SkuMatchResult = {
      product,
      score: Math.round(dice * 60) + baseFuzzy,
      matchType: "fuzzy",
      matchedSku: candidate.value,
      matchedSource: candidate.source,
    };
    if (!best || result.score > best.score) best = result;
  }

  return best;
}

/**
 * Match a raw device SKU string against all products that have a SKU.
 * Returns best matches sorted by score descending.
 * Only products with a non-null sku field are considered.
 */
export function matchDeviceSku(
  deviceSkuRaw: string,
  products: ComponentResult[],
  minScore = 50,
): SkuMatchResult[] {
  if (!deviceSkuRaw || deviceSkuRaw.trim().length < 3) return [];

  const results: SkuMatchResult[] = [];

  for (const p of products) {
    const match = scoreSkuMatch(deviceSkuRaw, p);
    if (match && match.score >= minScore) {
      results.push(match);
    }
  }

  results.sort((a, b) => b.score - a.score);
  return results;
}

/**
 * Batch match — given a list of device SKUs from monitoring discovery,
 * return the best match for each device.
 */
export function batchMatchDeviceSkus(
  devices: Array<{ deviceId: string; name: string; category: string; sku: string }>,
  products: ComponentResult[],
  minScore = 50,
): Map<string, SkuMatchResult | null> {
  const results = new Map<string, SkuMatchResult | null>();

  for (const device of devices) {
    if (!device.sku || device.sku.trim().length < 3) {
      results.set(device.deviceId, null);
      continue;
    }

    const matches = matchDeviceSku(device.sku, products, minScore);
    results.set(device.deviceId, matches.length > 0 ? matches[0] : null);
  }

  return results;
}