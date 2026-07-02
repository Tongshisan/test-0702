import { useState, useEffect } from "react";
import type { RigContext as BuildContext } from "@/hooks/useRigContext";
import { REGULATION_CONTEXTS } from "@/mocks/learnDashboard";
import { safeParseJson } from "@/lib/safeStorage";

const DISMISS_KEY = "learn_reg_banner_dismissed_v1";

interface Props {
  context: BuildContext;
}

export default function RegulationBanner({ context }: Props) {
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(DISMISS_KEY);
      if (raw) {
        const data = safeParseJson(raw, null) as { region: string; timestamp: number } | null;
        // Dismissal is per-region, expires after 7 days
        if (data && data.region === (context.registrationRegion ?? context.currentRegion ?? "GLOBAL")) {
          if (Date.now() - data.timestamp < 7 * 24 * 60 * 60 * 1000) {
            setDismissed(true);
          }
        }
      }
    } catch { /* noop */ }
  }, [context.registrationRegion, context.currentRegion]);

  const handleDismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISS_KEY, JSON.stringify({
        region: context.registrationRegion ?? context.currentRegion ?? "GLOBAL",
        timestamp: Date.now(),
      }));
    } catch { /* noop */ }
  };

  if (dismissed) return null;

  const regionCode = context.registrationRegion ?? context.currentRegion ?? "GLOBAL";
  const reg = REGULATION_CONTEXTS[regionCode];

  if (!reg) return null;

  const hasDualContext = context.registrationRegion && context.currentRegion && context.registrationRegion !== context.currentRegion;
  const currentReg = hasDualContext ? REGULATION_CONTEXTS[context.currentRegion] : null;

  return (
    <div className="rounded-xl border overflow-hidden" style={{ background: "var(--color-learn-06, rgba(45,106,79,0.06))", borderColor: "var(--color-learn-20, rgba(45,106,79,0.2))" }}>
      <div className="px-4 py-3 flex items-start gap-3">
        <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5" style={{ background: "var(--color-learn-10, rgba(45,106,79,0.1))" }}>
          <i className="ri-shield-check-line text-sm" style={{ color: "var(--color-learn)" }} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-1">
            <p className="text-xs font-bold text-stone-700">
              {hasDualContext ? "Build registered in" : "Showing standards for"} {reg.regionLabel}
            </p>
            {context.registrationRegion && (
              <span className="text-[9px] bg-stone-100 text-stone-500 border border-stone-200 px-1.5 py-0.5 rounded-full font-semibold">
                {context.registrationRegion === context.currentRegion ? "Auto-detected" : "Registration region"}
              </span>
            )}
          </div>

          <p className="text-xs text-stone-500 leading-relaxed mb-2">
            <strong className="text-stone-700">{reg.standardName}</strong> — {reg.wiringStandard}. Cable sizes in {reg.cableUnit}. AC: {reg.voltage} at {reg.frequency}.
          </p>

          {hasDualContext && currentReg && (
            <div className="mt-2 p-2.5 rounded-lg bg-white border border-stone-200">
              <p className="text-[10px] font-bold text-stone-600 mb-1">
                <i className="ri-map-pin-line text-[9px] mr-1" />
                You are currently in {currentReg.regionLabel}
              </p>
              <p className="text-[10px] text-stone-400 leading-relaxed">
                Local standards: {currentReg.standardName}. Your build must still comply with {reg.standardCode} for registration/insurance purposes.
              </p>
            </div>
          )}
        </div>
        <button
          onClick={handleDismiss}
          className="w-6 h-6 flex items-center justify-center text-stone-300 hover:text-stone-500 transition-colors cursor-pointer flex-shrink-0"
        >
          <i className="ri-close-line text-sm" />
        </button>
      </div>
    </div>
  );
}