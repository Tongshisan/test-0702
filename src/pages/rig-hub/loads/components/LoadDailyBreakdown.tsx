import { useLoadItemCalculations } from "@/components/feature/wizard/loads/useLoadCalculations";
import type { LoadItem } from "@/pages/rig-hub/loads/data";

interface Props {
  dcLoads: LoadItem[];
  acLoads: LoadItem[];
  color: string;
  avgSunHours: number | null;
  voltage: string;
  autonomyDays?: number;
}

function calcTotalWh(loads: LoadItem[]) {
  return loads
    .filter((l) => l.enabled)
    .reduce((sum, l) => {
      const cycle = l.loadCycle ?? 1;
      if (l.usageMode === "cyclic" && l.cycleCount && l.cycleDurationMinutes) {
        const hpd = (l.cycleCount * l.cycleDurationMinutes) / 60;
        return sum + l.watts * hpd * l.qty * cycle;
      }
      return sum + l.watts * l.hoursPerDay * l.qty * cycle;
    }, 0);
}

export default function LoadDailyBreakdown({
  dcLoads,
  acLoads,
  color,
  avgSunHours,
  voltage,
  autonomyDays = 2,
}: Props) {
  const dcWh = calcTotalWh(dcLoads);
  const acWh = calcTotalWh(acLoads);
  const totalWh = dcWh + acWh;
  const totalKwh = totalWh / 1000;

  const { roughBatteryAh, roughSolarW } = useLoadItemCalculations({
    dcLoads,
    acLoads,
    voltage: parseInt(voltage || "12"),
    sunHours: avgSunHours ?? 5,
    autonomyDays,
  });

  const enabledDc = dcLoads.filter((l) => l.enabled).length;
  const enabledAc = acLoads.filter((l) => l.enabled).length;
  const totalDc = dcLoads.length;
  const totalAc = acLoads.length;

  return (
    <div className="rounded-2xl p-6 bg-[var(--color-card)] border border-[var(--color-surface-border)]">
      <h3 className="text-sm font-bold text-[var(--color-ink)] mb-4 flex items-center gap-2">
        <div className="w-5 h-5 flex items-center justify-center">
          <i className="ri-bar-chart-line text-sm" style={{ color }} />
        </div>
        Load Summary
        <span className="text-[10px] text-[var(--color-ink-faint)] font-normal ml-1">
          (enabled loads only)
        </span>
      </h3>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
        <div className="bg-[var(--color-surface)] rounded-xl p-3 border border-[var(--color-surface-border)]">
          <p className="text-[10px] text-[var(--color-ink-faint)] uppercase tracking-wider mb-1">
            DC Loads
          </p>
          <p className="text-lg font-bold text-[var(--color-ink)]">
            {dcWh >= 1000 ? `${(dcWh / 1000).toFixed(2)}kWh` : `${Math.round(dcWh)}Wh`}
          </p>
          <p className="text-[10px] text-[var(--color-ink-faint)]">
            {enabledDc}/{totalDc} active
          </p>
        </div>
        <div className="bg-[var(--color-surface)] rounded-xl p-3 border border-[var(--color-surface-border)]">
          <p className="text-[10px] text-[var(--color-ink-faint)] uppercase tracking-wider mb-1">
            AC Loads
          </p>
          <p className="text-lg font-bold text-[var(--color-ink)]">
            {acWh >= 1000 ? `${(acWh / 1000).toFixed(2)}kWh` : `${Math.round(acWh)}Wh`}
          </p>
          <p className="text-[10px] text-[var(--color-ink-faint)]">
            {enabledAc}/{totalAc} active
          </p>
        </div>
        <div className="bg-[var(--color-surface)] rounded-xl p-3 border border-[var(--color-surface-border)]">
          <p className="text-[10px] text-[var(--color-ink-faint)] uppercase tracking-wider mb-1">
            Total Daily
          </p>
          <p className="text-lg font-bold" style={{ color }}>
            {totalKwh >= 1 ? `${totalKwh.toFixed(2)}kWh` : `${Math.round(totalWh)}Wh`}
          </p>
          <p className="text-[10px] text-[var(--color-ink-faint)]">per day</p>
        </div>
        <div className="bg-[var(--color-surface)] rounded-xl p-3 border border-[var(--color-surface-border)]">
          <p className="text-[10px] text-[var(--color-ink-faint)] uppercase tracking-wider mb-1">
            Peak Draw
          </p>
          <p className="text-lg font-bold text-[var(--color-ink)]">
            {
              (() => {
                const dcPeak = dcLoads
                  .filter((l) => l.enabled)
                  .reduce((s, l) => s + l.watts * l.qty, 0);
                const acPeak = acLoads
                  .filter((l) => l.enabled)
                  .reduce((s, l) => s + l.watts * l.qty, 0);
                return `${Math.round(dcPeak + acPeak)}W`;
              })()
            }
          </p>
          <p className="text-[10px] text-[var(--color-ink-faint)]">all loads on</p>
        </div>
      </div>

      {totalWh > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {roughSolarW !== null && (
            <div className="flex items-center gap-3 bg-[var(--color-surface)] rounded-xl p-3 border border-[var(--color-surface-border)]">
              <div
                className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0"
                style={{ backgroundColor: `${color}20` }}
              >
                <i className="ri-sun-line text-sm" style={{ color }} />
              </div>
              <div>
                <p className="text-[10px] text-[var(--color-ink-faint)] uppercase tracking-wider">
                  Suggested Solar
                </p>
                <p className="text-sm font-bold text-[var(--color-ink)]">
                  {roughSolarW}W minimum
                </p>
                <p className="text-[10px] text-[var(--color-ink-faint)]">
                  Based on {avgSunHours}h/day · 80% efficiency
                </p>
              </div>
            </div>
          )}
          {roughBatteryAh !== null && (
            <div className="flex items-center gap-3 bg-[var(--color-surface)] rounded-xl p-3 border border-[var(--color-surface-border)]">
              <div
                className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0"
                style={{ backgroundColor: `${color}20` }}
              >
                <i className="ri-battery-charge-line text-sm" style={{ color }} />
              </div>
              <div>
                <p className="text-[10px] text-[var(--color-ink-faint)] uppercase tracking-wider">
                  Suggested Battery
                </p>
                <p className="text-sm font-bold text-[var(--color-ink)]">
                  {roughBatteryAh}Ah @ {parseInt(voltage || "12")}V
                </p>
                <p className="text-[10px] text-[var(--color-ink-faint)]">
                  {autonomyDays}d autonomy · solar-first sizing · 80% DoD
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {totalWh === 0 && (
        <p className="text-xs text-[var(--color-ink-faint)] text-center py-2">
          {dcLoads.length + acLoads.length > 0
            ? "Enable some loads to see sizing recommendations."
            : "Add loads to see sizing recommendations."}
        </p>
      )}
    </div>
  );
}