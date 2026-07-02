import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { isAnyMod, hasModRole } from "@/lib/supabase";
import { usePalette } from "@/hooks/usePalette";
import { useTabPersistence } from "@/hooks/useTabPersistence";
import PageShell from "@/components/feature/PageShell";
import ModPendingTab from "@/pages/moderation/components/ModPendingTab";
import ModFlagsTab from "@/pages/moderation/components/ModFlagsTab";
import ModWarningsTab from "@/pages/moderation/components/ModWarningsTab";
import ModAuditTab from "@/pages/moderation/components/ModAuditTab";
import ModMyActions from "@/pages/moderation/components/ModMyActions";
import ModMessageTab from "@/pages/moderation/components/ModMessageTab";
import CommunityDashboard from "@/pages/moderation/components/CommunityDashboard";
import NewUsersTab from "@/pages/moderation/components/NewUsersTab";
import SupportQueueTab from "@/pages/moderation/components/SupportQueueTab";
import EscalationPanel from "@/pages/moderation/components/EscalationPanel";
import ShiftHandoverNote from "@/pages/moderation/components/ShiftHandoverNote";
import BannedUsersTab from "@/pages/moderation/components/BannedUsersTab";
import SafetyAlertsTab from "@/pages/moderation/components/SafetyAlertsTab";
import UserReportsTab from "@/pages/moderation/components/UserReportsTab";
import HeldMessagesTab from "@/pages/moderation/components/HeldMessagesTab";
import TrustedBuilderPanel from "@/pages/moderation/components/TrustedBuilderPanel";
import AdoptionIntelTab from "@/pages/moderation/components/AdoptionIntelTab";
import SpecQuickReviewPanel from "@/pages/moderation/components/SpecQuickReviewPanel";
import AdvocateLeaderboardTab from "@/pages/moderation/components/AdvocateLeaderboardTab";
import WattGapMonitorTab from "@/pages/moderation/components/WattGapMonitorTab";
import MyActivityTab from "@/pages/moderation/components/MyActivityTab";
import AdvocateResourcesTab from "@/pages/moderation/components/AdvocateResourcesTab";
import SafetyModeLogTab from "@/pages/moderation/components/SafetyModeLogTab";
import { supabase } from "@/lib/supabase";
import RoleDashboardMobileNav from "@/components/feature/RoleDashboardMobileNav";
import ChatDrawer from "@/components/feature/ChatDrawer";
import DarkModeToggle from "@/components/base/DarkModeToggle";
import RoleOnboarding from "@/components/feature/RoleOnboarding";

type CommunityTabId = "dashboard" | "pending" | "flags" | "warnings" | "messages" | "new_users" | "support" | "escalations" | "banned" | "safety_alerts" | "user_reports" | "held_messages" | "safety_mode_log" | "trusted_builders" | "adoption" | "spec_review" | "leaderboard" | "watt_gaps" | "my_activity" | "resources";

interface BadgeCounts { pending: number; flags: number; escalated: number; openEscalations: number; }

export default function ModerationPage() {
  const { user, profile, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const palette = usePalette();

  const [activeTab, setActiveTab] = useTabPersistence<CommunityTabId>("moderation", "dashboard", null);
  const [counts, setCounts] = useState<BadgeCounts>({ pending: 0, flags: 0, escalated: 0, openEscalations: 0 });
  const [messagePreUser, setMessagePreUser] = useState<{ id: string; display_name: string; warning_count: number; is_suspended: boolean } | null>(null);
  const [messagePreUserKey, setMessagePreUserKey] = useState(0);

  const handleMessageUser = (u: { id: string; display_name: string; warning_count: number; is_suspended: boolean }) => {
    setMessagePreUser(u);
    setMessagePreUserKey((k) => k + 1);
    setActiveTab("messages");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const isMod = isAnyMod(profile);
  const isAdmin = profile?.role === "admin";
  const isCommunityMod = hasModRole(profile, "mod_community");
  const isSpecReviewer = hasModRole(profile, "spec_reviewer") || isAdmin;

  // Keyboard shortcuts: A = Adoption Intel, S = Support Queue, D = Dashboard
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === "a" || e.key === "A") setActiveTab("adoption");
      if (e.key === "s" || e.key === "S") setActiveTab("support");
      if (e.key === "d" || e.key === "D") setActiveTab("dashboard");
      if (e.key === "l" || e.key === "L") setActiveTab("leaderboard");
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [setActiveTab]);

  useEffect(() => {
    if (!authLoading && user && !isMod) navigate("/", { replace: true });
    if (!authLoading && !user) navigate("/auth?returnTo=/moderation", { replace: true });
  }, [authLoading, user, isMod, navigate]);

  useEffect(() => {
    if (!isMod) return;
    Promise.all([
      supabase.from("community_questions").select("id", { count: "exact", head: true }).eq("status", "pending"),
      supabase.from("community_flags").select("id", { count: "exact", head: true }).not("reason", "ilike", "[resolved:%]"),
      supabase.from("support_tickets").select("id", { count: "exact", head: true }).eq("status", "escalated"),
      supabase.from("mod_escalations").select("id", { count: "exact", head: true }).eq("status", "open"),
    ]).then(([pq, fl, esc, openEsc]) => {
      setCounts({ pending: pq.count ?? 0, flags: fl.count ?? 0, escalated: esc.count ?? 0, openEscalations: openEsc.count ?? 0 });
    });
  }, [isMod]);

  // Palette tokens
  const accent = palette.learn;
  const bg = "#f8f6f1";
  const border = "#e0dbd0";
  const text = "#1c2b1e";
  const textMuted = "#6b7c6e";
  const textFaint = "#a0b0a4";
  const cardBg = "#ffffff";
  const sidebarBg = "#f2ede6";

  if (authLoading || !profile) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: bg }}>
        <div className="w-6 h-6 border-2 rounded-full animate-spin" style={{ borderColor: `${accent}30`, borderTopColor: accent }} />
      </div>
    );
  }

  if (!isMod) return null;

  const totalBadge = counts.pending + counts.flags + counts.escalated + counts.openEscalations;

  const tabs: { id: CommunityTabId; label: string; icon: string; badge?: number; show: boolean; group?: string }[] = [
    { id: "dashboard", label: "Dashboard", icon: "ri-dashboard-3-line", show: isCommunityMod || isAdmin, group: "Overview" },
    { id: "adoption", label: "Adoption Intel", icon: "ri-heart-pulse-line", show: isCommunityMod || isAdmin, group: "Advocacy" },
    { id: "new_users", label: "New Members", icon: "ri-user-add-line", show: isCommunityMod || isAdmin, group: "Advocacy" },
    { id: "support", label: "Support Queue", icon: "ri-customer-service-2-line", badge: counts.escalated || undefined, show: isCommunityMod || isAdmin, group: "Advocacy" },
    { id: "spec_review", label: "Spec Review", icon: "ri-database-2-line", show: (isCommunityMod || isAdmin) && isSpecReviewer, group: "Advocacy" },
    { id: "leaderboard", label: "Leaderboard", icon: "ri-trophy-line", show: isCommunityMod || isAdmin, group: "Advocacy" },
    { id: "watt_gaps", label: "Watt Gaps", icon: "ri-robot-line", show: isCommunityMod || isAdmin, group: "Advocacy" },
    { id: "my_activity", label: "My Activity", icon: "ri-history-line", show: isCommunityMod || isAdmin, group: "Advocacy" },
    { id: "resources", label: "Resources", icon: "ri-book-open-line", show: isCommunityMod || isAdmin, group: "Advocacy" },
    { id: "pending", label: "Pending Posts", icon: "ri-time-line", badge: counts.pending || undefined, show: isCommunityMod || isAdmin, group: "Moderation" },
    { id: "flags", label: "Flagged Content", icon: "ri-flag-line", badge: counts.flags || undefined, show: isCommunityMod || isAdmin, group: "Moderation" },
    { id: "warnings", label: "Warnings", icon: "ri-alert-line", show: isCommunityMod || isAdmin, group: "Moderation" },
    { id: "messages", label: "Message User", icon: "ri-mail-send-line", show: isCommunityMod || isAdmin, group: "Moderation" },
    { id: "escalations", label: "Escalations", icon: "ri-arrow-up-circle-line", badge: counts.openEscalations || undefined, show: isCommunityMod || isAdmin, group: "Moderation" },
    { id: "safety_alerts", label: "Safety Alerts", icon: "ri-shield-flash-line", show: isCommunityMod || isAdmin, group: "Safety" },
    { id: "user_reports", label: "User Reports", icon: "ri-flag-2-line", show: isCommunityMod || isAdmin, group: "Safety" },
    { id: "held_messages", label: "Held Messages", icon: "ri-mail-lock-line", show: isCommunityMod || isAdmin, group: "Safety" },
    { id: "safety_mode_log", label: "Safety Mode Log", icon: "ri-shield-user-line", show: isCommunityMod || isAdmin, group: "Safety" },
    { id: "trusted_builders", label: "Trusted Builders", icon: "ri-shield-user-line", show: isCommunityMod || isAdmin, group: "Safety" },
    { id: "banned", label: "Banned Users", icon: "ri-forbid-line", show: isCommunityMod || isAdmin, group: "Safety" },
  ].filter((t) => t.show);

  const renderContent = () => {
    switch (activeTab) {
      case "dashboard":
        return (isCommunityMod || isAdmin) ? (
          <>
            <RoleOnboarding accent={accent} border={border} text={text} textMuted={textMuted} textFaint={textFaint} cardBg={cardBg} sidebarBg={sidebarBg} />
            <CommunityDashboard
              accent={accent} border={border} text={text} textMuted={textMuted} textFaint={textFaint}
              cardBg={cardBg} sidebarBg={sidebarBg}
              onSwitchTab={(tab) => setActiveTab(tab as CommunityTabId)}
              isSpecReviewer={isSpecReviewer}
            />
          </>
        ) : null;
      case "pending":
        return (isCommunityMod || isAdmin) ? (
          <>
            <ModPendingTab />
            <div className="mt-8"><ModMyActions filterActions={["question_approved", "question_rejected"]} /></div>
          </>
        ) : null;
      case "flags":
        return (isCommunityMod || isAdmin) ? (
          <>
            <ModFlagsTab />
            <div className="mt-8"><ModMyActions filterActions={["content_removed", "flag_dismissed"]} /></div>
          </>
        ) : null;
      case "warnings":
        return (isCommunityMod || isAdmin) ? (
          <>
            <ModWarningsTab onMessageUser={handleMessageUser} />
            <div className="mt-8"><ModMyActions filterActions={["warning_issued", "user_suspended", "user_unsuspended"]} /></div>
          </>
        ) : null;
      case "messages":
        return (isCommunityMod || isAdmin) ? (
          <ModMessageTab preSelectedUser={messagePreUser} preSelectedKey={messagePreUserKey} />
        ) : null;
      case "escalations":
        return (isCommunityMod || isAdmin) ? (
          <EscalationPanel accent={accent} border={border} text={text} textMuted={textMuted} textFaint={textFaint} cardBg={cardBg} sidebarBg={sidebarBg} />
        ) : null;
      case "adoption":
        return (isCommunityMod || isAdmin) ? (
          <AdoptionIntelTab
            accent={accent} border={border} text={text} textMuted={textMuted} textFaint={textFaint}
            cardBg={cardBg} sidebarBg={sidebarBg}
            onMessageUser={handleMessageUser}
          />
        ) : null;
      case "new_users":
        return (isCommunityMod || isAdmin) ? (
          <NewUsersTab
            accent={accent} border={border} text={text} textMuted={textMuted} textFaint={textFaint}
            cardBg={cardBg} sidebarBg={sidebarBg}
            onMessageUser={handleMessageUser}
          />
        ) : null;
      case "spec_review":
        return (isCommunityMod || isAdmin) ? (
          <div className="flex flex-col gap-6">
            <div className="rounded-xl p-4" style={{ background: `${accent}08`, border: `1px solid ${accent}20` }}>
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${accent}15` }}>
                  <i className="ri-database-2-line text-sm" style={{ color: accent }} />
                </div>
                <div>
                  <p className="text-sm font-bold mb-1" style={{ color: text }}>Spec Quick Review</p>
                  <p className="text-xs leading-relaxed" style={{ color: textMuted }}>
                    These are quick spec verification tasks — just check a product value against the manufacturer&apos;s spec sheet and confirm or correct it.
                    Takes 2–5 minutes each. No technical expertise needed, just a willingness to look it up.
                  </p>
                </div>
              </div>
            </div>
            <SpecQuickReviewPanel
              accent={accent} border={border} text={text} textMuted={textMuted} textFaint={textFaint}
              cardBg={cardBg} sidebarBg={sidebarBg}
            />
          </div>
        ) : null;
      case "leaderboard":
        return (isCommunityMod || isAdmin) ? (
          <AdvocateLeaderboardTab
            accent={accent} border={border} text={text} textMuted={textMuted} textFaint={textFaint}
            cardBg={cardBg} sidebarBg={sidebarBg}
          />
        ) : null;
      case "watt_gaps":
        return (isCommunityMod || isAdmin) ? (
          <WattGapMonitorTab
            accent={accent} border={border} text={text} textMuted={textMuted} textFaint={textFaint}
            cardBg={cardBg} sidebarBg={sidebarBg}
          />
        ) : null;
      case "my_activity":
        return (isCommunityMod || isAdmin) ? (
          <MyActivityTab
            accent={accent} border={border} text={text} textMuted={textMuted} textFaint={textFaint}
            cardBg={cardBg} sidebarBg={sidebarBg}
          />
        ) : null;
      case "resources":
        return (isCommunityMod || isAdmin) ? (
          <AdvocateResourcesTab
            accent={accent} border={border} text={text} textMuted={textMuted} textFaint={textFaint}
            cardBg={cardBg} sidebarBg={sidebarBg}
          />
        ) : null;
      case "support":
        return (isCommunityMod || isAdmin) ? (
          <SupportQueueTab
            accent={accent} border={border} text={text} textMuted={textMuted} textFaint={textFaint}
            cardBg={cardBg} sidebarBg={sidebarBg}
          />
        ) : null;
      case "banned":
        return (isCommunityMod || isAdmin) ? (
          <BannedUsersTab
            accent={accent} border={border} text={text} textMuted={textMuted} textFaint={textFaint}
            cardBg={cardBg} sidebarBg={sidebarBg}
            onMessageUser={handleMessageUser}
          />
        ) : null;
      case "safety_alerts":
        return (isCommunityMod || isAdmin) ? <SafetyAlertsTab /> : null;
      case "user_reports":
        return (isCommunityMod || isAdmin) ? <UserReportsTab /> : null;
      case "held_messages":
        return (isCommunityMod || isAdmin) ? <HeldMessagesTab /> : null;
      case "safety_mode_log":
        return (isCommunityMod || isAdmin) ? <SafetyModeLogTab /> : null;
      case "trusted_builders":
        return (isCommunityMod || isAdmin) ? <TrustedBuilderPanel /> : null;
      default:
        return null;
    }
  };

  // Group tabs for sidebar rendering
  const groups = ["Overview", "Advocacy", "Moderation", "Safety"];

  return (
    <PageShell seoTitle="Moderation Hub | DIY Off-Grid Advisor" seoDescription="Community moderation dashboard.">
      <div>
        {/* Page header */}
        <div style={{ borderBottom: `1px solid ${border}`, background: `linear-gradient(to bottom, ${cardBg}, ${bg})` }}>
          <div className="max-w-[1400px] mx-auto px-6 py-8">
            <div className="flex items-start justify-between gap-4 flex-wrap">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-8 h-8 flex items-center justify-center rounded-xl" style={{ backgroundColor: `${accent}15`, border: `1px solid ${accent}25` }}>
                    <i className="ri-heart-pulse-line text-sm" style={{ color: accent }} />
                  </div>
                  <span className="text-[10px] font-black uppercase tracking-widest" style={{ color: `${accent}90` }}>Advocate Hub</span>
                </div>
                <h1 className="text-2xl font-black mb-1" style={{ color: text }}>Advocate Hub</h1>
                <p className="text-sm" style={{ color: textMuted }}>
                  {isAdmin ? "Full admin access" : isCommunityMod ? "Community Advocate" : "Advocate"}
                  {" · "}
                  <span style={{ color: textFaint }}>{user?.email}</span>
                </p>
              </div>

              {/* Workspace switcher */}
              <div className="flex items-center gap-2 flex-wrap">
                {totalBadge > 0 && (
                  <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)] border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]">
                    <div className="w-2 h-2 rounded-full bg-[var(--color-danger)] animate-pulse" />
                    <span className="text-xs font-bold text-[var(--color-danger)]">{totalBadge} need review</span>
                  </div>
                )}
                <a href="/community" className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap" style={{ border: `1px solid ${border}`, color: textMuted, background: cardBg }} onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = accent; (e.currentTarget as HTMLElement).style.color = accent; }} onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = border; (e.currentTarget as HTMLElement).style.color = textMuted; }}>
                  <i className="ri-arrow-left-line text-xs" />Community
                </a>
                {/* Current workspace indicator */}
                <div className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap" style={{ border: `1px solid ${accent}`, color: accent, background: `${accent}10` }}>
                  <i className="ri-heart-pulse-line text-xs" />Advocate Hub
                  <i className="ri-check-line text-[10px]" />
                </div>
                {((profile?.roles ?? []).includes("fact_checker") || isAdmin) && (
                  <button onClick={() => navigate("/fact-check")} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap" style={{ border: `1px solid ${border}`, color: textMuted, background: cardBg }} onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = accent; (e.currentTarget as HTMLElement).style.color = accent; }} onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = border; (e.currentTarget as HTMLElement).style.color = textMuted; }}>
                    <i className="ri-microscope-line text-xs" />Fact Check Hub
                  </button>
                )}
                {((profile?.roles ?? []).includes("tester") || isAdmin) && (
                  <button onClick={() => navigate("/testing")} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap" style={{ border: `1px solid ${border}`, color: textMuted, background: cardBg }} onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = accent; (e.currentTarget as HTMLElement).style.color = accent; }} onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = border; (e.currentTarget as HTMLElement).style.color = textMuted; }}>
                    <i className="ri-test-tube-line text-xs" />Testing Hub
                  </button>
                )}
                {isAdmin && (
                  <button onClick={() => navigate("/admin")} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap" style={{ border: `1px solid ${border}`, color: textMuted, background: cardBg }} onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = accent; (e.currentTarget as HTMLElement).style.color = accent; }} onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = border; (e.currentTarget as HTMLElement).style.color = textMuted; }}>
                    <i className="ri-shield-user-line text-xs" />Admin Hub
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Mobile tab strip */}
        <RoleDashboardMobileNav
          items={tabs.map((t) => ({ id: t.id, label: t.label, icon: t.icon, badge: t.badge, badgeColor: "red" as const }))}
          activeTab={activeTab}
          onSwitch={(tab) => setActiveTab(tab as CommunityTabId)}
          accent={accent}
          border={border}
          text={text}
          textMuted={textMuted}
        />

        {/* Main panel — sidebar + content */}
        <div className="max-w-[1400px] mx-auto px-4 md:px-6 py-6 md:py-8">
          <div className="flex gap-0 min-h-[700px] rounded-2xl overflow-hidden" style={{ border: `1px solid ${border}` }}>

            {/* Sidebar — hidden on mobile */}
            <aside className="hidden md:flex w-[220px] flex-shrink-0 flex-col py-4 px-2.5 gap-0.5" style={{ background: sidebarBg, borderRight: `1px solid ${border}` }}>
              <div className="flex items-center gap-2 px-2 mb-4">
                <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ backgroundColor: `${accent}15`, border: `1px solid ${accent}25` }}>
                  <i className="ri-heart-pulse-line text-xs" style={{ color: accent }} />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold truncate" style={{ color: text }}>Advocate Hub</p>
                  {totalBadge > 0 && <p className="text-[9px] font-bold text-[var(--color-danger)]">{totalBadge} need review</p>}
                </div>
              </div>

              {/* Shift handover note at top of sidebar */}
              <div className="px-2 mb-3">
                <ShiftHandoverNote accent={accent} border={border} text={text} textMuted={textMuted} textFaint={textFaint} cardBg={cardBg} sidebarBg={sidebarBg} />
              </div>

              {/* Grouped nav */}
              {groups.map((group) => {
                const groupTabs = tabs.filter((t) => t.group === group);
                if (groupTabs.length === 0) return null;
                return (
                  <div key={group} className="mb-3">
                    <p className="text-[9px] font-black uppercase tracking-widest px-3 mb-1" style={{ color: textFaint }}>{group}</p>
                    {groupTabs.map((tab) => {
                      const isActive = activeTab === tab.id;
                      const hasMessage = tab.id === "messages" && !!messagePreUser && activeTab !== "messages";
                      return (
                        <button
                          key={tab.id}
                          onClick={() => setActiveTab(tab.id)}
                          className="relative flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-semibold transition-all cursor-pointer text-left w-full whitespace-nowrap"
                          style={isActive
                            ? { backgroundColor: `${accent}15`, color: accent, border: `1px solid ${accent}25` }
                            : { color: textMuted, border: "1px solid transparent" }}
                          onMouseEnter={(e) => { if (!isActive) (e.currentTarget as HTMLElement).style.backgroundColor = `${accent}08`; }}
                          onMouseLeave={(e) => { if (!isActive) (e.currentTarget as HTMLElement).style.backgroundColor = "transparent"; }}
                        >
                          <div className="w-5 h-5 flex items-center justify-center flex-shrink-0">
                            <i className={`${tab.icon} text-sm`} style={{ color: isActive ? accent : textMuted }} />
                          </div>
                          <span className="flex-1 text-xs">{tab.label}</span>
                          {tab.badge && tab.badge > 0 && (
                            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full whitespace-nowrap bg-[var(--color-danger)]/15 text-[var(--color-danger)]">
                              {tab.badge}
                            </span>
                          )}
                          {hasMessage && (
                            <span className="w-2 h-2 rounded-full animate-pulse flex-shrink-0" style={{ background: accent }} />
                          )}
                        </button>
                      );
                    })}
                  </div>
                );
              })}

              {/* User identity footer */}
              <div className="mt-auto pt-4 px-2" style={{ borderTop: `1px solid ${border}` }}>
                <div className="flex items-center gap-2">
                  {profile?.avatar_url ? (
                    <img src={profile.avatar_url} alt="avatar" className="w-7 h-7 rounded-full object-cover flex-shrink-0" loading="lazy" />
                  ) : (
                    <div className="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0" style={{ backgroundColor: `${accent}20` }}>
                      <i className="ri-user-line text-xs" style={{ color: accent }} />
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold truncate" style={{ color: text }}>{profile?.display_name ?? user?.email?.split("@")[0]}</p>
                    <p className="text-[9px] font-bold" style={{ color: accent }}>
                      {isAdmin ? "Admin" : isCommunityMod ? "Advocate" : "Advocate"}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 mt-3">
                  <DarkModeToggle accent={accent} border={border} text={text} textMuted={textMuted} textFaint={textFaint} cardBg={cardBg} sidebarBg={sidebarBg} />
                  <button onClick={() => navigate("/profile")} className="flex items-center gap-1.5 text-[10px] transition-colors cursor-pointer" style={{ color: textFaint }} onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = text; }} onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = textFaint; }}>
                    <i className="ri-arrow-left-line text-[10px]" />Back to Profile
                  </button>
                </div>
              </div>
            </aside>

            {/* Content area */}
            <div className="flex-1 min-w-0 p-6 overflow-y-auto" style={{ background: cardBg }}>
              {/* Content header */}
              <div className="mb-6 pb-4" style={{ borderBottom: `1px solid ${border}` }}>
                <p className="text-[10px] font-black uppercase tracking-widest mb-1" style={{ color: textFaint }}>
                  ADVOCATE HUB
                </p>
                <h2 className="text-lg font-extrabold" style={{ color: text }}>
                  {tabs.find((t) => t.id === activeTab)?.label ?? "Community"}
                </h2>
              </div>

              {renderContent()}
            </div>
          </div>
        </div>
      </div>
      <ChatDrawer defaultChannel="moderators" />
    </PageShell>
  );
}
