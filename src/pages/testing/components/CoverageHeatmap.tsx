import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";

interface FeatureCoverage {
  id: string;
  label: string;
  category: string;
  test_case_count: number;
  test_pass_count: number;
  test_status: string;
  last_tested_at: string | null;
}

interface Props {
  accent: string;
  border: string;
  text: string;
  textMuted: string;
  textFaint: string;
  cardBg: string;
  sidebarBg: string;
}

export default function CoverageHeatmap({ accent, border, text, textMuted, textFaint, cardBg, sidebarBg }: Props) {
  const [features, setFeatures] = useState<FeatureCoverage[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchFeatures = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from("feature_status")
      .select("id, label, category, test_case_count, test_pass_count, test_status, last_tested_at")
      .order("category", { ascending: true })
      .order("label", { ascending: true });
    if (data) setFeatures(data as FeatureCoverage[]);
    setLoading(false);
  }, []);

  useEffect(() => { fetchFeatures(); }, [fetchFeatures]);

  const grouped = features.reduce<Record<string, FeatureCoverage[]>>((acc, f) => {
    if (!acc[f.category]) acc[f.category] = [];
    acc[f.category].push(f);
    return acc;
  }, {});

  const getHeatColor = (passRate: number, hasTests: boolean) => {
    if (!hasTests) return { bg: "#f8f6f1", border: border, label: "No tests", color: textFaint };
    if (passRate >= 90) return { bg: "rgba(34,197,94,0.12)", border: "rgba(34,197,94,0.3)", label: "Excellent", color: "#15803d" };
    if (passRate >= 70) return { bg: "rgba(34,197,94,0.06)", border: "rgba(34,197,94,0.2)", label: "Good", color: "#16a34a" };
    if (passRate >= 50) return { bg: "rgba(234,179,8,0.08)", border: "rgba(234,179,8,0.25)", label: "Fair", color: "#92400e" };
    if (passRate >= 30) return { bg: "rgba(249,115,22,0.08)", border: "rgba(249,115,22,0.25)", label: "Poor", color: "#c2410c" };
    return { bg: "rgba(239,68,68,0.08)", border: "rgba(239,68,68,0.25)", label: "Critical", color: "#dc2626" };
  };

  const overallPassRate = features.length > 0
    ? Math.round(features.reduce((sum, f) => sum + (f.test_case_count > 0 ? (f.test_pass_count / f.test_case_count) * 100 : 0), 0) / features.length)
    : 0;

  const totalCases = features.reduce((sum, f) => sum + f.test_case_count, 0);
  const totalPass = features.reduce((sum, f) => sum + f.test_pass_count, 0);
  const untestedCount = features.filter((f) => f.test_case_count === 0).length;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="text-lg font-extrabold" style={{ color: text }}>Coverage Heatmap</h2>
        <p className="text-xs mt-0.5" style={{ color: textMuted }}>Visual overview of test coverage quality across all features</p>
      </div>

      {/* Summary stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: "Overall Pass Rate", value: `${overallPassRate}%`, color: overallPassRate >= 70 ? "#22c55e" : overallPassRate >= 50 ? "#eab308" : "#ef4444", icon: "ri-percent-line" },
          { label: "Total Cases", value: totalCases, color: accent, icon: "ri-test-tube-line" },
          { label: "Cases Passed", value: totalPass, color: "#22c55e", icon: "ri-check-double-line" },
          { label: "Untested Features", value: untestedCount, color: "#ef4444", icon: "ri-alert-line" },
        ].map((s) => (
          <div key={s.label} className="rounded-xl p-4" style={{ background: cardBg, border: `1px solid ${border}` }}>
            <div className="w-7 h-7 flex items-center justify-center rounded-lg mb-2" style={{ background: `${s.color}12` }}>
              <i className={`${s.icon} text-sm`} style={{ color: s.color }} />
            </div>
            <p className="text-2xl font-black" style={{ color: s.color }}>{s.value}</p>
            <p className="text-[11px]" style={{ color: textMuted }}>{s.label}</p>
          </div>
        ))}
      </div>

      {/* Legend */}
      <div className="flex items-center gap-3 flex-wrap">
        <span className="text-[10px] font-bold" style={{ color: textFaint }}>Coverage quality:</span>
        {[
          { label: "Excellent (90%+)", color: "#15803d", bg: "rgba(34,197,94,0.12)" },
          { label: "Good (70-89%)", color: "#16a34a", bg: "rgba(34,197,94,0.06)" },
          { label: "Fair (50-69%)", color: "#92400e", bg: "rgba(234,179,8,0.08)" },
          { label: "Poor (30-49%)", color: "#c2410c", bg: "rgba(249,115,22,0.08)" },
          { label: "Critical (<30%)", color: "#dc2626", bg: "rgba(239,68,68,0.08)" },
          { label: "No tests", color: textFaint, bg: "#f8f6f1" },
        ].map((l) => (
          <div key={l.label} className="flex items-center gap-1.5">
            <div className="w-3 h-3 rounded-sm" style={{ background: l.bg, border: `1px solid ${l.color}30` }} />
            <span className="text-[10px]" style={{ color: l.color }}>{l.label}</span>
          </div>
        ))}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <div className="w-5 h-5 border-2 rounded-full animate-spin" style={{ borderColor: `${accent}30`, borderTopColor: accent }} />
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {Object.entries(grouped).map(([category, items]) => (
            <div key={category}>
              <p className="text-[10px] font-black uppercase tracking-widest mb-2" style={{ color: textFaint }}>{category}</p>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                {items.map((f) => {
                  const passRate = f.test_case_count > 0 ? Math.round((f.test_pass_count / f.test_case_count) * 100) : 0;
                  const heat = getHeatColor(passRate, f.test_case_count > 0);
                  return (
                    <div key={f.id} className="rounded-xl p-3 flex flex-col gap-1.5" style={{ background: heat.bg, border: `1px solid ${heat.border}` }}>
                      <p className="text-xs font-bold truncate" style={{ color: text }}>{f.label}</p>
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold" style={{ color: heat.color }}>{heat.label}</span>
                        <span className="text-[10px]" style={{ color: textFaint }}>{f.test_pass_count}/{f.test_case_count}</span>
                      </div>
                      {f.test_case_count > 0 && (
                        <div className="w-full h-1.5 rounded-full overflow-hidden" style={{ background: border }}>
                          <div className="h-full rounded-full transition-all" style={{ width: `${passRate}%`, background: heat.color }} />
                        </div>
                      )}
                      {f.last_tested_at && (
                        <p className="text-[9px]" style={{ color: textFaint }}>
                          Last tested {new Date(f.last_tested_at).toLocaleDateString("en-AU", { day: "numeric", month: "short" })}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}