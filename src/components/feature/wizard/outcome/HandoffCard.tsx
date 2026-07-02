/**
 * HandoffCard — post-wizard CTA for trip/help intents
 * Extracted from WizardOutcomeStep for maintainability.
 */
import { type WizardIntent } from "@/lib/wizardIntentCopy";

interface HandoffCardProps {
  intent: WizardIntent;
  savedSystemId: string | null;
  onNavigate: (path: string) => void;
}

export default function HandoffCard({
  intent,
  savedSystemId,
  onNavigate,
}: HandoffCardProps) {
  if (intent !== "plan_trip" && intent !== "get_help") return null;

  const isTrip = intent === "plan_trip";

  return (
    <div
      className="rounded-2xl border p-5 mb-5"
      style={{
        background: isTrip
          ? "color-mix(in srgb, var(--color-travel) 6%, var(--color-surface))"
          : "color-mix(in srgb, var(--color-help) 6%, var(--color-surface))",
        borderColor: isTrip ? "color-mix(in srgb, var(--color-travel) 20%, var(--color-border))" : "color-mix(in srgb, var(--color-help) 20%, var(--color-border))",
      }}
    >
      <div className="flex items-start gap-3">
        <div
          className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0"
          style={{ background: isTrip ? "color-mix(in srgb, var(--color-travel) 10%, var(--color-surface))" : "color-mix(in srgb, var(--color-help) 10%, var(--color-surface))" }}
        >
          <i className={`${isTrip ? "ri-route-line" : "ri-customer-service-line"} text-lg`} style={{ color: isTrip ? "var(--color-travel)" : "var(--color-help)" }} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>
            {isTrip ? "Your rig is logged. Trip planner is ready." : "Your rig is logged. Watt can diagnose now."}
          </p>
          <p className="text-[11px] leading-relaxed mb-3" style={{ color: "var(--color-ink-muted)" }}>
            {isTrip
              ? "The trip planner uses your real battery, solar, and load data to forecast how long you can stay off-grid at any destination. Route-aware, weather-integrated, campsite-matched."
              : "Watt AI now knows your exact components and loads. It can surface known issues for your specific gear and walk you through targeted fixes — not generic advice."}
          </p>
          {savedSystemId && (
            <button
              onClick={() => onNavigate(isTrip
                ? `/trip-planner?rigId=${savedSystemId}&fromWizard=true`
                : `/support?rigId=${savedSystemId}&fromWizard=true&context=troubleshoot`
              )}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap transition-all hover:opacity-90"
              style={{ background: isTrip ? "var(--color-travel)" : "var(--color-help)" }}
            >
              <i className={isTrip ? "ri-route-line" : "ri-customer-service-line"} />
              {isTrip ? "Open trip planner" : "Start diagnosis with Watt"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}