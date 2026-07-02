import type { QuickLoad } from "@/lib/rigTypeConfig";
import { cm } from "../wizardUtils";

interface WizardResultLoadGridProps {
  showContent: boolean;
  isGuest: boolean;
  activeLoads: QuickLoad[];
  selectedLoads: Set<string>;
  sizingResult: { dailyWh: number };
  getLoadImg: (id: string) => string;
}

export default function WizardResultLoadGrid({
  showContent,
  isGuest,
  activeLoads,
  selectedLoads,
  sizingResult,
  getLoadImg,
}: WizardResultLoadGridProps) {
  return (
    <div
      className={`rounded-2xl p-4 mb-5 transition-all duration-700 ${showContent ? "metric-reveal metric-reveal-delay-1" : "opacity-0"}`}
      style={{
        background: "var(--color-card)",
        border: "1px solid var(--color-border)",
        boxShadow: "var(--shadow-sm)",
      }}
    >
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <i className="ri-plug-2-line text-xs" style={{ color: "var(--color-learn)" }} />
          <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>
            Your Selected Loads ({selectedLoads.size})
          </span>
        </div>
        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: cm("var(--color-learn)", 10), color: "var(--color-learn)" }}>
          {sizingResult.dailyWh >= 1000 ? `${(sizingResult.dailyWh / 1000).toFixed(1)}kWh` : `${Math.round(sizingResult.dailyWh)}Wh`} / day
        </span>
      </div>

      {isGuest ? (
        <div className="flex items-center gap-2 flex-wrap">
          {activeLoads.slice(0, 5).map((load) => (
            <span
              key={load.id}
              className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-lg"
              style={{
                background: cm("var(--color-learn)", 5),
                border: `1px solid ${cm("var(--color-learn)", 12)}`,
                color: "var(--color-ink)",
              }}
            >
              <i className={`${load.icon ?? "ri-plug-line"} text-[10px]`} style={{ color: "var(--color-learn)" }} />
              {load.label}
            </span>
          ))}
          {activeLoads.length > 5 && (
            <span className="text-[11px] font-semibold text-[#a0b0a4]">+{activeLoads.length - 5} more</span>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
          {activeLoads.map((load) => {
            const lDailyWh = load.watts * load.hours * (load.dutyCycle ?? 1);
            return (
              <div
                key={load.id}
                className="flex items-center gap-2.5 p-2 rounded-xl"
                style={{
                  background: cm("var(--color-learn)", 5),
                  border: `1px solid ${cm("var(--color-learn)", 12)}`,
                }}
              >
                <div className="w-10 h-10 rounded-lg overflow-hidden flex-shrink-0">
                  <img src={getLoadImg(load.id)} alt={load.label} className="w-full h-full object-cover" loading="lazy" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold truncate" style={{ color: "var(--color-ink)" }}>{load.label}</p>
                  <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                    {lDailyWh >= 1000 ? `${(lDailyWh / 1000).toFixed(1)}kWh` : `${Math.round(lDailyWh)}Wh`} · {load.watts}W
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <p className="text-[10px] mt-3" style={{ color: "var(--color-ink-faint)" }}>
        These are the loads we sized your battery and solar array for.{" "}
        {isGuest ? "Save your rig to edit these loads anytime." : "Change any load above and the whole system recalculates."}
      </p>
    </div>
  );
}