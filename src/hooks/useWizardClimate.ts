/**
 * useWizardClimate — fetches solar + climate profiles for a selected region.
 * Returns profile data, loading state, error state, and a retry function.
 */
import { useState, useEffect, useCallback } from "react";
import { fetchSolarProfile, type SolarProfile } from "@/lib/solarApi";
import { fetchClimateProfile, getHottestMonthInSeasons, getSeasonMeanTemp, type ClimateProfile } from "@/lib/climateApi";
import { type SeasonKey } from "@/lib/seasonDetect";

interface RegionInfo {
  id: string;
  lat: number;
  lon: number;
}

interface WizardClimateResult {
  solarProfile: SolarProfile | null;
  climateProfile: ClimateProfile | null;
  climateRealTempC: number | null;
  climateColdTempC: number | null;
  loading: boolean;
  error: boolean;
  retry: () => void;
}

export function useWizardClimate(
  selectedRegion: RegionInfo | null,
  selectedSeasons: SeasonKey[],
): WizardClimateResult {
  const [solarProfile, setSolarProfile] = useState<SolarProfile | null>(null);
  const [climateProfile, setClimateProfile] = useState<ClimateProfile | null>(null);
  const [climateRealTempC, setClimateRealTempC] = useState<number | null>(null);
  const [climateColdTempC, setClimateColdTempC] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);

  const fetchProfiles = useCallback((region: RegionInfo, seasons: SeasonKey[]) => {
    setLoading(true);
    setError(false);
    let cancelled = false;

    Promise.all([
      fetchSolarProfile(region.lat, region.lon, Math.abs(region.lat), 180),
      fetchClimateProfile(region.lat, region.lon),
    ])
      .then(([sProfile, cProfile]) => {
        if (cancelled) return;
        setSolarProfile(sProfile);
        setClimateProfile(cProfile);
        setLoading(false);
        if (seasons.length > 0) {
          const hottest = getHottestMonthInSeasons(cProfile, seasons);
          setClimateRealTempC(hottest?.meanC ?? cProfile.annualMeanC);
          const coldSeasons = seasons.includes("winter")
            ? (["winter"] as SeasonKey[])
            : [...seasons].sort((a, b) => {
                const tA = getSeasonMeanTemp(cProfile, a) ?? 99;
                const tB = getSeasonMeanTemp(cProfile, b) ?? 99;
                return tA - tB;
              });
          setClimateColdTempC(getSeasonMeanTemp(cProfile, coldSeasons[0] ?? seasons[0]));
        } else {
          setClimateRealTempC(cProfile.annualMeanC);
          setClimateColdTempC(
            cProfile.monthly.reduce((m, mo) => (mo.meanC < m ? mo.meanC : m), 999)
          );
        }
      })
      .catch(() => {
        if (!cancelled) {
          setLoading(false);
          setError(true);
        }
      });

    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!selectedRegion) {
      setSolarProfile(null);
      setClimateRealTempC(null);
      setError(false);
      return;
    }
    return fetchProfiles(selectedRegion, selectedSeasons);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedRegion?.id]);

  const retry = useCallback(() => {
    if (!selectedRegion) return;
    fetchProfiles(selectedRegion, selectedSeasons);
  }, [selectedRegion, selectedSeasons, fetchProfiles]);

  return { solarProfile, climateProfile, climateRealTempC, climateColdTempC, loading, error, retry };
}