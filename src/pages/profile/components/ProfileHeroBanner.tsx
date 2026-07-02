import { useMemo } from "react";
import { useNavigate } from "react-router-dom";

interface Props {
  displayName: string;
  email: string;
  avatarUrl: string | null;
  role: string;
  memberSince: string;
  daysAsMember: number;
  onEditName: () => void;
  onSignOut: () => void;
  signingOut: boolean;
}

const TIER_META: Record<string, {
  name: string;
  color: string;
  bgGradient: string;
  ringColor: string;
  icon: string;
  tagline: string;
}> = {
  free: {
    name: "Scout",
    color: "#6b7c6e",
    bgGradient: "linear-gradient(135deg, #2d3a2f 0%, #1c2b1e 100%)",
    ringColor: "#6b7c6e",
    icon: "ri-compass-3-line",
    tagline: "Explore before you commit",
  },
  scout: {
    name: "Scout",
    color: "#6b7c6e",
    bgGradient: "linear-gradient(135deg, #2d3a2f 0%, #1c2b1e 100%)",
    ringColor: "#6b7c6e",
    icon: "ri-compass-3-line",
    tagline: "Explore before you commit",
  },
  builder: {
    name: "Builder",
    color: "var(--color-learn)",
    bgGradient: "linear-gradient(135deg, #1a4a2e 0%, #0f2e1a 100%)",
    ringColor: "#22c55e",
    icon: "ri-hammer-line",
    tagline: "Building your dream rig",
  },
  traveller: {
    name: "Traveller",
    color: "#c8860a",
    bgGradient: "linear-gradient(135deg, #4a3510 0%, #2d1f08 100%)",
    ringColor: "#c8860a",
    icon: "ri-road-map-line",
    tagline: "On the road and off the grid",
  },
  vanlifer: {
    name: "Vanlifer",
    color: "#e8a020",
    bgGradient: "linear-gradient(135deg, #4a3510 0%, #2d1f08 100%)",
    ringColor: "#e8a020",
    icon: "ri-vip-crown-line",
    tagline: "Living the life, off the grid",
  },
  // Legacy aliases kept for backward compat
  outfitter: {
    name: "Builder",
    color: "var(--color-learn)",
    bgGradient: "linear-gradient(135deg, #1a4a2e 0%, #0f2e1a 100%)",
    ringColor: "#22c55e",
    icon: "ri-hammer-line",
    tagline: "Building your dream rig",
  },
  convoy: {
    name: "Traveller",
    color: "#c8860a",
    bgGradient: "linear-gradient(135deg, #4a3510 0%, #2d1f08 100%)",
    ringColor: "#c8860a",
    icon: "ri-road-map-line",
    tagline: "On the road and off the grid",
  },
  pro: {
    name: "Vanlifer",
    color: "#e8a020",
    bgGradient: "linear-gradient(135deg, #4a3510 0%, #2d1f08 100%)",
    ringColor: "#e8a020",
    icon: "ri-vip-crown-line",
    tagline: "Living the life, off the grid",
  },
  fleet: {
    name: "Fleet",
    color: "#e8a020",
    bgGradient: "linear-gradient(135deg, #4a3a10 0%, #2d2408 100%)",
    ringColor: "#e8a020",
    icon: "ri-shield-star-line",
    tagline: "Running the whole fleet",
  },
  installer: {
    name: "Installer",
    color: "#c8860a",
    bgGradient: "linear-gradient(135deg, #4a3a10 0%, #2d2408 100%)",
    ringColor: "#c8860a",
    icon: "ri-briefcase-4-line",
    tagline: "For the pros who build for others",
  },
  admin: {
    name: "Admin",
    color: "var(--color-learn)",
    bgGradient: "linear-gradient(135deg, #1a4a2e 0%, #0f2e1a 100%)",
    ringColor: "#22c55e",
    icon: "ri-shield-user-line",
    tagline: "Full platform access",
  },
};

function getInitials(name: string): string {
  return name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export default function ProfileHeroBanner({
  displayName,
  email,
  avatarUrl,
  role,
  memberSince,
  daysAsMember,
  onEditName,
  onSignOut,
  signingOut,
}: Props) {
  const navigate = useNavigate();
  const tier = TIER_META[role] ?? TIER_META.free;

  const avatarSize = 96;
  const ringWidth = 4;

  return (
    <div
      className="rounded-3xl overflow-hidden relative"
      style={{ background: tier.bgGradient }}
    >
      {/* Subtle pattern overlay */}
      <div
        className="absolute inset-0 opacity-[0.03] pointer-events-none"
        style={{
          backgroundImage: `radial-gradient(circle at 20% 50%, ${tier.color} 0%, transparent 50%), radial-gradient(circle at 80% 20%, ${tier.color} 0%, transparent 40%)`,
        }}
      />

      <div className="relative z-10 px-6 py-8 md:px-10 md:py-10">
        <div className="flex flex-col md:flex-row items-start md:items-center gap-6">
          {/* Avatar with tier ring */}
          <div className="relative flex-shrink-0">
            <div
              className="rounded-full flex items-center justify-center overflow-hidden"
              style={{
                width: avatarSize,
                height: avatarSize,
                border: `${ringWidth}px solid ${tier.ringColor}`,
                boxShadow: `0 0 0 4px ${tier.ringColor}20, 0 8px 32px ${tier.ringColor}30`,
              }}
            >
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={displayName}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div
                  className="w-full h-full flex items-center justify-center text-2xl font-black"
                  style={{
                    background: `${tier.color}20`,
                    color: tier.color,
                  }}
                >
                  {getInitials(displayName)}
                </div>
              )}
            </div>
            {/* Tier badge on avatar */}
            <div
              className="absolute -bottom-1 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider whitespace-nowrap"
              style={{
                background: tier.color,
                color: "#fff",
                border: "2px solid #1c2b1e",
              }}
            >
              {tier.name}
            </div>
          </div>

          {/* Identity */}
          <div className="flex-1 min-w-0">
            <div className="flex items-start md:items-center gap-3 flex-wrap">
              <h1 className="text-2xl md:text-3xl font-black text-white">
                {displayName}
              </h1>
              <button
                onClick={onEditName}
                className="w-7 h-7 flex items-center justify-center rounded-lg transition-all cursor-pointer"
                style={{ background: "rgba(255,255,255,0.08)", color: "rgba(255,255,255,0.4)" }}
                title="Edit display name"
              >
                <i className="ri-pencil-line text-xs" />
              </button>
            </div>
            <p className="text-sm mt-1" style={{ color: "rgba(255,255,255,0.45)" }}>
              {email}
            </p>
            <div className="flex items-center gap-3 mt-3 flex-wrap">
              <span
                className="text-[10px] font-bold px-2.5 py-1 rounded-full"
                style={{ background: "rgba(255,255,255,0.08)", color: "rgba(255,255,255,0.5)" }}
              >
                <i className={`${tier.icon} text-[9px] mr-1`} />
                {tier.tagline}
              </span>
              <span className="text-[10px]" style={{ color: "rgba(255,255,255,0.35)" }}>
                Member since {memberSince}
              </span>
              <span className="text-[10px]" style={{ color: "rgba(255,255,255,0.35)" }}>
                ·
              </span>
              <span className="text-[10px] font-semibold" style={{ color: "rgba(255,255,255,0.5)" }}>
                {daysAsMember} day{daysAsMember !== 1 ? "s" : ""} on the platform
              </span>
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2 flex-shrink-0">
            <button
              onClick={() => navigate("/pricing")}
              className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap transition-all"
              style={{ background: "rgba(255,255,255,0.12)", border: "1px solid rgba(255,255,255,0.15)" }}
            >
              <i className="ri-vip-crown-line text-xs" />
              {role === "free" ? "Upgrade" : "Plan"}
            </button>
            <button
              onClick={onSignOut}
              disabled={signingOut}
              className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap transition-all disabled:opacity-50"
              style={{ background: "rgba(255,255,255,0.06)", color: "rgba(255,255,255,0.5)", border: "1px solid rgba(255,255,255,0.10)" }}
            >
              {signingOut ? (
                <><i className="ri-loader-4-line animate-spin text-xs" />Signing out...</>
              ) : (
                <><i className="ri-logout-box-line text-xs" />Sign out</>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}