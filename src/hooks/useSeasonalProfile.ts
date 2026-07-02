/**
 * useSeasonalProfile — Real 4-season solar profile management
 * Fetches ERA5 reanalysis data from Open-Meteo for lat/lon/tilt/azimuth
 * Computes actual Peak Sun Hours per season instead of hardcoded multipliers.
 * Supports single-season and "all" compare modes.
 * Reads/writes active_season to saved_systems.active_season.
 * Now supports multi-season selection (e.g. spring + autumn) — sizing uses worst of selected.
 */

import { useState, useEffect, useCallback, useMemo } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import { fetchSolarProfile, getWorstMonthInSeasons, type SolarProfile } from "@/lib/solarApi";
import { fetchClimateProfile, getHottestMonthInSeasons, getSeasonMeanTemp, type ClimateProfile } from "@/lib/climateApi";

export type Season = "spring" | "summer" | "autumn" | "winter";
export type SeasonMode = Season | "all";

export interface SeasonalData {
  season: Season;
  label: string;
  psh: number;           // real Peak Sun Hours from ERA5
  solarMultiplier: number; // dynamic: psh / avg baseline
  loadMultiplier: number;  // dynamic based on season
  tempMeanC: number;     // real mean temp from ERA5
  tempAdjustment: number; // mean temp delta vs annual mean
  months: string;
  icon: string;
  color: string;
  bg: string;
}

const SEASON_META: Record<Season, { label: string; icon: string; color: string; bg: string; loadMultiplier: number }> = {
  spring: { label: "Spring", icon: "ri-flower-line", color: "var(--color-season-spring)", bg: "var(--color-season-spring-10)", loadMultiplier: 1.0 },
  summer: { label: "Summer", icon: "ri-sun-line", color: "var(--color-season-summer)", bg: "var(--color-season-summer-10)", loadMultiplier: 1.15 },
  autumn: { label: "Autumn", icon: "ri-leaf-line", color: "var(--color-season-autumn)", bg: "var(--color-season-autumn-10)", loadMultiplier: 1.05 },
  winter: { label: "Winter", icon: "ri-snowy-line", color: "var(--color-season-winter)", bg: "var(--color-season-winter-10)", loadMultiplier: 1.25 },
};

// Reasonable GHI PSH fallbacks by season (horizontal surface, mid-latitude).
// These are raw GHI values — derating is applied by computeArrayDerating().
// Based on typical values for 30–45° latitude — better than a flat 3.5h for all seasons.
const SEASON_PSH_FALLBACKS: Record<Season, number> = {
  summer: 5.5,
  spring: 4.5,
  autumn: 3.8,
  winter: 2.8,
};

function buildSeasonalData(
  season: Season,
  solarProfile: SolarProfile | null,
  climateProfile: ClimateProfile | null,
): SeasonalData {
  const meta = SEASON_META[season];
  const worstMonth = solarProfile
    ? getWorstMonthInSeasons(solarProfile, [season])
    : null;
  const psh = worstMonth?.psh ?? SEASON_PSH_FALLBACKS[season];

  // Derive solar multiplier: psh vs a baseline of 4h
  const solarMultiplier = Math.round((psh / 4) * 100) / 100;

  // Real temperature from ERA5
  const tempMean = climateProfile
    ? getSeasonMeanTemp(climateProfile, season)
    : null;
  const annualMean = climateProfile?.annualMeanC ?? 15;
  const tempAdjustment = tempMean != null
    ? Math.round((tempMean - annualMean) * 10) / 10
    : 0;

  const months = solarProfile
    ? getSeasonMonths(season, solarProfile.isNorthernHemisphere)
    : ["", "", ""];

  return {
    season,
    label: meta.label,
    psh,
    solarMultiplier,
    loadMultiplier: meta.loadMultiplier,
    tempMeanC: tempMean ?? annualMean,
    tempAdjustment,
    months: months.join("–"),
    icon: meta.icon,
    color: meta.color,
    bg: meta.bg,
  };
}

export function useSeasonalProfile(
  systemId: string | null,
  lat?: number | null,
  lon?: number | null,
  tilt?: number | null,
  azimuth?: number | null,
  /** Optional atomic inventory to extract per-array tilt/azimuth overrides */
  atomicInventory?: import("@/lib/atomicComponents").AtomicInventory | null,
) {
  const { user } = useAuth();
  const [activeSeason, setActiveSeason] = useState<SeasonMode>("all");
  const [selectedSeasons, setSelectedSeasons] = useState<Season[]>(["spring", "summer", "autumn", "winter"]);
  const [allSeasonsData, setAllSeasonsData] = useState<Record<Season, SeasonalData> | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load active season from DB
  useEffect(() => {
    if (!systemId || !user) return;
    setLoading(true);
    supabase
      .from("saved_systems")
      .select("active_season")
      .eq("id", systemId)
      .eq("user_id", user.id)
      .maybeSingle()
      .then(({ data }) => {
        const raw = data?.active_season;
        if (raw === "all" || raw === "spring" || raw === "summer" || raw === "autumn" || raw === "winter") {
          setActiveSeason(raw);
          if (raw === "all") {
            setSelectedSeasons(["spring", "summer", "autumn", "winter"]);
          } else {
            setSelectedSeasons([raw]);
          }
        } else {
          setActiveSeason("all");
          setSelectedSeasons(["spring", "summer", "autumn", "winter"]);
        }
      })
      .finally(() => setLoading(false));
  }, [systemId, user]);

  // Fetch real ERA5 solar + climate data
  useEffect(() => {
    if (!lat || !lon) return;

    const doFetch = async () => {
      setLoading(true);
      setError(null);
      try {
        // Always fetch flat/horizontal GHI PSH (no tilt/azimuth correction).
        // All physical derating (tilt, azimuth, temperature, shade, etc.) is applied
        // exclusively by computeArrayDerating() in solarEngine.ts.
        // Passing tilt/azimuth here caused double-derating and severely underestimated solar yield.
        const [solarProfile, climateProfile] = await Promise.all([
          fetchSolarProfile(lat, lon, 0, 180),
          fetchClimateProfile(lat, lon),
        ]);

        const data: Record<Season, SeasonalData> = {
          spring: buildSeasonalData("spring", solarProfile, climateProfile),
          summer: buildSeasonalData("summer", solarProfile, climateProfile),
          autumn: buildSeasonalData("autumn", solarProfile, climateProfile),
          winter: buildSeasonalData("winter", solarProfile, climateProfile),
        };

        setAllSeasonsData(data);

        // Persist corrected seasonal_psh to DB so the stored values stay accurate
        // (previous values were computed with double-derating and will be stale)
        if (systemId && user) {
          const correctedPsh: Record<string, number> = {
            spring: data.spring.psh,
            summer: data.summer.psh,
            autumn: data.autumn.psh,
            winter: data.winter.psh,
          };
          // Update in background — non-blocking
          supabase
            .from("location_profiles")
            .update({ seasonal_psh: correctedPsh, avg_sun_hours: solarProfile.annualAvgPsh })
            .eq("system_id", systemId)
            .eq("user_id", user.id)
            .then(() => { /* noop */ });
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load seasonal data");
        // Fall back to static defaults if API fails
        setAllSeasonsData({
          spring: buildSeasonalData("spring", null, null),
          summer: buildSeasonalData("summer", null, null),
          autumn: buildSeasonalData("autumn", null, null),
          winter: buildSeasonalData("winter", null, null),
        });
      } finally {
        setLoading(false);
      }
    };

    doFetch();
  }, [lat, lon]);

  const setSeason = useCallback(
    async (season: SeasonMode) => {
      if (!systemId || !user) return;
      setActiveSeason(season);
      if (season === "all") {
        setSelectedSeasons(["spring", "summer", "autumn", "winter"]);
      } else {
        setSelectedSeasons([season]);
      }
      await supabase
        .from("saved_systems")
        .update({ active_season: season, updated_at: new Date().toISOString() })
        .eq("id", systemId)
        .eq("user_id", user.id);
    },
    [systemId, user],
  );

  const setMultiSeasons = useCallback(
    async (seasons: Season[]) => {
      if (!systemId || !user || seasons.length === 0) return;
      setSelectedSeasons(seasons);
      // Save as "all" if all 4 selected, otherwise save first as the active
      const seasonToSave: SeasonMode = seasons.length === 4 ? "all" : seasons[0];
      setActiveSeason(seasonToSave);
      await supabase
        .from("saved_systems")
        .update({ active_season: seasonToSave, updated_at: new Date().toISOString() })
        .eq("id", systemId)
        .eq("user_id", user.id);
    },
    [systemId, user],
  );

  // Seasonal data for the active season selection
  // Uses the worst season (lowest PSH) from all SELECTED seasons for sizing
  const seasonalData = useMemo(() => {
    if (!allSeasonsData) return null;
    // Use the worst season (lowest PSH) from the selected seasons
    const worst = selectedSeasons.reduce((best, s) => {
      const d = allSeasonsData[s];
      if (!best || d.psh < best.psh) return d;
      return best;
    }, null as SeasonalData | null);
    return worst ?? allSeasonsData.winter;
  }, [allSeasonsData, selectedSeasons]);

  // Seasonal badge text: based on selection count
  const seasonalBadge = useMemo(() => {
    if (selectedSeasons.length === 4) return "All seasons";
    if (selectedSeasons.length === 1) return SEASON_META[selectedSeasons[0]].label;
    return `${selectedSeasons.length} seasons`;
  }, [selectedSeasons]);

  return {
    activeSeason,
    selectedSeasons,
    seasonalData,
    allSeasonsData,
    setSeason,
    setMultiSeasons,
    seasonalBadge,
    loading,
    error,
  };
}

// ── Helpers ───────────────────────────────────────────────────────────────────

const SEASON_MONTHS_NH: Record<string, number[]> = {
  summer: [6, 7, 8], autumn: [9, 10, 11], winter: [12, 1, 2], spring: [3, 4, 5],
};
const SEASON_MONTHS_SH: Record<string, number[]> = {
  summer: [12, 1, 2], autumn: [3, 4, 5], winter: [6, 7, 8], spring: [9, 10, 11],
};
const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function getSeasonMonths(season: string, isNH: boolean): string[] {
  const map = isNH ? SEASON_MONTHS_NH : SEASON_MONTHS_SH;
  return (map[season] ?? []).map((m) => MONTH_NAMES[m - 1]);
}