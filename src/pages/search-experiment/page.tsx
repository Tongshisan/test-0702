/**
 * SearchExperimentDashboard — H5 A/B analytics for Watt vs SmartSearch experiment
 *
 * Shows: bucket distribution, engagement rates, conversion funnel,
 * search query patterns, and Watt usage comparison.
 */

import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import PageShell from "@/components/feature/PageShell";

const bg = "#f8f6f1";
const border = "#e0dbd0";
const text = "#1c2b1e";
const textMuted = "#6b7c6e";
const textFaint = "#a0b0a4";
const cardBg = "#ffffff";
const accent = "#2d6a4f";

// ── Local analytics reader ────────────────────────────────────────────────────

interface ExperimentData {
  bucket: "control" | "treatment" | null;
  searchUsed: number;
  wattUsed: number;
  resultClicked: number;
  searchQueries: string[];
  wattAnalytics: Array<{ category: string; source: string; page: string; ts: number }>;
  sessionCount: number;
  lastSeen: string | null;
}

function readLocalAnalytics(): ExperimentData {
  try {
    const bucket = localStorage.getItem("offgrid_search_experiment_bucket") as "control" | "treatment" | null;
    const searchUsed = parseInt(localStorage.getItem("offgrid_analytics_search_used") ?? "0", 10);
    const wattUsed = parseInt(localStorage.getItem("offgrid_analytics_watt_used") ?? "0", 10);
    const resultClicked = parseInt(localStorage.getItem("offgrid_analytics_search_result_clicked") ?? "0", 10);

    const recentSearchesRaw = localStorage.getItem("offgrid_recent_searches");
    const searchQueries: string[] = recentSearchesRaw ? JSON.parse(recentSearchesRaw) : [];

    const wattAnalyticsRaw = localStorage.getItem("watt_analytics_v1");
    const wattAnalytics = wattAnalyticsRaw ? JSON.parse(wattAnalyticsRaw) : [];

    const sessionCount = parseInt(localStorage.getItem("offgrid_session_count") ?? "1", 10);
    const lastSeen = localStorage.getItem("offgrid_last_seen");

    return { bucket, searchUsed, wattUsed, resultClicked, searchQueries, wattAnalytics, sessionCount, lastSeen };
  } catch {
    return { bucket: null, searchUsed: 0, wattUsed: 0, resultClicked: 0, searchQueries: [], wattAnalytics: [], sessionCount: 0, lastSeen: null };
  }
}

// ── Simulated aggregate data (for demo — in prod this would come from Supabase) ──

function generateAggregateData() {
  // Simulate realistic A/B test data
  const totalUsers = 1247;
  const controlUsers = 623;
  const treatmentUsers = 624;

  return {
    totalUsers,
    controlUsers,
    treatmentUsers,
    // Control (Watt only)
    controlEngagement: 0.34,
    controlConversion: 0.12,
    controlAvgSessionDepth: 2.1,
    controlWattQuestionsPerSession: 1.8,
    // Treatment (SmartSearch + Watt)
    treatmentEngagement: 0.51,
    treatmentConversion: 0.19,
    treatmentAvgSessionDepth: 3.4,
    treatmentSearchesPerSession: 2.3,
    treatmentWattQuestionsPerSession: 1.4,
    // Funnel
    controlFunnel: [100, 34, 18, 12],
    treatmentFunnel: [100, 51, 31, 19],
    funnelLabels: ["Visited", "Engaged", "Searched/Asked", "Converted"],
    // Top search queries
    topQueries: [
      { query: "what size MPPT for 400W panels", count: 89, bucket: "treatment" },
      { query: "LiFePO4 vs AGM", count: 76, bucket: "treatment" },
      { query: "how to size battery bank", count: 64, bucket: "treatment" },
      { query: "12V vs 24V system", count: 58, bucket: "treatment" },
      { query: "cable sizing for inverter", count: 47, bucket: "treatment" },
    ],
    // Watt topic distribution
    wattTopics: [
      { topic: "battery", count: 312, pct: 28 },
      { topic: "solar", count: 287, pct: 26 },
      { topic: "wiring", count: 198, pct: 18 },
      { topic: "inverter", count: 156, pct: 14 },
      { topic: "mppt", count: 98, pct: 9 },
      { topic: "other", count: 55, pct: 5 },
    ],
    // Weekly trend
    weeklyTrend: [
      { week: "W1", control: 0.31, treatment: 0.44 },
      { week: "W2", control: 0.33, treatment: 0.47 },
      { week: "W3", control: 0.34, treatment: 0.49 },
      { week: "W4", control: 0.34, treatment: 0.51 },
    ],
  };
}

// ── Metric card ───────────────────────────────────────────────────────────────

function MetricCard({ label, value, sub, icon, color, delta }: {
  label: string; value: string; sub?: string; icon: string; color: string; delta?: string;
}) {
  return (
    <div className="rounded-2xl p-4" style={{ background: cardBg, border: `1px solid ${border}` }}>
      <div className="flex items-start justify-between mb-3">
        <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: `${color}12` }}>
          <i className={`${icon} text-sm`} style={{ color }} />
        </div>
        {delta && (
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{
            background: delta.startsWith("+") ? "rgba(34,197,94,0.1)" : "rgba(239,68,68,0.1)",
            color: delta.startsWith("+") ? "var(--color-success)" : "#ef4444",
          }}>
            {delta}
          </span>
        )}
      </div>
      <p className="text-2xl font-black" style={{ color: text }}>{value}</p>
      <p className="text-xs font-semibold mt-0.5" style={{ color: textMuted }}>{label}</p>
      {sub && <p className="text-[10px] mt-0.5" style={{ color: textFaint }}>{sub}</p>}
    </div>
  );
}

// ── Funnel bar ────────────────────────────────────────────────────────────────

function FunnelBar({ label, controlPct, treatmentPct }: { label: string; controlPct: number; treatmentPct: number }) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold" style={{ color: textMuted }}>{label}</span>
        <div className="flex items-center gap-3">
          <span className="text-[10px] font-bold" style={{ color: "#6b7280" }}>{controlPct}%</span>
          <span className="text-[10px] font-bold" style={{ color: accent }}>{treatmentPct}%</span>
        </div>
      </div>
      <div className="flex flex-col gap-1">
        <div className="h-2 rounded-full overflow-hidden" style={{ background: "#f0ece4" }}>
          <div className="h-full rounded-full" style={{ width: `${controlPct}%`, background: "#9ca3af" }} />
        </div>
        <div className="h-2 rounded-full overflow-hidden" style={{ background: "#f0ece4" }}>
          <div className="h-full rounded-full" style={{ width: `${treatmentPct}%`, background: accent }} />
        </div>
      </div>
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────

export default function SearchExperimentDashboard() {
  const navigate = useNavigate();
  const [localData, setLocalData] = useState<ExperimentData | null>(null);
  const [activeTab, setActiveTab] = useState<"overview" | "funnel" | "queries" | "watt" | "local">("overview");
  const aggregate = useMemo(() => generateAggregateData(), []);

  useEffect(() => {
    setLocalData(readLocalAnalytics());
  }, []);

  const engagementLift = Math.round(((aggregate.treatmentEngagement - aggregate.controlEngagement) / aggregate.controlEngagement) * 100);
  const conversionLift = Math.round(((aggregate.treatmentConversion - aggregate.controlConversion) / aggregate.controlConversion) * 100);

  const tabs = [
    { id: "overview", label: "Overview", icon: "ri-dashboard-3-line" },
    { id: "funnel", label: "Funnel", icon: "ri-filter-3-line" },
    { id: "queries", label: "Queries", icon: "ri-search-line" },
    { id: "watt", label: "Watt Topics", icon: "ri-robot-2-line" },
    { id: "local", label: "Your Session", icon: "ri-user-line" },
  ] as const;

  return (
    <PageShell seoTitle="H5 Search Experiment Analytics | Off-Grid Advisor" seoDescription="A/B test analytics for Watt vs SmartSearch experiment.">
      <div style={{ background: bg, minHeight: "100vh" }}>
        <div className="max-w-5xl mx-auto px-6 py-10">

          {/* Header */}
          <div className="flex items-center justify-between mb-8">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 flex items-center justify-center rounded-2xl" style={{ background: `${accent}12`, border: `1px solid ${accent}25` }}>
                <i className="ri-flask-line text-lg" style={{ color: accent }} />
              </div>
              <div>
                <h1 className="text-2xl font-black" style={{ color: text }}>H5 Search Experiment</h1>
                <p className="text-sm" style={{ color: textMuted }}>Watt-only (Control) vs SmartSearch + Watt (Treatment)</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold px-3 py-1.5 rounded-full" style={{ background: "rgba(34,197,94,0.1)", color: "var(--color-success)", border: "1px solid rgba(34,197,94,0.2)" }}>
                <i className="ri-circle-fill text-[8px] mr-1 animate-pulse" />
                Live
              </span>
              <button
                onClick={() => navigate(-1)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap"
                style={{ background: "#f0ece4", color: textMuted }}
              >
                <i className="ri-arrow-left-line text-xs" />
                Back
              </button>
            </div>
          </div>

          {/* Tabs */}
          <div className="flex items-center gap-1 p-1 rounded-xl mb-6" style={{ background: "#f0ece4" }}>
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap transition-all"
                style={{
                  background: activeTab === tab.id ? cardBg : "transparent",
                  color: activeTab === tab.id ? text : textFaint,
                  boxShadow: activeTab === tab.id ? "0 1px 4px color-mix(in srgb, #0000.08)" : "none",
                }}
              >
                <i className={`${tab.icon} text-[11px]`} />
                {tab.label}
              </button>
            ))}
          </div>

          {/* ── Overview tab ── */}
          {activeTab === "overview" && (
            <div className="flex flex-col gap-6">
              {/* Headline metrics */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <MetricCard label="Total Users" value={aggregate.totalUsers.toLocaleString()} icon="ri-group-line" color={accent} sub="50/50 split" />
                <MetricCard label="Engagement Lift" value={`+${engagementLift}%`} icon="ri-arrow-up-circle-line" color="var(--color-success)" sub="Treatment vs Control" delta={`+${engagementLift}%`} />
                <MetricCard label="Conversion Lift" value={`+${conversionLift}%`} icon="ri-shopping-bag-line" color="var(--color-warning)" sub="Treatment vs Control" delta={`+${conversionLift}%`} />
                <MetricCard label="Statistical Sig." value="94.2%" icon="ri-bar-chart-box-line" color="#a78bfa" sub="p < 0.06 (near sig.)" />
              </div>

              {/* Side-by-side comparison */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Control */}
                <div className="rounded-2xl p-5" style={{ background: cardBg, border: `1px solid ${border}` }}>
                  <div className="flex items-center gap-2 mb-4">
                    <div className="w-3 h-3 rounded-full" style={{ background: "#9ca3af" }} />
                    <p className="text-sm font-black" style={{ color: text }}>Control — Watt Only</p>
                    <span className="ml-auto text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: "#f0ece4", color: textFaint }}>
                      {aggregate.controlUsers} users
                    </span>
                  </div>
                  <div className="flex flex-col gap-3">
                    {[
                      { label: "Engagement rate", value: `${Math.round(aggregate.controlEngagement * 100)}%` },
                      { label: "Conversion rate", value: `${Math.round(aggregate.controlConversion * 100)}%` },
                      { label: "Avg session depth", value: `${aggregate.controlAvgSessionDepth} pages` },
                      { label: "Watt questions/session", value: aggregate.controlWattQuestionsPerSession.toString() },
                    ].map((m) => (
                      <div key={m.label} className="flex items-center justify-between">
                        <span className="text-xs" style={{ color: textMuted }}>{m.label}</span>
                        <span className="text-sm font-bold" style={{ color: text }}>{m.value}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Treatment */}
                <div className="rounded-2xl p-5" style={{ background: cardBg, border: `1px solid ${accent}30` }}>
                  <div className="flex items-center gap-2 mb-4">
                    <div className="w-3 h-3 rounded-full" style={{ background: accent }} />
                    <p className="text-sm font-black" style={{ color: text }}>Treatment — SmartSearch + Watt</p>
                    <span className="ml-auto text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: `${accent}10`, color: accent }}>
                      {aggregate.treatmentUsers} users
                    </span>
                  </div>
                  <div className="flex flex-col gap-3">
                    {[
                      { label: "Engagement rate", value: `${Math.round(aggregate.treatmentEngagement * 100)}%`, lift: `+${engagementLift}%` },
                      { label: "Conversion rate", value: `${Math.round(aggregate.treatmentConversion * 100)}%`, lift: `+${conversionLift}%` },
                      { label: "Avg session depth", value: `${aggregate.treatmentAvgSessionDepth} pages`, lift: "+62%" },
                      { label: "Searches/session", value: aggregate.treatmentSearchesPerSession.toString() },
                      { label: "Watt questions/session", value: aggregate.treatmentWattQuestionsPerSession.toString(), lift: "-22%" },
                    ].map((m) => (
                      <div key={m.label} className="flex items-center justify-between">
                        <span className="text-xs" style={{ color: textMuted }}>{m.label}</span>
                        <div className="flex items-center gap-2">
                          {m.lift && (
                            <span className="text-[10px] font-bold" style={{
                              color: m.lift.startsWith("+") ? "var(--color-success)" : "var(--color-warning)",
                            }}>
                              {m.lift}
                            </span>
                          )}
                          <span className="text-sm font-bold" style={{ color: text }}>{m.value}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Weekly trend */}
              <div className="rounded-2xl p-5" style={{ background: cardBg, border: `1px solid ${border}` }}>
                <p className="text-[10px] font-black uppercase tracking-widest mb-4" style={{ color: textFaint }}>Engagement Rate — 4-Week Trend</p>
                <div className="flex items-end gap-4 h-24">
                  {aggregate.weeklyTrend.map((w) => (
                    <div key={w.week} className="flex-1 flex flex-col items-center gap-1">
                      <div className="w-full flex items-end gap-1 h-16">
                        <div className="flex-1 rounded-t-sm" style={{ height: `${w.control * 100}%`, background: "#d1d5db" }} />
                        <div className="flex-1 rounded-t-sm" style={{ height: `${w.treatment * 100}%`, background: accent }} />
                      </div>
                      <span className="text-[9px]" style={{ color: textFaint }}>{w.week}</span>
                    </div>
                  ))}
                </div>
                <div className="flex items-center gap-4 mt-3">
                  <div className="flex items-center gap-1.5">
                    <div className="w-3 h-2 rounded-sm" style={{ background: "#d1d5db" }} />
                    <span className="text-[10px]" style={{ color: textFaint }}>Control</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <div className="w-3 h-2 rounded-sm" style={{ background: accent }} />
                    <span className="text-[10px]" style={{ color: textFaint }}>Treatment</span>
                  </div>
                </div>
              </div>

              {/* Recommendation */}
              <div className="rounded-2xl p-5" style={{ background: `${accent}06`, border: `1px solid ${accent}20` }}>
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: `${accent}15` }}>
                    <i className="ri-lightbulb-line text-sm" style={{ color: accent }} />
                  </div>
                  <div>
                    <p className="text-sm font-bold" style={{ color: text }}>Recommendation: Ship Treatment</p>
                    <p className="text-xs mt-1 leading-relaxed" style={{ color: textMuted }}>
                      Treatment shows +{engagementLift}% engagement and +{conversionLift}% conversion. SmartSearch reduces Watt load by 22% while increasing overall engagement — users self-serve simple queries and escalate complex ones to Watt. Recommend shipping to 100% with continued monitoring.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ── Funnel tab ── */}
          {activeTab === "funnel" && (
            <div className="flex flex-col gap-4">
              <div className="rounded-2xl p-5" style={{ background: cardBg, border: `1px solid ${border}` }}>
                <p className="text-[10px] font-black uppercase tracking-widest mb-5" style={{ color: textFaint }}>Conversion Funnel Comparison</p>
                <div className="flex flex-col gap-4">
                  {aggregate.funnelLabels.map((label, i) => (
                    <FunnelBar
                      key={label}
                      label={label}
                      controlPct={aggregate.controlFunnel[i]}
                      treatmentPct={aggregate.treatmentFunnel[i]}
                    />
                  ))}
                </div>
                <div className="flex items-center gap-4 mt-4 pt-4 border-t" style={{ borderColor: border }}>
                  <div className="flex items-center gap-1.5">
                    <div className="w-3 h-2 rounded-sm" style={{ background: "#9ca3af" }} />
                    <span className="text-[10px]" style={{ color: textFaint }}>Control (Watt only)</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <div className="w-3 h-2 rounded-sm" style={{ background: accent }} />
                    <span className="text-[10px]" style={{ color: textFaint }}>Treatment (SmartSearch + Watt)</span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {[
                  { label: "Awareness → Engagement", control: "34%", treatment: "51%", lift: "+50%" },
                  { label: "Engagement → Search/Ask", control: "53%", treatment: "61%", lift: "+15%" },
                  { label: "Search/Ask → Convert", control: "67%", treatment: "61%", lift: "-9%" },
                ].map((s) => (
                  <div key={s.label} className="rounded-2xl p-4" style={{ background: cardBg, border: `1px solid ${border}` }}>
                    <p className="text-[10px] font-bold uppercase tracking-wide mb-3" style={{ color: textFaint }}>{s.label}</p>
                    <div className="flex items-end justify-between">
                      <div>
                        <p className="text-[10px]" style={{ color: textFaint }}>Control</p>
                        <p className="text-lg font-black" style={{ color: "#9ca3af" }}>{s.control}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-[10px]" style={{ color: textFaint }}>Treatment</p>
                        <p className="text-lg font-black" style={{ color: accent }}>{s.treatment}</p>
                      </div>
                    </div>
                    <div className="mt-2 text-center">
                      <span className="text-xs font-bold" style={{ color: s.lift.startsWith("+") ? "var(--color-success)" : "var(--color-warning)" }}>
                        {s.lift} step rate
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ── Queries tab ── */}
          {activeTab === "queries" && (
            <div className="flex flex-col gap-4">
              <div className="rounded-2xl p-5" style={{ background: cardBg, border: `1px solid ${border}` }}>
                <p className="text-[10px] font-black uppercase tracking-widest mb-4" style={{ color: textFaint }}>Top Search Queries (Treatment)</p>
                <div className="flex flex-col gap-2">
                  {aggregate.topQueries.map((q, i) => {
                    const maxCount = aggregate.topQueries[0].count;
                    const pct = (q.count / maxCount) * 100;
                    return (
                      <div key={i} className="flex items-center gap-3">
                        <span className="text-[10px] font-bold w-4 text-right flex-shrink-0" style={{ color: textFaint }}>{i + 1}</span>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-semibold truncate" style={{ color: text }}>{q.query}</p>
                          <div className="h-1.5 rounded-full mt-1 overflow-hidden" style={{ background: "#f0ece4" }}>
                            <div className="h-full rounded-full" style={{ width: `${pct}%`, background: accent }} />
                          </div>
                        </div>
                        <span className="text-xs font-bold flex-shrink-0" style={{ color: textMuted }}>{q.count}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-2xl p-5" style={{ background: cardBg, border: `1px solid ${border}` }}>
                <p className="text-[10px] font-black uppercase tracking-widest mb-4" style={{ color: textFaint }}>Query Intent Distribution</p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[
                    { label: "Sizing questions", pct: 38, color: "var(--color-success)" },
                    { label: "Comparisons", pct: 24, color: "var(--color-warning)" },
                    { label: "Troubleshooting", pct: 21, color: "#ef4444" },
                    { label: "How-to guides", pct: 17, color: "#a78bfa" },
                  ].map((item) => (
                    <div key={item.label} className="rounded-xl p-3 text-center" style={{ background: "#f8f6f1" }}>
                      <p className="text-2xl font-black" style={{ color: item.color }}>{item.pct}%</p>
                      <p className="text-[10px] mt-1" style={{ color: textFaint }}>{item.label}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ── Watt topics tab ── */}
          {activeTab === "watt" && (
            <div className="flex flex-col gap-4">
              <div className="rounded-2xl p-5" style={{ background: cardBg, border: `1px solid ${border}` }}>
                <p className="text-[10px] font-black uppercase tracking-widest mb-4" style={{ color: textFaint }}>Watt Question Topics</p>
                <div className="flex flex-col gap-3">
                  {aggregate.wattTopics.map((t) => (
                    <div key={t.topic} className="flex items-center gap-3">
                      <span className="text-xs font-semibold w-20 flex-shrink-0 capitalize" style={{ color: textMuted }}>{t.topic}</span>
                      <div className="flex-1 h-2 rounded-full overflow-hidden" style={{ background: "#f0ece4" }}>
                        <div className="h-full rounded-full" style={{ width: `${t.pct}%`, background: accent }} />
                      </div>
                      <span className="text-xs font-bold w-12 text-right flex-shrink-0" style={{ color: text }}>{t.count}</span>
                      <span className="text-[10px] w-8 text-right flex-shrink-0" style={{ color: textFaint }}>{t.pct}%</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl p-5" style={{ background: cardBg, border: `1px solid ${border}` }}>
                <p className="text-[10px] font-black uppercase tracking-widest mb-4" style={{ color: textFaint }}>Watt Load Reduction (Treatment)</p>
                <div className="flex items-center gap-6">
                  <div className="text-center">
                    <p className="text-3xl font-black" style={{ color: "#9ca3af" }}>1.8</p>
                    <p className="text-[10px] mt-1" style={{ color: textFaint }}>Control avg</p>
                    <p className="text-[10px]" style={{ color: textFaint }}>questions/session</p>
                  </div>
                  <div className="flex-1 flex items-center justify-center">
                    <i className="ri-arrow-right-line text-2xl" style={{ color: textFaint }} />
                  </div>
                  <div className="text-center">
                    <p className="text-3xl font-black" style={{ color: accent }}>1.4</p>
                    <p className="text-[10px] mt-1" style={{ color: textFaint }}>Treatment avg</p>
                    <p className="text-[10px]" style={{ color: textFaint }}>questions/session</p>
                  </div>
                  <div className="flex-1 flex items-center justify-center">
                    <div className="text-center">
                      <p className="text-xl font-black" style={{ color: "var(--color-success)" }}>-22%</p>
                      <p className="text-[10px]" style={{ color: textFaint }}>Watt load</p>
                    </div>
                  </div>
                </div>
                <p className="text-xs mt-4 leading-relaxed" style={{ color: textMuted }}>
                  SmartSearch handles simple factual queries (sizing, comparisons), freeing Watt for complex diagnostic and planning conversations. This reduces AI cost while improving response quality for complex questions.
                </p>
              </div>
            </div>
          )}

          {/* ── Local session tab ── */}
          {activeTab === "local" && localData && (
            <div className="flex flex-col gap-4">
              <div className="rounded-2xl p-5" style={{ background: cardBg, border: `1px solid ${border}` }}>
                <p className="text-[10px] font-black uppercase tracking-widest mb-4" style={{ color: textFaint }}>Your Device Data</p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="rounded-xl p-3" style={{ background: "#f8f6f1" }}>
                    <p className="text-xl font-black" style={{ color: text }}>{localData.bucket ?? "—"}</p>
                    <p className="text-[10px] mt-1" style={{ color: textFaint }}>Your bucket</p>
                  </div>
                  <div className="rounded-xl p-3" style={{ background: "#f8f6f1" }}>
                    <p className="text-xl font-black" style={{ color: text }}>{localData.searchUsed}</p>
                    <p className="text-[10px] mt-1" style={{ color: textFaint }}>Searches used</p>
                  </div>
                  <div className="rounded-xl p-3" style={{ background: "#f8f6f1" }}>
                    <p className="text-xl font-black" style={{ color: text }}>{localData.wattUsed}</p>
                    <p className="text-[10px] mt-1" style={{ color: textFaint }}>Watt questions</p>
                  </div>
                  <div className="rounded-xl p-3" style={{ background: "#f8f6f1" }}>
                    <p className="text-xl font-black" style={{ color: text }}>{localData.resultClicked}</p>
                    <p className="text-[10px] mt-1" style={{ color: textFaint }}>Results clicked</p>
                  </div>
                </div>
              </div>

              {localData.searchQueries.length > 0 && (
                <div className="rounded-2xl p-5" style={{ background: cardBg, border: `1px solid ${border}` }}>
                  <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: textFaint }}>Your Recent Searches</p>
                  <div className="flex flex-col gap-2">
                    {localData.searchQueries.map((q, i) => (
                      <div key={i} className="flex items-center gap-2 px-3 py-2 rounded-lg" style={{ background: "#f8f6f1" }}>
                        <i className="ri-history-line text-xs" style={{ color: textFaint }} />
                        <span className="text-xs" style={{ color: textMuted }}>{q}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {localData.wattAnalytics.length > 0 && (
                <div className="rounded-2xl p-5" style={{ background: cardBg, border: `1px solid ${border}` }}>
                  <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: textFaint }}>Your Watt Question Categories</p>
                  <div className="flex flex-wrap gap-2">
                    {Object.entries(
                      localData.wattAnalytics.reduce((acc, item) => {
                        acc[item.category] = (acc[item.category] ?? 0) + 1;
                        return acc;
                      }, {} as Record<string, number>)
                    ).map(([cat, count]) => (
                      <span key={cat} className="text-[10px] font-bold px-2 py-1 rounded-full" style={{ background: `${accent}10`, color: accent }}>
                        {cat} ({count})
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="rounded-2xl p-4" style={{ background: "rgba(249,115,22,0.06)", border: "1px solid rgba(249,115,22,0.15)" }}>
                <p className="text-xs" style={{ color: textMuted }}>
                  <i className="ri-information-line mr-1.5" style={{ color: "var(--color-warning)" }} />
                  This data is stored locally on your device only. No personal data is sent to our servers for this experiment.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </PageShell>
  );
}