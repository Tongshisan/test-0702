/**
 * MobileIntentBadge — Mobile-only intent nudge
 *
 * When a user lands on / after the wizard with ?intentBanner=... on mobile,
 * the DashboardSidebar pulse is invisible (it's hidden on mobile).
 * This component shows a floating nudge above the mobile viewport
 * pointing them toward the relevant section.
 *
 * Only visible on mobile (md:hidden), disappears on click.
 */

import { useState, useEffect } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import type { WizardIntent } from "@/lib/wizardIntentCopy";

const MOBILE_INTENT_CONFIG: Record<WizardIntent, { icon: string; label: string; dest: string; color: string }> = {
  plan_trip: { icon: "ri-route-line", label: "Trip Planner →", dest: "/trip-planner", color: "var(--color-travel)" },
  get_help: { icon: "ri-stethoscope-line", label: "Diagnose →", dest: "/diagnose", color: "var(--color-danger)" },
  plan_from_scratch: { icon: "ri-plug-2-line", label: "Load Planner →", dest: "/rigs", color: "var(--color-learn)" },
  build_new_rig: { icon: "ri-truck-line", label: "Rigs Hub →", dest: "/rigs", color: "var(--color-build)" },
  already_have_gear: { icon: "ri-shield-check-line", label: "Rigs Hub →", dest: "/rigs", color: "var(--color-success)" },
  upgrade_existing: { icon: "ri-arrow-up-circle-line", label: "Rigs Hub →", dest: "/rigs", color: "var(--color-build)" },
  prebuilt_kit: { icon: "ri-roadster-line", label: "Rigs Hub →", dest: "/rigs", color: "var(--color-community)" },
};

const SESSION_KEY = "offgrid_mobile_intent_shown";

export default function MobileIntentBadge() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [visible, setVisible] = useState(false);
  const [config, setConfig] = useState<(typeof MOBILE_INTENT_CONFIG)[WizardIntent] | null>(null);
  const [intentKey, setIntentKey] = useState<string | null>(null);

  useEffect(() => {
    const intent = searchParams.get("intentBanner") as WizardIntent | null;
    if (!intent || !user) return;
    const cfg = MOBILE_INTENT_CONFIG[intent];
    if (!cfg) return;
    // Only show once per session
    if (sessionStorage.getItem(SESSION_KEY) === intent) return;
    sessionStorage.setItem(SESSION_KEY, intent);
    setConfig(cfg);
    setIntentKey(intent);
    setVisible(true);
  }, [searchParams, user]);

  const dismiss = () => {
    setVisible(false);
  };

  const handleTap = () => {
    if (config) navigate(config.dest);
    dismiss();
    if (intentKey) {
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        next.delete("intentBanner");
        next.delete("rigId");
        return next;
      }, { replace: true });
    }
  };

  if (!visible || !config) return null;

  return (
    <div className="md:hidden fixed bottom-6 left-4 right-4 z-50 pointer-events-none">
      <div
        className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl pointer-events-auto animate-[fadeIn_0.3s_ease]"
        style={{
          background: `color-mix(in srgb, ${config.color} 12%, var(--color-card))`,
          border: `1.5px solid color-mix(in srgb, ${config.color} 35%, var(--color-border))`,
          boxShadow: "0 8px 24px rgba(0,0,0,0.12)",
        }}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0"
            style={{ background: `color-mix(in srgb, ${config.color} 20%, var(--color-surface))` }}
          >
            <i className={`${config.icon} text-sm`} style={{ color: config.color }} />
          </div>
          <p className="text-xs font-bold truncate" style={{ color: "var(--color-ink)" }}>
            Rig saved! Ready to continue?
          </p>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <button
            onClick={handleTap}
            className="px-3 py-1.5 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap min-h-[44px]"
            style={{ background: config.color }}
          >
            {config.label}
          </button>
          <button
            onClick={dismiss}
            className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer min-h-[44px] min-w-[44px]"
            style={{ color: "var(--color-ink-faint)" }}
            aria-label="Dismiss"
          >
            <i className="ri-close-line text-sm" />
          </button>
        </div>
      </div>
    </div>
  );
}