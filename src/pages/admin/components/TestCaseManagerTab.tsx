import { useState, useEffect, useCallback, useMemo } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { usePalette } from "@/hooks/usePalette";
import { useAccordion } from "@/hooks/useAccordion";
import ScanSeedPanel from "./ScanSeedPanel";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

type TCStatus = "untested" | "in_testing" | "passed" | "failed" | "needs_retest";
type TCPriority = "critical" | "standard" | "low";

interface TestCase {
  id: string;
  feature_id: string;
  feature_label: string;
  scenario: string;
  expected_result: string;
  preconditions: string | null;
  priority: TCPriority;
  requires_dual_validation: boolean;
  status: TCStatus;
  claimed_by: string | null;
  claimed_at: string | null;
  last_tested_at: string | null;
  tester_notes: string | null;
  fail_reason: string | null;
  archived: boolean;
  created_at: string;
  sort_order: number;
}

interface FeatureOption { id: string; label: string; category: string; }

const PRIORITY_CFG: Record<TCPriority, { label: string; color: string; bg: string; border: string; order: number }> = {
  critical: { label: "Critical", color: "var(--color-danger)", bg: "rgba(239,68,68,0.08)", border: "rgba(239,68,68,0.25)", order: 0 },
  standard: { label: "Standard", color: "var(--color-warning)", bg: "rgba(249,115,22,0.08)", border: "rgba(249,115,22,0.25)", order: 1 },
  low:      { label: "Low",      color: "var(--color-ink-faint)", bg: "rgba(160,176,164,0.1)", border: "rgba(160,176,164,0.3)", order: 2 },
};

const STATUS_CFG: Record<TCStatus, { label: string; color: string; icon: string }> = {
  untested:     { label: "Untested",     color: "var(--color-ink-faint)", icon: "ri-circle-line" },
  in_testing:   { label: "In Testing",   color: "#eab308", icon: "ri-loader-3-line" },
  passed:       { label: "Passed",       color: "var(--color-success)", icon: "ri-check-double-line" },
  failed:       { label: "Failed",       color: "var(--color-danger)", icon: "ri-close-circle-line" },
  needs_retest: { label: "Needs Retest", color: "#a78bfa", icon: "ri-refresh-line" },
};

const EMPTY_FORM = {
  feature_id: "",
  feature_label: "",
  scenario: "",
  expected_result: "",
  preconditions: "",
  priority: "standard" as TCPriority,
  requires_dual_validation: false,
  sort_order: 0,
};

function timeSince(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const d = Math.floor(diff / 86400000);
  if (d === 0) return "Today";
  if (d < 7) return `${d}d ago`;
  if (d < 30) return `${Math.floor(d / 7)}w ago`;
  return `${Math.floor(d / 30)}mo ago`;
}

function highlight(str: string, q: string): string {
  if (!q.trim()) return str;
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return str.replace(new RegExp(`(${escaped})`, "gi"), "|||$1|||");
}

function Highlighted({ text, query }: { text: string; query: string }) {
  if (!query.trim()) return <>{text}</>;
  const parts = highlight(text, query).split("|||");
  return (
    <>
      {parts.map((p, i) =>
        p.toLowerCase() === query.toLowerCase()
          ? <mark key={i} className="bg-[color-mix(in_srgb,var(--color-warning)_20%,transparent)] text-[var(--color-warning)] rounded px-0.5">{p}</mark>
          : <span key={i}>{p}</span>
      )}
    </>
  );
}

interface CaseFormProps {
  features: FeatureOption[];
  initial?: Partial<typeof EMPTY_FORM>;
  onSave: (data: typeof EMPTY_FORM) => Promise<void>;
  onCancel: () => void;
  accent: string; border: string; text: string; textMuted: string; textFaint: string;
  saving: boolean;
  // Optional hooks for dupe detection
  onFeatureIdChange?: (id: string) => void;
  onScenarioChangeHook?: (scenario: string) => void;
}

function CaseForm({ features, initial, onSave, onCancel, accent, border, text, textMuted, textFaint, saving, onFeatureIdChange, onScenarioChangeHook }: CaseFormProps) {
  const [form, setForm] = useState({ ...EMPTY_FORM, ...initial });

  const handleFeatureChange = (id: string) => {
    const feat = features.find((f) => f.id === id);
    setForm((prev) => ({ ...prev, feature_id: id, feature_label: feat?.label ?? "" }));
    onFeatureIdChange?.(id);
  };

  const valid = form.feature_id && form.scenario.trim().length > 5 && form.expected_result.trim().length > 5;

  return (
    <div className="flex flex-col gap-4">
      <div>
        <label className="block text-[10px] font-black uppercase tracking-widest mb-1.5" style={{ color: textFaint }}>
          Feature <span className="text-[var(--color-danger)]">*</span>
        </label>
        <select
          value={form.feature_id}
          onChange={(e) => handleFeatureChange(e.target.value)}
          className="w-full rounded-xl px-3 py-2.5 text-xs focus:outline-none cursor-pointer"
          style={{ background: "var(--color-surface-muted)", border: `1px solid ${border}`, color: text }}
        >
          <option value="">— Select a feature —</option>
          {features.map((f) => (
            <option key={f.id} value={f.id}>{f.category} / {f.label}</option>
          ))}
        </select>
      </div>
      <div>
        <label className="block text-[10px] font-black uppercase tracking-widest mb-1.5" style={{ color: textFaint }}>
          Scenario / What to test <span className="text-[var(--color-danger)]">*</span>
        </label>
        <textarea
          value={form.scenario}
          onChange={(e) => { setForm((p) => ({ ...p, scenario: e.target.value })); onScenarioChangeHook?.(e.target.value); }}
          placeholder="e.g. Add a load item, set watts to 150, verify it appears in the summary bar"
          rows={3} maxLength={500}
          className="w-full rounded-xl px-3 py-2.5 text-xs resize-none focus:outline-none"
          style={{ background: "var(--color-surface-muted)", border: `1px solid ${border}`, color: text }}
        />
        <p className="text-[10px] text-right mt-0.5" style={{ color: textFaint }}>{form.scenario.length}/500</p>
      </div>
      <div>
        <label className="block text-[10px] font-black uppercase tracking-widest mb-1.5" style={{ color: textFaint }}>
          Expected Result <span className="text-[var(--color-danger)]">*</span>
        </label>
        <textarea
          value={form.expected_result}
          onChange={(e) => setForm((p) => ({ ...p, expected_result: e.target.value }))}
          placeholder="e.g. Summary bar updates in real-time, total watts increases by 150"
          rows={2} maxLength={500}
          className="w-full rounded-xl px-3 py-2.5 text-xs resize-none focus:outline-none"
          style={{ background: "var(--color-surface-muted)", border: `1px solid ${border}`, color: text }}
        />
      </div>
      <div>
        <label className="block text-[10px] font-black uppercase tracking-widest mb-1.5" style={{ color: textFaint }}>
          Pre-conditions / Setup Notes
          <span className="ml-1.5 text-[9px] font-normal normal-case" style={{ color: textFaint }}>Optional — shown to tester before they start</span>
        </label>
        <textarea
          value={form.preconditions ?? ""}
          onChange={(e) => setForm((p) => ({ ...p, preconditions: e.target.value }))}
          placeholder="e.g. Must be logged in as a user with at least one saved system"
          rows={2} maxLength={300}
          className="w-full rounded-xl px-3 py-2.5 text-xs resize-none focus:outline-none"
          style={{ background: "var(--color-surface-muted)", border: `1px solid ${border}`, color: text }}
        />
      </div>
      <div className="flex items-start gap-6 flex-wrap">
        <div className="flex-1 min-w-0">
          <label className="block text-[10px] font-black uppercase tracking-widest mb-1.5" style={{ color: textFaint }}>Priority</label>
          <div className="flex gap-2 flex-wrap">
            {(["critical", "standard", "low"] as TCPriority[]).map((p) => {
              const cfg = PRIORITY_CFG[p];
              return (
                <button key={p} type="button" onClick={() => setForm((prev) => ({ ...prev, priority: p }))}
                  className="px-3 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer whitespace-nowrap"
                  style={form.priority === p ? { background: cfg.bg, borderColor: cfg.border, color: cfg.color } : { background: "transparent", borderColor: border, color: textFaint }}>
                  {cfg.label}
                </button>
              );
            })}
          </div>
        </div>
        <div className="flex-shrink-0">
          <label className="block text-[10px] font-black uppercase tracking-widest mb-1.5" style={{ color: textFaint }}>Dual Validation</label>
          <button type="button" onClick={() => setForm((p) => ({ ...p, requires_dual_validation: !p.requires_dual_validation }))}
            className="flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer whitespace-nowrap"
            style={form.requires_dual_validation ? { background: "rgba(167,139,250,0.08)", borderColor: "rgba(167,139,250,0.3)", color: "#a78bfa" } : { background: "transparent", borderColor: border, color: textFaint }}>
            <i className="ri-user-2-line text-xs" />
            {form.requires_dual_validation ? "Required" : "Not required"}
          </button>
          <p className="text-[10px] mt-1" style={{ color: textFaint }}>Requires 2 testers to pass</p>
        </div>
      </div>
      <div>
        <label className="block text-[10px] font-black uppercase tracking-widest mb-1.5" style={{ color: textFaint }}>Sort Order</label>
        <div className="flex items-center gap-3">
          <input
            type="number" value={form.sort_order}
            onChange={(e) => setForm((p) => ({ ...p, sort_order: parseInt(e.target.value) || 0 }))}
            className="w-24 rounded-xl px-3 py-2 text-xs focus:outline-none"
            style={{ background: "var(--color-surface-muted)", border: `1px solid ${border}`, color: text }}
          />
          <div className="flex gap-1">
            {[0, 10, 20, 50, 99].map((v) => (
              <button key={v} type="button" onClick={() => setForm((p) => ({ ...p, sort_order: v }))}
                className="px-2 py-1 rounded-lg text-[10px] font-bold cursor-pointer transition-colors whitespace-nowrap"
                style={{ background: form.sort_order === v ? `color-mix(in srgb, #000 10%, transparent)` : "var(--color-surface-muted)", color: form.sort_order === v ? text : textFaint }}>
                {v}
              </button>
            ))}
          </div>
        </div>
        <p className="text-[10px] mt-1" style={{ color: textFaint }}>
          Lower = first within feature group. Critical cases should be 0–10, standard 10–50, low 50+
        </p>
      </div>
      <div className="flex items-center gap-2 pt-2">
        <button type="button" onClick={onCancel}
          className="flex-1 py-2.5 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap"
          style={{ border: `1px solid ${border}`, color: textMuted }}>
          Cancel
        </button>
        <button type="button" onClick={() => onSave(form)} disabled={saving || !valid}
          className="flex-1 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer disabled:opacity-40 whitespace-nowrap"
          style={{ background: accent }}>
          {saving ? "Saving…" : "Save Test Case"}
        </button>
      </div>
    </div>
  );
}

// Extended form with duplicate detection
interface CaseFormWithDupeCheckProps extends CaseFormProps {
  dupeWarning: { scenario: string; featureLabel: string }[];
  checkingDupes: boolean;
  onScenarioChange: (scenario: string, featureId: string) => void;
}

function CaseFormWithDupeCheck({ dupeWarning, checkingDupes, onScenarioChange, ...formProps }: CaseFormWithDupeCheckProps) {
  const [localFeatureId, setLocalFeatureId] = useState("");
  const { accent, border, textMuted, textFaint } = formProps;

  return (
    <div className="flex flex-col gap-4">
      <CaseForm
        {...formProps}
        onFeatureIdChange={(id) => setLocalFeatureId(id)}
        onScenarioChangeHook={(scenario) => onScenarioChange(scenario, localFeatureId)}
      />
      {/* Duplicate warning */}
      {(checkingDupes || dupeWarning.length > 0) && (
        <div className="rounded-xl p-3" style={{ background: "rgba(234,179,8,0.06)", border: "1px solid rgba(234,179,8,0.25)" }}>
          {checkingDupes ? (
            <p className="text-[10px]" style={{ color: textMuted }}>Checking for similar cases…</p>
          ) : (
            <>
              <p className="text-[10px] font-bold mb-2" style={{ color: "#92400e" }}>
                <i className="ri-error-warning-line mr-1" />
                {dupeWarning.length} similar case{dupeWarning.length !== 1 ? "s" : ""} already exist for this feature:
              </p>
              <div className="flex flex-col gap-1">
                {dupeWarning.map((d, i) => (
                  <div key={i} className="px-2 py-1.5 rounded-lg flex items-start gap-2" style={{ background: "rgba(255,255,255,0.7)" }}>
                    <i className="ri-file-copy-line text-[10px] mt-0.5 flex-shrink-0" style={{ color: "#a78bfa" }} />
                    <p className="text-[10px] leading-snug" style={{ color: textMuted }}>{d.scenario}</p>
                  </div>
                ))}
              </div>
              <p className="text-[10px] mt-2" style={{ color: textMuted }}>You can still create this case if it’s genuinely different.</p>
            </>
          )}
        </div>
      )}
    </div>
  );
}

// Drag-and-drop sortable case row wrapper
function SortableCaseRow({ id, children }: { id: string; children: (dragHandleProps: React.HTMLAttributes<HTMLDivElement>) => React.ReactNode }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    position: "relative" as const,
    zIndex: isDragging ? 10 : undefined,
  };
  return (
    <div ref={setNodeRef} style={style}>
      {children({ ...attributes, ...listeners })}
    </div>
  );
}

interface OverdueClaim {
  id: string;
  scenario: string;
  feature_label: string;
  claimed_by: string;
  claimed_at: string;
  claimedByEmail?: string;
}

export default function TestCaseManagerTab() {
  const { user } = useAuth();
  const palette = usePalette();
  const [cases, setCases] = useState<TestCase[]>([]);
  const [features, setFeatures] = useState<FeatureOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [showScanPanel, setShowScanPanel] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [filterFeature, setFilterFeature] = useState("all");
  const [filterStatus, setFilterStatus] = useState<TCStatus | "all">("all");
  const [showArchived, setShowArchived] = useState(false);
  const [search, setSearch] = useState("");
  const [toast, setToast] = useState<{ msg: string; ok: boolean } | null>(null);
  const [overdueClaims, setOverdueClaims] = useState<OverdueClaim[]>([]);
  const [releasingId, setReleasingId] = useState<string | null>(null);
  const [lastScanned, setLastScanned] = useState<Date | null>(null);
  const [confirmReset, setConfirmReset] = useState<{ featureId: string; featureLabel: string; count: number } | null>(null);
  const [confirmBulkArchive, setConfirmBulkArchive] = useState<{ featureId: string; featureLabel: string; count: number } | null>(null);
  // Duplicate detection: track similar cases when creating new
  const [dupeWarning, setDupeWarning] = useState<{ scenario: string; featureLabel: string }[]>([]);
  const [checkingDupes, setCheckingDupes] = useState(false);

  const accent = palette.learn;
  const border = "var(--color-border)";
  const text = "var(--color-ink)";
  const textMuted = "var(--color-ink-muted)";
  const textFaint = "var(--color-ink-faint)";
  const cardBg = "var(--color-card)";
  const sidebarBg = "var(--color-surface-muted)";

  // DnD sensors
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const handleDragEnd = useCallback(async (event: DragEndEvent, featureCases: TestCase[]) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = featureCases.findIndex((c) => c.id === active.id);
    const newIndex = featureCases.findIndex((c) => c.id === over.id);
    if (oldIndex === -1 || newIndex === -1) return;
    const reordered = arrayMove(featureCases, oldIndex, newIndex);
    // Optimistically update local state
    setCases((prev) => {
      const otherCases = prev.filter((c) => !featureCases.map((fc) => fc.id).includes(c.id));
      return [...otherCases, ...reordered.map((c, i) => ({ ...c, sort_order: i * 10 }))];
    });
    // Persist all reordered sort_orders to DB
    await Promise.all(
      reordered.map((c, i) =>
        supabase.from("test_cases").update({ sort_order: i * 10, updated_at: new Date().toISOString() }).eq("id", c.id)
      )
    );
    showToast("Order saved");
  }, []);

  const showToast = (msg: string, ok = true) => {
    setToast({ msg, ok });
    setTimeout(() => setToast(null), 3000);
  };

  const fetchAll = useCallback(async () => {
    setLoading(true);
    const [casesRes, featuresRes] = await Promise.all([
      supabase.from("test_cases").select("*").order("feature_label").order("priority").order("sort_order"),
      supabase.from("feature_status").select("id, label, category").order("category").order("sort_order"),
    ]);
    if (casesRes.data) setCases(casesRes.data as TestCase[]);
    if (featuresRes.data) setFeatures(featuresRes.data as FeatureOption[]);

    const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const { data: overdue } = await supabase
      .from("test_cases").select("id, scenario, feature_label, claimed_by, claimed_at")
      .eq("status", "in_testing").lt("claimed_at", cutoff);

    if (overdue && overdue.length > 0) {
      const ids = [...new Set((overdue as { claimed_by: string }[]).map((o) => o.claimed_by))];
      const { data: profiles } = await supabase.from("profiles").select("id, display_name, email").in("id", ids);
      const profileMap = new Map<string, string>();
      (profiles ?? []).forEach((p: { id: string; display_name: string | null; email: string }) => {
        profileMap.set(p.id, p.display_name ?? p.email);
      });
      setOverdueClaims((overdue as { id: string; scenario: string; feature_label: string; claimed_by: string; claimed_at: string }[]).map((o) => ({
        ...o, claimedByEmail: profileMap.get(o.claimed_by) ?? o.claimed_by.slice(0, 8),
      })));
    } else {
      setOverdueClaims([]);
    }
    setLoading(false);
  }, []);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  const handleCreate = async (form: typeof EMPTY_FORM) => {
    setSaving(true);
    const { error } = await supabase.from("test_cases").insert({
      ...form, preconditions: form.preconditions || null,
      status: "untested", archived: false,
      created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
    });
    setSaving(false);
    if (error) { showToast("Failed to create", false); return; }
    await fetchAll(); setShowCreate(false); showToast("Test case created");
  };

  const handleEdit = async (id: string, form: typeof EMPTY_FORM) => {
    setSaving(true);
    const { error } = await supabase.from("test_cases").update({
      ...form, preconditions: form.preconditions || null, updated_at: new Date().toISOString(),
    }).eq("id", id);
    setSaving(false);
    if (error) { showToast("Failed to update", false); return; }
    await fetchAll(); setEditingId(null); showToast("Updated");
  };

  const handleAdminReleaseClaim = async (caseId: string) => {
    setReleasingId(caseId);
    const { error } = await supabase.from("test_cases").update({
      status: "untested", claimed_by: null, claimed_at: null, updated_at: new Date().toISOString(),
    }).eq("id", caseId);
    setReleasingId(null);
    if (error) { showToast("Release failed", false); return; }
    setOverdueClaims((prev) => prev.filter((c) => c.id !== caseId));
    setCases((prev) => prev.map((c) => c.id === caseId ? { ...c, status: "untested" as TCStatus, claimed_by: null, claimed_at: null } : c));
    showToast("Claim released — case returned to queue");
  };

  const handleResetToNeeds = async (id: string) => {
    const { error } = await supabase.from("test_cases").update({
      status: "needs_retest", claimed_by: null, claimed_at: null,
      tester_notes: null, fail_reason: null, updated_at: new Date().toISOString(),
    }).eq("id", id);
    if (error) { showToast("Failed to reset", false); return; }
    setCases((prev) => prev.map((c) => c.id === id ? { ...c, status: "needs_retest", claimed_by: null, claimed_at: null } : c));
    showToast("Reset to needs_retest");
  };

  const handleArchive = async (id: string, archive: boolean) => {
    const { error } = await supabase.from("test_cases").update({
      archived: archive,
      archived_at: archive ? new Date().toISOString() : null,
      archived_by: archive ? user?.id : null,
      updated_at: new Date().toISOString(),
    }).eq("id", id);
    if (error) { showToast("Failed", false); return; }
    setCases((prev) => prev.map((c) => c.id === id ? { ...c, archived: archive } : c));
    showToast(archive ? "Archived" : "Restored");
  };

  const handleBulkResetFeature = (featureId: string, featureLabel: string) => {
    const count = cases.filter((c) => c.feature_id === featureId && !c.archived).length;
    setConfirmReset({ featureId, featureLabel, count });
  };

  const handleBulkArchiveFeature = (featureId: string, featureLabel: string) => {
    const count = cases.filter((c) => c.feature_id === featureId && !c.archived).length;
    setConfirmBulkArchive({ featureId, featureLabel, count });
  };

  const executeBulkArchive = async () => {
    if (!confirmBulkArchive) return;
    const { featureId, featureLabel } = confirmBulkArchive;
    setConfirmBulkArchive(null);
    const { error } = await supabase.from("test_cases").update({
      archived: true,
      archived_at: new Date().toISOString(),
      archived_by: user?.id,
      updated_at: new Date().toISOString(),
    }).eq("feature_id", featureId).neq("archived", true);
    if (error) { showToast("Bulk archive failed", false); return; }
    await fetchAll();
    showToast(`All cases archived for "${featureLabel}"`);
  };

  // Duplicate detection when creating a new case
  const checkForDuplicates = useCallback(async (scenario: string, featureId: string) => {
    if (scenario.trim().length < 10 || !featureId) { setDupeWarning([]); return; }
    setCheckingDupes(true);
    const { data } = await supabase
      .from("test_cases")
      .select("scenario, feature_label")
      .eq("feature_id", featureId)
      .neq("archived", true)
      .limit(20);
    if (data) {
      const scenWords = scenario.toLowerCase().split(/\s+/).filter((w) => w.length > 4);
      const matches = (data as { scenario: string; feature_label: string }[]).filter((c) => {
        const caseWords = c.scenario.toLowerCase().split(/\s+/);
        const matchCount = scenWords.filter((w) => caseWords.some((cw) => cw.includes(w) || w.includes(cw))).length;
        return matchCount >= Math.ceil(scenWords.length * 0.5);
      });
      setDupeWarning(matches);
    }
    setCheckingDupes(false);
  }, []);

  const executeBulkReset = async () => {
    if (!confirmReset) return;
    const { featureId, featureLabel } = confirmReset;
    setConfirmReset(null);
    const { error } = await supabase.from("test_cases").update({
      status: "needs_retest", claimed_by: null, claimed_at: null, updated_at: new Date().toISOString(),
    }).eq("feature_id", featureId).neq("archived", true);
    if (error) { showToast("Bulk reset failed", false); return; }
    await supabase.from("feature_status").update({ test_status: "needs_retest", updated_at: new Date().toISOString() }).eq("id", featureId);
    await fetchAll();
    showToast(`All cases reset for "${featureLabel}"`);
  };



  // Accordion — one group open at a time, collapsed by default, persisted
  const groupKeys = useMemo(() => Object.keys(
    cases.reduce<Record<string, boolean>>((acc, c) => { acc[`${c.feature_id}|||${c.feature_label}`] = true; return acc; }, {})
  ), [cases]);
  const accordion = useAccordion("admin-test-case-accordion", groupKeys);

  // When search is active, expand ALL groups (override accordion)
  const searchActive = search.trim().length > 0;

  // Filtered + searched cases
  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    return cases.filter((c) => {
      if (!showArchived && c.archived) return false;
      if (showArchived && !c.archived) return false;
      if (filterFeature !== "all" && c.feature_id !== filterFeature) return false;
      if (filterStatus !== "all" && c.status !== filterStatus) return false;
      if (q) {
        return (
          c.scenario.toLowerCase().includes(q) ||
          c.expected_result.toLowerCase().includes(q) ||
          c.feature_label.toLowerCase().includes(q) ||
          (c.preconditions ?? "").toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [cases, showArchived, filterFeature, filterStatus, search]);

  // Sort within groups: critical first, then by sort_order
  const grouped = useMemo(() => {
    return filtered.reduce<Record<string, TestCase[]>>((acc, c) => {
      const key = `${c.feature_id}|||${c.feature_label}`;
      if (!acc[key]) acc[key] = [];
      acc[key].push(c);
      return acc;
    }, {});
  }, [filtered]);

  const stats = {
    total: cases.filter((c) => !c.archived).length,
    untested: cases.filter((c) => !c.archived && c.status === "untested").length,
    passing: cases.filter((c) => !c.archived && c.status === "passed").length,
    failing: cases.filter((c) => !c.archived && c.status === "failed").length,
    needsRetest: cases.filter((c) => !c.archived && c.status === "needs_retest").length,
    archived: cases.filter((c) => c.archived).length,
  };

  const uniqueFeatureIds = [...new Set(cases.filter((c) => !c.archived).map((c) => c.feature_id))];
  const matchCount = filtered.length;

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h2 className="text-lg font-extrabold" style={{ color: text }}>Test Case Manager</h2>
          <p className="text-xs mt-0.5" style={{ color: textMuted }}>
            Create, edit, archive, and reset test cases. Bulk-reset by feature after a deploy.
          </p>
          {lastScanned && (
            <p className="text-[10px] mt-1 flex items-center gap-1" style={{ color: textFaint }}>
              <i className="ri-radar-line text-[10px]" />
              Last scanned: {lastScanned.toLocaleDateString("en-AU", { day: "numeric", month: "short" })} at {lastScanned.toLocaleTimeString("en-AU", { hour: "2-digit", minute: "2-digit" })}
            </p>
          )}
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button onClick={fetchAll} disabled={loading}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap disabled:opacity-50"
            style={{ border: `1px solid ${border}`, color: textMuted, background: cardBg }}>
            <i className={`ri-refresh-line text-xs ${loading ? "animate-spin" : ""}`} />Refresh
          </button>
          <button onClick={() => { setShowScanPanel((v) => !v); setShowCreate(false); }}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap"
            style={{ background: showScanPanel ? `${accent}15` : "var(--color-surface-muted)", border: `1px solid ${showScanPanel ? `${accent}30` : border}`, color: showScanPanel ? accent : textMuted }}>
            <i className="ri-radar-line text-xs" />Auto-Scan
          </button>
          <button onClick={() => { setShowCreate(true); setEditingId(null); setShowScanPanel(false); }}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap"
            style={{ background: accent }}>
            <i className="ri-add-line text-xs" />New Test Case
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
        {[
          { label: "Total Active", value: stats.total, color: accent },
          { label: "Untested", value: stats.untested, color: "var(--color-ink-faint)" },
          { label: "Passing", value: stats.passing, color: "var(--color-success)" },
          { label: "Failing", value: stats.failing, color: "var(--color-danger)" },
          { label: "Needs Retest", value: stats.needsRetest, color: "#a78bfa" },
          { label: "Archived", value: stats.archived, color: textFaint },
        ].map((s) => (
          <div key={s.label} className="rounded-xl p-3 text-center" style={{ background: cardBg, border: `1px solid ${border}` }}>
            <p className="text-xl font-black" style={{ color: s.color }}>{s.value}</p>
            <p className="text-[10px] mt-0.5" style={{ color: textFaint }}>{s.label}</p>
          </div>
        ))}
      </div>

      {/* Overdue claims panel */}
      {overdueClaims.length > 0 && (
        <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid rgba(245,158,11,0.3)", background: "rgba(245,158,11,0.04)" }}>
          <div className="flex items-center gap-3 px-4 py-3" style={{ borderBottom: "1px solid rgba(245,158,11,0.2)" }}>
            <div className="w-6 h-6 flex items-center justify-center rounded-lg" style={{ background: "rgba(245,158,11,0.15)" }}>
              <i className="ri-time-line text-xs" style={{ color: "#f59e0b" }} />
            </div>
            <div className="flex-1">
              <p className="text-xs font-black" style={{ color: text }}>Overdue Claims — {overdueClaims.length} stuck</p>
              <p className="text-[10px]" style={{ color: textMuted }}>In testing for over 24 hours. Force-release back to queue.</p>
            </div>
          </div>
          <div className="divide-y" style={{ borderColor: "rgba(245,158,11,0.15)" }}>
            {overdueClaims.map((claim) => {
              const hoursAgo = Math.floor((Date.now() - new Date(claim.claimed_at).getTime()) / 3600000);
              return (
                <div key={claim.id} className="flex items-center gap-3 px-4 py-3" style={{ background: "var(--color-surface-muted)", borderColor: "rgba(245,158,11,0.15)" }}>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold truncate" style={{ color: text }}>{claim.scenario}</p>
                    <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                      <span className="text-[9px] font-mono px-1.5 py-0.5 rounded" style={{ background: "var(--color-surface-muted)", color: textFaint }}>{claim.feature_label}</span>
                      <span className="text-[10px]" style={{ color: "#f59e0b" }}>Claimed {hoursAgo}h ago by {claim.claimedByEmail}</span>
                    </div>
                  </div>
                  <button onClick={() => handleAdminReleaseClaim(claim.id)} disabled={releasingId === claim.id}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap disabled:opacity-40"
                    style={{ background: "rgba(245,158,11,0.1)", border: "1px solid rgba(245,158,11,0.3)", color: "#92400e" }}>
                    {releasingId === claim.id ? <i className="ri-loader-4-line animate-spin text-xs" /> : <i className="ri-lock-unlock-line text-xs" />}
                    Release
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Scan & Seed panel */}
      {showScanPanel && (
        <ScanSeedPanel
          onSeeded={async () => { setShowScanPanel(false); setLastScanned(new Date()); await fetchAll(); }}
          accent={accent} border={border} text={text} textMuted={textMuted} textFaint={textFaint}
        />
      )}

      {/* Create form */}
      {showCreate && (
        <div className="rounded-2xl p-5" style={{ background: `${accent}05`, border: `1px solid ${accent}20` }}>
          <p className="text-sm font-black mb-4" style={{ color: text }}>Create New Test Case</p>
          <CaseFormWithDupeCheck
            features={features}
            onSave={handleCreate}
            onCancel={() => { setShowCreate(false); setDupeWarning([]); }}
            accent={accent} border={border} text={text} textMuted={textMuted} textFaint={textFaint}
            saving={saving}
            dupeWarning={dupeWarning}
            checkingDupes={checkingDupes}
            onScenarioChange={(scenario, featureId) => checkForDuplicates(scenario, featureId)}
          />
        </div>
      )}

      {/* Search + Filters bar */}
      <div className="flex flex-col gap-2">
        {/* Search row */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative flex-1 min-w-[200px]">
            <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-xs" style={{ color: textFaint }} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search scenarios, features, expected results…"
              className="w-full pl-8 pr-8 py-2 rounded-xl text-xs focus:outline-none"
              style={{ border: `1px solid ${search ? accent : border}`, color: text, background: cardBg, transition: "border-color 0.15s" }}
            />
            {search && (
              <button onClick={() => setSearch("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 w-4 h-4 flex items-center justify-center rounded-full cursor-pointer"
                style={{ background: textFaint, color: "#fff" }}>
                <i className="ri-close-line text-[9px]" />
              </button>
            )}
          </div>
          {searchActive && (
            <span className="text-[11px] font-semibold px-2.5 py-1.5 rounded-full" style={{ background: `${accent}10`, color: accent }}>
              {matchCount} match{matchCount !== 1 ? "es" : ""}
            </span>
          )}
          {/* Close all — only shown when a group is open and not searching */}
          {!searchActive && accordion.openGroup && (
            <button onClick={accordion.closeAll}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-semibold cursor-pointer whitespace-nowrap transition-colors"
              style={{ border: `1px solid ${border}`, color: textMuted, background: cardBg }}>
              <i className="ri-collapse-diagonal-line text-xs" />
              Collapse all
            </button>
          )}
          <button onClick={() => setShowArchived((v) => !v)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold border transition-all cursor-pointer whitespace-nowrap"
            style={showArchived ? { background: "rgba(160,176,164,0.1)", borderColor: "rgba(160,176,164,0.3)", color: textMuted } : { background: "transparent", borderColor: border, color: textFaint }}>
            <i className="ri-archive-line text-[10px]" />
            {showArchived ? "Showing Archived" : "Show Archived"}
          </button>
        </div>

        {/* Filter row */}
        <div className="flex flex-wrap gap-2 items-center">
          <select value={filterFeature} onChange={(e) => setFilterFeature(e.target.value)}
            className="px-3 py-1.5 rounded-xl text-xs focus:outline-none cursor-pointer"
            style={{ border: `1px solid ${border}`, color: text, background: cardBg }}>
            <option value="all">All features ({uniqueFeatureIds.length})</option>
            {features.filter((f) => uniqueFeatureIds.includes(f.id)).map((f) => (
              <option key={f.id} value={f.id}>{f.label}</option>
            ))}
          </select>
          {(["all", "untested", "needs_retest", "in_testing", "passed", "failed"] as (TCStatus | "all")[]).map((s) => (
            <button key={s} onClick={() => setFilterStatus(s)}
              className="flex items-center gap-1 px-3 py-1.5 rounded-full text-[11px] font-bold border transition-all cursor-pointer whitespace-nowrap"
              style={filterStatus === s ? { background: `${accent}12`, borderColor: `${accent}30`, color: accent } : { background: "transparent", borderColor: border, color: textFaint }}>
              {s === "all" ? "All statuses" : STATUS_CFG[s as TCStatus].label}
            </button>
          ))}
        </div>
      </div>

      {/* Feature groups */}
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <div className="w-6 h-6 border-2 rounded-full animate-spin" style={{ borderColor: `${accent}30`, borderTopColor: accent }} />
        </div>
      ) : Object.keys(grouped).length === 0 ? (
        <div className="text-center py-16">
          <i className={`${searchActive ? "ri-search-line" : "ri-test-tube-line"} text-3xl`} style={{ color: textFaint }} />
          <p className="text-sm mt-2" style={{ color: textMuted }}>
            {searchActive ? `No test cases match "${search}"` : "No test cases — create your first one above"}
          </p>
          {searchActive && (
            <button onClick={() => setSearch("")} className="mt-2 text-xs cursor-pointer" style={{ color: accent }}>Clear search</button>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {Object.entries(grouped).map(([key, tcs]) => {
            const [featureId, featureLabel] = key.split("|||");
            const isOpen = searchActive || accordion.isOpen(key);
            const passingCount = tcs.filter((c) => c.status === "passed").length;
            const failingCount = tcs.filter((c) => c.status === "failed").length;
            const criticalCount = tcs.filter((c) => c.priority === "critical").length;

            return (
              <div key={key} ref={accordion.setGroupRef(key)} className="rounded-xl overflow-hidden" style={{ border: `1px solid ${failingCount > 0 ? "rgba(239,68,68,0.25)" : isOpen ? `${accent}30` : border}` }}>
                {/* Collapsible feature group header */}
                <button
                  onClick={() => !searchActive && accordion.toggle(key)}
                  className="w-full flex items-center justify-between px-4 py-2.5 cursor-pointer transition-colors text-left"
                  style={{ background: isOpen && !searchActive ? `${accent}08` : sidebarBg }}
                  onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.backgroundColor = searchActive ? sidebarBg : "#ebe6de"; }}
                  onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.backgroundColor = isOpen && !searchActive ? `${accent}08` : sidebarBg; }}
                >
                  <div className="flex items-center gap-2 flex-wrap flex-1 min-w-0">
                    <i className={isOpen ? "ri-arrow-down-s-line text-sm flex-shrink-0" : "ri-arrow-right-s-line text-sm flex-shrink-0"} style={{ color: isOpen ? accent : textFaint }} />
                    <span className="text-[10px] font-black uppercase tracking-widest" style={{ color: text }}>{featureLabel}</span>
                    {/* Count badge — updates with search */}
                    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: searchActive ? `${accent}15` : "var(--color-border)", color: searchActive ? accent : textFaint }}>
                      {searchActive ? `${tcs.length} match${tcs.length !== 1 ? "es" : ""}` : `${tcs.length} case${tcs.length !== 1 ? "s" : ""}`}
                    </span>
                    {criticalCount > 0 && (
                      <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)] border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] text-[var(--color-danger)] whitespace-nowrap">
                        {criticalCount} critical
                      </span>
                    )}
                    {passingCount > 0 && <span className="text-[10px] text-[var(--color-success)] font-semibold">{passingCount} passing</span>}
                    {failingCount > 0 && <span className="text-[10px] text-[var(--color-danger)] font-bold">{failingCount} failing</span>}
                    {/* Per-feature cap warning: >15 cases */}
                    {tcs.length > 15 && !showArchived && (
                      <span className="flex items-center gap-1 text-[9px] font-bold px-1.5 py-0.5 rounded-full whitespace-nowrap" style={{ background: "rgba(245,158,11,0.1)", border: "1px solid rgba(245,158,11,0.3)", color: "#92400e" }} title="This feature has more than 15 test cases. Consider archiving or splitting old ones.">
                        <i className="ri-alert-line text-[9px]" />{tcs.length} cases — review?
                      </span>
                    )}
                  </div>
                  {!showArchived && (
                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      <button
                        onClick={(e) => { e.stopPropagation(); handleBulkArchiveFeature(featureId, featureLabel); }}
                        className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-[10px] font-bold border cursor-pointer whitespace-nowrap transition-all"
                        style={{ borderColor: "rgba(160,176,164,0.4)", color: textFaint, background: "rgba(160,176,164,0.06)" }}
                        onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "rgba(239,68,68,0.08)"; (e.currentTarget as HTMLElement).style.color = "var(--color-danger)"; (e.currentTarget as HTMLElement).style.borderColor = "rgba(239,68,68,0.3)"; }}
                        onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "rgba(160,176,164,0.06)"; (e.currentTarget as HTMLElement).style.color = textFaint; (e.currentTarget as HTMLElement).style.borderColor = "rgba(160,176,164,0.4)"; }}
                        title="Archive all cases for this feature"
                      >
                        <i className="ri-archive-line text-[10px]" />Archive all
                      </button>
                      <button
                        onClick={(e) => { e.stopPropagation(); handleBulkResetFeature(featureId, featureLabel); }}
                        className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-[10px] font-bold border cursor-pointer whitespace-nowrap transition-all"
                        style={{ borderColor: "rgba(167,139,250,0.3)", color: "#a78bfa", background: "rgba(167,139,250,0.06)" }}
                        onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "rgba(167,139,250,0.15)"; }}
                        onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "rgba(167,139,250,0.06)"; }}
                        title="Reset all cases for this feature to needs_retest"
                      >
                        <i className="ri-refresh-line text-[10px]" />Deploy Reset
                      </button>
                    </div>
                  )}
                </button>

                {/* Cases — hidden when not open */}
                {isOpen && (
                  <DndContext
                    sensors={sensors}
                    collisionDetection={closestCenter}
                    onDragEnd={(event) => handleDragEnd(event, tcs)}
                  >
                    <SortableContext items={tcs.map((tc) => tc.id)} strategy={verticalListSortingStrategy}>
                      <div className="divide-y" style={{ borderColor: border, background: cardBg }}>
                        {tcs.map((tc) => (
                          <SortableCaseRow key={tc.id} id={tc.id}>
                            {(dragHandleProps) => (
                              <div>
                                {editingId === tc.id ? (
                                  <div className="p-4">
                                    <p className="text-xs font-bold mb-3" style={{ color: text }}>Edit Test Case</p>
                                    <CaseForm features={features}
                                      initial={{ feature_id: tc.feature_id, feature_label: tc.feature_label, scenario: tc.scenario, expected_result: tc.expected_result, preconditions: tc.preconditions ?? "", priority: tc.priority, requires_dual_validation: tc.requires_dual_validation, sort_order: tc.sort_order }}
                                      onSave={(form) => handleEdit(tc.id, form)} onCancel={() => setEditingId(null)}
                                      accent={accent} border={border} text={text} textMuted={textMuted} textFaint={textFaint} saving={saving} />
                                  </div>
                                ) : (
                                  <div className="flex items-start gap-3 px-4 py-3 transition-colors" style={{ opacity: tc.archived ? 0.5 : 1 }}
                                    onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.backgroundColor = "var(--color-surface-alt)"; }}
                                    onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.backgroundColor = "transparent"; }}>
                                    {/* Drag handle */}
                                    {!showArchived && (
                                      <div
                                        {...dragHandleProps}
                                        className="w-5 h-5 flex items-center justify-center rounded-md flex-shrink-0 mt-0.5 cursor-grab active:cursor-grabbing"
                                        style={{ color: textFaint }}
                                        title="Drag to reorder"
                                      >
                                        <i className="ri-draggable text-sm" />
                                      </div>
                                    )}

                                    {/* Status icon */}
                                    <div className="flex flex-col items-center gap-0.5 flex-shrink-0 mt-0.5">
                                      <i className={`${STATUS_CFG[tc.status].icon} text-xs`} style={{ color: STATUS_CFG[tc.status].color }} />
                                    </div>

                                    {/* Content */}
                                    <div className="flex-1 min-w-0">
                                      <div className="flex items-center gap-2 flex-wrap mb-0.5">
                                        <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full border whitespace-nowrap"
                                          style={{ background: PRIORITY_CFG[tc.priority].bg, borderColor: PRIORITY_CFG[tc.priority].border, color: PRIORITY_CFG[tc.priority].color }}>
                                          {PRIORITY_CFG[tc.priority].label}
                                        </span>
                                        {tc.requires_dual_validation && (
                                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-[var(--color-accent)]/10 text-[var(--color-accent)] border border-[var(--color-accent)]/20 whitespace-nowrap">Dual</span>
                                        )}
                                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full whitespace-nowrap"
                                          style={{ background: `${STATUS_CFG[tc.status].color}10`, color: STATUS_CFG[tc.status].color }}>
                                          {STATUS_CFG[tc.status].label}
                                        </span>
                                      </div>
                                      <p className="text-xs font-semibold" style={{ color: text }}>
                                        <Highlighted text={tc.scenario} query={search} />
                                      </p>
                                      <p className="text-[10px] mt-0.5 line-clamp-1" style={{ color: textFaint }}>
                                        <Highlighted text={tc.expected_result} query={search} />
                                      </p>
                                      {tc.last_tested_at && (
                                        <p className="text-[10px] mt-0.5" style={{ color: textFaint }}>Last tested {timeSince(tc.last_tested_at)}</p>
                                      )}
                                    </div>

                                    {/* Actions */}
                                    <div className="flex items-center gap-1 flex-shrink-0">
                                      {!showArchived && (
                                        <>
                                          <button onClick={() => handleResetToNeeds(tc.id)} title="Reset to needs_retest"
                                            className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer transition-colors" style={{ color: "#a78bfa" }}
                                            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "rgba(167,139,250,0.1)"; }}
                                            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}>
                                            <i className="ri-refresh-line text-xs" />
                                          </button>
                                          <button onClick={() => setEditingId(tc.id)} title="Edit"
                                            className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer transition-colors" style={{ color: textMuted }}
                                            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = `${accent}10`; (e.currentTarget as HTMLElement).style.color = accent; }}
                                            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; (e.currentTarget as HTMLElement).style.color = textMuted; }}>
                                            <i className="ri-pencil-line text-xs" />
                                          </button>
                                          <button onClick={() => handleArchive(tc.id, true)} title="Archive"
                                            className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer transition-colors" style={{ color: textFaint }}
                                            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "rgba(239,68,68,0.1)"; (e.currentTarget as HTMLElement).style.color = "var(--color-danger)"; }}
                                            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; (e.currentTarget as HTMLElement).style.color = textFaint; }}>
                                            <i className="ri-archive-line text-xs" />
                                          </button>
                                        </>
                                      )}
                                      {showArchived && (
                                        <button onClick={() => handleArchive(tc.id, false)}
                                          className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-semibold cursor-pointer whitespace-nowrap"
                                          style={{ background: `${accent}10`, color: accent, border: `1px solid ${accent}25` }}>
                                          <i className="ri-inbox-unarchive-line text-xs" />Restore
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                )}
                              </div>
                            )}
                          </SortableCaseRow>
                        ))}
                      </div>
                    </SortableContext>
                  </DndContext>
                )}
              </div>
            );
          })}
        </div>
      )}

      {toast && (
        <div className={`fixed bottom-6 right-6 z-50 flex items-center gap-2 text-xs font-bold px-4 py-2.5 rounded-xl border ${
          toast.ok ? "bg-[color-mix(in_srgb,var(--color-success)_6%,transparent)] border-[color-mix(in_srgb,var(--color-success)_20%,transparent)] text-[var(--color-success)]" : "bg-[color-mix(in_srgb,var(--color-danger)_6%,transparent)] border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] text-[var(--color-danger)]"
        }`}>
          <i className={toast.ok ? "ri-check-line" : "ri-close-line"} />{toast.msg}
        </div>
      )}

      {/* Bulk archive confirm dialog */}
      {confirmBulkArchive && (
        <div className="fixed inset-0 z-[300] flex items-center justify-center p-4" style={{ background: "color-mix(in srgb, #000 40%, transparent)" }}>
          <div className="w-full max-w-sm rounded-2xl p-6 flex flex-col gap-4" style={{ background: "#fff", border: `1px solid ${border}` }}>
            <div className="w-10 h-10 flex items-center justify-center rounded-xl" style={{ background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.2)" }}>
              <i className="ri-archive-line text-lg" style={{ color: "var(--color-danger)" }} />
            </div>
            <div>
              <p className="text-sm font-bold" style={{ color: text }}>Archive all cases for "{confirmBulkArchive.featureLabel}"?</p>
              <p className="text-xs mt-1.5 leading-relaxed" style={{ color: textMuted }}>
                This will archive all {confirmBulkArchive.count} active test case{confirmBulkArchive.count !== 1 ? "s" : ""} for this feature. They can be restored individually.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button onClick={() => setConfirmBulkArchive(null)}
                className="flex-1 py-2.5 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap"
                style={{ border: `1px solid ${border}`, color: textMuted }}>
                Cancel
              </button>
              <button onClick={executeBulkArchive}
                className="flex-1 py-2.5 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap text-white"
                style={{ background: "var(--color-danger)" }}>
                Archive {confirmBulkArchive.count} Case{confirmBulkArchive.count !== 1 ? "s" : ""}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Inline confirm dialog — replaces window.confirm */}
      {confirmReset && (
        <div className="fixed inset-0 z-[300] flex items-center justify-center p-4" style={{ background: "color-mix(in srgb, #000 40%, transparent)" }}>
          <div className="w-full max-w-sm rounded-2xl p-6 flex flex-col gap-4" style={{ background: "#fff", border: `1px solid ${border}` }}>
            <div className="w-10 h-10 flex items-center justify-center rounded-xl" style={{ background: "rgba(167,139,250,0.1)", border: "1px solid rgba(167,139,250,0.25)" }}>
              <i className="ri-refresh-line text-lg" style={{ color: "#a78bfa" }} />
            </div>
            <div>
              <p className="text-sm font-bold" style={{ color: text }}>Reset all cases for "{confirmReset.featureLabel}"?</p>
              <p className="text-xs mt-1.5 leading-relaxed" style={{ color: textMuted }}>
                This will reset all {confirmReset.count} active test case{confirmReset.count !== 1 ? "s" : ""} to <strong>needs_retest</strong> and clear all claims. Use this after deploying changes to this feature.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button onClick={() => setConfirmReset(null)}
                className="flex-1 py-2.5 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap"
                style={{ border: `1px solid ${border}`, color: textMuted }}>
                Cancel
              </button>
              <button onClick={executeBulkReset}
                className="flex-1 py-2.5 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap text-white"
                style={{ background: "#a78bfa" }}>
                Reset {confirmReset.count} Case{confirmReset.count !== 1 ? "s" : ""}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
