/**
 * SeasonalComparisonTable — collapsible table showing per-season solar sizing.
 * Uses real ERA5 PSH data when available, falls back to heuristic multipliers.
 */
import { useState } from "react";
import { type SeasonKey } from "@/lib/seasonDetect";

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

interface SeasonalComparisonTableProps {
  selectedSeasons: SeasonKey[];
  baseSunHours: number;
  dailyWh: number;
  batteryAh: number;
  voltage: number;
  systemEfficiency: number;
  realPsh?: Partial<Record<SeasonKey, number>>;
  /** Real per-season daily Wh from the load calc engine — replaces heuristic multipliers */
  seasonalDailyWh?: Partial<Record<SeasonKey, number>>;
}

export default function SeasonalComparisonTable({
  selectedSeasons,
  baseSunHours,
  dailyWh,
  batteryAh,
  voltage,
  systemEfficiency,
  realPsh,
  seasonalDailyWh,
}: SeasonalComparisonTableProps) {
  const [expanded, setExpanded] = useState(false);
  if (selectedSeasons.length === 0) return null;

  const rows = SEASON_DATA.filter((s) => selectedSeasons.includes(s.key));
  const usingRealData = realPsh && Object.keys(realPsh).length > 0;

  return (
    <div className="rounded-2xl border overflow-hidden mb-5" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
      <button
        onClick={() => setExpanded((v) => !v)}
        className="w-full flex items-center justify-between px-4 py-3 text-left cursor-pointer hover:opacity-80"
      >
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: "color-mix(in srgb, var(--color-build) 10%, var(--color-surface))" }}>
            <i className="ri-calendar-2-line text-xs" style={{ color: "var(--color-build)" }} />
          </div>
          <span className="text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>Seasonal energy forecast</span>
          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-build) 10%, var(--color-surface))", color: "var(--color-build)" }}>
            {selectedSeasons.length} season{selectedSeasons.length !== 1 ? "s" : ""}
          </span>
          {usingRealData && (
            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, #22c55e 8%, var(--color-surface))", color: "var(--color-success, #22c55e)" }}>
              ERA5 data
            </span>
          )}
        </div>
        <i className={`${expanded ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} text-sm`} style={{ color: "var(--color-ink-faint)" }} />
      </button>

      {expanded && (
        <div className="px-4 pb-4 space-y-2" style={{ borderTop: "1px solid var(--color-border-light)" }}>
          <p className="text-[10px] pt-2 mb-2" style={{ color: "var(--color-ink-muted)" }}>
            {usingRealData
              ? "Based on real ERA5 satellite data for your region. The wizard sizes for the worst season (lowest PSH + highest loads)."
              : "Approximate sizing if you could set up the system fresh for each season. The wizard sizes for the worst case (usually winter)."}
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-[10px]">
              <thead>
                <tr style={{ borderBottom: "1px solid var(--color-border-light)" }}>
                  <th className="text-left pb-2 pr-3 font-bold" style={{ color: "var(--color-ink-faint)" }}>Season</th>
                  <th className="text-right pb-2 px-3 font-bold" style={{ color: "var(--color-ink-faint)" }}>Sun h/day</th>
                  <th className="text-right pb-2 px-3 font-bold" style={{ color: "var(--color-ink-faint)" }}>Daily Wh</th>
                  <th className="text-right pb-2 px-3 font-bold" style={{ color: "var(--color-ink-faint)" }}>Battery Ah</th>
                  <th className="text-right pb-2 pl-3 font-bold" style={{ color: "var(--color-ink-faint)" }}>Solar W</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((s) => {
                  const seasonPsh = usingRealData && realPsh![s.key] != null
                    ? realPsh![s.key]!
                    : Math.round(baseSunHours * s.pshMultiplier * 10) / 10;
                  // Use real per-season daily Wh when available — much more accurate than
                  // the old loadMultiplier heuristic (e.g. heater is 0Wh in summer, 800Wh in winter)
                  const seasonWh = seasonalDailyWh?.[s.key] != null
                    ? Math.round(seasonalDailyWh![s.key]!)
                    : Math.round(dailyWh * s.loadMultiplier);
                  const seasonAh  = Math.ceil((seasonWh * 2) / (voltage * 0.9));
                  const seasonW   = Math.ceil(seasonWh / (seasonPsh * systemEfficiency));
                  const isWorst   = s.key === "winter" && selectedSeasons.includes("winter");
                  void batteryAh;
                  return (
                    <tr key={s.key} style={{ borderBottom: "1px solid var(--color-border-light)", background: isWorst ? `color-mix(in srgb, ${s.color} 5%, var(--color-surface))` : "transparent" }}>
                      <td className="py-2 pr-3">
                        <div className="flex items-center gap-1.5">
                          <i className={`${s.icon} text-[9px]`} style={{ color: s.color }} />
                          <span className="font-bold" style={{ color: s.color }}>{s.label}</span>
                          {isWorst && <span className="text-[8px] font-bold px-1 py-0.5 rounded" style={{ background: `${s.color}20`, color: s.color }}>Worst</span>}
                        </div>
                      </td>
                      <td className="text-right py-2 px-3" style={{ color: "var(--color-ink-muted)" }}>{seasonPsh}h</td>
                      <td className="text-right py-2 px-3" style={{ color: "var(--color-ink-muted)" }}>{seasonWh}Wh</td>
                      <td className="text-right py-2 px-3 font-bold" style={{ color: isWorst ? s.color : "var(--color-ink)" }}>{seasonAh}Ah</td>
                      <td className="text-right py-2 pl-3 font-bold" style={{ color: isWorst ? s.color : "var(--color-ink)" }}>{seasonW}W</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
            {usingRealData
              ? "PSH values from ERA5 20-year satellite reanalysis for your region. Load multipliers are estimated from seasonal usage patterns."
              : "Estimates only — PSH multiples are regional approximations. Use ERA5 data in Rig Hub for accurate seasonal forecasts."}
          </p>
        </div>
      )}
    </div>
  );
}