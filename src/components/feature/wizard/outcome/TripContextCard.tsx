/**
 * TripContextCard — Explains how trip length informed solar sizing
 * Extracted from WizardOutcomeStep for maintainability.
 */
import { useState } from "react";
import { computeTripAwareSolarW } from "@/lib/solarCapacity";
import { type SeasonKey } from "@/lib/seasonDetect";

// Duration options matching WizardSeasonLifestyleMergedStep
const MATRIX_DURATION_OPTIONS: { id: string; label: string; tripDays: number; autonomyDays: number }[] = [
  { id: "weekend",  label: "Weekend",   tripDays: 2,   autonomyDays: 1 },
  { id: "touring",  label: "Touring",   tripDays: 7,   autonomyDays: 2 },
  { id: "fulltime", label: "Full-time", tripDays: 365, autonomyDays: 3 },
];

const SEASON_DATA: Array<{
  key: SeasonKey;
  label: string;
  icon: string;
  color: string;
  pshMultiplier: number;
  loadMultiplier: number;
}> = [
  { key: "summer", label: "Summer", icon: "ri-sun-line",       color: "#c8860a", pshMultiplier: 1.35, loadMultiplier: 1.05 },
  { key: "autumn", label: "Autumn", icon: "ri-leaf-line",      color: "#a0522d", pshMultiplier: 0.90, loadMultiplier: 1.00 },
  { key: "winter", label: "Winter", icon: "ri-snowflake-line", color: "#5a7a96", pshMultiplier: 0.55, loadMultiplier: 1.20 },
  { key: "spring", label: "Spring", icon: "ri-flower-line",    color: "#6b8e5a", pshMultiplier: 0.95, loadMultiplier: 0.95 },
];

interface TripContextCardProps {
  tripDays: number;
  autonomyDays: number;
  solarW: number;
  batteryAh: number;
  systemEfficiency: number;
  sunHours: number;
  dailyWh: number;
  voltage: number;
}

export default function TripContextCard({
  tripDays,
  autonomyDays,
  solarW,
  batteryAh,
  systemEfficiency,
  sunHours,
  dailyWh,
  voltage,
}: TripContextCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [showMatrix, setShowMatrix] = useState(false);

  const isShortTrip  = tripDays <= autonomyDays + 1;
  const isMediumTrip = tripDays > autonomyDays + 1 && tripDays <= autonomyDays + 4;
  const isFullTime   = tripDays >= 30;

  const fullTimeSolarW = Math.ceil(dailyWh / (sunHours * systemEfficiency));
  const savingsW   = Math.max(0, fullTimeSolarW - solarW);
  const savingsPct = fullTimeSolarW > 0 ? Math.round((savingsW / fullTimeSolarW) * 100) : 0;

  const tripLabel   = isFullTime ? "full-time" : tripDays <= 2 ? "weekend" : `${tripDays}-day`;
  const reasonIcon  = isShortTrip ? "ri-calendar-check-line" : isMediumTrip ? "ri-calendar-line" : "ri-home-line";
  const reasonColor = isShortTrip ? "var(--color-build)" : isMediumTrip ? "var(--color-travel)" : "var(--color-learn)";

  return (
    <div className="rounded-2xl border overflow-hidden mb-5" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
      <button
        onClick={() => setExpanded((v) => !v)}
        className="w-full flex items-center gap-3 px-4 py-3.5 text-left cursor-pointer hover:opacity-80"
      >
        <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${reasonColor}12` }}>
          <i className={`${reasonIcon} text-sm`} style={{ color: reasonColor }} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>
            Solar sized for your{" "}
            <span style={{ color: reasonColor }}>{tripLabel} trip style</span>
            {savingsW > 0 && !isFullTime && (
              <span className="ml-2 text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-build) 10%, var(--color-surface))", color: "var(--color-build)" }}>
                {savingsPct}% smaller than full-time sizing
              </span>
            )}
          </p>
          <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
            Trip duration ≠ battery autonomy. Tap to see why.
          </p>
        </div>
        <i className={`${expanded ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} text-sm flex-shrink-0`} style={{ color: "var(--color-ink-faint)" }} />
      </button>

      {expanded && (
        <div className="px-4 pb-4 space-y-3" style={{ borderTop: "1px solid var(--color-border-light)" }}>
          <p className="text-[10px] leading-relaxed pt-3" style={{ color: "var(--color-ink-muted)" }}>
            <strong>Battery autonomy</strong> answers: &quot;how many zero-solar cloudy days can I survive?&quot;
            {" "}<strong>Trip duration</strong> answers: &quot;how long am I away from a wall plug?&quot;
            {" "}They&apos;re different things. Your solar is sized for your actual trip pattern, not worst-case infinite off-grid.
          </p>

          {isShortTrip && (
            <div className="rounded-xl p-3" style={{ background: `color-mix(in srgb, var(--color-build) 5%, var(--color-surface))`, border: `1px solid color-mix(in srgb, var(--color-build) 15%, var(--color-border))` }}>
              <p className="text-[11px] font-bold mb-1" style={{ color: "var(--color-build)" }}>
                <i className="ri-calendar-check-line mr-1" />Short trip sizing
              </p>
              <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                For {tripLabel} trips, solar covers real-time daytime loads plus a light overnight top-up.
                You&apos;ll arrive home at 70-80% state of charge — that&apos;s fine. You plug in at home.
                {savingsW > 0 && <>{" "}If you sized for full-time off-grid use, you&apos;d need <strong>{fullTimeSolarW}W</strong> — <strong>{savingsW}W more</strong> panels you don&apos;t need.</>}
              </p>
            </div>
          )}

          {isMediumTrip && !isShortTrip && (
            <div className="rounded-xl p-3" style={{ background: `color-mix(in srgb, var(--color-travel) 5%, var(--color-surface))`, border: `1px solid color-mix(in srgb, var(--color-travel) 15%, var(--color-border))` }}>
              <p className="text-[11px] font-bold mb-1" style={{ color: "var(--color-travel)" }}>
                <i className="ri-calendar-line mr-1" />Multi-day trip sizing
              </p>
              <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                For {tripDays}-day trips, solar is sized to recover ~40% of your battery bank over the trip.
                {savingsW > 0 && <>{" "}Full-time sizing would need <strong>{fullTimeSolarW}W</strong> — <strong>{savingsW}W more</strong>.</>}
              </p>
            </div>
          )}

          {isFullTime && (
            <div className="rounded-xl p-3" style={{ background: `color-mix(in srgb, var(--color-learn) 5%, var(--color-surface))`, border: `1px solid color-mix(in srgb, var(--color-learn) 15%, var(--color-border))` }}>
              <p className="text-[11px] font-bold mb-1" style={{ color: "var(--color-learn)" }}>
                <i className="ri-home-line mr-1" />Full-time off-grid sizing
              </p>
              <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                For full-time use, solar is sized to keep you net-positive on average across all seasons.
                Your {autonomyDays}-day battery buffer covers bad-weather stretches while solar handles the daily baseline.
              </p>
            </div>
          )}

          {/* Formula */}
          <div className="rounded-xl p-3 space-y-1.5" style={{ background: "var(--color-surface-alt)", border: "1px solid var(--color-surface-border)" }}>
            <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>How solar was calculated</p>
            <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
              Solar = {Math.round(dailyWh)}Wh/day &divide; ({sunHours}h &times; {Math.round(systemEfficiency * 100)}%){isShortTrip ? " × 0.60 (short trip factor)" : isMediumTrip ? " × 0.85 (touring factor)" : " (full-time — no reduction)"}
            </p>
            <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
              Battery = {Math.round(dailyWh)}Wh/day &times; {autonomyDays} autonomy day{autonomyDays !== 1 ? "s" : ""} &divide; system voltage &divide; DoD
            </p>
          </div>

          {/* Season × duration matrix */}
          <div>
            <button
              onClick={() => setShowMatrix((v) => !v)}
              className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl cursor-pointer transition-all hover:opacity-80"
              style={{ background: "color-mix(in srgb, var(--color-build) 6%, var(--color-surface))", border: "1px solid color-mix(in srgb, var(--color-build) 20%, var(--color-border))" }}
            >
              <div className="flex items-center gap-2">
                <i className="ri-table-line text-[10px]" style={{ color: "var(--color-build)" }} />
                <span className="text-[11px] font-bold" style={{ color: "var(--color-build)" }}>Show me full-time sizing — season × duration matrix</span>
              </div>
              <i className={`${showMatrix ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} text-sm`} style={{ color: "var(--color-ink-faint)" }} />
            </button>

            {showMatrix && (
              <div className="mt-2 rounded-xl overflow-hidden" style={{ border: "1px solid var(--color-border)" }}>
                <div className="overflow-x-auto">
                  <table className="w-full text-[9px]">
                    <thead>
                      <tr style={{ background: "var(--color-surface-alt)", borderBottom: "1px solid var(--color-border-light)" }}>
                        <th className="text-left px-2 py-2 font-bold" style={{ color: "var(--color-ink-faint)" }}>Season</th>
                        {MATRIX_DURATION_OPTIONS.map((d) => (
                          <th key={d.id} className="text-right px-2 py-2 font-bold" style={{ color: "var(--color-ink-faint)" }}>{d.label}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {SEASON_DATA.map((s) => {
                        const seasonPsh = Math.round(sunHours * s.pshMultiplier * 10) / 10;
                        const seasonWh  = Math.round(dailyWh * s.loadMultiplier);
                        return (
                          <tr key={s.key} style={{ borderBottom: "1px solid var(--color-border-light)" }}>
                            <td className="px-2 py-2">
                              <div className="flex items-center gap-1">
                                <i className={`${s.icon} text-[8px]`} style={{ color: s.color }} />
                                <span className="font-bold" style={{ color: s.color }}>{s.label}</span>
                                <span className="text-[8px]" style={{ color: "var(--color-ink-faint)" }}>{seasonPsh}h</span>
                              </div>
                            </td>
                            {MATRIX_DURATION_OPTIONS.map((d) => {
                              const w = computeTripAwareSolarW(seasonWh, batteryAh, voltage, seasonPsh, systemEfficiency, d.tripDays, d.autonomyDays);
                              const isCurrentCell = Math.abs(tripDays - d.tripDays) < 10 && s.key === SEASON_DATA.reduce((worst, cs) => {
                                const wPsh = sunHours * cs.pshMultiplier;
                                const bestPsh = sunHours * worst.pshMultiplier;
                                return wPsh < bestPsh ? cs : worst;
                              }, SEASON_DATA[0]).key;
                              return (
                                <td key={d.id} className="px-2 py-2 text-right font-bold" style={{
                                  color: isCurrentCell ? "var(--color-build)" : "var(--color-ink)",
                                  background: isCurrentCell ? "color-mix(in srgb, var(--color-build) 5%, var(--color-surface))" : "transparent",
                                }}>
                                  {Math.ceil(w / 50) * 50}W
                                  {isCurrentCell && <i className="ri-arrow-left-line text-[8px] ml-1" style={{ color: "var(--color-build)" }} />}
                                </td>
                              );
                            })}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <div className="px-3 py-2" style={{ background: "var(--color-surface-alt)", borderTop: "1px solid var(--color-border-light)" }}>
                  <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
                    Solar watts for each season/duration combo. Your current sizing is highlighted. Rounded to nearest 50W.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}