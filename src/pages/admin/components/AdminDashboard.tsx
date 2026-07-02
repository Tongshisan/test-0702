import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { usePalette } from "@/hooks/usePalette";
import EngagementDial from "./EngagementDial";
import TopContributors from "./TopContributors";
import { SkeletonKpiGrid, SkeletonCard } from "@/components/base/SkeletonLoader";
import HubImpactGamification from "@/components/feature/HubImpactGamification";
import PlatformActivityStream from "@/components/feature/PlatformActivityStream";

interface DashboardStats {
  totalUsers: number;
  newUsersToday: number;
  newUsers7d: number;
  totalProducts: number;
  newProducts7d: number;
  pendingProducts: number;
  totalCommunityQuestions: number;
  unansweredQuestions: number;
  answeredQuestions: number;
  pendingBrandRequests: number;
  oldestBrandRequestDays: number | null;
  pendingProductRequests: number;
  oldestProductRequestDays: number | null;
  pendingLoadRequests: number;
  oldestLoadRequestDays: number | null;
  pendingLearnRequests: number;
  oldestLearnRequestDays: number | null;
  pendingFeedback: number;
  totalSystems: number;
  newSystems7d: number;
  totalLocationProfiles: number;
  totalBuildJournalEntries: number;
  newJournalEntries7d: number;
  totalCommunityBuilds: number;
  totalAnswers: number;
  totalFactChecks: number;
}

function SlaLight({ days }: { days: number | null }) {
  if (days === null) return <div className="w-2.5 h-2.5 rounded-full" style={{ background: "var(--color-ink-faint)" }} />;
  if (days <= 1) return <div className="w-2.5 h-2.5 rounded-full" style={{ background: "var(--color-success)" }} title="Within SLA" />;
  if (days <= 3) return <div className="w-2.5 h-2.5 rounded-full" style={{ background: "var(--color-warning)" }} title="Approaching SLA" />;
  return <div className="w-2.5 h-2.5 rounded-full animate-pulse" style={{ background: "var(--color-danger)" }} title="SLA breached" />;
}

function SlaLabel({ days }: { days: number | null }) {
  if (days === null) return <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>—</span>;
  if (days <= 1) return <span className="text-[10px] font-semibold" style={{ color: "var(--color-success)" }}>{days === 0 ? "Today" : "1 day"}</span>;
  if (days <= 3) return <span className="text-[10px] font-semibold" style={{ color: "var(--color-warning)" }}>{days}d old</span>;
  return <span className="text-[10px] font-bold" style={{ color: "var(--color-danger)" }}>{days}d old — overdue</span>;
}

function KpiCard({
  icon, label, value, sub, color, onClick, cardBg, border, text, textMuted,
}: {
  icon: string; label: string; value: string | number; sub?: string; color: string; onClick?: () => void;
  cardBg: string; border: string; text: string; textMuted: string;
}) {
  return (
    <button
      onClick={onClick}
      className="rounded-xl p-4 text-left transition-all cursor-pointer w-full group"
      style={{ background: cardBg, border: `1px solid ${border}` }}
      onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = color; }}
      onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = border; }}
    >
      <div className="flex items-start justify-between mb-3">
        <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ backgroundColor: `${color}15` }}>
          <i className={`${icon} text-sm`} style={{ color }} />
        </div>
        <i className="ri-arrow-right-up-line text-[10px] transition-colors" style={{ color: `${text}20` }} />
      </div>
      <p className="text-2xl font-black leading-none" style={{ color: text }}>{value}</p>
      <p className="text-[11px] mt-1 font-medium" style={{ color: textMuted }}>{label}</p>
      {sub && <p className="text-[10px] mt-0.5 font-semibold" style={{ color }}>{sub}</p>}
    </button>
  );
}

function MiniStatPill({ icon, label, value, color, cardBg, border, text, textMuted }: {
  icon: string; label: string; value: number; color: string;
  cardBg: string; border: string; text: string; textMuted: string;
}) {
  return (
    <div className="flex items-center gap-2 px-3 py-2 rounded-lg" style={{ background: cardBg, border: `1px solid ${border}` }}>
      <div className="w-5 h-5 flex items-center justify-center rounded-md flex-shrink-0" style={{ backgroundColor: `${color}15` }}>
        <i className={`${icon} text-[10px]`} style={{ color }} />
      </div>
      <div>
        <p className="text-sm font-black leading-none" style={{ color: text }}>{value}</p>
        <p className="text-[9px] mt-0.5" style={{ color: textMuted }}>{label}</p>
      </div>
    </div>
  );
}

// ── Platform Health Alert ─────────────────────────────────────────────────────
function PlatformHealthAlert({ score, onDismiss, accent, border, text, textMuted }: {
  score: number; onDismiss: () => void;
  accent: string; border: string; text: string; textMuted: string;
}) {
  const isWarning = score < 50;
  const isCritical = score < 30;
  if (!isWarning) return null;
  const color = isCritical ? "var(--color-danger)" : "var(--color-warning)";
  const suggestions = isCritical ? [
    "Answer unanswered community questions to boost the answer rate",
    "Reach out to inactive users — consider a re-engagement email",
    "Publish new content to drive return visits",
  ] : [
    "Encourage users to share their builds in the community",
    "Respond to unanswered questions to improve the answer rate",
    "Add new load presets or products to drive engagement",
  ];
  return (
    <div className="rounded-2xl border p-4" style={{ backgroundColor: `${color}08`, borderColor: `${color}25` }}>
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0" style={{ backgroundColor: `${color}15`, border: `1px solid ${color}25` }}>
            <i className={`${isCritical ? "ri-alarm-warning-line" : "ri-error-warning-line"} text-sm`} style={{ color }} />
          </div>
          <div>
            <p className="text-sm font-bold" style={{ color: text }}>{isCritical ? "Platform Health Critical" : "Platform Engagement Low"}</p>
            <p className="text-[11px]" style={{ color: textMuted }}>Engagement score is {score}/100 — {isCritical ? "immediate action recommended" : "below healthy threshold (50+)"}</p>
          </div>
        </div>
        <button onClick={onDismiss} className="w-6 h-6 flex items-center justify-center rounded-lg cursor-pointer transition-colors flex-shrink-0" style={{ color: textMuted }}>
          <i className="ri-close-line text-xs" />
        </button>
      </div>
      <div className="flex flex-col gap-1.5">
        {suggestions.map((s, i) => (
          <div key={i} className="flex items-start gap-2">
            <i className="ri-arrow-right-s-line text-xs flex-shrink-0 mt-0.5" style={{ color }} />
            <p className="text-[11px]" style={{ color: textMuted }}>{s}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

interface RoleCounts {
  modPending: number;
  modFlags: number;
  qaFactChecks: number;
  qaLearnReqs: number;
  testQueue: number;
  testFailing: number;
  openBugs?: number;
  coverageGaps?: number;
}

interface AdminDashboardProps {
  roleCounts?: RoleCounts;
  onNavigateTab?: (tab: string) => void;
  onNavigateRole?: (path: string) => void;
}

export default function AdminDashboard({ roleCounts, onNavigateTab, onNavigateRole }: AdminDashboardProps = {}) {
  const navigate = useNavigate();
  const palette = usePalette();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [lastRefresh, setLastRefresh] = useState<Date>(new Date());
  const [healthAlertDismissed, setHealthAlertDismissed] = useState(false);

  const accent = palette.learn;
  const border = "var(--color-border)";
  const text = "var(--color-ink)";
  const textMuted = "var(--color-ink-muted)";
  const textFaint = "var(--color-ink-faint)";
  const cardBg = "var(--color-card)";
  const sidebarBg = "var(--color-surface-muted)";

  const fetchStats = async () => {
    setLoading(true);
    try {
      const now = new Date();
      const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
      const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();

      const [
        totalUsersRes, newUsersTodayRes, newUsers7dRes,
        totalProductsRes, newProducts7dRes, pendingProductsRes,
        totalQuestionsRes, unansweredQuestionsRes,
        pendingBrandRes, oldestBrandRes,
        pendingProductReqRes, oldestProductReqRes,
        pendingLoadReqRes, oldestLoadReqRes,
        pendingLearnReqRes, oldestLearnReqRes,
        pendingFeedbackRes,
        totalSystemsRes, newSystems7dRes,
        totalLocationsRes,
        totalJournalRes, newJournal7dRes,
        totalBuildsRes,
        totalAnswersRes,
        totalFactChecksRes,
      ] = await Promise.all([
        supabase.from("profiles").select("id", { count: "exact", head: true }),
        supabase.from("profiles").select("id", { count: "exact", head: true }).gte("created_at", today),
        supabase.from("profiles").select("id", { count: "exact", head: true }).gte("created_at", sevenDaysAgo),
        supabase.from("products").select("id", { count: "exact", head: true }),
        supabase.from("products").select("id", { count: "exact", head: true }).gte("created_at", sevenDaysAgo),
        supabase.from("products").select("id", { count: "exact", head: true }).eq("status", "pending"),
        supabase.from("community_questions").select("id", { count: "exact", head: true }),
        supabase.from("community_questions").select("id", { count: "exact", head: true }).eq("answer_count", 0),
        supabase.from("brand_requests").select("id", { count: "exact", head: true }).eq("status", "pending"),
        supabase.from("brand_requests").select("created_at").eq("status", "pending").order("created_at", { ascending: true }).limit(1),
        supabase.from("product_requests").select("id", { count: "exact", head: true }).eq("status", "pending"),
        supabase.from("product_requests").select("created_at").eq("status", "pending").order("created_at", { ascending: true }).limit(1),
        supabase.from("load_requests").select("id", { count: "exact", head: true }).eq("status", "pending"),
        supabase.from("load_requests").select("created_at").eq("status", "pending").order("created_at", { ascending: true }).limit(1),
        supabase.from("learn_requests").select("id", { count: "exact", head: true }).eq("status", "pending"),
        supabase.from("learn_requests").select("created_at").eq("status", "pending").order("created_at", { ascending: true }).limit(1),
        supabase.from("feedback").select("id", { count: "exact", head: true }).eq("status", "pending"),
        supabase.from("saved_systems").select("id", { count: "exact", head: true }).is("deleted_at", null),
        supabase.from("saved_systems").select("id", { count: "exact", head: true }).is("deleted_at", null).gte("created_at", sevenDaysAgo),
        supabase.from("location_profiles").select("id", { count: "exact", head: true }),
        supabase.from("build_journal_entries").select("id", { count: "exact", head: true }),
        supabase.from("build_journal_entries").select("id", { count: "exact", head: true }).gte("created_at", sevenDaysAgo),
        supabase.from("community_rigs").select("id", { count: "exact", head: true }),
        supabase.from("community_answers").select("id", { count: "exact", head: true }),
        supabase.from("fact_checks").select("id", { count: "exact", head: true }),
      ]);

      const daysSince = (isoStr: string | undefined) => {
        if (!isoStr) return null;
        return Math.floor((now.getTime() - new Date(isoStr).getTime()) / 86400000);
      };

      const totalQ = totalQuestionsRes.count ?? 0;
      const unanswered = unansweredQuestionsRes.count ?? 0;

      setStats({
        totalUsers: totalUsersRes.count ?? 0,
        newUsersToday: newUsersTodayRes.count ?? 0,
        newUsers7d: newUsers7dRes.count ?? 0,
        totalProducts: totalProductsRes.count ?? 0,
        newProducts7d: newProducts7dRes.count ?? 0,
        pendingProducts: pendingProductsRes.count ?? 0,
        totalCommunityQuestions: totalQ,
        unansweredQuestions: unanswered,
        answeredQuestions: totalQ - unanswered,
        pendingBrandRequests: pendingBrandRes.count ?? 0,
        oldestBrandRequestDays: daysSince((oldestBrandRes.data?.[0] as { created_at?: string } | undefined)?.created_at),
        pendingProductRequests: pendingProductReqRes.count ?? 0,
        oldestProductRequestDays: daysSince((oldestProductReqRes.data?.[0] as { created_at?: string } | undefined)?.created_at),
        pendingLoadRequests: pendingLoadReqRes.count ?? 0,
        oldestLoadRequestDays: daysSince((oldestLoadReqRes.data?.[0] as { created_at?: string } | undefined)?.created_at),
        pendingLearnRequests: pendingLearnReqRes.count ?? 0,
        oldestLearnRequestDays: daysSince((oldestLearnReqRes.data?.[0] as { created_at?: string } | undefined)?.created_at),
        pendingFeedback: pendingFeedbackRes.count ?? 0,
        totalSystems: totalSystemsRes.count ?? 0,
        newSystems7d: newSystems7dRes.count ?? 0,
        totalLocationProfiles: totalLocationsRes.count ?? 0,
        totalBuildJournalEntries: totalJournalRes.count ?? 0,
        newJournalEntries7d: newJournal7dRes.count ?? 0,
        totalCommunityBuilds: totalBuildsRes.count ?? 0,
        totalAnswers: totalAnswersRes.count ?? 0,
        totalFactChecks: totalFactChecksRes.count ?? 0,
      });
      setLastRefresh(new Date());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchStats(); }, []);

  const totalPendingActions = stats
    ? stats.pendingProducts + stats.pendingBrandRequests + stats.pendingProductRequests
      + stats.pendingLoadRequests + stats.pendingLearnRequests + stats.pendingFeedback
      + stats.unansweredQuestions
    : 0;

  // Compute engagement score (0–100)
  const engagementScore = useMemo(() => {
    if (!stats) return 0;
    const answerRate = stats.totalCommunityQuestions > 0
      ? (stats.answeredQuestions / stats.totalCommunityQuestions) * 25
      : 0;
    const communityActivity = Math.min(
      ((stats.totalCommunityQuestions + stats.totalAnswers + stats.totalCommunityBuilds) / 50) * 25,
      25,
    );
    const contentCreation = Math.min(
      ((stats.totalBuildJournalEntries + stats.totalSystems) / 30) * 25,
      25,
    );
    const userGrowth = Math.min((stats.newUsers7d / 10) * 25, 25);
    return Math.round(answerRate + communityActivity + contentCreation + userGrowth);
  }, [stats]);

  // Total interactions
  const totalInteractions = useMemo(() => {
    if (!stats) return 0;
    return (
      stats.totalCommunityQuestions
      + stats.totalAnswers
      + stats.totalCommunityBuilds
      + stats.totalBuildJournalEntries
      + stats.totalSystems
      + stats.totalLocationProfiles
      + stats.totalFactChecks
    );
  }, [stats]);

  const requestQueues = stats ? [
    { label: "Brand Requests", icon: "ri-building-line", count: stats.pendingBrandRequests, oldestDays: stats.oldestBrandRequestDays, tab: "brand_requests", color: "var(--color-warm)" },
    { label: "Product Requests", icon: "ri-box-3-line", count: stats.pendingProductRequests, oldestDays: stats.oldestProductRequestDays, tab: "product_requests", color: "var(--color-warning)" },
    { label: "Load Requests", icon: "ri-plug-line", count: stats.pendingLoadRequests, oldestDays: stats.oldestLoadRequestDays, tab: "load_requests", color: "var(--color-success)" },
    { label: "Content Requests", icon: "ri-lightbulb-line", count: stats.pendingLearnRequests, oldestDays: stats.oldestLearnRequestDays, tab: "learn_requests", color: accent },
    { label: "Pending Products", icon: "ri-database-2-line", count: stats.pendingProducts, oldestDays: null, tab: "products", color: "var(--color-connect)" },
    { label: "User Feedback", icon: "ri-feedback-line", count: stats.pendingFeedback, oldestDays: null, tab: "feedback", color: "var(--color-danger)" },
  ] : [];

  return (
    <div className="flex flex-col gap-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-extrabold" style={{ color: text }}>Dashboard</h2>
          <p className="text-xs mt-0.5" style={{ color: textFaint }}>
            Last refreshed {lastRefresh.toLocaleTimeString("en-AU", { hour: "2-digit", minute: "2-digit" })}
          </p>
        </div>
        <div className="flex items-center gap-3">
          {totalPendingActions > 0 && (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-danger) 10%, transparent)", border: "1px solid color-mix(in srgb, var(--color-danger) 20%, transparent)" }}>
              <div className="w-2 h-2 rounded-full animate-pulse" style={{ background: "var(--color-danger)" }} />
              <span className="text-xs font-bold" style={{ color: "var(--color-danger)" }}>{totalPendingActions} items need action</span>
            </div>
          )}
          <button
            onClick={fetchStats}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap disabled:opacity-50"
            style={{ border: `1px solid ${border}`, color: textMuted, background: cardBg }}
          >
            <i className={`ri-refresh-line text-xs ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* ── Role Dashboard Rollup ── */}
      {roleCounts && (
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest mb-3" style={{ color: textFaint }}>Role Dashboards</p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {/* Mod Hub */}
            <button
              onClick={() => onNavigateRole?.("/moderation")}
              className="rounded-xl p-4 text-left transition-all cursor-pointer group"
              style={{ background: cardBg, border: `1px solid ${border}` }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = "var(--color-warning)"; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = border; }}
            >
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 flex items-center justify-center rounded-lg bg-[color-mix(in_srgb,var(--color-warning)_6%,transparent)]">
                    <i className="ri-shield-user-line text-[var(--color-warning)] text-sm" />
                  </div>
                  <span className="text-xs font-bold" style={{ color: textMuted }}>Advocate Hub</span>
                </div>
                {(roleCounts.modPending + roleCounts.modFlags) > 0 && (
                  <div className="w-2 h-2 rounded-full animate-pulse" style={{ background: "var(--color-danger)" }} />
                )}
              </div>
              <div className="flex items-center gap-4">
                <div>
                  <p className="text-2xl font-black" style={{ color: text }}>{roleCounts.modPending}</p>
                  <p className="text-[9px]" style={{ color: textFaint }}>pending posts</p>
                </div>
                <div>
                  <p className="text-2xl font-black" style={{ color: text }}>{roleCounts.modFlags}</p>
                  <p className="text-[9px]" style={{ color: textFaint }}>open flags</p>
                </div>
              </div>
              <div className="mt-3 flex items-center gap-1 text-[10px] text-[var(--color-warning)]/60 group-hover:text-[var(--color-warning)] transition-colors">
                <span>Open Advocate Hub</span>
                <i className="ri-arrow-right-line text-[10px]" />
              </div>
            </button>

            {/* Fact Check Hub */}
            <button
              onClick={() => onNavigateRole?.("/fact-check")}
              className="rounded-xl p-4 text-left transition-all cursor-pointer group"
              style={{ background: cardBg, border: `1px solid ${border}` }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = accent; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = border; }}
            >
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ backgroundColor: `${accent}15` }}>
                    <i className="ri-shield-check-line text-sm" style={{ color: accent }} />
                  </div>
                  <span className="text-xs font-bold" style={{ color: textMuted }}>Fact Check Hub</span>
                </div>
                {(roleCounts.qaFactChecks + roleCounts.qaLearnReqs) > 0 && (
                  <div className="w-2 h-2 rounded-full animate-pulse" style={{ background: "var(--color-danger)" }} />
                )}
              </div>
              <div className="flex items-center gap-4">
                <div>
                  <p className="text-2xl font-black" style={{ color: text }}>{roleCounts.qaFactChecks}</p>
                  <p className="text-[9px]" style={{ color: textFaint }}>fact checks</p>
                </div>
                <div>
                  <p className="text-2xl font-black" style={{ color: text }}>{roleCounts.qaLearnReqs}</p>
                  <p className="text-[9px]" style={{ color: textFaint }}>content reqs</p>
                </div>
              </div>
              <div className="mt-3 flex items-center gap-1 text-[10px] transition-colors" style={{ color: `${accent}60` }}
                onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = accent; }}
                onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = `${accent}60`; }}
              >
                <span>Open Fact Check Hub</span>
                <i className="ri-arrow-right-line text-[10px]" />
              </div>
            </button>

            {/* Testing Hub */}
            <button
              onClick={() => onNavigateRole?.("/testing")}
              className="rounded-xl p-4 text-left transition-all cursor-pointer group"
              style={{ background: cardBg, border: `1px solid ${border}` }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = "var(--color-danger)"; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = border; }}
            >
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: "var(--color-surface-muted)" }}>
                    <i className="ri-test-tube-line text-sm" style={{ color: textMuted }} />
                  </div>
                  <span className="text-xs font-bold" style={{ color: textMuted }}>Testing Hub</span>
                </div>
                {(roleCounts.testFailing > 0 || (roleCounts.openBugs ?? 0) > 0) && (
                  <div className="w-2 h-2 rounded-full animate-pulse" style={{ background: "var(--color-danger)" }} />
                )}
              </div>
              <div className="flex items-center gap-4 flex-wrap">
                <div>
                  <p className="text-2xl font-black" style={{ color: text }}>{roleCounts.testQueue}</p>
                  <p className="text-[9px]" style={{ color: textFaint }}>in queue</p>
                </div>
                <div>
                  <p className="text-2xl font-black" style={{ color: roleCounts.testFailing > 0 ? "var(--color-danger)" : text }}>{roleCounts.testFailing}</p>
                  <p className="text-[9px]" style={{ color: textFaint }}>failing</p>
                </div>
                {(roleCounts.openBugs ?? 0) > 0 && (
                  <div>
                    <p className="text-2xl font-black text-[var(--color-danger)]">{roleCounts.openBugs}</p>
                    <p className="text-[9px]" style={{ color: textFaint }}>open bugs</p>
                  </div>
                )}
              </div>
              <div className="mt-3 flex items-center gap-1 text-[10px] transition-colors" style={{ color: textFaint }}>
                <span>Open Testing Hub</span>
                <i className="ri-arrow-right-line text-[10px]" />
              </div>
            </button>
          </div>
        </div>
      )}

      {/* Platform Health Alert — shown when engagement is low */}
      {!loading && stats && !healthAlertDismissed && (
        <PlatformHealthAlert score={engagementScore} onDismiss={() => setHealthAlertDismissed(true)} accent={accent} border={border} text={text} textMuted={textMuted} />
      )}

      {loading && !stats ? (
        <div className="flex flex-col gap-6">
          <SkeletonKpiGrid cols={3} />
          <SkeletonKpiGrid cols={6} />
          <SkeletonCard rows={4} />
        </div>
      ) : stats ? (
        <>
          {/* ── Engagement + KPIs ── */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Engagement Dial */}
            <div className="lg:col-span-1">
              <EngagementDial score={engagementScore} totalInteractions={totalInteractions} loading={loading} />
            </div>

            {/* KPI Grid */}
            <div className="lg:col-span-2 flex flex-col gap-3">
              <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: textFaint }}>Platform Overview</p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <KpiCard icon="ri-user-line" label="Total Users" value={stats.totalUsers} sub={`+${stats.newUsers7d} this week · +${stats.newUsersToday} today`} color="var(--color-warm)" cardBg={cardBg} border={border} text={text} textMuted={textMuted} onClick={() => onNavigateTab ? onNavigateTab("users") : navigate("/admin?tab=users")} />
                <KpiCard icon="ri-database-2-line" label="Total Products" value={stats.totalProducts} sub={`+${stats.newProducts7d} this week`} color="var(--color-success)" cardBg={cardBg} border={border} text={text} textMuted={textMuted} onClick={() => onNavigateTab ? onNavigateTab("products") : navigate("/admin?tab=products")} />
                <KpiCard icon="ri-stack-line" label="Active Systems" value={stats.totalSystems} sub={`+${stats.newSystems7d} this week`} color={accent} cardBg={cardBg} border={border} text={text} textMuted={textMuted} />
                <KpiCard icon="ri-question-answer-line" label="Community Q&amp;A" value={stats.totalCommunityQuestions} sub={stats.unansweredQuestions > 0 ? `${stats.unansweredQuestions} unanswered` : "All answered"} color={stats.unansweredQuestions > 0 ? "var(--color-danger)" : "var(--color-success)"} cardBg={cardBg} border={border} text={text} textMuted={textMuted} onClick={() => navigate("/community")} />
                <KpiCard icon="ri-community-line" label="Community Builds" value={stats.totalCommunityBuilds} color="var(--color-warning)" cardBg={cardBg} border={border} text={text} textMuted={textMuted} onClick={() => navigate("/community-rigs")} />
                <KpiCard icon="ri-shield-check-line" label="Pending Actions" value={totalPendingActions} sub={totalPendingActions > 0 ? "Needs attention" : "All clear"} color={totalPendingActions > 0 ? "var(--color-danger)" : "var(--color-success)"} cardBg={cardBg} border={border} text={text} textMuted={textMuted} />
              </div>

              {/* Mini interaction pills */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-1">
                <MiniStatPill icon="ri-chat-3-line" label="Answers given" value={stats.totalAnswers} color="var(--color-success)" cardBg={cardBg} border={border} text={text} textMuted={textMuted} />
                <MiniStatPill icon="ri-book-2-line" label="Journal entries" value={stats.totalBuildJournalEntries} color="var(--color-connect)" cardBg={cardBg} border={border} text={text} textMuted={textMuted} />
                <MiniStatPill icon="ri-map-pin-line" label="Location profiles" value={stats.totalLocationProfiles} color={accent} cardBg={cardBg} border={border} text={text} textMuted={textMuted} />
                <MiniStatPill icon="ri-flag-line" label="Fact checks" value={stats.totalFactChecks} color="var(--color-danger)" cardBg={cardBg} border={border} text={text} textMuted={textMuted} />
              </div>
            </div>
          </div>

          {/* ── Top Contributors ── */}
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest mb-3" style={{ color: textFaint }}>Top Contributors</p>
            <TopContributors />
          </div>

          {/* ── Request Queues with SLA Traffic Lights ── */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: textFaint }}>Request Queues — SLA Status</p>
              <div className="flex items-center gap-3 text-[9px]" style={{ color: textFaint }}>
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[var(--color-success)] inline-block" />Within SLA (&lt;1d)</span>
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[color-mix(in_srgb,var(--color-warning)_6%,transparent)]0 inline-block" />Approaching (1-3d)</span>
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[var(--color-danger)] inline-block" />Overdue (3d+)</span>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {requestQueues.map((q) => (
                <button
                  key={q.tab}
                  onClick={() => onNavigateTab ? onNavigateTab(q.tab) : navigate(`/admin?tab=${q.tab}`)}
                  className="rounded-xl p-4 text-left transition-all cursor-pointer group"
                  style={{ background: cardBg, border: `1px solid ${border}` }}
                  onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = q.color; }}
                  onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = border; }}
                >
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ backgroundColor: `${q.color}15` }}>
                        <i className={`${q.icon} text-sm`} style={{ color: q.color }} />
                      </div>
                      <span className="text-xs font-semibold" style={{ color: textMuted }}>{q.label}</span>
                    </div>
                    <SlaLight days={q.count > 0 ? q.oldestDays : null} />
                  </div>
                  <div className="flex items-end justify-between">
                    <div>
                      <p className="text-3xl font-black" style={{ color: q.count > 0 ? text : textFaint }}>{q.count}</p>
                      <p className="text-[10px] mt-0.5" style={{ color: textFaint }}>pending</p>
                    </div>
                    <div className="text-right">
                      {q.count > 0 ? (
                        <>
                          <SlaLabel days={q.oldestDays} />
                          <p className="text-[9px] mt-0.5" style={{ color: textFaint }}>oldest request</p>
                        </>
                      ) : (
                        <span className="text-[10px] text-[var(--color-success)] font-semibold">All clear</span>
                      )}
                    </div>
                  </div>
                  <div className="mt-3 flex items-center gap-1 text-[10px] transition-colors" style={{ color: textFaint }}>
                    <span>Review queue</span>
                    <i className="ri-arrow-right-line text-[10px]" />
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* ── Unanswered Community Questions ── */}
          {stats.unansweredQuestions > 0 && (
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest mb-3" style={{ color: textFaint }}>Needs Attention</p>
              <UnansweredQuestions count={stats.unansweredQuestions} cardBg={cardBg} border={border} text={text} textMuted={textMuted} textFaint={textFaint} />
            </div>
          )}

          {/* ── Today's Activity ── */}
          <TodayActivity accent={accent} border={border} text={text} textMuted={textMuted} textFaint={textFaint} cardBg={cardBg} sidebarBg={sidebarBg} />

          {/* ── 7-Day Activity Summary ── */}
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest mb-3" style={{ color: textFaint }}>7-Day Activity Summary</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { label: "New Users", value: stats.newUsers7d, icon: "ri-user-add-line", color: "var(--color-warm)" },
                { label: "New Systems", value: stats.newSystems7d, icon: "ri-stack-line", color: accent },
                { label: "New Products", value: stats.newProducts7d, icon: "ri-database-2-line", color: "var(--color-success)" },
                { label: "Journal Entries", value: stats.newJournalEntries7d, icon: "ri-book-2-line", color: "var(--color-connect)" },
              ].map((item) => (
                <div key={item.label} className="rounded-xl p-4 flex items-center gap-3" style={{ background: sidebarBg, border: `1px solid ${border}` }}>
                  <div className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ backgroundColor: `${item.color}15` }}>
                    <i className={`${item.icon} text-base`} style={{ color: item.color }} />
                  </div>
                  <div>
                    <p className="text-xl font-black" style={{ color: text }}>{item.value}</p>
                    <p className="text-[10px]" style={{ color: textFaint }}>{item.label}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* ── Hub Impact Gamification ── */}
          <div>
            <HubImpactGamification />
          </div>

          {/* ── Platform Activity Stream ── */}
          <div>
            <PlatformActivityStream limit={30} />
          </div>

          {/* ── Quick Actions ── */}
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest mb-3" style={{ color: textFaint }}>Quick Actions</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[
                { label: "Add Product", icon: "ri-add-circle-line", tab: "products", color: "var(--color-success)" },
                { label: "Review Users", icon: "ri-user-settings-line", tab: "users", color: "var(--color-warm)" },
                { label: "View Feedback", icon: "ri-feedback-line", tab: "feedback", color: "var(--color-danger)" },
                { label: "Content Requests", icon: "ri-lightbulb-line", tab: "learn_requests", color: accent },
              ].map((action) => (
                <button
                  key={action.label}
                  onClick={() => onNavigateTab ? onNavigateTab(action.tab) : navigate(`/admin?tab=${action.tab}`)}
                  className="flex items-center gap-2.5 px-4 py-3 rounded-xl transition-all cursor-pointer text-left"
                  style={{ border: `1px solid ${border}`, background: cardBg }}
                  onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = action.color; }}
                  onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = border; }}
                >
                  <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ backgroundColor: `${action.color}15` }}>
                    <i className={`${action.icon} text-sm`} style={{ color: action.color }} />
                  </div>
                  <span className="text-xs font-semibold" style={{ color: textMuted }}>{action.label}</span>
                </button>
              ))}
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}

// ── Today's Activity Strip ───────────────────────────────────────────────────
function TodayActivity({ accent, border, text, textMuted, textFaint, cardBg, sidebarBg }: {
  accent: string; border: string; text: string; textMuted: string; textFaint: string; cardBg: string; sidebarBg: string;
}) {
  const [todayStats, setTodayStats] = useState<{ newUsers: number; newProducts: number; newFeedback: number; newQuestions: number } | null>(null);
  useEffect(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayIso = today.toISOString();
    Promise.all([
      supabase.from("profiles").select("id", { count: "exact", head: true }).gte("created_at", todayIso),
      supabase.from("products").select("id", { count: "exact", head: true }).gte("created_at", todayIso),
      supabase.from("feedback").select("id", { count: "exact", head: true }).gte("created_at", todayIso),
      supabase.from("community_questions").select("id", { count: "exact", head: true }).gte("created_at", todayIso),
    ]).then(([usersRes, productsRes, feedbackRes, questionsRes]) => {
      setTodayStats({
        newUsers: usersRes.count ?? 0,
        newProducts: productsRes.count ?? 0,
        newFeedback: feedbackRes.count ?? 0,
        newQuestions: questionsRes.count ?? 0,
      });
    });
  }, []);

  if (!todayStats) return null;
  const total = todayStats.newUsers + todayStats.newProducts + todayStats.newFeedback + todayStats.newQuestions;

  return (
    <div>
      <p className="text-[10px] font-bold uppercase tracking-widest mb-3" style={{ color: textFaint }}>Today&apos;s Activity</p>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: "New Users", value: todayStats.newUsers, icon: "ri-user-add-line", color: "var(--color-warm)" },
          { label: "New Products", value: todayStats.newProducts, icon: "ri-database-2-line", color: "var(--color-success)" },
          { label: "New Feedback", value: todayStats.newFeedback, icon: "ri-feedback-line", color: "var(--color-danger)" },
          { label: "New Questions", value: todayStats.newQuestions, icon: "ri-question-line", color: accent },
        ].map((item) => (
          <div key={item.label} className="rounded-xl p-4 flex items-center gap-3" style={{ background: total > 0 ? `${item.color}06` : sidebarBg, border: `1px solid ${item.value > 0 ? `${item.color}25` : border}` }}>
            <div className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0" style={{ backgroundColor: `${item.color}15` }}>
              <i className={`${item.icon} text-sm`} style={{ color: item.color }} />
            </div>
            <div>
              <p className="text-xl font-black" style={{ color: item.value > 0 ? text : textFaint }}>{item.value}</p>
              <p className="text-[10px]" style={{ color: textFaint }}>{item.label}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Unanswered Questions mini-list ────────────────────────────────────────────
function UnansweredQuestions({ count, cardBg, border, text, textMuted, textFaint }: {
  count: number; cardBg: string; border: string; text: string; textMuted: string; textFaint: string;
}) {
  const navigate = useNavigate();
  const [questions, setQuestions] = useState<{ id: string; title: string; created_at: string; view_count: number }[]>([]);

  useEffect(() => {
    supabase
      .from("community_questions")
      .select("id, title, created_at, view_count")
      .eq("answer_count", 0)
      .order("view_count", { ascending: false })
      .limit(5)
      .then(({ data }) => {
        if (data) setQuestions(data as { id: string; title: string; created_at: string; view_count: number }[]);
      });
  }, []);

  const daysSince = (iso: string) => Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);

  return (
    <div className="rounded-xl overflow-hidden" style={{ border: `1px solid color-mix(in srgb, var(--color-danger) 30%, transparent)`, background: cardBg }}>
      <div className="flex items-center justify-between px-4 py-3" style={{ borderBottom: `1px solid ${border}` }}>
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full animate-pulse" style={{ background: "var(--color-danger)" }} />
          <span className="text-xs font-bold" style={{ color: text }}>Unanswered Community Questions</span>
          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-danger) 8%, transparent)", color: "var(--color-danger)", border: "1px solid color-mix(in srgb, var(--color-danger) 20%, transparent)" }}>{count}</span>
        </div>
        <button onClick={() => navigate("/community")} className="text-[10px] cursor-pointer whitespace-nowrap transition-colors" style={{ color: textFaint }}>
          View all →
        </button>
      </div>
      <div className="divide-y" style={{ borderColor: border }}>
        {questions.map((q) => (
          <div key={q.id} className="flex items-center gap-3 px-4 py-3">
            <i className="ri-question-line text-sm flex-shrink-0" style={{ color: "var(--color-danger)" }} />
            <p className="text-xs flex-1 truncate" style={{ color: textMuted }}>{q.title}</p>
            <div className="flex items-center gap-2 flex-shrink-0">
              <span className="text-[9px]" style={{ color: textFaint }}>{q.view_count} views</span>
              <span className="text-[9px] font-semibold" style={{ color: "var(--color-warning)" }}>{daysSince(q.created_at)}d old</span>
            </div>
          </div>
        ))}
        {questions.length === 0 && (
          <div className="px-4 py-4 text-xs text-center" style={{ color: textFaint }}>Loading questions...</div>
        )}
      </div>
    </div>
  );
}
