import { ChargingOption } from "@/components/setup/data";

// ── Supplemental charging IDs that gate wizard steps ─────────────────────────
// These map to wizard step IDs so the wizard knows which steps to show/skip
const SUPPLEMENTAL_MAP: Record<string, { wizardStep: string; label: string; icon: string }> = {
  "b2b":        { wizardStep: "dcdc",       label: "DC-DC / Alternator",  icon: "ri-car-line" },
  "shore":      { wizardStep: "ac-charging", label: "AC Shore Power",      icon: "ri-plug-2-line" },
  "generator":  { wizardStep: "generator",  label: "Generator",           icon: "ri-gas-station-line" },
  "portable":   { wizardStep: "panels",     label: "Portable Solar",      icon: "ri-briefcase-line" },
  "solar-blanket": { wizardStep: "panels",  label: "Solar Blanket",       icon: "ri-briefcase-line" },
  "inverter-charger": { wizardStep: "ac-charging", label: "AC Charging",  icon: "ri-plug-2-line" },
};

// Charging options that are "always on" / primary (not supplemental)
const PRIMARY_IDS = new Set(["solar-roof", "solar-fixed", "solar-canopy", "solar-bimini", "alternator"]);

interface Props {
  options: ChargingOption[];
  selected: string[];
  onChange: (ids: string[]) => void;
  color: string;
}

export default function ChargingSelector({ options, selected, onChange, color }: Props) {
  const toggle = (id: string) => {
    if (selected.includes(id)) {
      onChange(selected.filter((s) => s !== id));
    } else {
      onChange([...selected, id]);
    }
  };

  // Split into primary and supplemental
  const primaryOptions = options.filter((o) => PRIMARY_IDS.has(o.id));
  const supplementalOptions = options.filter((o) => !PRIMARY_IDS.has(o.id));

  // Which wizard steps will be enabled based on current selection
  const enabledSteps = selected
    .map((id) => SUPPLEMENTAL_MAP[id])
    .filter(Boolean)
    .map((m) => m!.wizardStep);
  const uniqueEnabledSteps = [...new Set(enabledSteps)];

  const renderOption = (opt: ChargingOption, isSupplemental: boolean) => {
    const isComingSoon = opt.id === "wind" || opt.id === "hydro" || opt.id === "hydro-tow";
    const isSelected = !isComingSoon && selected.includes(opt.id);
    const stepInfo = SUPPLEMENTAL_MAP[opt.id];

    return (
      <div
        key={opt.id}
        onClick={() => !isComingSoon && toggle(opt.id)}
        className={`text-left rounded-xl p-4 flex items-start gap-4 border transition-all ${
          isComingSoon
            ? "bg-[#141414] border-white/5 opacity-60 cursor-not-allowed"
            : isSelected
            ? "cursor-pointer"
            : "bg-[#1a1a1a] border-white/8 hover:border-white/20 cursor-pointer"
        }`}
        style={isSelected ? {
          backgroundColor: `${color}12`,
          borderColor: `${color}60`,
        } : {}}
      >
        <div
          className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0 transition-all"
          style={{
            backgroundColor: isComingSoon ? "rgba(255,255,255,0.03)" : isSelected ? `${color}25` : "rgba(255,255,255,0.05)",
          }}
        >
          <i
            className={`${opt.icon} text-base`}
            style={{ color: isComingSoon ? "rgba(255,255,255,0.15)" : isSelected ? color : "rgba(255,255,255,0.3)" }}
          />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <p className={`text-sm font-semibold ${isComingSoon ? "text-white/40" : "text-white"}`}>{opt.label}</p>
            {isComingSoon ? (
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-white/8 text-white/30 border border-white/10">
                Coming Soon
              </span>
            ) : opt.common ? (
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full" style={{ backgroundColor: `${color}20`, color }}>
                Common
              </span>
            ) : (
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-white/5 text-white/30">
                Optional
              </span>
            )}
            {/* Wizard step badge for supplemental options */}
            {isSupplemental && stepInfo && isSelected && (
              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-[color-mix(in_srgb,var(--color-success)_15%,transparent)] border border-[color-mix(in_srgb,var(--color-success)_25%,transparent)] text-[color-mix(in_srgb,var(--color-success)_80%,transparent)] flex items-center gap-1">
                <i className="ri-check-line text-[8px]" />
                Wizard step enabled
              </span>
            )}
            {isSupplemental && stepInfo && !isSelected && !isComingSoon && (
              <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-white/5 border border-white/8 text-white/25 flex items-center gap-1">
                <i className="ri-skip-forward-line text-[8px]" />
                Wizard step skipped
              </span>
            )}
          </div>
          <p className={`text-xs leading-relaxed ${isComingSoon ? "text-white/25" : "text-white/45"}`}>{opt.desc}</p>
        </div>
        {!isComingSoon && (
          <div
            className="w-5 h-5 flex items-center justify-center rounded-full flex-shrink-0 mt-0.5 border transition-all"
            style={isSelected ? { backgroundColor: color, borderColor: color } : { borderColor: "rgba(255,255,255,0.2)" }}
          >
            {isSelected && <i className="ri-check-line text-white text-xs" />}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="mb-10">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-bold text-white flex items-center gap-2">
          <div className="w-6 h-6 flex items-center justify-center rounded-lg" style={{ backgroundColor: `${color}20` }}>
            <i className="ri-plug-line text-sm" style={{ color }} />
          </div>
          Charging Options
        </h3>
        <span className="text-xs text-white/30">Select all that apply to your setup</span>
      </div>

      {/* Primary charging sources */}
      {primaryOptions.length > 0 && (
        <div className="mb-5">
          <div className="flex items-center gap-2 mb-3">
            <div className="w-4 h-4 flex items-center justify-center rounded-md bg-yellow-500/15 flex-shrink-0">
              <i className="ri-sun-line text-yellow-400 text-[10px]" />
            </div>
            <p className="text-xs font-bold text-white/50 uppercase tracking-widest">Primary — always contributing</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {primaryOptions.map((opt) => renderOption(opt, false))}
          </div>
        </div>
      )}

      {/* Supplemental charging sources */}
      {supplementalOptions.length > 0 && (
        <div>
          <div className="flex items-center gap-2 mb-3">
            <div className="w-4 h-4 flex items-center justify-center rounded-md bg-white/8 flex-shrink-0">
              <i className="ri-add-circle-line text-white/40 text-[10px]" />
            </div>
            <p className="text-xs font-bold text-white/50 uppercase tracking-widest">Backup hardware — installed on your build</p>
            <span className="text-[9px] text-white/25 bg-white/5 border border-white/8 rounded-full px-2 py-0.5">
              Gates wizard steps
            </span>
          </div>
          <div className="flex items-start gap-2 bg-white/3 border border-white/8 rounded-lg px-3 py-2.5 mb-3">
            <i className="ri-information-line text-white/25 text-xs mt-0.5 flex-shrink-0" />
            <p className="text-[10px] text-white/35 leading-relaxed">
              These are <strong className="text-white/50">hardware capabilities</strong> installed on your build — not sizing inputs. Your system is sized to be solar-self-sufficient. Shore power and alternator charging are backup options for when solar can&apos;t deliver. Whether a specific location <em>has</em> shore power is set in your Location profiles.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-3">
            {supplementalOptions.map((opt) => renderOption(opt, true))}
          </div>

          {/* Wizard step summary */}
          {supplementalOptions.some((o) => SUPPLEMENTAL_MAP[o.id]) && (
            <div className="bg-white/3 border border-white/8 rounded-xl px-4 py-3">
              <div className="flex items-start gap-2.5">
                <div className="w-5 h-5 flex items-center justify-center rounded-md bg-white/8 flex-shrink-0 mt-0.5">
                  <i className="ri-stack-line text-white/40 text-xs" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[10px] font-bold text-white/40 mb-1.5">Component Wizard steps based on your selection:</p>
                  <div className="flex flex-wrap gap-1.5">
                    {supplementalOptions
                      .filter((o) => SUPPLEMENTAL_MAP[o.id] && o.id !== "wind" && o.id !== "hydro" && o.id !== "hydro-tow")
                      .map((opt) => {
                        const stepInfo = SUPPLEMENTAL_MAP[opt.id];
                        if (!stepInfo) return null;
                        const isEnabled = selected.includes(opt.id);
                        return (
                          <span
                            key={opt.id}
                            className={`text-[9px] font-bold px-2 py-1 rounded-full border flex items-center gap-1 ${
                              isEnabled
                                ? "bg-[color-mix(in_srgb,var(--color-success)_12%,transparent)] border-[color-mix(in_srgb,var(--color-success)_25%,transparent)] text-[color-mix(in_srgb,var(--color-success)_80%,transparent)]"
                                : "bg-white/4 border-white/8 text-white/20 line-through"
                            }`}
                          >
                            <i className={`${stepInfo.icon} text-[8px]`} />
                            {stepInfo.label}
                          </span>
                        );
                      })}
                    {uniqueEnabledSteps.length === 0 && (
                      <span className="text-[9px] text-white/20 italic">No supplemental steps enabled — select options above</span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Fallback: no split (all options in one grid) */}
      {primaryOptions.length === 0 && supplementalOptions.length === 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {options.map((opt) => renderOption(opt, false))}
        </div>
      )}

      {selected.length === 0 && (
        <p className="text-xs text-white/25 mt-3 text-center">
          Select at least one charging source — every system needs a way to charge the battery.
        </p>
      )}
    </div>
  );
}
