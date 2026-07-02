/**
 * TopLoadsCard — Shows the top 5 loads by energy consumption.
 * Helps users understand what's driving their battery sizing.
 */
import { useState } from "react";
import { type QuickLoad } from "@/lib/rigTypeConfig";

interface TopLoadsCardProps {
  activeLoads: QuickLoad[];
}

export default function TopLoadsCard({ activeLoads }: TopLoadsCardProps) {
  const [expanded, setExpanded] = useState(false);

  const loadsWithEnergy = activeLoads
    .map((load) => ({
      ...load,
      dailyWh: load.watts * load.hours * (load.dutyCycle ?? 1),
    }))
    .sort((a, b) => b.dailyWh - a.dailyWh);

  const top5 = loadsWithEnergy.slice(0, 5);
  const totalDailyWh = loadsWithEnergy.reduce((sum, l) => sum + l.dailyWh, 0);

  if (top5.length === 0) return null;

  const getTierBadge = (tier: string) => {
    const map: Record<string, { label: string; color: string }> = {
      essential: { label: "Essential", color: "var(--color-build)" },
      comfort: { label: "Comfort", color: "var(--color-travel)" },
      power: { label: "Power", color: "var(--color-warning)" },
    };
    return map[tier] ?? { label: tier, color: "var(--color-ink-faint)" };
  };

  const fmtWh = (wh: number) => (wh >= 1000 ? `${(wh / 1000).toFixed(1)}kWh` : `${Math.round(wh)}Wh`);

  return (
    <div className="rounded-2xl border overflow-hidden mb-5" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
      <button
        onClick={() => setExpanded((v) => !v)}
        className="w-full flex items-center justify-between px-4 py-3.5 text-left cursor-pointer hover:opacity-80"
      >
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: "color-mix(in srgb, var(--color-help) 10%, var(--color-surface))" }}>
            <i className="ri-bar-chart-grouped-line text-xs" style={{ color: "var(--color-help)" }} />
          </div>
          <span className="text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>What's using your power</span>
          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-help) 10%, var(--color-surface))", color: "var(--color-help)" }}>
            Top {top5.length} loads
          </span>
        </div>
        <i className={`${expanded ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} text-sm`} style={{ color: "var(--color-ink-faint)" }} />
      </button>

      {expanded && (
        <div className="px-4 pb-4 space-y-2" style={{ borderTop: "1px solid var(--color-border-light)" }}>
          <p className="text-[10px] leading-relaxed pt-3 mb-2" style={{ color: "var(--color-ink-muted)" }}>
            Your battery is sized for <strong>{fmtWh(totalDailyWh)}/day</strong> across {activeLoads.length} loads.
            The biggest energy consumers drive most of your battery capacity. Tap any load to understand its duty cycle and realistic usage.
          </p>

          {/* Bar chart */}
          <div className="space-y-1.5 mb-3">
            {top5.map((load) => {
              const pct = totalDailyWh > 0 ? (load.dailyWh / totalDailyWh) * 100 : 0;
              const tier = getTierBadge(load.tier);
              return (
                <div key={load.id} className="group">
                  <div className="flex items-center justify-between mb-0.5 px-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <i className={`${load.icon} text-[10px] flex-shrink-0`} style={{ color: "var(--color-ink-muted)" }} />
                      <span className="text-[10px] font-bold truncate" style={{ color: "var(--color-ink)" }}>{load.label}</span>
                      <span className="text-[8px] font-bold px-1 py-0.5 rounded flex-shrink-0" style={{ background: `${tier.color}12`, color: tier.color }}>
                        {tier.label}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <span className="text-[10px] font-bold" style={{ color: "var(--color-ink)" }}>{fmtWh(load.dailyWh)}/day</span>
                      <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>{Math.round(pct)}%</span>
                    </div>
                  </div>
                  <div className="h-1.5 rounded-full w-full overflow-hidden" style={{ background: "var(--color-surface-muted)" }}>
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${Math.max(pct, 3)}%`,
                        background: `linear-gradient(90deg, ${tier.color}CC, ${tier.color})`,
                      }}
                    />
                  </div>
                  <div className="flex items-center gap-2 mt-0.5 px-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <span className="text-[8px]" style={{ color: "var(--color-ink-faint)" }}>
                      {load.watts}W × {load.hours}h{load.dutyCycle != null && load.dutyCycle < 1 ? ` × ${Math.round(load.dutyCycle * 100)}% duty` : ""}
                    </span>
                    {load.realityNote && (
                      <span className="text-[8px] italic" style={{ color: "var(--color-ink-faint)" }}>
                        — {load.realityNote}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {loadsWithEnergy.length > 5 && (
            <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
              +{loadsWithEnergy.length - 5} more loads account for the remaining{" "}
              {fmtWh(loadsWithEnergy.slice(5).reduce((s, l) => s + l.dailyWh, 0))}/day
            </p>
          )}

          <div className="flex items-center gap-2 mt-2 px-3 py-2.5 rounded-xl" style={{ background: "color-mix(in srgb, var(--color-learn) 6%, var(--color-surface))", border: "1px solid color-mix(in srgb, var(--color-learn) 15%, var(--color-border))" }}>
            <i className="ri-edit-line text-xs flex-shrink-0" style={{ color: "var(--color-learn)" }} />
            <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
              <strong style={{ color: "var(--color-learn)" }}>Refine hours and wattage in Rig Hub</strong> — more accurate loads = more accurate battery sizing and trip forecasts.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}