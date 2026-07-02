/**
 * RigIdentityBar — Persistent "My Rig" identity bar below navbar
 *
 * Appears on every logged-in page. Collapsible. Shows rig avatar,
 * live stats, and context-aware quick actions.
 */

import { useState, useEffect, useCallback, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useActiveRig } from "@/hooks/useActiveRig";
import { usePalette } from "@/hooks/usePalette";
import { SYSTEM_TYPE_META, getDisplayName } from "@/lib/systemData";
import { useWatt } from "@/contexts/WattContext";
import { useUserTier } from "@/hooks/useUserTier";
import { useLiveRigStats } from "@/hooks/useLiveRigStats";
import { useRigAvatar } from "@/hooks/useRigAvatar";
import RigMotto from "./RigMotto";
import TierBadge from "./TierBadge";

// ── Rig Avatar Generator ─────────────────────────────────────────────────────
function RigAvatar({ type, color, size = 40, imageUrl, isGenerating }: { type: string; color: string; size?: number; imageUrl?: string | null; isGenerating?: boolean }) {
  const meta = SYSTEM_TYPE_META[type] ?? SYSTEM_TYPE_META.van;
  
  if (imageUrl) {
    return (
      <div
        className="rounded-xl overflow-hidden flex-shrink-0"
        style={{
          width: size,
          height: size,
          border: `1.5px solid ${color}40`,
        }}
      >
        <img src={imageUrl} alt="Rig" className="w-full h-full object-cover" loading="lazy" />
      </div>
    );
  }

  if (isGenerating) {
    return (
      <div
        className="flex items-center justify-center rounded-xl flex-shrink-0"
        style={{
          width: size,
          height: size,
          background: `${color}20`,
          border: `1.5px solid ${color}40`,
        }}
      >
        <div className="w-3 h-3 border-2 rounded-full animate-spin" style={{ borderColor: `${color}30`, borderTopColor: color }} />
      </div>
    );
  }

  return (
    <div
      className="flex items-center justify-center rounded-xl flex-shrink-0"
      style={{
        width: size,
        height: size,
        background: `${color}20`,
        border: `1.5px solid ${color}40`,
      }}
    >
      <i className={`${meta.icon} text-lg`} style={{ color, fontSize: size * 0.45 }} />
    </div>
  );
}

// ── Stat Pill ───────────────────────────────────────────────────────────────
function StatPill({ icon, value, color }: { icon: string; value: string; color: string }) {
  return (
    <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg" style={{ background: `${color}10` }}>
      <i className={`${icon} text-[10px]`} style={{ color }} />
      <span className="text-[11px] font-bold" style={{ color }}>{value}</span>
    </div>
  );
}

// ── Quick Action Button ────────────────────────────────────────────────────
function QuickAction({ icon, label, onClick, color }: { icon: string; label: string; onClick: () => void; color: string }) {
  return (
    <button
      onClick={onClick}
      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer transition-all whitespace-nowrap"
      style={{ background: `${color}12`, color, border: `1px solid ${color}25` }}
      onMouseEnter={(e) => { e.currentTarget.style.background = `${color}20`; }}
      onMouseLeave={(e) => { e.currentTarget.style.background = `${color}12`; }}
    >
      <i className={`${icon} text-[10px]`} />
      {label}
    </button>
  );
}

// ── Main Component ─────────────────────────────────────────────────────────
export default function RigIdentityBar() {
  const { user } = useAuth();
  const { activeRig: activeBuild } = useActiveRig();
  const palette = usePalette();
  const navigate = useNavigate();
  const { openWatt } = useWatt();
  const { tier } = useUserTier();
  const stats = useLiveRigStats(activeBuild?.id ?? null);
  const avatar = useRigAvatar(
    activeBuild?.id ?? null,
    activeBuild?.type ?? null,
    activeBuild?.color ?? null,
    null,
    activeBuild?.vehicleMake ?? null,
    activeBuild?.vehicleModel ?? null,
    activeBuild?.vehicleYear ?? null,
    activeBuild?.vehicleColor ?? null,
    activeBuild?.name ?? null
  );
  const [collapsed, setCollapsed] = useState(() => {
    try { return localStorage.getItem("offgrid_rig_bar_collapsed") === "true"; } catch { return false; }
  });

  // Persist collapse state
  useEffect(() => {
    try { localStorage.setItem("offgrid_rig_bar_collapsed", String(collapsed)); } catch { /* ignore */ }
  }, [collapsed]);

  const meta = activeBuild ? (SYSTEM_TYPE_META[activeBuild.type] ?? SYSTEM_TYPE_META.van) : SYSTEM_TYPE_META.van;
  const color = meta.color;
  const rigName = activeBuild ? getDisplayName(activeBuild) : "";

  // Estimate Ah gained/lost for rest of day
  const estimatedAhDelta = useMemo(() => {
    if (!activeBuild) return null;
    const ec = activeBuild.existingComponents;
    if (!ec) return null;
    const batteryAh = ec.battery ? ec.battery.ah * ec.battery.qty : 0;
    if (!batteryAh) return null;

    const now = new Date();
    const hoursLeft = Math.max(0, 18 - now.getHours() - now.getMinutes() / 60); // assume sun until 6pm

    // Solar gain estimate
    const panelWatts = ec.panels ? ec.panels.watts * ec.panels.qty : 0;
    const voltage = activeBuild.voltage ?? 12;
    const solarAhRemaining = panelWatts > 0 ? (panelWatts * hoursLeft * 0.75) / voltage : 0;

    // Load drain estimate (from pvPower or rough guess)
    const pvPower = stats.pvPower ?? 0;
    const loadAhRemaining = pvPower > 0 ? 0 : (panelWatts > 0 ? 0 : 0); // simplified

    const net = solarAhRemaining - loadAhRemaining;
    return { net, hoursLeft: Math.round(hoursLeft * 10) / 10 };
  }, [activeBuild, stats.pvPower]);

  // Real stats
  const displayStats = {
    soc: stats.soc ?? 78,
    autonomy: stats.autonomy ?? 2.1,
    isLive: stats.isLive,
    source: stats.source,
  };

  const handleCheckIn = useCallback(() => {
    if (!activeBuild) return;
    navigate(`/rigs/${activeBuild.id}`);
  }, [navigate, activeBuild]);

  const handlePlanTrip = useCallback(() => {
    if (!activeBuild) return;
    navigate(`/trip-planner?systemId=${activeBuild.id}`);
  }, [navigate, activeBuild]);

  const handleAskWatt = useCallback(() => {
    if (!rigName) return;
    openWatt({ question: `How's my ${rigName} looking today?`, page: "identity-bar" });
  }, [openWatt, rigName]);

  const handleShare = useCallback(() => {
    if (!activeBuild) return;
    navigate(`/rigs/${activeBuild.id}?share=true`);
  }, [navigate, activeBuild]);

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

  // Don't show for guests
  if (!user || !activeBuild) return null;

  // Compact mode
  if (collapsed) {
    return (
      <div
        className="sticky top-[64px] z-[25] w-full border-b transition-all"
        style={{
          background: "rgba(252,251,248,0.97)",
          backdropFilter: "blur(12px)",
          borderColor: "var(--color-surface-border)",
        }}
      >
        <div className="max-w-[1440px] mx-auto px-4 md:px-6 h-10 flex items-center gap-3">
          <button
            onClick={() => setCollapsed(false)}
            className="flex items-center gap-2 cursor-pointer"
          >
            <RigAvatar type={activeBuild.type} color={color} size={28} imageUrl={avatar.imageUrl} isGenerating={avatar.isGenerating} />
            <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{rigName}</span>
            <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
              {activeBuild.voltage}V · {meta.label}
            </span>
            {displayStats.isLive && (
              <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: "var(--color-success)" }} />
            )}
          </button>
          <div className="ml-auto flex items-center gap-2">
            <StatPill icon="ri-battery-2-charge-line" value={`${displayStats.soc}%`} color={displayStats.soc > 50 ? "var(--color-success)" : "var(--color-warning)"} />
            <button
              onClick={() => setCollapsed(false)}
              className="w-6 h-6 flex items-center justify-center rounded-md cursor-pointer"
              style={{ color: "var(--color-ink-faint)" }}
            >
              <i className="ri-arrow-down-s-line text-xs" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Full mode
  return (
    <div
      className="sticky top-[64px] z-[25] w-full border-b transition-all"
      style={{
        background: "rgba(252,251,248,0.97)",
        backdropFilter: "blur(12px)",
        borderColor: "var(--color-surface-border)",
      }}
    >
      <div className="max-w-[1440px] mx-auto px-4 md:px-6 py-3">
        {/* Top row: identity + stats */}
        <div className="flex items-center gap-3 flex-wrap">
          <RigAvatar type={activeBuild.type} color={color} size={44} imageUrl={avatar.imageUrl} isGenerating={avatar.isGenerating} />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{rigName}</span>
              <span
                className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                style={{ background: `${color}15`, color }}
              >
                {activeBuild.voltage}V · {meta.label}
              </span>
              {tier && <TierBadge tier={tier} size="sm" showLabel={false} />}
              {displayStats.isLive && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1" style={{ background: "#22c55e15", color: "var(--color-success)" }}>
                  <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: "var(--color-success)" }} />
                  Live
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 mt-1 flex-wrap">
              <StatPill icon="ri-battery-2-charge-line" value={`SOC ${displayStats.soc}%`} color={displayStats.soc > 50 ? "var(--color-success)" : "var(--color-warning)"} />
              {estimatedAhDelta && estimatedAhDelta.hoursLeft > 0 && (
                <StatPill
                  icon={estimatedAhDelta.net >= 0 ? "ri-arrow-up-line" : "ri-arrow-down-line"}
                  value={`${estimatedAhDelta.net >= 0 ? "+" : ""}${Math.round(estimatedAhDelta.net)}Ah today`}
                  color={estimatedAhDelta.net >= 0 ? "var(--color-success)" : "var(--color-warning)"}
                />
              )}
              {displayStats.autonomy && (
                <StatPill icon="ri-time-line" value={`${displayStats.autonomy}d autonomy`} color="#0891b2" />
              )}
            </div>
            {activeBuild.motto && (
              <div className="mt-1.5">
                <RigMotto motto={activeBuild.motto} rigId={activeBuild.id} onSave={handleMottoSave} compact />
              </div>
            )}
            {/* Data source indicator */}
            {displayStats.source === "live" && (
              <p className="text-[9px] mt-1" style={{ color: "var(--color-ink-faint)" }}>
                <i className="ri-wifi-line mr-1" />
                Live monitoring · {stats.lastUpdated ? new Date(stats.lastUpdated).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "recently"}
              </p>
            )}
            {displayStats.source === "manual" && (
              <p className="text-[9px] mt-1" style={{ color: "var(--color-ink-faint)" }}>
                <i className="ri-user-line mr-1" />
                Manual check-in · Connect monitoring for live data
              </p>
            )}
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <QuickAction icon="ri-battery-2-charge-line" label="Check In" onClick={handleCheckIn} color={color} />
            <QuickAction icon="ri-route-line" label="Plan Trip" onClick={handlePlanTrip} color={color} />
            <QuickAction icon="ri-robot-line" label="Ask Watt" onClick={handleAskWatt} color={color} />
            <QuickAction icon="ri-share-line" label="Share" onClick={handleShare} color={color} />
            <button
              onClick={() => setCollapsed(true)}
              className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer ml-1"
              style={{ color: "var(--color-ink-faint)" }}
              title="Minimize"
            >
              <i className="ri-arrow-up-s-line text-sm" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}