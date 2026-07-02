import { cm } from "../wizardUtils";

interface WizardResultProfileNudgeProps {
  showContent: boolean;
}

export default function WizardResultProfileNudge({ showContent }: WizardResultProfileNudgeProps) {
  return (
    <div
      className={`rounded-2xl p-4 mb-5 transition-all duration-700 ${showContent ? "metric-reveal metric-reveal-delay-3" : "opacity-0"}`}
      style={{
        background: cm("var(--color-learn)", 5),
        border: `1px solid ${cm("var(--color-learn)", 15)}`,
      }}
    >
      <div className="flex items-start gap-3">
        <div className="w-9 h-9 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: cm("var(--color-learn)", 10) }}>
          <i className="ri-user-settings-line text-sm" style={{ color: "var(--color-learn)" }} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-bold mb-1" style={{ color: "var(--color-ink)" }}>
            Want more accurate recommendations?
          </p>
          <p className="text-[11px] leading-relaxed mb-2" style={{ color: "var(--color-ink-muted)" }}>
            Add your rig status, knowledge level, and brand preferences to unlock personalised component rankings, tailored learn content, and smarter Watt responses.
          </p>
          <div className="flex items-center gap-1.5 flex-wrap">
            {["Rig Status", "Knowledge Level", "Brand Preferences"].map((item) => (
              <span key={item} className="text-[9px] font-bold px-2 py-0.5 rounded-full" style={{ background: cm("var(--color-learn)", 8), color: "var(--color-learn)" }}>
                {item}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}