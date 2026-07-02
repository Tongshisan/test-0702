import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import SpecQuickReviewPanel from "@/pages/moderation/components/SpecQuickReviewPanel";

interface DashStats {
  unansweredQuestions: number;
  questionsOver24h: number;
  questionsOver72h: number;
  pendingPosts: number;
  openFlags: number;
  newUsersThisWeek: number;
  newUsersNoBuilds: number;
  newUsersIncompleteBuild: number;
  escalatedTickets: number;
  openTickets: number;
  avgResponseHours: number | null;
  // Queue health
  flagsOver7d: number;
  pendingOver7d: number;
  ticketsOver7d: number;
  // Spec tasks
  specTasksWaiting: number;
}

interface AgingQuestion {
  id: string;
  title: string;
  created_at: string;
  view_count: number;
  user_id: string;
}

interface NewUserAtRisk {
  id: string;
  display_name: string | null;
  email: string | null;
  created_at: string;
  buildStatus: "none" | "incomplete";
}

interface EscalatedTicket {
  id: string;
  user_id: string;
  category: string;
  description: string;
  status: string;
  created_at: string;
  system_name: string;
}

interface TrendDay {
  date: string;
  approvals: number;
  rejections: number;
  warnings: number;
}

function MetricCard({
  icon, label, value, sub, color, urgent, onClick, cardBg, border, text, textMuted, textFaint,
}: {
  icon: string; label: string; value: number | string; sub?: string;
  color: string; urgent?: boolean; onClick?: () => void;
  cardBg: string; border: string; text: string; textMuted: string; textFaint: string;
}) {
  return (
    <button
      onClick={onClick}
      className="rounded-xl p-4 text-left transition-all w-full"
      style={{
        background: urgent ? `${color}06` : cardBg,
        border: `1px solid ${urgent ? `${color}35` : border}`,
        cursor: onClick ? "pointer" : "default",
      }}
      onMouseEnter={(e) => { if (onClick) (e.currentTarget as HTMLElement).style.borderColor = color; }}
      onMouseLeave={(e) => { if (onClick) (e.currentTarget as HTMLElement).style.borderColor = urgent ? `${color}35` : border; }}
    >
      <div className="flex items-start justify-between mb-3">
        <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ backgroundColor: `${color}15` }}>
          <i className={`${icon} text-sm`} style={{ color }} />
        </div>
        {urgent && <div className="w-2 h-2 rounded-full animate-pulse" style={{ background: color }} />}
      </div>
      <p className="text-2xl font-black leading-none" style={{ color: text }}>{value}</p>
      <p className="text-[11px] mt-1 font-medium" style={{ color: textMuted }}>{label}</p>
      {sub && <p className="text-[10px] mt-0.5 font-semibold" style={{ color }}>{sub}</p>}
    </button>
  );
}

// ── Queue Health Widget ────────────────────────────────────────────────────────
function QueueHealthWidget({ stats, accent, border, text, textMuted, textFaint, cardBg, onSwitchTab }: {
  stats: DashStats; accent: string; border: string; text: string; textMuted: string; textFaint: string; cardBg: string;
  onSwitchTab: (tab: string) => void;
}) {
  const items = [
    { label: "Flags waiting 7+ days", count: stats.flagsOver7d, tab: "flags", color: "var(--color-warning)" },
    { label: "Pending posts 7+ days", count: stats.pendingOver7d, tab: "pending", color: "var(--color-warning)" },
    { label: "Tickets open 7+ days", count: stats.ticketsOver7d, tab: "support", color: "var(--color-danger)" },
  ];
  const hasIssues = items.some((i) => i.count > 0);

  return (
    <div className="rounded-xl p-4" style={{ background: hasIssues ? "var(--color-danger)06" : `${accent}04`, border: `1px solid ${hasIssues ? "var(--color-danger)25" : `${accent}15`}` }}>
      <div className="flex items-center gap-2 mb-3">
        <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: hasIssues ? "var(--color-danger)15" : `${accent}12` }}>
          <i className={`ri-heart-pulse-line text-sm`} style={{ color: hasIssues ? "var(--color-danger)" : accent }} />
        </div>
        <p className="text-xs font-bold" style={{ color: text }}>Queue Health</p>
        <span className="text-[9px] px-1.5 py-0.5 rounded-full font-bold" style={{ background: hasIssues ? "var(--color-danger)15" : "var(--color-success)15", color: hasIssues ? "var(--color-danger)" : "var(--color-success)" }}>
          {hasIssues ? "Needs attention" : "Healthy"}
        </span>
      </div>
      <div className="flex flex-col gap-1.5">
        {items.map((item) => (
          <button
            key={item.tab}
            onClick={() => item.count > 0 && onSwitchTab(item.tab)}
            className="flex items-center justify-between px-3 py-2 rounded-lg transition-all w-full text-left"
            style={{ background: item.count > 0 ? `${item.color}08` : `${textFaint}06`, border: `1px solid ${item.count > 0 ? `${item.color}25` : border}`, cursor: item.count > 0 ? "pointer" : "default" }}
          >
            <span className="text-[11px]" style={{ color: item.count > 0 ? text : textFaint }}>{item.label}</span>
            <span className="text-[11px] font-black" style={{ color: item.count > 0 ? item.color : textFaint }}>{item.count}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

// ── 7-Day Activity Trend ──────────────────────────────────────────────────────
function ActivityTrendStrip({ trend, accent, border, text, textMuted, textFaint, cardBg, sidebarBg }: {
  trend: TrendDay[]; accent: string; border: string; text: string; textMuted: string; textFaint: string; cardBg: string; sidebarBg: string;
}) {
  if (trend.length === 0) return null;
  const maxVal = Math.max(...trend.map((d) => d.approvals + d.rejections + d.warnings), 1);

  return (
    <div>
      <p className="text-[10px] font-bold uppercase tracking-widest mb-3" style={{ color: textFaint }}>7-Day Moderation Activity</p>
      <div className="rounded-xl p-4" style={{ background: cardBg, border: `1px solid ${border}` }}>
        <div className="flex items-end gap-1.5 h-20">
          {trend.map((day) => {
            const total = day.approvals + day.rejections + day.warnings;
            const heightPct = total > 0 ? (total / maxVal) * 100 : 4;
            const label = new Date(day.date).toLocaleDateString("en-AU", { weekday: "short" });
            return (
              <div key={day.date} className="flex-1 flex flex-col items-center gap-1 group relative">
                {/* Tooltip */}
                <div className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 hidden group-hover:flex flex-col items-center z-10 pointer-events-none">
                  <div className="rounded-lg px-2 py-1.5 text-[9px] whitespace-nowrap" style={{ background: text, color: "#fff" }}>
                    <p className="font-bold">{label}</p>
                    <p>✅ {day.approvals} approved</p>
                    <p>❌ {day.rejections} rejected</p>
                    <p>⚠️ {day.warnings} warnings</p>
                  </div>
                  <div className="w-2 h-2 rotate-45 -mt-1" style={{ background: text }} />
                </div>
                {/* Stacked bar */}
                <div className="w-full rounded-t-sm overflow-hidden flex flex-col-reverse" style={{ height: `${heightPct}%`, minHeight: 3 }}>
                  <div style={{ flex: day.approvals, background: "var(--color-success)" }} />
                  <div style={{ flex: day.rejections, background: "var(--color-danger)" }} />
                  <div style={{ flex: day.warnings, background: "var(--color-warning)" }} />
                </div>
                <span className="text-[8px]" style={{ color: textFaint }}>{label.slice(0, 1)}</span>
              </div>
            );
          })}
        </div>
        <div className="flex items-center gap-4 mt-3 flex-wrap">
          {[
            { label: "Approved", color: "var(--color-success)" },
            { label: "Rejected", color: "var(--color-danger)" },
            { label: "Warnings", color: "var(--color-warning)" },
          ].map((l) => (
            <div key={l.label} className="flex items-center gap-1.5">
              <div className="w-2.5 h-2.5 rounded-sm flex-shrink-0" style={{ background: l.color }} />
              <span className="text-[10px]" style={{ color: textFaint }}>{l.label}</span>
            </div>
          ))}
          <span className="text-[10px] ml-auto" style={{ color: textFaint }}>
            Total: {trend.reduce((s, d) => s + d.approvals + d.rejections + d.warnings, 0)} actions
          </span>
        </div>
      </div>
    </div>
  );
}

export default function CommunityDashboard({ accent, border, text, textMuted, textFaint, cardBg, sidebarBg, onSwitchTab, isSpecReviewer }: {  // eslint-disable-line
  accent: string; border: string; text: string; textMuted: string; textFaint: string;
  cardBg: string; sidebarBg: string;
  onSwitchTab: (tab: string) => void;
  isSpecReviewer?: boolean;
}) {
  const navigate = useNavigate();
  const [stats, setStats] = useState<DashStats | null>(null);
  const [agingQuestions, setAgingQuestions] = useState<AgingQuestion[]>([]);
  const [atRiskUsers, setAtRiskUsers] = useState<NewUserAtRisk[]>([]);
  const [escalatedTickets, setEscalatedTickets] = useState<EscalatedTicket[]>([]);
  const [trend, setTrend] = useState<TrendDay[]>([]);
  const [loading, setLoading] = useState(true);
  const [lastRefresh, setLastRefresh] = useState(new Date());

  const fetchAll = async () => {
    setLoading(true);
    try {
      const now = new Date();
      const h24 = new Date(now.getTime() - 24 * 3600000).toISOString();
      const h72 = new Date(now.getTime() - 72 * 3600000).toISOString();
      const d7 = new Date(now.getTime() - 7 * 86400000).toISOString();
      const d30 = new Date(now.getTime() - 30 * 86400000).toISOString();

      const [
        unansweredRes, over24Res, over72Res,
        pendingRes, flagsRes,
        newUsersRes, escalatedRes, openTicketsRes,
        agingQRes,
        flagsOver7dRes, pendingOver7dRes, ticketsOver7dRes,
        trendRes,
        specTasksRes,
      ] = await Promise.all([
        supabase.from("community_questions").select("id", { count: "exact", head: true }).eq("answer_count", 0).eq("status", "approved"),
        supabase.from("community_questions").select("id", { count: "exact", head: true }).eq("answer_count", 0).eq("status", "approved").lte("created_at", h24),
        supabase.from("community_questions").select("id", { count: "exact", head: true }).eq("answer_count", 0).eq("status", "approved").lte("created_at", h72),
        supabase.from("community_questions").select("id", { count: "exact", head: true }).eq("status", "pending"),
        supabase.from("community_flags").select("id", { count: "exact", head: true }).not("reason", "ilike", "[resolved:%]"),
        supabase.from("profiles").select("id", { count: "exact", head: true }).gte("created_at", d7),
        supabase.from("support_tickets").select("id", { count: "exact", head: true }).eq("status", "escalated"),
        supabase.from("support_tickets").select("id", { count: "exact", head: true }).in("status", ["open", "in_progress"]),
        supabase.from("community_questions")
          .select("id, title, created_at, view_count, user_id")
          .eq("answer_count", 0)
          .eq("status", "approved")
          .lte("created_at", h24)
          .order("view_count", { ascending: false })
          .limit(5),
        // Queue health: items 7+ days old
        supabase.from("community_flags").select("id", { count: "exact", head: true }).not("reason", "ilike", "[resolved:%]").lte("created_at", d7),
        supabase.from("community_questions").select("id", { count: "exact", head: true }).eq("status", "pending").lte("created_at", d7),
        supabase.from("support_tickets").select("id", { count: "exact", head: true }).in("status", ["open", "in_progress", "escalated"]).lte("created_at", d7),
        // 7-day audit trend
        supabase.from("community_audit_log").select("action_type, created_at").gte("created_at", d7).order("created_at", { ascending: true }),
        // Spec tasks waiting
        supabase.from("product_spec_reviews").select("id", { count: "exact", head: true }).eq("status", "pending").is("claimed_by", null),
      ]);

      // Build trend data
      const trendMap: Record<string, TrendDay> = {};
      for (let i = 6; i >= 0; i--) {
        const d = new Date(now.getTime() - i * 86400000);
        const key = d.toISOString().slice(0, 10);
        trendMap[key] = { date: key, approvals: 0, rejections: 0, warnings: 0 };
      }
      ((trendRes.data ?? []) as { action_type: string; created_at: string }[]).forEach((entry) => {
        const key = entry.created_at.slice(0, 10);
        if (!trendMap[key]) return;
        if (entry.action_type === "question_approved") trendMap[key].approvals++;
        else if (entry.action_type === "question_rejected" || entry.action_type === "content_removed") trendMap[key].rejections++;
        else if (entry.action_type === "warning_issued") trendMap[key].warnings++;
      });
      setTrend(Object.values(trendMap));

      // New users with no/incomplete builds
      const { data: newProfiles } = await supabase
        .from("profiles").select("id, display_name, email, created_at")
        .gte("created_at", d30).order("created_at", { ascending: false }).limit(50);

      let newUsersNoBuilds = 0;
      let newUsersIncompleteBuild = 0;
      const atRisk: NewUserAtRisk[] = [];

      if (newProfiles && newProfiles.length > 0) {
        const userIds = newProfiles.map((p) => p.id);
        const { data: setups } = await supabase.from("saved_systems").select("user_id, build_status").in("user_id", userIds).is("deleted_at", null);
        const setupMap = new Map<string, { buildStatus: string | null }[]>();
        (setups ?? []).forEach((s) => {
          if (!setupMap.has(s.user_id)) setupMap.set(s.user_id, []);
          setupMap.get(s.user_id)!.push({ buildStatus: s.build_status ?? null });
        });
        newProfiles.forEach((p) => {
          const userSetups = setupMap.get(p.id) ?? [];
          if (userSetups.length === 0) {
            newUsersNoBuilds++;
            atRisk.push({ id: p.id, display_name: p.display_name, email: p.email, created_at: p.created_at, buildStatus: "none" });
          } else if (!userSetups.some((s) => s.buildStatus === "built" || s.buildStatus === "building")) {
            newUsersIncompleteBuild++;
            atRisk.push({ id: p.id, display_name: p.display_name, email: p.email, created_at: p.created_at, buildStatus: "incomplete" });
          }
        });
      }

      const { data: escalated } = await supabase.from("support_tickets")
        .select("id, user_id, category, description, status, created_at, system_name")
        .eq("status", "escalated").order("created_at", { ascending: true }).limit(5);

      setStats({
        unansweredQuestions: unansweredRes.count ?? 0,
        questionsOver24h: over24Res.count ?? 0,
        questionsOver72h: over72Res.count ?? 0,
        pendingPosts: pendingRes.count ?? 0,
        openFlags: flagsRes.count ?? 0,
        newUsersThisWeek: newUsersRes.count ?? 0,
        newUsersNoBuilds,
        newUsersIncompleteBuild,
        escalatedTickets: escalatedRes.count ?? 0,
        openTickets: openTicketsRes.count ?? 0,
        avgResponseHours: null,
        flagsOver7d: flagsOver7dRes.count ?? 0,
        pendingOver7d: pendingOver7dRes.count ?? 0,
        ticketsOver7d: ticketsOver7dRes.count ?? 0,
        specTasksWaiting: specTasksRes.count ?? 0,
      });
      setAgingQuestions((agingQRes.data ?? []) as AgingQuestion[]);
      setAtRiskUsers(atRisk.slice(0, 6));
      setEscalatedTickets((escalated ?? []) as EscalatedTicket[]);
      setLastRefresh(new Date());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchAll(); }, []);

  const daysSince = (iso: string) => Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  const hoursSince = (iso: string) => Math.floor((Date.now() - new Date(iso).getTime()) / 3600000);

  if (loading && !stats) {
    return (
      <div className="flex flex-col gap-4">
        {[...Array(3)].map((_, i) => (
          <div key={i} className="h-24 rounded-xl animate-pulse" style={{ background: `${accent}08`, border: `1px solid ${border}` }} />
        ))}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-extrabold" style={{ color: text }}>Advocate Dashboard</h2>
          <p className="text-xs mt-0.5" style={{ color: textFaint }}>
            Last refreshed {lastRefresh.toLocaleTimeString("en-AU", { hour: "2-digit", minute: "2-digit" })}
          </p>
        </div>
        <button
          onClick={fetchAll}
          disabled={loading}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap disabled:opacity-50"
          style={{ border: `1px solid ${border}`, color: textMuted, background: cardBg }}
        >
          <i className={`ri-refresh-line text-xs ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {/* ── Priority Alert ── */}
      {stats && (stats.questionsOver72h > 0 || stats.escalatedTickets > 0) && (
        <div className="rounded-2xl border p-4" style={{ background: "var(--color-danger)08", borderColor: "var(--color-danger)30" }}>
          <div className="flex items-center gap-2.5 mb-3">
            <div className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "var(--color-danger)15", border: "1px solid var(--color-danger)25" }}>
              <i className="ri-alarm-warning-line text-sm text-[var(--color-danger)]" />
            </div>
            <div>
              <p className="text-sm font-bold" style={{ color: text }}>Needs immediate attention</p>
              <p className="text-[11px]" style={{ color: textMuted }}>
                {stats.questionsOver72h > 0 && `${stats.questionsOver72h} question${stats.questionsOver72h > 1 ? "s" : ""} unanswered for 72h+`}
                {stats.questionsOver72h > 0 && stats.escalatedTickets > 0 && " · "}
                {stats.escalatedTickets > 0 && `${stats.escalatedTickets} escalated support ticket${stats.escalatedTickets > 1 ? "s" : ""}`}
              </p>
            </div>
          </div>
          <div className="flex gap-2 flex-wrap">
            {stats.questionsOver72h > 0 && (
              <button
                onClick={() => onSwitchTab("pending")}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap transition-opacity hover:opacity-80"
                style={{ background: "var(--color-danger)15", color: "var(--color-danger)", border: "1px solid var(--color-danger)25" }}
              >
                <i className="ri-question-line text-xs" />Answer aging questions
              </button>
            )}
            {stats.escalatedTickets > 0 && (
              <button
                onClick={() => onSwitchTab("support")}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap transition-opacity hover:opacity-80"
                style={{ background: "var(--color-danger)15", color: "var(--color-danger)", border: "1px solid var(--color-danger)25" }}
              >
                <i className="ri-ticket-line text-xs" />Review escalated tickets
              </button>
            )}
          </div>
        </div>
      )}

      {/* ── Queue Health + KPI Grid ── */}
      {stats && (
        <div className="flex flex-col gap-4">
          {/* Queue Health Widget */}
          <QueueHealthWidget stats={stats} accent={accent} border={border} text={text} textMuted={textMuted} textFaint={textFaint} cardBg={cardBg} onSwitchTab={onSwitchTab} />

          <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: textFaint }}>Live Metrics</p>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            <MetricCard
              icon="ri-question-line" label="Unanswered Questions" value={stats.unansweredQuestions}
              sub={stats.questionsOver24h > 0 ? `${stats.questionsOver24h} over 24h` : undefined}
              color="var(--color-danger)" urgent={stats.questionsOver24h > 0}
              onClick={() => onSwitchTab("pending")}
              cardBg={cardBg} border={border} text={text} textMuted={textMuted} textFaint={textFaint}
            />
            <MetricCard
              icon="ri-time-line" label="Pending Posts" value={stats.pendingPosts}
              color="var(--color-warning)" urgent={stats.pendingPosts > 5}
              sub={stats.pendingPosts > 5 ? "Above normal queue" : undefined}
              onClick={() => onSwitchTab("pending")}
              cardBg={cardBg} border={border} text={text} textMuted={textMuted} textFaint={textFaint}
            />
            <MetricCard
              icon="ri-flag-line" label="Open Flags" value={stats.openFlags}
              color="var(--color-warning)" urgent={stats.openFlags > 3}
              onClick={() => onSwitchTab("flags")}
              cardBg={cardBg} border={border} text={text} textMuted={textMuted} textFaint={textFaint}
            />
            <MetricCard
              icon="ri-ticket-line" label="Escalated Tickets" value={stats.escalatedTickets}
              color="var(--color-danger)" urgent={stats.escalatedTickets > 0}
              sub={stats.escalatedTickets > 0 ? "Needs response" : "All clear"}
              onClick={() => onSwitchTab("support")}
              cardBg={cardBg} border={border} text={text} textMuted={textMuted} textFaint={textFaint}
            />
            <MetricCard
              icon="ri-user-add-line" label="New Users (7d)" value={stats.newUsersThisWeek}
              color={accent}
              cardBg={cardBg} border={border} text={text} textMuted={textMuted} textFaint={textFaint}
            />
            <MetricCard
              icon="ri-user-unfollow-line" label="New Users — No Build" value={stats.newUsersNoBuilds}
              color="var(--color-warning)" urgent={stats.newUsersNoBuilds > 5}
              sub="Within last 30 days"
              onClick={() => onSwitchTab("new_users")}
              cardBg={cardBg} border={border} text={text} textMuted={textMuted} textFaint={textFaint}
            />
            <MetricCard
              icon="ri-tools-line" label="Incomplete Builds" value={stats.newUsersIncompleteBuild}
              color="var(--color-warning)"
              sub="Recent users"
              onClick={() => onSwitchTab("new_users")}
              cardBg={cardBg} border={border} text={text} textMuted={textMuted} textFaint={textFaint}
            />
            <MetricCard
              icon="ri-customer-service-2-line" label="Open Support Tickets" value={stats.openTickets}
              color={accent}
              onClick={() => onSwitchTab("support")}
              cardBg={cardBg} border={border} text={text} textMuted={textMuted} textFaint={textFaint}
            />
            <MetricCard
              icon="ri-heart-pulse-line" label="Adoption Signals" value="Live"
              color="var(--color-info)"
              sub="Watt failures · stuck rigs · new users"
              onClick={() => onSwitchTab("adoption")}
              cardBg={cardBg} border={border} text={text} textMuted={textMuted} textFaint={textFaint}
            />
            {isSpecReviewer && stats.specTasksWaiting > 0 && (
              <MetricCard
                icon="ri-database-2-line" label="Spec Tasks Waiting" value={stats.specTasksWaiting}
                color="#14b8a6"
                sub="Quick spec checks"
                onClick={() => onSwitchTab("spec_review")}
                cardBg={cardBg} border={border} text={text} textMuted={textMuted} textFaint={textFaint}
              />
            )}
          </div>
        </div>
      )}

      {/* ── 7-Day Activity Trend ── */}
      {trend.length > 0 && (
        <ActivityTrendStrip trend={trend} accent={accent} border={border} text={text} textMuted={textMuted} textFaint={textFaint} cardBg={cardBg} sidebarBg={sidebarBg} />
      )}

      {/* ── Aging Questions ── */}
      {agingQuestions.length > 0 && (
        <div>
          <div className="flex items-center justify-between mb-3">
            <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: textFaint }}>
              Questions Waiting Longest
            </p>
            <button
              onClick={() => navigate("/community")}
              className="text-[10px] font-semibold cursor-pointer whitespace-nowrap transition-opacity hover:opacity-70"
              style={{ color: accent }}
            >
              Go to Community →
            </button>
          </div>
          <div className="rounded-xl overflow-hidden" style={{ border: `1px solid ${border}` }}>
            {agingQuestions.map((q, i) => {
              const hrs = hoursSince(q.created_at);
              const isUrgent = hrs >= 72;
              return (
                <div
                  key={q.id}
                  className="flex items-center gap-3 px-4 py-3"
                  style={{ borderBottom: i < agingQuestions.length - 1 ? `1px solid ${border}` : undefined, background: isUrgent ? "var(--color-danger)05" : cardBg }}
                >
                  <div className="w-6 h-6 flex items-center justify-center rounded-md flex-shrink-0" style={{ background: isUrgent ? "var(--color-danger)15" : `${accent}10` }}>
                    <i className="ri-question-line text-xs" style={{ color: isUrgent ? "var(--color-danger)" : accent }} />
                  </div>
                  <p className="text-xs flex-1 truncate" style={{ color: textMuted }}>{q.title}</p>
                  <div className="flex items-center gap-3 flex-shrink-0">
                    <span className="text-[9px]" style={{ color: textFaint }}>{q.view_count} views</span>
                    <span
                      className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                      style={{
                        color: isUrgent ? "var(--color-danger)" : hrs >= 24 ? "var(--color-warning)" : textFaint,
                        background: isUrgent ? "var(--color-danger)12" : hrs >= 24 ? "var(--color-warning)12" : `${textFaint}10`,
                      }}
                    >
                      {hrs < 24 ? `${hrs}h` : `${Math.floor(hrs / 24)}d`} old
                    </span>
                    <button
                      onClick={() => navigate(`/community?question=${q.id}`)}
                      className="text-[10px] font-bold cursor-pointer whitespace-nowrap transition-opacity hover:opacity-70"
                      style={{ color: accent }}
                    >
                      Answer →
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── Escalated Tickets ── */}
      {escalatedTickets.length > 0 && (
        <div>
          <div className="flex items-center justify-between mb-3">
            <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: textFaint }}>
              Escalated Tickets — Needs Team Response
            </p>
            <button
              onClick={() => onSwitchTab("support")}
              className="text-[10px] font-semibold cursor-pointer whitespace-nowrap transition-opacity hover:opacity-70"
              style={{ color: accent }}
            >
              View all →
            </button>
          </div>
          <div className="flex flex-col gap-2">
            {escalatedTickets.map((t) => (
              <div
                key={t.id}
                className="flex items-start gap-3 p-3 rounded-xl"
                style={{ border: `1px solid var(--color-danger)25`, background: "var(--color-danger)06" }}
              >
                <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5" style={{ background: "var(--color-danger)15" }}>
                  <i className="ri-error-warning-line text-sm text-[var(--color-danger)]" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5">
                    <p className="text-xs font-bold truncate" style={{ color: text }}>{t.category}</p>
                    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full text-[var(--color-danger)] bg-[color-mix(in_srgb,var(--color-danger)_5%,transparent)] border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] whitespace-nowrap">Escalated</span>
                  </div>
                  <p className="text-[11px] line-clamp-2" style={{ color: textMuted }}>{t.description}</p>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-[10px]" style={{ color: textFaint }}>{t.system_name}</span>
                    <span className="text-[10px]" style={{ color: textFaint }}>·</span>
                    <span className="text-[10px] font-semibold" style={{ color: daysSince(t.created_at) >= 1 ? "var(--color-danger)" : textFaint }}>
                      {daysSince(t.created_at) === 0 ? "Today" : `${daysSince(t.created_at)}d ago`}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── At-Risk New Users ── */}
      {atRiskUsers.length > 0 && (
        <div>
          <div className="flex items-center justify-between mb-3">
            <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: textFaint }}>
              New Users Needing Attention
            </p>
            <button
              onClick={() => onSwitchTab("new_users")}
              className="text-[10px] font-semibold cursor-pointer whitespace-nowrap transition-opacity hover:opacity-70"
              style={{ color: accent }}
            >
              View all →
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {atRiskUsers.map((u) => (
              <div
                key={u.id}
                className="flex items-center gap-2.5 p-3 rounded-xl"
                style={{ border: `1px solid ${border}`, background: u.buildStatus === "none" ? "var(--color-warning)08" : `${accent}06` }}
              >
                <div className="w-8 h-8 flex items-center justify-center rounded-full flex-shrink-0" style={{ background: u.buildStatus === "none" ? "var(--color-warning)15" : `${accent}15` }}>
                  <i className="ri-user-line text-sm" style={{ color: u.buildStatus === "none" ? "var(--color-warning)" : accent }} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold truncate" style={{ color: text }}>
                    {u.display_name ?? u.email?.split("@")[0] ?? "User"}
                  </p>
                  <div className="flex items-center gap-1.5">
                    <span
                      className="text-[9px] font-bold px-1.5 py-0.5 rounded-full whitespace-nowrap"
                      style={{
                        color: u.buildStatus === "none" ? "var(--color-warning)" : "#e8a020",
                        background: u.buildStatus === "none" ? "var(--color-warning)12" : "#e8a02012",
                      }}
                    >
                      {u.buildStatus === "none" ? "No build" : "Incomplete build"}
                    </span>
                    <span className="text-[9px]" style={{ color: textFaint }}>{daysSince(u.created_at)}d old</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Spec Quick Review panel — shown if user is a spec reviewer and there are tasks */}
      {isSpecReviewer && stats && stats.specTasksWaiting > 0 && (
        <div>
          <div className="flex items-center justify-between mb-3">
            <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: textFaint }}>
              Spec Tasks — Quick Review
            </p>
            <button
              onClick={() => onSwitchTab("spec_review")}
              className="text-[10px] font-semibold cursor-pointer whitespace-nowrap transition-opacity hover:opacity-70"
              style={{ color: accent }}
            >
              View all →
            </button>
          </div>
          <SpecQuickReviewPanel
            accent={accent} border={border} text={text} textMuted={textMuted} textFaint={textFaint}
            cardBg={cardBg} sidebarBg={sidebarBg}
          />
        </div>
      )}

      {/* ── Today's Focus ── */}
      {stats && (() => {
        let focusTip = "";
        if (stats.questionsOver72h > 0) focusTip = `${stats.questionsOver72h} question${stats.questionsOver72h > 1 ? "s" : ""} unanswered for 72h+ — that's your highest impact action today.`;
        else if (stats.escalatedTickets > 0) focusTip = `${stats.escalatedTickets} escalated ticket${stats.escalatedTickets > 1 ? "s" : ""} waiting — claim and respond to make the biggest difference.`;
        else if (stats.newUsersNoBuilds > 3) focusTip = `${stats.newUsersNoBuilds} new users haven't started a rig yet — a warm welcome message now has the highest retention impact.`;
        else if (stats.openFlags > 0) focusTip = `${stats.openFlags} open flag${stats.openFlags > 1 ? "s" : ""} in the queue — clearing these keeps the community clean.`;
        else focusTip = "All queues are healthy. Check Adoption Intel for users who might need a nudge.";
        return (
          <div className="rounded-xl p-4 flex items-start gap-3" style={{ background: `${accent}06`, border: `1px solid ${accent}20` }}>
            <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${accent}15` }}>
              <i className="ri-focus-3-line text-sm" style={{ color: accent }} />
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest mb-0.5" style={{ color: textFaint }}>Today&apos;s Focus</p>
              <p className="text-xs font-semibold" style={{ color: text }}>{focusTip}</p>
            </div>
          </div>
        );
      })()}

      {/* ── All-clear state ── */}
      {stats && stats.unansweredQuestions === 0 && stats.escalatedTickets === 0 && stats.openFlags === 0 && stats.pendingPosts === 0 && (
        <div className="flex flex-col items-center justify-center py-16 rounded-2xl text-center" style={{ border: `1px solid ${border}`, background: `${accent}04` }}>
          <div className="w-14 h-14 flex items-center justify-center rounded-2xl mb-4" style={{ background: `${accent}12`, border: `1px solid ${accent}20` }}>
            <i className="ri-checkbox-circle-line text-2xl" style={{ color: accent }} />
          </div>
          <p className="text-base font-bold mb-1" style={{ color: text }}>All clear — great advocacy work today</p>
          <p className="text-sm" style={{ color: textMuted }}>No unanswered questions, no flags, no escalated tickets. Check Adoption Intel for proactive opportunities.</p>
        </div>
      )}
    </div>
  );
}
