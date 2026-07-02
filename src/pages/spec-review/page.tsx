import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { hasModRole, supabase } from "@/lib/supabase";
import { usePalette } from "@/hooks/usePalette";
import { useTabPersistence } from "@/hooks/useTabPersistence";
import PageShell from "@/components/feature/PageShell";
import RoleDashboardMobileNav from "@/components/feature/RoleDashboardMobileNav";
import ChatDrawer from "@/components/feature/ChatDrawer";
import SpecTaskQueue from "./components/SpecTaskQueue";
import SpecLeaderboard from "./components/SpecLeaderboard";
import SpecReviewerHistory from "./components/SpecReviewerHistory";
import SpecReviewQuickRef from "./components/SpecReviewQuickRef";
import SpecCalcDataTab from "./components/SpecCalcDataTab";
import SpecPendingCorrections from "./components/SpecPendingCorrections";
import SpecVersionHistory from "./components/SpecVersionHistory";
import SpecApprovalWorkflow from "./components/SpecApprovalWorkflow";
import SpecContentLinks from "./components/SpecContentLinks";
import ProductSearch from "./components/ProductSearch";
import UnifiedNotifications from "@/components/feature/UnifiedNotifications";
import RoleOnboarding from "@/components/feature/RoleOnboarding";
import DarkModeToggle from "@/components/base/DarkModeToggle";
import ProductIntakeQueue from "./components/ProductIntakeQueue";

type SRTab = "dashboard" | "queue" | "my_tasks" | "staleness" | "corrections" | "leaderboard" | "history" | "inbox" | "quick_ref" | "calc_data" | "version_history" | "approvals" | "content_links" | "product_search" | "intake_queue";

// ── Queue Health Widget ───────────────────────────────────────────────────────
function SpecQueueHealth({ counts, accent, border, text, textMuted, textFaint, cardBg }: {
  counts: SRCounts; accent: string; border: string; text: string; textMuted: string; textFaint: string; cardBg: string;
}) {
  const [over7d, setOver7d] = useState<number | null>(null);
  useEffect(() => {
    const d7 = new Date(Date.now() - 7 * 86400000).toISOString();
    supabase.from("product_spec_reviews").select("id", { count: "exact", head: true }).eq("status", "pending").is("claimed_by", null).lte("created_at", d7)
      .then(({ count }) => setOver7d(count ?? 0));
  }, []);

  const items = [
    { label: "Tasks waiting 7+ days", count: over7d ?? 0, color: "#ef4444" },
    { label: "Pending corrections", count: counts.corrections, color: "#d97706" },
    { label: "Stale specs", count: counts.stale, color: "var(--color-warning)" },
  ];
  const hasIssues = items.some((i) => i.count > 0);

  return (
    <div className="rounded-xl p-4" style={{ background: hasIssues ? "#ef444406" : `${accent}04`, border: `1px solid ${hasIssues ? "#ef444425" : `${accent}15`}` }}>
      <div className="flex items-center gap-2 mb-3">
        <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: hasIssues ? "#ef444415" : `${accent}12` }}>
          <i className="ri-heart-pulse-line text-sm" style={{ color: hasIssues ? "#ef4444" : accent }} />
        </div>
        <p className="text-xs font-bold" style={{ color: text }}>Queue Health</p>
        <span className="text-[9px] px-1.5 py-0.5 rounded-full font-bold" style={{ background: hasIssues ? "#ef444415" : "#22c55e15", color: hasIssues ? "#ef4444" : "var(--color-success)" }}>
          {hasIssues ? "Needs attention" : "Healthy"}
        </span>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {items.map((item) => (
          <div key={item.label} className="flex items-center justify-between px-3 py-2 rounded-lg" style={{ background: item.count > 0 ? `${item.color}08` : `${textFaint}06`, border: `1px solid ${item.count > 0 ? `${item.color}25` : border}` }}>
            <span className="text-[10px]" style={{ color: item.count > 0 ? text : textFaint }}>{item.label}</span>
            <span className="text-[11px] font-black ml-2" style={{ color: item.count > 0 ? item.color : textFaint }}>{item.count}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

interface SRCounts { queue: number; myActive: number; stale: number; inbox: number; corrections: number; }

export default function SpecReviewPage() {
  const { user, profile, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const palette = usePalette();
  const [activeTab, setActiveTab] = useTabPersistence<SRTab>("spec-review", "dashboard", null);
  const [counts, setCounts] = useState<SRCounts>({ queue: 0, myActive: 0, stale: 0, inbox: 0 });

  const isAdmin = profile?.role === "admin";
  const isSR = hasModRole(profile, "spec_reviewer") || isAdmin;

  useEffect(() => {
    if (authLoading) return;
    if (!user || !isSR) navigate("/", { replace: true });
  }, [authLoading, user, isSR, navigate]);

  const fetchCounts = useCallback(async () => {
    if (!user) return;
    const cutoff = new Date();
    cutoff.setMonth(cutoff.getMonth() - 12);
    const [qRes, myRes, staleRes, inboxRes, corrRes] = await Promise.all([
      supabase.from("product_spec_reviews").select("id", { count: "exact", head: true }).eq("status", "pending").is("claimed_by", null),
      supabase.from("product_spec_reviews").select("id", { count: "exact", head: true }).eq("claimed_by", user.id).eq("status", "pending"),
      supabase.from("product_spec_reviews").select("id", { count: "exact", head: true }).eq("status", "confirmed").lt("last_reviewed_at", cutoff.toISOString()),
      supabase.from("community_notifications").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("is_read", false),
      supabase.from("spec_pending_corrections").select("id", { count: "exact", head: true }).eq("status", "awaiting_second"),
    ]);
    setCounts({ queue: qRes.count ?? 0, myActive: myRes.count ?? 0, stale: staleRes.count ?? 0, inbox: inboxRes.count ?? 0, corrections: corrRes.count ?? 0 });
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

  const NAV: { id: SRTab; label: string; icon: string; badge?: number; badgeColor?: string; group?: string }[] = [
    { id: "dashboard", label: "Overview", icon: "ri-dashboard-line" },
    { id: "queue", label: "Task Queue", icon: "ri-list-check-3", badge: counts.queue || undefined, badgeColor: "amber", group: "work" },
    { id: "my_tasks", label: "My Active Tasks", icon: "ri-hand-coin-line", badge: counts.myActive || undefined, badgeColor: "accent", group: "work" },
    { id: "staleness", label: "Stale Specs", icon: "ri-time-line", badge: counts.stale || undefined, badgeColor: "red", group: "work" },
    { id: "corrections", label: "Pending Corrections", icon: "ri-git-pull-request-line", badge: counts.corrections || undefined, badgeColor: "amber", group: "work" },
    { id: "approvals", label: "Approvals", icon: "ri-shield-check-line", group: "work" },
    { id: "intake_queue", label: "Product Intake", icon: "ri-inbox-archive-line", group: "work" },
    { id: "leaderboard", label: "Leaderboard", icon: "ri-trophy-line", group: "overview" },
    { id: "history", label: "My History", icon: "ri-history-line", group: "personal" },
    { id: "version_history", label: "Version History", icon: "ri-git-branch-line", group: "personal" },
    { id: "content_links", label: "Content Links", icon: "ri-links-line", group: "personal" },
    { id: "inbox", label: "Inbox", icon: "ri-inbox-line", badge: counts.inbox || undefined, badgeColor: "accent", group: "personal" },
    { id: "product_search", label: "Product Search", icon: "ri-search-2-line", group: "work" },
    { id: "quick_ref", label: "Quick Reference", icon: "ri-search-eye-line", group: "resources" },
  ];

  const sharedProps = { accent, border, text, textMuted, textFaint, cardBg, sidebarBg };

  const renderDashboard = () => (
    <div className="flex flex-col lg:flex-row gap-6">
      <div className="flex-1 flex flex-col gap-6">
        {/* Queue Health */}
        <SpecQueueHealth counts={counts} accent={accent} border={border} text={text} textMuted={textMuted} textFaint={textFaint} cardBg={cardBg} />
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: "Available tasks", value: counts.queue, icon: "ri-list-check-3", color: "var(--color-warning)", click: () => setActiveTab("queue") },
            { label: "My active claims", value: counts.myActive, icon: "ri-hand-coin-line", color: accent, click: () => setActiveTab("my_tasks") },
            { label: "Stale specs", value: counts.stale, icon: "ri-time-line", color: "#ef4444", click: () => setActiveTab("staleness") },
            { label: "Pending corrections", value: counts.corrections, icon: "ri-git-pull-request-line", color: "#d97706", click: () => setActiveTab("corrections") },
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
          <p className="text-sm font-bold mb-4" style={{ color: text }}>How Product Spec Review Works</p>
          <div className="flex flex-col gap-3">
            {[
              { icon: "ri-list-check-3", title: "Pick a micro-task", desc: "Each task is a single field on a single product — e.g. 'Verify the capacity (Ah) for the Renogy 100Ah battery.' Takes 2–5 minutes." },
              { icon: "ri-external-link-line", title: "Check the manufacturer source", desc: "Open the product manual or spec page. We show you the URL if we have it. Always verify from the official source." },
              { icon: "ri-check-line", title: "Confirm, correct, or escalate", desc: "If the value is right, confirm it. If it's wrong, submit the correct value. If you're unsure, escalate to a Fact Checker." },
              { icon: "ri-trophy-line", title: "Build your accuracy score", desc: "Your reviews are tracked. High accuracy = higher trust weighting on future reviews. Gold standard tasks check your accuracy." },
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

        <div className="rounded-2xl p-5" style={{ background: `${accent}06`, border: `1px solid ${accent}15` }}>
          <div className="flex items-start gap-3">
            <i className="ri-information-line text-base flex-shrink-0 mt-0.5" style={{ color: accent }} />
            <div>
              <p className="text-xs font-bold mb-1" style={{ color: text }}>Your role vs Fact Checkers</p>
              <p className="text-xs leading-relaxed" style={{ color: textMuted }}>
                You handle <strong>product spec accuracy</strong> — checking numbers against datasheets. Fact Checkers handle <strong>knowledge base accuracy, calculator math, and AI responses</strong>.
                If you find something that needs deeper technical judgment, use the <strong>Escalate to Fact Checker</strong> button.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Reference panel — always visible on dashboard */}
      <div className="lg:w-[340px] flex-shrink-0">
        <SpecReviewQuickRef {...sharedProps} />
      </div>
    </div>
  );

  if (authLoading) return <div className="min-h-screen flex items-center justify-center" style={{ background: bg }}><div className="w-6 h-6 border-2 rounded-full animate-spin" style={{ borderColor: `${accent}30`, borderTopColor: accent }} /></div>;
  if (!user || !isSR) return null;

  return (
    <PageShell seoTitle="Specs Hub | DIY Off-Grid Advisor" seoDescription="Product spec review hub for spec reviewers.">
      <div className="pt-[72px]">
        <div style={{ borderBottom: `1px solid ${border}`, background: `linear-gradient(to bottom, ${cardBg}, ${bg})` }}>
          <div className="max-w-[1400px] mx-auto px-6 py-8">
            <div className="flex items-start justify-between gap-4 flex-wrap">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-8 h-8 flex items-center justify-center rounded-xl" style={{ backgroundColor: `${accent}15`, border: `1px solid ${accent}25` }}>
                    <i className="ri-database-2-line text-sm" style={{ color: accent }} />
                  </div>
                  <span className="text-[10px] font-black uppercase tracking-widest" style={{ color: `${accent}90` }}>Specs Hub</span>
                </div>
                <h1 className="text-2xl font-black mb-1" style={{ color: text }}>Specs Hub</h1>
                <p className="text-sm" style={{ color: textMuted }}>Verify product specifications · Micro-task based · 1000s of products</p>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                {counts.queue > 0 && (
                  <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-[color-mix(in_srgb,var(--color-warning)_10%,transparent)] border border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]">
                    <div className="w-2 h-2 rounded-full bg-[var(--color-warning)] animate-pulse" />
                    <span className="text-xs font-bold text-[var(--color-warning)]">{counts.queue} tasks waiting</span>
                  </div>
                )}
                <div className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap" style={{ border: `1px solid ${accent}`, color: accent, background: `${accent}10` }}>
                  <i className="ri-database-2-line text-xs" />Specs Hub
                  <i className="ri-check-line text-[10px]" />
                </div>
                {(hasModRole(profile, "fact_checker") || isAdmin) && (
                  <button onClick={() => navigate("/admin/fact-check")} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap" style={{ border: `1px solid ${border}`, color: textMuted, background: cardBg }} onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = accent; (e.currentTarget as HTMLElement).style.color = accent; }} onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = border; (e.currentTarget as HTMLElement).style.color = textMuted; }}>
                    <i className="ri-microscope-line text-xs" />Fact Check Hub
                  </button>
                )}
                {(hasModRole(profile, "tester") || isAdmin) && (
                  <button onClick={() => navigate("/admin/testing")} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap" style={{ border: `1px solid ${border}`, color: textMuted, background: cardBg }} onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = accent; (e.currentTarget as HTMLElement).style.color = accent; }} onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = border; (e.currentTarget as HTMLElement).style.color = textMuted; }}>
                    <i className="ri-test-tube-line text-xs" />Testing Hub
                  </button>
                )}
                {(hasModRole(profile, "mod_community") || isAdmin) && (
                  <button onClick={() => navigate("/moderation")} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap" style={{ border: `1px solid ${border}`, color: textMuted, background: cardBg }} onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = accent; (e.currentTarget as HTMLElement).style.color = accent; }} onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = border; (e.currentTarget as HTMLElement).style.color = textMuted; }}>
                    <i className="ri-heart-pulse-line text-xs" />Advocate Hub
                  </button>
                )}
                {isAdmin && (
                  <button onClick={() => navigate("/admin")} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap" style={{ border: `1px solid ${border}`, color: textMuted, background: cardBg }} onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = accent; (e.currentTarget as HTMLElement).style.color = accent; }} onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = border; (e.currentTarget as HTMLElement).style.color = textMuted; }}>
                    <i className="ri-shield-user-line text-xs" />Admin
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        <RoleDashboardMobileNav
          items={NAV.map((n) => ({ id: n.id, label: n.label, icon: n.icon, badge: n.badge, badgeColor: n.badgeColor as "red" | "amber" | "accent" | undefined }))}
          activeTab={activeTab} onSwitch={(t) => setActiveTab(t as SRTab)}
          accent={accent} border={border} text={text} textMuted={textMuted}
        />

        <div className="max-w-[1400px] mx-auto px-4 md:px-6 py-6 md:py-8">
          <div className="flex gap-0 min-h-[600px] rounded-2xl overflow-hidden" style={{ border: `1px solid ${border}` }}>
            <aside className="hidden md:flex w-[210px] flex-shrink-0 flex-col py-4 px-2.5 gap-0.5" style={{ background: sidebarBg, borderRight: `1px solid ${border}` }}>
              <div className="flex items-center gap-2 px-2 mb-3">
                <div className="w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0" style={{ backgroundColor: `${accent}15`, border: `1px solid ${accent}25` }}>
                  <i className="ri-database-2-line text-xs" style={{ color: accent }} />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold truncate" style={{ color: text }}>Specs Hub</p>
                  {counts.queue > 0 && <p className="text-[9px] font-bold text-[var(--color-warning)]">{counts.queue} tasks</p>}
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
                    <div className="w-5 h-5 flex items-center justify-center flex-shrink-0"><i className={`${item.icon} text-sm`} style={{ color: isActive ? accent : textMuted }} /></div>
                    <span className="flex-1">{item.label}</span>
                  </button>
                );
              })}

              {(["work", "overview", "personal"] as const).map((grp) => {
                const items = NAV.filter((n) => n.group === grp);
                if (!items.length) return null;
                const labels: Record<string, string> = { work: "My Work", overview: "Overview", personal: "Personal" };
                return (
                  <div key={grp}>
                    <div className="mt-3 mb-1 px-2"><p className="text-[9px] font-bold uppercase tracking-widest" style={{ color: textFaint }}>{labels[grp]}</p></div>
                    {items.map((item) => {
                      const isActive = activeTab === item.id;
                      return (
                        <button key={item.id} onClick={() => setActiveTab(item.id)}
                          className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-semibold transition-all cursor-pointer text-left w-full whitespace-nowrap"
                          style={isActive ? { backgroundColor: `${accent}15`, color: accent, border: `1px solid ${accent}25` } : { color: textMuted, border: "1px solid transparent" }}
                          onMouseEnter={(e) => { if (!isActive) (e.currentTarget as HTMLElement).style.backgroundColor = `${accent}08`; }}
                          onMouseLeave={(e) => { if (!isActive) (e.currentTarget as HTMLElement).style.backgroundColor = "transparent"; }}>
                          <div className="w-5 h-5 flex items-center justify-center flex-shrink-0"><i className={`${item.icon} text-sm`} style={{ color: isActive ? accent : textMuted }} /></div>
                          <span className="flex-1">{item.label}</span>
                          {item.badge && item.badge > 0 && (
                            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full whitespace-nowrap"
                              style={item.badgeColor === "red" ? { backgroundColor: "#fef2f2", color: "#ef4444" } : item.badgeColor === "amber" ? { backgroundColor: "#fffbeb", color: "#d97706" } : { backgroundColor: `${accent}15`, color: accent }}>
                              {item.badge}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                );
              })}

              {/* Resources group */}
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
                    <div className="w-5 h-5 flex items-center justify-center flex-shrink-0"><i className={`${item.icon} text-sm`} style={{ color: isActive ? accent : textMuted }} /></div>
                    <span className="flex-1">{item.label}</span>
                  </button>
                );
              })}

              <div className="mt-auto pt-4 px-2" style={{ borderTop: `1px solid ${border}` }}>
                <div className="flex items-center gap-2">
                  {profile?.avatar_url ? <img src={profile.avatar_url} alt="avatar" className="w-7 h-7 rounded-full object-cover flex-shrink-0" /> : (
                    <div className="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0" style={{ backgroundColor: `${accent}20` }}>
                      <i className="ri-user-line text-xs" style={{ color: accent }} />
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold truncate" style={{ color: text }}>{profile?.display_name ?? user?.email?.split("@")[0]}</p>
                    <p className="text-[9px] font-bold" style={{ color: accent }}>Spec Reviewer</p>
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
                <p className="text-[10px] font-black uppercase tracking-widest mb-1" style={{ color: textFaint }}>SPECS HUB</p>
                <h2 className="text-lg font-extrabold" style={{ color: text }}>{NAV.find((n) => n.id === activeTab)?.label ?? "Overview"}</h2>
              </div>
              {activeTab === "dashboard" && renderDashboard()}
              {activeTab === "queue" && (
                <div className="flex flex-col lg:flex-row gap-6">
                  <div className="flex-1 min-w-0"><SpecTaskQueue {...sharedProps} staleness={false} /></div>
                  <div className="lg:w-[300px] flex-shrink-0"><SpecReviewQuickRef {...sharedProps} /></div>
                </div>
              )}
              {activeTab === "my_tasks" && (
                <div className="flex flex-col lg:flex-row gap-6">
                  <div className="flex-1 min-w-0"><SpecTaskQueue {...sharedProps} staleness={false} filterMine={true} /></div>
                  <div className="lg:w-[300px] flex-shrink-0"><SpecReviewQuickRef {...sharedProps} /></div>
                </div>
              )}
              {activeTab === "staleness" && (
                <div className="flex flex-col lg:flex-row gap-6">
                  <div className="flex-1 min-w-0"><SpecTaskQueue {...sharedProps} staleness={true} /></div>
                  <div className="lg:w-[300px] flex-shrink-0"><SpecReviewQuickRef {...sharedProps} /></div>
                </div>
              )}
              {activeTab === "leaderboard" && <SpecLeaderboard {...sharedProps} />}
              {activeTab === "history" && <SpecReviewerHistory {...sharedProps} />}
              {activeTab === "inbox" && <UnifiedNotifications />}
              {activeTab === "quick_ref" && <SpecReviewQuickRef {...sharedProps} />}
              {activeTab === "corrections" && <SpecPendingCorrections {...sharedProps} />}
              {activeTab === "version_history" && <SpecVersionHistory accent={accent} border={border} text={text} textMuted={textMuted} textFaint={textFaint} cardBg={cardBg} sidebarBg={sidebarBg} />}
              {activeTab === "approvals" && <SpecApprovalWorkflow accent={accent} border={border} text={text} textMuted={textMuted} textFaint={textFaint} cardBg={cardBg} sidebarBg={sidebarBg} />}
              {activeTab === "content_links" && <SpecContentLinks accent={accent} border={border} text={text} textMuted={textMuted} textFaint={textFaint} cardBg={cardBg} sidebarBg={sidebarBg} />}
              {activeTab === "product_search" && <ProductSearch accent={accent} border={border} text={text} textMuted={textMuted} textFaint={textFaint} cardBg={cardBg} sidebarBg={sidebarBg} />}
              {activeTab === "intake_queue" && (
                <div className="flex flex-col lg:flex-row gap-6">
                  <div className="flex-1 min-w-0">
                    <ProductIntakeQueue {...sharedProps} />
                  </div>
                  <div className="lg:w-[300px] flex-shrink-0">
                    <SpecReviewQuickRef {...sharedProps} />
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
      <ChatDrawer defaultChannel="spec-reviewers" />
    </PageShell>
  );
}
