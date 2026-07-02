/**
 * CouplingWarnings — Cross-system sanity checks
 *
 * These aren't per-subsystem — they're system-wide interconnection issues:
 * - Battery says CHECK because chemistry missing → SoC curve, charging profile all break
 * - Solar mount type missing → tilt derating can't calculate
 * - DC-DC present but no alternator size → charging rate estimates are fiction
 * - Location seasons missing → solar forecasts guess
 */

interface CouplingWarning {
  id: string;
  severity: "critical" | "warning" | "info";
  title: string;
  message: string;
  affectedSystems: string[];
}

interface Props {
  system: {
    existingComponents: {
      battery?: { chemistry?: string; voltageV?: number } | null;
      panels?: { mountType?: string } | null;
      dcdc?: { outputA?: number } | null;
    };
    alternator?: { hasAlternator?: boolean; alternatorAmps?: number } | null;
  };
  locationProfile: {
    selectedSeasons?: string[];
    avgSunHours?: number;
  } | null;
}

export default function CouplingWarnings({ system, locationProfile }: Props) {
  const warnings: CouplingWarning[] = [];
  const ec = system.existingComponents;

  // Battery chemistry missing → affects SoC curve, charging profile, temp derating
  if (ec.battery && !ec.battery.chemistry) {
    warnings.push({
      id: "batt-chem-missing",
      severity: "warning",
      title: "Battery chemistry not set",
      message: "State-of-charge curves, charging profiles, and temperature derating all depend on chemistry. Autonomy estimates may be wrong.",
      affectedSystems: ["Battery", "Charging", "Monitoring"],
    });
  }

  // Battery voltage vs system voltage mismatch
  if (ec.battery?.voltageV && ec.battery.voltageV !== 12 && ec.battery.voltageV !== 24 && ec.battery.voltageV !== 48) {
    warnings.push({
      id: "batt-volt-odd",
      severity: "critical",
      title: "Battery voltage mismatch",
      message: `Battery voltage (${ec.battery.voltageV}V) is non-standard. Verify your system voltage matches the battery bank configuration.`,
      affectedSystems: ["Battery", "Inverter", "Charging"],
    });
  }

  // Solar mount type missing → tilt calculations broken
  if (ec.panels && !ec.panels.mountType) {
    warnings.push({
      id: "solar-mount-missing",
      severity: "warning",
      title: "Solar mount type not set",
      message: "Tilt angle and derating calculations assume flat roof. Your actual output may differ significantly.",
      affectedSystems: ["Solar", "Location"],
    });
  }

  // DC-DC present but no alternator size — also check atomicInventory dcdcChargers
  const dcdcPresentViaAtomic = (() => {
    const aiRaw = (system as Record<string, unknown> & { atomicInventory?: Record<string, unknown> }).atomicInventory;
    if (!aiRaw) return false;
    const dcdcArr = aiRaw.dcdcChargers as unknown[] | undefined;
    return !!(dcdcArr && dcdcArr.length > 0);
  })();
  const hasAltForDcdc = !!(system.alternator?.hasAlternator || dcdcPresentViaAtomic);
  if ((ec.dcdc || dcdcPresentViaAtomic) && hasAltForDcdc && !system.alternator?.alternatorAmps) {
    warnings.push({
      id: "dcdc-no-alternator",
      severity: "warning",
      title: "DC-DC charger without alternator size",
      message: "Charging rate estimates are based on a guessed alternator size. Enter your alternator rating for accurate charging forecasts.",
      affectedSystems: ["DC-DC", "Battery", "Charging"],
    });
  }

  // Location seasons missing → solar forecasts guess
  if (locationProfile && (!locationProfile.selectedSeasons || locationProfile.selectedSeasons.length === 0)) {
    warnings.push({
      id: "loc-seasons-missing",
      severity: "warning",
      title: "Location seasons not selected",
      message: "Solar forecasts and autonomy calculations assume year-round averages. Select your camping seasons for accurate seasonal analysis.",
      affectedSystems: ["Location", "Solar", "Battery"],
    });
  }

  // Location sun hours missing
  if (locationProfile && !locationProfile.avgSunHours) {
    warnings.push({
      id: "loc-sun-missing",
      severity: "critical",
      title: "Location sun hours unknown",
      message: "Without sun hours, solar coverage calculations are pure guesswork. Add your location's average peak sun hours.",
      affectedSystems: ["Location", "Solar", "Battery"],
    });
  }

  if (warnings.length === 0) return null;

  const sevColor = {
    critical: "#b84020",
    warning: "#b87d1a",
    info: "#0891b2",
  };

  const sevBg = {
    critical: "rgba(184,64,32,0.06)",
    warning: "rgba(184,125,26,0.06)",
    info: "rgba(8,145,178,0.05)",
  };

  return (
    <div className="rounded-2xl border overflow-hidden" style={{ background: "#ffffff", borderColor: "#e8e5df" }}>
      <div className="px-4 py-2.5 border-b flex items-center gap-2" style={{ borderColor: "#e8e5df", background: "#f8f7f4" }}>
        <i className="ri-link-unlink-m text-xs" style={{ color: "#b87d1a" }} />
        <span className="text-[10px] font-black uppercase tracking-wider" style={{ color: "#9e9e9e" }}>
          Cross-System Checks
        </span>
        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full ml-auto" style={{ background: "rgba(184,125,26,0.08)", color: "#b87d1a" }}>
          {warnings.length} issue{warnings.length > 1 ? "s" : ""}
        </span>
      </div>
      {warnings.map((w) => (
        <div
          key={w.id}
          className="flex items-start gap-3 px-4 py-3 border-b"
          style={{ borderColor: `${sevColor[w.severity]}10`, background: sevBg[w.severity] }}
        >
          <div
            className="w-5 h-5 flex items-center justify-center rounded flex-shrink-0 mt-0.5"
            style={{ background: `${sevColor[w.severity]}12` }}
          >
            <i className="ri-alert-line text-[10px]" style={{ color: sevColor[w.severity] }} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-semibold" style={{ color: "#1c1c1c" }}>{w.title}</p>
            <p className="text-[11px] leading-relaxed mt-0.5" style={{ color: "#6e6e6e" }}>{w.message}</p>
            <div className="flex items-center gap-1.5 mt-2 flex-wrap">
              {w.affectedSystems.map((sys) => (
                <span
                  key={sys}
                  className="text-[8px] font-bold px-1.5 py-0.5 rounded"
                  style={{ background: `${sevColor[w.severity]}10`, color: sevColor[w.severity] }}
                >
                  {sys}
                </span>
              ))}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}