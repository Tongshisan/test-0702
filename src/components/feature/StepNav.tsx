import { useNavigate, useLocation } from "react-router-dom";
import { usePageStatus } from "@/hooks/usePageStatus";

export interface StepNavProps {
  currentStep: 1 | 2 | 3 | 4;
  hasLoads?: boolean;
  hasSetup?: boolean;
  hasLocation?: boolean;
  activeSetupName?: string | null;
  activeSetupColor?: string;
  /** Optional system ID — used to build context-aware navigation links */
  activeSystemId?: string | null;
  position?: "top" | "bottom";
  hasUnsavedChanges?: boolean;
}

const STEPS = [
  { step: 1, label: "My Rigs", short: "Rigs",   path: "/rigs",  icon: "ri-tools-line" },
  { step: 2, label: "Locations",  short: "Locations", path: "/rigs",        icon: "ri-map-pin-line" },
  { step: 3, label: "Loads",      short: "Loads",     path: "/rigs",       icon: "ri-plug-2-line" },
  { step: 4, label: "Components", short: "Wizard",    path: "/components",  icon: "ri-stack-line" },
];

export default function StepNav({
  currentStep,
  hasLoads = true,
  hasSetup = true,
  hasLocation = true,
  activeSetupName,
  activeSetupColor = "#f97316",
  activeSystemId,
  position = "top",
  hasUnsavedChanges = false,
}: StepNavProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const wizardStatus = usePageStatus("component-wizard");
  const wizardComingSoon = wizardStatus.isGated;

  // Build context-aware path — append systemId when available
  const buildPath = (basePath: string) => {
    if (!activeSystemId) return basePath;
    return `${basePath}?systemId=${activeSystemId}`;
  };

  const handleNavigate = (basePath: string, stepNum: number) => {
    if (stepNum === 2 && !hasSetup) return;
    if (stepNum === 3 && !hasSetup) return;
    if (stepNum === 4 && (!hasLoads || !hasSetup)) return;
    const path = buildPath(basePath);
    if (location.pathname === basePath) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    navigate(path);
    setTimeout(() => window.scrollTo({ top: 0, behavior: "smooth" }), 50);
  };

  const isTop = position === "top";

  return (
    <div
      className={`w-full border-white/8 bg-[#111]/80 backdrop-blur-sm ${
        isTop ? "border-b" : "border-t mt-10"
      }`}
    >
      <div className="max-w-5xl mx-auto px-4 sm:px-6">
        <div className="flex items-center py-3 gap-2 min-w-0">
          {/* Steps — left-aligned */}
          <div className="flex items-center gap-1 sm:gap-1.5 flex-shrink-0">
            {STEPS.map((s, idx) => {
              const isCurrent = s.step === currentStep;
              const isCompleted = s.step < currentStep;
              const isWizardStep = s.step === 4;
              const isLocked =
                (s.step === 2 && !hasSetup) ||
                (s.step === 3 && !hasSetup) ||
                (s.step === 3 && !hasLocation) ||
                (s.step === 4 && (!hasLoads || !hasSetup));
              const isClickable = !isCurrent && !isLocked && !(isWizardStep && wizardComingSoon);

              return (
                <div key={s.step} className="flex items-center gap-1 sm:gap-1.5 flex-shrink-0">
                  {/* Connector line */}
                  {idx > 0 && (
                    <div
                      className="w-3 sm:w-5 h-px flex-shrink-0 transition-all duration-300"
                      style={{
                        backgroundColor: isCompleted
                          ? `${activeSetupColor}50`
                          : isCurrent
                          ? `${activeSetupColor}30`
                          : "rgba(255,255,255,0.08)",
                      }}
                    />
                  )}

                  {/* Step pill */}
                  <button
                    onClick={() => isClickable && handleNavigate(s.path, s.step)}
                    disabled={isLocked}
                    title={
                      isLocked && s.step === 2
                        ? "Complete your Build first"
                        : isLocked && s.step === 3 && !hasSetup
                        ? "Complete your Build first"
                        : isLocked && s.step === 3 && !hasLocation
                        ? "Add a Location Profile first"
                        : isLocked && s.step === 4
                        ? !hasSetup
                          ? "Complete your Build first"
                          : "Add loads first to unlock Components"
                        : s.label
                    }
                    className={`relative flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-full text-xs font-semibold transition-all duration-200 whitespace-nowrap ${
                      isCurrent
                        ? "text-white"
                        : isLocked
                        ? "text-white/20 cursor-not-allowed"
                        : isCompleted
                        ? "cursor-pointer"
                        : "text-white/40 hover:text-white/70 cursor-pointer"
                    }`}
                    style={
                      isCurrent
                        ? { backgroundColor: `${activeSetupColor}20`, border: `1px solid ${activeSetupColor}50`, color: activeSetupColor }
                        : isCompleted
                        ? { backgroundColor: `${activeSetupColor}10`, border: `1px solid ${activeSetupColor}30`, color: `${activeSetupColor}cc` }
                        : { backgroundColor: "transparent", border: "1px solid transparent" }
                    }
                  >
                    {/* Step number or check */}
                    <span
                      className="w-4 h-4 flex items-center justify-center rounded-full text-[9px] font-bold flex-shrink-0"
                      style={
                        isCurrent
                          ? { backgroundColor: activeSetupColor, color: "#000" }
                          : isCompleted
                          ? { backgroundColor: `${activeSetupColor}30`, color: activeSetupColor }
                          : isLocked
                          ? { backgroundColor: "rgba(255,255,255,0.05)", color: "rgba(255,255,255,0.2)" }
                          : { backgroundColor: "rgba(255,255,255,0.08)", color: "rgba(255,255,255,0.3)" }
                      }
                    >
                      {isCompleted ? <i className="ri-check-line text-[8px]" /> : s.step}
                    </span>

                    {/* Icon */}
                    <div className="w-3.5 h-3.5 flex items-center justify-center">
                      <i className={`${s.icon} text-[11px]`} />
                    </div>

                    {/* Label */}
                    <span className="hidden sm:inline">{s.label}</span>
                    <span className="sm:hidden">{s.short}</span>

                    {/* Lock icon */}
                    {isLocked && !isWizardStep && (
                      <div className="w-3 h-3 flex items-center justify-center">
                        <i className="ri-lock-line text-[9px] text-white/20" />
                      </div>
                    )}
                    {/* Coming soon badge on wizard step */}
                    {isWizardStep && wizardComingSoon && (
                      <span className="hidden sm:inline text-[7px] px-1 py-0.5 rounded font-bold uppercase tracking-wide" style={{ background: "rgba(232,160,32,0.15)", color: "#e8a020" }}>
                        Soon
                      </span>
                    )}

                    {/* Unsaved changes dot */}
                    {isCurrent && hasUnsavedChanges && (
                      <span
                        className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full border border-[#0d0d0d]"
                        style={{ backgroundColor: activeSetupColor }}
                        title="Unsaved changes"
                      />
                    )}
                  </button>
                </div>
              );
            })}
          </div>

          {/* Active system name pill — always shown when name is available, pushed to right */}
          {activeSetupName && (
            <div className="ml-auto flex items-center gap-1.5 flex-shrink min-w-0 overflow-hidden">
              {/* Persistent system indicator */}
              <div
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-semibold border min-w-0 transition-all duration-300"
                style={{
                  backgroundColor: `${activeSetupColor}12`,
                  borderColor: `${activeSetupColor}30`,
                  color: activeSetupColor,
                }}
              >
                <div className="w-1.5 h-1.5 rounded-full flex-shrink-0 animate-pulse" style={{ backgroundColor: activeSetupColor }} />
                <span className="truncate max-w-[80px] sm:max-w-[160px]">{activeSetupName}</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
