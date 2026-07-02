import { cm } from "../wizardUtils";

interface WizardResultQuickConfigProps {
  showContent: boolean;
  isGuest: boolean;
  rigName: string;
  voltage: number;
  onRigNameChange?: (name: string) => void;
}

export default function WizardResultQuickConfig({
  showContent,
  isGuest,
  rigName,
  voltage,
  onRigNameChange,
}: WizardResultQuickConfigProps) {
  return (
    <div
      className={`rounded-2xl p-4 mb-5 transition-all duration-700 ${showContent ? "metric-reveal metric-reveal-delay-1" : "opacity-0"}`}
      style={{
        background: "var(--color-card)",
        border: "1px solid var(--color-border)",
        boxShadow: "var(--shadow-sm)",
      }}
    >
      <div className="flex items-center gap-2 mb-3">
        <i className="ri-settings-3-line text-xs" style={{ color: "var(--color-ink-faint)" }} />
        <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>
          Quick Configuration
        </span>
        {isGuest && (
          <span className="ml-auto text-[9px] font-bold px-2 py-0.5 rounded-full" style={{ background: "rgba(200,134,10,0.08)", color: "#c8860a", border: "1px solid rgba(200,134,10,0.15)" }}>
            <i className="ri-lock-line mr-0.5" />Locked
          </span>
        )}
      </div>

      {isGuest ? (
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl p-3" style={{ background: "var(--color-surface)", border: "1px dashed var(--color-border)" }}>
            <p className="text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: "var(--color-ink-faint)" }}>Rig Name</p>
            <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{rigName || "My Rig"}</p>
          </div>
          <div className="rounded-xl p-3" style={{ background: "var(--color-surface)", border: "1px dashed var(--color-border)" }}>
            <p className="text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: "var(--color-ink-faint)" }}>System Voltage</p>
            <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{voltage}V</p>
          </div>
          <p className="col-span-2 text-[10px] mt-1" style={{ color: "var(--color-ink-faint)" }}>
            <i className="ri-information-line mr-0.5" />
            Create a free account to customise your rig name, voltage, and save everything.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider mb-1.5 block" style={{ color: "var(--color-ink-faint)" }}>
              Rig Name
            </label>
            <input
              type="text"
              value={rigName}
              onChange={(e) => onRigNameChange?.(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border text-sm outline-none transition-all"
              style={{
                borderColor: "var(--color-border)",
                background: "var(--color-surface)",
                color: "var(--color-ink)",
              }}
              onFocus={(e) => {
                e.currentTarget.style.borderColor = "var(--color-learn)";
                e.currentTarget.style.boxShadow = `0 0 0 3px ${cm("var(--color-learn)", 15, "transparent")}`;
              }}
              onBlur={(e) => {
                e.currentTarget.style.borderColor = "var(--color-border)";
                e.currentTarget.style.boxShadow = "none";
              }}
              maxLength={40}
              placeholder="My dream rig..."
            />
          </div>
          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider mb-1.5 block" style={{ color: "var(--color-ink-faint)" }}>
              System Voltage
            </label>
            <div
              className="flex items-center gap-2 px-3 py-2.5 rounded-xl border"
              style={{ background: "var(--color-surface)", borderColor: "var(--color-border)" }}
            >
              <i className="ri-flashlight-line text-sm" style={{ color: "var(--color-learn)" }} />
              <span className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{voltage}V</span>
              <span className="text-[10px] ml-auto" style={{ color: "var(--color-ink-faint)" }}>Set in Components step</span>
            </div>
            <p className="text-[10px] mt-1" style={{ color: "var(--color-ink-faint)" }}>
              {voltage === 12 ? "Widest component choice, most common" : "More efficient for larger rigs"}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}