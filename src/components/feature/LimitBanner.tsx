/**
 * LimitBanner — Shows a contextual banner when user is near or at a tier limit
 *
 * Used across the platform whenever a user tries to create something:
 * - New rig (system)
 * - New trip
 * - New location profile
 * - New community question
 * - New Watt question
 * - New marketplace listing
 *
 * Policy: Preserve ALL existing data. Only block creation of NEW items.
 */

import { useResourceLimit } from "@/hooks/useFeatureAccess";
import { useResourceCounts } from "@/hooks/useResourceCounts";

interface Props {
  resource: "systems" | "trips" | "locations" | "questionsPerMonth" | "wattQuestionsPerMonth" | "marketplaceListings";
  /** If provided, uses this count instead of hook-derived count */
  overrideCount?: number;
  /** Compact inline style vs full banner */
  variant?: "banner" | "inline" | "compact";
  /** Custom action label for the CTA button */
  actionLabel?: string;
  /** Called when user clicks the upgrade CTA */
  onUpgrade?: () => void;
}

export default function LimitBanner({
  resource,
  overrideCount,
  variant = "banner",
  actionLabel,
  onUpgrade,
}: Props) {
  const counts = useResourceCounts();
  const currentCount = overrideCount ?? counts[resource === "systems" ? "systems" : resource === "trips" ? "trips" : resource === "locations" ? "locations" : resource === "questionsPerMonth" ? "questionsThisMonth" : resource === "wattQuestionsPerMonth" ? "wattQuestionsThisMonth" : "marketplaceListings"];

  const { withinLimit, limit, remaining, percentUsed } = useResourceLimit(resource, currentCount);

  if (limit === Infinity) return null;
  if (withinLimit && percentUsed < 80) return null;

  const isAtLimit = !withinLimit;
  const targetTier = resource === "systems" ? "builder" : resource === "trips" || resource === "locations" ? "traveller" : resource === "marketplaceListings" ? "builder" : "vanlifer";

  if (variant === "compact") {
    return (
      <div className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs`} style={{
        background: isAtLimit ? "color-mix(in srgb, var(--color-danger) 8%, transparent)" : "color-mix(in srgb, var(--color-warning) 8%, transparent)",
        border: `1px solid ${isAtLimit ? "color-mix(in srgb, var(--color-danger) 20%, transparent)" : "color-mix(in srgb, var(--color-warning) 20%, transparent)"}`,
      }}>
        <i className={`${isAtLimit ? "ri-error-warning-line" : "ri-alert-line"}`} style={{ color: isAtLimit ? "var(--color-danger)" : "var(--color-warning)" }} />
        <span className="font-semibold" style={{ color: isAtLimit ? "var(--color-danger)" : "var(--color-warning)" }}>
          {isAtLimit ? `Limit reached (${currentCount}/${limit})` : `${remaining} remaining`}
        </span>
        {isAtLimit && onUpgrade && (
          <button onClick={onUpgrade} className="ml-auto font-bold cursor-pointer whitespace-nowrap" style={{ color: "var(--color-learn)" }}>
            Upgrade
          </button>
        )}
      </div>
    );
  }

  if (variant === "inline") {
    return (
      <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-[11px]" style={{
        background: isAtLimit ? "color-mix(in srgb, var(--color-danger) 8%, transparent)" : "color-mix(in srgb, var(--color-warning) 8%, transparent)",
      }}>
        <i className={`${isAtLimit ? "ri-error-warning-line" : "ri-alert-line"} text-xs`} style={{ color: isAtLimit ? "var(--color-danger)" : "var(--color-warning)" }} />
        <span style={{ color: isAtLimit ? "var(--color-danger)" : "var(--color-warning)" }}>
          {isAtLimit ? `At limit (${currentCount}/${limit})` : `${remaining} left`}
        </span>
      </div>
    );
  }

  // Banner variant (full)
  return (
    <div
      className="flex flex-col sm:flex-row items-start sm:items-center gap-3 px-4 py-3.5 rounded-xl mb-4"
      style={{
        background: isAtLimit ? "rgba(239,68,68,0.06)" : "rgba(217,119,6,0.06)",
        border: `1px solid ${isAtLimit ? "rgba(239,68,68,0.2)" : "rgba(217,119,6,0.2)"}`,
      }}
    >
      <div
        className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0"
        style={{ background: isAtLimit ? "color-mix(in srgb, var(--color-danger) 12%, transparent)" : "color-mix(in srgb, var(--color-warning) 12%, transparent)" }}
      >
        <i className={`${isAtLimit ? "ri-error-warning-line" : "ri-alert-line"} text-sm`} style={{ color: isAtLimit ? "var(--color-danger)" : "var(--color-warning)" }} />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-bold" style={{ color: isAtLimit ? "var(--color-danger)" : "var(--color-ink)" }}>
          {isAtLimit
            ? `You've reached your ${limit} ${resource.replace(/([A-Z])/g, " $1").toLowerCase()} limit`
            : `You're using ${percentUsed}% of your ${resource.replace(/([A-Z])/g, " $1").toLowerCase()} limit (${currentCount}/${limit})`}
        </p>
        <p className="text-xs mt-0.5" style={{ color: "#6b7c6e" }}>
          {isAtLimit
            ? "All your existing data is preserved. Upgrade to create more."
            : `${remaining} remaining this billing period.`}
        </p>
      </div>
      {onUpgrade && (
        <button
          onClick={onUpgrade}
          className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap flex-shrink-0"
          style={{ background: isAtLimit ? "var(--color-danger)" : "var(--color-learn)" }}
        >
          <i className="ri-arrow-up-line" />
          {actionLabel ?? `Upgrade to ${targetTier}`}
        </button>
      )}
    </div>
  );
}

/**
 * LimitGate — Conditionally renders children or a limit banner
 * Use this to wrap creation buttons/forms
 */
export function LimitGate({
  resource,
  children,
  onUpgrade,
}: {
  resource: Props["resource"];
  children: React.ReactNode;
  onUpgrade?: () => void;
}) {
  const counts = useResourceCounts();
  const currentCount = counts[resource === "systems" ? "systems" : resource === "trips" ? "trips" : resource === "locations" ? "locations" : resource === "questionsPerMonth" ? "questionsThisMonth" : resource === "wattQuestionsPerMonth" ? "wattQuestionsThisMonth" : "marketplaceListings"];

  const { withinLimit } = useResourceLimit(resource, currentCount);

  if (withinLimit) return <>{children}</>;

  return (
    <div className="relative">
      <div className="opacity-40 pointer-events-none grayscale">
        {children}
      </div>
      <div className="absolute inset-0 flex items-center justify-center">
        <LimitBanner resource={resource} variant="banner" onUpgrade={onUpgrade} />
      </div>
    </div>
  );
}