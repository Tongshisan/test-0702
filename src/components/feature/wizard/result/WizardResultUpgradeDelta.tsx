import { cm } from "../wizardUtils";

interface WizardResultUpgradeDeltaProps {
  showContent: boolean;
  currentSetup: { batteryAh: number; solarW: number; inverterW: number | null };
  sizingResult: { batteryAh: number; solarW: number };
  displaySolarW: number;
  canonicalPeakW: number;
  voltage: number;
}

export default function WizardResultUpgradeDelta({
  showContent,
  currentSetup,
  sizingResult,
  displaySolarW,
  canonicalPeakW,
  voltage,
}: WizardResultUpgradeDeltaProps) {
  return (
    <div
      className={`rounded-2xl p-4 md:p-5 mb-5 transition-all duration-700 ${showContent ? "metric-reveal metric-reveal-delay-1" : "opacity-0"}`}
      style={{
        background: "var(--color-card)",
        border: "1px solid var(--color-border)",
        boxShadow: "var(--shadow-sm)",
      }}
    >
      <div className="flex items-center gap-2 mb-3">
        <i className="ri-arrow-up-circle-line text-sm" style={{ color: "var(--color-upgrade)" }} />
        <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>
          Upgrade gap analysis
        </span>
      </div>
      <div className="space-y-3">
        {/* Battery gap */}
        <div className="flex items-center gap-3 p-3 rounded-xl" style={{ background: "var(--color-surface-alt)", border: "1px solid var(--color-surface-border)" }}>
          <div className="w-10 h-10 flex items-center justify-center rounded-lg" style={{ background: cm("var(--color-learn)", 12) }}>
            <i className="ri-battery-line text-lg" style={{ color: "var(--color-learn)" }} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-bold" style={{ color: "var(--color-ink-muted)" }}>You have</span>
              <span className="text-sm font-black" style={{ color: "var(--color-ink)" }}>{currentSetup.batteryAh}Ah</span>
              <span className="text-xs" style={{ color: "var(--color-ink-faint)" }}>·</span>
              <span className="text-xs font-bold" style={{ color: "var(--color-ink-muted)" }}>Need</span>
              <span className="text-sm font-black" style={{ color: "var(--color-learn)" }}>{sizingResult.batteryAh}Ah</span>
            </div>
            {sizingResult.batteryAh > currentSetup.batteryAh ? (
              <p className="text-[11px] mt-0.5" style={{ color: "var(--color-warning)" }}>
                <i className="ri-error-warning-line mr-0.5" />
                Short by <strong>{sizingResult.batteryAh - currentSetup.batteryAh}Ah</strong> for your loads
              </p>
            ) : (
              <p className="text-[11px] mt-0.5" style={{ color: "var(--color-success)" }}>
                <i className="ri-check-line mr-0.5" />
                Your battery handles these loads
              </p>
            )}
          </div>
        </div>

        {/* Solar gap */}
        <div className="flex items-center gap-3 p-3 rounded-xl" style={{ background: "var(--color-surface-alt)", border: "1px solid var(--color-surface-border)" }}>
          <div className="w-10 h-10 flex items-center justify-center rounded-lg" style={{ background: cm("var(--color-build)", 12) }}>
            <i className="ri-sun-line text-lg" style={{ color: "var(--color-build)" }} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-bold" style={{ color: "var(--color-ink-muted)" }}>You have</span>
              <span className="text-sm font-black" style={{ color: "var(--color-ink)" }}>{currentSetup.solarW}W</span>
              <span className="text-xs" style={{ color: "var(--color-ink-faint)" }}>·</span>
              <span className="text-xs font-bold" style={{ color: "var(--color-ink-muted)" }}>Need</span>
              <span className="text-sm font-black" style={{ color: "var(--color-build)" }}>{displaySolarW}W</span>
            </div>
            {displaySolarW > currentSetup.solarW ? (
              <p className="text-[11px] mt-0.5" style={{ color: "var(--color-warning)" }}>
                <i className="ri-error-warning-line mr-0.5" />
                Short by <strong>{displaySolarW - currentSetup.solarW}W</strong> to stay off-grid
              </p>
            ) : (
              <p className="text-[11px] mt-0.5" style={{ color: "var(--color-success)" }}>
                <i className="ri-check-line mr-0.5" />
                Your panels replenish your loads
              </p>
            )}
          </div>
        </div>

        {/* Inverter gap */}
        {currentSetup.inverterW != null && (
          <div className="flex items-center gap-3 p-3 rounded-xl" style={{ background: "var(--color-surface-alt)", border: "1px solid var(--color-surface-border)" }}>
            <div className="w-10 h-10 flex items-center justify-center rounded-lg" style={{ background: cm("var(--color-warning)", 12) }}>
              <i className="ri-plug-line text-lg" style={{ color: "var(--color-warning)" }} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-bold" style={{ color: "var(--color-ink-muted)" }}>You have</span>
                <span className="text-sm font-black" style={{ color: "var(--color-ink)" }}>{currentSetup.inverterW}W</span>
                <span className="text-xs" style={{ color: "var(--color-ink-faint)" }}>·</span>
                <span className="text-xs font-bold" style={{ color: "var(--color-ink-muted)" }}>Peak load</span>
                <span className="text-sm font-black" style={{ color: "var(--color-warning)" }}>{canonicalPeakW}W</span>
              </div>
              {canonicalPeakW > currentSetup.inverterW ? (
                <p className="text-[11px] mt-0.5" style={{ color: "var(--color-danger)" }}>
                  <i className="ri-error-warning-line mr-0.5" />
                  Your inverter is undersized — this load will trip it
                </p>
              ) : (
                <p className="text-[11px] mt-0.5" style={{ color: "var(--color-success)" }}>
                  <i className="ri-check-line mr-0.5" />
                  Inverter handles your peak load
                </p>
              )}
            </div>
          </div>
        )}
      </div>
      <p className="text-[10px] mt-3" style={{ color: "var(--color-ink-faint)" }}>
        These are gaps, not prescriptions. When you save your rig, Load Planner refines these with cable sizing, fuse ratings, and the exact upgrade path for your gear.
      </p>
    </div>
  );
}