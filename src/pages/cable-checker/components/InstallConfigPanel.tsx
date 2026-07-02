import { INSTALL_METHODS, INSULATION_TYPES, type InstallMethod, type InsulationType } from "@/pages/cable-checker/cableData";

interface InstallConfigPanelProps {
  installMethods: InstallMethod[];
  insulationType: InsulationType;
  onInstallChange: (methods: InstallMethod[]) => void;
  onInsulationChange: (i: InsulationType) => void;
}

export default function InstallConfigPanel({
  installMethods,
  insulationType,
  onInstallChange,
  onInsulationChange,
}: InstallConfigPanelProps) {
  const activeInsulation = INSULATION_TYPES.find((i) => i.id === insulationType)!;
  const isDefault = installMethods.length === 0 && insulationType === "xlpe";

  // Compute combined derating
  let combinedDerating = 1.0;
  const activeLabels: string[] = [];
  for (const mId of installMethods) {
    const method = INSTALL_METHODS.find((m) => m.id === mId);
    if (method) {
      combinedDerating *= method.deratingFactor;
      activeLabels.push(method.shortLabel);
    }
  }

  return (
    <div className="rounded-2xl p-4 mb-4 border" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
      <div className="flex items-center justify-between mb-3">
        <div>
          <p className="text-[9px] uppercase tracking-widest font-bold mb-0.5" style={{ color: "var(--color-ink-faint)" }}>Installation Configuration</p>
          <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
            Select all conditions that apply. Derating factors stack — bundled in conduit is stricter than either alone.
          </p>
        </div>
        <span className="text-[9px] bg-[color-mix(in_srgb,var(--color-warning)_20%,transparent)] text-[var(--color-warning)] border border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)] px-2 py-1 rounded-full font-bold whitespace-nowrap flex-shrink-0 ml-3">
          Affects result
        </span>
      </div>

      {/* Installation methods — checkboxes */}
      <div className="mb-4">
        <p className="text-[9px] font-bold uppercase tracking-widest mb-2" style={{ color: "var(--color-ink-faint)" }}>How will the cable be installed? (select all that apply)</p>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
          {INSTALL_METHODS.map((method) => {
            const isActive = installMethods.includes(method.id);
            const toggle = () => {
              onInstallChange(
                isActive
                  ? installMethods.filter((m) => m !== method.id)
                  : [...installMethods, method.id],
              );
            };
            return (
              <button
                key={method.id}
                onClick={toggle}
                className={`relative text-left p-3 rounded-xl border transition-all cursor-pointer ${
                  isActive
                    ? "bg-[var(--color-warning)]/8 border-[var(--color-warning)]/30"
                    : "bg-[var(--color-surface)] border-[var(--color-surface-border)] hover:border-stone-300"
                }`}
              >
                <div className="flex items-center gap-1.5 mb-1.5">
                  <div className={`w-5 h-5 flex items-center justify-center rounded-lg flex-shrink-0 ${isActive ? "bg-[var(--color-warning)]/10" : "bg-[var(--color-surface-subtle)]"}`}>
                    <i className={`${method.icon} text-[10px] ${isActive ? "text-[var(--color-warning)]" : "text-[var(--color-ink-muted)]"}`} />
                  </div>
                  {isActive && <i className="ri-check-line text-[var(--color-warning)] text-[10px] ml-auto" />}
                </div>
                <p className={`text-[10px] font-bold leading-tight ${isActive ? "text-[var(--color-warning)]" : "text-[var(--color-ink-primary)]"}`}>
                  {method.shortLabel}
                </p>
                <p className={`text-[9px] font-bold mt-0.5 ${
                  method.deratingFactor < 0.65 ? "text-[var(--color-danger)]" :
                  method.deratingFactor < 0.85 ? "text-[var(--color-warning)]" :
                  "text-[var(--color-success)]"
                }`}>
                  {method.deratingFactor === 1.0 ? "No derating" : `×${method.deratingFactor} capacity`}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Insulation type */}
      <div>
        <p className="text-[9px] font-bold uppercase tracking-widest mb-2" style={{ color: "var(--color-ink-faint)" }}>Cable insulation type</p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {INSULATION_TYPES.map((ins) => {
            const isActive = insulationType === ins.id;
            return (
              <button
                key={ins.id}
                onClick={() => onInsulationChange(ins.id)}
                className={`relative text-left p-3 rounded-xl border transition-all cursor-pointer ${
                  isActive
                    ? "bg-[color-mix(in_srgb,var(--color-success)_6%,transparent)] border-[color-mix(in_srgb,var(--color-success)_20%,transparent)]"
                    : "bg-[var(--color-surface)] border-[var(--color-surface-border)] hover:border-stone-300"
                }`}
              >
                {ins.isRecommended && !isActive && (
                  <span className="absolute -top-1.5 -right-1.5 text-[8px] bg-[color-mix(in_srgb,var(--color-success)_30%,transparent)] text-[var(--color-card)] px-1.5 py-0.5 rounded-full font-bold leading-none whitespace-nowrap">
                    Recommended
                  </span>
                )}
                <div className="flex items-center justify-between mb-1">
                  <p className={`text-[10px] font-bold ${isActive ? "text-[var(--color-success)]" : "text-[var(--color-ink-primary)]"}`}>{ins.label}</p>
                  {isActive && <i className="ri-check-line text-[var(--color-success)] text-[10px]" />}
                </div>
                <p className="text-[9px] text-[var(--color-ink-muted)]">{ins.tempRating}</p>
                <p className="text-[9px] text-[var(--color-ink-muted)] mt-1 leading-snug">{ins.bestFor}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active config summary */}
      <div className="mt-3 flex items-center gap-2 flex-wrap">
        <span className="text-[9px] font-semibold uppercase tracking-widest" style={{ color: "var(--color-ink-faint)" }}>Active:</span>
        {activeLabels.map((label) => (
          <span key={label} className="text-[10px] bg-[var(--color-warning)]/10 text-[var(--color-warning)] border border-[var(--color-warning)]/20 px-2.5 py-1 rounded-full font-semibold">
            {label}
          </span>
        ))}
        <span className="text-[10px] bg-[var(--color-warning)]/10 text-[var(--color-warning)] border border-[var(--color-warning)]/20 px-2.5 py-1 rounded-full font-semibold">
          Combined ×{combinedDerating.toFixed(2)}
        </span>
        <span className="text-[10px] bg-[color-mix(in_srgb,var(--color-success)_20%,transparent)] text-[var(--color-success)] border border-[color-mix(in_srgb,var(--color-success)_20%,transparent)] px-2.5 py-1 rounded-full font-semibold">
          {activeInsulation.label} {activeInsulation.tempRating}
        </span>
        {!isDefault ? (
          <button
            onClick={() => { onInstallChange([]); onInsulationChange("xlpe"); }}
            className="text-[9px] text-[var(--color-ink-muted)] hover:text-stone-600 underline cursor-pointer transition-colors"
          >
            Reset to defaults
          </button>
        ) : (
          <span className="text-[9px] text-[var(--color-ink-muted)] italic">Recommended defaults for most van/RV builds. Edit above for your setup.</span>
        )}
      </div>
    </div>
  );
}