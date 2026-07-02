import { useState, useEffect } from "react";
import { detectWizardRegion } from "@/hooks/useWizardRegionDetection";
import { safeJsonParse } from "@/lib/storageSchemas";
import { RegionInfoSchema } from "@/lib/storageSchemas";
import { z } from "zod";

export interface RegionInfo {
  regionCode: string;       // AU, US, EU, UK, CA, GLOBAL
  countryCode: string;      // raw ISO country code e.g. AU, US, GB
  currency: string;         // AUD, USD, EUR, GBP, CAD
  currencySymbol: string;
  detected: boolean;        // true = from IP, false = from setup location
  subRegion?: string;       // state/province/region name e.g. "New South Wales"
  subRegionCode?: string;   // state/province code e.g. "NSW", "CA", "WC"
}

// Map ISO country codes → region buckets used in product_regions
const COUNTRY_TO_REGION: Record<string, string> = {
  AU: "AU", NZ: "AU",
  US: "US",
  CA: "CA",
  GB: "UK", IE: "UK",
  DE: "EU", FR: "EU", IT: "EU", ES: "EU",
  NL: "EU", BE: "EU", AT: "EU", CH: "EU",
  SE: "EU", NO: "EU", DK: "EU", FI: "EU",
  PT: "EU", PL: "EU", CZ: "EU", HU: "EU",
  ZA: "ZA",
};

const REGION_CURRENCY: Record<string, { currency: string; symbol: string }> = {
  AU: { currency: "AUD", symbol: "A$" },
  US: { currency: "USD", symbol: "$" },
  CA: { currency: "CAD", symbol: "C$" },
  UK: { currency: "GBP", symbol: "£" },
  EU: { currency: "EUR", symbol: "€" },
  ZA: { currency: "ZAR", symbol: "R" },
  GLOBAL: { currency: "USD", symbol: "$" },
};

const STORAGE_KEY = "offgrid_region";

function countryToRegion(countryCode: string): string {
  return COUNTRY_TO_REGION[countryCode.toUpperCase()] ?? "GLOBAL";
}

function buildRegionInfo(
  countryCode: string,
  detected: boolean,
  subRegion?: string,
  subRegionCode?: string,
): RegionInfo {
  const regionCode = countryToRegion(countryCode);
  const { currency, symbol } = REGION_CURRENCY[regionCode] ?? REGION_CURRENCY.GLOBAL;
  return {
    regionCode,
    countryCode: countryCode.toUpperCase(),
    currency,
    currencySymbol: symbol,
    detected,
    subRegion,
    subRegionCode,
  };
}

/**
 * Derives the user's region in priority order:
 * 1. Setup location_country (most accurate — user explicitly set their location)
 * 2. localStorage cache from previous IP detection
 * 3. IP geo-detection via ipapi.co (async, free tier) — captures state/province too
 * 4. Falls back to GLOBAL
 */
export function useRegion(setupLocationCountry?: string | null): RegionInfo {
  const [region, setRegion] = useState<RegionInfo>(() => {
    if (setupLocationCountry) {
      return buildRegionInfo(setupLocationCountry, false);
    }
    const cached = safeJsonParse(localStorage.getItem(STORAGE_KEY), RegionInfoSchema, null);
    if (cached && cached.regionCode && cached.currency) return cached;
    return { regionCode: "GLOBAL", countryCode: "", currency: "USD", currencySymbol: "$", detected: false };
  });

  useEffect(() => {
    if (setupLocationCountry) {
      const info = buildRegionInfo(setupLocationCountry, false);
      setRegion(info);
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(info)); } catch { /* ignore */ }
      return;
    }

    const cached = safeJsonParse(localStorage.getItem(STORAGE_KEY), RegionInfoSchema, null);
    if (cached && cached.regionCode && cached.currency) {
      setRegion(cached);
      return;
    }

    // Try timezone-based detection first via shared function — much more accurate than IP.
    try {
      const tzDetect = detectWizardRegion();
      if (tzDetect.detectedRegionCountry && tzDetect.detectionSource === "timezone") {
        const info = buildRegionInfo(
          tzDetect.detectedRegionCountry,
          false,
          tzDetect.detectedRegionLabel ?? undefined,
          tzDetect.detectedSubRegionCode ?? undefined,
        );
        setRegion(info);
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify(info)); } catch { /* ignore */ }
        return;
      }
    } catch { /* ignore */ }

    let cancelled = false;
    fetch("https://ipapi.co/json/", { signal: AbortSignal.timeout(5000) })
      .then((r) => r.json())
      .then((data: {
        country_code?: string;
        region?: string;
        region_code?: string;
      }) => {
        if (cancelled || !data.country_code) return;
        const info = buildRegionInfo(
          data.country_code,
          true,
          data.region ?? undefined,
          data.region_code ?? undefined,
        );
        setRegion(info);
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify(info)); } catch { /* ignore */ }
      })
      .catch(() => { /* silently fall back to GLOBAL */ });

    return () => { cancelled = true; };
  }, [setupLocationCountry]);

  useEffect(() => {
    function handleStorageChange(e: StorageEvent) {
      if (e.key !== STORAGE_KEY || !e.newValue) return;
      try {
        const parsed = safeJsonParse(e.newValue, RegionInfoSchema, null);
        if (parsed && parsed.regionCode && parsed.currency) {
          setRegion(parsed);
        }
      } catch { /* ignore */ }
    }
    window.addEventListener("storage", handleStorageChange);
    return () => window.removeEventListener("storage", handleStorageChange);
  }, []);

  return region;
}
