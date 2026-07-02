import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

interface TestTemplate {
  id: string;
  name: string;
  description: string | null;
  feature_label: string;
  scenario: string;
  expected_result: string;
  preconditions: string | null;
  priority: string;
  requires_dual_validation: boolean;
  created_by: string | null;
  created_at: string;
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

export default function TestTemplatesPanel({ accent, border, text, textMuted, textFaint, cardBg, sidebarBg }: Props) {
  const { user, profile } = useAuth();
  const [templates, setTemplates] = useState<TestTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [search, setSearch] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const isAdmin = profile?.role === "admin";

  const [form, setForm] = useState({
    name: "",
    description: "",
    feature_label: "",
    scenario: "",
    expected_result: "",
    preconditions: "",
    priority: "standard" as string,
    requires_dual_validation: false,
  });

  const fetchTemplates = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from("test_templates")
      .select("*")
      .order("created_at", { ascending: false });
    if (data) setTemplates(data as TestTemplate[]);
    setLoading(false);
  }, []);

  useEffect(() => { fetchTemplates(); }, [fetchTemplates]);

  const handleCreate = async () => {
    if (!user || !form.name.trim() || !form.scenario.trim() || !form.expected_result.trim() || !form.feature_label.trim()) return;
    const { error } = await supabase.from("test_templates").insert({
      name: form.name.trim(),
      description: form.description.trim() || null,
      feature_label: form.feature_label.trim(),
      scenario: form.scenario.trim(),
      expected_result: form.expected_result.trim(),
      preconditions: form.preconditions.trim() || null,
      priority: form.priority,
      requires_dual_validation: form.requires_dual_validation,
      created_by: user.id,
    });
    if (error) { setToast("Failed to create template"); setTimeout(() => setToast(null), 3000); return; }
    setShowCreate(false);
    setForm({ name: "", description: "", feature_label: "", scenario: "", expected_result: "", preconditions: "", priority: "standard", requires_dual_validation: false });
    fetchTemplates();
    setToast("Template created!");
    setTimeout(() => setToast(null), 3000);
  };

  const NEW_FEATURE_TEST_CASES = [
    { feature_label: "Maintenance — Fuel Log", scenario: "Log a fill-up with litres exceeding tank size", expected_result: "Overflow warning banner appears below the litres field showing the tank capacity", priority: "standard" },
    { feature_label: "Maintenance — Fuel Log", scenario: "Edit an existing fuel entry", expected_result: "Edit modal opens pre-filled with entry data; saving updates the entry in the list", priority: "standard" },
    { feature_label: "Maintenance — Fuel Log", scenario: "Delete a fuel entry", expected_result: "Confirmation dialog appears; confirming removes the entry and its linked expense", priority: "standard" },
    { feature_label: "Maintenance — Fuel Log", scenario: "Cost/100km stat is displayed", expected_result: "Stats row shows Cost/100km calculated from last full-tank fill-up pair; tank size shown below", priority: "standard" },
    { feature_label: "Maintenance — Service Schedule", scenario: "Add a custom service item", expected_result: "Custom button opens modal; saved item appears in the Not Tracked section", priority: "standard" },
    { feature_label: "Maintenance — Service Schedule", scenario: "Set baseline on a Not Tracked item", expected_result: "\"Set baseline date/km\" link appears under Not Tracked items; clicking opens Mark Done modal", priority: "standard" },
    { feature_label: "Maintenance — Service Schedule", scenario: "Mark Done with notes", expected_result: "Notes field in Mark Done modal saves and displays under the service item", priority: "standard" },
    { feature_label: "Maintenance — Service Schedule", scenario: "Year-aware items shown for 2019+ Sprinter", expected_result: "Timing Chain Inspection shown; Timing Belt hidden; year badge visible; info banner shown", priority: "critical" },
    { feature_label: "Maintenance — Expense Log", scenario: "Edit an existing expense", expected_result: "Edit modal opens pre-filled; saving updates the entry in the list", priority: "standard" },
    { feature_label: "Maintenance — Expense Log", scenario: "Delete an expense", expected_result: "Confirmation dialog appears; confirming removes the entry", priority: "standard" },
    { feature_label: "Maintenance — Expense Log", scenario: "Category breakdown chart", expected_result: "Breakdown button toggles a bar chart showing spend % per category", priority: "standard" },
    { feature_label: "Maintenance — Warranty Tracker", scenario: "Import from rig button visible after items added", expected_result: "Re-import rig button remains visible even when warranty items already exist", priority: "standard" },
    { feature_label: "Maintenance — Costs Tab", scenario: "Costs tab shows badge for renewals due in 60 days", expected_result: "Red badge count appears on Costs tab when admin items have renewal_date within 60 days", priority: "standard" },
    { feature_label: "GTD — Today's Focus", scenario: "Today's Focus reads from GTD inbox when no next action set", expected_result: "Oldest unprocessed inbox item surfaces as focus when offgrid_next_actions is empty", priority: "standard" },
    { feature_label: "GTD — Weekly Review", scenario: "Weekly review nudge disappears after completing review", expected_result: "After clicking Complete Review, nudge does not reappear until 7+ days later", priority: "critical" },
    { feature_label: "Watt AI", scenario: "Watt can navigate to service schedule", expected_result: "Asking Watt \"show me my service schedule\" triggers open_service_schedule action and navigates correctly", priority: "standard" },
    { feature_label: "Watt AI", scenario: "Watt can capture an idea to GTD inbox", expected_result: "Asking Watt \"capture idea: check tyre pressure\" adds item to offgrid_gtd_inbox localStorage", priority: "standard" },
    { feature_label: "Morning Briefing", scenario: "Morning briefing uses active rig for maintenance alerts", expected_result: "Maintenance alerts in morning briefing reflect the active rig, not always the first rig", priority: "standard" },
    { feature_label: "Terms of Service", scenario: "OCR receipt processing disclosure visible", expected_result: "Section 13 \"Receipt & Image Processing (OCR)\" exists in Terms page with Anthropic disclosure", priority: "standard" },
    { feature_label: "Maintenance — Service Schedule", scenario: "Preset button renamed to Preset (not Load Preset)", expected_result: "Two buttons visible: Custom (indigo) and Preset (grey) in service schedule header", priority: "low" },
  ];

  const handleSeedNewTestCases = async () => {
    if (!user) return;
    let inserted = 0;
    for (const tc of NEW_FEATURE_TEST_CASES) {
      const { error } = await supabase.from("test_cases").insert({
        feature_id: tc.feature_label.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
        feature_label: tc.feature_label,
        scenario: tc.scenario,
        expected_result: tc.expected_result,
        priority: tc.priority,
        requires_dual_validation: tc.priority === "critical",
        status: "untested",
        sort_order: 0,
      });
      if (!error) inserted++;
    }
    setToast(`Seeded ${inserted} new test cases for maintenance/GTD features`);
    setTimeout(() => setToast(null), 4000);
  };

  const handleDelete = async (id: string) => {
    if (!isAdmin) return;
    await supabase.from("test_templates").delete().eq("id", id);
    setTemplates((prev) => prev.filter((t) => t.id !== id));
    setToast("Template deleted");
    setTimeout(() => setToast(null), 3000);
  };

  const handleUseTemplate = async (t: TestTemplate) => {
    if (!user) return;
    const { error } = await supabase.from("test_cases").insert({
      feature_id: t.feature_label,
      feature_label: t.feature_label,
      scenario: t.scenario,
      expected_result: t.expected_result,
      preconditions: t.preconditions,
      priority: t.priority,
      requires_dual_validation: t.requires_dual_validation,
      status: "untested",
      sort_order: 0,
    });
    if (error) { setToast("Failed to create test case from template"); setTimeout(() => setToast(null), 3000); return; }
    setToast("Test case created from template!");
    setTimeout(() => setToast(null), 3000);
  };

  const filtered = templates.filter((t) => {
    const q = search.toLowerCase();
    return !q || t.name.toLowerCase().includes(q) || t.feature_label.toLowerCase().includes(q) || t.scenario.toLowerCase().includes(q);
  });

  const priorityColors: Record<string, string> = {
    critical: "#ef4444",
    standard: "#f97316",
    low: "#a0b0a4",
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h2 className="text-lg font-extrabold" style={{ color: text }}>Test Case Templates</h2>
          <p className="text-xs mt-0.5" style={{ color: textMuted }}>Reusable templates for quickly creating new test cases</p>
        </div>
        {isAdmin && (
          <div className="flex items-center gap-2">
            <button
              onClick={handleSeedNewTestCases}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap border"
              style={{ borderColor: "rgba(99,102,241,0.3)", color: "#6366f1", background: "rgba(99,102,241,0.06)" }}
              title="Seed test cases for new maintenance/GTD features"
            >
              <i className="ri-test-tube-line text-xs" />Seed New Feature Tests
            </button>
            <button
              onClick={() => setShowCreate(true)}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap"
              style={{ background: accent }}
            >
              <i className="ri-add-line text-xs" />New Template
            </button>
          </div>
        )}
      </div>

      <div className="relative">
        <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-xs" style={{ color: textFaint }} />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search templates..."
          className="w-full pl-8 pr-8 py-2 rounded-xl text-xs focus:outline-none"
          style={{ border: `1px solid ${border}`, color: text, background: cardBg }}
        />
        {search && (
          <button onClick={() => setSearch("")} className="absolute right-2.5 top-1/2 -translate-y-1/2 w-4 h-4 flex items-center justify-center rounded-full cursor-pointer" style={{ background: textFaint, color: "#fff" }}>
            <i className="ri-close-line text-[9px]" />
          </button>
        )}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <div className="w-5 h-5 border-2 rounded-full animate-spin" style={{ borderColor: `${accent}30`, borderTopColor: accent }} />
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 gap-3">
          <div className="w-12 h-12 flex items-center justify-center rounded-2xl" style={{ background: sidebarBg }}>
            <i className="ri-file-copy-line text-2xl" style={{ color: textFaint }} />
          </div>
          <p className="text-sm font-medium" style={{ color: textMuted }}>
            {search ? "No templates match your search" : "No templates yet"}
          </p>
          {isAdmin && !search && (
            <button onClick={() => setShowCreate(true)} className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap" style={{ background: accent }}>
              <i className="ri-add-line text-xs" />Create first template
            </button>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {filtered.map((t) => (
            <div key={t.id} className="rounded-xl p-4" style={{ background: cardBg, border: `1px solid ${border}` }}>
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap mb-1">
                    <span className="text-sm font-bold" style={{ color: text }}>{t.name}</span>
                    <span className="text-[9px] font-black px-2 py-0.5 rounded-full border whitespace-nowrap"
                      style={{ background: `${priorityColors[t.priority] ?? accent}12`, borderColor: `${priorityColors[t.priority] ?? accent}30`, color: priorityColors[t.priority] ?? accent }}>
                      {t.priority}
                    </span>
                    {t.requires_dual_validation && (
                      <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-[var(--color-accent)]/10 border border-[var(--color-accent)]/20 text-[var(--color-accent)] whitespace-nowrap">
                        <i className="ri-user-2-line text-[9px]" />Dual
                      </span>
                    )}
                  </div>
                  <p className="text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: textFaint }}>{t.feature_label}</p>
                  <p className="text-xs" style={{ color: textMuted }}>{t.scenario}</p>
                  {t.description && <p className="text-[10px] mt-1" style={{ color: textFaint }}>{t.description}</p>}
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <button
                    onClick={() => handleUseTemplate(t)}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap transition-all"
                    style={{ background: `${accent}10`, border: `1px solid ${accent}25`, color: accent }}
                  >
                    <i className="ri-test-tube-line text-[10px]" />Use
                  </button>
                  {isAdmin && (
                    <button
                      onClick={() => handleDelete(t.id)}
                      className="w-6 h-6 flex items-center justify-center rounded-lg cursor-pointer transition-colors"
                      style={{ color: textFaint }}
                      onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "#ef4444"; }}
                      onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = textFaint; }}
                    >
                      <i className="ri-delete-bin-line text-xs" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create modal */}
      {showCreate && (
        <div className="fixed inset-0 z-[300] flex items-center justify-center p-4" style={{ background: "color-mix(in srgb, #0000.5)" }}>
          <div className="w-full max-w-lg rounded-2xl overflow-hidden flex flex-col" style={{ background: "#fff", maxHeight: "90vh" }}>
            <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: `1px solid ${border}` }}>
              <h2 className="text-sm font-black" style={{ color: text }}>New Test Template</h2>
              <button onClick={() => setShowCreate(false)} className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer" style={{ color: textMuted }}>
                <i className="ri-close-line" />
              </button>
            </div>
            <div className="overflow-y-auto flex-1 p-5 flex flex-col gap-3">
              <div>
                <label className="block text-[10px] font-black uppercase tracking-widest mb-1" style={{ color: textFaint }}>Template Name</label>
                <input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="e.g. Login Flow - Standard User" className="w-full rounded-xl px-3 py-2 text-xs focus:outline-none" style={{ border: `1px solid ${border}`, color: text, background: "#f8f6f1" }} />
              </div>
              <div>
                <label className="block text-[10px] font-black uppercase tracking-widest mb-1" style={{ color: textFaint }}>Feature Label</label>
                <input value={form.feature_label} onChange={(e) => setForm((f) => ({ ...f, feature_label: e.target.value }))} placeholder="e.g. Authentication" className="w-full rounded-xl px-3 py-2 text-xs focus:outline-none" style={{ border: `1px solid ${border}`, color: text, background: "#f8f6f1" }} />
              </div>
              <div>
                <label className="block text-[10px] font-black uppercase tracking-widest mb-1" style={{ color: textFaint }}>Scenario</label>
                <textarea value={form.scenario} onChange={(e) => setForm((f) => ({ ...f, scenario: e.target.value }))} placeholder="What the tester should do..." rows={2} maxLength={500} className="w-full rounded-xl px-3 py-2 text-xs resize-none focus:outline-none" style={{ border: `1px solid ${border}`, color: text, background: "#f8f6f1" }} />
              </div>
              <div>
                <label className="block text-[10px] font-black uppercase tracking-widest mb-1" style={{ color: textFaint }}>Expected Result</label>
                <textarea value={form.expected_result} onChange={(e) => setForm((f) => ({ ...f, expected_result: e.target.value }))} placeholder="What should happen when the test passes..." rows={2} maxLength={500} className="w-full rounded-xl px-3 py-2 text-xs resize-none focus:outline-none" style={{ border: `1px solid ${border}`, color: text, background: "#f8f6f1" }} />
              </div>
              <div>
                <label className="block text-[10px] font-black uppercase tracking-widest mb-1" style={{ color: textFaint }}>Preconditions (optional)</label>
                <textarea value={form.preconditions} onChange={(e) => setForm((f) => ({ ...f, preconditions: e.target.value }))} placeholder="Setup required before testing..." rows={2} maxLength={500} className="w-full rounded-xl px-3 py-2 text-xs resize-none focus:outline-none" style={{ border: `1px solid ${border}`, color: text, background: "#f8f6f1" }} />
              </div>
              <div className="flex items-center gap-4">
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-widest mb-1" style={{ color: textFaint }}>Priority</label>
                  <select value={form.priority} onChange={(e) => setForm((f) => ({ ...f, priority: e.target.value }))} className="rounded-xl px-3 py-2 text-xs focus:outline-none" style={{ border: `1px solid ${border}`, color: text, background: "#f8f6f1" }}>
                    <option value="critical">Critical</option>
                    <option value="standard">Standard</option>
                    <option value="low">Low</option>
                  </select>
                </div>
                <label className="flex items-center gap-2 cursor-pointer mt-4">
                  <input type="checkbox" checked={form.requires_dual_validation} onChange={(e) => setForm((f) => ({ ...f, requires_dual_validation: e.target.checked }))} className="w-4 h-4 rounded" />
                  <span className="text-xs" style={{ color: textMuted }}>Requires dual validation</span>
                </label>
              </div>
            </div>
            <div className="px-5 py-4 flex items-center gap-3" style={{ borderTop: `1px solid ${border}` }}>
              <button onClick={() => setShowCreate(false)} className="flex-1 py-3 rounded-xl text-sm font-semibold cursor-pointer whitespace-nowrap" style={{ border: `1px solid ${border}`, color: textMuted }}>Cancel</button>
              <button onClick={handleCreate} disabled={!form.name.trim() || !form.scenario.trim() || !form.expected_result.trim() || !form.feature_label.trim()} className="flex-1 py-3 rounded-xl text-sm font-bold text-white cursor-pointer disabled:opacity-40 whitespace-nowrap" style={{ background: accent }}>Create Template</button>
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