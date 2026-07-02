import { useState, useEffect, useCallback, useMemo } from "react";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/contexts/ToastContext";
import { useAccordion } from "@/hooks/useAccordion";
import ProductForm, { ProductFormData, ProductCategory } from "./ProductForm";

const SUPABASE_URL = import.meta.env.VITE_PUBLIC_SUPABASE_URL;
const SUPABASE_KEY = import.meta.env.VITE_PUBLIC_SUPABASE_ANON_KEY;

const NOTIFY_URL = "https://brphbpdwbluahdhyasjt.supabase.co/functions/v1/unified-notify";
const OUTCOME_URL = "https://brphbpdwbluahdhyasjt.supabase.co/functions/v1/unified-notify";
const ADMIN_EMAIL = "admin@offgridsetup.com.au";

interface ProductRequest {
  id: string;
  brand_name: string;
  product_name: string;
  category: string | null;
  reason: string | null;
  product_url: string | null;
  submitter_email: string | null;
  status: string;
  admin_notes: string | null;
  created_at: string;
  resolved_at: string | null;
  validation_flags: ValidationFlags | null;
}

interface ValidationFlags {
  passed: boolean;
  errors: string[];
  warnings: string[];
  suggestions: string[];
  confidence: "high" | "medium" | "low";
  summary: string;
  knownProduct: boolean;
}

function ValidationBadge({ flags, loading, onRun }: { flags: ValidationFlags | null; loading: boolean; onRun: () => void }) {
  if (loading) {
    return (
      <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-[var(--color-surface-alt)] border border-[var(--color-border)]">
        <div className="w-2.5 h-2.5 border border-white/20 border-t-white/60 rounded-full animate-spin" />
        <span className="text-[9px] text-white/30">Validating...</span>
      </div>
    );
  }
  if (!flags) {
    return (
      <button onClick={onRun} className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-[var(--color-surface-alt)] border border-[var(--color-border)] hover:bg-white/8 transition-colors cursor-pointer whitespace-nowrap">
        <i className="ri-robot-2-line text-white/30 text-[10px]" />
        <span className="text-[9px] text-white/30">AI Validate</span>
      </button>
    );
  }
  const hasErrors = flags.errors.length > 0;
  const hasWarnings = flags.warnings.length > 0;
  const color = hasErrors ? "#f43f5e" : hasWarnings ? "#f59e0b" : "#22c55e";
  const icon = hasErrors ? "ri-error-warning-fill" : hasWarnings ? "ri-alert-line" : "ri-checkbox-circle-fill";
  const label = hasErrors ? `${flags.errors.length} error${flags.errors.length > 1 ? "s" : ""}` : hasWarnings ? `${flags.warnings.length} warning${flags.warnings.length > 1 ? "s" : ""}` : "Passed";
  return (
    <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg border" style={{ backgroundColor: `${color}10`, borderColor: `${color}25` }} title={flags.summary}>
      <i className={`${icon} text-[10px]`} style={{ color }} />
      <span className="text-[9px] font-bold" style={{ color }}>{label}</span>
    </div>
  );
}

const STATUS_STYLES: Record<string, string> = {
  pending: "bg-[color-mix(in_srgb,var(--color-warning)_5%,transparent)]0/15 text-[var(--color-warning)] border-[color-mix(in_srgb,var(--color-warning)_25%,transparent)]",
  approved: "bg-[color-mix(in_srgb,var(--color-success)_15%,transparent)] text-[var(--color-success)] border-[color-mix(in_srgb,var(--color-success)_25%,transparent)]",
  rejected: "bg-[color-mix(in_srgb,var(--color-danger)_5%,transparent)]0/15 text-[var(--color-danger)] border-[color-mix(in_srgb,var(--color-danger)_25%,transparent)]",
};

const CATEGORY_MAP: Record<string, ProductCategory> = {
  battery: "battery",
  inverter: "inverter",
  solar_panel: "solar_panel",
  mppt_charger: "mppt_charger",
  dc_dc_charger: "dc_dc_charger",
  alternator_charger: "alternator_charger",
};

function timeAgo(isoString: string): string {
  const diff = Date.now() - new Date(isoString).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 2) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days === 1) return "yesterday";
  if (days < 7) return `${days} days ago`;
  const weeks = Math.floor(days / 7);
  return weeks === 1 ? "1 week ago" : `${weeks} weeks ago`;
}

function notifyOutcome(req: ProductRequest, status: "approved" | "rejected", notes: string) {
  if (!req.submitter_email) return;
  fetch(OUTCOME_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      type: "product_request_outcome",
      record: {
        submitter_email: req.submitter_email,
        brand_name: req.brand_name,
        product_name: req.product_name,
        category: req.category,
        outcome: status,
        notes: notes || null,
        product_url: req.product_url,
      },
    }),
  }).catch(() => undefined);
}

const STATUS_GROUPS = ["pending", "approved", "rejected"] as const;
type StatusGroup = typeof STATUS_GROUPS[number];

function groupColor(s: StatusGroup) {
  if (s === "pending") return { color: "#f59e0b", bg: "rgba(245,158,11,0.08)", border: "rgba(245,158,11,0.25)" };
  if (s === "approved") return { color: "#22c55e", bg: "rgba(34,197,94,0.08)", border: "rgba(34,197,94,0.25)" };
  return { color: "#ef4444", bg: "rgba(239,68,68,0.08)", border: "rgba(239,68,68,0.25)" };
}

export default function ProductRequestsTab() {
  const { showToast } = useToast();
  const [requests, setRequests] = useState<ProductRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [adminNotes, setAdminNotes] = useState<Record<string, string>>({});
  const [updating, setUpdating] = useState<string | null>(null);
  const [validating, setValidating] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkUpdating, setBulkUpdating] = useState(false);
  const [showProductForm, setShowProductForm] = useState(false);
  const [productFormInitial, setProductFormInitial] = useState<Partial<ProductFormData> | null>(null);
  const [sourceRequestId, setSourceRequestId] = useState<string | null>(null);

  const accordion = useAccordion("admin-product-requests-accordion", [...STATUS_GROUPS]);

  const grouped = useMemo(() => STATUS_GROUPS.reduce<Record<string, ProductRequest[]>>(
    (acc, s) => { acc[s] = requests.filter((r) => r.status === s); return acc; },
    { pending: [], approved: [], rejected: [] }
  ), [requests]);

  const loadRequests = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase.from("product_requests").select("*").order("created_at", { ascending: false });
    if (!error && data) {
      setRequests(data as ProductRequest[]);
      const notes: Record<string, string> = {};
      (data as ProductRequest[]).forEach((r) => { notes[r.id] = r.admin_notes ?? ""; });
      setAdminNotes(notes);
    }
    setLoading(false);
  }, []);

  useEffect(() => { loadRequests(); }, [loadRequests]);

  const runValidation = useCallback(async (req: ProductRequest) => {
    setValidating(req.id);
    try {
      const res = await fetch(`${SUPABASE_URL}/functions/v1/smart-search`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${SUPABASE_KEY}` },
        body: JSON.stringify({ mode: "product-validate", query: "validate", productData: { brand: req.brand_name, model_name: req.product_name, category: req.category } }),
      });
      const flags: ValidationFlags = await res.json();
      await supabase.from("product_requests").update({ validation_flags: flags }).eq("id", req.id);
      setRequests((prev) => prev.map((r) => r.id === req.id ? { ...r, validation_flags: flags } : r));
    } catch {
      showToast("Validation failed", "error");
    } finally {
      setValidating(null);
    }
  }, [showToast]);

  const updateStatus = async (id: string, status: "approved" | "rejected") => {
    setUpdating(id);
    const req = requests.find((r) => r.id === id);
    const notes = adminNotes[id] ?? "";
    const { error } = await supabase.from("product_requests").update({ status, admin_notes: notes || null, resolved_at: new Date().toISOString() }).eq("id", id);
    if (error) { showToast("Update failed", "error"); } else {
      setRequests((prev) => prev.map((r) => r.id === id ? { ...r, status, admin_notes: notes || null } : r));
      showToast(`Request ${status}`, status === "approved" ? "success" : "info");
      if (req) notifyOutcome(req, status, notes);
    }
    setUpdating(null);
  };

  const handleBulkApprove = async () => {
    if (selected.size === 0) return;
    setBulkUpdating(true);
    const ids = Array.from(selected);
    const { error } = await supabase.from("product_requests").update({ status: "approved", resolved_at: new Date().toISOString() }).in("id", ids);
    if (error) { showToast("Bulk approve failed", "error"); } else {
      ids.forEach((id) => { const req = requests.find((r) => r.id === id); if (req) notifyOutcome(req, "approved", adminNotes[id] ?? ""); });
      setRequests((prev) => prev.map((r) => ids.includes(r.id) ? { ...r, status: "approved" } : r));
      setSelected(new Set());
      showToast(`${ids.length} request${ids.length > 1 ? "s" : ""} approved`, "success");
    }
    setBulkUpdating(false);
  };

  const handleBulkReject = async () => {
    if (selected.size === 0) return;
    setBulkUpdating(true);
    const ids = Array.from(selected);
    const { error } = await supabase.from("product_requests").update({ status: "rejected", resolved_at: new Date().toISOString() }).in("id", ids);
    if (error) { showToast("Bulk reject failed", "error"); } else {
      ids.forEach((id) => { const req = requests.find((r) => r.id === id); if (req) notifyOutcome(req, "rejected", adminNotes[id] ?? ""); });
      setRequests((prev) => prev.map((r) => ids.includes(r.id) ? { ...r, status: "rejected" } : r));
      setSelected(new Set());
      showToast(`${ids.length} request${ids.length > 1 ? "s" : ""} rejected`, "info");
    }
    setBulkUpdating(false);
  };

  const handleCreateFromRequest = (req: ProductRequest) => {
    const mappedCategory = req.category ? (CATEGORY_MAP[req.category] ?? "") : "";
    setProductFormInitial({ brand: req.brand_name, model_name: req.product_name, category: mappedCategory as ProductCategory | "", affiliate_url: req.product_url ?? "", status: "approved" });
    setSourceRequestId(req.id);
    setShowProductForm(true);
  };

  const handleProductSaved = async () => {
    setShowProductForm(false);
    setProductFormInitial(null);
    if (sourceRequestId) {
      const req = requests.find((r) => r.id === sourceRequestId);
      const notes = adminNotes[sourceRequestId] ?? "Product added to database.";
      await supabase.from("product_requests").update({ status: "approved", admin_notes: notes, resolved_at: new Date().toISOString() }).eq("id", sourceRequestId);
      setRequests((prev) => prev.map((r) => r.id === sourceRequestId ? { ...r, status: "approved", admin_notes: notes } : r));
      if (req) notifyOutcome(req, "approved", notes);
      showToast("Product created and request auto-approved — submitter notified", "success");
    }
    setSourceRequestId(null);
  };

  const pendingFiltered = requests.filter((r) => r.status === "pending");
  const allPendingSelected = pendingFiltered.length > 0 && pendingFiltered.every((r) => selected.has(r.id));
  const toggleSelectAll = () => {
    if (allPendingSelected) setSelected(new Set());
    else setSelected(new Set(pendingFiltered.map((r) => r.id)));
  };
  const toggleSelect = (id: string) => {
    setSelected((prev) => { const next = new Set(prev); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  };

  const pendingCount = requests.filter((r) => r.status === "pending").length;

  return (
    <div>
      {/* ProductForm modal */}
      {showProductForm && productFormInitial !== null && (
        <div className="fixed inset-0 z-50 flex items-start justify-center p-4 overflow-y-auto">
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => { setShowProductForm(false); setProductFormInitial(null); setSourceRequestId(null); }} />
          <div className="relative bg-[#161616] border border-[var(--color-border)] rounded-2xl p-6 w-full max-w-2xl my-8">
            <div className="flex items-center justify-between mb-2">
              <div>
                <h3 className="text-base font-bold text-white">Create Product from Request</h3>
                <p className="text-[11px] text-white/35 mt-0.5">Pre-filled from the request — fill in specs and save. The request will be auto-approved and the submitter notified.</p>
              </div>
              <button onClick={() => { setShowProductForm(false); setProductFormInitial(null); setSourceRequestId(null); }} className="w-8 h-8 flex items-center justify-center rounded-lg text-white/30 hover:text-white hover:bg-white/8 transition-colors cursor-pointer flex-shrink-0">
                <i className="ri-close-line" />
              </button>
            </div>
            {sourceRequestId && (() => {
              const req = requests.find((r) => r.id === sourceRequestId);
              return req ? (
                <div className="flex items-start gap-2 bg-[color-mix(in_srgb,var(--color-warning)_8%,transparent)] border border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)] rounded-xl px-3 py-2 mb-5">
                  <i className="ri-inbox-line text-[var(--color-warning)]/60 text-xs flex-shrink-0 mt-0.5" />
                  <p className="text-[10px] text-[var(--color-warning)]/70 leading-relaxed">
                    From <span className="font-semibold text-[var(--color-warning)]/90">{req.submitter_email ?? "anonymous"}</span>
                    {" · "}{timeAgo(req.created_at)}
                    {req.product_url && (<> · <a href={req.product_url} target="_blank" rel="nofollow noopener noreferrer" className="underline hover:text-[var(--color-warning)] transition-colors">view product page</a></>)}
                    {req.reason && <> · &ldquo;{req.reason}&rdquo;</>}
                  </p>
                </div>
              ) : null;
            })()}
            <ProductForm initial={productFormInitial} notifyUrl={NOTIFY_URL} adminEmail={ADMIN_EMAIL} onSaved={handleProductSaved} onCancel={() => { setShowProductForm(false); setProductFormInitial(null); setSourceRequestId(null); }} />
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
        <div>
          <h2 className="text-lg font-bold text-white">Product Requests</h2>
          <p className="text-white/35 text-sm mt-0.5">
            {requests.length} total
            {pendingCount > 0 && <span className="ml-2 text-[var(--color-warning)] font-semibold">{pendingCount} pending</span>}
          </p>
        </div>
      </div>

      {/* Bulk action bar */}
      {selected.size > 0 && (
        <div className="flex items-center gap-3 bg-[var(--color-surface-muted)] border border-[var(--color-border)] rounded-xl px-4 py-3 mb-4 flex-wrap">
          <div className="flex items-center gap-2 flex-1 min-w-0">
            <div className="w-5 h-5 flex items-center justify-center rounded bg-[#f97316]/20 flex-shrink-0">
              <i className="ri-checkbox-multiple-line text-[#f97316] text-xs" />
            </div>
            <p className="text-sm font-semibold text-white">{selected.size} selected</p>
            <button onClick={() => setSelected(new Set())} className="text-[10px] text-white/30 hover:text-[var(--color-ink-muted)] transition-colors cursor-pointer whitespace-nowrap">Clear</button>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <button onClick={handleBulkReject} disabled={bulkUpdating} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)] hover:bg-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] text-[var(--color-danger)] text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap">
              {bulkUpdating ? <div className="w-3 h-3 border border-[color-mix(in_srgb,var(--color-danger)_30%,transparent)] border-t-[var(--color-danger)] rounded-full animate-spin" /> : <i className="ri-close-line" />}
              Reject all
            </button>
            <button onClick={handleBulkApprove} disabled={bulkUpdating} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[color-mix(in_srgb,var(--color-success)_5%,transparent)]0/15 hover:bg-[color-mix(in_srgb,var(--color-success)_5%,transparent)]0/25 border border-[color-mix(in_srgb,var(--color-success)_25%,transparent)] text-[var(--color-success)] text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap">
              {bulkUpdating ? <div className="w-3 h-3 border border-[color-mix(in_srgb,var(--color-success)_30%,transparent)] border-t-[var(--color-success)] rounded-full animate-spin" /> : <i className="ri-check-line" />}
              Approve all
            </button>
          </div>
          <p className="text-[9px] text-[var(--color-ink-faint)] w-full">Submitters with an email address will be notified of the outcome automatically.</p>
        </div>
      )}

      {/* Select-all row */}
      {pendingCount > 0 && (
        <div className="flex items-center gap-2 mb-3 px-1">
          <button onClick={toggleSelectAll} className="flex items-center gap-2 text-[10px] text-white/30 hover:text-[var(--color-ink-muted)] transition-colors cursor-pointer">
            <div className={`w-4 h-4 rounded border flex items-center justify-center transition-colors ${allPendingSelected ? "bg-[#f97316] border-[#f97316]" : "border-white/20 bg-transparent"}`}>
              {allPendingSelected && <i className="ri-check-line text-white text-[9px]" />}
            </div>
            {allPendingSelected ? "Deselect all pending" : `Select all ${pendingCount} pending`}
          </button>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-16">
          <div className="w-6 h-6 border-2 border-[#f97316]/30 border-t-[#f97316] rounded-full animate-spin" />
        </div>
      ) : requests.length === 0 ? (
        <div className="text-center py-16 bg-white/[0.02] border border-[var(--color-border)] border-dashed rounded-2xl">
          <div className="w-14 h-14 flex items-center justify-center bg-[var(--color-surface-alt)] rounded-2xl mx-auto mb-4">
            <i className="ri-box-3-line text-white/25 text-2xl" />
          </div>
          <p className="text-[var(--color-ink-muted)] font-medium">No product requests</p>
          <p className="text-[var(--color-ink-faint)] text-sm mt-1">User product requests will appear here</p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {STATUS_GROUPS.map((statusKey) => {
            const groupItems = grouped[statusKey];
            if (groupItems.length === 0) return null;
            const isOpen = accordion.isOpen(statusKey);
            const { color: statusColor, bg: statusBg, border: statusBorder } = groupColor(statusKey);

            return (
              <div key={statusKey} ref={accordion.setGroupRef(statusKey)} className="rounded-xl overflow-hidden" style={{ border: `1px solid ${isOpen ? statusBorder : "rgba(255,255,255,0.08)"}` }}>
                <button
                  onClick={() => accordion.toggle(statusKey)}
                  className="w-full flex items-center gap-3 px-4 py-3 text-left cursor-pointer transition-colors"
                  style={{ background: isOpen ? statusBg : "rgba(255,255,255,0.02)" }}
                >
                  <i className={isOpen ? "ri-arrow-down-s-line text-sm" : "ri-arrow-right-s-line text-sm"} style={{ color: isOpen ? statusColor : "rgba(255,255,255,0.25)" }} />
                  <span className="text-xs font-black uppercase tracking-widest" style={{ color: isOpen ? statusColor : "rgba(255,255,255,0.6)" }}>{statusKey}</span>
                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: statusBg, border: `1px solid ${statusBorder}`, color: statusColor }}>
                    {groupItems.length}
                  </span>
                </button>

                {isOpen && (
                  <div className="flex flex-col gap-2 p-3" style={{ background: "#0d0d0d" }}>
                    {groupItems.map((req) => {
                      const isPending = req.status === "pending";
                      const isSelected = selected.has(req.id);
                      return (
                        <div
                          key={req.id}
                          className={`bg-[var(--color-card)] border rounded-xl p-4 transition-all ${isSelected ? "border-[var(--color-build)]" : isPending ? "border-[color-mix(in_srgb,var(--color-warning)_25%,transparent)]" : "border-[var(--color-border)]"}`}
                        >
                          <div className="flex items-start gap-3 mb-3">
                            {isPending && (
                              <button onClick={() => toggleSelect(req.id)} className="flex-shrink-0 mt-0.5 cursor-pointer">
                                <div className={`w-4 h-4 rounded border flex items-center justify-center transition-colors ${isSelected ? "bg-[#f97316] border-[#f97316]" : "border-white/20 bg-transparent hover:border-white/40"}`}>
                                  {isSelected && <i className="ri-check-line text-white text-[9px]" />}
                                </div>
                              </button>
                            )}
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap mb-1">
                                <p className="text-sm font-bold text-white">{req.brand_name} — {req.product_name}</p>
                                <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full border ${STATUS_STYLES[req.status] ?? "bg-[var(--color-surface-alt)] text-white/30 border-[var(--color-border)]"}`}>
                                  {req.status.toUpperCase()}
                                </span>
                                {req.category && (
                                  <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-[var(--color-surface-alt)] text-white/30 border border-[var(--color-border)]">{req.category}</span>
                                )}
                              </div>
                              {req.submitter_email && (
                                <p className="text-xs text-white/30">
                                  From: {req.submitter_email}
                                  {" "}<span className="text-white/15">·</span>{" "}
                                  <span className="text-[10px] text-[var(--color-ink-faint)]">will be emailed on outcome</span>
                                </p>
                              )}
                              <p className="text-[10px] text-[var(--color-ink-faint)] mt-0.5 flex items-center gap-1">
                                <i className="ri-time-line text-[9px]" />
                                {timeAgo(req.created_at)} · {new Date(req.created_at).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" })}
                                {req.resolved_at && <span className="ml-1 text-white/15">· resolved {timeAgo(req.resolved_at)}</span>}
                              </p>
                            </div>

                            <ValidationBadge flags={req.validation_flags ?? null} loading={validating === req.id} onRun={() => runValidation(req)} />

                            {isPending && (
                              <button onClick={() => handleCreateFromRequest(req)} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#f97316]/15 hover:bg-[#f97316]/25 border border-[#f97316]/25 text-[#f97316] text-xs font-semibold transition-colors cursor-pointer flex-shrink-0 whitespace-nowrap">
                                <i className="ri-add-box-line text-xs" />Create product
                              </button>
                            )}
                          </div>

                          {req.product_url && (
                            <div className="mb-3 ml-7">
                              <a href={req.product_url} target="_blank" rel="nofollow noopener noreferrer" className="inline-flex items-center gap-1.5 text-xs text-[#f97316] hover:text-[#ea580c] transition-colors cursor-pointer">
                                <i className="ri-external-link-line text-xs" /> View product page
                              </a>
                            </div>
                          )}

                          {req.reason && (
                            <div className="bg-white/[0.03] border border-[var(--color-border)] rounded-lg p-3 mb-3 ml-7">
                              <p className="text-[10px] text-white/30 uppercase tracking-wide mb-1">User&apos;s reason</p>
                              <p className="text-xs text-[var(--color-ink-muted)] leading-relaxed">{req.reason}</p>
                            </div>
                          )}

                          {isPending && (
                            <div className="space-y-3 ml-7">
                              <div>
                                <label className="block text-[10px] text-white/30 uppercase tracking-wide mb-1.5">Admin Notes (sent to user in outcome email)</label>
                                <textarea
                                  value={adminNotes[req.id] ?? ""}
                                  onChange={(e) => setAdminNotes((prev) => ({ ...prev, [req.id]: e.target.value }))}
                                  placeholder="Optional note to include in the outcome email..."
                                  rows={2}
                                  className="w-full bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg px-3 py-2 text-xs text-[var(--color-ink)] placeholder-[var(--color-ink-faint)] focus:outline-none focus:border-[#f97316]/50 resize-none"
                                />
                              </div>
                              <div className="flex gap-2 flex-wrap">
                                <button onClick={() => updateStatus(req.id, "rejected")} disabled={updating === req.id} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)] hover:bg-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] text-[var(--color-danger)] text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap">
                                  <i className="ri-close-line" /> Reject &amp; notify
                                </button>
                                <button onClick={() => updateStatus(req.id, "approved")} disabled={updating === req.id} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[color-mix(in_srgb,var(--color-success)_5%,transparent)]0/15 hover:bg-[color-mix(in_srgb,var(--color-success)_5%,transparent)]0/25 border border-[color-mix(in_srgb,var(--color-success)_25%,transparent)] text-[var(--color-success)] text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap">
                                  {updating === req.id ? <div className="w-3 h-3 border border-[color-mix(in_srgb,var(--color-success)_30%,transparent)] border-t-[var(--color-success)] rounded-full animate-spin" /> : <i className="ri-check-line" />}
                                  Approve (no product) &amp; notify
                                </button>
                              </div>
                              <p className="text-[9px] text-[var(--color-ink-faint)] leading-relaxed">
                                Use <strong className="text-white/35">Create product</strong> above to add it to the database and auto-approve. Both paths email the submitter.
                              </p>
                            </div>
                          )}

                          {req.admin_notes && !isPending && (
                            <div className="bg-white/[0.02] border border-white/5 rounded-lg p-2.5 mt-2">
                              <p className="text-[10px] text-white/25 uppercase tracking-wide mb-1">Admin notes sent to user</p>
                              <p className="text-xs text-[var(--color-ink-muted)]">{req.admin_notes}</p>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
