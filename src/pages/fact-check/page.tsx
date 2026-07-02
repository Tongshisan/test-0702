import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { hasModRole, supabase } from "@/lib/supabase";
import { usePalette } from "@/hooks/usePalette";
import { useTabPersistence } from "@/hooks/useTabPersistence";
import PageShell from "@/components/feature/PageShell";
import RoleDashboardMobileNav from "@/components/feature/RoleDashboardMobileNav";
import ChatDrawer from "@/components/feature/ChatDrawer";
import FactCheckQueue from "./components/FactCheckQueue";
import CalculatorAuditTab from "./components/CalculatorAuditTab";
import FactCheckerHistory from "./components/FactCheckerHistory";
import FactCheckQuickRef from "./components/FactCheckQuickRef";
import WeeklyDigestWidget from "./components/WeeklyDigestWidget";
import SourceLibrary from "./components/SourceLibrary";
import CalcWorkflowPanel from "./components/CalcWorkflowPanel";
import FactCheckVerdictHistory from "./components/FactCheckVerdictHistory";
import DarkModeToggle from "@/components/base/DarkModeToggle";
import RoleOnboarding from "@/components/feature/RoleOnboarding";
import UnifiedNotifications from "@/components/feature/UnifiedNotifications";

type FCTab = "dashboard" | "queue" | "my_claims" | "calc_audit" | "history" | "inbox" | "quick_ref" | "source_library" | "calc_workflow" | "verdict_history";

// ── Queue Health Widget ───────────────────────────────────────────────────────
function FCQueueHealth({ counts, accent, border, text, textMuted, textFaint, cardBg }: {
  counts: FCCounts; accent: string; border: string; text: string; textMuted: string; textFaint: string; cardBg: string;
}) {
  const [queueHealth, setQueueHealth] = useState<{ over7d: number; claimedOver48h: number } | null>(null);
  useEffect(() => {
    const d7 = new Date(Date.now() - 7 * 86400000).toISOString();
    const h48 = new Date(Date.now() - 48 * 3600000).toISOString();
    Promise.all([
      supabase.from("fact_checks").select("id", { count: "exact", head: true }).in("status", ["pending", "investigating"]).lte("created_at", d7),
      supabase.from("fact_check_claims").select("id", { count: "exact", head: true }).is("verdict", null).lte("claimed_at", h48),
    ]).then(([over7dRes, claimedRes]) => {
      setQueueHealth({ over7d: over7dRes.count ?? 0, claimedOver48h: claimedRes.count ?? 0 });
    });
  }, []);

  const hasIssues = (queueHealth?.over7d ?? 0) > 0 || (queueHealth?.claimedOver48h ?? 0) > 0;
  return (
    <div className="rounded-xl p-4" style={{ background: hasIssues ? "#ef444406" : `${accent}04`, border: `1px solid ${hasIssues ? "#ef444425" : `${accent}15`}` }}>
      <div className="flex items-center gap-2 mb-3">
        <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: hasIssues ? "#ef444415" : `${accent}12` }}>
          <i className="ri-heart-pulse-line text-sm" style={{ color: hasIssues ? "var(--color-danger)" : accent }} />
        </div>
        <p className="text-xs font-bold" style={{ color: text }}>Queue Health</p>
        <span className="text-[9px] px-1.5 py-0.5 rounded-full font-bold" style={{ background: hasIssues ? "#ef444415" : "#22c55e15", color: hasIssues ? "var(--color-danger)" : "var(--color-success)" }}>
          {hasIssues ? "Needs attention" : "Healthy"}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {[
          { label: "Items waiting 7+ days", count: queueHealth?.over7d ?? 0, color: "var(--color-danger)" },
          { label: "Claims open 48h+", count: queueHealth?.claimedOver48h ?? 0, color: "var(--color-warning)" },
        ].map((item) => (
          <div key={item.label} className="flex items-center justify-between px-3 py-2 rounded-lg" style={{ background: item.count > 0 ? `${item.color}08` : `${textFaint}06`, border: `1px solid ${item.count > 0 ? `${item.color}25` : border}` }}>
            <span className="text-[11px]" style={{ color: item.count > 0 ? text : textFaint }}>{item.label}</span>
            <span className="text-[11px] font-black" style={{ color: item.count > 0 ? item.color : textFaint }}>{item.count}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

interface FCCounts { queue: number; myClaims: number; calcIssues: number; inbox: number; }

// ── All Verdicts Tab ─────────────────────────────────────────────────────────
function VerdictHistoryAllTab({ accent, border, text, textMuted, textFaint, cardBg, sidebarBg }: {
  accent: string; border: string; text: string; textMuted: string; textFaint: string; cardBg: string; sidebarBg: string;
}) {
  const { user } = useAuth();
  const [verdicts, setVerdicts] = useState<Array<{
    id: string; verdict: string; notes: string | null; source_url: string | null;
    completed_at: string | null; fact_check_id: string; claim?: string;
  }>>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | "confirmed" | "disputed" | "needs_info">("all");

  useEffect(() => {
    if (!user) return;
    setLoading(true);
    let q = supabase
      .from("fact_check_claims")
      .select("id, verdict, notes, source_url, completed_at, fact_check_id")
      .eq("reviewer_id", user.id)
      .not("verdict", "is", null)
      .order("completed_at", { ascending: false })
      .limit(50);
    if (filter !== "all") q = q.eq("verdict", filter);
    q.then(({ data }) => {
      setVerdicts(data ?? []);
      setLoading(false);
    });
  }, [user, filter]);

  const VERDICT_STYLE: Record<string, { bg: string; color: string; border: string; icon: string }> = {
    confirmed: { bg: "#fef2f2", color: "#dc2626", border: "#fecaca", icon: "ri-close-circle-line" },
    disputed: { bg: "#f0fdf4", color: "#16a34a", border: "#bbf7d0", icon: "ri-checkbox-circle-line" },
    needs_info: { bg: "#fffbeb", color: "#d97706", border: "#fde68a", icon: "ri-question-line" },
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center gap-2 flex-wrap">
        <div className="flex items-center gap-1 p-1 rounded-xl" style={{ background: sidebarBg, border: `1px solid ${border}` }}>
          {(["all", "confirmed", "disputed", "needs_info"] as const).map((f) => (
            <button key={f} onClick={() => setFilter(f)}
              className="px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-all capitalize whitespace-nowrap"
              style={filter === f ? { background: cardBg, color: accent, border: `1px solid ${accent}25` } : { color: textMuted }}>
              {f === "needs_info" ? "Needs Info" : f === "all" ? "All Verdicts" : f.charAt(0).toUpperCase() + f.slice(1)}
            </button>
          ))}
        </div>
        <span className="text-xs" style={{ color: textFaint }}>{verdicts.length} verdicts</span>
      </div>
      {loading ? (
        <div className="flex flex-col gap-2">{[1,2,3].map((i) => <div key={i} className="h-16 rounded-xl animate-pulse" style={{ background: sidebarBg }} />)}</div>
      ) : verdicts.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 gap-3">
          <div className="w-12 h-12 flex items-center justify-center rounded-2xl" style={{ background: `${accent}10` }}>
            <i className="ri-history-line text-xl" style={{ color: accent }} />
          </div>
          <p className="text-sm font-bold" style={{ color: text }}>No verdicts yet</p>
          <p className="text-xs" style={{ color: textMuted }}>Your completed fact check verdicts will appear here</p>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {verdicts.map((v) => {
            const style = VERDICT_STYLE[v.verdict] ?? { bg: sidebarBg, color: textMuted, border, icon: "ri-question-line" };
            return (
              <div key={v.id} className="flex flex-col gap-2 p-4 rounded-2xl" style={{ background: cardBg, border: `1px solid ${border}` }}>
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: style.bg, border: `1px solid ${style.border}` }}>
                      <i className={`${style.icon} text-xs`} style={{ color: style.color }} />
                    </div>
                    <span className="text-[10px] font-black px-2 py-0.5 rounded-full" style={{ background: style.bg, color: style.color, border: `1px solid ${style.border}` }}>
                      {v.verdict.replace("_", " ").toUpperCase()}
                    </span>
                  </div>
                  <span className="text-[10px]" style={{ color: textFaint }}>
                    {v.completed_at ? new Date(v.completed_at).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" }) : "Pending"}
                  </span>
                </div>
                {v.notes && <p className="text-xs leading-relaxed" style={{ color: textMuted }}>{v.notes}</p>}
                {v.source_url && (
                  <a href={v.source_url} target="_blank" rel="noopener noreferrer" className="text-[10px] flex items-center gap-1 truncate" style={{ color: accent }}>
                    <i className="ri-link-m text-[9px]" />{v.source_url}
                  </a>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function FactCheckPage() {
  const { user, profile, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const palette = usePalette();
  const [activeTab, setActiveTab] = useTabPersistence<FCTab>("fact-check", "dashboard", null);
  const [counts, setCounts] = useState<FCCounts>({ queue: 0, myClaims: 0, calcIssues: 0, inbox: 0 });

  const isAdmin = profile?.role === "admin";
  const isFC = hasModRole(profile, "fact_checker") || isAdmin;

  useEffect(() => {
    if (authLoading) return;
    if (!user || !isFC) navigate("/", { replace: true });
  }, [authLoading, user, isFC, navigate]);

  const fetchCounts = useCallback(async () => {
    if (!user) return;
    const [qRes, myRes, calcRes, inboxRes] = await Promise.all([
      supabase.from("fact_checks").select("id", { count: "exact", head: true }).in("status", ["pending", "investigating"]),
      supabase.from("fact_check_claims").select("id", { count: "exact", head: true }).eq("reviewer_id", user.id).is("verdict", null),
      supabase.from("fact_checks").select("id", { count: "exact", head: true }).in("status", ["pending", "investigating"]).or("claim.ilike.[Wrong calculation%,claim.ilike.[Wrong product data%,claim.ilike.[Calculator%"),
      supabase.from("community_notifications").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("is_read", false),
    ]);
    setCounts({ queue: qRes.count ?? 0, myClaims: myRes.count ?? 0, calcIssues: calcRes.count ?? 0, inbox: inboxRes.count ?? 0 });
  }, [user]);

  useEffect(() => { fetchCounts(); }, [fetchCounts]);

  const accent = palette.learn;
  const bg = "#f8f6f1";
  const border = "#e0dbd0";
  const text = "#1c2b1e";
  const textMuted = "#6b7c6e";
  const textFaint = "#a0b0a4";
  const cardBg = "#ffffff";
  const sidebarBg = "#f2ede6";

  const NAV: { id: FCTab; label: string; icon: string; badge?: number; badgeColor?: string; group?: string }[] = [
    { id: "dashboard", label: "Overview", icon: "ri-dashboard-line" },
    { id: "queue", label: "Fact Check Queue", icon: "ri-flag-line", badge: counts.queue || undefined, badgeColor: "amber", group: "work" },
    { id: "my_claims", label: "My Claims", icon: "ri-hand-coin-line", badge: counts.myClaims || undefined, badgeColor: "accent", group: "work" },
    { id: "calc_audit", label: "Calculator Audit", icon: "ri-calculator-line", badge: counts.calcIssues || undefined, badgeColor: "red", group: "work" },
    { id: "calc_workflow", label: "Calc Workflow", icon: "ri-flow-chart", group: "work" },
    { id: "history", label: "My History", icon: "ri-history-line", group: "personal" },
    { id: "inbox", label: "Inbox", icon: "ri-inbox-line", badge: counts.inbox || undefined, badgeColor: "accent", group: "personal" },
    { id: "quick_ref", label: "Quick Reference", icon: "ri-links-line", group: "resources" },
    { id: "verdict_history", label: "Verdict History", icon: "ri-history-line", group: "personal" },
    { id: "source_library", label: "Source Library", icon: "ri-bookmark-line", group: "resources" },
  ];

  const sharedProps = { accent, border, text, textMuted, textFaint, cardBg, sidebarBg };

  const renderDashboard = () => (
    <div className="flex flex-col lg:flex-row gap-6">
      <div className="flex-1 flex flex-col gap-6">
      {/* Queue Health */}
      <FCQueueHealth counts={counts} accent={accent} border={border} text={text} textMuted={textMuted} textFaint={textFaint} cardBg={cardBg} />
      {/* Weekly Digest */}
      <WeeklyDigestWidget accent={accent} border={border} text={text} textMuted={textMuted} textFaint={textFaint} cardBg={cardBg} sidebarBg={sidebarBg} />
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          { label: "In queue", value: counts.queue, icon: "ri-flag-line", color: "var(--color-warning)", click: () => setActiveTab("queue") },
          { label: "My active claims", value: counts.myClaims, icon: "ri-hand-coin-line", color: accent, click: () => setActiveTab("my_claims") },
          { label: "Calculator issues", value: counts.calcIssues, icon: "ri-calculator-line", color: "var(--color-danger)", click: () => setActiveTab("calc_audit") },
        ].map(({ label, value, icon, color, click }) => (
          <button key={label} onClick={click}
            className="rounded-2xl p-5 text-left cursor-pointer transition-all"
            style={{ background: cardBg, border: `1px solid ${border}` }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = color; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = border; }}>
            <div className="w-9 h-9 flex items-center justify-center rounded-xl mb-3" style={{ background: `${color}15`, border: `1px solid ${color}25` }}>
              <i className={`${icon} text-base`} style={{ color }} />
            </div>
            <p className="text-2xl font-black mb-1" style={{ color: text }}>{value}</p>
            <p className="text-xs" style={{ color: textMuted }}>{label}</p>
          </button>
        ))}
      </div>

      <div className="rounded-2xl p-5" style={{ background: cardBg, border: `1px solid ${border}` }}>
        <p className="text-sm font-bold mb-4" style={{ color: text }}>How Fact Checking Works Here</p>
        <div className="flex flex-col gap-3">
          {[
            { icon: "ri-hand-coin-line", title: "Claim a fact check", desc: "Pick an item from the queue and claim it. High-severity items require two independent reviewers." },
            { icon: "ri-search-eye-line", title: "Verify with a source", desc: "Check the claim against the manufacturer spec sheet, official documentation, or a reputable source. Always provide a URL." },
            { icon: "ri-check-double-line", title: "Submit your verdict", desc: "Confirmed (it's wrong), Disputed (it's correct), or Needs More Info. Safety/Factual items need two agreements to auto-resolve." },
            { icon: "ri-test-tube-line", title: "Escalate calculator bugs", desc: "If a calculator formula is wrong, escalate it to the Testing Hub — it needs a code fix, not just a content fix." },
          ].map(({ icon, title, desc }) => (
            <div key={title} className="flex items-start gap-3">
              <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${accent}12`, border: `1px solid ${accent}20` }}>
                <i className={`${icon} text-xs`} style={{ color: accent }} />
              </div>
              <div>
                <p className="text-xs font-bold mb-0.5" style={{ color: text }}>{title}</p>
                <p className="text-xs" style={{ color: textMuted }}>{desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
      </div>
      {/* Quick Reference panel — always visible on dashboard */}
      <div className="lg:w-[340px] flex-shrink-0">
        <FactCheckQuickRef {...sharedProps} />
      </div>
    </div>
  );

  if (authLoading) return <div className="min-h-screen flex items-center justify-center" style={{ background: bg }}><div className="w-6 h-6 border-2 rounded-full animate-spin" style={{ borderColor: `${accent}30`, borderTopColor: accent }} /></div>;
  if (!user || !isFC) return null;

  return (
    <PageShell seoTitle="Fact Check Hub | DIY Off-Grid Advisor" seoDescription="Fact checking dashboard.">
      <div>
        <div style={{ borderBottom: `1px solid ${border}`, background: `linear-gradient(to bottom, ${cardBg}, ${bg})` }}>
          <div className="max-w-[1400px] mx-auto px-6 py-8">
            <div className="flex items-start justify-between gap-4 flex-wrap">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-8 h-8 flex items-center justify-center rounded-xl" style={{ backgroundColor: `${accent}15`, border: `1px solid ${accent}25` }}>
                    <i className="ri-microscope-line text-sm" style={{ color: accent }} />
                  </div>
                  <span className="text-[10px] font-black uppercase tracking-widest" style={{ color: `${accent}90` }}>Fact Check Hub</span>
                </div>
                <h1 className="text-2xl font-black mb-1" style={{ color: text }}>Fact Check Hub</h1>
                <p className="text-sm" style={{ color: textMuted }}>Knowledge base accuracy · Calculator math · AI response quality</p>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                {counts.queue > 0 && (
                  <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-[color-mix(in_srgb,var(--color-warning)_10%,transparent)] border border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]">
                    <div className="w-2 h-2 rounded-full bg-[var(--color-warning)] animate-pulse" />
                    <span className="text-xs font-bold text-[var(--color-warning)]">{counts.queue} pending</span>
                  </div>
                )}
                <div className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap" style={{ border: `1px solid ${accent}`, color: accent, background: `${accent}10` }}>
                  <i className="ri-microscope-line text-xs" />Fact Check Hub
                  <i className="ri-check-line text-[10px]" />
                </div>
                {isAdmin && (
                  <button onClick={() => navigate("/admin")} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap" style={{ border: `1px solid ${border}`, color: textMuted, background: cardBg }} onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = accent; (e.currentTarget as HTMLElement).style.color = accent; }} onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = border; (e.currentTarget as HTMLElement).style.color = textMuted; }}>
                    <i className="ri-shield-user-line text-xs" />Admin
                  </button>
                )}
                {(hasModRole(profile, "mod_community") || isAdmin) && (
                  <button onClick={() => navigate("/moderation")} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap" style={{ border: `1px solid ${border}`, color: textMuted, background: cardBg }} onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = accent; (e.currentTarget as HTMLElement).style.color = accent; }} onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = border; (e.currentTarget as HTMLElement).style.color = textMuted; }}>
                    <i className="ri-heart-pulse-line text-xs" />Advocate Hub
                  </button>
                )}
                {(hasModRole(profile, "tester") || isAdmin) && (
                  <button onClick={() => navigate("/admin/testing")} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap" style={{ border: `1px solid ${border}`, color: textMuted, background: cardBg }} onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = accent; (e.currentTarget as HTMLElement).style.color = accent; }} onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = border; (e.currentTarget as HTMLElement).style.color = textMuted; }}>
                    <i className="ri-test-tube-line text-xs" />Testing Hub
                  </button>
                )}
                {(hasModRole(profile, "spec_reviewer") || isAdmin) && (
                  <button onClick={() => navigate("/admin/spec-review")} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap" style={{ border: `1px solid ${border}`, color: textMuted, background: cardBg }} onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = accent; (e.currentTarget as HTMLElement).style.color = accent; }} onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = border; (e.currentTarget as HTMLElement).style.color = textMuted; }}>
                    <i className="ri-database-2-line text-xs" />Specs Hub
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        <RoleDashboardMobileNav
          items={NAV.map((n) => ({ id: n.id, label: n.label, icon: n.icon, badge: n.badge, badgeColor: n.badgeColor as "red" | "amber" | "accent" | undefined }))}
          activeTab={activeTab} onSwitch={(t) => setActiveTab(t as FCTab)}
          accent={accent} border={border} text={text} textMuted={textMuted}
        />

        <div className="max-w-[1400px] mx-auto px-4 md:px-6 py-6 md:py-8">
          <div className="flex gap-0 min-h-[600px] rounded-2xl overflow-hidden" style={{ border: `1px solid ${border}` }}>
            <aside className="hidden md:flex w-[210px] flex-shrink-0 flex-col py-4 px-2.5 gap-0.5" style={{ background: sidebarBg, borderRight: `1px solid ${border}` }}>
              <div className="flex items-center gap-2 px-2 mb-3">
                <div className="w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0" style={{ backgroundColor: `${accent}15`, border: `1px solid ${accent}25` }}>
                  <i className="ri-microscope-line text-xs" style={{ color: accent }} />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold truncate" style={{ color: text }}>Fact Check Hub</p>
                  {counts.queue > 0 && <p className="text-[9px] font-bold text-[var(--color-warning)]">{counts.queue} pending</p>}
                </div>
              </div>

              {NAV.filter((n) => !n.group).map((item) => {
                const isActive = activeTab === item.id;
                return (
                  <button key={item.id} onClick={() => setActiveTab(item.id)}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-semibold transition-all cursor-pointer text-left w-full whitespace-nowrap"
                    style={isActive ? { backgroundColor: `${accent}15`, color: accent, border: `1px solid ${accent}25` } : { color: textMuted, border: "1px solid transparent" }}
                    onMouseEnter={(e) => { if (!isActive) (e.currentTarget as HTMLElement).style.backgroundColor = `${accent}08`; }}
                    onMouseLeave={(e) => { if (!isActive) (e.currentTarget as HTMLElement).style.backgroundColor = "transparent"; }}>
                    <div className="w-5 h-5 flex items-center justify-center flex-shrink-0">
                      <i className={`${item.icon} text-sm`} style={{ color: isActive ? accent : textMuted }} />
                    </div>
                    <span className="flex-1">{item.label}</span>
                  </button>
                );
              })}

              <div className="mt-3 mb-1 px-2">
                <p className="text-[9px] font-bold uppercase tracking-widest" style={{ color: textFaint }}>My Work</p>
              </div>
              {NAV.filter((n) => n.group === "work").map((item) => {
                const isActive = activeTab === item.id;
                return (
                  <button key={item.id} onClick={() => setActiveTab(item.id)}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-semibold transition-all cursor-pointer text-left w-full whitespace-nowrap"
                    style={isActive ? { backgroundColor: `${accent}15`, color: accent, border: `1px solid ${accent}25` } : { color: textMuted, border: "1px solid transparent" }}
                    onMouseEnter={(e) => { if (!isActive) (e.currentTarget as HTMLElement).style.backgroundColor = `${accent}08`; }}
                    onMouseLeave={(e) => { if (!isActive) (e.currentTarget as HTMLElement).style.backgroundColor = "transparent"; }}>
                    <div className="w-5 h-5 flex items-center justify-center flex-shrink-0">
                      <i className={`${item.icon} text-sm`} style={{ color: isActive ? accent : textMuted }} />
                    </div>
                    <span className="flex-1">{item.label}</span>
                    {item.badge && item.badge > 0 && (
                      <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full whitespace-nowrap"
                        style={item.badgeColor === "red" ? { backgroundColor: "#fef2f2", color: "var(--color-danger)" } : item.badgeColor === "amber" ? { backgroundColor: "#fffbeb", color: "#d97706" } : { backgroundColor: `${accent}15`, color: accent }}>
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}

              <div className="mt-3 mb-1 px-2">
                <p className="text-[9px] font-bold uppercase tracking-widest" style={{ color: textFaint }}>Personal</p>
              </div>
              {NAV.filter((n) => n.group === "personal").map((item) => {
                const isActive = activeTab === item.id;
                return (
                  <button key={item.id} onClick={() => setActiveTab(item.id)}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-semibold transition-all cursor-pointer text-left w-full whitespace-nowrap"
                    style={isActive ? { backgroundColor: `${accent}15`, color: accent, border: `1px solid ${accent}25` } : { color: textMuted, border: "1px solid transparent" }}
                    onMouseEnter={(e) => { if (!isActive) (e.currentTarget as HTMLElement).style.backgroundColor = `${accent}08`; }}
                    onMouseLeave={(e) => { if (!isActive) (e.currentTarget as HTMLElement).style.backgroundColor = "transparent"; }}>
                    <div className="w-5 h-5 flex items-center justify-center flex-shrink-0">
                      <i className={`${item.icon} text-sm`} style={{ color: isActive ? accent : textMuted }} />
                    </div>
                    <span className="flex-1">{item.label}</span>
                    {item.badge && item.badge > 0 && (
                      <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full whitespace-nowrap" style={{ backgroundColor: `${accent}15`, color: accent }}>
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}

              <div className="mt-3 mb-1 px-2">
                <p className="text-[9px] font-bold uppercase tracking-widest" style={{ color: textFaint }}>Resources</p>
              </div>
              {NAV.filter((n) => n.group === "resources").map((item) => {
                const isActive = activeTab === item.id;
                return (
                  <button key={item.id} onClick={() => setActiveTab(item.id)}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-semibold transition-all cursor-pointer text-left w-full whitespace-nowrap"
                    style={isActive ? { backgroundColor: `${accent}15`, color: accent, border: `1px solid ${accent}25` } : { color: textMuted, border: "1px solid transparent" }}
                    onMouseEnter={(e) => { if (!isActive) (e.currentTarget as HTMLElement).style.backgroundColor = `${accent}08`; }}
                    onMouseLeave={(e) => { if (!isActive) (e.currentTarget as HTMLElement).style.backgroundColor = "transparent"; }}>
                    <div className="w-5 h-5 flex items-center justify-center flex-shrink-0">
                      <i className={`${item.icon} text-sm`} style={{ color: isActive ? accent : textMuted }} />
                    </div>
                    <span className="flex-1">{item.label}</span>
                  </button>
                );
              })}

              <div className="mt-auto pt-4 px-2" style={{ borderTop: `1px solid ${border}` }}>
                <div className="flex items-center gap-2">
                  {profile?.avatar_url ? <img src={profile.avatar_url} alt="avatar" className="w-7 h-7 rounded-full object-cover flex-shrink-0" loading="lazy" /> : (
                    <div className="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0" style={{ backgroundColor: `${accent}20` }}>
                      <i className="ri-user-line text-xs" style={{ color: accent }} />
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold truncate" style={{ color: text }}>{profile?.display_name ?? user?.email?.split("@")[0]}</p>
                    <p className="text-[9px] font-bold" style={{ color: accent }}>Fact Checker</p>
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

            <div className="flex-1 min-w-0 p-6 overflow-y-auto" style={{ background: cardBg }}>
              <div className="mb-6 pb-4" style={{ borderBottom: `1px solid ${border}` }}>
                <p className="text-[10px] font-black uppercase tracking-widest mb-1" style={{ color: textFaint }}>FACT CHECK HUB</p>
                <h2 className="text-lg font-extrabold" style={{ color: text }}>{NAV.find((n) => n.id === activeTab)?.label ?? "Overview"}</h2>
              </div>
              {activeTab === "dashboard" && (
                <>
                  <RoleOnboarding accent={accent} border={border} text={text} textMuted={textMuted} textFaint={textFaint} cardBg={cardBg} sidebarBg={sidebarBg} />
                  {renderDashboard()}
                </>
              )}
              {activeTab === "queue" && (
                <div className="flex flex-col lg:flex-row gap-6">
                  <div className="flex-1 min-w-0"><FactCheckQueue {...sharedProps} filterMine={false} /></div>
                  <div className="lg:w-[300px] flex-shrink-0"><FactCheckQuickRef {...sharedProps} /></div>
                </div>
              )}
              {activeTab === "my_claims" && (
                <div className="flex flex-col lg:flex-row gap-6">
                  <div className="flex-1 min-w-0"><FactCheckQueue {...sharedProps} filterMine={true} /></div>
                  <div className="lg:w-[300px] flex-shrink-0"><FactCheckQuickRef {...sharedProps} /></div>
                </div>
              )}
              {activeTab === "calc_audit" && (
                <div className="flex flex-col lg:flex-row gap-6">
                  <div className="flex-1 min-w-0"><CalculatorAuditTab {...sharedProps} /></div>
                  <div className="lg:w-[300px] flex-shrink-0"><FactCheckQuickRef {...sharedProps} /></div>
                </div>
              )}
              {activeTab === "calc_workflow" && (
                <div className="flex flex-col lg:flex-row gap-6">
                  <div className="flex-1 min-w-0"><CalcWorkflowPanel {...sharedProps} /></div>
                  <div className="lg:w-[300px] flex-shrink-0"><FactCheckQuickRef {...sharedProps} /></div>
                </div>
              )}
              {activeTab === "source_library" && <SourceLibrary {...sharedProps} />}
              {activeTab === "history" && <FactCheckerHistory {...sharedProps} />}
              {activeTab === "inbox" && <UnifiedNotifications />}
              {activeTab === "verdict_history" && (
                <VerdictHistoryAllTab {...sharedProps} />
              )}
              {activeTab === "quick_ref" && <FactCheckQuickRef {...sharedProps} />}
            </div>
          </div>
        </div>
      </div>
      <ChatDrawer defaultChannel="fact-checkers" />
    </PageShell>
  );
}
