/**
 * LocationCard — Reveals when region is selected
 * Shows: community member stats and sun hours for the region.
 *
 * Seasonal notes and worst-case PSH badges are NOT shown here —
 * location is step 2, seasons come later in the wizard.
 * Those sizing cards belong on the Components step.
 */

import { useMemo } from "react";
import { getCommunityAverageForRegion } from "@/mocks/communityAutonomy";

interface RegionPreset {
  id: string;
  label: string;
  country: string;
  countryLabel: string;
  lat: number;
  lon: number;
  sunHours: number;
}

interface LocationCardProps {
  region: RegionPreset;
  systemType: string;
  /** Kept for API compatibility — not used in this component */
  selectedSeasons?: string[];
  /** Kept for API compatibility — not used in this component */
  worstCasePsh?: number | null;
}

export default function LocationCard({ region, systemType }: LocationCardProps) {
  const communityAvg = useMemo(() => {
    return getCommunityAverageForRegion(region.id, systemType);
  }, [region.id, systemType]);

  return (
    <div
      className="rounded-2xl p-4 mb-5 transition-all duration-500 metric-reveal"
      style={{
        background: "var(--color-card)",
        border: "1px solid var(--color-border)",
        boxShadow: "var(--shadow-sm)",
      }}
    >
      {/* Top row: sun hours + region */}
      <div className="flex items-start gap-3 mb-3">
        <div
          className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0"
          style={{ background: "color-mix(in srgb, var(--color-build) 8%, var(--color-surface))" }}
        >
          <i className="ri-sun-line text-sm" style={{ color: "var(--color-build)" }} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>
            {region.label}
          </p>
          <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
            <i className="ri-map-pin-line mr-0.5" />
            {region.countryLabel} · {region.lat.toFixed(1)}°{region.lat >= 0 ? "N" : "S"}
          </p>
        </div>
        <div className="text-right flex-shrink-0">
          <span className="text-lg font-black" style={{ color: "var(--color-build)" }}>
            {region.sunHours}h
          </span>
          <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
            sun / day
          </p>
        </div>
      </div>

      {/* Community member stats */}
      {communityAvg && (
        <div
          className="rounded-xl p-3"
          style={{
            background: "var(--color-surface-alt)",
            border: "1px solid var(--color-surface-border)",
          }}
        >
          <p className="text-[10px] font-bold uppercase tracking-wider mb-2" style={{ color: "var(--color-ink-faint)" }}>
            <i className="ri-group-line mr-1" />
            {communityAvg?.rigTypeLabel ?? "Community"} in {region.label}
            <span className="ml-1.5 opacity-60">(sample data)</span>
          </p>
          <div className="grid grid-cols-3 gap-2">
            <div className="text-center">
              <span className="text-sm font-black block" style={{ color: "var(--color-ink)" }}>
                {communityAvg.sampleSize}
              </span>
              <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>rigs sized</span>
            </div>
            <div className="text-center">
              <span className="text-sm font-black block" style={{ color: "var(--color-ink)" }}>
                {communityAvg.avgBatteryAh}Ah
              </span>
              <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>avg battery</span>
            </div>
            <div className="text-center">
              <span className="text-sm font-black block" style={{ color: "var(--color-ink)" }}>
                {communityAvg.avgSolarW}W
              </span>
              <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>avg solar</span>
            </div>
          </div>

          {/* Battery chemistry + voltage row */}
          <div
            className="mt-2.5 rounded-lg p-2.5 flex items-center justify-between"
            style={{
              background: "color-mix(in srgb, var(--color-learn) 5%, var(--color-surface))",
              border: "1px solid color-mix(in srgb, var(--color-learn) 12%, var(--color-border))",
            }}
          >
            <div className="flex items-center gap-2">
              <div
                className="w-6 h-6 flex items-center justify-center rounded-md flex-shrink-0"
                style={{ background: "color-mix(in srgb, var(--color-learn) 10%, var(--color-surface))" }}
              >
                <i className="ri-battery-2-charge-line text-[10px]" style={{ color: "var(--color-learn)" }} />
              </div>
              <span className="text-[11px] font-semibold" style={{ color: "var(--color-ink-muted)" }}>
                Most run <strong style={{ color: "var(--color-ink)" }}>{communityAvg.batteryChemistry}</strong> @{" "}
                <strong style={{ color: "var(--color-ink)" }}>{communityAvg.systemVoltage}V</strong>
              </span>
            </div>
            <span
              className="text-[9px] font-bold px-1.5 py-0.5 rounded-full flex-shrink-0"
              style={{ background: "var(--color-learn)", color: "#fff" }}
            >
              {Math.round((communityAvg.avgBatteryAh * communityAvg.systemVoltage) / 1000 * 10) / 10}kWh
            </span>
          </div>

          <div className="mt-2">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[9px] font-bold" style={{ color: "var(--color-ink-faint)" }}>
                Avg autonomy
              </span>
              <span className="text-[9px] font-bold" style={{ color: "var(--color-learn)" }}>
                {communityAvg.avgAutonomyDays} days
              </span>
            </div>
            <div className="w-full h-1.5 rounded-full overflow-hidden" style={{ background: "var(--color-surface-border)" }}>
              <div
                className="h-full rounded-full transition-all duration-700"
                style={{
                  width: `${Math.min(100, (communityAvg.avgAutonomyDays / 5) * 100)}%`,
                  background: "var(--color-learn)",
                }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}