import { useState, useEffect } from "react";
import { checkSolarCapacity } from "@/lib/solarCapacity";
import { cm } from "../wizardUtils";

interface SolarRealityBannerProps {
  sizingResult: { solarW: number; dailyWh: number; sunHours: number };
  systemType: string;
}

export default function SolarRealityBanner({ sizingResult, systemType }: SolarRealityBannerProps) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setVisible(true), 400);
    return () => clearTimeout(t);
  }, []);

  const capacityCheck = checkSolarCapacity(systemType, sizingResult.solarW);
  if (capacityCheck.fits) return null;

  return (
    <div
      className={`rounded-2xl p-4 mb-5 transition-all duration-700 ${visible ? "metric-reveal" : "opacity-0"}`}
      style={{
        background: cm("var(--color-warning)", 6),
        border: `1px solid ${cm("var(--color-warning)", 20)}`,
      }}
    >
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "#f9731615" }}>
          <i className="ri-alert-line text-lg" style={{ color: "var(--color-warning)" }} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-bold mb-1" style={{ color: "var(--color-warning)" }}>
            Reality check: Your {systemType} can&apos;t fit {sizingResult.solarW}W of solar
          </p>
          <p className="text-[11px] leading-relaxed mb-2" style={{ color: "var(--color-ink-muted)" }}>
            Most {systemType}s max out at {capacityCheck.cappedSolarW}W on the roof.
            {" "}{capacityCheck.capReason}
            {" "}We&apos;ve capped your recommendation, but you&apos;ll need additional charging sources to make up the {capacityCheck.overByW}W gap.
          </p>
          <div className="flex items-center gap-2 flex-wrap">
            {capacityCheck.altCharging.slice(0, 2).map((alt) => (
              <span
                key={alt.source}
                className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-1 rounded-lg"
                style={{ background: `${alt.color}12`, color: alt.color, border: `1px solid ${alt.color}25` }}
              >
                <i className={`${alt.icon}`} />
                {alt.source}
              </span>
            ))}
            {capacityCheck.altCharging.length > 2 && (
              <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                +{capacityCheck.altCharging.length - 2} more
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}