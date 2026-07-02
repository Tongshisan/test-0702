import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";

interface Props {
  feature: string;
  title?: string;
  description: string;
  icon?: string;
  accentColor?: string;
  compact?: boolean;
  onDismiss?: () => void;
  /** @deprecated ignored — kept for backward compat with old callers */
  variant?: string;
  /** @deprecated ignored — kept for backward compat with old callers */
  target?: string;
  /** @deprecated ignored — kept for backward compat with old callers */
  onClose?: () => void;
  /** @deprecated ignored — kept for backward compat with old callers */
  ctaLabel?: string;
  /** @deprecated ignored — kept for backward compat with old callers */
  className?: string;
}

const FEATURE_COPY: Record<string, { title: string; description: string; icon: string; color: string; benefit: string }> = {
  watt_unlimited: {
    title: "Unlimited Watt questions",
    description: "You've used your 5 free questions this month. Upgrade to ask Watt anything, anytime — no limits.",
    icon: "ri-robot-line",
    color: "#22c55e",
    benefit: "Unlimited AI questions",
  },
  morning_briefing: {
    title: "Morning Briefing",
    description: "Get a personalised daily briefing — battery status, solar forecast, and what to do today. Paid feature.",
    icon: "ri-sun-line",
    color: "#f59e0b",
    benefit: "Daily AI briefing",
  },
  trip_ai: {
    title: "AI Trip Planning",
    description: "Let Watt plan your entire route around your solar system — free camps, solar scores, and daily ranges.",
    icon: "ri-road-map-line",
    color: "#8b5cf6",
    benefit: "AI-powered trip planning",
  },
  monitoring: {
    title: "Live System Monitoring",
    description: "Connect your Victron, Renogy, or REDARC system for real-time SOC, solar input, and battery health.",
    icon: "ri-pulse-line",
    color: "#ef4444",
    benefit: "Live monitoring integration",
  },
  pdf_export: {
    title: "PDF Export",
    description: "Export your wiring diagram, load calculations, and system specs as a professional PDF.",
    icon: "ri-file-pdf-line",
    color: "#f97316",
    benefit: "PDF export",
  },
  advanced_calculator: {
    title: "Advanced Calculators",
    description: "Unlock the full MPPT sizer, battery bank configurator, and solar wiring tool with no restrictions.",
    icon: "ri-calculator-line",
    color: "#06b6d4",
    benefit: "Advanced calculators",
  },
};

function useFoundingSpots() {
  const [builderRemaining, setBuilderRemaining] = useState<number | null>(null);

  useEffect(() => {
    import("@/lib/supabase").then(({ supabase }) => {
      supabase
        .from("founding_member_spots")
        .select("tier, total_spots, claimed_spots")
        .eq("tier", "builder")
        .maybeSingle()
        .then(({ data }) => {
          if (data) setBuilderRemaining(data.total_spots - data.claimed_spots);
        });
    });
  }, []);

  return builderRemaining;
}

export default function UpgradePrompt({
  feature,
  title,
  description,
  icon = "ri-lock-line",
  accentColor = "var(--color-learn)",
  compact = false,
  onDismiss,
}: Props) {
  const navigate = useNavigate();
  const { user, profile } = useAuth();
  const [dismissed, setDismissed] = useState(false);
  const builderRemaining = useFoundingSpots();

  const role = (profile?.role as string) ?? "scout";
  // Don't show for paid users
  if (role !== "free" && role !== "unauthenticated" && !!user) return null;
  if (dismissed) return null;

  const meta = FEATURE_COPY[feature];
  const displayTitle = meta?.title ?? title ?? feature;
  const displayDesc = meta?.description ?? description;
  const displayIcon = meta?.icon ?? icon;
  const displayColor = meta?.color ?? accentColor;

  const handleDismiss = () => {
    setDismissed(true);
    onDismiss?.();
  };

  const foundingLabel = builderRemaining !== null && builderRemaining <= 500
    ? `${builderRemaining} Founding spots left`
    : "Founding spots available";

  if (compact) {
    return (
      <div
        className="flex items-center gap-3 px-4 py-3 rounded-xl border cursor-pointer transition-all"
        style={{ background: `${displayColor}06`, borderColor: `${displayColor}25` }}
        onClick={() => navigate("/pricing")}
      >
        <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${displayColor}12` }}>
          <i className={`${displayIcon} text-sm`} style={{ color: displayColor }} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-bold truncate" style={{ color: "var(--color-ink)" }}>{displayTitle}</p>
          <p className="text-[10px] truncate" style={{ color: "var(--color-ink-muted)" }}>Upgrade to unlock</p>
        </div>
        <div
          className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold whitespace-nowrap flex-shrink-0"
          style={{ background: displayColor, color: "white" }}
        >
          <i className="ri-vip-crown-line text-[9px]" />
          Upgrade
        </div>
      </div>
    );
  }

  return (
    <div
      className="rounded-2xl border overflow-hidden"
      style={{ background: `${displayColor}04`, borderColor: `${displayColor}20` }}
    >
      {/* Top accent bar */}
      <div className="h-1 w-full" style={{ background: `linear-gradient(90deg, ${displayColor} 0%, ${displayColor}60 100%)` }} />

      <div className="p-5">
        <div className="flex items-start gap-4">
          <div
            className="w-12 h-12 flex items-center justify-center rounded-2xl flex-shrink-0"
            style={{ background: `${displayColor}12`, border: `1px solid ${displayColor}20` }}
          >
            <i className={`${displayIcon} text-xl`} style={{ color: displayColor }} />
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2 mb-1">
              <div className="flex items-center gap-2 flex-wrap">
                <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>{displayTitle}</p>
                <span
                  className="text-[9px] font-black px-2 py-0.5 rounded-full"
                  style={{ background: `${displayColor}12`, color: displayColor, border: `1px solid ${displayColor}25` }}
                >
                  PAID FEATURE
                </span>
              </div>
              {onDismiss && (
                <button
                  onClick={handleDismiss}
                  className="w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0 cursor-pointer"
                  style={{ color: "var(--color-ink-faint)" }}
                >
                  <i className="ri-close-line text-sm" />
                </button>
              )}
            </div>

            <p className="text-sm leading-relaxed mb-4" style={{ color: "var(--color-ink-muted)" }}>
              {displayDesc}
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <button
                onClick={() => navigate("/pricing")}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap transition-all"
                style={{ background: displayColor }}
                onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.opacity = "0.88"; }}
                onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.opacity = "1"; }}
              >
                <i className="ri-vip-crown-line text-xs" />
                See plans — from A$19/mo
              </button>
              <button
                onClick={() => navigate("/pricing#founding-member")}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold cursor-pointer whitespace-nowrap transition-all border"
                style={{ borderColor: `${displayColor}30`, color: displayColor }}
              >
                <i className="ri-time-line text-xs" />
                {foundingLabel}
              </button>
            </div>

            {/* Social proof */}
            <p className="text-[10px] mt-3" style={{ color: "var(--color-ink-faint)" }}>
              <i className="ri-shield-check-line mr-1" />
              30-day money-back guarantee · Cancel anytime · No lock-in
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}