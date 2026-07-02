import { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import { usePalette } from "@/hooks/usePalette";
import { useTabPersistence } from "@/hooks/useTabPersistence";
import PageShell from "@/components/feature/PageShell";
import KeyboardShortcutsModal from "@/components/feature/KeyboardShortcutsModal";
import AdminDashboard from "@/pages/admin/components/AdminDashboard";
import ProductsTab from "@/pages/admin/components/ProductsTab";
import BrandRequestsTab from "@/pages/admin/components/BrandRequestsTab";
import UsersTab from "@/pages/admin/components/UsersTab";
import ProductRequestsTab from "@/pages/admin/components/ProductRequestsTab";
import LoadRequestsTab from "@/pages/admin/components/LoadRequestsTab";
import FeedbackTab from "@/pages/admin/components/FeedbackTab";
import ManualUrlsTab from "@/pages/admin/components/ManualUrlsTab";
import VerifiedBuildsTab from "@/pages/admin/components/VerifiedBuildsTab";
import FeatureAccessTab from "@/pages/admin/components/FeatureAccessTab";
import ExperienceReportsTab from "@/pages/admin/components/ExperienceReportsTab";
import FeatureStatusTab from "@/pages/admin/components/FeatureStatusTab";
import CalculatorIssueReportsTab from "@/pages/admin/components/CalculatorIssueReportsTab";
import RoleDashboardMobileNav from "@/components/feature/RoleDashboardMobileNav";
import DiscountsTab from "@/pages/admin/components/DiscountsTab";
import HeroSlidesTab from "@/pages/admin/components/HeroSlidesTab";
import StripeSetupGuide from "@/pages/admin/components/StripeSetupGuide";
import BugReportsAdminTab from "@/pages/admin/components/BugReportsAdminTab";
import TestCaseManagerTab from "@/pages/admin/components/TestCaseManagerTab";
import FeatureChangelogTab from "@/pages/admin/components/FeatureChangelogTab";
import RlsAuditTab from "@/pages/admin/components/RlsAuditTab";
import ChatDrawer from "@/components/feature/ChatDrawer";
import BriefGeneratorTab from "@/pages/admin/components/BriefGeneratorTab";
import DecisionLogTab from "@/pages/admin/components/DecisionLogTab";
import ContentReviewTab from "@/pages/admin/components/ContentReviewTab";
import LearnRequestsTab from "@/pages/admin/components/LearnRequestsTab";
import InfraTab from "@/pages/admin/components/InfraTab";
import AiModelHealthTab from "@/pages/admin/components/AiModelHealthTab";
import AiUsageAnalyticsTab from "@/pages/admin/components/AiUsageAnalyticsTab";
import FaultCodesAdminTab from "@/pages/admin/components/FaultCodesAdminTab";
import DarkModeToggle from "@/components/base/DarkModeToggle";
import ModAuditTab from "@/pages/moderation/components/ModAuditTab";
import LegalDisputesTab from "@/pages/admin/components/LegalDisputesTab";
import HubCard from "@/pages/hub-health/components/HubCard";
import HubScoreRing, { scoreColor } from "@/pages/hub-health/components/HubScoreRing";
import { getRankedHubs, getPlatformHealth, getDimensionAverages, getQuickWins } from "@/lib/hubHealthData";
import UnifiedRecommendationList from "@/pages/admin/components/UnifiedRecommendationList";
import FoundingRosterTab from "@/pages/admin/components/FoundingRosterTab";
import SubscriptionAnalyticsTab from "@/pages/admin/components/SubscriptionAnalyticsTab";
import GracePeriodConfigPanel from "@/pages/admin/components/GracePeriodConfigPanel";
import ProductImportPanel from "@/pages/admin/components/ProductImportPanel";
import SpecVerificationPanel from "@/pages/admin/components/SpecVerificationPanel";
import PhotoContributionsTab from "@/pages/admin/components/PhotoContributionsTab";
import ProductConnectionSeeder from "@/components/feature/ProductConnectionSeeder";
import CrashLogTab from "@/pages/admin/components/CrashLogTab";
import ApplianceLibraryTab from "@/pages/admin/components/ApplianceLibraryTab";
import RenogyDiagnosticPage from "@/pages/admin/components/RenogyDiagnosticPage";


// ── Hub Health Embed ─────────────────────────────────────────────────────────────────────────────────
function HubHealthEmbed({ onOpenFull, accent, border, text, textMuted, textFaint, cardBg, sidebarBg }: {
  onOpenFull: () => void;
  accent: string; border: string; text: string; textMuted: string; textFaint: string; cardBg: string; sidebarBg: string;
}) {
  const platform = getPlatformHealth();
  const ranked = getRankedHubs();
  const dimAvgs = getDimensionAverages();
  const quickWins = getQuickWins();
  const platformTrend = platform.overall - platform.previous;

  return (
    <div className="flex flex-col gap-5">
      {/* Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <p className="text-[10px] font-black uppercase tracking-widest mb-1" style={{ color: textFaint }}>Platform Intelligence</p>
          <h2 className="text-lg font-extrabold" style={{ color: text }}>Hub Health Scorecard</h2>
          <p className="text-xs mt-0.5" style={{ color: textMuted }}>{platform.hubCount} hubs · {platform.totalFeaturesShipped}/{platform.totalFeaturesPlanned} features shipped</p>
        </div>
        <button
          onClick={onOpenFull}
          className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap transition-all"
          style={{ background: `${accent}10`, color: accent, border: `1px solid ${accent}25` }}
        >
          <i className="ri-external-link-line text-xs" />
          Open Full Dashboard
        </button>
      </div>

      {/* Platform score + dimensions */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="md:col-span-2 rounded-2xl border p-5 flex items-center gap-5" style={{ background: cardBg, borderColor: border }}>
          <HubScoreRing score={platform.overall} size={80} stroke={7} />
          <div className="flex-1">
            <p className="text-[10px] font-black uppercase tracking-widest mb-1" style={{ color: textFaint }}>Platform Health</p>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-2xl font-black" style={{ color: scoreColor(platform.overall) }}>{platform.overall}</span>
              <span className="text-sm font-bold" style={{ color: scoreColor(platform.overall) }}>/100</span>
              {platformTrend !== 0 && (
                <span className="text-xs font-bold px-1.5 py-0.5 rounded-full" style={{ background: platformTrend > 0 ? "#dcfce7" : "#fee2e2", color: platformTrend > 0 ? "#16a34a" : "#dc2626" }}>
                  {platformTrend > 0 ? "+" : ""}{platformTrend}
                </span>
              )}
            </div>
            <p className="text-xs" style={{ color: textMuted }}>{platform.criticalCount} critical · {platform.highCount} high priority</p>
          </div>
        </div>
        {[
          { label: "Feature Coverage", value: platform.avgFeatureCoverage, icon: "ri-list-check-2" },
          { label: "Data Integration", value: platform.avgDataIntegration, icon: "ri-database-2-line" },
          { label: "UX Polish", value: platform.avgUxPolish, icon: "ri-brush-line" },
          { label: "Mobile Ready", value: platform.avgMobileReadiness, icon: "ri-smartphone-line" },
        ].map((m) => (
          <div key={m.label} className="rounded-2xl border p-4" style={{ background: cardBg, borderColor: border }}>
            <div className="flex items-center gap-2 mb-2">
              <div className="w-6 h-6 flex items-center justify-center rounded-md" style={{ background: `${scoreColor(m.value)}12` }}>
                <i className={`${m.icon} text-xs`} style={{ color: scoreColor(m.value) }} />
              </div>
              <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: textFaint }}>{m.label}</span>
            </div>
            <span className="text-xl font-black" style={{ color: scoreColor(m.value) }}>{m.value}</span>
          </div>
        ))}
      </div>

      {/* Dimension averages */}
      <div className="rounded-2xl border p-5" style={{ background: cardBg, borderColor: border }}>
        <p className="text-[10px] font-black uppercase tracking-widest mb-4" style={{ color: textFaint }}>Dimension Averages</p>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {dimAvgs.map((d) => (
            <div key={d.dimension} className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs" style={{ color: textMuted }}>{d.dimension}</span>
                <span className="text-xs font-black" style={{ color: scoreColor(d.avg) }}>{d.avg}</span>
              </div>
              <div className="h-1.5 rounded-full overflow-hidden" style={{ background: sidebarBg }}>
                <div className="h-full rounded-full transition-all" style={{ width: `${d.avg}%`, background: scoreColor(d.avg) }} />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Quick wins */}
      {quickWins.length > 0 && (
        <div className="rounded-2xl border p-5" style={{ background: `${accent}04`, borderColor: `${accent}15` }}>
          <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: textFaint }}>Quick Wins</p>
          <div className="flex flex-col gap-2">
            {quickWins.slice(0, 4).map((w) => (
              <div key={w.hub + w.dimension} className="flex items-center gap-3 p-3 rounded-xl" style={{ background: cardBg, border: `1px solid ${border}` }}>
                <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${accent}12` }}>
                  <i className="ri-arrow-up-circle-line text-sm" style={{ color: accent }} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold truncate" style={{ color: text }}>{w.hub}</p>
                  <p className="text-[10px] truncate" style={{ color: textMuted }}>{w.dimension} — {w.action}</p>
                </div>
                <span className="text-[10px] font-black flex-shrink-0" style={{ color: scoreColor(w.currentScore) }}>{w.currentScore}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Hub rankings */}
      <div className="rounded-2xl border p-5" style={{ background: cardBg, borderColor: border }}>
        <p className="text-[10px] font-black uppercase tracking-widest mb-4" style={{ color: textFaint }}>Hub Rankings</p>
        <div className="flex flex-col gap-3">
          {ranked.map((hub, i) => (
            <HubCard key={hub.id} hub={hub} index={i} />
          ))}
        </div>
      </div>
    </div>
  );
}

type AdminTab =
  | "dashboard" | "products" | "brand_requests" | "product_requests"
  | "load_requests" | "users" | "feedback" | "experience_reports"
  | "manual_urls" | "verified_builds"
  | "feature_access" | "calculator_issues" | "discounts"
  | "hero_slides" | "content_review" | "learn_requests"
  | "brief_generator" | "decision_log" | "infra"
  | "fault_codes" | "ai_health" | "audit_log" | "hub_health"
  | "legal_disputes" | "recommendations" | "stripe_setup" | "founding_roster" | "ai_usage"
  | "sub_analytics" | "grace_period" | "a_team" | "product_import" | "spec_integrity"
  | "photo_contributions" | "connection_seeder" | "crash_log" | "appliance_library" | "monitoring_diagnostic";

interface PendingCounts {
  brand: number; product: number; productReq: number; loadReq: number;
  feedback: number; expReports: number; communityQ: number;
}
interface RoleCounts {
  modPending: number; modFlags: number; qaFactChecks: number;
  qaLearnReqs: number; testQueue: number; testFailing: number; openBugs: number;
  coverageGaps: number;
}
type NavItem = { id: AdminTab; label: string; icon: string; badge?: number; group?: string };

export default function AdminPage() {
  const { user, profile, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const palette = usePalette();

  const tabParam = searchParams.get("tab") as AdminTab | null;
  const [activeTab, setActiveTab] = useTabPersistence<AdminTab>("admin", "dashboard", tabParam);
  const [pendingCounts, setPendingCounts] = useState<PendingCounts>({
    brand: 0, product: 0, productReq: 0, loadReq: 0, feedback: 0, expReports: 0, communityQ: 0,
  });
  const [roleCounts, setRoleCounts] = useState<RoleCounts>({
    modPending: 0, modFlags: 0, qaFactChecks: 0, qaLearnReqs: 0, testQueue: 0, testFailing: 0, openBugs: 0, coverageGaps: 0,
  });

  useEffect(() => {
    if (authLoading) return;
    if (!user) { navigate("/auth?returnTo=/admin", { replace: true }); return; }
    if (profile && profile.role !== "admin") { navigate("/", { replace: true }); }
  }, [authLoading, user, profile, navigate]);

  // Tab sync handled by useTabPersistence

  const fetchCounts = useCallback(async () => {
    const [b, p, pr, lr, f, er, cq, mPend, mFlags, qaFc, qaLr, tQueue, tFail, openBugs] = await Promise.all([
      supabase.from("brand_requests").select("id", { count: "exact", head: true }).eq("status", "pending"),
      supabase.from("products").select("id", { count: "exact", head: true }).eq("status", "pending"),
      supabase.from("product_requests").select("id", { count: "exact", head: true }).eq("status", "pending"),
      supabase.from("load_requests").select("id", { count: "exact", head: true }).eq("status", "pending"),
      supabase.from("feedback").select("id", { count: "exact", head: true }).eq("status", "pending"),
      supabase.from("experience_reports").select("id", { count: "exact", head: true }).eq("status", "pending"),
      supabase.from("community_questions").select("id", { count: "exact", head: true }).eq("status", "pending"),
      supabase.from("community_questions").select("id", { count: "exact", head: true }).eq("status", "pending"),
      supabase.from("community_flags").select("id", { count: "exact", head: true }).not("reason", "ilike", "[resolved:%]"),
      supabase.from("fact_checks").select("id", { count: "exact", head: true }).eq("status", "pending"),
      supabase.from("learn_requests").select("id", { count: "exact", head: true }).eq("status", "pending"),
      supabase.from("test_cases").select("id", { count: "exact", head: true }).in("status", ["untested", "needs_retest"]),
      supabase.from("test_cases").select("id", { count: "exact", head: true }).eq("status", "failed"),
      supabase.from("bug_reports").select("id", { count: "exact", head: true }).in("status", ["open", "investigating"]),
    ]);
    setPendingCounts({ brand: b.count ?? 0, product: p.count ?? 0, productReq: pr.count ?? 0, loadReq: lr.count ?? 0, feedback: f.count ?? 0, expReports: er.count ?? 0, communityQ: cq.count ?? 0 });
    // Coverage gaps: feature_status rows with test_status = 'untested' AND test_case_count = 0
    const { count: gapsCount } = await supabase
      .from("feature_status")
      .select("id", { count: "exact", head: true })
      .eq("test_status", "untested")
      .eq("test_case_count", 0);
    setRoleCounts({ modPending: mPend.count ?? 0, modFlags: mFlags.count ?? 0, qaFactChecks: qaFc.count ?? 0, qaLearnReqs: qaLr.count ?? 0, testQueue: tQueue.count ?? 0, testFailing: tFail.count ?? 0, openBugs: openBugs.count ?? 0, coverageGaps: gapsCount ?? 0 });
  }, []);

  const [lastRefresh, setLastRefresh] = useState(new Date());
  const [refreshing, setRefreshing] = useState(false);
  const autoRefreshRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchCounts();
    setLastRefresh(new Date());
    setRefreshing(false);
  }, [fetchCounts]);

  useEffect(() => {
    fetchCounts();
    setLastRefresh(new Date());
    // Auto-refresh every 60s
    autoRefreshRef.current = setInterval(() => {
      fetchCounts();
      setLastRefresh(new Date());
    }, 60_000);
    return () => { if (autoRefreshRef.current) clearInterval(autoRefreshRef.current); };
  }, [fetchCounts]);

  const switchTab = (tab: AdminTab) => {
    setActiveTab(tab);
    setSearchParams(tab === "dashboard" ? {} : { tab });
  };

  const totalPending = pendingCounts.brand + pendingCounts.product + pendingCounts.productReq + pendingCounts.loadReq + pendingCounts.feedback;
  const modTotal = roleCounts.modPending + roleCounts.modFlags;
  const qaTotal = roleCounts.qaFactChecks + roleCounts.qaLearnReqs;

  // Palette-derived tokens
  const accent = palette.learn;
  const bg = "var(--color-surface)";
  const border = "var(--color-border)";
  const text = "var(--color-ink)";
  const textMuted = "var(--color-ink-muted)";
  const textFaint = "var(--color-ink-faint)";
  const cardBg = "var(--color-card)";
  const sidebarBg = "var(--color-surface-muted)";

  const NAV: NavItem[] = [
    { id: "dashboard", label: "Dashboard", icon: "ri-dashboard-line" },
    { id: "products", label: "Products", icon: "ri-database-2-line", badge: pendingCounts.product || undefined, group: "manage" },
    { id: "users", label: "Users", icon: "ri-user-line", group: "manage" },
    { id: "founding_roster", label: "Founding Members", icon: "ri-vip-crown-line", group: "manage" },
    { id: "sub_analytics", label: "Sub Analytics", icon: "ri-bar-chart-2-line", group: "manage" },
    { id: "grace_period", label: "Grace Period", icon: "ri-time-line", group: "manage" },
    { id: "brand_requests", label: "Brands", icon: "ri-building-line", badge: pendingCounts.brand || undefined, group: "requests" },
    { id: "product_requests", label: "Products", icon: "ri-box-3-line", badge: pendingCounts.productReq || undefined, group: "requests" },
    { id: "load_requests", label: "Loads", icon: "ri-plug-line", badge: pendingCounts.loadReq || undefined, group: "requests" },
    { id: "appliance_library", label: "Appliance Library", icon: "ri-archive-2-line", group: "platform" },
    { id: "feedback", label: "Feedback", icon: "ri-feedback-line", badge: pendingCounts.feedback || undefined, group: "requests" },
    { id: "experience_reports", label: "Exp. Reports", icon: "ri-file-list-3-line", badge: pendingCounts.expReports || undefined, group: "requests" },
    { id: "manual_urls", label: "Product Manuals", icon: "ri-file-pdf-line", group: "platform" },
    { id: "verified_builds", label: "Verified Builds", icon: "ri-shield-check-line", group: "platform" },
    { id: "feature_access", label: "Feature Access", icon: "ri-key-2-line", group: "platform" },
    { id: "calculator_issues", label: "Calc. Logic Issues", icon: "ri-calculator-line", group: "platform" },
    { id: "discounts", label: "Discounts", icon: "ri-price-tag-3-line", group: "platform" },
    { id: "stripe_setup", label: "Stripe Setup", icon: "ri-bank-card-line", group: "platform" },
    { id: "hero_slides", label: "Hero Slides", icon: "ri-slideshow-line", group: "platform" },
    { id: "fault_codes", label: "Fault Codes", icon: "ri-error-warning-line", group: "platform" },
    { id: "appliance_library", label: "Appliance Library", icon: "ri-archive-2-line", group: "platform" },
    { id: "content_review", label: "Content Review", icon: "ri-pages-line", group: "quality" },
    { id: "learn_requests", label: "Content Requests", icon: "ri-lightbulb-line", group: "quality" },
    { id: "spec_integrity", label: "Spec Integrity", icon: "ri-shield-check-line", group: "quality" },
    { id: "decision_log", label: "Decision Log", icon: "ri-git-branch-line", group: "product" },
    { id: "brief_generator", label: "Brief Generator", icon: "ri-code-s-slash-line", group: "product" },
    { id: "ai_health", label: "AI Model Health", icon: "ri-robot-line", group: "product" },
    { id: "ai_usage", label: "AI Usage Analytics", icon: "ri-bar-chart-2-line", group: "product" },
    { id: "infra", label: "Infrastructure", icon: "ri-shield-keyhole-line", group: "devtools" },
    { id: "product_import", label: "Product Import", icon: "ri-upload-cloud-2-line", group: "devtools" },
    { id: "connection_seeder", label: "Connection Seeder", icon: "ri-node-tree", group: "devtools" },
    { id: "crash_log", label: "Crash Log", icon: "ri-bug-line", group: "devtools" },
    { id: "photo_contributions", label: "Photo Contributions", icon: "ri-camera-line", group: "manage" },
    { id: "monitoring_diagnostic", label: "Monitoring Diagnostic", icon: "ri-radar-line", group: "devtools" },
    { id: "audit_log", label: "Audit Log", icon: "ri-file-list-3-line", group: "admin" },
    { id: "hub_health", label: "Hub Health", icon: "ri-pulse-line", group: "admin" },
    { id: "legal_disputes", label: "Legal & Disputes", icon: "ri-scales-3-line", group: "admin" },
    { id: "recommendations", label: "Recommendations", icon: "ri-lightbulb-flash-line", group: "admin" },

  ];

  const renderNavGroup = (group?: string) =>
    NAV.filter((n) => n.group === group).map((item) => {
      const isActive = activeTab === item.id;
      return (
        <button
          key={item.id}
          onClick={() => switchTab(item.id)}
          className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-semibold transition-all cursor-pointer text-left w-full whitespace-nowrap"
          style={isActive
            ? { backgroundColor: `${accent}15`, color: accent, border: `1px solid ${accent}25` }
            : { color: textMuted, border: "1px solid transparent" }}
          onMouseEnter={(e) => { if (!isActive) (e.currentTarget as HTMLElement).style.backgroundColor = `${accent}08`; }}
          onMouseLeave={(e) => { if (!isActive) (e.currentTarget as HTMLElement).style.backgroundColor = "transparent"; }}
        >
          <div className="w-5 h-5 flex items-center justify-center flex-shrink-0">
            <i className={`${item.icon} text-sm`} style={{ color: isActive ? accent : textMuted }} />
          </div>
          <span className="flex-1">{item.label}</span>
          {item.badge && item.badge > 0 && (
            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full whitespace-nowrap bg-[color-mix(in_srgb,var(--color-danger)_15%,transparent)] text-[var(--color-danger)]">
              {item.badge}
            </span>
          )}
        </button>
      );
    });

  if (authLoading || !profile) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: bg }}>
        <div className="w-6 h-6 border-2 rounded-full animate-spin" style={{ borderColor: `${accent}30`, borderTopColor: accent }} />
      </div>
    );
  }

  if (profile.role !== "admin") return null;

  return (
    <PageShell seoTitle="Admin Hub | DIY Off-Grid Advisor" seoDescription="Admin dashboard.">
      <div>
        {/* ── Page Header ── */}
        <div style={{ borderBottom: `1px solid ${border}`, background: `linear-gradient(to bottom, ${cardBg}, ${bg})` }}>
          <div className="max-w-[1400px] mx-auto px-6 py-8">
            <div className="flex items-start justify-between gap-4 flex-wrap">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-8 h-8 flex items-center justify-center rounded-xl" style={{ backgroundColor: `${accent}15`, border: `1px solid ${accent}25` }}>
                    <i className="ri-shield-user-line text-sm" style={{ color: accent }} />
                  </div>
                  <span className="text-[10px] font-black uppercase tracking-widest" style={{ color: `${accent}90` }}>Admin Hub</span>
                </div>
                <h1 className="text-2xl font-black mb-1" style={{ color: text }}>Admin Hub</h1>
                <p className="text-sm" style={{ color: textMuted }}>
                  Full platform access
                  {" · "}
                  <span style={{ color: textFaint }}>{user?.email}</span>
                </p>
              </div>

              {/* Workspace switcher */}
              <div className="flex items-center gap-2 flex-wrap">
                <div className="flex items-center gap-2 mr-1">
                  <span className="text-[10px]" style={{ color: textFaint }}>
                    Updated {lastRefresh.toLocaleTimeString("en-AU", { hour: "2-digit", minute: "2-digit" })}
                  </span>
                  <button
                    onClick={handleRefresh}
                    disabled={refreshing}
                    className="flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-semibold transition-all cursor-pointer disabled:opacity-50"
                    style={{ border: `1px solid ${border}`, color: textMuted, background: cardBg }}
                    title="Refresh counts"
                  >
                    <i className={`ri-refresh-line text-[10px] ${refreshing ? "animate-spin" : ""}`} />
                    Refresh
                  </button>
                </div>
                {totalPending > 0 && (
                  <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)] border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]">
                    <div className="w-2 h-2 rounded-full bg-[var(--color-danger)] animate-pulse" />
                    <span className="text-xs font-bold text-[var(--color-danger)]">{totalPending} pending</span>
                  </div>
                )}
                {/* Workspace switcher — Admin is current, others are links */}
                <div className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap" style={{ border: `1px solid ${accent}`, color: accent, background: `${accent}10` }}>
                  <i className="ri-shield-user-line text-xs" />Admin Hub
                  <i className="ri-check-line text-[10px]" />
                </div>
                <button onClick={() => navigate("/moderation")} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap" style={{ border: `1px solid ${border}`, color: textMuted, background: cardBg }} onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = accent; (e.currentTarget as HTMLElement).style.color = accent; }} onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = border; (e.currentTarget as HTMLElement).style.color = textMuted; }}>
                  <i className="ri-heart-pulse-line text-xs" />Advocate Hub
                  {modTotal > 0 && <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full bg-[color-mix(in_srgb,var(--color-danger)_15%,transparent)] text-[var(--color-danger)]">{modTotal}</span>}
                </button>
                <button onClick={() => navigate("/admin/testing")} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap" style={{ border: `1px solid ${border}`, color: textMuted, background: cardBg }} onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = accent; (e.currentTarget as HTMLElement).style.color = accent; }} onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = border; (e.currentTarget as HTMLElement).style.color = textMuted; }}>
                  <i className="ri-test-tube-line text-xs" />Testing Hub
                  {(roleCounts.testFailing > 0 || roleCounts.openBugs > 0) && (
                    <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full bg-[color-mix(in_srgb,var(--color-danger)_15%,transparent)] text-[var(--color-danger)]">
                      {roleCounts.testFailing > 0 ? `${roleCounts.testFailing} failing` : `${roleCounts.openBugs} bugs`}
                    </span>
                  )}
                </button>
                <button onClick={() => navigate("/admin/fact-check")} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap" style={{ border: `1px solid ${border}`, color: textMuted, background: cardBg }} onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = accent; (e.currentTarget as HTMLElement).style.color = accent; }} onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = border; (e.currentTarget as HTMLElement).style.color = textMuted; }}>
                  <i className="ri-microscope-line text-xs" />Fact Check Hub
                </button>
                <button onClick={() => navigate("/admin/spec-review")} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap" style={{ border: `1px solid ${border}`, color: textMuted, background: cardBg }} onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = accent; (e.currentTarget as HTMLElement).style.color = accent; }} onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = border; (e.currentTarget as HTMLElement).style.color = textMuted; }}>
                  <i className="ri-database-2-line text-xs" />Specs Hub
                </button>
                <button onClick={() => navigate("/hub-health")} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap" style={{ border: `1px solid ${border}`, color: textMuted, background: cardBg }} onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = accent; (e.currentTarget as HTMLElement).style.color = accent; }} onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = border; (e.currentTarget as HTMLElement).style.color = textMuted; }}>
                  <i className="ri-pulse-line text-xs" />Hub Health
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* ── Mobile tab strip ── */}
        <RoleDashboardMobileNav
          items={NAV.map((n) => ({ id: n.id, label: n.label, icon: n.icon, badge: n.badge, badgeColor: n.badge ? "red" : undefined }))}
          activeTab={activeTab}
          onSwitch={(tab) => switchTab(tab as AdminTab)}
          accent={accent}
          border={border}
          text={text}
          textMuted={textMuted}
        />

        {/* ── Main Panel ── */}
        <div className="max-w-[1400px] mx-auto px-4 md:px-6 py-6 md:py-8">
          <div className="flex gap-0 min-h-[700px] rounded-2xl overflow-hidden" style={{ border: `1px solid ${border}` }}>

            {/* ── Sidebar — hidden on mobile ── */}
            <aside className="hidden md:flex w-[210px] flex-shrink-0 flex-col py-4 px-2.5 gap-0.5" style={{ background: sidebarBg, borderRight: `1px solid ${border}` }}>
              <div className="flex items-center gap-2 px-2 mb-4">
                <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ backgroundColor: `${accent}15`, border: `1px solid ${accent}25` }}>
                  <i className="ri-shield-user-line text-xs" style={{ color: accent }} />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold truncate" style={{ color: text }}>Admin Hub</p>
                  {totalPending > 0 && <p className="text-[9px] font-bold text-[var(--color-danger)]">{totalPending} pending</p>}
                </div>
              </div>

              {renderNavGroup(undefined)}

              <div className="mt-4 mb-1 px-2 pt-3" style={{ borderTop: `1px solid ${border}` }}>
                <p className="text-[9px] font-bold uppercase tracking-widest" style={{ color: textFaint }}>Manage</p>
              </div>
              {renderNavGroup("manage")}

              <div className="mt-4 mb-1 px-2 pt-3" style={{ borderTop: `1px solid ${border}` }}>
                <p className="text-[9px] font-bold uppercase tracking-widest" style={{ color: textFaint }}>Requests</p>
              </div>
              {renderNavGroup("requests")}

              <div className="mt-4 mb-1 px-2 pt-3" style={{ borderTop: `1px solid ${border}` }}>
                <p className="text-[9px] font-bold uppercase tracking-widest" style={{ color: textFaint }}>Platform</p>
              </div>
              {renderNavGroup("platform")}

              <div className="mt-4 mb-1 px-2 pt-3" style={{ borderTop: `1px solid ${border}` }}>
                <p className="text-[9px] font-bold uppercase tracking-widest" style={{ color: textFaint }}>Quality</p>
              </div>
              {renderNavGroup("quality")}

              <div className="mt-4 mb-1 px-2 pt-3" style={{ borderTop: `1px solid ${border}` }}>
                <p className="text-[9px] font-bold uppercase tracking-widest" style={{ color: textFaint }}>Product</p>
              </div>
              {renderNavGroup("product")}

              <div className="mt-4 mb-1 px-2 pt-3" style={{ borderTop: `1px solid ${border}` }}>
                <p className="text-[9px] font-bold uppercase tracking-widest" style={{ color: textFaint }}>Dev Tools</p>
              </div>
              {renderNavGroup("devtools")}

              <div className="mt-4 mb-1 px-2 pt-3" style={{ borderTop: `1px solid ${border}` }}>
                <p className="text-[9px] font-bold uppercase tracking-widest" style={{ color: textFaint }}>Admin</p>
              </div>
              {renderNavGroup("admin")}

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
                    <p className="text-[9px] font-bold" style={{ color: accent }}>Admin</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 mt-3">
                  <DarkModeToggle accent={accent} border={border} text={text} textMuted={textMuted} textFaint={textFaint} cardBg={cardBg} sidebarBg={sidebarBg} />
                  <button onClick={() => navigate("/profile")} className="flex items-center gap-1.5 text-[10px] transition-colors cursor-pointer" style={{ color: textFaint }} onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = text; }} onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = textFaint; }}>
                    <i className="ri-arrow-left-line text-[10px]" />Back to Profile
                  </button>
                </div>
                <div className="mt-2">
                  <KeyboardShortcutsModal hasAdmin hasMod hasQA hasTester hasFactChecker hasSpecReviewer />
                </div>
              </div>
            </aside>

            {/* ── Content ── */}
            <div className="flex-1 min-w-0 p-6 overflow-y-auto" style={{ background: cardBg }}>
              {/* Content area header */}
              {activeTab !== "dashboard" && (
                <div className="mb-6 pb-4" style={{ borderBottom: `1px solid ${border}` }}>
                  <p className="text-[10px] font-black uppercase tracking-widest mb-1" style={{ color: textFaint }}>
                    {NAV.find((n) => n.id === activeTab)?.group?.toUpperCase() ?? "ADMIN"}
                  </p>
                  <h2 className="text-lg font-extrabold" style={{ color: text }}>
                    {NAV.find((n) => n.id === activeTab)?.label}
                  </h2>
                </div>
              )}
              {activeTab === "dashboard" && <AdminDashboard roleCounts={roleCounts} onNavigateTab={switchTab} onNavigateRole={(path) => navigate(path)} />}
              {activeTab === "products" && <ProductsTab />}
              {activeTab === "brand_requests" && <BrandRequestsTab />}
              {activeTab === "product_requests" && <ProductRequestsTab />}
              {activeTab === "load_requests" && <LoadRequestsTab />}
              {activeTab === "users" && <UsersTab />}
              {activeTab === "feedback" && <FeedbackTab />}
              {activeTab === "experience_reports" && <ExperienceReportsTab />}
              {activeTab === "manual_urls" && <ManualUrlsTab />}
              {activeTab === "verified_builds" && <VerifiedBuildsTab />}
              {activeTab === "feature_access" && <FeatureAccessTab />}
              {activeTab === "calculator_issues" && <CalculatorIssueReportsTab />}
              {activeTab === "discounts" && <DiscountsTab />}
              {activeTab === "stripe_setup" && <StripeSetupGuide />}
              {activeTab === "hero_slides" && <HeroSlidesTab />}
              {activeTab === "content_review" && <ContentReviewTab />}
              {activeTab === "learn_requests" && <LearnRequestsTab />}
              {activeTab === "brief_generator" && <BriefGeneratorTab />}
              {activeTab === "decision_log" && <DecisionLogTab />}
              {activeTab === "infra" && (
                <InfraTab accent={accent} border={border} text={text} textMuted={textMuted} textFaint={textFaint} cardBg={cardBg} sidebarBg={sidebarBg} />
              )}
              {activeTab === "fault_codes" && <FaultCodesAdminTab />}
              {activeTab === "ai_health" && (
                <AiModelHealthTab accent={accent} border={border} text={text} textMuted={textMuted} textFaint={textFaint} cardBg={cardBg} sidebarBg={sidebarBg} />
              )}
              {activeTab === "ai_usage" && (
                <AiUsageAnalyticsTab accent={accent} border={border} text={text} textMuted={textMuted} textFaint={textFaint} cardBg={cardBg} sidebarBg={sidebarBg} />
              )}
              {activeTab === "monitoring_diagnostic" && (
                <div className="max-w-4xl">
                  <RenogyDiagnosticPage />
                </div>
              )}
              {activeTab === "audit_log" && <ModAuditTab />}
              {activeTab === "hub_health" && (
                <HubHealthEmbed onOpenFull={() => navigate("/hub-health")} accent={accent} border={border} text={text} textMuted={textMuted} textFaint={textFaint} cardBg={cardBg} sidebarBg={sidebarBg} />
              )}
              {activeTab === "legal_disputes" && (
                <LegalDisputesTab accent={accent} border={border} text={text} textMuted={textMuted} textFaint={textFaint} cardBg={cardBg} sidebarBg={sidebarBg} />
              )}
              {activeTab === "recommendations" && <UnifiedRecommendationList />}
              {activeTab === "founding_roster" && <FoundingRosterTab />}
              {activeTab === "sub_analytics" && <SubscriptionAnalyticsTab />}
              {activeTab === "grace_period" && (
                <GracePeriodConfigPanel accent={accent} border={border} text={text} textMuted={textMuted} textFaint={textFaint} cardBg={cardBg} />
              )}
              {activeTab === "product_import" && <ProductImportPanel />}
              {activeTab === "spec_integrity" && <SpecVerificationPanel />}
              {activeTab === "photo_contributions" && <PhotoContributionsTab />}
              {activeTab === "connection_seeder" && (
                <div className="max-w-4xl">
                  <ProductConnectionSeeder />
                </div>
              )}
              {activeTab === "crash_log" && <CrashLogTab />}
              {activeTab === "appliance_library" && <ApplianceLibraryTab />}
            </div>
          </div>
        </div>
      </div>
      <ChatDrawer defaultChannel="admins" />
    </PageShell>
  );
}
