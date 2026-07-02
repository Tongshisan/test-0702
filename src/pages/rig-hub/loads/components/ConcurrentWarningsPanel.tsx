import { LoadItem } from "@/pages/rig-hub/loads/data";
import { detectConcurrentWarnings, ConcurrentWarning } from "@/pages/rig-hub/loads/lib/concurrentWarnings";

interface Props {
  dcLoads: LoadItem[];
  acLoads: LoadItem[];
  inverterWatts: number | null;
  batteryMaxDischargeWatts: number | null;
  color: string;
}

export default function ConcurrentWarningsPanel({
  dcLoads,
  acLoads,
  inverterWatts,
  batteryMaxDischargeWatts,
  color,
}: Props) {
  const warnings = detectConcurrentWarnings(dcLoads, acLoads, inverterWatts, batteryMaxDischargeWatts);

  if (warnings.length === 0) return null;

  return (
    <div className="flex flex-col gap-2 mb-5">
      {warnings.map((w, i) => (
        <div
          key={i}
          className={`flex items-start gap-3 rounded-xl px-4 py-3 border ${
            w.severity === "critical"
              ? "bg-[color-mix(in_srgb,var(--color-danger)_5%,transparent)] border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]"
              : w.severity === "warning"
              ? "bg-[color-mix(in_srgb,var(--color-warning)_5%,transparent)] border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]"
              : "bg-[#f5f2ec] border-[#e8e3da]"
          }`}
        >
          <div className="w-5 h-5 flex items-center justify-center flex-shrink-0 mt-0.5">
            <i
              className={`${
                w.severity === "critical"
                  ? "ri-error-warning-line text-[var(--color-danger)]"
                  : w.severity === "warning"
                  ? "ri-alert-line text-[var(--color-warning)]"
                  : "ri-information-line text-[#a0b0a4]"
              } text-sm`}
            />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-semibold text-[#1c2b1e] mb-0.5">{w.title}</p>
            <p className="text-[11px] text-[#6b7c6e] leading-relaxed">{w.message}</p>
            {w.affectedLoads.length > 0 && (
              <div className="flex flex-wrap gap-1 mt-1.5">
                {w.affectedLoads.map((l, j) => (
                  <span key={j} className="text-[9px] font-semibold px-1.5 py-0.5 rounded-full bg-[#f0ece4] text-[#6b7c6e]">
                    {l}
                  </span>
                ))}
              </div>
            )}
          </div>
          <div className="flex flex-col items-end flex-shrink-0">
            <span className="text-xs font-bold text-[#1c2b1e]">
              {w.totalWatts >= 1000
                ? `${(w.totalWatts / 1000).toFixed(1)}kW`
                : `${w.totalWatts}W`}
            </span>
            <span className="text-[9px] text-[#a0b0a4]">peak draw</span>
          </div>
        </div>
      ))}
    </div>
  );
}
