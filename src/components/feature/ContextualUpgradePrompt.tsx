import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";

type UpgradeContext =
  | "wire_diagram"
  | "component_wizard"
  | "watt_quota"
  | "watt_exhausted"
  | "build_journal"
  | "pdf_export"
  | "monitoring"
  | "trip_mode"
  | "community_post"
  | "rig_limit";

interface ContextualUpgradePromptProps {
  context: UpgradeContext;
  spotsRemaining?: number | null;
  onDismiss?: () => void;
  compact?: boolean;
}

const CONTEXT_CONFIG: Record<UpgradeContext, {
  icon: string;
  color: string;
  tier: string;
  tierColor: string;
  headline: string;
  subline: string;
  cta: string;
  founding?: boolean;
}> = {
  wire_diagram: {
    icon: "ri-git-branch-line",
    color: "var(--color-success)",
    tier: "Builder",
    tierColor: "var(--color-success)",
    headline: "Your wire diagram is ready.",
    subline: "You're one step from seeing the exact wiring layout for your system. Upgrade to Builder to unlock it.",
    cta: "Unlock wire diagram",
    founding: true,
  },
  component_wizard: {
    icon: "ri-cpu-line",
    color: "var(--color-build)",
    tier: "Builder",
    tierColor: "var(--color-success)",
    headline: "You've sized your system.",
    subline: "See the exact brands and real prices that match your rig. Upgrade to Builder to unlock the full component wizard.",
    cta: "See matching components",
    founding: true,
  },
  watt_quota: {
    icon: "ri-robot-line",
    color: "var(--color-success)",
    tier: "Builder",
    tierColor: "var(--color-success)",
    headline: "Watt knows your rig.",
    subline: "You're getting close to your free question limit. Upgrade for unlimited Watt access — no monthly cap, full memory.",
    cta: "Upgrade for unlimited Watt",
    founding: true,
  },
  watt_exhausted: {
    icon: "ri-robot-line",
    color: "var(--color-success)",
    tier: "Builder",
    tierColor: "var(--color-success)",
    headline: "You've used all your free questions.",
    subline: "Watt has more to say — upgrade to keep the conversation going. Unlimited questions, full memory, context-aware answers.",
    cta: "Continue with Watt",
    founding: true,
  },
  build_journal: {
    icon: "ri-book-open-line",
    color: "var(--color-success)",
    tier: "Builder",
    tierColor: "var(--color-success)",
    headline: "Your rig deserves a record.",
    subline: "Log every purchase, install and milestone for your rig. Invaluable for troubleshooting, insurance and resale. Upgrade to Builder.",
    cta: "Start your rig journal",
    founding: true,
  },
  pdf_export: {
    icon: "ri-file-pdf-line",
    color: "var(--color-success)",
    tier: "Builder",
    tierColor: "var(--color-success)",
    headline: "Your system documentation is ready.",
    subline: "Export a full PDF of your system — wire diagram, component list, specs. Upgrade to Builder to download it.",
    cta: "Export your system PDF",
    founding: true,
  },
  monitoring: {
    icon: "ri-pulse-line",
    color: "var(--color-build)",
    tier: "Traveller",
    tierColor: "var(--color-build)",
    headline: "Connect your rig to live monitoring.",
    subline: "Real-time SOC, voltage, solar input — all on your phone. Upgrade to Traveller to connect Victron or Renogy.",
    cta: "Enable live monitoring",
    founding: false,
  },
  trip_mode: {
    icon: "ri-road-map-line",
    color: "var(--color-build)",
    tier: "Traveller",
    tierColor: "var(--color-build)",
    headline: "Will your system cope on this trip?",
    subline: "Get a full power viability report before you leave. Upgrade to Traveller for unlimited trip analysis.",
    cta: "Unlock full trip mode",
    founding: false,
  },
  community_post: {
    icon: "ri-group-line",
    color: "var(--color-warning)",
    tier: "Builder",
    tierColor: "var(--color-success)",
    headline: "Share your rig with the community.",
    subline: "Publish your rig, ask unlimited questions, build your reputation. Upgrade to Builder to unlock community posting.",
    cta: "Join the community fully",
    founding: true,
  },
  rig_limit: {
    icon: "ri-tools-line",
    color: "var(--color-build)",
    tier: "Builder",
    tierColor: "var(--color-success)",
    headline: "You've reached your rig limit.",
    subline: "Scout includes 1 rig. Upgrade to Builder for unlimited rigs, wire diagrams, PDF exports, and full system tracking.",
    cta: "Upgrade for unlimited rigs",
    founding: true,
  },
};

function useAutoFoundingSpots(context: UpgradeContext, providedRemaining?: number | null) {
  const [remaining, setRemaining] = useState<number | null>(providedRemaining ?? null);
  useEffect(() => {
    if (providedRemaining !== undefined || !CONTEXT_CONFIG[context].founding) return;
    let cancelled = false;
    supabase
      .from("founding_member_spots")
      .select("total_spots, claimed_spots")
      .eq("tier", "builder")
      .maybeSingle()
      .then(({ data }) => {
        if (cancelled || !data) return;
        setRemaining(data.total_spots - data.claimed_spots);
      });
    return () => { cancelled = true; };
  }, [context, providedRemaining]);
  return remaining;
}

export default function ContextualUpgradePrompt({
  context,
  spotsRemaining,
  onDismiss,
  compact = false,
}: ContextualUpgradePromptProps) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [dismissed, setDismissed] = useState(false);
  const cfg = CONTEXT_CONFIG[context];
  const autoRemaining = useAutoFoundingSpots(context, spotsRemaining);
  const effectiveRemaining = spotsRemaining !== undefined ? spotsRemaining : autoRemaining;

  if (dismissed) return null;

  const handleUpgrade = () => {
    navigate(user ? `/pricing#founding-member` : `/signup?returnTo=/pricing`);
  };

  const handleDismiss = () => {
    setDismissed(true);
    onDismiss?.();
  };

  if (compact) {
    return (
      <div
        className="flex items-center gap-3 px-4 py-3 rounded-xl"
        style={{ background: `${cfg.color}08`, border: `1px solid ${cfg.color}20` }}
      >
        <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${cfg.color}15` }}>
          <i className={`${cfg.icon} text-sm`} style={{ color: cfg.color }} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-bold leading-snug" style={{ color: "#1c2b1e" }}>{cfg.headline}</p>
          {effectiveRemaining !== null && effectiveRemaining !== undefined && cfg.founding && (
            <p className="text-[10px] mt-0.5" style={{ color: cfg.tierColor }}>
              {effectiveRemaining} Founding {cfg.tier} spots left
            </p>
          )}
        </div>
        <button
          onClick={handleUpgrade}
          className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold text-white cursor-pointer whitespace-nowrap flex-shrink-0"
          style={{ background: cfg.tierColor }}
        >
          Upgrade
        </button>
      </div>
    );
  }

  return (
    <div
      className="relative rounded-2xl p-6 overflow-hidden"
      style={{
        background: `linear-gradient(135deg, ${cfg.color}06, white)`,
        border: `1px solid ${cfg.color}25`,
      }}
    >
      {/* Dismiss */}
      {onDismiss && (
        <button
          onClick={handleDismiss}
          className="absolute top-3 right-3 w-6 h-6 flex items-center justify-center rounded-full cursor-pointer"
          style={{ color: "#a0b0a4" }}
        >
          <i className="ri-close-line text-sm" />
        </button>
      )}

      <div className="flex items-start gap-4">
        <div
          className="w-12 h-12 flex items-center justify-center rounded-xl flex-shrink-0"
          style={{ background: `${cfg.color}15`, border: `1px solid ${cfg.color}25` }}
        >
          <i className={`${cfg.icon} text-xl`} style={{ color: cfg.color }} />
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-1">
            <span className="text-sm font-black" style={{ color: "#1c2b1e" }}>{cfg.headline}</span>
            <span
              className="text-[10px] font-black px-2 py-0.5 rounded-full whitespace-nowrap"
              style={{ background: `${cfg.tierColor}12`, border: `1px solid ${cfg.tierColor}25`, color: cfg.tierColor }}
            >
              {cfg.tier}
            </span>
          </div>
          <p className="text-sm leading-relaxed mb-4" style={{ color: "#6b7c6e" }}>{cfg.subline}</p>

          <div className="flex items-center gap-3 flex-wrap">
            <button
              onClick={handleUpgrade}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap"
              style={{ background: cfg.tierColor }}
            >
              <i className={`${cfg.icon} text-sm`} />
              {cfg.cta}
            </button>

            {effectiveRemaining !== null && effectiveRemaining !== undefined && cfg.founding && (
              <div className="flex items-center gap-1.5">
                <div className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: effectiveRemaining <= 50 ? "#dc5038" : cfg.tierColor }} />
                <span className="text-xs font-semibold" style={{ color: effectiveRemaining <= 50 ? "#dc5038" : "#6b7c6e" }}>
                  {effectiveRemaining} Founding {cfg.tier} spots left
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
