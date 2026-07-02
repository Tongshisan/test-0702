/**
 * Guest Build Gallery — Region detection + build selector
 * Exports all regional builds and provides helper to pick the right set
 */

import { UK_BUILDS } from "./uk";
import { US_BUILDS } from "./us";
import { EU_BUILDS } from "./eu";
import { AU_BUILDS } from "./au";
import { ZA_BUILDS } from "./za";
import { CA_BUILDS } from "./ca";
import { NZ_BUILDS } from "./nz";
import { JP_BUILDS } from "./jp";
import { SC_BUILDS } from "./sc";
import type { GuestBuild } from "./types";

export { UK_BUILDS, US_BUILDS, EU_BUILDS, AU_BUILDS, ZA_BUILDS, CA_BUILDS, NZ_BUILDS, JP_BUILDS, SC_BUILDS };
export type { GuestBuild, GuestBuildLoad, GuestBuildLocation } from "./types";

/** All builds flattened */
export const ALL_BUILDS: GuestBuild[] = [
  ...UK_BUILDS,
  ...US_BUILDS,
  ...EU_BUILDS,
  ...AU_BUILDS,
  ...ZA_BUILDS,
  ...CA_BUILDS,
  ...NZ_BUILDS,
  ...JP_BUILDS,
  ...SC_BUILDS,
];

/** Region code → build array mapping */
const REGION_MAP: Record<string, GuestBuild[]> = {
  UK: UK_BUILDS,
  US: US_BUILDS,
  EU: EU_BUILDS,
  AU: AU_BUILDS,
  ZA: ZA_BUILDS,
  CA: CA_BUILDS,
  NZ: NZ_BUILDS,
  JP: JP_BUILDS,
  SC: SC_BUILDS,
};

/** Detect region from timezone + browser language */
export function detectGuestRegion(): string {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone ?? "";
    const lang = (navigator.language ?? "").toLowerCase();

    // Australian timezones are state-specific — very reliable
    if (tz.startsWith("Australia/")) return "AU";
    if (tz.startsWith("Pacific/Auckland")) return "NZ";

    // UK/Ireland
    if (tz.startsWith("Europe/London") || tz.startsWith("Europe/Dublin")) return "UK";

    // Scandinavia timezones
    if (
      tz === "Europe/Oslo" ||
      tz === "Europe/Stockholm" ||
      tz === "Europe/Copenhagen" ||
      tz === "Europe/Helsinki" ||
      tz === "Atlantic/Reykjavik"
    ) return "SC";

    // Japan
    if (tz === "Asia/Tokyo") return "JP";

    // Canada — must be before America/* generic US catch
    if (
      tz.startsWith("America/Toronto") ||
      tz.startsWith("America/Vancouver") ||
      tz.startsWith("America/Edmonton") ||
      tz.startsWith("America/Winnipeg") ||
      tz.startsWith("America/Halifax") ||
      tz.startsWith("America/St_Johns") ||
      tz.startsWith("America/Regina") ||
      tz.startsWith("Canada/")
    ) return "CA";

    // European mainland
    if (tz.startsWith("Europe/")) return "EU";

    // US — America/* covers US after Canada has been filtered
    if (tz.startsWith("America/")) return "US";

    // South Africa
    if (tz.startsWith("Africa/Johannesburg")) return "ZA";

    // Fallback to language
    if (lang.startsWith("en-gb") || lang.startsWith("en-ie")) return "UK";
    if (lang.startsWith("en-us")) return "US";
    if (lang.startsWith("en-ca") || lang.startsWith("fr-ca")) return "CA";
    if (lang.startsWith("en-nz")) return "NZ";
    if (
      lang.startsWith("de-") || lang.startsWith("fr-") || lang.startsWith("it-") ||
      lang.startsWith("es-") || lang.startsWith("nl-") || lang.startsWith("pt-")
    ) return "EU";
    if (
      lang.startsWith("nb-") || lang.startsWith("nn-") ||
      lang.startsWith("sv-") || lang.startsWith("da-") ||
      lang.startsWith("fi-") || lang.startsWith("is-")
    ) return "SC";
    if (lang.startsWith("ja-")) return "JP";
    if (lang.startsWith("en-au")) return "AU";
    if (lang.startsWith("af-") || lang.startsWith("en-za")) return "ZA";
  } catch { /* ignore */ }
  return "AU"; // Default to AU (your primary market)
}

/** Get builds for a detected or specified region */
export function getBuildsForRegion(regionCode?: string): GuestBuild[] {
  const code = regionCode ?? detectGuestRegion();
  return REGION_MAP[code] ?? AU_BUILDS;
}

/** Get the featured build for a region */
export function getFeaturedBuild(regionCode?: string): GuestBuild {
  const builds = getBuildsForRegion(regionCode);
  return builds.find((b) => b.featured) ?? builds[0]!;
}

/** Human-readable region label */
export function getRegionLabel(regionCode: string): string {
  const labels: Record<string, string> = {
    UK: "the United Kingdom",
    US: "the United States",
    EU: "Europe",
    AU: "Australia",
    ZA: "South Africa",
    CA: "Canada",
    NZ: "New Zealand",
    JP: "Japan",
    SC: "Scandinavia",
  };
  return labels[regionCode] ?? "your region";
}

/** Flag emoji for region */
export function getRegionFlag(regionCode: string): string {
  const flags: Record<string, string> = {
    UK: "🇬🇧", US: "🇺🇸", EU: "🇪🇺", AU: "🇦🇺", ZA: "🇿🇦",
    CA: "🇨🇦", NZ: "🇳🇿", JP: "🇯🇵", SC: "🇳🇴",
  };
  return flags[regionCode] ?? "🌍";
}