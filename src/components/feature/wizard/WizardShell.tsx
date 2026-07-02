import { type ReactNode } from "react";
import { hapticManager } from "@/lib/hapticManager";
import WizardHeader from "./WizardHeader";
import WizardHelpTab, { type WizardHelpContext } from "./WizardHelpTab";

export type WizardShellStep =
  | "triad"
  | "location"
  | "season"
  | "rigType"
  | "lifestyle"
  | "seasonLifestyle"
  | "quickLoads"
  | "loads"
  | "pluggedIn"
  | "components"
  | "rigComponents"
  | "brand"
  | "model"
  | "confirmSpec"
  | "confirmName"
  | "saving";

interface WizardShellProps {
  /** Optional context to inject into help content */
  helpContext?: WizardHelpContext;
  /** Current step identifier */
  step: WizardShellStep;
  /** Ordered list of steps for this wizard flow */
  stepOrder: WizardShellStep[];
  /** Optional override labels for steps */
  stepLabels?: Record<string, string>;
  /** Season keys for header seasonal tagline */
  selectedSeasons?: string[];
  /** Selected region — drives hemisphere-correct season badge */
  selectedRegion?: { label: string; lat?: number | null } | null;
  /** Children = step content */
  children: ReactNode;
  /** Show Save & Exit floating pill */
  showSaveExit?: boolean;
  onSaveExit?: () => void;
  /** Guest flow shows marketing copy in header; member flow hides it */
  isGuestFlow?: boolean;
  /** First step (mode/triad) is hidden from progress numbering */
  firstStepHidden?: boolean;
  /** Wizard mode for header context */
  wizardMode?: "plan" | "gear" | "prebuilt";
}

export default function WizardShell({
  step,
  stepOrder,
  stepLabels,
  selectedSeasons = [],
  selectedRegion = null,
  children,
  showSaveExit = false,
  onSaveExit,
  isGuestFlow = false,
  firstStepHidden = false,
  wizardMode,
  helpContext,
}: WizardShellProps) {
  return (
    <div className="min-h-screen flex flex-col relative" style={{ background: "#f8f6f1" }}>
      {/* Warm accent blobs — same treatment as HubShell */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none z-0">
        <div
          className="absolute top-0 left-0 w-[600px] h-[600px] rounded-full pointer-events-none -translate-x-1/3 -translate-y-1/3"
          style={{
            background:
              "radial-gradient(circle, color-mix(in srgb, var(--color-learn) 14%, transparent) 0%, transparent 65%)",
          }}
        />
        <div
          className="absolute bottom-0 right-0 w-[700px] h-[700px] rounded-full pointer-events-none translate-x-1/4 translate-y-1/4"
          style={{
            background:
              "radial-gradient(circle, color-mix(in srgb, var(--color-build) 10%, transparent) 0%, transparent 60%)",
          }}
        />
      </div>

      {/* Progress header — shows on ALL steps */}
      <WizardHeader
        step={step}
        stepOrder={stepOrder}
        stepLabels={stepLabels}
        selectedSeasons={selectedSeasons}
        isGuestFlow={isGuestFlow}
        firstStepHidden={firstStepHidden}
        mode={wizardMode}
        selectedRegion={selectedRegion}
      />

      {/* Content area — sticky header naturally pushes content down; pt-4 gives breathing room below the header */}
      <div id="wizard-anchor" className="flex-1 flex flex-col items-center px-4 md:px-6 pb-6 pt-4 md:pt-6 relative z-10">
        <div className="w-full max-w-3xl">{children}</div>
      </div>

      {/* Contextual help tab — floats on right edge */}
      {step !== "saving" && (
        <WizardHelpTab step={step} context={helpContext} />
      )}

      {/* Save & Exit pill (members only, not on saving step) */}
      {showSaveExit && step !== "saving" && onSaveExit && (
        <div className="fixed bottom-4 right-4 z-40">
          <button
            onClick={() => {
              hapticManager.trigger("notification");
              onSaveExit();
            }}
            className="flex items-center gap-2 px-4 py-2.5 rounded-full text-xs font-bold text-white cursor-pointer whitespace-nowrap transition-all hover:opacity-90 shadow-lg"
            style={{
              background: "var(--color-learn)",
              boxShadow: "0 4px 16px rgba(28,43,30,0.15)",
            }}
          >
            <i className="ri-logout-box-r-line" />
            Exit wizard
          </button>
        </div>
      )}
    </div>
  );
}