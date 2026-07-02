/**
 * Shared regional price formatting helper.
 * Used in InverterStep, BatteryStep and any future product step.
 */

export interface RegionalPriceInfo {
  priceMin: number | null;
  priceMax: number | null;
  currency: string | null;
}

/**
 * Format a UTC timestamp from product_pricing.updated_at into a short
 * human-readable "as of Mon YYYY" string, e.g. "Apr 2026".
 */
export function formatPriceDate(isoDate: string | null | undefined): string | null {
  if (!isoDate) return null;
  try {
    const d = new Date(isoDate);
    return d.toLocaleDateString("en-GB", { month: "short", year: "numeric" });
  } catch {
    return null;
  }
}

/** Map currency code → display prefix */
const CURRENCY_PREFIX: Record<string, string> = {
  AUD: "A$",
  USD: "$",
  CAD: "CA$",
  GBP: "£",
  EUR: "€",
};

function currencyPrefix(code: string | null | undefined): string {
  if (!code) return "$";
  return CURRENCY_PREFIX[code] ?? code;
}

export type PriceDisplay =
  | { type: "range"; label: string }      // ~A$1,080–$1,280
  | { type: "fallback"; label: string }   // ~A$1,100  (from price_aud)
  | { type: "varies" }                    // "Price varies"
  | { type: "none" };                     // no price at all — show nothing

/**
 * Returns the best price display for a product card.
 *
 * Priority:
 * 1. Regional priceMin + priceMax → formatted range
 * 2. price_aud fallback (AUD label) → single price
 * 3. Product is in user's region but no price data → "Price varies"
 * 4. Nothing → { type: "none" }
 */
export function getRegionalPriceDisplay(
  regional: RegionalPriceInfo | undefined,
  price_aud: number | null | undefined,
  regionCode: string,
  /** true when product is confirmed available in this region */
  isInRegion: boolean,
): PriceDisplay {
  // 1. Regional range
  if (regional?.priceMin && regional?.priceMax && regional?.currency) {
    const prefix = currencyPrefix(regional.currency);
    const lo = Math.round(regional.priceMin).toLocaleString();
    const hi = Math.round(regional.priceMax).toLocaleString();
    return { type: "range", label: `~${prefix}${lo}–${hi}` };
  }

  // 2. AUD fallback (only for AU or GLOBAL default)
  if (price_aud && (regionCode === "AU" || regionCode === "GLOBAL")) {
    return { type: "fallback", label: `~A$${Number(price_aud).toLocaleString()}` };
  }

  // 3. Product is in region but no price data → "Price varies"
  if (isInRegion) {
    return { type: "varies" };
  }

  return { type: "none" };
}
