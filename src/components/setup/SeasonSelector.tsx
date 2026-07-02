/**
 * SeasonSelector — "When do you use this setup?"
 *
 * Unified card model: image-top + body-below layout.
 * Light theme with CSS design-system tokens.
 */

import { useMemo } from "react";
import { SeasonProfile } from "@/components/setup/data";
import { SolarProfile, getSeasonMonths, getWorstMonthInSeasons } from "@/lib/solarApi";
import SolarProfileChart from "@/components/setup/SolarProfileChart";

interface Props {
  seasons: SeasonProfile[];
  selectedSeasons: string[];
  onChange: (ids: string[]) => void;
  locationMultiplier: number;
  locationName: string;
  color: string;
  countryCode?: string | null;
  solarProfile?: SolarProfile | null;
  solarLoading?: boolean;
}

// Countries that use "Fall" instead of "Autumn" (North American English)
const FALL_COUNTRIES = new Set(["US", "USA", "CA", "CAN"]);

const SEASON_ICONS: Record<string, string> = {
  summer: "ri-sun-fill",
  autumn: "ri-leaf-line",
  winter: "ri-snowy-line",
  spring: "ri-plant-line",
};

const SEASON_COLORS: Record<string, string> = {
  summer: "var(--color-season-summer)",
  autumn: "var(--color-season-autumn)",
  winter: "var(--color-season-winter)",
  spring: "var(--color-season-spring)",
};

const SEASON_IMAGES: Record<string, string> = {
  summer:
    "https://readdy.ai/api/search-image?query=A%20stunning%20golden%20sunset%20over%20a%20calm%20tropical%20beach%20with%20palm%20trees%20silhouetted%20against%20orange%20and%20pink%20sky%2C%20warm%20summer%20feeling%2C%20clean%20minimal%20background%20with%20soft%20sand%2C%20professional%20travel%20photography%2C%20warm%20earth%20tones%2C%20sophisticated%20color%20palette%2C%20no%20people%2C%20editorial%20style&width=600&height=340&seq=season-summer-01&orientation=landscape",
  autumn:
    "https://readdy.ai/api/search-image?query=A%20winding%20forest%20path%20covered%20in%20fallen%20golden%20and%20orange%20autumn%20leaves%2C%20warm%20diffused%20sunlight%20filtering%20through%20bare%20trees%2C%20autumn%20mood%20feeling%2C%20clean%20simple%20background%20with%20misty%20forest%2C%20professional%20landscape%20photography%2C%20warm%20amber%20and%20brown%20tones%2C%20sophisticated%20color%20palette%2C%20no%20people%2C%20editorial%20style&width=600&height=340&seq=season-autumn-01&orientation=landscape",
  winter:
    "https://readdy.ai/api/search-image?query=A%20pristine%20snow-covered%20mountain%20peak%20with%20pine%20trees%20dusted%20in%20fresh%20powder%20snow%2C%20crisp%20winter%20morning%20light%2C%20cold%20but%20beautiful%20feeling%2C%20clean%20minimal%20sky%20background%2C%20professional%20alpine%20photography%2C%20cool%20blue%20and%20white%20tones%2C%20sophisticated%20color%20palette%2C%20no%20people%2C%20editorial%20style&width=600&height=340&seq=season-winter-01&orientation=landscape",
  spring:
    "https://readdy.ai/api/search-image?query=A%20lush%20green%20meadow%20filled%20with%20colorful%20wildflowers%20under%20a%20bright%20blue%20sky%2C%20fresh%20spring%20morning%20feeling%2C%20soft%20natural%20light%2C%20clean%20minimal%20background%20with%20rolling%20hills%2C%20professional%20nature%20photography%2C%20vibrant%20green%20and%20pastel%20tones%2C%20sophisticated%20color%20palette%2C%20no%20people%2C%20editorial%20style&width=600&height=340&seq=season-spring-01&orientation=landscape",
};

// Month abbreviations for range display
const MONTH_NAMES = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

function getSeasonMonthRangeLabel(season: string, isNH: boolean): string {
  const months = getSeasonMonths(season, isNH);
  if (months.length === 0) return "";
  return months.map((m) => MONTH_NAMES[m - 1]).join("–");
}

export default function SeasonSelector({
  seasons,
  selectedSeasons,
  onChange,
  locationMultiplier,
  locationName,
  color,
  countryCode,
  solarProfile,
  solarLoading,
}: Props) {
  const usesFall = countryCode && FALL_COUNTRIES.has(countryCode.toUpperCase());
  const isNH = solarProfile ? solarProfile.isNorthernHemisphere : true;

  const toggle = (id: string) => {
    if (selectedSeasons.includes(id)) {
      onChange(selectedSeasons.filter((s) => s !== id));
    } else {
      onChange([...selectedSeasons, id]);
    }
  };

  // Get real PSH for a season (worst month in that season)
  const getSeasonPsh = (seasonId: string): { min: number; max: number; avg: number } | null => {
    if (!solarProfile) return null;
    const months = getSeasonMonths(seasonId, isNH);
    const values = months
      .map((m) => solarProfile.monthly.find((md) => md.month === m)?.psh ?? null)
      .filter((v): v is number => v !== null);
    if (values.length === 0) return null;
    return {
      min: Math.round(Math.min(...values) * 10) / 10,
      max: Math.round(Math.max(...values) * 10) / 10,
      avg: Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 10) / 10,
    };
  };

  // Worst month across selected seasons
  const worstMonth = useMemo(() => {
    if (!solarProfile || selectedSeasons.length === 0) return null;
    return getWorstMonthInSeasons(solarProfile, selectedSeasons);
  }, [solarProfile, selectedSeasons]);

  // Design sun hours — real data if available, else static fallback
  const designPsh = useMemo(() => {
    if (worstMonth) return worstMonth.psh;
    const selected = seasons.filter((s) => selectedSeasons.includes(s.id));
    if (selected.length === 0) return null;
    const avg = selected.reduce((sum, s) => sum + s.sunHoursBase, 0) / selected.length;
    return Math.round(avg * locationMultiplier * 10) / 10;
  }, [worstMonth, seasons, selectedSeasons, locationMultiplier]);

  const seasonOrder = ["summer", "autumn", "winter", "spring"];
  const orderedSeasons = seasonOrder
    .map((id) => seasons.find((s) => s.id === id))
    .filter(Boolean) as SeasonProfile[];

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <h3
          className="text-lg font-bold flex items-center gap-2"
          style={{ color: "var(--color-ink)" }}
        >
          <div
            className="w-6 h-6 flex items-center justify-center rounded-lg"
            style={{ backgroundColor: `${color}20` }}
          >
            <i className="ri-calendar-line text-sm" style={{ color }} />
          </div>
          When Do You Use This Setup?
        </h3>
        <span className="text-xs" style={{ color: "var(--color-ink-faint)" }}>
          Select all that apply
        </span>
      </div>

      {/* Hemisphere notice */}
      {solarProfile && (
        <div
          className="flex items-center gap-2 mb-3 px-3 py-2 rounded-lg border"
          style={{
            backgroundColor: "var(--color-surface-alt)",
            borderColor: "var(--color-border-light)",
          }}
        >
          <div className="w-4 h-4 flex items-center justify-center flex-shrink-0">
            <i className="ri-earth-line text-xs" style={{ color: "var(--color-ink-faint)" }} />
          </div>
          <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
            {isNH ? "Northern Hemisphere" : "Southern Hemisphere"} — season months adjusted for your location
          </p>
        </div>
      )}

      {/* Season cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
        {orderedSeasons.map((s) => {
          const isSelected = selectedSeasons.includes(s.id);
          const seasonColor = SEASON_COLORS[s.id] ?? color;
          const icon = SEASON_ICONS[s.id] ?? s.icon;
          const label = s.id === "autumn" && usesFall ? "Fall" : s.season;
          const monthRange = getSeasonMonthRangeLabel(s.id, isNH);
          const realPsh = getSeasonPsh(s.id);

          const displayMin = realPsh
            ? realPsh.min
            : Math.round(s.sunHoursMin * locationMultiplier * 10) / 10;
          const displayMax = realPsh
            ? realPsh.max
            : Math.round(s.sunHoursMax * locationMultiplier * 10) / 10;

          return (
            <button
              key={s.id}
              onClick={() => toggle(s.id)}
              className="group relative flex flex-col text-left rounded-2xl border-2 overflow-hidden cursor-pointer transition-all card-hover-lift"
              style={{
                background: "var(--color-card)",
                borderColor: isSelected ? `${seasonColor}50` : "var(--color-border)",
              }}
            >
              {/* Image area — 140px */}
              <div className="relative w-full h-[140px] overflow-hidden flex-shrink-0">
                <img
                  src={SEASON_IMAGES[s.id] ?? SEASON_IMAGES.spring}
                  alt={label}
                  className="w-full h-full object-cover object-top transition-transform duration-700 group-hover:scale-105"
                  loading="lazy"
                />
                <div
                  className="absolute inset-0"
                  style={{
                    background: `linear-gradient(to top, ${seasonColor}cc 0%, transparent 55%)`,
                  }}
                />

                {/* Frosted pill: icon + metric */}
                <div className="absolute top-3 left-3 z-20 flex items-center gap-2 px-2.5 py-1.5 rounded-full bg-white/15 backdrop-blur-md border border-white/20">
                  <div className="w-5 h-5 flex items-center justify-center rounded-full bg-white/20">
                    <i className={`${icon} text-white text-xs`} />
                  </div>
                  <span className="text-[10px] font-semibold text-white/90 whitespace-nowrap">
                    {displayMin}–{displayMax} hrs
                  </span>
                </div>

                {/* Selection circle — functional */}
                <div
                  className="absolute top-3 right-3 z-20 w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all"
                  style={{
                    borderColor: isSelected ? seasonColor : "rgba(255,255,255,0.3)",
                    backgroundColor: isSelected ? seasonColor : "transparent",
                  }}
                >
                  {isSelected && (
                    <i className="ri-check-line text-white text-xs" />
                  )}
                </div>

                {/* Title on image */}
                <div className="absolute bottom-3 left-4 right-12 z-20">
                  <p className="text-sm font-bold text-white leading-snug">{label}</p>
                  {monthRange && (
                    <p className="text-[10px] text-white/70 mt-0.5">{monthRange}</p>
                  )}
                </div>
              </div>

              {/* Body */}
              <div className="flex flex-col flex-1 p-4 gap-2.5">
                {/* Notes */}
                <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                  {s.notes}
                </p>

                {/* WHY box */}
                <div className="flex items-start gap-2">
                  <i
                    className="ri-information-line text-xs mt-0.5 flex-shrink-0"
                    style={{ color: "var(--color-ink-faint)" }}
                  />
                  <div>
                    <p
                      className="text-[11px] font-bold uppercase tracking-wider mb-0.5"
                      style={{ color: "var(--color-ink)" }}
                    >
                      Why we ask
                    </p>
                    <p
                      className="text-[11px] leading-relaxed"
                      style={{ color: "var(--color-ink-muted)" }}
                    >
                      Season sun hours vary by 2–3× between summer and winter. We use your selections to size for the worst case.
                    </p>
                  </div>
                </div>

                {/* Real data badge */}
                {realPsh && (
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span
                      className="text-[9px] font-bold px-2 py-0.5 rounded-full border"
                      style={{
                        backgroundColor: `${seasonColor}10`,
                        borderColor: `${seasonColor}30`,
                        color: seasonColor,
                      }}
                    >
                      Real data
                    </span>
                  </div>
                )}

                {/* CTA row */}
                <div
                  className="flex items-center justify-between pt-2.5 border-t"
                  style={{ borderColor: "var(--color-border-light)" }}
                >
                  <span
                    className="text-[10px] font-semibold uppercase tracking-wider"
                    style={{ color: isSelected ? seasonColor : "var(--color-ink-faint)" }}
                  >
                    {isSelected ? "Selected" : "Select"}
                  </span>
                  <div
                    className="w-6 h-6 flex items-center justify-center rounded-full border transition-all duration-200"
                    style={{
                      borderColor: isSelected ? seasonColor : "var(--color-border)",
                      background: isSelected ? seasonColor : "transparent",
                    }}
                  >
                    <i
                      className={`${isSelected ? "ri-check-line" : "ri-arrow-right-line"} text-xs`}
                      style={{ color: isSelected ? "#fff" : "var(--color-ink-muted)" }}
                    />
                  </div>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Real solar profile chart */}
      {(solarProfile || solarLoading) && (
        <div className="mb-4">
          <SolarProfileChart
            profile={solarProfile ?? { monthly: [], annualAvgPsh: 0, lat: 0, lon: 0, tilt: 0, azimuth: 0, isNorthernHemisphere: true, fetchedAt: 0 }}
            selectedSeasons={selectedSeasons}
            worstMonth={worstMonth}
            color={color}
            loading={solarLoading && !solarProfile}
          />
        </div>
      )}

      {/* Design sun hours result */}
      <div
        className="rounded-2xl p-4 border-2"
        style={
          designPsh !== null
            ? {
                backgroundColor: `${color}08`,
                borderColor: `${color}35`,
              }
            : {
                backgroundColor: "var(--color-card)",
                borderColor: "var(--color-border)",
              }
        }
      >
        {designPsh !== null ? (
          <div className="flex items-center justify-between">
            <div>
              <p
                className="text-xs uppercase tracking-wider mb-0.5"
                style={{ color: "var(--color-ink-faint)" }}
              >
                {worstMonth
                  ? "Design Sun Hours — Worst Selected Month"
                  : "Average Peak Sun Hours"}
              </p>
              <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>
                {worstMonth
                  ? `${worstMonth.monthName} · ${selectedSeasons.length} season${selectedSeasons.length !== 1 ? "s" : ""} selected`
                  : `Based on ${selectedSeasons.length} season${selectedSeasons.length !== 1 ? "s" : ""}${locationName ? ` · ${locationName}` : ""}`}
              </p>
              {worstMonth && (
                <p className="text-[10px] mt-1" style={{ color: "var(--color-ink-faint)" }}>
                  System sized for worst case — conservative and reliable
                </p>
              )}
            </div>
            <div className="text-right">
              <p className="text-3xl font-extrabold" style={{ color }}>
                {designPsh}
              </p>
              <p className="text-xs" style={{ color: "var(--color-ink-faint)" }}>
                hrs/day
              </p>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <div
              className="w-8 h-8 flex items-center justify-center rounded-lg"
              style={{ backgroundColor: "var(--color-surface-muted)" }}
            >
              <i
                className="ri-calendar-line text-sm"
                style={{ color: "var(--color-ink-faint)" }}
              />
            </div>
            <p className="text-sm" style={{ color: "var(--color-ink-faint)" }}>
              Select at least one season to calculate your design sun hours
            </p>
          </div>
        )}
      </div>

      {designPsh !== null && (
        <p className="text-xs mt-2" style={{ color: "var(--color-ink-faint)" }}>
          {worstMonth
            ? "Your system will be sized for this worst-case month — ensuring reliable power year-round within your selected seasons."
            : "This average will be used to calculate your required panel wattage in the system designer."}
        </p>
      )}
    </div>
  );
}