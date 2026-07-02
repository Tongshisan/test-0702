import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { usePalette } from "@/hooks/usePalette";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";

type TestStatus = "untested" | "in_testing" | "passed" | "failed" | "needs_retest";

interface FeatureWithTests {
  id: string;
  label: string;
  category: string;
  status: string;
  test_status: TestStatus;
  test_case_count: number;
  test_pass_count: number;
  last_tested_at: string | null;
}

interface TrendPoint {
  passed: number;
  total: number;
  date: string;
}

const TEST_STATUS_CONFIG: Record<TestStatus, { label: string; color: string; bgClass: string; borderClass: string; icon: string }> = {
  untested: { label: "Untested", color: "#a0b0a4", bgClass: "bg-gray-100", borderClass: "border-gray-200", icon: "ri-circle-line" },
  in_testing: { label: "In Testing", color: "#eab308", bgClass: "bg-[color-mix(in_srgb,var(--color-warning)_5%,transparent)]", borderClass: "border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]", icon: "ri-loader-3-line" },
  passed: { label: "Passed", color: "var(--color-success)", bgClass: "bg-[color-mix(in_srgb,var(--color-success)_5%,transparent)]", borderClass: "border-[color-mix(in_srgb,var(--color-success)_20%,transparent)]", icon: "ri-check-double-line" },
  failed: { label: "Failed", color: "#ef4444", bgClass: "bg-[color-mix(in_srgb,var(--color-danger)_5%,transparent)]", borderClass: "border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]", icon: "ri-close-circle-line" },
  needs_retest: { label: "Needs Retest", color: "#a78bfa", bgClass: "bg-[var(--color-accent)]/8", borderClass: "border-[var(--color-accent)]/20", icon: "ri-refresh-line" },
};

function daysSince(iso: string | null): string {
  if (!iso) return "Never";
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  return `${days}d ago`;
}

function TrendSparkline({ points }: { points: TrendPoint[] }) {
  if (points.length < 2) return null;
  const chartData = points.map((p) => ({
    date: p.date.slice(5), // MM-DD
    rate: p.total > 0 ? Math.round((p.passed / p.total) * 100) : 0,
  }));
  const latest = chartData[chartData.length - 1]?.rate ?? 0;
  const lineColor = latest >= 80 ? "var(--color-success)" : latest >= 50 ? "#eab308" : "#ef4444";
  return (
    <div className="w-20 h-8 flex-shrink-0">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={chartData} margin={{ top: 2, right: 2, bottom: 2, left: 2 }}>
          <Line type="monotone" dataKey="rate" stroke={lineColor} strokeWidth={1.5} dot={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

function FeatureHistoryModal({ feature, trendData, onClose, accent, border, text, textMuted, textFaint }: {
  feature: FeatureWithTests;
  trendData: TrendPoint[];
  onClose: () => void;
  accent: string; border: string; text: string; textMuted: string; textFaint: string;
}) {
  const chartData = trendData.map((p) => ({
    date: new Date(p.date).toLocaleDateString("en-AU", { day: "numeric", month: "short" }),
    rate: p.total > 0 ? Math.round((p.passed / p.total) * 100) : 0,
    passed: p.passed,
    total: p.total,
  }));
  const latest = chartData[chartData.length - 1]?.rate ?? 0;
  const lineColor = latest >= 80 ? "var(--color-success)" : latest >= 50 ? "#eab308" : "#ef4444";

  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center p-4" style={{ background: "color-mix(in srgb, #0000.4)" }} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="w-full max-w-lg rounded-2xl overflow-hidden" style={{ background: "#fff", border: `1px solid ${border}` }}>
        <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: `1px solid ${border}`, background: "#f2ede6" }}>
          <div>
            <p className="text-sm font-bold" style={{ color: text }}>{feature.label} — Pass Rate History</p>
            <p className="text-[10px] mt-0.5" style={{ color: textFaint }}>Last {chartData.length} test rounds</p>
          </div>
          <button onClick={onClose} className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer" style={{ color: textMuted }}>
            <i className="ri-close-line" />
          </button>
        </div>
        <div className="p-5">
          {chartData.length < 2 ? (
            <p className="text-sm text-center py-8" style={{ color: textFaint }}>Not enough data yet — needs at least 2 test rounds</p>
          ) : (
            <>
              <div className="flex items-center justify-between mb-4">
                <span className="text-2xl font-black" style={{ color: lineColor }}>{latest}%</span>
                <span className="text-xs" style={{ color: textFaint }}>current pass rate</span>
              </div>
              <div style={{ height: 160 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData} margin={{ top: 5, right: 10, bottom: 5, left: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={border} />
                    <XAxis dataKey="date" tick={{ fontSize: 9, fill: textFaint }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 9, fill: textFaint }} tickFormatter={(v) => `${v}%`} />
                    <Tooltip formatter={(val: number) => [`${val}%`, "Pass rate"]} contentStyle={{ fontSize: 11, borderColor: border }} />
                    <Line type="monotone" dataKey="rate" stroke={lineColor} strokeWidth={2} dot={{ fill: lineColor, r: 3 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default function FeatureTestStatus() {
  const palette = usePalette();
  const [features, setFeatures] = useState<FeatureWithTests[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<TestStatus | "all">("all");
  const [trendData, setTrendData] = useState<Record<string, TrendPoint[]>>({});
  const [historyFeature, setHistoryFeature] = useState<FeatureWithTests | null>(null);

  const accent = palette.learn;
  const border = "#e0dbd0";
  const text = "#1c2b1e";
  const textMuted = "#6b7c6e";
  const textFaint = "#a0b0a4";
  const cardBg = "#ffffff";
  const sidebarBg = "#f2ede6";

  const fetchFeatures = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from("feature_status")
      .select("id, label, category, status, test_status, test_case_count, test_pass_count, last_tested_at")
      .order("category", { ascending: true })
      .order("label", { ascending: true });
    if (data) setFeatures(data as FeatureWithTests[]);
    setLoading(false);
  }, []);

  // Fetch trend data: group test_result_history by feature_id and day
  const fetchTrends = useCallback(async () => {
    const { data } = await supabase
      .from("test_result_history")
      .select("test_case_id, result, created_at")
      .order("created_at", { ascending: true });
    if (!data) return;

    // We need to join with test_cases to get feature_id
    const { data: tcData } = await supabase
      .from("test_cases")
      .select("id, feature_id");
    if (!tcData) return;

    const tcFeatureMap: Record<string, string> = {};
    (tcData as { id: string; feature_id: string }[]).forEach((tc) => {
      tcFeatureMap[tc.id] = tc.feature_id;
    });

    // Group by feature_id → day → pass/total
    const featureDayMap: Record<string, Record<string, { passed: number; total: number }>> = {};
    (data as { test_case_id: string; result: string; created_at: string }[]).forEach((h) => {
      const featureId = tcFeatureMap[h.test_case_id];
      if (!featureId) return;
      const day = h.created_at.slice(0, 10);
      if (!featureDayMap[featureId]) featureDayMap[featureId] = {};
      if (!featureDayMap[featureId][day]) featureDayMap[featureId][day] = { passed: 0, total: 0 };
      featureDayMap[featureId][day].total++;
      if (h.result === "passed" || h.result === "first_pass") featureDayMap[featureId][day].passed++;
    });

    const result: Record<string, TrendPoint[]> = {};
    Object.entries(featureDayMap).forEach(([fid, days]) => {
      result[fid] = Object.entries(days)
        .sort(([a], [b]) => a.localeCompare(b))
        .slice(-7)
        .map(([date, pts]) => ({ date, ...pts }));
    });
    setTrendData(result);
  }, []);

  useEffect(() => { fetchFeatures(); fetchTrends(); }, [fetchFeatures, fetchTrends]);

  const filtered = features.filter((f) => filterStatus === "all" || f.test_status === filterStatus);
  const grouped = filtered.reduce<Record<string, FeatureWithTests[]>>((acc, f) => {
    if (!acc[f.category]) acc[f.category] = [];
    acc[f.category].push(f);
    return acc;
  }, {});

  const counts = {
    untested: features.filter((f) => f.test_status === "untested").length,
    in_testing: features.filter((f) => f.test_status === "in_testing").length,
    passed: features.filter((f) => f.test_status === "passed").length,
    failed: features.filter((f) => f.test_status === "failed").length,
    needs_retest: features.filter((f) => f.test_status === "needs_retest").length,
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h2 className="text-lg font-extrabold" style={{ color: text }}>Feature Test Status</h2>
          <p className="text-xs mt-0.5" style={{ color: textMuted }}>
            Test coverage across all platform features — updated automatically as test cases are completed
          </p>
        </div>
        <button
          onClick={fetchFeatures}
          disabled={loading}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap disabled:opacity-50"
          style={{ border: `1px solid ${border}`, color: textMuted, background: cardBg }}
        >
          <i className={`ri-refresh-line text-xs ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {/* Summary pills */}
      <div className="flex flex-wrap gap-2">
        {([
          { id: "all" as const, label: "All Features", count: features.length },
          { id: "failed" as const, label: "Failed", count: counts.failed },
          { id: "needs_retest" as const, label: "Needs Retest", count: counts.needs_retest },
          { id: "untested" as const, label: "Untested", count: counts.untested },
          { id: "in_testing" as const, label: "In Testing", count: counts.in_testing },
          { id: "passed" as const, label: "Passed", count: counts.passed },
        ]).map((f) => {
          const cfg = f.id === "all" ? null : TEST_STATUS_CONFIG[f.id];
          const isActive = filterStatus === f.id;
          return (
            <button
              key={f.id}
              onClick={() => setFilterStatus(f.id)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold border transition-all cursor-pointer whitespace-nowrap"
              style={isActive
                ? { background: cfg ? `${cfg.color}15` : `${accent}15`, borderColor: cfg ? `${cfg.color}30` : `${accent}30`, color: cfg ? cfg.color : accent }
                : { background: "transparent", borderColor: border, color: textFaint }}
            >
              {cfg && <i className={`${cfg.icon} text-[10px]`} />}
              {f.label}
              <span className="ml-0.5 px-1.5 py-0.5 rounded-full text-[9px] font-black" style={{ background: isActive ? "color-mix(in srgb, #0000.08)" : "#f2ede6", color: textMuted }}>
                {f.count}
              </span>
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16">
          <div className="w-6 h-6 border-2 rounded-full animate-spin" style={{ borderColor: `${accent}30`, borderTopColor: accent }} />
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {Object.entries(grouped).map(([category, items]) => (
            <div key={category} className="rounded-xl overflow-hidden" style={{ border: `1px solid ${border}`, background: cardBg }}>
              <div className="flex items-center justify-between px-4 py-2.5" style={{ background: sidebarBg, borderBottom: `1px solid ${border}` }}>
                <span className="text-[10px] font-black uppercase tracking-widest" style={{ color: textFaint }}>{category}</span>
                <div className="flex items-center gap-3">
                  <span className="text-[10px]" style={{ color: textFaint }}>{items.length} features</span>
                  <span className="text-[10px] text-[var(--color-success)] font-semibold">
                    {items.filter((f) => f.test_status === "passed").length} passing
                  </span>
                  {items.filter((f) => f.test_status === "failed").length > 0 && (
                    <span className="text-[10px] text-[var(--color-danger)] font-semibold">
                      {items.filter((f) => f.test_status === "failed").length} failing
                    </span>
                  )}
                </div>
              </div>
              <div className="divide-y" style={{ borderColor: border }}>
                {items.map((feature) => {
                  const cfg = TEST_STATUS_CONFIG[feature.test_status];
                  const passRate = feature.test_case_count > 0
                    ? Math.round((feature.test_pass_count / feature.test_case_count) * 100)
                    : null;
                  const trend = trendData[feature.id] ?? [];
                  return (
                    <div key={feature.id} className="flex items-center gap-4 px-4 py-3 transition-colors" style={{ background: "transparent" }}
                      onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.backgroundColor = "#f8f6f1"; }}
                      onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.backgroundColor = "transparent"; }}
                    >
                      <div className="w-5 h-5 flex items-center justify-center flex-shrink-0">
                        <i className={`${cfg.icon} text-sm`} style={{ color: cfg.color }} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold leading-tight" style={{ color: text }}>{feature.label}</p>
                        <p className="text-[10px] mt-0.5" style={{ color: textFaint }}>{feature.category}</p>
                      </div>

                      {/* Coverage gap badge */}
                      {feature.test_case_count === 0 && (
                        <span className="inline-flex items-center gap-1 text-[9px] font-bold px-2 py-0.5 rounded-full whitespace-nowrap flex-shrink-0" style={{ background: "rgba(245,158,11,0.12)", border: "1px solid rgba(245,158,11,0.3)", color: "#92400e" }}>
                          <i className="ri-alert-line text-[9px]" />No tests
                        </span>
                      )}

                      {/* Pass rate trend sparkline (clickable) */}
                      {trend.length >= 2 && (
                        <button
                          onClick={() => setHistoryFeature(feature)}
                          className="flex flex-col items-center gap-0.5 flex-shrink-0 cursor-pointer rounded-md px-1 py-0.5 transition-colors"
                          title={`View ${feature.label} history`}
                          style={{ background: "transparent" }}
                          onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.backgroundColor = "#f2ede6"; }}
                          onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.backgroundColor = "transparent"; }}
                        >
                          <TrendSparkline points={trend} />
                          <span className="text-[9px]" style={{ color: textFaint }}>trend</span>
                        </button>
                      )}

                      {feature.test_case_count > 0 ? (
                        <div className="flex items-center gap-2 flex-shrink-0">
                          <div className="w-20 h-1.5 rounded-full overflow-hidden" style={{ background: border }}>
                            <div
                              className="h-full rounded-full transition-all duration-700"
                              style={{ width: `${passRate ?? 0}%`, backgroundColor: feature.test_status === "failed" ? "#ef4444" : "var(--color-success)" }}
                            />
                          </div>
                          <span className="text-[10px] w-16 text-right" style={{ color: textFaint }}>
                            {feature.test_pass_count}/{feature.test_case_count} pass
                          </span>
                        </div>
                      ) : (
                        <span className="text-[10px] flex-shrink-0" style={{ color: textFaint }}>No test cases</span>
                      )}
                      <div className="text-right flex-shrink-0 w-20">
                        <p className="text-[10px]" style={{ color: textFaint }}>{daysSince(feature.last_tested_at)}</p>
                      </div>
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold border flex-shrink-0 ${cfg.bgClass} ${cfg.borderClass} whitespace-nowrap`} style={{ color: cfg.color }}>
                        {cfg.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
          {Object.keys(grouped).length === 0 && (
            <div className="text-center py-12 text-sm" style={{ color: textMuted }}>No features match this filter.</div>
          )}
        </div>
      )}

      {/* History modal */}
      {historyFeature && (
        <FeatureHistoryModal
          feature={historyFeature}
          trendData={trendData[historyFeature.id] ?? []}
          onClose={() => setHistoryFeature(null)}
          accent={accent}
          border={border}
          text={text}
          textMuted={textMuted}
          textFaint={textFaint}
        />
      )}
    </div>
  );
}
