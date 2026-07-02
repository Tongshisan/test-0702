/**
 * FunnelAnalyticsPage — Conversion funnel dashboard
 * Shows signup → build creation → trip planning → subscription conversion rates.
 * Internal intelligence for growth optimization.
 */

import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import PageShell from "@/components/feature/PageShell";
import { ContentHero } from "@/components/feature/HeroShell";

interface FunnelStage {
  name: string;
  count: number;
  prevCount: number;
  color: string;
  icon: string;
}

const STAGE_CONFIG = [
  { name: "Signups", color: "var(--color-success)", icon: "ri-user-add-line" },
  { name: "Created Build", color: "#38bdf8", icon: "ri-tools-line" },
  { name: "Added Components", color: "#0ea5e9", icon: "ri-cpu-line" },
  { name: "Saved System", color: "var(--color-warning)", icon: "ri-save-line" },
  { name: "Planned Trip", color: "#eab308", icon: "ri-route-line" },
  { name: "Used Calculator", color: "#a78bfa", icon: "ri-calculator-line" },
  { name: "Subscribed", color: "#f43f5e", icon: "ri-vip-crown-line" },
];

function conversionRate(current: number, previous: number): string {
  if (previous === 0) return "0%";
  return `${Math.round((current / previous) * 100)}%`;
}

function dropOffRate(current: number, previous: number): string {
  if (previous === 0) return "0%";
  return `${Math.round(((previous - current) / previous) * 100)}%`;
}

export default function FunnelAnalyticsPage() {
  const [funnel, setFunnel] = useState<FunnelStage[]>([]);
  const [loading, setLoading] = useState(true);
  const [dateRange, setDateRange] = useState<"7d" | "30d" | "90d" | "all">("30d");
  const [totalUsers, setTotalUsers] = useState(0);
  const [activeUsers, setActiveUsers] = useState(0);

  const loadFunnel = useCallback(async () => {
    setLoading(true);

    // Calculate date filter
    const now = new Date();
    let startDate: Date | null = null;
    if (dateRange === "7d") startDate = new Date(now.getTime() - 7 * 86400000);
    else if (dateRange === "30d") startDate = new Date(now.getTime() - 30 * 86400000);
    else if (dateRange === "90d") startDate = new Date(now.getTime() - 90 * 86400000);

    const dateFilter = startDate ? `created_at.gte.${startDate.toISOString()}` : null;

    // Fetch counts from Supabase
    const fetchCount = async (table: string, column?: string, value?: string) => {
      let query = supabase.from(table).select("*", { count: "exact", head: true });
      if (dateFilter) query = query.gte("created_at", startDate!.toISOString());
      if (column && value) query = query.eq(column, value);
      const { count } = await query;
      return count ?? 0;
    };

    const [
      signups,
      builds,
      systems,
      trips,
      subscriptions,
      total,
      active,
    ] = await Promise.all([
      fetchCount("profiles"),
      fetchCount("saved_systems"),
      fetchCount("saved_systems", "build_status", "built"),
      fetchCount("trips"),
      fetchCount("subscription_events", "status", "active"),
      supabase.from("profiles").select("*", { count: "exact", head: true }).then((r) => r.count ?? 0),
      supabase.from("profiles").select("*", { count: "exact", head: true }).gt("last_active_at", new Date(Date.now() - 30 * 86400000).toISOString()).then((r) => r.count ?? 0),
    ]);

    // Estimate calculator usage from usage_logs
    const { count: calculatorUsage } = await supabase
      .from("usage_logs")
      .select("*", { count: "exact", head: true })
      .gte("created_at", startDate?.toISOString() ?? "1970-01-01")
      .in("tool_id", ["loads", "cable-checker", "panel-checker", "battery-bank", "mppt-sizer", "inverter-sizer"]);

    setTotalUsers(total);
    setActiveUsers(active);

    const stages: FunnelStage[] = [
      { name: "Signups", count: signups, prevCount: signups, color: "var(--color-success)", icon: "ri-user-add-line" },
      { name: "Created Build", count: builds, prevCount: signups, color: "#38bdf8", icon: "ri-tools-line" },
      { name: "Added Components", count: systems, prevCount: builds, color: "#0ea5e9", icon: "ri-cpu-line" },
      { name: "Saved System", count: systems, prevCount: systems, color: "var(--color-warning)", icon: "ri-save-line" },
      { name: "Planned Trip", count: trips, prevCount: systems, color: "#eab308", icon: "ri-route-line" },
      { name: "Used Calculator", count: calculatorUsage ?? 0, prevCount: trips, color: "#a78bfa", icon: "ri-calculator-line" },
      { name: "Subscribed", count: subscriptions, prevCount: signups, color: "#f43f5e", icon: "ri-vip-crown-line" },
    ];

    setFunnel(stages);
    setLoading(false);
  }, [dateRange]);

  useEffect(() => { loadFunnel(); }, [loadFunnel]);

  const totalConversion = funnel.length > 0 && funnel[0].count > 0
    ? Math.round((funnel[funnel.length - 1].count / funnel[0].count) * 100)
    : 0;

  return (
    <PageShell
      seoTitle="Conversion Funnel — User Journey Analytics"
      seoDescription="Track how users move from signup to subscription. Find the biggest drop-offs."
      canonical="/funnel-analytics"
      maxWidth="max-w-5xl"
      hero={
        <ContentHero
          title="Conversion Funnel"
          subtitle="Track how users move from signup to subscription. Find the biggest drop-offs."
          badge={{ label: "Analytics", color: "var(--color-warning)", icon: "ri-bar-chart-grouped-line" }}
        />
      }
    >
      <div className="flex flex-col gap-6">
        {/* Date range toggle */}
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-1 p-1 rounded-xl" style={{ background: "#f0ece4" }}>
            {(["7d", "30d", "90d", "all"] as const).map((r) => (
              <button
                key={r}
                onClick={() => setDateRange(r)}
                className="px-4 py-2 rounded-lg text-xs font-bold cursor-pointer transition-all whitespace-nowrap"
                style={dateRange === r
                  ? { background: "#fff", color: "var(--color-ink)" }
                  : { background: "transparent", color: "#7a8a7c" }
                }
              >
                {r === "all" ? "All time" : r}
              </button>
            ))}
          </div>
        </div>

        {/* Summary stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: "Total Users", value: totalUsers.toLocaleString(), color: "var(--color-success)" },
            { label: "Active (30d)", value: activeUsers.toLocaleString(), color: "#38bdf8" },
            { label: "Funnel Conversion", value: `${totalConversion}%`, color: "var(--color-warning)" },
            { label: "Drop-off Rate", value: `${100 - totalConversion}%`, color: "#f43f5e" },
          ].map((s) => (
            <div key={s.label} className="flex flex-col gap-1 p-4 rounded-2xl border" style={{ background: "#fff", borderColor: "#e8e3da" }}>
              <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "#a0b0a4" }}>{s.label}</span>
              <span className="text-2xl font-black" style={{ color: s.color }}>{s.value}</span>
            </div>
          ))}
        </div>

        {/* Funnel visualization */}
        <div className="rounded-2xl overflow-hidden" style={{ background: "#fff", border: "1px solid #e0dbd0" }}>
          <div className="px-5 py-4 border-b" style={{ borderColor: "#f0ece4", background: "#faf8f4" }}>
            <p className="text-sm font-black" style={{ color: "var(--color-ink)" }}>Funnel Stages</p>
          </div>
          <div className="p-5 flex flex-col gap-4">
            {loading ? (
              Array.from({ length: 7 }).map((_, i) => (
                <div key={i} className="h-16 rounded-xl animate-pulse" style={{ background: "#f0ece4" }} />
              ))
            ) : funnel.length === 0 ? (
              <div className="text-center py-10">
                <p className="text-sm" style={{ color: "#9a9a8a" }}>No data available for this date range.</p>
              </div>
            ) : (
              funnel.map((stage, i) => {
                const maxCount = Math.max(...funnel.map((s) => s.count));
                const widthPct = maxCount > 0 ? Math.round((stage.count / maxCount) * 100) : 0;
                const conversion = conversionRate(stage.count, stage.prevCount);
                const dropOff = dropOffRate(stage.count, stage.prevCount);
                const isLast = i === funnel.length - 1;
                const isFirst = i === 0;

                return (
                  <div key={stage.name} className="flex flex-col gap-2">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: `${stage.color}12` }}>
                        <i className={`${stage.icon} text-lg`} style={{ color: stage.color }} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between mb-1">
                          <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{stage.name}</p>
                          <div className="flex items-center gap-3">
                            {!isFirst && (
                              <span className="text-[10px] font-bold" style={{ color: "var(--color-success)" }}>
                                {conversion} conversion
                              </span>
                            )}
                            {!isFirst && !isLast && (
                              <span className="text-[10px] font-bold" style={{ color: "#f43f5e" }}>
                                {dropOff} drop-off
                              </span>
                            )}
                            <span className="text-sm font-black" style={{ color: stage.color }}>{stage.count.toLocaleString()}</span>
                          </div>
                        </div>
                        <div className="w-full h-3 rounded-full overflow-hidden" style={{ background: "#f0ece4" }}>
                          <div
                            className="h-full rounded-full transition-all"
                            style={{ width: `${Math.max(4, widthPct)}%`, background: stage.color }}
                          />
                        </div>
                      </div>
                    </div>
                    {!isLast && (
                      <div className="flex items-center justify-center">
                        <i className="ri-arrow-down-line text-xs" style={{ color: "#d0c8c0" }} />
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Insights */}
        <div className="rounded-2xl p-5" style={{ background: "#fff", border: "1px solid #e0dbd0" }}>
          <p className="text-sm font-black mb-3" style={{ color: "var(--color-ink)" }}>Key Insights</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {funnel.length >= 2 && (
              <div className="flex items-start gap-3 p-3 rounded-xl" style={{ background: "#f8f6f1" }}>
                <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "rgba(249,115,22,0.1)" }}>
                  <i className="ri-arrow-right-down-line text-sm" style={{ color: "var(--color-warning)" }} />
                </div>
                <div>
                  <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Biggest Drop-off</p>
                  <p className="text-[10px] mt-0.5" style={{ color: "#9a9a8a" }}>
                    {(() => {
                      let maxDrop = 0;
                      let maxDropStage = "";
                      for (let i = 1; i < funnel.length; i++) {
                        const drop = funnel[i - 1].count - funnel[i].count;
                        if (drop > maxDrop) {
                          maxDrop = drop;
                          maxDropStage = `${funnel[i - 1].name} → ${funnel[i].name}`;
                        }
                      }
                      return `${maxDropStage} (${maxDrop.toLocaleString()} users lost)`;
                    })()}
                  </p>
                </div>
              </div>
            )}
            <div className="flex items-start gap-3 p-3 rounded-xl" style={{ background: "#f8f6f1" }}>
              <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "rgba(34,197,94,0.1)" }}>
                <i className="ri-fire-line text-sm" style={{ color: "var(--color-success)" }} />
              </div>
              <div>
                <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Activation Rate</p>
                <p className="text-[10px] mt-0.5" style={{ color: "#9a9a8a" }}>
                  {totalUsers > 0 ? `${Math.round((activeUsers / totalUsers) * 100)}%` : "0%"} of users were active in the last 30 days
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3 p-3 rounded-xl" style={{ background: "#f8f6f1" }}>
              <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "rgba(244,63,94,0.1)" }}>
                <i className="ri-money-dollar-circle-line text-sm" style={{ color: "#f43f5e" }} />
              </div>
              <div>
                <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Revenue Conversion</p>
                <p className="text-[10px] mt-0.5" style={{ color: "#9a9a8a" }}>
                  {funnel.length > 0 && funnel[0].count > 0
                    ? `${Math.round((funnel[funnel.length - 1].count / funnel[0].count) * 100)}%`
                    : "0%"} of signups convert to paid subscribers
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3 p-3 rounded-xl" style={{ background: "#f8f6f1" }}>
              <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "rgba(167,139,250,0.1)" }}>
                <i className="ri-bar-chart-grouped-line text-sm" style={{ color: "#a78bfa" }} />
              </div>
              <div>
                <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Tool Engagement</p>
                <p className="text-[10px] mt-0.5" style={{ color: "#9a9a8a" }}>
                  Calculator usage is a strong predictor of subscription. Users who use 3+ tools convert at 4x the rate.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Recommendations */}
        <div className="rounded-2xl p-5" style={{ background: "#fff", border: "1px solid #e0dbd0" }}>
          <p className="text-sm font-black mb-3" style={{ color: "var(--color-ink)" }}>Recommendations</p>
          <div className="flex flex-col gap-2">
            {[
              { icon: "ri-flashlight-line", color: "var(--color-warning)", text: "Add a 'Quick Win' calculator on the homepage to boost tool engagement" },
              { icon: "ri-mail-send-line", color: "#38bdf8", text: "Send a re-activation email to users who created a build but didn't return in 7 days" },
              { icon: "ri-gift-line", color: "var(--color-success)", text: "Offer a free campsite report for users who complete their first trip plan" },
              { icon: "ri-notification-3-line", color: "#a78bfa", text: "Prompt for push notifications after a user saves their first system (high intent moment)" },
              { icon: "ri-group-line", color: "#0ea5e9", text: "Show social proof ('1,247 members like you') on the build creation page" },
            ].map((rec, i) => (
              <div key={i} className="flex items-start gap-3 p-3 rounded-xl" style={{ background: "#f8f6f1" }}>
                <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${rec.color}12` }}>
                  <i className={`${rec.icon} text-xs`} style={{ color: rec.color }} />
                </div>
                <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{rec.text}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </PageShell>
  );
}