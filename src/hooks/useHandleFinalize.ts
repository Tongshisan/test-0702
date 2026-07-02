/**
 * useHandleFinalize — centralised post-save navigation + sessionStorage handoff write
 * Extracted from NewRigWizard handleFinalize for reusability.
 *
 * The returned callback accepts `systemId` (only known after createAndSaveRig completes)
 * and handles everything else: sessionStorage handoff, intent-aware navigation.
 */
import { useCallback } from "react";
import { useNavigate } from "react-router-dom";
import type { WizardIntent } from "@/lib/wizardIntentCopy";

interface UseHandleFinalizeConfig {
  /** Rig name for sessionStorage handoff */
  rigName: string;
  /** Selected region label for sessionStorage handoff */
  regionLabel: string;
  /** Battery Ah from sizing result */
  batteryAh: number;
  /** Solar W from sizing result */
  solarW: number;
  /** Autonomy days for sessionStorage handoff */
  autonomyDays: number;
  /** Wizard intent for contextual navigation */
  intent: WizardIntent | null;
  /** Whether the user is logged in — guests get redirected to signup, not / */
  isLoggedIn: boolean;
}

/**
 * Returns a callback that writes the wizard handoff to sessionStorage
 * and navigates to the intent-aware home route.
 *
 * Usage:
 *   const handleHandoff = useHandleFinalize({ rigName, regionLabel, ... });
 *   const systemId = await executeSaveRig();
 *   handleHandoff(systemId);
 */
export function useHandleFinalize({
  rigName,
  regionLabel,
  batteryAh,
  solarW,
  autonomyDays,
  intent,
  isLoggedIn,
}: UseHandleFinalizeConfig) {
  const navigate = useNavigate();

  return useCallback((systemId: string) => {
    // Only write handoff + navigate for logged-in users
    if (!isLoggedIn) return;

    try {
      sessionStorage.setItem("offgrid_wizard_handoff", JSON.stringify({
        rigId: systemId,
        rigName: rigName.trim() || "My Rig",
        regionLabel,
        batteryAh,
        solarW,
        autonomyDays,
        timestamp: Date.now(),
      }));
    } catch { /* noop — non-critical */ }

    const intentBannerMap: Record<string, string> = {
      plan_trip: "plan_trip",
      get_help: "get_help",
    };
    const intentParam = intent && intentBannerMap[intent] ? `&intentBanner=${intentBannerMap[intent]}` : "";
    const destination = `/?rigId=${systemId}&fromWizard=true${intentParam}`;

    setTimeout(() => {
      navigate(destination, { replace: true });
    }, 2500);
  }, [rigName, regionLabel, batteryAh, solarW, autonomyDays, intent, isLoggedIn, navigate]);
}