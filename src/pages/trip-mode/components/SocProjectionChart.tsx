interface SocProjectionChartProps {
  tripDays: number;
  dailyYieldWh: number;
  dailyLoadWh: number;
  batteryUsableWh: number;
  drivingHoursPerDay: number;
  dcdcChargeWhPerHour: number;
  hasDCDC: boolean;
  solarUnplugged?: boolean;
}

export default function SocProjectionChart({
  tripDays,
  dailyYieldWh,
  dailyLoadWh,
  batteryUsableWh,
  drivingHoursPerDay,
  dcdcChargeWhPerHour,
  hasDCDC,
  solarUnplugged,
}: SocProjectionChartProps) {
  // Calculate day-by-day SoC projection
  const days: { day: number; socStart: number; socEnd: number; yield: number; load: number; drivingCharge: number; net: number }[] = [];

  let currentSocWh = batteryUsableWh * 0.9; // Start at 90% SoC (fully charged before trip)
  const maxSocWh = batteryUsableWh;

  for (let d = 1; d <= tripDays; d++) {
    const drivingCharge = hasDCDC ? drivingHoursPerDay * dcdcChargeWhPerHour : 0;
    const totalYield = dailyYieldWh + drivingCharge;
    const net = totalYield - dailyLoadWh;
    const socStart = Math.round((currentSocWh / maxSocWh) * 100);

    currentSocWh = Math.min(maxSocWh, Math.max(0, currentSocWh + net));
    const socEnd = Math.round((currentSocWh / maxSocWh) * 100);

    days.push({ day: d, socStart, socEnd, yield: Math.round(totalYield), load: dailyLoadWh, drivingCharge: Math.round(drivingCharge), net: Math.round(net) });
  }

  const minSoc = Math.min(...days.map((d) => d.socEnd));
  const maxSoc = Math.max(...days.map((d) => d.socStart));

  function socColor(soc: number): string {
    if (soc >= 70) return "var(--color-success)";
    if (soc >= 40) return "var(--color-warning)";
    if (soc >= 20) return "var(--color-warning)";
    return "var(--color-danger)";
  }

  return (
    <div className="rounded-2xl overflow-hidden" style={{ background: "#fff", border: "1px solid #e0dbd0" }}>
      <div className="px-5 py-4 border-b flex items-center gap-2.5" style={{ borderColor: "#f0ece4", background: "#faf8f4" }}>
        <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: "rgba(56,189,248,0.1)", border: "1px solid rgba(56,189,248,0.2)" }}>
          <i className="ri-bar-chart-grouped-line text-sm" style={{ color: "#38bdf8" }} />
        </div>
        <div>
          <p className="text-sm font-black" style={{ color: "#1c2b1e" }}>Day-by-Day Battery Projection</p>
          <p className="text-[10px]" style={{ color: "#a0b0a4" }}>Projected SoC over your trip</p>
        </div>
      </div>

      <div className="p-5 flex flex-col gap-4">
        {/* Warning if battery goes low */}
        {minSoc < 20 && (
          <div className="flex items-start gap-2 p-2.5 rounded-lg" style={{ background: "rgba(244,63,94,0.06)", border: "1px solid rgba(244,63,94,0.15)" }}>
            <i className="ri-alert-line text-xs flex-shrink-0 mt-0.5" style={{ color: "#f43f5e" }} />
            <p className="text-[10px] leading-relaxed" style={{ color: "#6b7c6e" }}>
              Battery drops below 20% on day {days.find((d) => d.socEnd < 20)?.day}. Consider more driving, shore power, or reducing loads.
            </p>
          </div>
        )}

        {/* Solar unplugged notice */}
        {solarUnplugged && dailyYieldWh === 0 && (
          <div className="flex items-start gap-2 p-2.5 rounded-lg" style={{ background: "rgba(239,68,68,0.05)", border: "1px solid rgba(239,68,68,0.12)" }}>
            <i className="ri-plug-2-line text-xs flex-shrink-0 mt-0.5" style={{ color: "#ef4444" }} />
            <p className="text-[10px] leading-relaxed" style={{ color: "#6b7c6e" }}>
              Solar panels aren't connected to a charge controller — 0W generation. Connect them to an MPPT to see your real trip projection.
            </p>
          </div>
        )}

        {/* Chart */}
        <div className="flex items-end gap-1" style={{ height: 140 }}>
          {days.map((d) => {
            const startHeight = (d.socStart / 100) * 120;
            const endHeight = (d.socEnd / 100) * 120;
            const color = socColor(d.socEnd);
            const isDraining = d.net < 0;

            return (
              <div key={d.day} className="flex-1 flex flex-col items-center gap-1">
                <div className="relative w-full flex flex-col justify-end" style={{ height: 120 }}>
                  {/* Background bar */}
                  <div className="absolute bottom-0 w-full rounded-t-md" style={{ height: startHeight, background: `${color}15` }} />
                  {/* End bar */}
                  <div className="absolute bottom-0 w-full rounded-t-md" style={{ height: endHeight, background: color }} />
                  {/* Net indicator */}
                  {isDraining && (
                    <div className="absolute top-0 left-1/2 -translate-x-1/2">
                      <i className="ri-arrow-down-line text-[8px]" style={{ color: "#f43f5e" }} />
                    </div>
                  )}
                </div>
                <span className="text-[8px] font-bold" style={{ color: "#a0b0a4" }}>D{d.day}</span>
                <span className="text-[8px] font-black" style={{ color }}>{d.socEnd}%</span>
              </div>
            );
          })}
        </div>

        {/* Legend */}
        <div className="flex items-center gap-3 flex-wrap">
          <span className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "#a0b0a4" }}>SoC:</span>
          {[
            { label: "Healthy (70%+)", color: "#22c55e" },
            { label: "Caution (40-70%)", color: "#fbbf24" },
            { label: "Low (20-40%)", color: "#f97316" },
            { label: "Critical (<20%)", color: "#f43f5e" },
          ].map((l) => (
            <div key={l.label} className="flex items-center gap-1">
              <div className="w-2 h-2 rounded-full" style={{ background: l.color }} />
              <span className="text-[9px]" style={{ color: "#6b7c6e" }}>{l.label}</span>
            </div>
          ))}
        </div>

        {/* Day detail table */}
        <div className="flex flex-col gap-1">
          <div className="grid grid-cols-6 gap-1 text-[9px] font-black uppercase tracking-wider" style={{ color: "#a0b0a4" }}>
            <span>Day</span>
            <span>Start</span>
            <span>Solar</span>
            <span>Load</span>
            <span>Net</span>
            <span>End</span>
          </div>
          {days.slice(0, Math.min(tripDays, 10)).map((d) => (
            <div key={d.day} className="grid grid-cols-6 gap-1 text-[10px] py-1" style={{ borderBottom: "1px solid #f0ece4" }}>
              <span className="font-bold" style={{ color: "#1c2b1e" }}>{d.day}</span>
              <span style={{ color: socColor(d.socStart) }}>{d.socStart}%</span>
              <span style={{ color: "var(--color-success)" }}>+{d.yield}Wh</span>
              <span style={{ color: "var(--color-danger)" }}>-{d.load}Wh</span>
              <span style={{ color: d.net >= 0 ? "var(--color-success)" : "var(--color-danger)" }}>{d.net >= 0 ? "+" : ""}{d.net}Wh</span>
              <span className="font-bold" style={{ color: socColor(d.socEnd) }}>{d.socEnd}%</span>
            </div>
          ))}
          {tripDays > 10 && (
            <p className="text-[9px] text-center" style={{ color: "#a0b0a4" }}>... showing first 10 of {tripDays} days</p>
          )}
        </div>
      </div>
    </div>
  );
}
