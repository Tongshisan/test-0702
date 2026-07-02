import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

interface RegressionSuite {
  id: string;
  name: string;
  description: string | null;
  created_by: string | null;
  created_at: string;
}

interface TestCase {
  id: string;
  feature_label: string;
  scenario: string;
  status: string;
  priority: string;
}

interface SuiteWithCases {
  suite: RegressionSuite;
  cases: TestCase[];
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

export default function RegressionSuiteManager({ accent, border, text, textMuted, textFaint, cardBg, sidebarBg }: Props) {
  const { user, profile } = useAuth();
  const [suites, setSuites] = useState<SuiteWithCases[]>([]);
  const [allCases, setAllCases] = useState<TestCase[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [expandedSuite, setExpandedSuite] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const isAdmin = profile?.role === "admin";

  const [form, setForm] = useState({ name: "", description: "" });
  const [selectedCases, setSelectedCases] = useState<Set<string>>(new Set());

  const fetchData = useCallback(async () => {
    setLoading(true);
    const [{ data: suiteData }, { data: caseData }] = await Promise.all([
      supabase.from("regression_suites").select("*").order("created_at", { ascending: false }),
      supabase.from("test_cases").select("id, feature_label, scenario, status, priority").order("feature_label", { ascending: true }),
    ]);

    const cases = (caseData ?? []) as TestCase[];
    setAllCases(cases);

    if (suiteData) {
      const suiteIds = (suiteData as RegressionSuite[]).map((s) => s.id);
      const { data: linkData } = await supabase
        .from("suite_test_cases")
        .select("suite_id, test_case_id")
        .in("suite_id", suiteIds);

      const suiteCaseMap: Record<string, string[]> = {};
      (linkData ?? []).forEach((l: { suite_id: string; test_case_id: string }) => {
        if (!suiteCaseMap[l.suite_id]) suiteCaseMap[l.suite_id] = [];
        suiteCaseMap[l.suite_id].push(l.test_case_id);
      });

      const suitesWithCases: SuiteWithCases[] = (suiteData as RegressionSuite[]).map((suite) => ({
        suite,
        cases: cases.filter((c) => (suiteCaseMap[suite.id] ?? []).includes(c.id)),
      }));
      setSuites(suitesWithCases);
    }
    setLoading(false);
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  const handleCreate = async () => {
    if (!user || !form.name.trim()) return;
    const { data: suite, error } = await supabase
      .from("regression_suites")
      .insert({ name: form.name.trim(), description: form.description.trim() || null, created_by: user.id })
      .select()
      .maybeSingle();
    if (error || !suite) return;

    if (selectedCases.size > 0) {
      const links = Array.from(selectedCases).map((caseId, i) => ({
        suite_id: suite.id,
        test_case_id: caseId,
        sort_order: i,
      }));
      await supabase.from("suite_test_cases").insert(links);
    }

    setShowCreate(false);
    setForm({ name: "", description: "" });
    setSelectedCases(new Set());
    fetchData();
    setToast("Regression suite created!");
    setTimeout(() => setToast(null), 3000);
  };

  const handleDelete = async (suiteId: string) => {
    if (!isAdmin) return;
    await supabase.from("regression_suites").delete().eq("id", suiteId);
    setSuites((prev) => prev.filter((s) => s.suite.id !== suiteId));
    setToast("Suite deleted");
    setTimeout(() => setToast(null), 3000);
  };

  const toggleCase = (id: string) => {
    setSelectedCases((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const groupedCases = allCases.reduce<Record<string, TestCase[]>>((acc, c) => {
    if (!acc[c.feature_label]) acc[c.feature_label] = [];
    acc[c.feature_label].push(c);
    return acc;
  }, {});

  const statusColors: Record<string, string> = {
    passed: "var(--color-success)",
    failed: "var(--color-danger)",
    untested: "#a0b0a4",
    in_testing: "var(--color-caution)",
    needs_retest: "#a78bfa",
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h2 className="text-lg font-extrabold" style={{ color: text }}>Regression Suites</h2>
          <p className="text-xs mt-0.5" style={{ color: textMuted }}>Group test cases into named regression suites for targeted re-testing</p>
        </div>
        {isAdmin && (
          <button onClick={() => setShowCreate(true)} className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap" style={{ background: accent }}>
            <i className="ri-add-line text-xs" />New Suite
          </button>
        )}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <div className="w-5 h-5 border-2 rounded-full animate-spin" style={{ borderColor: `${accent}30`, borderTopColor: accent }} />
        </div>
      ) : suites.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 gap-3">
          <div className="w-12 h-12 flex items-center justify-center rounded-2xl" style={{ background: sidebarBg }}>
            <i className="ri-folder-line text-2xl" style={{ color: textFaint }} />
          </div>
          <p className="text-sm font-medium" style={{ color: textMuted }}>No regression suites yet</p>
          {isAdmin && (
            <button onClick={() => setShowCreate(true)} className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap" style={{ background: accent }}>
              <i className="ri-add-line text-xs" />Create first suite
            </button>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {suites.map(({ suite, cases }) => {
            const isOpen = expandedSuite === suite.id;
            const passCount = cases.filter((c) => c.status === "passed").length;
            const failCount = cases.filter((c) => c.status === "failed").length;
            const untestedCount = cases.filter((c) => c.status === "untested" || c.status === "needs_retest").length;
            return (
              <div key={suite.id} className="rounded-xl overflow-hidden" style={{ border: `1px solid ${border}`, background: cardBg }}>
                <div className="flex items-center justify-between px-4 py-3" style={{ background: sidebarBg }}>
                  <button onClick={() => setExpandedSuite(isOpen ? null : suite.id)} className="flex items-center gap-2 flex-1 min-w-0 text-left cursor-pointer">
                    <i className={isOpen ? "ri-arrow-down-s-line text-sm" : "ri-arrow-right-s-line text-sm"} style={{ color: isOpen ? accent : textFaint }} />
                    <div className="w-6 h-6 flex items-center justify-center rounded-md flex-shrink-0" style={{ background: "#e0dbd0" }}>
                      <i className="ri-folder-line text-xs" style={{ color: textFaint }} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold truncate" style={{ color: text }}>{suite.name}</p>
                      {suite.description && <p className="text-[10px] truncate" style={{ color: textFaint }}>{suite.description}</p>}
                    </div>
                  </button>
                  <div className="flex items-center gap-3 flex-shrink-0">
                    <div className="flex items-center gap-2">
                      {passCount > 0 && <span className="text-[10px] font-bold text-[var(--color-success)]">{passCount} pass</span>}
                      {failCount > 0 && <span className="text-[10px] font-bold text-[var(--color-danger)]">{failCount} fail</span>}
                      {untestedCount > 0 && <span className="text-[10px] font-bold text-[var(--color-warning)]">{untestedCount} pending</span>}
                      <span className="text-[10px] px-1.5 py-0.5 rounded-full" style={{ background: "#f2ede6", color: textFaint }}>{cases.length} cases</span>
                    </div>
                    {isAdmin && (
                      <button onClick={() => handleDelete(suite.id)} className="w-6 h-6 flex items-center justify-center rounded-lg cursor-pointer" style={{ color: textFaint }} onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "#ef4444"; }} onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = textFaint; }}>
                        <i className="ri-delete-bin-line text-xs" />
                      </button>
                    )}
                  </div>
                </div>
                {isOpen && (
                  <div className="p-3 flex flex-col gap-1.5" style={{ background: "#faf9f6" }}>
                    {cases.length === 0 ? (
                      <p className="text-xs text-center py-4" style={{ color: textFaint }}>No test cases in this suite yet</p>
                    ) : (
                      cases.map((c) => (
                        <div key={c.id} className="flex items-center gap-3 px-3 py-2 rounded-lg" style={{ background: cardBg, border: `1px solid ${border}` }}>
                          <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: statusColors[c.status] ?? textFaint }} />
                          <span className="text-[10px] font-bold uppercase tracking-wider flex-shrink-0" style={{ color: textFaint }}>{c.feature_label}</span>
                          <p className="text-xs flex-1 truncate" style={{ color: text }}>{c.scenario}</p>
                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full flex-shrink-0" style={{ background: `${statusColors[c.status] ?? textFaint}12`, color: statusColors[c.status] ?? textFaint }}>{c.status}</span>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Create modal */}
      {showCreate && (
        <div className="fixed inset-0 z-[300] flex items-center justify-center p-4" style={{ background: "color-mix(in srgb, #0000.5)" }}>
          <div className="w-full max-w-xl rounded-2xl overflow-hidden flex flex-col" style={{ background: "#fff", maxHeight: "90vh" }}>
            <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: `1px solid ${border}` }}>
              <h2 className="text-sm font-black" style={{ color: text }}>New Regression Suite</h2>
              <button onClick={() => { setShowCreate(false); setSelectedCases(new Set()); }} className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer" style={{ color: textMuted }}>
                <i className="ri-close-line" />
              </button>
            </div>
            <div className="overflow-y-auto flex-1 p-5 flex flex-col gap-4">
              <div>
                <label className="block text-[10px] font-black uppercase tracking-widest mb-1" style={{ color: textFaint }}>Suite Name</label>
                <input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="e.g. Pre-Release Regression" className="w-full rounded-xl px-3 py-2 text-xs focus:outline-none" style={{ border: `1px solid ${border}`, color: text, background: "#f8f6f1" }} />
              </div>
              <div>
                <label className="block text-[10px] font-black uppercase tracking-widest mb-1" style={{ color: textFaint }}>Description (optional)</label>
                <input value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} placeholder="What this suite covers..." className="w-full rounded-xl px-3 py-2 text-xs focus:outline-none" style={{ border: `1px solid ${border}`, color: text, background: "#f8f6f1" }} />
              </div>
              <div>
                <label className="block text-[10px] font-black uppercase tracking-widest mb-1" style={{ color: textFaint }}>Select Test Cases ({selectedCases.size} selected)</label>
                <div className="flex flex-col gap-2 max-h-[300px] overflow-y-auto">
                  {Object.entries(groupedCases).map(([feature, cases]) => (
                    <div key={feature}>
                      <p className="text-[10px] font-bold uppercase tracking-wider mb-1 px-1" style={{ color: textFaint }}>{feature}</p>
                      <div className="flex flex-col gap-1">
                        {cases.map((c) => (
                          <label key={c.id} className="flex items-center gap-2 px-3 py-2 rounded-lg cursor-pointer transition-colors" style={{ background: cardBg, border: `1px solid ${selectedCases.has(c.id) ? accent : border}` }}>
                            <input type="checkbox" checked={selectedCases.has(c.id)} onChange={() => toggleCase(c.id)} className="w-4 h-4 rounded flex-shrink-0" />
                            <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: statusColors[c.status] ?? textFaint }} />
                            <p className="text-xs flex-1 truncate" style={{ color: text }}>{c.scenario}</p>
                            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full flex-shrink-0" style={{ background: `${statusColors[c.status] ?? textFaint}12`, color: statusColors[c.status] ?? textFaint }}>{c.status}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <div className="px-5 py-4 flex items-center gap-3" style={{ borderTop: `1px solid ${border}` }}>
              <button onClick={() => { setShowCreate(false); setSelectedCases(new Set()); }} className="flex-1 py-3 rounded-xl text-sm font-semibold cursor-pointer whitespace-nowrap" style={{ border: `1px solid ${border}`, color: textMuted }}>Cancel</button>
              <button onClick={handleCreate} disabled={!form.name.trim()} className="flex-1 py-3 rounded-xl text-sm font-bold text-white cursor-pointer disabled:opacity-40 whitespace-nowrap" style={{ background: accent }}>Create Suite</button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 text-xs font-bold px-4 py-2.5 rounded-xl border bg-[color-mix(in_srgb,var(--color-success)_5%,transparent)] border-[color-mix(in_srgb,var(--color-success)_20%,transparent)] text-[var(--color-success)]">
          <i className="ri-check-line" />{toast}
        </div>
      )}
    </div>
  );
}