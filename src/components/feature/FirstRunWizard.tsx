import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import FadeIn from "@/components/base/FadeIn";

interface Step {
  id: string;
  title: string;
  description: string;
  icon: string;
  color: string;
  action: string;
  actionLabel: string;
  demoImage?: string;
}

const WIZARD_STEPS: Step[] = [
  {
    id: "welcome",
    title: "Welcome to your off-grid advisor",
    description: "Everything you need to design, build, and live off-grid — in one place. Let me show you around in 60 seconds.",
    icon: "ri-leaf-line",
    color: "#22c55e",
    action: "next",
    actionLabel: "Start tour",
  },
  {
    id: "build",
    title: "Build your system",
    description: "Use the component wizard to size your solar, battery, and inverter. Or start with Load Planner to figure out what you actually need.",
    icon: "ri-tools-line",
    color: "#22c55e",
    action: "/components",
    actionLabel: "Try the wizard",
    demoImage: "https://readdy.ai/api/search-image?query=minimal%20clean%20UI%20mockup%20of%20a%20solar%20system%20component%20wizard%20interface%20with%20cards%20for%20battery%2C%20panels%2C%20inverter%2C%20warm%20earth%20tones%2C%20off-white%20background%2C%20modern%20design&width=400&height=240&seq=wizard-demo-01&orientation=landscape",
  },
  {
    id: "learn",
    title: "Learn as you build",
    description: "Every module adapts to your build stage. Learn about MPPTs when you're sizing one. Deep dive into cable sizing when you're wiring.",
    icon: "ri-book-open-line",
    color: "var(--color-learn)",
    action: "/learn-hub",
    actionLabel: "Explore learn",
    demoImage: "https://readdy.ai/api/search-image?query=minimal%20clean%20UI%20mockup%20of%20an%20educational%20learning%20module%20interface%20with%20progress%20bars%20and%20interactive%20cards%2C%20warm%20earth%20tones%2C%20off-white%20background%2C%20modern%20design&width=400&height=240&seq=learn-demo-01&orientation=landscape",
  },
  {
    id: "travel",
    title: "Plan your trips",
    description: "Check if your system will cope at any destination. Get solar forecasts, weather, and campsite recommendations for every stop.",
    icon: "ri-route-line",
    color: "#f97316",
    action: "/trip-mode",
    actionLabel: "Plan a trip",
    demoImage: "https://readdy.ai/api/search-image?query=minimal%20clean%20UI%20mockup%20of%20a%20trip%20planner%20interface%20with%20map%20route%20and%20solar%20forecast%20cards%2C%20warm%20earth%20tones%2C%20off-white%20background%2C%20modern%20design&width=400&height=240&seq=trip-demo-01&orientation=landscape",
  },
  {
    id: "watt",
    title: "Ask Watt anything",
    description: "Watt knows your rig, your trips, and the community. Ask 'Will my fridge run overnight?' or 'What cable size for my inverter?' — from any page.",
    icon: "ri-robot-line",
    color: "#0891b2",
    action: "watt",
    actionLabel: "Try Watt",
  },
  {
    id: "watt-power",
    title: "Highlight any text → Ask Watt",
    description: "Reading a guide and don't understand a term? Highlight any text on any page and Ask Watt instantly. Every learn section has an AI tutor that uses YOUR actual battery, panels, and MPPT as the example.",
    icon: "ri-cursor-line",
    color: "#0891b2",
    action: "next",
    actionLabel: "Next",
  },
  {
    id: "giving-back",
    title: "Give back, get stronger",
    description: "This platform gets better every time someone contributes. Ask questions. Share rigs. Report prices. Your journey helps the next builder's journey — and the community celebrates you for it.",
    icon: "ri-heart-3-line",
    color: "#e11d48",
    action: "next",
    actionLabel: "Next",
  },
  {
    id: "done",
    title: "You're all set",
    description: "The nav bar has everything. My Build is your home base. Tools, Learn, Travel, and Community are always one click away. Your off-grid journey starts now — and we're with you every step.",
    icon: "ri-check-line",
    color: "#22c55e",
    action: "close",
    actionLabel: "Get started",
  },
];

export default function FirstRunWizard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [show, setShow] = useState(false);
  const [step, setStep] = useState(0);
  const [hasSeen, setHasSeen] = useState(false);

  useEffect(() => {
    const seen = localStorage.getItem("first_run_wizard_seen") === "1";
    setHasSeen(seen);
    if (!seen && user) {
      // Skip if user came from guest wizard (they already got a tour)
      const hasPreview = sessionStorage.getItem("watt_preview_data") !== null;
      if (hasPreview) {
        localStorage.setItem("first_run_wizard_seen", "1");
        setHasSeen(true);
        return;
      }
      // Show after 2 seconds for logged-in users
      const timer = setTimeout(() => setShow(true), 2000);
      return () => clearTimeout(timer);
    }
  }, [user]);

  const handleAction = useCallback(() => {
    const currentStep = WIZARD_STEPS[step];
    if (currentStep.action === "next") {
      setStep((s) => s + 1);
    } else if (currentStep.action === "close") {
      localStorage.setItem("first_run_wizard_seen", "1");
      setShow(false);
    } else if (currentStep.action === "watt") {
      setShow(false);
      localStorage.setItem("first_run_wizard_seen", "1");
      // Watt will be triggered by parent
      window.dispatchEvent(new CustomEvent("watt:open", { detail: { question: "What can you help me with?" } }));
    } else if (currentStep.action.startsWith("/")) {
      localStorage.setItem("first_run_wizard_seen", "1");
      setShow(false);
      navigate(currentStep.action);
    }
  }, [step, navigate]);

  const handleSkip = () => {
    localStorage.setItem("first_run_wizard_seen", "1");
    setShow(false);
  };

  if (hasSeen || !show) return null;

  const current = WIZARD_STEPS[step];
  const progress = ((step + 1) / WIZARD_STEPS.length) * 100;

  return (
    <div className="fixed inset-0 z-[600] flex items-center justify-center" style={{ background: "rgba(28,43,30,0.6)", backdropFilter: "blur(8px)" }}>
      <FadeIn delay={100} duration={400}>
        <div className="w-full max-w-md mx-4 rounded-3xl overflow-hidden" style={{ background: "#fff", border: "1px solid #e0dbd0", boxShadow: "0 24px 64px color-mix(in srgb, #000 20%, transparent)" }}>
          {/* Progress bar */}
          <div className="h-1 w-full" style={{ background: "#f0ece4" }}>
            <div className="h-full transition-all duration-500" style={{ width: `${progress}%`, background: current.color }} />
          </div>

          <div className="p-6 md:p-8">
            {/* Step indicator */}
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-2">
                <div className="w-10 h-10 flex items-center justify-center rounded-xl" style={{ background: `${current.color}12` }}>
                  <i className={`${current.icon} text-lg`} style={{ color: current.color }} />
                </div>
                <span className="text-[10px] font-black uppercase tracking-widest" style={{ color: "#a0b0a4" }}>
                  Step {step + 1} of {WIZARD_STEPS.length}
                </span>
              </div>
              <button onClick={handleSkip} className="text-[10px] font-semibold cursor-pointer" style={{ color: "#a0b0a4" }}>
                Skip tour
              </button>
            </div>

            {/* Content */}
            <h2 className="text-xl font-black mb-3" style={{ color: "#1c2b1e" }}>{current.title}</h2>
            <p className="text-sm leading-relaxed mb-5" style={{ color: "#6b7c6e" }}>{current.description}</p>

            {/* Demo image */}
            {current.demoImage && (
              <div className="rounded-xl overflow-hidden mb-5" style={{ border: "1px solid #e0dbd0" }}>
                <img src={current.demoImage} alt={current.title} className="w-full h-40 object-cover object-top" loading="lazy" />
              </div>
            )}

            {/* Dots */}
            <div className="flex items-center gap-1.5 mb-5">
              {WIZARD_STEPS.map((_, i) => (
                <div
                  key={i}
                  className="h-1.5 rounded-full transition-all duration-300"
                  style={{
                    width: i === step ? "24px" : "8px",
                    background: i <= step ? current.color : "#e0dbd0",
                  }}
                />
              ))}
            </div>

            {/* Actions */}
            <div className="flex gap-3">
              {step > 0 && (
                <button
                  onClick={() => setStep((s) => s - 1)}
                  className="flex-1 py-3 rounded-xl text-sm font-semibold cursor-pointer whitespace-nowrap transition-all"
                  style={{ border: "1px solid #e0dbd0", color: "#6b7c6e", background: "#fff" }}
                >
                  Back
                </button>
              )}
              <button
                onClick={handleAction}
                className="flex-1 py-3 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap transition-all"
                style={{ background: current.color }}
                onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.opacity = "0.88"; }}
                onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.opacity = "1"; }}
              >
                {current.actionLabel}
              </button>
            </div>
          </div>
        </div>
      </FadeIn>
    </div>
  );
}