import { useState, useEffect, useCallback } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useTabPersistence } from "@/hooks/useTabPersistence";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import { usePalette } from "@/hooks/usePalette";
import PageShell from "@/components/feature/PageShell";
import KeyboardShortcutsModal from "@/components/feature/KeyboardShortcutsModal";
import TestingDashboard from "./components/TestingDashboard";
import SmokeTestRunner from "@/components/feature/SmokeTestRunner";
import BundleAudit from "@/components/feature/BundleAudit";
import TestQueue from "./components/TestQueue";
import FeatureTestStatus from "./components/FeatureTestStatus";
import UxFeedbackTab from "./components/UxFeedbackTab";
import BugReportsTab from "./components/BugReportsTab";
import MyTestHistory from "./components/MyTestHistory";
import TesterInbox from "./components/TesterInbox";
import RegressionRunSummary from "./components/RegressionRunSummary";
import RoleDashboardMobileNav from "@/components/feature/RoleDashboardMobileNav";
import ChatDrawer from "@/components/feature/ChatDrawer";
import TestTemplatesPanel from "./components/TestTemplatesPanel";
import RegressionSuiteManager from "./components/RegressionSuiteManager";
import CoverageHeatmap from "./components/CoverageHeatmap";
import EnvironmentStatus from "./components/EnvironmentStatus";
import UnifiedNotifications from "@/components/feature/UnifiedNotifications";
import RoleOnboarding from "@/components/feature/RoleOnboarding";
import DarkModeToggle from "@/components/base/DarkModeToggle";
import TestCaseManagerTab from "@/pages/admin/components/TestCaseManagerTab";
import FeatureFlagsPanel from "@/components/feature/FeatureFlagsPanel";
import StagingDataSeed from "@/components/feature/StagingDataSeed";

type TestingTab = "dashboard" | "queue" | "my_tests" | "regression" | "features" | "ux_feedback" | "bugs" | "my_history" | "inbox" | "templates" | "suites" | "coverage" | "environments" | "test_case_manager" | "feature_flags" | "staging_seed";

interface NavCounts { queue: number; myTests: number; failing: number; openBugs: number; inbox: number; }

export default function TestingPage() {
  const { user, profile, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const palette = usePalette();

  const tabParam = searchParams.get("tab") as TestingTab | null;
  const [activeTab, setActiveTab] = useTabPersistence<TestingTab>("testing", "dashboard", tabParam);
  const [counts, setCounts] = useState<NavCounts>({ queue: 0, myTests: 0, failing: 0, openBugs: 0, inbox: 0 });

  const isAdmin = profile?.role === "admin";
  const isTester = (profile?.roles ?? []).includes("tester") || isAdmin;

  useEffect(() => {
    if (authLoading) return;
    if (!user || !isTester) navigate("/", { replace: true });
  }, [user, profile, authLoading, isTester, navigate]);

  // Tab sync handled by useTabPersistence

  const fetchCounts = useCallback(async () => {
    if (!user) return;
    const [queueRes, myRes, failRes, bugsRes, inboxRes] = await Promise.all([
      supabase.from("test_cases").select("id", { count: "exact", head: true }).in("status", ["untested", "needs_retest"]),
      supabase.from("test_cases").select("id", { count: "exact", head: true }).eq("claimed_by", user.id).eq("status", "in_testing"),
      supabase.from("test_cases").select("id", { count: "exact", head: true }).eq("status", "failed"),
      supabase.from("bug_reports").select("id", { count: "exact", head: true }).in("status", ["open", "investigating"]),
      supabase.from("community_notifications").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("is_read", false),
    ]);
    setCounts({ queue: queueRes.count ?? 0, myTests: myRes.count ?? 0, failing: failRes.count ?? 0, openBugs: bugsRes.count ?? 0, inbox: inboxRes.count ?? 0 });
  }, [user]);

  useEffect(() => { fetchCounts(); }, [fetchCounts]);

  const switchTab = (tab: TestingTab) => {
    setActiveTab(tab);
    setSearchParams(tab === "dashboard" ? {} : { tab });
    fetchCounts();
  };

  // Palette tokens
  const accent = palette.learn;
  const bg = "#f8f6f1";
  const border = "#e0dbd0";
  const text = "#1c2b1e";
  const textMuted = "#6b7c6e";
  const textFaint = "#a0b0a4";
  const cardBg = "#ffffff";
  const sidebarBg = "#f2ede6";

  type NavItem = { id: TestingTab; label: string; icon: string; badge?: number; badgeColor?: string; group?: string };
  const NAV: NavItem[] = [
    { id: "dashboard", label: "Dashboard", icon: "ri-dashboard-line" },
    { id: "queue", label: "Test Queue", icon: "ri-list-check-3", badge: counts.queue || undefined, badgeColor: "amber", group: "work" },
    { id: "my_tests", label: "My Active Tests", icon: "ri-user-received-line", badge: counts.myTests || undefined, badgeColor: "accent", group: "work" },
    { id: "regression", label: "Regression", icon: "ri-refresh-line", badge: undefined, badgeColor: undefined, group: "work" },
    { id: "features", label: "Feature Coverage", icon: "ri-apps-line", badge: counts.failing > 0 ? counts.failing : undefined, badgeColor: "red", group: "overview" },
    { id: "ux_feedback", label: "UX / UI Feedback", icon: "ri-eye-line", group: "overview" },
    { id: "bugs", label: "Bug Reports", icon: "ri-bug-line", badge: counts.openBugs > 0 ? counts.openBugs : undefined, badgeColor: "red", group: "overview" },
    { id: "templates", label: "Templates", icon: "ri-file-copy-line", group: "resources" },
    { id: "suites", label: "Regression Suites", icon: "ri-folder-line", group: "resources" },
    { id: "coverage", label: "Coverage Heatmap", icon: "ri-layout-grid-line", group: "resources" },
    { id: "environments", label: "Environments", icon: "ri-server-line", group: "resources" },
    { id: "feature_flags", label: "Feature Flags", icon: "ri-toggle-line", group: "dev_tools" },
    { id: "staging_seed", label: "Staging Seed", icon: "ri-seedling-line", group: "dev_tools" },
    { id: "my_history", label: "My History", icon: "ri-history-line", group: "personal" },
    { id: "inbox", label: "Inbox", icon: "ri-inbox-line", badge: counts.inbox > 0 ? counts.inbox : undefined, badgeColor: "accent", group: "personal" },
    { id: "test_case_manager", label: "Test Case Manager", icon: "ri-radar-line", group: "admin_tools" },
  ];

  const renderNavGroup = (group?: string) =>
    NAV.filter((n) => n.group === group).map((item) => {
      const isActive = activeTab === item.id;
      return (
        <button key={item.id} onClick={() => switchTab(item.id)} className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-semibold transition-all cursor-pointer text-left w-full" style={isActive ? { backgroundColor: `${accent}15`, color: accent, border: `1px solid ${accent}25` } : { color: textMuted, border: "1px solid transparent" }} onMouseEnter={(e) => { if (!isActive) (e.currentTarget as HTMLElement).style.backgroundColor = `${accent}08`; }} onMouseLeave={(e) => { if (!isActive) (e.currentTarget as HTMLElement).style.backgroundColor = "transparent"; }}>
          <div className="w-5 h-5 flex items-center justify-center flex-shrink-0">
            <i className={`${item.icon} text-sm`} style={{ color: isActive ? accent : textMuted }} />
          </div>
          <span className="flex-1">{item.label}</span>
          {item.badge && item.badge > 0 && (
            <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full whitespace-nowrap ${item.badgeColor === "red" ? "bg-[color-mix(in_srgb,var(--color-danger)_15%,transparent)] text-[var(--color-danger)]" : item.badgeColor === "accent" ? "" : "bg-[color-mix(in_srgb,var(--color-warning)_15%,transparent)] text-[var(--color-warning)]"}`}
              style={item.badgeColor === "accent" ? { backgroundColor: `${accent}15`, color: accent } : {}}>
              {item.badge}
            </span>
          )}
        </button>
      );
    });

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: bg }}>
        <div className="w-6 h-6 border-2 rounded-full animate-spin" style={{ borderColor: `${accent}30`, borderTopColor: accent }} />
      </div>
    );
  }

  if (!user || !isTester) return null;

  const totalPending = counts.queue + counts.myTests;

  return (
    <PageShell seoTitle="Testing Hub | DIY Off-Grid Advisor" seoDescription="Platform QA and testing hub for testers.">

      <div className="pt-[72px]">
        {/* ── Page Header ── */}
        <div style={{ borderBottom: `1px solid ${border}`, background: `linear-gradient(to bottom, ${cardBg}, ${bg})` }}>
          <div className="max-w-[1400px] mx-auto px-6 py-8">
            <div className="flex items-start justify-between gap-4 flex-wrap">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-8 h-8 flex items-center justify-center rounded-xl" style={{ backgroundColor: `${accent}15`, border: `1px solid ${accent}25` }}>
                    <i className="ri-test-tube-line text-sm" style={{ color: accent }} />
                  </div>
                  <span className="text-[10px] font-black uppercase tracking-widest" style={{ color: `${accent}90` }}>Testing Hub</span>
                </div>
                <h1 className="text-2xl font-black mb-1" style={{ color: text }}>Testing Hub</h1>
                <p className="text-sm" style={{ color: textMuted }}>Platform QA · Feature test cases · Pass/fail tracking · Coverage reporting</p>
              </div>

              {/* Workspace switcher */}
              <div className="flex items-center gap-2 flex-wrap">
                {counts.failing > 0 && (
                  <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)] border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]">
                    <div className="w-2 h-2 rounded-full bg-[var(--color-danger)] animate-pulse" />
                    <span className="text-xs font-bold text-[var(--color-danger)]">{counts.failing} failing</span>
                  </div>
                )}
                {counts.queue > 0 && (
                  <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-[color-mix(in_srgb,var(--color-warning)_10%,transparent)] border border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]">
                    <div className="w-2 h-2 rounded-full bg-[var(--color-warning)]" />
                    <span className="text-xs font-bold text-[var(--color-warning)]">{counts.queue} in queue</span>
                  </div>
                )}
                {/* Current workspace indicator */}
                <div className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap" style={{ border: `1px solid ${accent}`, color: accent, background: `${accent}10` }}>
                  <i className="ri-test-tube-line text-xs" />Testing Hub
                  <i className="ri-check-line text-[10px]" />
                </div>
                {isAdmin && (
                  <button onClick={() => navigate("/admin")} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap" style={{ border: `1px solid ${border}`, color: textMuted, background: cardBg }} onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = accent; (e.currentTarget as HTMLElement).style.color = accent; }} onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = border; (e.currentTarget as HTMLElement).style.color = textMuted; }}>
                    <i className="ri-shield-user-line text-xs" />Admin Hub
                  </button>
                )}
                {((profile?.roles ?? []).includes("mod_community") || isAdmin) && (
                  <button onClick={() => navigate("/moderation")} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap" style={{ border: `1px solid ${border}`, color: textMuted, background: cardBg }} onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = accent; (e.currentTarget as HTMLElement).style.color = accent; }} onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = border; (e.currentTarget as HTMLElement).style.color = textMuted; }}>
                    <i className="ri-heart-pulse-line text-xs" />Advocate Hub
                  </button>
                )}
                {((profile?.roles ?? []).includes("fact_checker") || isAdmin) && (
                  <button onClick={() => navigate("/admin/fact-check")} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap" style={{ border: `1px solid ${border}`, color: textMuted, background: cardBg }} onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = accent; (e.currentTarget as HTMLElement).style.color = accent; }} onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = border; (e.currentTarget as HTMLElement).style.color = textMuted; }}>
                    <i className="ri-microscope-line text-xs" />Fact Check Hub
                  </button>
                )}
                {((profile?.roles ?? []).includes("spec_reviewer") || (profile?.roles ?? []).includes("fact_checker") || isAdmin) && (
                  <button onClick={() => navigate("/admin/spec-review")} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap" style={{ border: `1px solid ${border}`, color: textMuted, background: cardBg }} onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = accent; (e.currentTarget as HTMLElement).style.color = accent; }} onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = border; (e.currentTarget as HTMLElement).style.color = textMuted; }}>
                    <i className="ri-database-2-line text-xs" />Specs Hub
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Mobile tab strip */}
        <RoleDashboardMobileNav
          items={NAV.map((n) => ({ id: n.id, label: n.label, icon: n.icon, badge: n.badge, badgeColor: n.badgeColor as "red" | "amber" | "accent" | undefined }))}
          activeTab={activeTab}
          onSwitch={(tab) => switchTab(tab as TestingTab)}
          accent={accent}
          border={border}
          text={text}
          textMuted={textMuted}
        />

        {/* Main panel */}
        <div className="max-w-[1400px] mx-auto px-4 md:px-6 py-6 md:py-8">
          <div className="flex gap-0 min-h-[700px] rounded-2xl overflow-hidden" style={{ border: `1px solid ${border}` }}>

            {/* Sidebar — hidden on mobile */}
            <aside className="hidden md:flex w-[210px] flex-shrink-0 flex-col py-4 px-2.5 gap-0.5" style={{ background: sidebarBg, borderRight: `1px solid ${border}` }}>
              <div className="flex items-center gap-2 px-2 mb-4">
                <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ backgroundColor: `${accent}15`, border: `1px solid ${accent}25` }}>
                  <i className="ri-test-tube-line text-xs" style={{ color: accent }} />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold truncate" style={{ color: text }}>Testing Hub</p>
                  {counts.failing > 0 && <p className="text-[9px] font-bold text-[var(--color-danger)]">{counts.failing} failing</p>}
                </div>
              </div>

              {renderNavGroup(undefined)}

              <div className="mt-4 mb-1 px-2 pt-3" style={{ borderTop: `1px solid ${border}` }}>
                <p className="text-[9px] font-bold uppercase tracking-widest" style={{ color: textFaint }}>My Work</p>
              </div>
              {renderNavGroup("work")}

              <div className="mt-4 mb-1 px-2 pt-3" style={{ borderTop: `1px solid ${border}` }}>
                <p className="text-[9px] font-bold uppercase tracking-widest" style={{ color: textFaint }}>Overview</p>
              </div>
              {renderNavGroup("overview")}

              <div className="mt-4 mb-1 px-2 pt-3" style={{ borderTop: `1px solid ${border}` }}>
                <p className="text-[9px] font-bold uppercase tracking-widest" style={{ color: textFaint }}>Resources</p>
              </div>
              {renderNavGroup("resources")}

              <div className="mt-4 mb-1 px-2 pt-3" style={{ borderTop: `1px solid ${border}` }}>
                <p className="text-[9px] font-bold uppercase tracking-widest" style={{ color: textFaint }}>Personal</p>
              </div>
              {renderNavGroup("personal")}

              <div className="mt-4 mb-1 px-2 pt-3" style={{ borderTop: `1px solid ${border}` }}>
                <p className="text-[9px] font-bold uppercase tracking-widest" style={{ color: textFaint }}>Dev Tools</p>
              </div>
              {renderNavGroup("dev_tools")}

              {isAdmin && (
                <>
                  <div className="mt-4 mb-1 px-2 pt-3" style={{ borderTop: `1px solid ${border}` }}>
                    <p className="text-[9px] font-bold uppercase tracking-widest" style={{ color: textFaint }}>Admin Tools</p>
                  </div>
                  {renderNavGroup("admin_tools")}
                </>
              )}

              {/* User identity footer */}
              <div className="mt-auto pt-4 px-2" style={{ borderTop: `1px solid ${border}` }}>
                <div className="flex items-center gap-2">
                  {profile?.avatar_url ? (
                    <img src={profile.avatar_url} alt="avatar" className="w-7 h-7 rounded-full object-cover flex-shrink-0" />
                  ) : (
                    <div className="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0" style={{ backgroundColor: `${accent}20` }}>
                      <i className="ri-user-line text-xs" style={{ color: accent }} />
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold truncate" style={{ color: text }}>{profile?.display_name ?? user?.email?.split("@")[0]}</p>
                    <p className="text-[9px] font-bold" style={{ color: accent }}>Tester</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 mt-3">
                  <DarkModeToggle accent={accent} border={border} text={text} textMuted={textMuted} textFaint={textFaint} cardBg={cardBg} sidebarBg={sidebarBg} />
                  <button onClick={() => navigate(isAdmin ? "/admin" : "/profile")} className="flex items-center gap-1.5 text-[10px] transition-colors cursor-pointer" style={{ color: textFaint }} onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = text; }} onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = textFaint; }}>
                    <i className="ri-arrow-left-line text-[10px]" />
                    {isAdmin ? "Back to Admin" : "Back to Profile"}
                  </button>
                </div>
                <div className="mt-2">
                  <KeyboardShortcutsModal
                    hasAdmin={isAdmin}
                    hasMod={(profile?.roles ?? []).includes("mod_community") || isAdmin}
                    hasQA={(profile?.roles ?? []).includes("qa") || isAdmin}
                    hasTester
                    hasFactChecker={(profile?.roles ?? []).includes("fact_checker") || isAdmin}
                    hasSpecReviewer={(profile?.roles ?? []).includes("spec_reviewer") || isAdmin}
                  />
                </div>
              </div>
            </aside>

            {/* Content area */}
            <div className="flex-1 min-w-0 p-6 overflow-y-auto" style={{ background: cardBg }}>
              {/* Content header */}
              <div className="mb-6 pb-4" style={{ borderBottom: `1px solid ${border}` }}>
                <p className="text-[10px] font-black uppercase tracking-widest mb-1" style={{ color: textFaint }}>TESTING HUB</p>
                <h2 className="text-lg font-extrabold" style={{ color: text }}>
                  {NAV.find((n) => n.id === activeTab)?.label ?? "Dashboard"}
                </h2>
              </div>

              {activeTab === "dashboard" && <TestingDashboard onNavigate={switchTab} />}
              {activeTab === "queue" && <TestQueue filterMine={false} />}
              {activeTab === "my_tests" && <TestQueue filterMine={true} />}
              {activeTab === "regression" && (
                <div className="flex flex-col gap-6">
                  <RegressionRunSummary />
                  <TestQueue filterMine={false} regressionMode={true} />
                </div>
              )}
              {activeTab === "features" && <FeatureTestStatus />}
              {activeTab === "ux_feedback" && <UxFeedbackTab />}
              {activeTab === "bugs" && <BugReportsTab />}
              {activeTab === "my_history" && <MyTestHistory />}
              {activeTab === "inbox" && <TesterInbox />}
              {activeTab === "templates" && <TestTemplatesPanel accent={accent} border={border} text={text} textMuted={textMuted} textFaint={textFaint} cardBg={cardBg} sidebarBg={sidebarBg} />}
              {activeTab === "suites" && <RegressionSuiteManager accent={accent} border={border} text={text} textMuted={textMuted} textFaint={textFaint} cardBg={cardBg} sidebarBg={sidebarBg} />}
              {activeTab === "coverage" && <CoverageHeatmap accent={accent} border={border} text={text} textMuted={textMuted} textFaint={textFaint} cardBg={cardBg} sidebarBg={sidebarBg} />}
              {activeTab === "environments" && <EnvironmentStatus accent={accent} border={border} text={text} textMuted={textMuted} textFaint={textFaint} cardBg={cardBg} sidebarBg={sidebarBg} />}
              {activeTab === "feature_flags" && <FeatureFlagsPanel accent={accent} border={border} text={text} textMuted={textMuted} textFaint={textFaint} cardBg={cardBg} />}
              {activeTab === "staging_seed" && <StagingDataSeed accent={accent} border={border} text={text} textMuted={textMuted} textFaint={textFaint} cardBg={cardBg} sidebarBg={sidebarBg} />}
              {activeTab === "test_case_manager" && <TestCaseManagerTab />}
            </div>
          </div>
        </div>
      </div>

      <ChatDrawer defaultChannel="testers" />
    </PageShell>
  );
}
