import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";

interface WizardStep {
  id: string;
  title: string;
  description: string;
  icon: string;
  action: "enable_2fa" | "set_privacy" | "enable_alerts" | "review_sessions" | "complete";
  points: number;
}

const STEPS: WizardStep[] = [
  {
    id: "welcome",
    title: "Security Checkup",
    description: "In 60 seconds, we'll get your account from 0 to secure. 5 quick steps.",
    icon: "ri-shield-check-line",
    action: "complete",
    points: 0,
  },
  {
    id: "2fa",
    title: "Enable Two-Factor Authentication",
    description: "Add an extra layer of protection. Even if someone gets your password, they can't sign in without your authenticator app.",
    icon: "ri-smartphone-line",
    action: "enable_2fa",
    points: 20,
  },
  {
    id: "privacy",
    title: "Control Who Can Message You",
    description: "Set your messaging preferences. Choose between 'everyone', 'connections only', or 'nobody'.",
    icon: "ri-user-settings-line",
    action: "set_privacy",
    points: 15,
  },
  {
    id: "alerts",
    title: "Turn On Login Alerts",
    description: "Get notified immediately when someone signs in from a new device or location.",
    icon: "ri-notification-3-line",
    action: "enable_alerts",
    points: 15,
  },
  {
    id: "sessions",
    title: "Review Your Active Sessions",
    description: "See all devices currently signed into your account. Sign out any you don't recognize.",
    icon: "ri-device-line",
    action: "review_sessions",
    points: 10,
  },
  {
    id: "complete",
    title: "You're All Set!",
    description: "Your account is now significantly more secure. Here's what you just enabled.",
    icon: "ri-check-double-line",
    action: "complete",
    points: 0,
  },
];

export default function SecurityCheckupWizard({ onClose }: { onClose: () => void }) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [currentStep, setCurrentStep] = useState(0);
  const [completed, setCompleted] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);
  const [privacySetting, setPrivacySetting] = useState("connections_only");
  const [showTOTPModal, setShowTOTPModal] = useState(false);
  const [totalPoints, setTotalPoints] = useState(0);

  const step = STEPS[currentStep];

  const markStepComplete = useCallback((stepId: string, points: number) => {
    setCompleted((prev) => new Set([...prev, stepId]));
    setTotalPoints((prev) => prev + points);
  }, []);

  const handleAction = async () => {
    if (!user) return;
    setLoading(true);

    try {
      switch (step.action) {
        case "enable_2fa":
          setShowTOTPModal(true);
          setLoading(false);
          return;

        case "set_privacy":
          await supabase.from("user_privacy_settings").upsert(
            {
              user_id: user.id,
              who_can_message: privacySetting,
              updated_at: new Date().toISOString(),
            },
            { onConflict: "user_id" }
          );
          showToast("Privacy settings updated", "success");
          markStepComplete(step.id, step.points);
          break;

        case "enable_alerts":
          await supabase.from("user_security_settings").upsert(
            {
              user_id: user.id,
              login_alerts_enabled: true,
              updated_at: new Date().toISOString(),
            },
            { onConflict: "user_id" }
          );
          showToast("Login alerts enabled", "success");
          markStepComplete(step.id, step.points);
          break;

        case "review_sessions":
          // Just mark as complete — actual session review is in SecurityPanel
          markStepComplete(step.id, step.points);
          break;

        case "complete":
          onClose();
          return;
      }

      // Move to next step
      if (currentStep < STEPS.length - 1) {
        setCurrentStep((prev) => prev + 1);
      }
    } catch {
      showToast("Something went wrong. Try again.", "error");
    } finally {
      setLoading(false);
    }
  };

  const skipStep = () => {
    if (currentStep < STEPS.length - 1) {
      setCurrentStep((prev) => prev + 1);
    }
  };

  const goBack = () => {
    if (currentStep > 0) {
      setCurrentStep((prev) => prev - 1);
    }
  };

  // Handle TOTP completion
  const handleTOTPComplete = () => {
    setShowTOTPModal(false);
    markStepComplete("2fa", 20);
    if (currentStep < STEPS.length - 1) {
      setCurrentStep((prev) => prev + 1);
    }
  };

  const progress = ((currentStep) / (STEPS.length - 1)) * 100;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: "color-mix(in srgb, #000 50%, transparent)" }}>
      <div className="w-full max-w-lg rounded-2xl overflow-hidden" style={{ background: "#fff", border: "1px solid #e0dbd0" }}>
        {/* Progress bar */}
        <div className="h-1 w-full" style={{ background: "#f0ece4" }}>
          <div
            className="h-full transition-all duration-500"
            style={{ width: `${progress}%`, background: "var(--color-learn)" }}
          />
        </div>

        {/* Header */}
        <div className="px-6 pt-6 pb-4">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              {currentStep > 0 && (
                <button
                  onClick={goBack}
                  className="w-8 h-8 flex items-center justify-center rounded-xl cursor-pointer"
                  style={{ background: "#f8f6f1", color: "#6b7c6e" }}
                >
                  <i className="ri-arrow-left-line text-sm" />
                </button>
              )}
              <span className="text-[10px] font-bold" style={{ color: "#9aab9d" }}>
                Step {currentStep + 1} of {STEPS.length}
              </span>
            </div>
            <button
              onClick={onClose}
              className="w-8 h-8 flex items-center justify-center rounded-xl cursor-pointer"
              style={{ background: "#f8f6f1", color: "#6b7c6e" }}
            >
              <i className="ri-close-line text-sm" />
            </button>
          </div>

          {/* Step content */}
          <div className="flex items-start gap-4">
            <div
              className="w-12 h-12 flex items-center justify-center rounded-2xl flex-shrink-0"
              style={{ background: "color-mix(in srgb, var(--color-learn) 10%, transparent)" }}
            >
              <i className={`${step.icon} text-xl`} style={{ color: "var(--color-learn)" }} />
            </div>
            <div>
              <h3 className="text-base font-black mb-1" style={{ color: "#1c2b1e" }}>{step.title}</h3>
              <p className="text-sm leading-relaxed" style={{ color: "#6b7c6e" }}>{step.description}</p>
            </div>
          </div>
        </div>

        {/* Step-specific UI */}
        <div className="px-6 pb-4">
          {step.id === "privacy" && (
            <div className="flex flex-col gap-2 mt-2">
              {[
                { value: "everyone", label: "Everyone", desc: "Any builder can message you" },
                { value: "connections_only", label: "Connections Only", desc: "Only builders you follow or who follow you" },
                { value: "nobody", label: "Nobody", desc: "Block all direct messages" },
              ].map((option) => (
                <button
                  key={option.value}
                  onClick={() => setPrivacySetting(option.value)}
                  className="flex items-center gap-3 p-3 rounded-xl text-left cursor-pointer transition-all"
                  style={{
                    background: privacySetting === option.value ? "rgba(26,92,58,0.06)" : "#f8f6f1",
                    border: privacySetting === option.value ? "1px solid var(--color-learn)" : "1px solid #e0dbd0",
                  }}
                >
                  <div
                    className="w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0"
                    style={{
                      borderColor: privacySetting === option.value ? "var(--color-learn)" : "#c0c8c2",
                    }}
                  >
                    {privacySetting === option.value && (
                      <div className="w-2.5 h-2.5 rounded-full" style={{ background: "var(--color-learn)" }} />
                    )}
                  </div>
                  <div>
                    <p className="text-sm font-bold" style={{ color: "#1c2b1e" }}>{option.label}</p>
                    <p className="text-[10px]" style={{ color: "#9aab9d" }}>{option.desc}</p>
                  </div>
                </button>
              ))}
            </div>
          )}

          {step.id === "sessions" && (
            <div className="mt-2 p-4 rounded-xl" style={{ background: "#f8f6f1", border: "1px solid #e0dbd0" }}>
              <p className="text-xs mb-3" style={{ color: "#6b7c6e" }}>
                You can review and manage all active sessions in your Security Panel.
              </p>
              <button
                onClick={() => { onClose(); navigate("/profile?tab=security"); }}
                className="px-4 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap"
                style={{ background: "var(--color-learn)", color: "#fff" }}
              >
                Open Security Panel
              </button>
            </div>
          )}

          {step.id === "complete" && (
            <div className="mt-2 text-center">
              <div className="w-16 h-16 mx-auto flex items-center justify-center rounded-2xl mb-3" style={{ background: "rgba(34,197,94,0.1)" }}>
                <i className="ri-shield-check-line text-3xl" style={{ color: "#22c55e" }} />
              </div>
              <p className="text-lg font-black mb-1" style={{ color: "#1c2b1e" }}>Security Score: {totalPoints}/100</p>
              <p className="text-sm mb-4" style={{ color: "#6b7c6e" }}>
                You just enabled {completed.size} security features. Your account is now significantly more protected.
              </p>
              <div className="flex flex-wrap justify-center gap-2 mb-4">
                {[...completed].map((id) => (
                  <span
                    key={id}
                    className="text-[10px] font-bold px-2.5 py-1 rounded-full"
                    style={{ background: "rgba(34,197,94,0.1)", color: "#16a34a" }}
                  >
                    <i className="ri-check-line mr-1" />
                    {STEPS.find((s) => s.id === id)?.title}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer actions */}
        <div className="px-6 pb-6 flex gap-3">
          {step.id !== "complete" && (
            <button
              onClick={skipStep}
              className="px-4 py-2.5 rounded-xl text-sm font-bold cursor-pointer"
              style={{ background: "#f8f6f1", color: "#6b7c6e", border: "1px solid #e0dbd0" }}
            >
              Skip
            </button>
          )}
          <button
            onClick={handleAction}
            disabled={loading}
            className="flex-1 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer disabled:opacity-50 whitespace-nowrap"
            style={{ background: step.id === "complete" ? "#22c55e" : "var(--color-learn)" }}
          >
            {loading ? (
              <i className="ri-loader-4-line animate-spin" />
            ) : step.id === "complete" ? (
              "Done"
            ) : step.id === "welcome" ? (
              "Start Checkup"
            ) : (
              `Enable (+${step.points} pts)`
            )}
          </button>
        </div>
      </div>

      {/* TOTP Modal placeholder — would integrate with TOTPSetupModal */}
      {showTOTPModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" style={{ background: "color-mix(in srgb, #000 60%, transparent)" }}>
          <div className="w-full max-w-md rounded-2xl p-6" style={{ background: "#fff", border: "1px solid #e0dbd0" }}>
            <div className="text-center mb-4">
              <div className="w-12 h-12 mx-auto flex items-center justify-center rounded-2xl mb-3" style={{ background: "rgba(26,92,58,0.1)" }}>
                <i className="ri-qr-code-line text-xl" style={{ color: "var(--color-learn)" }} />
              </div>
              <h3 className="text-base font-black mb-1" style={{ color: "#1c2b1e" }}>Two-Factor Authentication</h3>
              <p className="text-xs" style={{ color: "#6b7c6e" }}>
                Go to your Security Panel to set up TOTP with your authenticator app.
              </p>
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => setShowTOTPModal(false)}
                className="flex-1 py-2.5 rounded-xl text-sm font-bold cursor-pointer"
                style={{ background: "#f8f6f1", color: "#6b7c6e", border: "1px solid #e0dbd0" }}
              >
                Back
              </button>
              <button
                onClick={() => { setShowTOTPModal(false); onClose(); navigate("/profile?tab=security"); }}
                className="flex-1 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap"
                style={{ background: "var(--color-learn)" }}
              >
                Open Security Panel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}