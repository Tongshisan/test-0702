// ── useWizardRegionDetection ──────────────────────────────────────────────────
// Shared, zero-permission region detection for the Location Wizard.
// Priority: timezone exact match → browser language parse → no detection.
//
// Usage:
//   const detection = useWizardRegionDetection();
//   <LocationWizardModal
//     detectedRegion={detection.detectedRegionLabel}
//     detectedRegionCountry={detection.detectedRegionCountry}
//     detectedSubRegionCode={detection.detectedSubRegionCode}
//   />

import { useState, useEffect, useMemo } from "react";
import { TZ_REGION_MAP, TZ_TO_SUBREGION, detectLocaleTheme } from "@/lib/themeLocale";

export interface RegionDetectionResult {
  /** Full region name (e.g. "Victoria", "California", "New South Wales") */
  detectedRegionLabel: string | null;
  /** ISO country code (e.g. "AU", "US", "GB") */
  detectedRegionCountry: string | null;
  /** State/province code (e.g. "VIC", "CA", "NSW") */
  detectedSubRegionCode: string | null;
  /** "timezone" | "language" | "none" */
  detectionSource: "timezone" | "language" | "none";
  /** Raw browser timezone name (e.g. "Australia/Melbourne") */
  timezoneName: string | null;
  /** Raw browser language (e.g. "en-AU") */
  browserLanguage: string | null;
  /** Confidence level for UI badges */
  confidence: "high" | "medium" | "low";
}

// Map browser language tags → country codes
const LANG_TO_COUNTRY: Record<string, string> = {
  "en-au": "AU", "en-gb": "GB", "en-ie": "IE",
  "en-us": "US", "en-ca": "CA", "en-nz": "NZ",
  "en-za": "ZA",
  "fr-fr": "FR", "fr-ca": "CA",
  "de-de": "DE", "de-at": "AT", "de-ch": "CH",
  "es-es": "ES", "es-mx": "MX", "es-ar": "AR",
  "it-it": "IT", "pt-pt": "PT", "pt-br": "BR",
  "nl-nl": "NL", "nl-be": "BE",
  "sv-se": "SE", "no-no": "NO", "da-dk": "DK",
  "fi-fi": "FI", "pl-pl": "PL", "cs-cz": "CZ",
  "hu-hu": "HU", "ro-ro": "RO", "el-gr": "GR",
  "ja-jp": "JP", "ko-kr": "KR", "zh-cn": "CN",
  "zh-hk": "HK", "zh-tw": "TW",
  "th-th": "TH", "vi-vn": "VN", "id-id": "ID",
  "ms-my": "MY", "tl-ph": "PH", "hi-in": "IN",
  "ar-ae": "AE", "ar-sa": "SA", "tr-tr": "TR",
  "he-il": "IL", "ru-ru": "RU",
  "af-za": "ZA",
  "en": "US", // generic English fallback
  "fr": "FR",
  "de": "DE",
  "es": "ES",
  "it": "IT",
  "pt": "PT",
  "nl": "NL",
  "sv": "SE",
  "no": "NO",
  "da": "DK",
  "fi": "FI",
  "pl": "PL",
  "cs": "CZ",
  "hu": "HU",
  "ro": "RO",
  "el": "GR",
  "ja": "JP",
  "ko": "KR",
  "zh": "CN",
  "th": "TH",
  "vi": "VN",
  "id": "ID",
  "ms": "MY",
  "tl": "PH",
  "hi": "IN",
  "ar": "AE",
  "tr": "TR",
  "he": "IL",
  "ru": "RU",
  "af": "ZA",
};

// Generic / non-country-specific timezones → can't be mapped
const AMBIGUOUS_TZ_PREFIXES = ["Etc/", "UTC", "GMT", "Universal"];

/** Detect region using timezone + browser language with clear priority */
export function detectWizardRegion(): Omit<RegionDetectionResult, "confidence"> & { confidence: RegionDetectionResult["confidence"] } {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const lang = (typeof navigator !== "undefined" ? navigator.language : "") || "";

    // 1. Timezone exact match — high confidence
    const tzMap = TZ_REGION_MAP[tz];
    if (tzMap && tzMap.regionCode) {
      const subRegion = TZ_TO_SUBREGION[tz] ?? null;
      return {
        detectedRegionLabel: tzMap.regionLabel,
        detectedRegionCountry: tzMap.regionCode,
        detectedSubRegionCode: subRegion,
        detectionSource: "timezone",
        timezoneName: tz,
        browserLanguage: lang,
        confidence: subRegion ? "high" : "medium",
      };
    }

    // 2. Check if timezone is ambiguous (Etc/GMT+10, UTC, etc.) — fall through to language
    const isAmbiguous = AMBIGUOUS_TZ_PREFIXES.some((p) => tz.startsWith(p));

    if (isAmbiguous) {
      const langCountry = parseLanguageToCountry(lang);
      if (langCountry) {
        return {
          detectedRegionLabel: null,
          detectedRegionCountry: langCountry,
          detectedSubRegionCode: null,
          detectionSource: "language",
          timezoneName: tz,
          browserLanguage: lang,
          confidence: "low",
        };
      }
    }

    // 3. Timezone not in map and not ambiguous — we tried but don't know
    // Still attempt language as a weak fallback
    const langCountry = parseLanguageToCountry(lang);
    if (langCountry) {
      return {
        detectedRegionLabel: null,
        detectedRegionCountry: langCountry,
        detectedSubRegionCode: null,
        detectionSource: "language",
        timezoneName: tz,
        browserLanguage: lang,
        confidence: "low",
      };
    }

    return {
      detectedRegionLabel: null,
      detectedRegionCountry: null,
      detectedSubRegionCode: null,
      detectionSource: "none",
      timezoneName: tz,
      browserLanguage: lang,
      confidence: "low",
    };
  } catch {
    // Intl not available — try language only
    const lang = (typeof navigator !== "undefined" ? navigator.language : "") || "";
    const langCountry = parseLanguageToCountry(lang);
    return {
      detectedRegionLabel: null,
      detectedRegionCountry: langCountry,
      detectedSubRegionCode: null,
      detectionSource: langCountry ? "language" : "none",
      timezoneName: null,
      browserLanguage: lang,
      confidence: "low",
    };
  }
}

function parseLanguageToCountry(lang: string): string | null {
  if (!lang) return null;
  const key = lang.toLowerCase().replace(/_/g, "-");
  return LANG_TO_COUNTRY[key] ?? null;
}

/** React hook wrapper — returns stable detection result */
export function useWizardRegionDetection(): RegionDetectionResult {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  return useMemo(() => {
    if (!mounted) {
      return {
        detectedRegionLabel: null,
        detectedRegionCountry: null,
        detectedSubRegionCode: null,
        detectionSource: "none",
        timezoneName: null,
        browserLanguage: null,
        confidence: "low",
      };
    }
    return detectWizardRegion();
  }, [mounted]);
}

export default useWizardRegionDetection;