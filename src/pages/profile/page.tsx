import { useEffect, useState, useCallback } from "react";
import { useNavigate, useSearchParams, Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/contexts/ToastContext";
import { getContributorLevel } from "@/lib/communityPoints";
import PageShell from "@/components/feature/PageShell";
import LearnRequestModal from "@/components/feature/LearnRequestModal";
import SubmitRequestModal from "@/components/feature/SubmitRequestModal";
import OnboardingModal from "@/components/feature/OnboardingModal";
import CustomersTab from "@/pages/profile/components/CustomersTab";
import ActivityFeed from "@/components/feature/ActivityFeed";
import ProfileCompletenessBar from "@/pages/profile/components/ProfileCompletenessBar";
import BioCard from "@/pages/profile/components/BioCard";
import { isAnyMod } from "@/lib/supabase";
import AccountSettings from "@/pages/profile/components/AccountSettings";
import UnifiedRigShell from "@/components/feature/UnifiedRigShell";
import ProgressVelocityNudges from "@/components/feature/ProgressVelocityNudges";
import MyNetworkSection from "@/pages/profile/components/MyNetworkSection";
import PrivacySettingsPanel from "@/pages/profile/components/PrivacySettingsPanel";
import SecurityPanel from "./components/SecurityPanel";
import ProfileSettingsPanel from "@/pages/profile/components/ProfileSettingsPanel";
import SentinelBadge from "@/pages/profile/components/SentinelBadge";
import ReferralCard from "@/pages/profile/components/ReferralCard";
import UserRoleDashboard from "@/pages/profile/components/UserRoleDashboard";
import CommunityTab from "@/pages/profile/components/CommunityTab";
import ProfileHeroBanner from "@/pages/profile/components/ProfileHeroBanner";
import ImpactMetrics from "@/pages/profile/components/ImpactMetrics";
import ProfileQuickActions from "@/pages/profile/components/ProfileQuickActions";
import JourneyTimeline from "@/pages/profile/components/JourneyTimeline";
import ContributorProgressWidget from "@/components/feature/ContributorProgressWidget";
import DisplayDensityCard from "@/pages/profile/components/DisplayDensityCard";

type ProfileTab = "profile" | "customers" | "activity" | "community" | "settings" | "tickets";

interface SupportTicket {
  id: string;
  category: string;
  category_icon: string;
  category_color: string;
  description: string;
  status: "open" | "in_progress" | "resolved";
  created_at: string;
}

const TICKET_STATUS_STYLES: Record<string, { label: string; bg: string; color: string }> = {
  open: { label: "Open", bg: "color-mix(in srgb, var(--color-warning) 8%, transparent)", color: "var(--color-warning)" },
  in_progress: { label: "In Progress", bg: "color-mix(in srgb, var(--color-build) 8%, transparent)", color: "var(--color-build)" },
  resolved: { label: "Resolved", bg: "color-mix(in srgb, var(--color-success) 8%, transparent)", color: "var(--color-success)" },
};

export default function ProfilePage() {
  const { user, profile, signOut, loading: authLoading, refreshProfile } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const VALID_TABS: ProfileTab[] = ["profile", "customers", "activity", "community", "settings", "tickets"];
  const tabParam = searchParams.get("tab") as ProfileTab | null;
  const safeTab = tabParam && VALID_TABS.includes(tabParam) ? tabParam : "profile";
  const [activeTab, setActiveTab] = useState<ProfileTab>(safeTab);

  useEffect(() => {
    if (tabParam && VALID_TABS.includes(tabParam) && tabParam !== activeTab) setActiveTab(tabParam);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tabParam]);

  const [pendingClientCount, setPendingClientCount] = useState(0);
  const [signingOut, setSigningOut] = useState(false);
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [submitOpen, setSubmitOpen] = useState(false);
  const [replayTourOpen, setReplayTourOpen] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [nameValue, setNameValue] = useState("");
  const [nameSaving, setNameSaving] = useState(false);
  const [toolsOpen, setToolsOpen] = useState(false);
  const [adminPendingTotal, setAdminPendingTotal] = useState(0);
  const [modPendingTotal, setModPendingTotal] = useState(0);
  const [communityStats, setCommunityStats] = useState({ questions: 0, answers: 0, bestAnswers: 0, upvotes: 0 });
  const [tripsPlanned, setTripsPlanned] = useState(0);
  const [journalEntries, setJournalEntries] = useState(0);
  const [rigCount, setRigCount] = useState(0);
  const [buildViews, setBuildViews] = useState(0);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [ticketsLoading, setTicketsLoading] = useState(false);

  useEffect(() => { if (!authLoading && !user) navigate("/"); }, [user, authLoading, navigate]);

  useEffect(() => {
    if (authLoading || !user) return;
    setTicketsLoading(true);
    supabase.from("support_tickets").select("id, category, category_icon, category_color, description, status, created_at")
      .eq("user_id", user.id).order("created_at", { ascending: false }).limit(20)
      .then(({ data }) => { setTickets((data as SupportTicket[]) ?? []); setTicketsLoading(false); });

    supabase.from("installer_clients").select("id", { count: "exact", head: true }).eq("installer_id", user.id).eq("status", "pending")
      .then(({ count }) => setPendingClientCount(count ?? 0));

    Promise.all([
      supabase.from("community_questions").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("status", "approved"),
      supabase.from("community_answers").select("id", { count: "exact", head: true }).eq("user_id", user.id),
      supabase.from("community_answers").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("is_best_answer", true),
      supabase.from("profiles").select("upvotes_received_total").eq("id", user.id).maybeSingle(),
    ]).then(([qs, ans, best, prof]) => {
      setCommunityStats({ questions: qs.count ?? 0, answers: ans.count ?? 0, bestAnswers: best.count ?? 0, upvotes: (prof.data as { upvotes_received_total?: number } | null)?.upvotes_received_total ?? 0 });
    });

    Promise.all([
      supabase.from("trips").select("id", { count: "exact", head: true }).eq("user_id", user.id),
      supabase.from("build_journal_entries").select("id", { count: "exact", head: true }).eq("user_id", user.id),
      supabase.from("saved_rigs").select("id", { count: "exact", head: true }).eq("user_id", user.id),
      supabase.from("community_rigs").select("view_count").eq("user_id", user.id),
    ]).then(([trips, journal, rigs, views]) => {
      setTripsPlanned(trips.count ?? 0);
      setJournalEntries(journal.count ?? 0);
      setRigCount(rigs.count ?? 0);
      setBuildViews(((views.data ?? []) as { view_count?: number }[]).reduce((s, r) => s + (r.view_count ?? 0), 0));
    });

    if (profile && isAnyMod(profile)) {
      Promise.all([
        supabase.from("community_questions").select("id", { count: "exact", head: true }).eq("status", "pending"),
        supabase.from("community_flags").select("id", { count: "exact", head: true }),
        supabase.from("fact_checks").select("id", { count: "exact", head: true }).eq("status", "pending"),
      ]).then(([pq, fl, fc]) => { setModPendingTotal((pq.count ?? 0) + (fl.count ?? 0) + (fc.count ?? 0)); });
    }

    if (profile?.role === "admin") {
      Promise.all([
        supabase.from("brand_requests").select("id", { count: "exact", head: true }).eq("status", "pending"),
        supabase.from("products").select("id", { count: "exact", head: true }).eq("status", "pending"),
        supabase.from("product_requests").select("id", { count: "exact", head: true }).eq("status", "pending"),
        supabase.from("load_requests").select("id", { count: "exact", head: true }).eq("status", "pending"),
        supabase.from("feedback").select("id", { count: "exact", head: true }).eq("status", "pending"),
      ]).then(([b, p, pr, lr, f]) => { setAdminPendingTotal((b.count ?? 0) + (p.count ?? 0) + (pr.count ?? 0) + (lr.count ?? 0) + (f.count ?? 0)); });
    }
  }, [user, authLoading, profile]);

  const switchTab = (tab: ProfileTab) => {
    if (!VALID_TABS.includes(tab)) return;
    setActiveTab(tab);
    setSearchParams(tab === "profile" ? {} : { tab });
    setToolsOpen(false);
  };

  const handleSaveName = async () => {
    const trimmed = nameValue.trim();
    if (!trimmed || !user) { setEditingName(false); return; }
    setNameSaving(true);
    const { error } = await supabase.from("profiles").update({ display_name: trimmed }).eq("id", user.id);
    if (error) showToast("Failed to update name", "error");
    else { await refreshProfile(); showToast("Name updated", "success"); }
    setNameSaving(false); setEditingName(false);
  };

  const handleReplayTour = async () => {
    if (!user) return;
    await supabase.from("profiles").update({ onboarding_completed: false }).eq("id", user.id);
    await refreshProfile(); setReplayTourOpen(true);
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    sessionStorage.setItem("just_signed_out", "1");
    await signOut(); navigate("/");
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: "var(--color-surface)" }}>
        <div className="w-6 h-6 border-2 rounded-full animate-spin" style={{ borderColor: "var(--color-border)", borderTopColor: "var(--color-learn)" }} />
      </div>
    );
  }
  if (!user) return null;

  const displayName = profile?.display_name ?? user.email?.split("@")[0] ?? "User";
  const role: string = profile?.role ?? "free";
  const isAdmin = role === "admin";
  const isMod = isAnyMod(profile);
  const isTester = (profile?.roles ?? []).includes("tester") || isAdmin;
  const isFactChecker = (profile?.roles ?? []).includes("fact_checker") || isAdmin;
  const isSpecReviewer = (profile?.roles ?? []).includes("spec_reviewer") || isAdmin;
  const isInstaller = role === "installer" || role === "pro";
  const hasToolsAccess = isMod || isTester || isFactChecker || isSpecReviewer || isAdmin || isInstaller;
  const memberSinceRaw = profile?.created_at ?? (user as { created_at?: string }).created_at ?? null;
  const memberSince = memberSinceRaw ? new Date(memberSinceRaw).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" }) : "—";
  const daysAsMember = memberSinceRaw ? Math.floor((Date.now() - new Date(memberSinceRaw).getTime()) / 86400000) : 0;
  const repPoints = (profile as { community_points_total?: number } | null)?.community_points_total ?? 0;
  const repLevel = (profile as { contributor_level?: string } | null)?.contributor_level ?? getContributorLevel(repPoints);
  const openTicketCount = tickets.filter((t) => t.status !== "resolved").length;

  const personalTabs: { id: ProfileTab; label: string; icon: string }[] = [
    { id: "profile", label: "Profile", icon: "ri-user-3-line" },
    { id: "activity", label: "Activity", icon: "ri-history-line" },
    { id: "community", label: "Community", icon: "ri-group-line" },
    { id: "settings", label: "Settings", icon: "ri-settings-3-line" },
  ];

  const toolLinks: { label: string; icon: string; href: string; badge?: number; color: string }[] = [
    ...(isInstaller ? [{ label: "Customers", icon: "ri-briefcase-4-line", href: "/profile?tab=customers", badge: pendingClientCount || undefined, color: "#e8a020" }] : []),
    ...(isMod ? [{ label: "Moderation", icon: "ri-shield-user-line", href: "/moderation", badge: modPendingTotal || undefined, color: "#e8a020" }] : []),
    ...(isTester ? [{ label: "Testing Hub", icon: "ri-test-tube-line", href: "/testing", color: "#38bdf8" }] : []),
    ...(isFactChecker ? [{ label: "Fact Check", icon: "ri-microscope-line", href: "/fact-check", color: "#38bdf8" }] : []),
    ...(isSpecReviewer ? [{ label: "Specs Hub", icon: "ri-database-2-line", href: "/spec-review", color: "#a78bfa" }] : []),
    ...(isAdmin ? [{ label: "Admin Hub", icon: "ri-shield-user-line", href: "/admin", badge: adminPendingTotal || undefined, color: "#f97316" }] : []),
  ];

  return (
    <PageShell seoTitle="My Profile — DIY Off-Grid Advisor" seoDescription="Manage your off-grid advisor profile, builds, reputation, and account settings.">
      <LearnRequestModal isOpen={suggestOpen} onClose={() => setSuggestOpen(false)} />
      <SubmitRequestModal isOpen={submitOpen} onClose={() => setSubmitOpen(false)} defaultType="brand" />
      <OnboardingModal guestMode={replayTourOpen} onGuestClose={() => setReplayTourOpen(false)} />

      <div className="pt-20 pb-20 px-4 md:px-6 max-w-6xl mx-auto">

        {editingName ? (
          <div className="mb-6">
            <ProfileHeroBanner displayName={displayName} email={user.email ?? ""} avatarUrl={profile?.avatar_url ?? null} role={role} memberSince={memberSince} daysAsMember={daysAsMember} onEditName={() => { setNameValue(displayName); setEditingName(true); }} onSignOut={handleSignOut} signingOut={signingOut} />
            <div className="mt-3 flex items-center gap-2 px-2">
              <input value={nameValue} onChange={(e) => setNameValue(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") handleSaveName(); if (e.key === "Escape") setEditingName(false); }} maxLength={40} autoFocus className="border rounded-xl px-4 py-2 text-sm font-bold focus:outline-none w-56" style={{ background: "var(--color-card)", borderColor: "var(--color-learn)", color: "var(--color-ink)" }} placeholder="Your display name" />
              <button onClick={handleSaveName} disabled={nameSaving} className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap" style={{ background: "var(--color-learn)" }}>{nameSaving ? <i className="ri-loader-4-line animate-spin text-xs" /> : <i className="ri-check-line text-xs" />}Save</button>
              <button onClick={() => setEditingName(false)} className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap" style={{ border: "1px solid var(--color-border)", color: "var(--color-ink-muted)" }}>Cancel</button>
            </div>
          </div>
        ) : (
          <div className="mb-6">
            <ProfileHeroBanner displayName={displayName} email={user.email ?? ""} avatarUrl={profile?.avatar_url ?? null} role={role} memberSince={memberSince} daysAsMember={daysAsMember} onEditName={() => { setNameValue(displayName); setEditingName(true); }} onSignOut={handleSignOut} signingOut={signingOut} />
            <div className="mt-3"><SentinelBadge points={repPoints} level={repLevel} size="md" /></div>
          </div>
        )}

        <div className="flex items-center gap-1 mb-6 border rounded-xl p-1 overflow-x-auto flex-nowrap" style={{ background: "var(--color-surface)", borderColor: "var(--color-border)", scrollbarWidth: "none" }}>
          {personalTabs.map((tab) => (
            <button key={tab.id} onClick={() => switchTab(tab.id)} className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-bold transition-all cursor-pointer whitespace-nowrap flex-shrink-0" style={activeTab === tab.id ? { backgroundColor: "var(--color-learn)", color: "white" } : { color: "var(--color-ink-muted)" }}>
              <i className={tab.icon} />{tab.label}
            </button>
          ))}
          <button onClick={() => switchTab("tickets")} className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-bold transition-all cursor-pointer whitespace-nowrap flex-shrink-0" style={activeTab === "tickets" ? { backgroundColor: "var(--color-learn)", color: "white" } : { color: "var(--color-ink-muted)" }}>
            <i className="ri-ticket-line" />My Tickets{openTicketCount > 0 && (<span className="flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full text-white text-[9px] font-black ml-1" style={{ background: "var(--color-warning)" }}>{openTicketCount}</span>)}
          </button>
          <div className="flex-1" />
          {hasToolsAccess && (
            <div className="relative flex-shrink-0">
              <button onClick={() => setToolsOpen((v) => !v)} className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-bold transition-all cursor-pointer whitespace-nowrap" style={toolsOpen ? { backgroundColor: "color-mix(in srgb, var(--color-build) 12%, transparent)", color: "var(--color-build)" } : { color: "var(--color-ink-muted)" }}>
                <i className="ri-tools-line" />Tools{(adminPendingTotal + modPendingTotal) > 0 && (<span className="flex items-center justify-center min-w-[16px] h-4 px-1 rounded-full text-white text-[9px] font-black bg-[var(--color-danger)]">{adminPendingTotal + modPendingTotal > 99 ? "99+" : adminPendingTotal + modPendingTotal}</span>)}<i className={`${toolsOpen ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} text-sm`} />
              </button>
              {toolsOpen && (<><div className="fixed inset-0 z-10" onClick={() => setToolsOpen(false)} /><div className="absolute right-0 top-full mt-1 w-52 rounded-2xl border overflow-hidden z-20" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>{toolLinks.map((tool) => (<a key={tool.label} href={tool.href} className="flex items-center gap-3 px-4 py-3 text-sm font-semibold transition-colors cursor-pointer" style={{ color: "var(--color-ink)", background: "transparent" }} onMouseEnter={(e) => { e.currentTarget.style.background = "var(--color-surface)"; }} onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}><div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `color-mix(in srgb, ${tool.color} 7%, transparent)` }}><i className={`${tool.icon} text-xs`} style={{ color: tool.color }} /></div><span className="flex-1">{tool.label}</span>{tool.badge ? (<span className="flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full text-white text-[9px] font-black bg-[var(--color-danger)]">{tool.badge > 99 ? "99+" : tool.badge}</span>) : null}</a>))}</div></>)}
            </div>
          )}
        </div>

        {activeTab === "profile" && (
          <div className="flex flex-col lg:flex-row gap-6 items-start">
            <div className="w-full lg:w-72 flex-shrink-0 flex flex-col gap-5">
              <UnifiedRigShell mode="sidebar" showCode showActions />
              <ProfileCompletenessBar items={[
                { label: "Avatar uploaded", done: !!(profile?.avatar_url), icon: "ri-user-3-line", action: "Upload", onClick: () => document.querySelector<HTMLButtonElement>("[title='Click to change avatar']")?.click() },
                { label: "Display name set", done: !!(profile?.display_name), icon: "ri-pencil-line", action: "Edit", onClick: () => { setNameValue(displayName); setEditingName(true); } },
                { label: "Bio added", done: !!(profile as { bio?: string | null } | null)?.bio, icon: "ri-user-voice-line", action: "Add", onClick: () => { setActiveTab("profile"); setTimeout(() => document.querySelector<HTMLButtonElement>("[data-bio-edit]")?.click(), 100); } },
                { label: "Brand interests set", done: !!(profile as { brand_interests?: unknown[] } | null)?.brand_interests?.length, icon: "ri-building-line", action: "Set", onClick: () => { setActiveTab("settings"); setTimeout(() => document.querySelector<HTMLElement>("[data-brand-interests]")?.scrollIntoView({ behavior: "smooth", block: "center" }), 100); } },
                { label: "Notification prefs saved", done: !!(profile as { notification_preferences?: unknown } | null)?.notification_preferences, icon: "ri-notification-3-line", action: "Set", onClick: () => { setActiveTab("settings"); setTimeout(() => document.querySelector<HTMLElement>("[data-notifications-card]")?.scrollIntoView({ behavior: "smooth", block: "center" }), 100); } },
                { label: "Region theme chosen", done: !!(profile as { theme_palette?: string } | null)?.theme_palette, icon: "ri-palette-line", action: "Choose", onClick: () => { setActiveTab("settings"); setTimeout(() => document.querySelector<HTMLElement>("#appearance-card")?.scrollIntoView({ behavior: "smooth", block: "center" }), 100); } },
              ]} />
              <BioCard userId={user.id} initialBio={(profile as { bio?: string | null } | null)?.bio ?? null} onUpdated={refreshProfile} />
            </div>
            <div className="flex-1 min-w-0 flex flex-col gap-5">
              <ProfileQuickActions onReplayTour={handleReplayTour} onSuggest={() => setSuggestOpen(true)} onSubmitRequest={() => setSubmitOpen(true)} />
              <ImpactMetrics questions={communityStats.questions} answers={communityStats.answers} bestAnswers={communityStats.bestAnswers} upvotes={communityStats.upvotes} buildsCreated={rigCount} tripsPlanned={tripsPlanned} journalEntries={journalEntries} buildersHelped={communityStats.answers + communityStats.bestAnswers} buildViews={buildViews} />
              <JourneyTimeline memberSince={memberSince} rigCount={rigCount} tripsPlanned={tripsPlanned} communityAnswers={communityStats.answers} journalEntries={journalEntries} />
              <MyNetworkSection />
              <ProgressVelocityNudges />
              <ReferralCard />
            </div>
          </div>
        )}

        {activeTab === "community" && (
          <div className="max-w-3xl mx-auto">
            <div className="mb-5">
              <h2 className="text-lg font-extrabold mb-1" style={{ color: "var(--color-ink)" }}>Community</h2>
              <p className="text-sm" style={{ color: "var(--color-ink-muted)" }}>Your contributions, reputation, and impact on the community.</p>
            </div>
            <ContributorProgressWidget size="banner" pointsTotal={repPoints} level={repLevel} />
            <div className="mt-5"><CommunityTab userId={user.id} /></div>
          </div>
        )}

        {activeTab === "customers" && isInstaller && (<CustomersTab installerId={user.id} />)}

        {activeTab === "activity" && (
          <div className="max-w-2xl mx-auto">
            <div className="rounded-2xl border p-6" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
              <ActivityFeed accentColor="var(--color-learn)" />
            </div>
          </div>
        )}

        {activeTab === "settings" && (
          <div className="flex flex-col lg:flex-row gap-6 items-start">
            <div className="w-full lg:w-56 flex-shrink-0 flex flex-col gap-1 sticky top-24">
              <p className="text-[10px] font-black uppercase tracking-widest px-3 mb-2" style={{ color: "var(--color-ink-faint)" }}>Jump to</p>
              {[{ id: "plan-card", label: "Your Plan", icon: "ri-vip-crown-line" },{ id: "appearance-card", label: "Appearance", icon: "ri-palette-line" },{ id: "settings-units", label: "Units & Locale", icon: "ri-settings-4-line" },{ id: "settings-push", label: "Push Notifications", icon: "ri-notification-badge-line" },{ id: "settings-density", label: "Display Density", icon: "ri-layout-line" }].map((a) => (
                <button key={a.id} onClick={() => document.getElementById(a.id)?.scrollIntoView({ behavior: "smooth", block: "start" })} className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-all whitespace-nowrap" style={{ color: "var(--color-ink-muted)" }} onMouseEnter={(e) => { e.currentTarget.style.background = "var(--color-surface)"; e.currentTarget.style.color = "var(--color-ink)"; }} onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; e.currentTarget.style.color = "var(--color-ink-muted)"; }}>
                  <i className={`${a.icon} text-[10px]`} />{a.label}
                </button>
              ))}
              <div className="my-1 border-t" style={{ borderColor: "var(--color-border)" }} />
              {[{ id: "settings-brand", label: "Brand Interests", icon: "ri-building-line" },{ id: "settings-notifications", label: "Notifications", icon: "ri-notification-3-line" },{ id: "settings-export", label: "Data Export", icon: "ri-download-line" },{ id: "settings-privacy", label: "Privacy", icon: "ri-eye-off-line" },{ id: "settings-security", label: "Security", icon: "ri-shield-check-line" },{ id: "settings-account", label: "Account", icon: "ri-user-settings-line" }].map((a) => (
                <button key={a.id} onClick={() => document.getElementById(a.id)?.scrollIntoView({ behavior: "smooth", block: "start" })} className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-all whitespace-nowrap" style={{ color: "var(--color-ink-muted)" }} onMouseEnter={(e) => { e.currentTarget.style.background = "var(--color-surface)"; e.currentTarget.style.color = "var(--color-ink)"; }} onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; e.currentTarget.style.color = "var(--color-ink-muted)"; }}>
                  <i className={`${a.icon} text-[10px]`} />{a.label}
                </button>
              ))}
            </div>
            <div className="flex-1 min-w-0 flex flex-col gap-5">
              <div className="mb-2"><h2 className="text-lg font-extrabold mb-1" style={{ color: "var(--color-ink)" }}>Settings</h2><p className="text-sm" style={{ color: "var(--color-ink-muted)" }}>Manage your account, preferences, and privacy.</p></div>
              <div id="settings-top"><ProfileSettingsPanel userId={user.id} role={role} /></div>
              <UserRoleDashboard />
              <div id="settings-density" className="rounded-2xl border overflow-hidden" style={{ borderColor: "var(--color-border)", background: "var(--color-card)" }}>
                <DisplayDensityCard />
              </div>
              <div id="settings-referral"><ReferralCard /></div>
              <div id="settings-privacy"><PrivacySettingsPanel /></div>
              <div id="settings-security"><SecurityPanel /></div>
              <div id="settings-account" className="rounded-2xl border overflow-hidden" style={{ borderColor: "var(--color-border)", background: "var(--color-card)" }}>
                <div className="flex items-center gap-3 px-5 py-4 border-b" style={{ borderColor: "var(--color-border)" }}>
                  <div className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-ink-muted) 10%, transparent)" }}><i className="ri-shield-keyhole-line text-sm" style={{ color: "var(--color-ink-muted)" }} /></div>
                  <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>Account &amp; Security</p>
                </div>
                <div className="p-5"><AccountSettings /></div>
              </div>
            </div>
          </div>
        )}

        {activeTab === "tickets" && (
          <div className="max-w-2xl mx-auto">
            <div className="mb-5">
              <h2 className="text-lg font-extrabold mb-1" style={{ color: "var(--color-ink)" }}>My Tickets</h2>
              <p className="text-sm" style={{ color: "var(--color-ink-muted)" }}>
                Track your support requests. Need new help? <Link to="/support-hub" className="font-bold" style={{ color: "var(--color-learn)" }}>Go to Support Hub <i className="ri-arrow-right-line text-xs" /></Link>
              </p>
            </div>
            {ticketsLoading ? (
              <div className="flex items-center justify-center py-16">
                <div className="w-6 h-6 border-2 rounded-full animate-spin" style={{ borderColor: "var(--color-border)", borderTopColor: "var(--color-learn)" }} />
              </div>
            ) : tickets.length === 0 ? (
              <div className="rounded-2xl border p-8 text-center" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
                <div className="w-14 h-14 flex items-center justify-center rounded-2xl mx-auto mb-4" style={{ background: "var(--color-surface)" }}>
                  <i className="ri-ticket-line text-2xl" style={{ color: "var(--color-ink-faint)" }} />
                </div>
                <p className="text-base font-bold mb-1" style={{ color: "var(--color-ink)" }}>No tickets yet</p>
                <p className="text-sm mb-4" style={{ color: "var(--color-ink-muted)" }}>When you submit a support request, it will appear here.</p>
                <Link to="/support-hub" className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap" style={{ background: "var(--color-learn)" }}>
                  <i className="ri-add-line" />Create a ticket
                </Link>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                {tickets.map((ticket) => {
                  const st = TICKET_STATUS_STYLES[ticket.status];
                  return (
                    <div key={ticket.id} className="flex items-start gap-4 p-4 rounded-2xl border" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
                      <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: `color-mix(in srgb, ${ticket.category_color} 7%, transparent)` }}>
                        <i className={`${ticket.category_icon} text-sm`} style={{ color: ticket.category_color }} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1 flex-wrap">
                          <span className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{ticket.category}</span>
                          <span className="text-[9px] font-bold px-2 py-0.5 rounded-full" style={{ background: st.bg, color: st.color }}>{st.label}</span>
                        </div>
                        <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{ticket.description}</p>
                        <p className="text-[10px] mt-1.5" style={{ color: "var(--color-ink-faint)" }}>Submitted {new Date(ticket.created_at).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" })}</p>
                      </div>
                      <Link to="/support-hub" className="flex-shrink-0 w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer" style={{ color: "var(--color-ink-faint)" }}>
                        <i className="ri-arrow-right-line text-sm" />
                      </Link>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {!VALID_TABS.includes(activeTab) && (
          <div className="flex flex-col items-center py-16 text-center">
            <div className="w-14 h-14 flex items-center justify-center rounded-2xl mb-4" style={{ background: "var(--color-surface)" }}><i className="ri-error-warning-line text-2xl" style={{ color: "var(--color-ink-muted)" }} /></div>
            <p className="text-base font-bold mb-1" style={{ color: "var(--color-ink)" }}>Page not found</p>
            <p className="text-sm mb-4" style={{ color: "var(--color-ink-muted)" }}>This profile section doesn&apos;t exist.</p>
            <button onClick={() => switchTab("profile")} className="px-5 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap" style={{ background: "var(--color-learn)" }}>Go to Profile</button>
          </div>
        )}
      </div>
    </PageShell>
  );
}