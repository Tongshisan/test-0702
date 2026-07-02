/**
 * ExpertBadge — shown on community Q&A answers from verified expert users.
 * Checks the profiles table for a `roles` array containing "expert" or "verified_expert".
 * Falls back gracefully if the user has no special role.
 */
import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";

interface ExpertBadgeProps {
  userId: string | null;
  /** If already known from a parent fetch, pass it to skip the DB call */
  knownRoles?: string[];
  compact?: boolean;
}

interface BadgeConfig {
  label: string;
  icon: string;
  color: string;
  bg: string;
  border: string;
  tooltip: string;
}

function getBadgeConfig(roles: string[]): BadgeConfig | null {
  if (roles.includes("admin")) {
    return {
      label: "Admin",
      icon: "ri-shield-user-fill",
      color: "#f97316",
      bg: "rgba(249,115,22,0.12)",
      border: "rgba(249,115,22,0.3)",
      tooltip: "Platform administrator",
    };
  }
  if (roles.includes("verified_expert") || roles.includes("expert")) {
    return {
      label: "Verified Expert",
      icon: "ri-award-fill",
      color: "#f59e0b",
      bg: "rgba(245,158,11,0.12)",
      border: "rgba(245,158,11,0.3)",
      tooltip: "Verified off-grid expert — answers reviewed for accuracy",
    };
  }
  if (roles.includes("installer")) {
    return {
      label: "Installer",
      icon: "ri-briefcase-4-fill",
      color: "#22c55e",
      bg: "rgba(34,197,94,0.12)",
      border: "rgba(34,197,94,0.3)",
      tooltip: "Professional installer",
    };
  }
  if (roles.includes("convoy") || roles.includes("pro")) {
    return {
      label: "Convoy",
      icon: "ri-group-fill",
      color: "#38bdf8",
      bg: "rgba(56,189,248,0.10)",
      border: "rgba(56,189,248,0.25)",
      tooltip: "Convoy member",
    };
  }
  return null;
}

export default function ExpertBadge({ userId, knownRoles, compact = false }: ExpertBadgeProps) {
  const [badge, setBadge] = useState<BadgeConfig | null>(null);
  const [checked, setChecked] = useState(false);
  const [showTooltip, setShowTooltip] = useState(false);

  useEffect(() => {
    if (!userId) { setChecked(true); return; }

    if (knownRoles) {
      setBadge(getBadgeConfig(knownRoles));
      setChecked(true);
      return;
    }

    supabase
      .from("profiles")
      .select("role, roles")
      .eq("id", userId)
      .maybeSingle()
      .then(({ data }) => {
        if (!data) { setChecked(true); return; }
        const rolesArr: string[] = [
          ...(Array.isArray(data.roles) ? data.roles : []),
          ...(data.role ? [data.role] : []),
        ];
        setBadge(getBadgeConfig(rolesArr));
        setChecked(true);
      });
  }, [userId, knownRoles]);

  if (!checked || !badge) return null;

  if (compact) {
    return (
      <span
        className="relative inline-flex items-center gap-0.5 text-[9px] font-black px-1.5 py-0.5 rounded-full border whitespace-nowrap cursor-default"
        style={{ color: badge.color, backgroundColor: badge.bg, borderColor: badge.border }}
        onMouseEnter={() => setShowTooltip(true)}
        onMouseLeave={() => setShowTooltip(false)}
      >
        <i className={`${badge.icon} text-[9px]`} />
        {badge.label}
        {showTooltip && (
          <span
            className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 px-2 py-1 rounded-lg text-[9px] font-normal text-white whitespace-nowrap z-50 pointer-events-none"
            style={{ background: "#1c2b1e", border: "1px solid rgba(255,255,255,0.1)" }}
          >
            {badge.tooltip}
          </span>
        )}
      </span>
    );
  }

  return (
    <span
      className="relative inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border whitespace-nowrap cursor-default"
      style={{ color: badge.color, backgroundColor: badge.bg, borderColor: badge.border }}
      onMouseEnter={() => setShowTooltip(true)}
      onMouseLeave={() => setShowTooltip(false)}
    >
      <i className={`${badge.icon} text-[10px]`} />
      {badge.label}
      {showTooltip && (
        <span
          className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 px-2.5 py-1.5 rounded-lg text-[10px] font-normal text-white whitespace-nowrap z-50 pointer-events-none"
          style={{ background: "#1c2b1e", border: "1px solid rgba(255,255,255,0.1)" }}
        >
          {badge.tooltip}
        </span>
      )}
    </span>
  );
}
