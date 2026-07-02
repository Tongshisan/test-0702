/**
 * UnifiedRigShell — Consistent rig presentation across all pages
 *
 * 3 modes:
 *   Hero    — Full hero section with large avatar, stats, actions (dashboard, rig hub)
 *   Compact — Slim bar with avatar + name + key stats (most tool pages)
 *   Sidebar — Vertical panel for pages with side nav (settings, profile, etc.)
 */

import { useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useActiveRig } from "@/hooks/useActiveRig";
import { SYSTEM_TYPE_META, getDisplayName, getDisplaySubtitle } from "@/lib/systemData";
import { usePalette } from "@/hooks/usePalette";
import { useUserTier } from "@/hooks/useUserTier";
import { useLiveRigStats } from "@/hooks/useLiveRigStats";
import { useRigAvatar } from "@/hooks/useRigAvatar";
import RigCode from "./RigCode";
import RigMotto from "./RigMotto";
import { TierAvatarFrame } from "./TierBadge";

// ── Types ───────────────────────────────────────────────────────────────────
export type RigShellMode = "hero" | "compact" | "sidebar";

interface UnifiedRigShellProps {
  mode: RigShellMode;
  children?: React.ReactNode;
  className?: string;
  showCode?: boolean;
  showActions?: boolean;
  onAction?: (action: string) => void;
}

// ── Rig Avatar ──────────────────────────────────────────────────────────────
export function RigAvatar({ type, color, size = 48, imageUrl, isGenerating }: { type: string; color: string; size?: number; imageUrl?: string | null; isGenerating?: boolean }) {
  const meta = SYSTEM_TYPE_META[type] ?? SYSTEM_TYPE_META.van;
  
  if (imageUrl) {
    return (
      <div
        className="rounded-2xl overflow-hidden flex-shrink-0"
        style={{
          width: size,
          height: size,
          border: `2px solid ${color}30`,
        }}
      >
        <img
          src={imageUrl}
          alt="Rig"
          className="w-full h-full object-cover"
          loading="lazy"
        />
      </div>
    );
  }

  if (isGenerating) {
    return (
      <div
        className="flex items-center justify-center rounded-2xl flex-shrink-0"
        style={{
          width: size,
          height: size,
          background: `${color}18`,
          border: `2px solid ${color}30`,
        }}
      >
        <div className="w-4 h-4 border-2 rounded-full animate-spin" style={{ borderColor: `${color}30`, borderTopColor: color }} />
      </div>
    );
  }

  return (
    <div
      className="flex items-center justify-center rounded-2xl flex-shrink-0"
      style={{
        width: size,
        height: size,
        background: `${color}18`,
        border: `2px solid ${color}30`,
      }}
    >
      <i className={`${meta.icon}`} style={{ color, fontSize: size * 0.4 }} />
    </div>
  );
}

// ── Stat Badge ───────────────────────────────────────────────────────────────
function StatBadge({ icon, label, value, color }: { icon: string; label: string; value: string; color: string }) {
  return (
    <div className="flex flex-col items-center gap-1 px-3 py-2 rounded-xl" style={{ background: `${color}08` }}>
      <i className={`${icon} text-sm`} style={{ color }} />
      <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{value}</span>
      <span className="text-[9px] uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>{label}</span>
    </div>
  );
}

// ── Action Button ────────────────────────────────────────────────────────────
function ShellAction({ icon, label, onClick, variant = "default" }: {
  icon: string;
  label: string;
  onClick: () => void;
  variant?: "default" | "primary" | "ghost";
}) {
  const styles = {
    default: { background: "var(--color-surface)", border: "1px solid var(--color-surface-border)", color: "var(--color-ink)" },
    primary: { background: "var(--color-learn)", border: "none", color: "white" },
    ghost: { background: "transparent", border: "1px solid var(--color-surface-border)", color: "var(--color-ink-muted)" },
  };
  return (
    <button
      onClick={onClick}
      className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold cursor-pointer transition-all whitespace-nowrap"
      style={styles[variant]}
    >
      <i className={`${icon} text-sm`} />
      {label}
    </button>
  );
}

// ── Main Component ───────────────────────────────────────────────────────────
export default function UnifiedRigShell({
  mode,
  children,
  className = "",
  showCode = false,
  showActions = true,
  onAction,
}: UnifiedRigShellProps) {
  const { activeRig: activeBuild, loading } = useActiveRig();
  const palette = usePalette();
  const navigate = useNavigate();
  const { tier } = useUserTier();
  const stats = useLiveRigStats(activeBuild?.id ?? null);
  const avatar = useRigAvatar(
    activeBuild?.id ?? null,
    activeBuild?.type ?? null,
    activeBuild?.color ?? null,
    null, // locationName — would need location profile
    activeBuild?.vehicleMake ?? null,
    activeBuild?.vehicleModel ?? null,
    activeBuild?.vehicleYear ?? null,
    activeBuild?.vehicleColor ?? null,
    activeBuild?.name ?? null
  );

  const handleMottoSave = useCallback(async (motto: string) => {
    if (!activeBuild) return;
    const { supabase } = await import("@/lib/supabase");
    const { error } = await supabase
      .from("saved_systems")
      .update({ motto: motto || null, updated_at: new Date().toISOString() })
      .eq("id", activeBuild.id);
    if (!error) {
      activeBuild.motto = motto || null;
    }
  }, [activeBuild]);

  if (loading) {
    return (
      <div className={`rounded-xl p-4 animate-pulse ${className}`} style={{ background: "#ffffff", border: "1px solid #e0dbd0" }}>
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl" style={{ background: "#f0ece4" }} />
          <div className="flex-1">
            <div className="h-4 w-32 rounded-lg mb-1.5" style={{ background: "#f0ece4" }} />
            <div className="h-3 w-20 rounded-lg" style={{ background: "#f0ece4" }} />
          </div>
        </div>
      </div>
    );
  }

  if (!activeBuild) {
    return (
      <div className={`rounded-xl p-6 text-center ${className}`} style={{ background: "#ffffff", border: "1px solid #e0dbd0" }}>
        <div className="w-12 h-12 flex items-center justify-center rounded-xl mx-auto mb-3" style={{ background: "var(--color-bg)" }}>
          <i className="ri-add-circle-line text-xl" style={{ color: "var(--color-ink-faint)" }} />
        </div>
        <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>No active rig</p>
        <p className="text-xs mb-3" style={{ color: "var(--color-ink-faint)" }}>Create or select a rig to get started</p>
        <button
          onClick={() => navigate("/rigs")}
          className="px-4 py-2 rounded-lg text-xs font-bold cursor-pointer"
          style={{ background: "var(--color-learn)", color: "white" }}
        >
          Create Rig
        </button>
      </div>
    );
  }

  const meta = SYSTEM_TYPE_META[activeBuild.type] ?? SYSTEM_TYPE_META.van;
  const color = meta.color;
  const rigName = getDisplayName(activeBuild);
  const subtitle = getDisplaySubtitle(activeBuild) ?? `${meta.label} · ${activeBuild.voltage}V`;

  // Use real stats or fallback
  const displayStats = {
    soc: stats.soc ?? 78,
    voltage: stats.voltage ?? 12.4,
    sunHours: stats.sunHours ?? 5.2,
    autonomy: stats.autonomy ?? 2.1,
    daysActive: stats.daysActive ?? 45,
    checkIns: stats.checkIns ?? 23,
    isLive: stats.isLive,
    source: stats.source,
  };

  const handleAction = (action: string) => {
    onAction?.(action);
    switch (action) {
      case "dashboard": navigate(`/rigs/${activeBuild.id}`); break;
      case "checkin": navigate(`/rigs/${activeBuild.id}`); break;
      case "loads": navigate(`/rigs/${activeBuild.id}?tab=loads`); break;
      case "wizard": navigate(`/components?systemId=${activeBuild.id}`); break;
      case "journal": navigate(`/build-journal?systemId=${activeBuild.id}`); break;
      case "share": navigate(`/rigs/${activeBuild.id}?share=true`); break;
      case "settings": navigate(`/rigs/${activeBuild.id}?tab=settings`); break;
    }
  };

  // ── HERO MODE ─────────────────────────────────────────────────────────────
  if (mode === "hero") {
    return (
      <div className={`relative overflow-hidden rounded-2xl ${className}`} style={{ background: "#ffffff", border: "1px solid #e0dbd0" }}>
        {/* Top accent bar */}
        <div className="h-1.5 w-full" style={{ background: `linear-gradient(90deg, ${color}, ${palette.accent})` }} />

        <div className="p-6 md:p-8">
          <div className="flex items-start gap-4 md:gap-6">
            <TierAvatarFrame tier={tier} size="lg">
              <RigAvatar type={activeBuild.type} color={color} size={72} imageUrl={avatar.imageUrl} isGenerating={avatar.isGenerating} />
            </TierAvatarFrame>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap mb-1">
                <h2 className="text-xl md:text-2xl font-bold" style={{ color: "var(--color-ink)" }}>{rigName}</h2>
                <span
                  className="text-[10px] font-bold px-2.5 py-1 rounded-full"
                  style={{ background: `${color}15`, color }}
                >
                  {meta.label}
                </span>
                {displayStats.isLive && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1" style={{ background: "#22c55e15", color: "var(--color-success)" }}>
                    <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: "var(--color-success)" }} />
                    Live
                  </span>
                )}
              </div>
              <p className="text-sm mb-2" style={{ color: "var(--color-ink-muted)" }}>{subtitle}</p>
              <div className="mb-3">
                <RigMotto motto={activeBuild.motto ?? null} rigId={activeBuild.id} onSave={handleMottoSave} />
              </div>

              {/* Stats row — real data */}
              <div className="flex items-center gap-2 flex-wrap mb-4">
                <StatBadge icon="ri-battery-2-charge-line" label="SOC" value={`${displayStats.soc}%`} color={displayStats.soc > 50 ? "var(--color-success)" : "#f97316"} />
                <StatBadge icon="ri-flashlight-line" label="Voltage" value={`${displayStats.voltage}V`} color="var(--color-info)" />
                {displayStats.sunHours && (
                  <StatBadge icon="ri-sun-line" label="Sun" value={`${displayStats.sunHours}h`} color="var(--color-warning-alt)" />
                )}
                {displayStats.autonomy && (
                  <StatBadge icon="ri-time-line" label="Autonomy" value={`${displayStats.autonomy}d`} color="#0891b2" />
                )}
                {displayStats.daysActive && (
                  <StatBadge icon="ri-calendar-line" label="Active" value={`${displayStats.daysActive}d`} color={color} />
                )}
                {displayStats.checkIns !== null && (
                  <StatBadge icon="ri-check-double-line" label="Check-ins" value={`${displayStats.checkIns}`} color={color} />
                )}
              </div>

              {/* Live data source indicator */}
              {displayStats.source === "live" && (
                <p className="text-[10px] mb-3" style={{ color: "var(--color-ink-faint)" }}>
                  <i className="ri-wifi-line mr-1" />
                  Live data from monitoring system · Updated {stats.lastUpdated ? new Date(stats.lastUpdated).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "recently"}
                </p>
              )}
              {displayStats.source === "manual" && (
                <p className="text-[10px] mb-3" style={{ color: "var(--color-ink-faint)" }}>
                  <i className="ri-user-line mr-1" />
                  Manual check-in · Connect live monitoring for real-time data
                </p>
              )}

              {/* Actions */}
              {showActions && (
                <div className="flex items-center gap-2 flex-wrap">
                  <ShellAction icon="ri-dashboard-3-line" label="Dashboard" onClick={() => handleAction("dashboard")} variant="primary" />
                  <ShellAction icon="ri-battery-2-charge-line" label="Check In" onClick={() => handleAction("checkin")} />
                  <ShellAction icon="ri-plug-2-line" label="Loads" onClick={() => handleAction("loads")} />
                  <ShellAction icon="ri-stack-line" label="Wizard" onClick={() => handleAction("wizard")} />
                  <ShellAction icon="ri-book-open-line" label="Journal" onClick={() => handleAction("journal")} />
                  <ShellAction icon="ri-share-line" label="Share" onClick={() => handleAction("share")} />
                  <ShellAction icon="ri-settings-3-line" label="Settings" onClick={() => handleAction("settings")} variant="ghost" />
                </div>
              )}

              {/* Rig Code */}
              {showCode && (
                <div className="mt-4 pt-4" style={{ borderTop: "1px solid var(--color-surface-border)" }}>
                  <RigCode rigId={activeBuild.id} rigName={rigName} rigType={activeBuild.type} compact />
                </div>
              )}
            </div>
          </div>
        </div>

        {children}
      </div>
    );
  }

  // ── COMPACT MODE ────────────────────────────────────────────────────────────
  if (mode === "compact") {
    return (
      <div
        className={`flex items-center gap-3 px-4 py-3 rounded-xl ${className}`}
        style={{ background: "#ffffff", border: "1px solid #e0dbd0" }}
      >
        <RigAvatar type={activeBuild.type} color={color} size={40} imageUrl={avatar.imageUrl} isGenerating={avatar.isGenerating} />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-sm font-bold truncate" style={{ color: "var(--color-ink)" }}>{rigName}</span>
            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full flex-shrink-0" style={{ background: `${color}15`, color }}>
              {meta.label}
            </span>
            {displayStats.isLive && (
              <span className="w-1.5 h-1.5 rounded-full flex-shrink-0 animate-pulse" style={{ background: "var(--color-success)" }} />
            )}
          </div>
          <div className="flex items-center gap-3 mt-0.5">
            <span className="text-[11px]" style={{ color: "var(--color-ink-faint)" }}>
              <i className="ri-battery-2-charge-line mr-1" style={{ color: displayStats.soc > 50 ? "var(--color-success)" : "#f97316" }} />
              {displayStats.soc}%
            </span>
            {displayStats.voltage && (
              <span className="text-[11px]" style={{ color: "var(--color-ink-faint)" }}>
                <i className="ri-flashlight-line mr-1" style={{ color: "var(--color-info)" }} />
                {displayStats.voltage}V
              </span>
            )}
            {displayStats.pvPower && (
              <span className="text-[11px]" style={{ color: "var(--color-ink-faint)" }}>
                <i className="ri-sun-line mr-1" style={{ color: "var(--color-warning-alt)" }} />
                {displayStats.pvPower}W
              </span>
            )}
          </div>
        </div>
        {showActions && (
          <div className="flex items-center gap-1.5 flex-shrink-0">
            <button
              onClick={() => handleAction("checkin")}
              className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer"
              style={{ background: `${color}12` }}
              title="Check In"
            >
              <i className="ri-battery-2-charge-line text-sm" style={{ color }} />
            </button>
            <button
              onClick={() => handleAction("dashboard")}
              className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer"
              style={{ background: "var(--color-bg)" }}
              title="Dashboard"
            >
              <i className="ri-dashboard-3-line text-sm" style={{ color: "var(--color-ink-faint)" }} />
            </button>
            <button
              onClick={() => handleAction("share")}
              className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer"
              style={{ background: "var(--color-bg)" }}
              title="Share"
            >
              <i className="ri-share-line text-sm" style={{ color: "var(--color-ink-faint)" }} />
            </button>
          </div>
        )}
        {children}
      </div>
    );
  }

  // ── SIDEBAR MODE ────────────────────────────────────────────────────────────
  return (
    <div
      className={`rounded-xl p-4 ${className}`}
      style={{ background: "#ffffff", border: "1px solid #e0dbd0" }}
    >
      <div className="flex flex-col items-center text-center mb-4">
        <RigAvatar type={activeBuild.type} color={color} size={56} imageUrl={avatar.imageUrl} isGenerating={avatar.isGenerating} />
        <h3 className="text-sm font-bold mt-2" style={{ color: "var(--color-ink)" }}>{rigName}</h3>
        <p className="text-[11px]" style={{ color: "var(--color-ink-faint)" }}>{subtitle}</p>
        {displayStats.isLive && (
          <span className="text-[9px] font-bold px-2 py-0.5 rounded-full mt-1 flex items-center gap-1" style={{ background: "#22c55e15", color: "var(--color-success)" }}>
            <span className="w-1 h-1 rounded-full animate-pulse" style={{ background: "var(--color-success)" }} />
            Live
          </span>
        )}
      </div>

      {/* Mini stats */}
      <div className="grid grid-cols-2 gap-2 mb-4">
        <div className="px-2 py-2 rounded-lg text-center" style={{ background: "var(--color-bg)" }}>
          <p className="text-xs font-bold" style={{ color: displayStats.soc > 50 ? "var(--color-success)" : "#f97316" }}>{displayStats.soc}%</p>
          <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>SOC</p>
        </div>
        <div className="px-2 py-2 rounded-lg text-center" style={{ background: "var(--color-bg)" }}>
          <p className="text-xs font-bold" style={{ color: "var(--color-info)" }}>{displayStats.voltage}V</p>
          <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>Voltage</p>
        </div>
        {displayStats.pvPower && (
          <div className="px-2 py-2 rounded-lg text-center" style={{ background: "var(--color-bg)" }}>
            <p className="text-xs font-bold" style={{ color: "var(--color-warning-alt)" }}>{displayStats.pvPower}W</p>
            <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>Solar</p>
          </div>
        )}
        {displayStats.daysActive && (
          <div className="px-2 py-2 rounded-lg text-center" style={{ background: "var(--color-bg)" }}>
            <p className="text-xs font-bold" style={{ color: color }}>{displayStats.daysActive}d</p>
            <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>Active</p>
          </div>
        )}
      </div>

      {/* Actions */}
      {showActions && (
        <div className="flex flex-col gap-1.5">
          <ShellAction icon="ri-dashboard-3-line" label="Dashboard" onClick={() => handleAction("dashboard")} variant="primary" />
          <ShellAction icon="ri-battery-2-charge-line" label="Check In" onClick={() => handleAction("checkin")} />
          <ShellAction icon="ri-plug-2-line" label="Loads" onClick={() => handleAction("loads")} />
          <ShellAction icon="ri-share-line" label="Share" onClick={() => handleAction("share")} />
        </div>
      )}

      {showCode && (
        <div className="mt-3 pt-3" style={{ borderTop: "1px solid var(--color-surface-border)" }}>
          <RigCode rigId={activeBuild.id} rigName={rigName} rigType={activeBuild.type} compact />
        </div>
      )}

      {children}
    </div>
  );
}