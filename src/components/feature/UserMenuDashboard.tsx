/**
 * UserMenuDashboard — Account-only dropdown panel.
 *
 * No navigation duplication — the sidebar is the nav.
 * This panel is purely for: rig widget, quick actions, account status,
 * recent activity, billing, workspaces, and sign-out.
 */

import { useState, useEffect, useRef, useCallback } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useActiveRig } from "@/hooks/useActiveRig";
import { usePalette } from "@/hooks/usePalette";
import { useWatt } from "@/contexts/WattContext";
import { useToast } from "@/contexts/ToastContext";
import { SYSTEM_TYPE_META, getDisplayName } from "@/lib/systemData";
import { supabase } from "@/lib/supabase";
import { useChangelogBadge } from "@/hooks/useChangelogBadge";
import { useViewAs } from "@/components/feature/ProfileSwitcher";
import { useUserTier } from "@/hooks/useUserTier";
import RigCode from "./RigCode";
import RigMotto from "./RigMotto";
import SafetyModeToggle from "@/components/feature/SafetyModeToggle";

// ── Tier badge colours ────────────────────────────────────────────────────────
const TIER_BADGE: Record<string, { bg: string; color: string; label: string; icon: string }> = {
  scout:     { bg: "var(--color-surface-muted)", color: "var(--color-ink-muted)", label: "Scout",        icon: "ri-compass-3-line" },
  builder:   { bg: "var(--color-success-10)",    color: "var(--color-success)",   label: "Builder",      icon: "ri-hammer-line" },
  traveller: { bg: "var(--color-warm-10)",       color: "var(--color-warm)",      label: "Traveller",    icon: "ri-road-map-line" },
  vanlifer:  { bg: "var(--color-build-10)",      color: "var(--color-build)",     label: "Vanlifer",     icon: "ri-car-washing-line" },
  fleet:     { bg: "var(--color-premium-10)",    color: "var(--color-premium)",   label: "Fleet",        icon: "ri-building-4-line" },
  convoy:    { bg: "var(--color-success-10)",    color: "var(--color-success)",   label: "Builder",      icon: "ri-hammer-line" },
  outfitter: { bg: "var(--color-build-10)",      color: "var(--color-build)",     label: "Vanlifer",     icon: "ri-car-washing-line" },
  admin:     { bg: "var(--color-success-10)",    color: "var(--color-success)",   label: "Admin",        icon: "ri-shield-user-line" },
  free:      { bg: "var(--color-surface-muted)", color: "var(--color-ink-muted)", label: "Scout",        icon: "ri-compass-3-line" },
  test_acc:  { bg: "var(--color-connect-10)",    color: "var(--color-connect)",   label: "Test Account", icon: "ri-test-tube-line" },
};

function getTierBadge(role: string | null | undefined, accent: string) {
  const r = role ?? "free";
  return TIER_BADGE[r] ?? { bg: `${accent}15`, color: accent, label: r.toUpperCase(), icon: "ri-user-line" };
}

// ── Activity types ────────────────────────────────────────────────────────────
interface RecentActivity {
  id: string; type: string; icon: string; color: string; text: string; time: string;
}

function formatTimeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return `${Math.floor(days / 7)}w ago`;
}

const STATUS_OPTIONS = [
  { id: "online",     label: "Online",     icon: "ri-wifi-line",      color: "var(--color-success)" },
  { id: "building",   label: "Building",   icon: "ri-hammer-line",    color: "var(--color-warning)" },
  { id: "travelling", label: "Travelling", icon: "ri-route-line",     color: "var(--color-warning-alt)" },
  { id: "offline",    label: "Offline",    icon: "ri-wifi-off-line",  color: "#a0b0a4" },
];

interface UserMenuDashboardProps {
  open: boolean;
  onClose: () => void;
  onSignOut: () => void;
  submissionSummary: { pending: number; hasResponse: boolean };
}

export default function UserMenuDashboard({ open, onClose, onSignOut, submissionSummary }: UserMenuDashboardProps) {
  const { user, profile, authReady } = useAuth();
  const { activeRig: activeBuild, allRigs: allBuilds } = useActiveRig();
  const palette = usePalette();
  const { openWatt } = useWatt();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const { hasNew: changelogHasNew, markSeen: markChangelogSeen } = useChangelogBadge();
  const simulatedRole = useViewAs();
  const isSimulating = simulatedRole !== "admin";
  const menuRef = useRef<HTMLDivElement>(null);
  const { tier, isPaid } = useUserTier();

  const [status, setStatus] = useState("online");
  const [statusSaving, setStatusSaving] = useState(false);
  const [showRigSwitcher, setShowRigSwitcher] = useState(false);
  const [showCode, setShowCode] = useState(false);
  const [recentActivity, setRecentActivity] = useState<RecentActivity[]>([]);
  const [activityLoading, setActivityLoading] = useState(true);
  const [signOutConfirm, setSignOutConfirm] = useState(false);
  const [portalLoading, setPortalLoading] = useState(false);
  const [referralCopied, setReferralCopied] = useState(false);
  const [wattUsed, setWattUsed] = useState<number | null>(null);
  const [monitoringLive, setMonitoringLive] = useState<{ soc: number; voltage: number } | null>(null);

  const accent = palette.primary;
  const tierBadge = getTierBadge(isSimulating ? simulatedRole : (tier ?? "free"), accent);

  const subStatus = (profile as Record<string, unknown> | null)?.stripe_subscription_status as string | null;
  const isPastDue = subStatus === "past_due";
  const isCanceled = subStatus === "canceled";
  const isFoundingMember = !!(profile as Record<string, unknown> | null)?.is_founding_member;
  const foundingNumber = (profile as Record<string, unknown> | null)?.founding_number as number | null;
  const foundingTier = (profile as Record<string, unknown> | null)?.founding_tier as string | null;
  const referralCode = (profile as Record<string, unknown> | null)?.referral_code as string | null;
  const wattLimit = isPaid ? null : 3;

  // Load persisted status
  useEffect(() => {
    if (!profile) return;
    const savedStatus = (profile as { status?: string }).status;
    if (savedStatus) setStatus(savedStatus);
  }, [profile]);

  // Load Watt usage + monitoring + activity
  useEffect(() => {
    if (!open || !user) return;
    setActivityLoading(true);

    const monthStart = new Date();
    monthStart.setDate(1); monthStart.setHours(0, 0, 0, 0);
    supabase.from("usage_events")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("event_type", "watt_question")
      .gte("created_at", monthStart.toISOString())
      .then(({ count }) => setWattUsed(count ?? 0));

    supabase.from("soc_history")
      .select("soc_pct, recorded_at")
      .eq("user_id", user.id)
      .order("recorded_at", { ascending: false })
      .limit(1)
      .maybeSingle()
      .then(({ data }) => {
        if (data) setMonitoringLive({ soc: data.soc_pct as number, voltage: 0 });
      });

    const loadActivity = async () => {
      const activities: RecentActivity[] = [];
      const [socData, journalData, tripData, postData] = await Promise.all([
        supabase.from("soc_history").select("soc_pct, recorded_at").eq("user_id", user.id).order("recorded_at", { ascending: false }).limit(1),
        supabase.from("build_journal_entries").select("title, created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(1),
        supabase.from("trips").select("name, created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(1),
        supabase.from("community_posts").select("title, created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(1),
      ]);
      if (socData.data?.[0]) activities.push({ id: "soc", type: "checkin", icon: "ri-battery-2-charge-line", color: "var(--color-success)", text: `Checked in — SOC ${socData.data[0].soc_pct}%`, time: formatTimeAgo(socData.data[0].recorded_at) });
      if (journalData.data?.[0]) activities.push({ id: "journal", type: "journal", icon: "ri-book-open-line", color: "var(--color-learn)", text: `Logged ${journalData.data[0].title}`, time: formatTimeAgo(journalData.data[0].created_at) });
      if (tripData.data?.[0]) activities.push({ id: "trip", type: "trip", icon: "ri-route-line", color: "var(--color-warning-alt)", text: `Planned trip to ${tripData.data[0].name}`, time: formatTimeAgo(tripData.data[0].created_at) });
      if (postData.data?.[0]) activities.push({ id: "post", type: "post", icon: "ri-discuss-line", color: "var(--color-info)", text: `Posted "${postData.data[0].title}"`, time: formatTimeAgo(postData.data[0].created_at) });
      setRecentActivity(activities);
      setActivityLoading(false);
    };
    loadActivity();
  }, [open, user, isPaid]);

  const handleMottoSave = useCallback(async (motto: string) => {
    if (!activeBuild) return;
    await supabase.from("saved_systems").update({ motto: motto || null, updated_at: new Date().toISOString() }).eq("id", activeBuild.id);
    activeBuild.motto = motto || null;
  }, [activeBuild]);

  const handleOpenPortal = useCallback(async () => {
    if (portalLoading) return;
    setPortalLoading(true);
    const portalTab = window.open("about:blank", "_blank");
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData?.session?.access_token;
      if (!token) {
        if (portalTab) portalTab.close();
        showToast("Session expired — please sign in again.", "error");
        setPortalLoading(false);
        return;
      }
      const supabaseUrl = import.meta.env.VITE_PUBLIC_SUPABASE_URL as string;
      const supabaseAnonKey = import.meta.env.VITE_PUBLIC_SUPABASE_ANON_KEY as string;
      const res = await fetch(`${supabaseUrl}/functions/v1/stripe-portal`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}`, "apikey": supabaseAnonKey },
        body: JSON.stringify({ returnUrl: window.location.href }),
      });
      const data = await res.json();
      if (data?.url) {
        onClose();
        if (portalTab) {
          portalTab.location.href = data.url;
          showToast("Billing portal opened in a new tab", "success");
        } else {
          window.location.href = data.url;
        }
      } else {
        if (portalTab) portalTab.close();
        showToast(data?.error ?? "Could not open billing portal. Please try again.", "error");
      }
    } catch (e) {
      if (portalTab) portalTab.close();
      showToast(`Error: ${String(e)}`, "error");
    }
    setPortalLoading(false);
  }, [onClose, showToast, portalLoading]);

  const handleCopyReferral = useCallback(async () => {
    if (!referralCode) return;
    const url = `${window.location.origin}/signup?ref=${referralCode}`;
    await navigator.clipboard.writeText(url);
    setReferralCopied(true);
    setTimeout(() => setReferralCopied(false), 2500);
  }, [referralCode]);

  const handleSignOut = () => {
    if (!signOutConfirm) { setSignOutConfirm(true); setTimeout(() => setSignOutConfirm(false), 4000); return; }
    onSignOut();
  };

  // Guest menu
  if (!user || !authReady) {
    return (
      <div
        ref={menuRef}
        className="absolute right-0 top-[calc(100%+8px)] w-[320px] max-w-[calc(100vw-32px)] rounded-2xl z-[60] flex flex-col p-5"
        style={{
          background: "var(--color-card)",
          border: "1px solid var(--color-border-light)",
          boxShadow: "0 24px 64px color-mix(in srgb, #000 12%, transparent), 0 8px 24px color-mix(in srgb, #000 8%, transparent)",
          maxHeight: "calc(100vh - 90px)",
          overflowY: "auto",
          overflowX: "hidden",
        }}
      >
        {/* Mobile close */}
        <div className="md:hidden flex items-center justify-end mb-2">
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-full cursor-pointer" style={{ background: "var(--color-bg)", border: "1px solid var(--color-surface-border)" }} aria-label="Close menu">
            <i className="ri-close-line text-sm" style={{ color: "var(--color-ink-muted)" }} />
          </button>
        </div>

        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "var(--color-learn)15" }}>
            <i className="ri-user-line text-lg" style={{ color: "var(--color-learn)" }} />
          </div>
          <div>
            <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Welcome, member</p>
            <p className="text-[11px]" style={{ color: "var(--color-ink-faint)" }}>Sign in to access your rigs and trips</p>
          </div>
        </div>

        <div className="flex flex-col gap-2 mb-4">
          <Link to="/auth?intent=signup" onClick={onClose} className="flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap" style={{ background: "var(--color-learn)" }}>
            <i className="ri-user-add-line" />Join Free — 30 Seconds
          </Link>
          <Link to="/auth" onClick={onClose} className="flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold cursor-pointer whitespace-nowrap border" style={{ borderColor: "var(--color-surface-border)", color: "var(--color-ink-muted)" }}>
            <i className="ri-login-box-line" />Sign In
          </Link>
        </div>
      </div>
    );
  }

  const rigMeta = activeBuild ? (SYSTEM_TYPE_META[activeBuild.type] ?? SYSTEM_TYPE_META.van) : null;
  const rigColor = rigMeta?.color ?? accent;
  const rigName = activeBuild ? getDisplayName(activeBuild) : "No active rig";

  const handleSwitchRig = (rigId: string) => {
    navigate(`/rigs/${rigId}`);
    onClose();
    showToast("Rig switched", "success");
  };

  return (
    <div
      ref={menuRef}
      className="absolute right-0 top-[calc(100%+8px)] w-[380px] max-w-[calc(100vw-32px)] rounded-2xl z-[60] flex flex-col"
      style={{
        background: "white",
        border: "1px solid var(--color-surface-border)",
        boxShadow: "0 24px 64px color-mix(in srgb, #000 12%, transparent), 0 8px 24px color-mix(in srgb, #000 8%, transparent)",
        maxHeight: "calc(100vh - 90px)",
        overflowY: "auto",
        overflowX: "hidden",
      }}
    >
      {/* Mobile close */}
      <div className="md:hidden flex items-center justify-end px-3 pt-3">
        <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-full cursor-pointer" style={{ background: "var(--color-bg)", border: "1px solid var(--color-surface-border)" }} aria-label="Close menu">
          <i className="ri-close-line text-sm" style={{ color: "var(--color-ink-muted)" }} />
        </button>
      </div>

      {/* PAST DUE ALERT */}
      {isPastDue && (
        <div className="mx-3 mt-3 flex items-center gap-2.5 px-3 py-2.5 rounded-xl" style={{ background: "color-mix(in srgb, var(--color-danger) 8%, transparent)", border: "1px solid color-mix(in srgb, var(--color-danger) 25%, transparent)" }}>
          <i className="ri-error-warning-line text-[var(--color-danger)] text-sm flex-shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="text-[11px] font-bold text-[var(--color-danger)]">Payment failed</p>
            <p className="text-[10px] text-[var(--color-danger)]">Update your card to keep access</p>
          </div>
          <button onClick={handleOpenPortal} disabled={portalLoading} className="text-[10px] font-black px-2.5 py-1.5 rounded-lg cursor-pointer whitespace-nowrap text-white flex-shrink-0" style={{ background: "var(--color-danger)" }}>
            {portalLoading ? <i className="ri-loader-4-line animate-spin text-xs" /> : "Fix now"}
          </button>
        </div>
      )}

      {/* SUBSCRIPTION STATUS */}
      {isPaid && !isPastDue && (
        <div className="mx-3 mt-3 rounded-xl overflow-hidden" style={{ border: `1px solid ${tierBadge.color}25` }}>
          {isFoundingMember && (
            <div className="flex items-center gap-2 px-3 py-2" style={{ background: "color-mix(in srgb, var(--color-secondary) 10%, transparent)", borderBottom: `1px solid color-mix(in srgb, var(--color-secondary) 20%, transparent)` }}>
              <i className="ri-vip-crown-fill text-xs" style={{ color: "var(--color-secondary)" }} />
              <p className="text-[10px] font-black" style={{ color: "color-mix(in srgb, var(--color-secondary) 80%, var(--color-ink))" }}>
                Founding {foundingTier ? foundingTier.charAt(0).toUpperCase() + foundingTier.slice(1) : "Member"}
                {foundingNumber ? ` #${foundingNumber}` : ""} · Price locked forever
              </p>
            </div>
          )}
          <div className="flex items-center gap-2.5 px-3 py-2.5" style={{ background: `${tierBadge.color}08` }}>
            <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${tierBadge.color}15` }}>
              <i className={`${tierBadge.icon} text-xs`} style={{ color: tierBadge.color }} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-success) 12%, transparent)", color: "var(--color-success)" }}>
                  <i className="ri-checkbox-circle-fill text-[8px] mr-0.5" />Active
                </span>
                {isCanceled && <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] text-[var(--color-danger)]">Canceled</span>}
              </div>
              <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
                {subStatus === "trialing" ? "Trial active" : "Subscription active"}
              </p>
            </div>
            <button onClick={handleOpenPortal} disabled={portalLoading} className="flex items-center gap-1 text-[10px] font-bold px-2.5 py-1.5 rounded-lg cursor-pointer whitespace-nowrap flex-shrink-0" style={{ border: `1px solid ${tierBadge.color}30`, color: tierBadge.color, background: `${tierBadge.color}08` }}>
              {portalLoading ? <i className="ri-loader-4-line animate-spin text-[10px]" /> : <i className="ri-settings-3-line text-[10px]" />}
              Manage
            </button>
          </div>
          {referralCode && (
            <button onClick={handleCopyReferral} className="w-full flex items-center gap-2 px-3 py-2 text-left cursor-pointer transition-colors" style={{ borderTop: `1px solid ${tierBadge.color}15`, background: referralCopied ? "rgba(22,163,74,0.06)" : "transparent" }}>
              <i className={`${referralCopied ? "ri-check-line text-[var(--color-success)]" : "ri-gift-line"} text-[10px] flex-shrink-0`} style={{ color: referralCopied ? "#16a34a" : "var(--color-ink-faint)" }} />
              <p className="text-[10px] flex-1" style={{ color: "var(--color-ink-faint)" }}>
                {referralCopied ? "Referral link copied!" : `Share your link · code ${referralCode}`}
              </p>
              <i className="ri-file-copy-line text-[9px] flex-shrink-0" style={{ color: "var(--color-ink-faint)" }} />
            </button>
          )}
        </div>
      )}

      {/* UPGRADE CTA (Scout only) */}
      {!isPaid && (
        <div className="mx-3 mt-3 rounded-xl overflow-hidden" style={{ border: "1px solid rgba(234,179,8,0.3)", background: "linear-gradient(135deg, rgba(234,179,8,0.06), rgba(249,115,22,0.04))" }}>
          <div className="flex items-center gap-2.5 px-3 py-2.5">
            <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "rgba(234,179,8,0.15)" }}>
              <i className="ri-vip-crown-line text-xs" style={{ color: "var(--color-secondary)" }} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[11px] font-black" style={{ color: "color-mix(in srgb, var(--color-secondary) 80%, var(--color-ink))" }}>You&apos;re on Scout (free)</p>
              <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>Founding Member spots still available</p>
            </div>
            <button onClick={() => { onClose(); navigate("/pricing"); }} className="text-[10px] font-black px-2.5 py-1.5 rounded-lg cursor-pointer whitespace-nowrap text-white flex-shrink-0" style={{ background: "#d97706" }}>
              Upgrade
            </button>
          </div>
          {wattUsed !== null && wattLimit !== null && (
            <div className="px-3 pb-2.5" style={{ borderTop: "1px solid rgba(234,179,8,0.15)" }}>
              <div className="flex items-center justify-between mb-1 pt-2">
                <div className="flex items-center gap-1">
                  <i className="ri-robot-line text-[10px]" style={{ color: "#d97706" }} />
                  <p className="text-[10px] font-semibold" style={{ color: "var(--color-ink-muted)" }}>Watt AI this month</p>
                </div>
                <p className="text-[10px] font-black" style={{ color: wattUsed >= wattLimit ? "var(--color-danger)" : "#d97706" }}>
                  {wattUsed}/{wattLimit}
                </p>
              </div>
              <div className="w-full h-1.5 rounded-full overflow-hidden" style={{ background: "color-mix(in srgb, var(--color-secondary) 15%, transparent)" }}>
                <div className="h-full rounded-full transition-all" style={{ width: `${Math.min(100, (wattUsed / wattLimit) * 100)}%`, background: wattUsed >= wattLimit ? "var(--color-danger)" : "var(--color-secondary)" }} />
              </div>
              {wattUsed >= wattLimit && (
                <p className="text-[9px] mt-1" style={{ color: "var(--color-danger)" }}>Limit reached · upgrade for unlimited</p>
              )}
            </div>
          )}
        </div>
      )}

      {/* RIG WIDGET */}
      <div className="px-4 pt-3 pb-3" style={{ background: `linear-gradient(135deg, ${rigColor}08 0%, white 60%)` }}>
        {activeBuild ? (
          <div className="flex items-start gap-3 cursor-pointer" onClick={() => { navigate(`/rigs/${activeBuild.id}`); onClose(); }}>
            <div className="w-12 h-12 flex items-center justify-center rounded-2xl flex-shrink-0" style={{ background: `${rigColor}18`, border: `2px solid ${rigColor}30` }}>
              <i className={`${rigMeta?.icon} text-xl`} style={{ color: rigColor }} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold truncate" style={{ color: "var(--color-ink)" }}>{rigName}</span>
                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full flex-shrink-0" style={{ background: `${rigColor}15`, color: rigColor }}>
                  {activeBuild.voltage}V
                </span>
              </div>
              <p className="text-[11px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>
                {rigMeta?.label} · {activeBuild.batteryAh}Ah · {activeBuild.panelW}W
              </p>
              <div className="mt-1.5">
                <RigMotto motto={activeBuild.motto ?? null} rigId={activeBuild.id} onSave={handleMottoSave} compact />
              </div>
              {monitoringLive && (
                <div className="flex items-center gap-2 mt-2">
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: "#22c55e15", color: "var(--color-success)" }}>
                    <i className="ri-battery-2-charge-line mr-1" />{monitoringLive.soc}%
                  </span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: "#38bdf815", color: "var(--color-info)" }}>
                    <i className="ri-flashlight-line mr-1" />{monitoringLive.voltage.toFixed(1)}V
                  </span>
                </div>
              )}
            </div>
            {allBuilds.length > 1 && (
              <button onClick={() => setShowRigSwitcher((v) => !v)} className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer flex-shrink-0" style={{ background: "var(--color-bg)", border: "1px solid var(--color-surface-border)" }}>
                <i className={showRigSwitcher ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} style={{ color: "var(--color-ink-faint)", fontSize: "12px" }} />
              </button>
            )}
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 flex items-center justify-center rounded-2xl flex-shrink-0" style={{ background: "var(--color-bg)" }}>
              <i className="ri-add-circle-line text-xl" style={{ color: "var(--color-ink-faint)" }} />
            </div>
            <div>
              <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>No active rig</p>
              <button onClick={() => { onClose(); navigate("/rigs"); }} className="text-[11px] font-bold mt-1 cursor-pointer" style={{ color: accent }}>
                Create your first rig →
              </button>
            </div>
          </div>
        )}
        {showRigSwitcher && allBuilds.length > 1 && (
          <div className="mt-2 space-y-1">
            {allBuilds.map((rig) => {
              const m = SYSTEM_TYPE_META[rig.type] ?? SYSTEM_TYPE_META.van;
              const isActive = rig.id === activeBuild?.id;
              return (
                <button key={rig.id} onClick={() => handleSwitchRig(rig.id)} className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-left cursor-pointer transition-colors" style={{ background: isActive ? `${m.color}10` : "transparent", border: isActive ? `1px solid ${m.color}25` : "1px solid transparent" }}>
                  <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${m.color}15` }}>
                    <i className={`${m.icon} text-xs`} style={{ color: m.color }} />
                  </div>
                  <span className="text-xs font-medium flex-1" style={{ color: "var(--color-ink)" }}>{getDisplayName(rig)}</span>
                  {isActive && <i className="ri-check-line text-xs" style={{ color: m.color }} />}
                </button>
              );
            })}
          </div>
        )}
      </div>


      <div className="px-4 py-2 flex items-center gap-2 overflow-x-auto" style={{ borderBottom: "1px solid var(--color-surface-border)" }}>
        <span className="text-[10px] font-bold uppercase tracking-wider flex-shrink-0" style={{ color: "var(--color-ink-faint)" }}>Status</span>
        {statusSaving && <i className="ri-loader-4-line animate-spin text-[10px] flex-shrink-0" style={{ color: "var(--color-ink-faint)" }} />}
        {STATUS_OPTIONS.map((s) => (
          <button key={s.id} onClick={() => setStatus(s.id)} className="flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold cursor-pointer transition-all flex-shrink-0" style={{ background: status === s.id ? `${s.color}15` : "transparent", color: status === s.id ? s.color : "var(--color-ink-faint)", border: status === s.id ? `1px solid ${s.color}30` : "1px solid var(--color-surface-border)" }}>
            <i className={`${s.icon} text-[9px]`} />{s.label}
          </button>
        ))}
      </div>

      {/* RECENT ACTIVITY */}
      <div className="px-4 py-2">
        <p className="text-[10px] font-bold uppercase tracking-wider mb-2" style={{ color: "var(--color-ink-faint)" }}>Recent</p>
        <div className="space-y-1.5">
          {activityLoading ? (
            <div className="flex items-center gap-2 px-2 py-1.5">
              <div className="w-6 h-6 rounded-md animate-pulse" style={{ background: "var(--color-bg)" }} />
              <div className="flex-1 h-3 rounded animate-pulse" style={{ background: "var(--color-bg)" }} />
            </div>
          ) : recentActivity.length > 0 ? (
            recentActivity.map((item) => (
              <div key={item.id} className="flex items-center gap-2 px-2 py-1.5 rounded-lg" style={{ background: "var(--color-bg)" }}>
                <div className="w-6 h-6 flex items-center justify-center rounded-md flex-shrink-0" style={{ background: `${item.color}15` }}>
                  <i className={`${item.icon} text-[10px]`} style={{ color: item.color }} />
                </div>
                <span className="text-[11px] flex-1" style={{ color: "var(--color-ink-muted)" }}>{item.text}</span>
                <span className="text-[9px] flex-shrink-0" style={{ color: "var(--color-ink-faint)" }}>{item.time}</span>
              </div>
            ))
          ) : (
            <p className="text-[11px] px-2 py-1.5" style={{ color: "var(--color-ink-faint)" }}>No recent activity yet</p>
          )}
        </div>
      </div>

      {/* ACCOUNT LINKS — no navigation duplication */}
      <div className="px-4 py-2" style={{ borderTop: "1px solid var(--color-surface-border)" }}>
        <p className="text-[10px] font-bold uppercase tracking-wider mb-1.5" style={{ color: "var(--color-ink-faint)" }}>Account</p>
        <div className="grid grid-cols-2 gap-1">
          <AccountLink to="/profile" icon="ri-user-3-line" label="Profile" onClick={onClose} />
          <AccountLink to="/profile?tab=settings" icon="ri-settings-3-line" label="Settings" onClick={onClose} />
          <AccountLink to="/notifications" icon="ri-notification-3-line" label="Notifications" onClick={onClose} />
          {isPaid && (
            <button onClick={handleOpenPortal} disabled={portalLoading} className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs transition-colors cursor-pointer text-left" style={{ color: "var(--color-ink-muted)" }} onMouseEnter={(e) => { e.currentTarget.style.background = "var(--color-learn)08"; e.currentTarget.style.color = "var(--color-ink)"; }} onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; e.currentTarget.style.color = "var(--color-ink-muted)"; }}>
              {portalLoading ? <i className="ri-loader-4-line animate-spin text-xs" style={{ color: "var(--color-ink-faint)" }} /> : <i className="ri-bank-card-line text-xs" style={{ color: "var(--color-ink-faint)" }} />}
              <span className="flex-1">Billing Portal</span>
            </button>
          )}
          <AccountLink
            to="/changelog"
            icon="ri-megaphone-line"
            label="What&apos;s New"
            onClick={() => { markChangelogSeen(); onClose(); }}
            badge={changelogHasNew ? <span className="w-2 h-2 rounded-full bg-[var(--color-danger)] flex-shrink-0" /> : undefined}
          />
        </div>
      </div>

      {/* WORKSPACES */}
      {profile && (profile.role === "admin" || (profile.roles ?? []).length > 0) && (
        <div className="px-4 py-2" style={{ borderTop: "1px solid var(--color-surface-border)" }}>
          <p className="text-[10px] font-bold uppercase tracking-wider mb-1.5" style={{ color: "var(--color-ink-faint)" }}>Workspaces</p>
          <div className="grid grid-cols-2 gap-1">
            {profile.role === "admin" && <AccountLink to="/admin" icon="ri-shield-user-line" label="Admin Hub" onClick={onClose} />}
            {((profile.roles ?? []).includes("mod_community") || profile.role === "admin") && <AccountLink to="/moderation" icon="ri-heart-pulse-line" label="Advocate Hub" onClick={onClose} />}
            {((profile.roles ?? []).includes("tester") || profile.role === "admin") && <AccountLink to="/testing" icon="ri-test-tube-line" label="Testing Hub" onClick={onClose} />}
            {((profile.roles ?? []).includes("fact_checker") || profile.role === "admin") && <AccountLink to="/fact-check" icon="ri-microscope-line" label="Fact Check Hub" onClick={onClose} />}
            {((profile.roles ?? []).includes("spec_reviewer") || profile.role === "admin") && <AccountLink to="/spec-review" icon="ri-database-2-line" label="Specs Hub" onClick={onClose} />}
            {profile.role === "admin" && <AccountLink to="/hub-health" icon="ri-pulse-line" label="Hub Health" onClick={onClose} />}
          </div>
        </div>
      )}

      {/* RIG CODE */}
      {activeBuild && (
        <div className="px-4 py-2" style={{ borderTop: "1px solid var(--color-surface-border)" }}>
          <button onClick={() => setShowCode((v) => !v)} className="flex items-center gap-2 text-[11px] font-bold cursor-pointer w-full" style={{ color: "var(--color-ink-muted)" }}>
            <i className="ri-barcode-line" />Rig Code
            <i className={showCode ? "ri-arrow-up-s-line ml-auto" : "ri-arrow-down-s-line ml-auto"} />
          </button>
          {showCode && <div className="mt-2"><RigCode rigId={activeBuild.id} rigName={rigName} rigType={activeBuild.type} compact /></div>}
        </div>
      )}

      {/* SAFETY */}
      <div className="px-4 py-2" style={{ borderTop: "1px solid var(--color-surface-border)" }}>
        <SafetyModeToggle variant="dropdown" />
      </div>

      {/* FOOTER: User info + Sign out */}
      <div className="px-4 py-3 flex flex-col sm:flex-row items-start sm:items-center gap-3" style={{ borderTop: "1px solid var(--color-surface-border)", background: "var(--color-bg)" }}>
        <div className="flex items-center gap-3 w-full sm:w-auto">
          {profile?.avatar_url ? (
            <img src={profile.avatar_url} alt="avatar" className="w-8 h-8 rounded-full object-cover flex-shrink-0" />
          ) : (
            <div className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: `${accent}20` }}>
              <i className="ri-user-line text-xs" style={{ color: accent }} />
            </div>
          )}
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold truncate" style={{ color: "var(--color-ink)" }}>{profile?.display_name ?? user.email?.split("@")[0]}</p>
            <p className="text-[10px] truncate" style={{ color: "var(--color-ink-faint)" }}>{user.email}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 w-full sm:w-auto sm:ml-auto">
          <button onClick={handleSignOut} className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg cursor-pointer transition-all whitespace-nowrap flex-1 sm:flex-none text-xs font-semibold" style={signOutConfirm ? { background: "rgba(220,38,38,0.1)", color: "var(--color-danger)", border: "1px solid rgba(220,38,38,0.25)" } : { color: "var(--color-ink-muted)", border: "1px solid var(--color-surface-border)" }} title={signOutConfirm ? "Click again to confirm sign out" : "Sign out"}>
            {signOutConfirm ? <><i className="ri-logout-box-line text-xs" />Confirm sign out</> : <><i className="ri-logout-box-line text-xs" />Sign out</>}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Account Link (no nav duplication) ────────────────────────────────────────
function AccountLink({ to, icon, label, onClick, badge }: { to: string; icon: string; label: string; onClick: () => void; badge?: React.ReactNode }) {
  return (
    <Link to={to} onClick={onClick} className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs transition-colors cursor-pointer" style={{ color: "var(--color-ink-muted)" }} onMouseEnter={(e) => { e.currentTarget.style.background = "var(--color-learn)08"; e.currentTarget.style.color = "var(--color-ink)"; }} onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; e.currentTarget.style.color = "var(--color-ink-muted)"; }}>
      <i className={`${icon} text-xs`} style={{ color: "var(--color-ink-faint)" }} />
      <span className="flex-1">{label}</span>
      {badge}
    </Link>
  );
}