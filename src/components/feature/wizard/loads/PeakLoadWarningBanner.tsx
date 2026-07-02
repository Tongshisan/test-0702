import { fmtHour } from "./utils";

export interface PeakContributor {
  id: string;
  label: string;
  watts: number;
  color?: string;
}

interface Props {
  peakLoad: number;
  peakHour: number | null;
  surgePeak: number | null;
  capacityWatts: number;
  contributors: PeakContributor[];
  className?: string;
}

/**
 * Shared peak-load warning banner.
 *
 * Extracted from WhatsPluggedInLoadsStep — used there and in LoadsHourlyTimeline
 * and /loads page summary. Shows when concurrent peak (or surge) exceeds capacity,
 * listing the top contributors so the user knows what to stagger.
 */
export default function PeakLoadWarningBanner({
  peakLoad,
  peakHour,
  surgePeak,
  capacityWatts,
  contributors,
  className = "",
}: Props) {
  const exceedsPeak = peakLoad > capacityWatts;
  const exceedsSurge = surgePeak != null && surgePeak > capacityWatts;

  if (!exceedsPeak && !exceedsSurge) return null;

  const peakContributors = contributors.slice(0, 3);
  const extraContributorCount = Math.max(0, contributors.length - 3);

  return (
    <div
      className={`rounded-xl p-3 flex items-start gap-3 ${className}`}
      style={{
        background: "color-mix(in srgb, var(--color-warning) 5%, var(--color-surface))",
        border: "1px solid color-mix(in srgb, var(--color-warning) 18%, var(--color-border))",
      }}
    >
      <div
        className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0"
        style={{
          background: "color-mix(in srgb, var(--color-warning) 12%, var(--color-surface))",
        }}
      >
        <i className="ri-flashlight-line text-sm" style={{ color: "var(--color-warning)" }} />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>
          Peak load: {peakLoad.toLocaleString()}W
          {peakHour != null && <> @ {fmtHour(peakHour)}</>}
          {exceedsSurge && (
            <span
              className="ml-1.5 text-[9px] font-bold px-1.5 py-0.5 rounded-full"
              style={{
                background: "color-mix(in srgb, #eab308 12%, var(--color-surface))",
                color: "#eab308",
              }}
            >
              Surge ~{surgePeak!.toLocaleString()}W
            </span>
          )}
        </p>
        <p className="text-[10px] mt-0.5 mb-1.5" style={{ color: "var(--color-ink-muted)" }}>
          {peakLoad > capacityWatts
            ? `Exceeds your ${capacityWatts.toLocaleString()}W capacity — consider staggering these loads`
            : `Surge exceeds ${capacityWatts.toLocaleString()}W — check inverter surge rating`}
        </p>
        <div className="flex flex-wrap gap-1.5">
          {peakContributors.map((b) => (
            <span
              key={b.id}
              className="text-[9px] font-bold px-2 py-0.5 rounded-full"
              style={{
                background: `${b.color ?? "#64748b"}15`,
                color: b.color ?? "#64748b",
              }}
            >
              {b.label} {b.watts}W
            </span>
          ))}
          {extraContributorCount > 0 && (
            <span
              className="text-[9px] font-bold px-2 py-0.5 rounded-full"
              style={{
                background: "var(--color-surface-muted)",
                color: "var(--color-ink-muted)",
              }}
            >
              +{extraContributorCount} more
            </span>
          )}
        </div>
      </div>
    </div>
  );
}