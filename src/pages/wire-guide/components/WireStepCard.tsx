import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import WireStepPhotoJournal from "./WireStepPhotoJournal";

interface WireStep {
  id: string;
  phase: string;
  label: string;
  description: string;
  details: string[];
  safetyNotes: string[];
  tools: string[];
  checks: string[];
  accentColor: string;
  estimatedTime: string;
  difficulty: "easy" | "medium" | "hard";
}

interface Props {
  step: WireStep;
  index: number;
  isCompleted: boolean;
  isActive: boolean;
  onToggle: () => void;
  onExpand: () => void;
  systemId?: string | null;
}

export default function WireStepCard({ step, index, isCompleted, isActive, onToggle, onExpand, systemId }: Props) {
  const [isExpanded, setIsExpanded] = useState(false);
  const { user } = useAuth();
  const { showToast } = useToast();

  const difficultyConfig = {
    easy: { color: "var(--color-success)", label: "Easy", bg: "color-mix(in srgb, var(--color-success) 8%, transparent)" },
    medium: { color: "var(--color-warning)", label: "Medium", bg: "color-mix(in srgb, var(--color-warning) 8%, transparent)" },
    hard: { color: "var(--color-danger)", label: "Advanced", bg: "color-mix(in srgb, var(--color-danger) 8%, transparent)" },
  };

  const diff = difficultyConfig[step.difficulty];

  const handleAskWatt = () => {
    if (!user) {
      showToast("Sign in to ask Watt", "info");
      return;
    }
    // Open Watt in a new context with this step
    const event = new CustomEvent("open-watt", {
      detail: {
        prefill: `I'm on Wire Guide Step ${index + 1} (${step.label}). What should I watch out for?`,
        context: `wire-guide-step-${step.id}`,
      },
    });
    window.dispatchEvent(event);
    showToast("Watt is ready — ask about this step", "success");
  };

  return (
    <div
      className="rounded-2xl border overflow-hidden transition-all duration-300"
      style={{
        background: isCompleted ? `${step.accentColor}04` : "var(--color-card)",
        borderColor: isCompleted ? `${step.accentColor}30` : isActive ? `${step.accentColor}40` : "var(--color-surface-border)",
        boxShadow: isActive ? `0 4px 20px ${step.accentColor}12` : "none",
        opacity: isCompleted ? 0.85 : 1,
      }}
    >
      {/* Header row */}
      <div className="flex items-start gap-3 p-4">
        {/* Checkbox */}
        <button
          onClick={onToggle}
          className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0 cursor-pointer transition-all mt-0.5"
          style={{
            background: isCompleted ? `${step.accentColor}20` : "var(--color-surface-muted)",
            border: `1.5px solid ${isCompleted ? step.accentColor : "var(--color-surface-border)"}`,
          }}
        >
          {isCompleted && <i className="ri-check-line text-sm" style={{ color: step.accentColor }} />}
        </button>

        <div className="flex-1 min-w-0" onClick={() => { setIsExpanded(!isExpanded); onExpand(); }}>
          <div className="flex items-center gap-2 mb-1 flex-wrap cursor-pointer">
            <span
              className="text-[10px] font-black px-1.5 py-0.5 rounded"
              style={{ background: `${step.accentColor}12`, color: step.accentColor }}
            >
              Step {index + 1}
            </span>
            <span
              className="text-[9px] font-bold px-1.5 py-0.5 rounded-full"
              style={{ background: diff.bg, color: diff.color }}
            >
              {diff.label}
            </span>
            <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
              <i className="ri-time-line mr-0.5" />
              {step.estimatedTime}
            </span>
          </div>
          <h4
            className="text-sm font-bold cursor-pointer"
            style={{
              color: isCompleted ? "var(--color-ink-muted)" : "var(--color-ink)",
              textDecoration: isCompleted ? "line-through" : "none",
            }}
          >
            {step.label}
          </h4>
          <p className="text-[11px] mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
            {step.description}
          </p>
        </div>

        {/* Expand arrow */}
        <button
          onClick={() => { setIsExpanded(!isExpanded); onExpand(); }}
          className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0 cursor-pointer transition-all"
          style={{ background: "var(--color-surface-muted)" }}
        >
          <i
            className={`ri-arrow-down-s-line text-sm transition-transform duration-200 ${isExpanded ? "rotate-180" : ""}`}
            style={{ color: "var(--color-ink-faint)" }}
          />
        </button>
      </div>

      {/* Expanded content */}
      {isExpanded && (
        <div className="border-t px-4 pb-4 space-y-4" style={{ borderColor: "var(--color-surface-border)" }}>
          {/* Details */}
          <div className="pt-3">
            <h5 className="text-[10px] font-black uppercase tracking-widest mb-2" style={{ color: "var(--color-ink-faint)" }}>
              What to do
            </h5>
            <div className="space-y-1.5">
              {step.details.map((detail, i) => (
                <div key={i} className="flex items-start gap-2">
                  <span className="w-4 h-4 flex items-center justify-center rounded-full flex-shrink-0 mt-0.5 text-[9px] font-bold" style={{ background: `${step.accentColor}12`, color: step.accentColor }}>
                    {i + 1}
                  </span>
                  <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink)" }}>{detail}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Safety notes */}
          {step.safetyNotes.length > 0 && (
            <div className="rounded-xl border p-3" style={{ background: "rgba(239,68,68,0.04)", borderColor: "rgba(239,68,68,0.12)" }}>
              <div className="flex items-center gap-1.5 mb-2">
                <i className="ri-shield-check-line text-xs" style={{ color: "#ef4444" }} />
                <span className="text-[10px] font-black uppercase tracking-widest" style={{ color: "#ef4444" }}>Safety First</span>
              </div>
              <div className="space-y-1">
                {step.safetyNotes.map((note, i) => (
                  <p key={i} className="text-[11px] flex items-start gap-1.5" style={{ color: "var(--color-ink-muted)" }}>
                    <span className="text-[var(--color-danger)] flex-shrink-0 mt-0.5">&#9679;</span>
                    {note}
                  </p>
                ))}
              </div>
            </div>
          )}

          {/* Tools */}
          {step.tools.length > 0 && (
            <div>
              <h5 className="text-[10px] font-black uppercase tracking-widest mb-2" style={{ color: "var(--color-ink-faint)" }}>
                Tools needed
              </h5>
              <div className="flex flex-wrap gap-2">
                {step.tools.map((tool) => (
                  <span
                    key={tool}
                    className="text-[10px] font-semibold px-2.5 py-1 rounded-lg"
                    style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)", border: "1px solid var(--color-surface-border)" }}
                  >
                    {tool}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Checks */}
          {step.checks.length > 0 && (
            <div>
              <h5 className="text-[10px] font-black uppercase tracking-widest mb-2" style={{ color: "var(--color-ink-faint)" }}>
                Verify before proceeding
              </h5>
              <div className="space-y-1.5">
                {step.checks.map((check, i) => (
                  <label key={i} className="flex items-start gap-2 cursor-pointer">
                    <input type="checkbox" className="mt-0.5 w-4 h-4 rounded border flex-shrink-0 accent-green-600" />
                    <span className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink)" }}>{check}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          {/* Photo Journal */}
          {systemId && (
            <div className="pt-2 border-t" style={{ borderColor: "var(--color-surface-border)" }}>
              <h5 className="text-[10px] font-black uppercase tracking-widest mb-2" style={{ color: "var(--color-ink-faint)" }}>
                Step Photos
              </h5>
              <WireStepPhotoJournal
                stepId={step.id}
                stepLabel={step.label}
                systemId={systemId}
                phase={step.phase}
              />
            </div>
          )}

          {/* Ask Watt */}
          <div className="pt-2 border-t flex items-center justify-between" style={{ borderColor: "var(--color-surface-border)" }}>
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 flex items-center justify-center rounded-lg" style={{ background: "rgba(45,106,79,0.1)" }}>
                <i className="ri-flashlight-line text-[10px]" style={{ color: "var(--color-learn)" }} />
              </div>
              <span className="text-[11px]" style={{ color: "var(--color-ink-muted)" }}>
                Stuck on this step?
              </span>
            </div>
            <button
              onClick={handleAskWatt}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap"
              style={{ background: "var(--color-learn)", color: "white" }}
            >
              <i className="ri-flashlight-line" />
              Ask Watt
            </button>
          </div>
        </div>
      )}
    </div>
  );
}