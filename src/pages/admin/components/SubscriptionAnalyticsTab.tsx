/**
 * SubscriptionAnalyticsTab
 * MRR, ARR, churn, new subs, net revenue retention, cohort view, referral attribution
 */
import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { usePalette } from "@/hooks/usePalette";
import { formatDate } from "./users/types";

interface SubStats {
  totalActive: number;
  totalPaid: number;
  totalFounding: number;
  newThisMonth: number;
  canceledThisMonth: number;
  pastDue: number;
  paused: number;
  trialing: number;
  byTier: Record<string, number>;
  churnRate: number;
  netGrowth: number;
}

interface ReferralStats {
  totalReferrers: number;
  totalConverted: number;
  conversionRate: number;
  topReferrers: { id: string; display_name: string | null; email: string; count: number }[];
}

interface ReactivationUser {
  id: string;
  email: string;
  display_name: string | null;
  stripe_subscription_status: string | null;
  stripe_subscription_tier: string | null;
  last_sign_in_at: string | null;
  cancellation_reason: string | null;
  created_at: string;
}

const TIER_META: Record<string, { label: string; color: string; bg: string }> = {
  vanlifer:  { label: "Vanlifer",  color: "var(--color-success)", bg: "var(--color-success-10)" },
  traveller: { label: "Traveller", color: "#f59e0b", bg: "rgba(245,158,11,0.08)" },
  builder:   { label: "Builder",   color: "#0ea5e9", bg: "rgba(14,165,233,0.08)" },
  scout:     { label: "Scout",     color: "var(--color-ink-muted)", bg: "rgba(107,124,110,0.06)" },
};

const STATUS_META: Record<string, { label: string; color: string; bg: string }> = {
  active:   { label: "Active",   color: "var(--color-success)", bg: "var(--color-success-10)" },
  trialing: { label: "Trialing", color: "#0ea5e9", bg: "rgba(14,165,233,0.08)" },
  past_due: { label: "Past Due", color: "var(--color-danger)", bg: "var(--color-danger-10)" },
  canceled: { label: "Canceled", color: "var(--color-ink-muted)", bg: "rgba(107,124,110,0.06)" },
  paused:   { label: "Paused",   color: "#d97706", bg: "rgba(217,119,6,0.08)" },
};

function StatCard({ label, value, sub, color, icon }: { label: string; value: string | number; sub?: string; color: string; icon: string }) {
  return (
    <div className="rounded-xl p-4 flex flex-col gap-1" style={{ background: `${color}06`, border: `1px solid ${color}20` }}>
      <div className="flex items-center gap-2 mb-1">
        <div className="w-6 h-6 flex items-center justify-center rounded-lg" style={{ background: `${color}12` }}>
          <i className={`${icon} text-[10px]`} style={{ color }} />
        </div>
        <span className="text-[10px] font-black uppercase tracking-widest" style={{ color: `${color}90` }}>{label}</span>
      </div>
      <span className="text-2xl font-black" style={{ color }}>{value}</span>
      {sub && <span className="text-[10px]" style={{ color: `${color}70` }}>{sub}</span>}
    </div>
  );
}

export default function SubscriptionAnalyticsTab() {
  const palette = usePalette();
  const accent = palette.learn;
  const border = "var(--color-border)";
  const text = "var(--color-ink)";
  const textMuted = "var(--color-ink-muted)";
  const textFaint = "var(--color-ink-faint)";
  const sidebarBg = "var(--color-surface-muted)";

  const [stats, setStats] = useState<SubStats | null>(null);
  const [referralStats, setReferralStats] = useState<ReferralStats | null>(null);
  const [reactivation, setReactivation] = useState<ReactivationUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeSection, setActiveSection] = useState<"overview" | "cohort" | "referrals" | "reactivation">("overview");
  const [exportingReactivation, setExportingReactivation] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
    const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1).toISOString();

    const [allProfiles, newSubs, canceledSubs, referralData, reactivationData] = await Promise.all([
      supabase.from("profiles").select("stripe_subscription_status, stripe_subscription_tier, is_founding_member, created_at"),
      supabase.from("profiles").select("id").gte("created_at", monthStart).not("stripe_subscription_status", "is", null).neq("stripe_subscription_status", ""),
      supabase.from("profiles").select("id").gte("updated_at", monthStart).eq("stripe_subscription_status", "canceled"),
      supabase.from("referral_conversions").select("referrer_id, referred_id, converted_at"),
      supabase.from("profiles")
        .select("id, email, display_name, stripe_subscription_status, stripe_subscription_tier, last_sign_in_at, cancellation_reason, created_at")
        .eq("stripe_subscription_status", "canceled")
        .lt("last_sign_in_at", new Date(Date.now() - 30 * 86400000).toISOString())
        .order("last_sign_in_at", { ascending: false })
        .limit(50),
    ]);

    const profiles = (allProfiles.data ?? []) as {
      stripe_subscription_status: string | null;
      stripe_subscription_tier: string | null;
      is_founding_member: boolean | null;
      created_at: string;
    }[];

    const active = profiles.filter((p) => p.stripe_subscription_status === "active" || p.stripe_subscription_status === "trialing");
    const byTier: Record<string, number> = {};
    active.forEach((p) => {
      const t = p.stripe_subscription_tier ?? "builder";
      byTier[t] = (byTier[t] ?? 0) + 1;
    });

    const totalActive = active.length;
    const totalPaid = profiles.filter((p) => p.stripe_subscription_status === "active").length;
    const totalFounding = profiles.filter((p) => p.is_founding_member).length;
    const pastDue = profiles.filter((p) => p.stripe_subscription_status === "past_due").length;
    const paused = profiles.filter((p) => p.stripe_subscription_status === "paused").length;
    const trialing = profiles.filter((p) => p.stripe_subscription_status === "trialing").length;
    const newThisMonth = newSubs.count ?? 0;
    const canceledThisMonth = canceledSubs.count ?? 0;
    const churnRate = totalActive > 0 ? Math.round((canceledThisMonth / totalActive) * 100 * 10) / 10 : 0;
    const netGrowth = newThisMonth - canceledThisMonth;

    setStats({ totalActive, totalPaid, totalFounding, newThisMonth, canceledThisMonth, pastDue, paused, trialing, byTier, churnRate, netGrowth });

    // Referral stats
    const conversions = (referralData.data ?? []) as { referrer_id: string | null; referred_id: string | null; converted_at: string | null }[];
    const referrerIds = [...new Set(conversions.map((c) => c.referrer_id).filter(Boolean))] as string[];
    let topReferrers: { id: string; display_name: string | null; email: string; count: number }[] = [];
    if (referrerIds.length > 0) {
      const { data: referrerProfiles } = await supabase.from("profiles").select("id, display_name, email").in("id", referrerIds);
      const countMap: Record<string, number> = {};
      conversions.forEach((c) => { if (c.referrer_id) countMap[c.referrer_id] = (countMap[c.referrer_id] ?? 0) + 1; });
      topReferrers = (referrerProfiles ?? []).map((p) => ({
        id: p.id as string,
        display_name: p.display_name as string | null,
        email: p.email as string,
        count: countMap[p.id as string] ?? 0,
      })).sort((a, b) => b.count - a.count).slice(0, 10);
    }
    const converted = conversions.filter((c) => c.converted_at).length;
    setReferralStats({
      totalReferrers: referrerIds.length,
      totalConverted: converted,
      conversionRate: conversions.length > 0 ? Math.round((converted / conversions.length) * 100) : 0,
      topReferrers,
    });

    setReactivation((reactivationData.data ?? []) as ReactivationUser[]);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const exportReactivation = () => {
    setExportingReactivation(true);
    const headers = ["Name", "Email", "Tier", "Last Active", "Cancellation Reason", "Joined"];
    const rows = reactivation.map((u) => [
      u.display_name ?? "",
      u.email,
      u.stripe_subscription_tier ?? "unknown",
      u.last_sign_in_at ? new Date(u.last_sign_in_at).toLocaleDateString() : "Never",
      u.cancellation_reason ?? "",
      new Date(u.created_at).toLocaleDateString(),
    ]);
    const csv = [headers, ...rows].map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `reactivation-list-${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setExportingReactivation(false);
  };

  const SECTIONS = [
    { id: "overview", label: "Overview", icon: "ri-bar-chart-2-line" },
    { id: "referrals", label: "Referrals", icon: "ri-user-add-line" },
    { id: "reactivation", label: "Win-Back List", icon: "ri-refresh-line" },
    { id: "cohort", label: "Cohort", icon: "ri-calendar-line" },
  ] as const;

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-6 h-6 border-2 rounded-full animate-spin" style={{ borderColor: `${accent}30`, borderTopColor: accent }} />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Section nav */}
      <div className="flex gap-1 flex-wrap">
        {SECTIONS.map((s) => (
          <button key={s.id} onClick={() => setActiveSection(s.id)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer whitespace-nowrap"
            style={activeSection === s.id
              ? { background: `${accent}12`, color: accent, border: `1px solid ${accent}30` }
              : { border: `1px solid ${border}`, color: textMuted }}>
            <i className={`${s.icon} text-[10px]`} />{s.label}
          </button>
        ))}
        <button onClick={load} className="ml-auto flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border cursor-pointer whitespace-nowrap" style={{ border: `1px solid ${border}`, color: textMuted }}>
          <i className="ri-refresh-line text-[10px]" />Refresh
        </button>
      </div>

      {/* ── OVERVIEW ── */}
      {activeSection === "overview" && stats && (
        <div className="flex flex-col gap-5">
          {/* Key metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            <StatCard label="Active Paid" value={stats.totalPaid} color="var(--color-success)" icon="ri-vip-diamond-line" sub="active subscriptions" />
            <StatCard label="Founding" value={stats.totalFounding} color="#b45309" icon="ri-vip-crown-line" sub="locked for life" />
            <StatCard label="New This Month" value={stats.newThisMonth} color={accent} icon="ri-user-add-line" sub="new subscribers" />
            <StatCard label="Churned" value={stats.canceledThisMonth} color="var(--color-danger)" icon="ri-user-unfollow-line" sub="canceled this month" />
            <StatCard label="Net Growth" value={stats.netGrowth >= 0 ? `+${stats.netGrowth}` : stats.netGrowth} color={stats.netGrowth >= 0 ? "var(--color-success)" : "var(--color-danger)"} icon="ri-arrow-up-line" sub="this month" />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <StatCard label="Churn Rate" value={`${stats.churnRate}%`} color={stats.churnRate > 5 ? "var(--color-danger)" : stats.churnRate > 2 ? "var(--color-warning)" : "var(--color-success)"} icon="ri-heart-pulse-line" sub="monthly" />
            <StatCard label="Past Due" value={stats.pastDue} color="var(--color-danger)" icon="ri-error-warning-line" sub="need attention" />
            <StatCard label="Trialing" value={stats.trialing} color="#0ea5e9" icon="ri-time-line" sub="in trial" />
            <StatCard label="Paused" value={stats.paused} color="#d97706" icon="ri-pause-circle-line" sub="paused subs" />
          </div>

          {/* By tier */}
          <div className="rounded-xl p-4" style={{ background: "color-mix(in srgb, #000 2%, transparent)", border: `1px solid ${border}` }}>
            <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: textFaint }}>Active Subscribers by Tier</p>
            <div className="flex flex-col gap-2">
              {Object.entries(stats.byTier).sort((a, b) => b[1] - a[1]).map(([tier, count]) => {
                const m = TIER_META[tier] ?? { label: tier, color: accent, bg: `${accent}08` };
                const pct = stats.totalActive > 0 ? Math.round((count / stats.totalActive) * 100) : 0;
                return (
                  <div key={tier} className="flex items-center gap-3">
                    <span className="text-[10px] font-bold w-20 flex-shrink-0 capitalize" style={{ color: m.color }}>{m.label}</span>
                    <div className="flex-1 h-2 rounded-full overflow-hidden" style={{ background: `${m.color}15` }}>
                      <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: m.color }} />
                    </div>
                    <span className="text-[10px] font-black w-8 text-right flex-shrink-0" style={{ color: m.color }}>{count}</span>
                    <span className="text-[9px] w-8 flex-shrink-0" style={{ color: textFaint }}>{pct}%</span>
                  </div>
                );
              })}
              {Object.keys(stats.byTier).length === 0 && (
                <p className="text-xs" style={{ color: textFaint }}>No active paid subscribers yet</p>
              )}
            </div>
          </div>

          {/* Status breakdown */}
          <div className="rounded-xl p-4" style={{ background: "color-mix(in srgb, #000 2%, transparent)", border: `1px solid ${border}` }}>
            <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: textFaint }}>Subscription Status Breakdown</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {Object.entries(STATUS_META).map(([status, m]) => {
                const count = status === "active" ? stats.totalPaid
                  : status === "trialing" ? stats.trialing
                  : status === "past_due" ? stats.pastDue
                  : status === "paused" ? stats.paused
                  : stats.canceledThisMonth;
                return (
                  <div key={status} className="flex items-center gap-2 px-3 py-2 rounded-lg" style={{ background: m.bg, border: `1px solid ${m.color}20` }}>
                    <span className="text-lg font-black" style={{ color: m.color }}>{count}</span>
                    <span className="text-[10px] font-semibold" style={{ color: m.color }}>{m.label}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Past due warning */}
          {stats.pastDue > 0 && (
            <div className="flex items-start gap-3 px-4 py-3 rounded-xl" style={{ background: "rgba(220,38,38,0.06)", border: "1px solid rgba(220,38,38,0.2)" }}>
              <i className="ri-error-warning-line text-[var(--color-danger)] text-sm flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-bold text-[var(--color-danger)]">{stats.pastDue} users are past due</p>
                <p className="text-[10px] text-[var(--color-danger)] mt-0.5">These users have failed payments. After 7 days past due, access should be downgraded to Scout. Review in the Users tab.</p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── REFERRALS ── */}
      {activeSection === "referrals" && referralStats && (
        <div className="flex flex-col gap-5">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <StatCard label="Total Referrers" value={referralStats.totalReferrers} color={accent} icon="ri-user-add-line" sub="users who shared" />
            <StatCard label="Converted" value={referralStats.totalConverted} color="var(--color-success)" icon="ri-checkbox-circle-line" sub="referred → paid" />
            <StatCard label="Conversion Rate" value={`${referralStats.conversionRate}%`} color="#f59e0b" icon="ri-percent-line" sub="referral → paid" />
          </div>

          {referralStats.topReferrers.length > 0 ? (
            <div className="rounded-xl overflow-hidden" style={{ border: `1px solid ${border}` }}>
              <div className="px-4 py-3" style={{ background: sidebarBg, borderBottom: `1px solid ${border}` }}>
                <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: textFaint }}>Top Referrers</p>
              </div>
              <table className="w-full text-left">
                <thead>
                  <tr style={{ borderBottom: `1px solid ${border}`, background: sidebarBg }}>
                    <th className="px-4 py-2.5 text-[10px] font-black uppercase tracking-widest" style={{ color: textFaint }}>User</th>
                    <th className="px-4 py-2.5 text-[10px] font-black uppercase tracking-widest" style={{ color: textFaint }}>Referrals</th>
                    <th className="px-4 py-2.5 text-[10px] font-black uppercase tracking-widest" style={{ color: textFaint }}>Converted</th>
                  </tr>
                </thead>
                <tbody>
                  {referralStats.topReferrers.map((r, i) => (
                    <tr key={r.id} style={{ borderBottom: `1px solid ${border}`, background: i % 2 === 0 ? "white" : "color-mix(in srgb, #000 1%, transparent)" }}>
                      <td className="px-4 py-3">
                        <p className="text-xs font-semibold" style={{ color: text }}>{r.display_name || r.email.split("@")[0]}</p>
                        <p className="text-[10px]" style={{ color: textFaint }}>{r.email}</p>
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-sm font-black" style={{ color: accent }}>{r.count}</span>
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full" style={{ background: "var(--color-success-10)", color: "var(--color-success)" }}>
                          {r.count} referred
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="flex flex-col items-center py-12 text-center rounded-xl" style={{ background: "color-mix(in srgb, #000 2%, transparent)", border: `1px dashed ${border}` }}>
              <i className="ri-user-add-line text-3xl mb-3" style={{ color: textFaint }} />
              <p className="text-sm font-semibold" style={{ color: textMuted }}>No referral conversions yet</p>
              <p className="text-xs mt-1" style={{ color: textFaint }}>Referrals will appear here once users share their links and others sign up</p>
            </div>
          )}
        </div>
      )}

      {/* ── WIN-BACK LIST ── */}
      {activeSection === "reactivation" && (
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div>
              <p className="text-sm font-bold" style={{ color: text }}>Win-Back Campaign List</p>
              <p className="text-xs mt-0.5" style={{ color: textMuted }}>Canceled users inactive for 30+ days — prime targets for re-engagement</p>
            </div>
            <button onClick={exportReactivation} disabled={exportingReactivation || reactivation.length === 0}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap disabled:opacity-50"
              style={{ background: `${accent}10`, color: accent, border: `1px solid ${accent}25` }}>
              <i className="ri-file-excel-line text-xs" />Export CSV ({reactivation.length})
            </button>
          </div>

          {reactivation.length === 0 ? (
            <div className="flex flex-col items-center py-12 text-center rounded-xl" style={{ background: "rgba(22,163,74,0.04)", border: "1px dashed rgba(22,163,74,0.2)" }}>
              <i className="ri-heart-pulse-line text-3xl mb-3" style={{ color: "var(--color-success)" }} />
              <p className="text-sm font-semibold" style={{ color: "var(--color-success)" }}>No churned users to win back</p>
              <p className="text-xs mt-1" style={{ color: textFaint }}>Great retention!</p>
            </div>
          ) : (
            <div className="rounded-xl overflow-hidden" style={{ border: `1px solid ${border}` }}>
              <table className="w-full text-left">
                <thead>
                  <tr style={{ borderBottom: `1px solid ${border}`, background: sidebarBg }}>
                    <th className="px-4 py-2.5 text-[10px] font-black uppercase tracking-widest" style={{ color: textFaint }}>User</th>
                    <th className="px-4 py-2.5 text-[10px] font-black uppercase tracking-widest hidden sm:table-cell" style={{ color: textFaint }}>Was On</th>
                    <th className="px-4 py-2.5 text-[10px] font-black uppercase tracking-widest hidden md:table-cell" style={{ color: textFaint }}>Last Active</th>
                    <th className="px-4 py-2.5 text-[10px] font-black uppercase tracking-widest hidden lg:table-cell" style={{ color: textFaint }}>Reason</th>
                  </tr>
                </thead>
                <tbody>
                  {reactivation.map((u, i) => {
                    const tierM = TIER_META[u.stripe_subscription_tier ?? ""] ?? TIER_META.scout;
                    return (
                      <tr key={u.id} style={{ borderBottom: `1px solid ${border}`, background: i % 2 === 0 ? "white" : "color-mix(in srgb, #000 1%, transparent)" }}>
                        <td className="px-4 py-3">
                          <p className="text-xs font-semibold" style={{ color: text }}>{u.display_name || u.email.split("@")[0]}</p>
                          <p className="text-[10px]" style={{ color: textFaint }}>{u.email}</p>
                        </td>
                        <td className="px-4 py-3 hidden sm:table-cell">
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full capitalize" style={{ background: tierM.bg, color: tierM.color }}>
                            {u.stripe_subscription_tier ?? "unknown"}
                          </span>
                        </td>
                        <td className="px-4 py-3 hidden md:table-cell">
                          <span className="text-xs" style={{ color: textMuted }}>
                            {u.last_sign_in_at ? new Date(u.last_sign_in_at).toLocaleDateString() : "Never"}
                          </span>
                        </td>
                        <td className="px-4 py-3 hidden lg:table-cell">
                          <span className="text-[10px]" style={{ color: textFaint }}>{u.cancellation_reason ?? "—"}</span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <div className="px-4 py-2.5" style={{ borderTop: `1px solid ${border}`, background: sidebarBg }}>
                <p className="text-[10px]" style={{ color: textFaint }}>{reactivation.length} users eligible for win-back campaign</p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── COHORT ── */}
      {activeSection === "cohort" && (
        <div className="flex flex-col items-center py-16 text-center rounded-xl" style={{ background: "color-mix(in srgb, #000 2%, transparent)", border: `1px dashed ${border}` }}>
          <i className="ri-calendar-line text-3xl mb-3" style={{ color: textFaint }} />
          <p className="text-sm font-semibold" style={{ color: textMuted }}>Cohort analysis</p>
          <p className="text-xs mt-1 max-w-xs" style={{ color: textFaint }}>
            Cohort retention data will populate once you have 3+ months of subscription history. Check back after launch.
          </p>
        </div>
      )}
    </div>
  );
}
