import type { TripResult } from "../types";

interface ComparisonCardProps {
  activeLocation: { name: string; lat: number; lon: number } | null;
  previewLocation: { name: string; lat: number; lon: number } | null;
  activeResult: TripResult | null;
  previewResult: TripResult | null;
  /** Season/month/duration context for home column */
  activeContext?: string | null;
  /** Season/month/duration context for destination column */
  previewContext?: string | null;
}

const verdictLabel = {
  great: "Great",
  ok: "OK",
  tight: "Tight",
  insufficient: "Low",
};

export default function ComparisonCard({ activeLocation, previewLocation, activeResult, previewResult, activeContext, previewContext }: ComparisonCardProps) {
  if (!previewResult) return null;

  const hasActive = activeResult !== null && activeLocation !== null;

  return (
    <div className="rounded-2xl overflow-hidden" style={{ background: "var(--color-surface)", border: "1px solid var(--color-surface-border)" }}>
      <div className="px-5 py-4 border-b flex items-center gap-2.5" style={{ borderColor: "var(--color-surface-border)", background: "var(--color-surface-subtle)" }}>
        <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: "#a78bfa15", border: "1px solid #a78bfa25" }}>
          <i className="ri-arrow-left-right-line text-sm" style={{ color: "#a78bfa" }} />
        </div>
        <div>
          <p className="text-sm font-black" style={{ color: "var(--color-ink)" }}>Comparison</p>
          <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
            {hasActive ? "Home vs Destination" : "Destination Preview"}
          </p>
        </div>
      </div>

      <div className="p-5">
        {hasActive && activeResult ? (
          /* Two-column comparison */
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr>
                  <th className="text-[9px] font-black uppercase tracking-wider pb-3 pr-3" style={{ color: "var(--color-ink-faint)" }}>Metric</th>
                  <th className="text-[9px] font-black uppercase tracking-wider pb-3 px-2 text-center" style={{ color: "var(--color-ink-muted)" }}>
                    <div className="flex flex-col items-center gap-0.5">
                      <span>
                        <i className="ri-home-2-line mr-1" />
                        {activeLocation?.name?.split(",")[0] ?? "Home"}
                      </span>
                      {activeContext && (
                        <span className="text-[8px] font-semibold normal-case tracking-normal" style={{ color: "var(--color-ink-faint)" }}>
                          {activeContext}
                        </span>
                      )}
                    </div>
                  </th>
                  <th className="text-[9px] font-black uppercase tracking-wider pb-3 px-2 text-center" style={{ color: "var(--color-warning)" }}>
                    <div className="flex flex-col items-center gap-0.5">
                      <span>
                        <i className="ri-map-pin-line mr-1" />
                        {previewLocation?.name?.split(",")[0] ?? "Dest"}
                      </span>
                      {previewContext && (
                        <span className="text-[8px] font-semibold normal-case tracking-normal" style={{ color: "var(--color-warning)" }}>
                          {previewContext}
                        </span>
                      )}
                    </div>
                  </th>
                  <th className="text-[9px] font-black uppercase tracking-wider pb-3 pl-2 text-center" style={{ color: "var(--color-ink-faint)" }}>Delta</th>
                </tr>
              </thead>
              <tbody>
                {[
                  {
                    label: "Peak Sun Hours",
                    activeVal: `${activeResult.avgSunHours}h`,
                    previewVal: `${previewResult.avgSunHours}h`,
                    delta: `${(previewResult.avgSunHours - activeResult.avgSunHours > 0 ? "+" : "")}${(previewResult.avgSunHours - activeResult.avgSunHours).toFixed(1)}h`,
                    deltaGood: previewResult.avgSunHours >= activeResult.avgSunHours,
                    icon: "ri-sun-line",
                  },
                  {
                    label: "Daily Yield",
                    activeVal: `${activeResult.dailyYieldWh}Wh`,
                    previewVal: `${previewResult.dailyYieldWh}Wh`,
                    delta: `${(previewResult.dailyYieldWh - activeResult.dailyYieldWh > 0 ? "+" : "")}${previewResult.dailyYieldWh - activeResult.dailyYieldWh}Wh`,
                    deltaGood: previewResult.dailyYieldWh >= activeResult.dailyYieldWh,
                    icon: "ri-flashlight-line",
                  },
                  {
                    label: "Solar Coverage",
                    activeVal: `${activeResult.coveragePercent}%`,
                    previewVal: `${previewResult.coveragePercent}%`,
                    delta: `${(previewResult.coveragePercent - activeResult.coveragePercent > 0 ? "+" : "")}${previewResult.coveragePercent - activeResult.coveragePercent}%`,
                    deltaGood: previewResult.coveragePercent >= activeResult.coveragePercent,
                    icon: "ri-battery-charge-line",
                  },
                  {
                    label: "Autonomy",
                    activeVal: `${activeResult.autonomyDays}d`,
                    previewVal: `${previewResult.autonomyDays}d`,
                    delta: `${(previewResult.autonomyDays - activeResult.autonomyDays > 0 ? "+" : "")}${(previewResult.autonomyDays - activeResult.autonomyDays).toFixed(1)}d`,
                    deltaGood: previewResult.autonomyDays >= activeResult.autonomyDays,
                    icon: "ri-time-line",
                  },
                  {
                    label: "Verdict",
                    activeVal: verdictLabel[activeResult.verdict],
                    previewVal: verdictLabel[previewResult.verdict],
                    delta: "",
                    deltaGood: false,
                    icon: "ri-scales-line",
                  },
                ].map((row) => (
                  <tr key={row.label} className="border-b" style={{ borderColor: "var(--color-surface-border)" }}>
                    <td className="py-2.5 pr-3">
                      <div className="flex items-center gap-1.5">
                        <i className={`${row.icon} text-[10px]`} style={{ color: "var(--color-ink-faint)" }} />
                        <span className="text-[10px] font-semibold" style={{ color: "var(--color-ink)" }}>{row.label}</span>
                      </div>
                    </td>
                    <td className="py-2.5 px-2 text-center">
                      <span className="text-xs font-bold" style={{ color: "var(--color-ink-muted)" }}>{row.activeVal}</span>
                    </td>
                    <td className="py-2.5 px-2 text-center">
                      <span className="text-xs font-black" style={{ color: "var(--color-warning)" }}>{row.previewVal}</span>
                    </td>
                    <td className="py-2.5 pl-2 text-center">
                      {row.delta && (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full" style={{
                          background: row.deltaGood ? "rgba(34,197,94,0.08)" : "rgba(244,63,94,0.08)",
                          color: row.deltaGood ? "var(--color-success)" : "var(--color-danger)",
                        }}>
                          {row.delta}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Context footer */}
            <div className="mt-3 pt-3 border-t flex items-start gap-2" style={{ borderColor: "var(--color-surface-border)" }}>
              <i className="ri-information-line text-[10px] flex-shrink-0 mt-0.5" style={{ color: "var(--color-ink-faint)" }} />
              <p className="text-[9px] leading-relaxed" style={{ color: "var(--color-ink-faint)" }}>
                <strong style={{ color: "var(--color-ink-muted)" }}>Coverage</strong> = solar production vs daily load.
                <strong style={{ color: "var(--color-ink-muted)" }}> Autonomy</strong> = days your battery lasts with zero sun.
                Green deltas mean the destination is better than home.
              </p>
            </div>
          </div>
        ) : (
          /* Single-column: only preview result */
          <div className="space-y-2">
            <p className="text-[10px] font-semibold text-center mb-3" style={{ color: "var(--color-ink-faint)" }}>
              <i className="ri-information-line mr-1" />
              Set a home location in My Rigs &rarr; Location to compare.
            </p>
            <div className="grid grid-cols-2 gap-2">
              {[
                { label: "Peak Sun Hours", value: `${previewResult.avgSunHours}h`, icon: "ri-sun-line", help: "Average hours of strong sunlight per day at this destination" },
                { label: "Daily Yield", value: `${previewResult.dailyYieldWh}Wh`, icon: "ri-flashlight-line", help: "How much energy your panels will produce in 24h" },
                { label: "Coverage", value: `${previewResult.coveragePercent}%`, icon: "ri-battery-charge-line", help: "Solar production vs your daily power demand" },
                { label: "Autonomy", value: `${previewResult.autonomyDays}d`, icon: "ri-time-line", help: "How many days your battery lasts with zero sun" },
              ].map((stat) => (
                <div key={stat.label} className="rounded-xl p-3" style={{ background: "var(--color-surface-subtle)", border: "1px solid var(--color-surface-border)" }}>
                  <div className="flex items-center gap-1.5 mb-1">
                    <i className={`${stat.icon} text-[10px]`} style={{ color: "var(--color-ink-faint)" }} />
                    <p className="text-[9px] uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>{stat.label}</p>
                  </div>
                  <p className="text-lg font-black" style={{ color: "var(--color-ink)" }}>{stat.value}</p>
                  <p className="text-[9px] mt-1 leading-relaxed" style={{ color: "var(--color-ink-faint)" }}>{stat.help}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}