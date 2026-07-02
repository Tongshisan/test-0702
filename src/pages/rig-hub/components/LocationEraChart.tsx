import { useState, useEffect, useMemo, useCallback } from "react";
import { fetchSolarProfile, type SolarProfile, type MonthlyGTI, getWorstMonthInSeasons, getSolarProfileDateRange } from "@/lib/solarApi";
import type { LocationProfile } from "@/lib/systemData";

const SEASON_META: Record<string, { label: string; color: string }> = {
  summer: { label: "Summer", color: "var(--color-season-summer)" },
  autumn: { label: "Autumn", color: "var(--color-season-autumn)" },
  winter: { label: "Winter", color: "var(--color-season-winter)" },
  spring: { label: "Spring", color: "var(--color-season-spring)" },
};

function getMonthSeason(month: number, isNorthernHemisphere: boolean): string {
  if (isNorthernHemisphere) {
    if (month === 12 || month === 1 || month === 2) return "winter";
    if (month >= 3 && month <= 5) return "spring";
    if (month >= 6 && month <= 8) return "summer";
    return "autumn";
  }
  if (month === 12 || month === 1 || month === 2) return "summer";
  if (month >= 3 && month <= 5) return "autumn";
  if (month >= 6 && month <= 8) return "winter";
  return "spring";
}

function isSeasonSelected(month: number, selectedSeasons: string[], isNorthernHemisphere: boolean): boolean {
  const season = getMonthSeason(month, isNorthernHemisphere);
  return selectedSeasons.includes(season);
}

interface Props {
  profile: LocationProfile;
  onLoadingChange?: (loading: boolean) => void;
  /** Pre-fetched solar profile — skips internal fetch and renders immediately */
  solarProfile?: SolarProfile | null;
  /** Callback when worst selected month is determined — emits { month, psh, monthName } */
  onWorstMonthData?: (data: { month: number; psh: number; monthName: string } | null) => void;
}

export default function LocationEraChart({ profile, onLoadingChange, solarProfile: externalSolarProfile, onWorstMonthData }: Props) {
  const [solarProfile, setSolarProfile] = useState<SolarProfile | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dateRangeLabel = useMemo(() => getSolarProfileDateRange(), []);

  // Bubble loading state up to parent
  useEffect(() => {
    onLoadingChange?.(loading);
  }, [loading, onLoadingChange]);

  const hasCoords = !!(profile.lat && profile.lon);
  const tilt = profile.tilt ?? 0;
  const azimuth = profile.roofDirection ?? (profile.lat != null && profile.lat >= 0 ? 180 : 0);

  // Use external profile if provided, otherwise fetch
  useEffect(() => {
    if (externalSolarProfile !== undefined) {
      setSolarProfile(externalSolarProfile);
      setLoading(false);
      setError(null);
      return;
    }

    if (!hasCoords || !profile.lat || !profile.lon) return;
    setLoading(true);
    setError(null);
    fetchSolarProfile(profile.lat, profile.lon, tilt, azimuth)
      .then(setSolarProfile)
      .catch((e) => setError(e?.message ?? "Failed to load ERA5 data"))
      .finally(() => setLoading(false));
  }, [profile.lat, profile.lon, tilt, azimuth, hasCoords, externalSolarProfile]);

  const monthly = solarProfile?.monthly ?? [];
  const isNH = solarProfile?.isNorthernHemisphere ?? true;

  const maxPsh = useMemo(() => Math.max(...monthly.map((m) => m.psh), 1), [monthly]);

  // The "worst selected month" — matches what sizing actually uses
  const selectedSeasons = profile.selectedSeasons ?? ["winter"];
  const worstSelected = useMemo(() => {
    if (!solarProfile || selectedSeasons.length === 0) return null;
    return getWorstMonthInSeasons(solarProfile, selectedSeasons);
  }, [solarProfile, selectedSeasons]);

  // Emit worst month data to parent
  useEffect(() => {
    if (!worstSelected) {
      onWorstMonthData?.(null);
      return;
    }
    onWorstMonthData?.({
      month: worstSelected.month,
      psh: worstSelected.psh,
      monthName: worstSelected.monthName,
    });
  }, [worstSelected, onWorstMonthData]);

  if (!hasCoords) {
    return (
      <div className="rounded-2xl border p-5 text-center" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
        <i className="ri-map-pin-line text-2xl mb-2" style={{ color: "var(--color-ink-faint)" }} />
        <p className="text-xs font-semibold" style={{ color: "var(--color-ink-muted)" }}>Add GPS coordinates to load ERA5 solar data</p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="rounded-2xl border overflow-hidden" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
        <div className="px-5 py-4 border-b" style={{ borderColor: "var(--color-border)" }}>
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 flex items-center justify-center rounded-xl" style={{ background: "color-mix(in srgb, var(--color-warning) 10%, transparent)" }}>
              <i className="ri-loader-4-line animate-spin text-sm" style={{ color: "var(--color-warning)" }} />
            </div>
            <div>
              <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>Loading ERA5 Solar Data</p>
              <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>Fetching {dateRangeLabel} satellite data for {profile.locationName}…</p>
            </div>
          </div>
        </div>
        <div className="p-5">
          <div className="flex items-end gap-1 h-24">
            {Array.from({ length: 12 }).map((_, i) => (
              <div
                key={i}
                className="flex-1 rounded-t-sm animate-pulse"
                style={{
                  height: `${30 + Math.sin(i * 0.8) * 20 + 20}%`,
                  background: "var(--color-surface-muted)",
                  animationDelay: `${i * 60}ms`,
                }}
              />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border p-4" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
        <div className="flex items-center gap-2">
          <i className="ri-error-warning-line text-sm" style={{ color: "var(--color-warning)" }} />
          <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>ERA5 data unavailable — {error}</p>
        </div>
      </div>
    );
  }

  if (monthly.length === 0) return null;

  const sizingThresholdPct = worstSelected ? (worstSelected.psh / maxPsh) * 100 : 0;

  return (
    <div className="rounded-2xl border overflow-hidden" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
      {/* Header */}
      <div className="px-5 py-4 border-b" style={{ borderColor: "var(--color-border)" }}>
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 flex items-center justify-center rounded-xl" style={{ background: "color-mix(in srgb, var(--color-warning) 12%, transparent)" }}>
              <i className="ri-bar-chart-2-line text-sm" style={{ color: "var(--color-warning)" }} />
            </div>
            <div>
              <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>Monthly Solar — ERA5</p>
              <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                {dateRangeLabel} satellite average · {tilt}° tilt · {profile.locationName}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className="text-[9px] font-bold px-2 py-1 rounded-full flex items-center gap-1"
              style={{ background: "color-mix(in srgb, var(--color-warning) 12%, transparent)", color: "var(--color-warning)" }}
            >
              <i className="ri-earth-line text-[9px]" />
              ERA5 · Open-Meteo
            </span>
          </div>
        </div>
      </div>

      {/* Chart */}
      <div className="p-5">
        {/* Worst-sizing callout */}
        {worstSelected && (
          <div
            className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl mb-4"
            style={{
              background: "color-mix(in srgb, var(--color-season-winter) 8%, var(--color-surface))",
              border: "1px solid color-mix(in srgb, var(--color-season-winter) 20%, var(--color-border))",
            }}
          >
            <i className="ri-focus-3-line text-sm flex-shrink-0" style={{ color: "var(--color-season-winter)" }} />
            <div>
              <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>
                Sized for the worst-performing month: <span style={{ color: "var(--color-season-winter)" }}>{worstSelected.monthName} — {worstSelected.psh}h PSH</span>
              </p>
              <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                Within your selected seasons ({selectedSeasons.join(", ")}). This is what the battery calculator uses.
              </p>
            </div>
          </div>
        )}

        {/* Bar chart */}
        <div className="relative" style={{ height: "140px" }}>
          {/* Faint horizontal grid lines */}
          {[0.25, 0.5, 0.75, 1].map((frac) => (
            <div
              key={frac}
              className="absolute inset-x-0 border-t"
              style={{
                bottom: `${frac * 100}%`,
                borderColor: "var(--color-surface-border)",
                opacity: 0.6,
              }}
            />
          ))}

          {/* Bars */}
          <div className="absolute inset-0 flex items-end gap-0.5">
            {monthly.map((m) => {
              const pct = (m.psh / maxPsh) * 100;
              const season = getMonthSeason(m.month, isNH);
              const seasonMeta = SEASON_META[season];
              const isSizingWorst = m.month === worstSelected?.month;
              const isSelected = isSeasonSelected(m.month, selectedSeasons, isNH);

              return (
                <div
                  key={m.month}
                  className="flex-1 flex flex-col justify-end h-full"
                >
                  {/* Bar — no hover tooltip */}
                  <div
                    className="w-full rounded-t-sm transition-all duration-500"
                    style={{
                      height: `${Math.max(pct, 3)}%`,
                      background: isSizingWorst ? "var(--color-season-winter)" : seasonMeta.color,
                      outline: isSizingWorst ? "2px solid var(--color-season-winter)" : "none",
                      outlineOffset: "1px",
                      opacity: isSizingWorst ? 1 : isSelected ? 0.72 : 0.22,
                    }}
                  />
                </div>
              );
            })}
          </div>

          {/* Sizing threshold dashed line — sits exactly on top of the worst bar */}
          {worstSelected && sizingThresholdPct > 0 && (
            <div
              className="absolute left-0 right-0 pointer-events-none"
              style={{
                bottom: `${sizingThresholdPct}%`,
                height: 0,
                zIndex: 10,
              }}
            >
              <div
                className="absolute inset-x-0 border-t-2 border-dashed"
                style={{ borderColor: "var(--color-season-winter)", opacity: 0.85 }}
              />
              <span
                className="absolute right-0 -top-5 text-[8px] font-black px-1.5 py-0.5 rounded whitespace-nowrap flex-shrink-0"
                style={{ background: "var(--color-season-winter)", color: "white" }}
              >
                {worstSelected.psh}h
              </span>
            </div>
          )}
        </div>

        {/* Season color legend */}
        <div className="flex items-center gap-3 flex-wrap mt-3 pt-3" style={{ borderTop: "1px solid var(--color-border)" }}>
          {Object.entries(SEASON_META).map(([key, meta]) => {
            const isSelected = selectedSeasons.includes(key);
            return (
              <div key={key} className="flex items-center gap-1.5" style={{ opacity: isSelected ? 1 : 0.4 }}>
                <div className="w-2 h-2 rounded-full" style={{ background: meta.color }} />
                <span className="text-[9px] font-semibold" style={{ color: isSelected ? "var(--color-ink)" : "var(--color-ink-faint)" }}>
                  {meta.label}
                  {isSelected && " ✓"}
                </span>
              </div>
            );
          })}
          <div className="flex items-center gap-1.5">
            <div className="w-2 h-2 rounded-full border-2 border-dashed" style={{ borderColor: "var(--color-season-winter)" }} />
            <span className="text-[9px] font-semibold" style={{ color: "var(--color-ink-faint)" }}>Sizing month</span>
          </div>
        </div>

        <p className="text-[9px] mt-3" style={{ color: "var(--color-ink-faint)" }}>
          ERA5 reanalysis data from Open-Meteo · {dateRangeLabel} average · {tilt > 0 ? `${tilt}° tilt applied` : "flat panel"} · Updated when location changes
        </p>
      </div>
    </div>
  );
}