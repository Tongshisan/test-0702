import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";

interface FaultCode {
  id: string;
  brand: string;
  code: string;
  title: string;
  severity: "critical" | "warning" | "info";
  description: string;
  causes: string[];
  fix_steps: string[];
  confidence: number;
  category?: string;
  affected_products?: string[];
  fix_success_rate?: number;
  created_at?: string;
}

const EMPTY_FORM: Omit<FaultCode, "id" | "created_at"> = {
  brand: "",
  code: "",
  title: "",
  severity: "warning",
  description: "",
  causes: [""],
  fix_steps: [""],
  confidence: 85,
  category: "",
  affected_products: [],
  fix_success_rate: 80,
};

const SEVERITY_CONFIG = {
  critical: { color: "var(--color-danger)", bg: "rgba(239,68,68,0.1)", label: "Critical" },
  warning:  { color: "#e8a020", bg: "rgba(232,160,32,0.1)", label: "Warning" },
  info:     { color: "#6b7c6e", bg: "rgba(107,124,110,0.1)", label: "Info" },
};

const BRANDS = ["Victron", "Renogy", "REDARC", "EPEVER", "Enerdrive", "Projecta", "Outback", "SMA", "Fronius", "Other"];

export default function FaultCodesAdminTab() {
  const [codes, setCodes] = useState<FaultCode[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterBrand, setFilterBrand] = useState("All");
  const [filterSeverity, setFilterSeverity] = useState<"all" | "critical" | "warning" | "info">("all");
  const [editingId, setEditingId] = useState<string | "new" | null>(null);
  const [form, setForm] = useState<Omit<FaultCode, "id" | "created_at">>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [toast, setToast] = useState<{ msg: string; type: "success" | "error" } | null>(null);

  const showToast = (msg: string, type: "success" | "error" = "success") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  const fetchCodes = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase.from("fault_codes").select("*").order("brand").order("code");
    if (!error && data) setCodes(data as FaultCode[]);
    setLoading(false);
  }, []);

  useEffect(() => { fetchCodes(); }, [fetchCodes]);

  const openNew = () => {
    setForm(EMPTY_FORM);
    setEditingId("new");
  };

  const openEdit = (fc: FaultCode) => {
    setForm({
      brand: fc.brand,
      code: fc.code,
      title: fc.title,
      severity: fc.severity,
      description: fc.description,
      causes: fc.causes?.length ? fc.causes : [""],
      fix_steps: fc.fix_steps?.length ? fc.fix_steps : [""],
      confidence: fc.confidence ?? 85,
      category: fc.category ?? "",
      affected_products: fc.affected_products ?? [],
      fix_success_rate: fc.fix_success_rate ?? 80,
    });
    setEditingId(fc.id);
  };

  const handleSave = async () => {
    if (!form.brand || !form.code || !form.title || !form.description) {
      showToast("Brand, code, title and description are required.", "error");
      return;
    }
    setSaving(true);
    const payload = {
      ...form,
      causes: form.causes.filter((c) => c.trim()),
      fix_steps: form.fix_steps.filter((s) => s.trim()),
    };

    if (editingId === "new") {
      const { error } = await supabase.from("fault_codes").insert(payload);
      if (error) { showToast("Failed to create fault code.", "error"); }
      else { showToast("Fault code created!"); }
    } else {
      const { error } = await supabase.from("fault_codes").update(payload).eq("id", editingId);
      if (error) { showToast("Failed to update fault code.", "error"); }
      else { showToast("Fault code updated!"); }
    }
    setSaving(false);
    setEditingId(null);
    fetchCodes();
  };

  const handleDelete = async (id: string) => {
    const { error } = await supabase.from("fault_codes").delete().eq("id", id);
    if (error) { showToast("Failed to delete.", "error"); }
    else { showToast("Fault code deleted."); fetchCodes(); }
    setDeleteConfirm(null);
  };

  const updateListItem = (field: "causes" | "fix_steps", index: number, value: string) => {
    setForm((prev) => {
      const arr = [...prev[field]];
      arr[index] = value;
      return { ...prev, [field]: arr };
    });
  };

  const addListItem = (field: "causes" | "fix_steps") => {
    setForm((prev) => ({ ...prev, [field]: [...prev[field], ""] }));
  };

  const removeListItem = (field: "causes" | "fix_steps", index: number) => {
    setForm((prev) => ({ ...prev, [field]: prev[field].filter((_, i) => i !== index) }));
  };

  const allBrands = ["All", ...Array.from(new Set(codes.map((c) => c.brand))).sort()];

  const filtered = codes.filter((c) => {
    if (filterBrand !== "All" && c.brand !== filterBrand) return false;
    if (filterSeverity !== "all" && c.severity !== filterSeverity) return false;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      return c.code.toLowerCase().includes(q) || c.title.toLowerCase().includes(q) || c.brand.toLowerCase().includes(q);
    }
    return true;
  });

  return (
    <div className="flex flex-col gap-5">
      {/* Toast */}
      {toast && (
        <div
          className="fixed top-6 right-6 z-[600] flex items-center gap-2 px-4 py-3 rounded-xl text-sm font-semibold"
          style={toast.type === "success"
            ? { background: "rgba(22,163,74,0.12)", color: "#16a34a", border: "1px solid rgba(22,163,74,0.25)" }
            : { background: "rgba(239,68,68,0.1)", color: "var(--color-danger)", border: "1px solid rgba(239,68,68,0.2)" }
          }
        >
          <i className={`${toast.type === "success" ? "ri-checkbox-circle-line" : "ri-error-warning-line"} text-sm`} />
          {toast.msg}
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Fault Code Database</p>
          <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>{codes.length} codes · Edit, add, or remove fault codes without a code deploy</p>
        </div>
        <button
          onClick={openNew}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap"
          style={{ background: "var(--color-build)" }}
        >
          <i className="ri-add-line" />
          Add Fault Code
        </button>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-2 flex-wrap">
        <div className="relative flex-1 min-w-[200px]">
          <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-sm" style={{ color: "var(--color-ink-faint)" }} />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by code, brand, or title..."
            className="w-full pl-9 pr-4 py-2.5 rounded-xl text-sm focus:outline-none"
            style={{ background: "var(--color-surface-subtle)", border: "1px solid var(--color-surface-border)", color: "var(--color-ink)" }}
          />
        </div>
        <select
          value={filterBrand}
          onChange={(e) => setFilterBrand(e.target.value)}
          className="px-3 py-2.5 rounded-xl text-xs font-semibold focus:outline-none cursor-pointer"
          style={{ background: "var(--color-surface-alt)", border: "1px solid var(--color-border)", color: "var(--color-ink-muted)" }}
        >
          {allBrands.map((b) => <option key={b} value={b}>{b}</option>)}
        </select>
        {(["all", "critical", "warning", "info"] as const).map((s) => (
          <button
            key={s}
            onClick={() => setFilterSeverity(s)}
            className="px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap"
            style={filterSeverity === s
              ? { background: s === "all" ? "var(--color-build-10)" : SEVERITY_CONFIG[s]?.bg, color: s === "all" ? "var(--color-build)" : SEVERITY_CONFIG[s]?.color, border: `1px solid ${s === "all" ? "var(--color-build-20)" : SEVERITY_CONFIG[s]?.color + "40"}` }
              : { background: "var(--color-surface)", color: "var(--color-ink-muted)", border: "1px solid var(--color-border)" }
            }
          >
            {s === "all" ? "All" : SEVERITY_CONFIG[s].label}
          </button>
        ))}
      </div>

      {/* Table */}
      {loading ? (
        <div className="flex items-center justify-center py-16">
          <div className="w-6 h-6 border-2 rounded-full animate-spin" style={{ borderColor: "var(--color-surface-border)", borderTopColor: "var(--color-build)" }} />
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center rounded-2xl" style={{ border: "1px dashed var(--color-border)" }}>
          <i className="ri-error-warning-line text-3xl mb-3" style={{ color: "#c0c8c2" }} />
          <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>No fault codes found</p>
          <button onClick={openNew} className="text-xs font-bold cursor-pointer mt-2" style={{ color: "var(--color-build)" }}>Add the first one →</button>
        </div>
      ) : (
        <div className="rounded-xl border overflow-hidden" style={{ borderColor: "var(--color-surface-border)" }}>
          <table className="w-full text-xs">
            <thead>
              <tr style={{ background: "var(--color-surface-muted)", borderBottom: "1px solid var(--color-border)" }}>
                <th className="text-left px-4 py-3 font-bold" style={{ color: "var(--color-ink-faint)" }}>Brand / Code</th>
                <th className="text-left px-4 py-3 font-bold" style={{ color: "var(--color-ink-faint)" }}>Title</th>
                <th className="text-left px-4 py-3 font-bold" style={{ color: "var(--color-ink-faint)" }}>Severity</th>
                <th className="text-left px-4 py-3 font-bold" style={{ color: "var(--color-ink-faint)" }}>Confidence</th>
                <th className="text-left px-4 py-3 font-bold" style={{ color: "var(--color-ink-faint)" }}>Causes</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {filtered.map((fc, i) => {
                const sev = SEVERITY_CONFIG[fc.severity];
                return (
                  <tr
                    key={fc.id}
                    style={{ borderBottom: i < filtered.length - 1 ? "1px solid #f0ece4" : "none", background: "var(--color-surface)" }}
                    onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "#faf8f4"; }}
                    onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "#fff"; }}
                  >
                    <td className="px-4 py-3">
                      <div className="flex flex-col gap-0.5">
                        <span className="font-bold" style={{ color: "var(--color-ink)" }}>{fc.brand}</span>
                        <span className="font-mono text-[10px]" style={{ color: "var(--color-ink-muted)" }}>{fc.code}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3" style={{ color: "var(--color-ink)", maxWidth: "220px" }}>
                      <p className="truncate">{fc.title}</p>
                      <p className="text-[10px] truncate" style={{ color: "var(--color-ink-faint)" }}>{fc.description}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-0.5 rounded-full text-[9px] font-bold" style={{ background: sev.bg, color: sev.color }}>
                        {sev.label}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <div className="w-16 h-1.5 rounded-full" style={{ background: "#f0ece4" }}>
                          <div className="h-full rounded-full" style={{ width: `${fc.confidence}%`, background: "var(--color-build)" }} />
                        </div>
                        <span style={{ color: "var(--color-ink-muted)" }}>{fc.confidence}%</span>
                      </div>
                    </td>
                    <td className="px-4 py-3" style={{ color: "var(--color-ink-faint)" }}>
                      {fc.causes?.length ?? 0} causes · {fc.fix_steps?.length ?? 0} steps
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5 justify-end">
                        <button
                          onClick={() => openEdit(fc)}
                          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap"
                          style={{ background: "var(--color-build-10)", color: "var(--color-build)", border: "1px solid var(--color-build-20)" }}
                        >
                          <i className="ri-edit-line text-[10px]" />Edit
                        </button>
                        <button
                          onClick={() => setDeleteConfirm(fc.id)}
                          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap"
                          style={{ background: "rgba(239,68,68,0.08)", color: "var(--color-danger)", border: "1px solid rgba(239,68,68,0.2)" }}
                        >
                          <i className="ri-delete-bin-line text-[10px]" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Delete confirm */}
      {deleteConfirm && (
        <div className="fixed inset-0 z-[500] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4" onClick={() => setDeleteConfirm(null)}>
          <div className="bg-[var(--color-card)] rounded-2xl border w-full max-w-sm p-6 flex flex-col gap-4" onClick={(e) => e.stopPropagation()} style={{ borderColor: "var(--color-surface-border)" }}>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 flex items-center justify-center rounded-xl" style={{ background: "rgba(239,68,68,0.1)" }}>
                <i className="ri-delete-bin-line text-sm" style={{ color: "var(--color-danger)" }} />
              </div>
              <div>
                <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Delete fault code?</p>
                <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>This cannot be undone.</p>
              </div>
            </div>
            <div className="flex gap-2">
              <button onClick={() => setDeleteConfirm(null)} className="flex-1 py-2.5 rounded-xl text-xs font-semibold border cursor-pointer whitespace-nowrap" style={{ borderColor: "var(--color-surface-border)", color: "var(--color-ink-muted)" }}>Cancel</button>
              <button onClick={() => handleDelete(deleteConfirm)} className="flex-1 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap" style={{ background: "var(--color-danger)" }}>Delete</button>
            </div>
          </div>
        </div>
      )}

      {/* Edit / Create modal */}
      {editingId !== null && (
        <div className="fixed inset-0 z-[500] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4" onClick={() => setEditingId(null)}>
          <div
            className="rounded-2xl border w-full max-w-2xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
            style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b sticky top-0 z-10" style={{ borderColor: "var(--color-surface-border)", background: "var(--color-card)" }}>
              <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>
                {editingId === "new" ? "Add Fault Code" : "Edit Fault Code"}
              </p>
              <button onClick={() => setEditingId(null)} className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer" style={{ color: "var(--color-ink-faint)" }}>
                <i className="ri-close-line text-sm" />
              </button>
            </div>

            <div className="p-5 flex flex-col gap-4">
              {/* Brand + Code + Severity row */}
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-widest block mb-1.5" style={{ color: "var(--color-ink-faint)" }}>Brand *</label>
                  <select
                    value={form.brand}
                    onChange={(e) => setForm((p) => ({ ...p, brand: e.target.value }))}
                    className="w-full px-3 py-2.5 rounded-xl text-sm focus:outline-none cursor-pointer"
                    style={{ background: "var(--color-surface-subtle)", border: "1px solid var(--color-surface-border)", color: "var(--color-ink)" }}
                  >
                    <option value="">Select brand</option>
                    {BRANDS.map((b) => <option key={b} value={b}>{b}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-widest block mb-1.5" style={{ color: "var(--color-ink-faint)" }}>Code *</label>
                  <input
                    type="text"
                    value={form.code}
                    onChange={(e) => setForm((p) => ({ ...p, code: e.target.value }))}
                    placeholder="e.g. Error 38"
                    className="w-full px-3 py-2.5 rounded-xl text-sm focus:outline-none"
                    style={{ background: "var(--color-surface-subtle)", border: "1px solid var(--color-surface-border)", color: "var(--color-ink)" }}
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-widest block mb-1.5" style={{ color: "var(--color-ink-faint)" }}>Severity *</label>
                  <select
                    value={form.severity}
                    onChange={(e) => setForm((p) => ({ ...p, severity: e.target.value as FaultCode["severity"] }))}
                    className="w-full px-3 py-2.5 rounded-xl text-sm focus:outline-none cursor-pointer"
                    style={{ background: "var(--color-surface-subtle)", border: "1px solid var(--color-surface-border)", color: "var(--color-ink)" }}
                  >
                    <option value="critical">Critical</option>
                    <option value="warning">Warning</option>
                    <option value="info">Info</option>
                  </select>
                </div>
              </div>

              {/* Title */}
              <div>
                <label className="text-[10px] font-bold uppercase tracking-widest block mb-1.5" style={{ color: "var(--color-ink-faint)" }}>Title *</label>
                <input
                  type="text"
                  value={form.title}
                  onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                  placeholder="Short descriptive title"
                  className="w-full px-3 py-2.5 rounded-xl text-sm focus:outline-none"
                  style={{ background: "var(--color-surface-subtle)", border: "1px solid var(--color-surface-border)", color: "var(--color-ink)" }}
                />
              </div>

              {/* Description */}
              <div>
                <label className="text-[10px] font-bold uppercase tracking-widest block mb-1.5" style={{ color: "var(--color-ink-faint)" }}>Description *</label>
                <textarea
                  value={form.description}
                  onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                  placeholder="What does this error mean?"
                  rows={2}
                  className="w-full px-3 py-2.5 rounded-xl text-sm focus:outline-none resize-none"
                  style={{ background: "var(--color-surface-subtle)", border: "1px solid var(--color-surface-border)", color: "var(--color-ink)" }}
                />
              </div>

              {/* Causes */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-[10px] font-bold uppercase tracking-widest" style={{ color: "var(--color-ink-faint)" }}>Likely Causes</label>
                  <button onClick={() => addListItem("causes")} className="text-[10px] font-bold cursor-pointer" style={{ color: "var(--color-build)" }}>+ Add cause</button>
                </div>
                <div className="flex flex-col gap-2">
                  {form.causes.map((c, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <span className="text-[10px] font-bold w-4 flex-shrink-0 text-center" style={{ color: "var(--color-ink-faint)" }}>{i + 1}</span>
                      <input
                        type="text"
                        value={c}
                        onChange={(e) => updateListItem("causes", i, e.target.value)}
                        placeholder={`Cause ${i + 1}`}
                        className="flex-1 px-3 py-2 rounded-xl text-xs focus:outline-none"
                        style={{ background: "var(--color-surface-subtle)", border: "1px solid var(--color-surface-border)", color: "var(--color-ink)" }}
                      />
                      {form.causes.length > 1 && (
                        <button onClick={() => removeListItem("causes", i)} className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer flex-shrink-0" style={{ color: "var(--color-danger)" }}>
                          <i className="ri-close-line text-xs" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Fix steps */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-[10px] font-bold uppercase tracking-widest" style={{ color: "var(--color-ink-faint)" }}>Fix Steps</label>
                  <button onClick={() => addListItem("fix_steps")} className="text-[10px] font-bold cursor-pointer" style={{ color: "var(--color-build)" }}>+ Add step</button>
                </div>
                <div className="flex flex-col gap-2">
                  {form.fix_steps.map((s, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <span className="text-[10px] font-bold w-4 flex-shrink-0 text-center" style={{ color: "var(--color-ink-faint)" }}>{i + 1}</span>
                      <input
                        type="text"
                        value={s}
                        onChange={(e) => updateListItem("fix_steps", i, e.target.value)}
                        placeholder={`Step ${i + 1}`}
                        className="flex-1 px-3 py-2 rounded-xl text-xs focus:outline-none"
                        style={{ background: "var(--color-surface-subtle)", border: "1px solid var(--color-surface-border)", color: "var(--color-ink)" }}
                      />
                      {form.fix_steps.length > 1 && (
                        <button onClick={() => removeListItem("fix_steps", i)} className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer flex-shrink-0" style={{ color: "var(--color-danger)" }}>
                          <i className="ri-close-line text-xs" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Confidence + Category row */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-widest block mb-1.5" style={{ color: "var(--color-ink-faint)" }}>Confidence ({form.confidence}%)</label>
                  <input
                    type="range"
                    min={50}
                    max={100}
                    value={form.confidence}
                    onChange={(e) => setForm((p) => ({ ...p, confidence: Number(e.target.value) }))}
                    className="w-full cursor-pointer"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-widest block mb-1.5" style={{ color: "var(--color-ink-faint)" }}>Category</label>
                  <input
                    type="text"
                    value={form.category ?? ""}
                    onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
                    placeholder="e.g. solar, battery"
                    className="w-full px-3 py-2.5 rounded-xl text-sm focus:outline-none"
                    style={{ background: "var(--color-surface-subtle)", border: "1px solid var(--color-surface-border)", color: "var(--color-ink)" }}
                  />
                </div>
              </div>

              {/* Actions */}
              <div className="flex gap-2 pt-2 border-t" style={{ borderColor: "var(--color-surface-border)" }}>
                <button
                  onClick={() => setEditingId(null)}
                  className="flex-1 py-2.5 rounded-xl text-xs font-semibold border cursor-pointer whitespace-nowrap"
                  style={{ borderColor: "var(--color-surface-border)", color: "var(--color-ink-muted)" }}
                >
                  Cancel
                </button>
                <button
                  onClick={handleSave}
                  disabled={saving}
                  className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap disabled:opacity-50"
                  style={{ background: "var(--color-build)" }}
                >
                  {saving ? (
                    <><div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />Saving...</>
                  ) : (
                    <><i className="ri-save-line text-[10px]" />{editingId === "new" ? "Create Fault Code" : "Save Changes"}</>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
