import { useState, useRef } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import { getSavedRegion } from "@/lib/regionData";

// ── Region helpers ────────────────────────────────────────────────────────────
function getUserLocale(): string {
  return navigator.language || "en-AU";
}

function getUserCurrency(): string {
  try {
    const region = getSavedRegion();
    return region.currency || "AUD";
  } catch {
    return "AUD";
  }
}

// ── CSV Export helper ─────────────────────────────────────────────────────────
function exportExpensesToCSV(expenses: Expense[]) {
  const locale = getUserLocale();
  const headers = ["Date", "Merchant", "Category", "Amount", "Currency", "Litres", "Price/L", "Odometer", "Notes"];
  const rows = expenses.map((e) => [
    new Date(e.date).toLocaleDateString(locale),
    `"${(e.merchant ?? "").replace(/"/g, "\"\"")}"`,
    e.category,
    e.amount.toFixed(2),
    e.currency,
    e.litres ?? "",
    e.price_per_litre ?? "",
    e.odometer ?? "",
    `"${(e.notes ?? "").replace(/"/g, "\"\"")}"`,
  ]);
  const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `rig-expenses-${new Date().toISOString().split("T")[0]}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export interface Expense {
  id: string;
  date: string;
  merchant: string;
  category: string;
  subcategory?: string;
  amount: number;
  currency: string;
  notes?: string;
  receipt_url?: string;
  odometer?: number;
  litres?: number;
  price_per_litre?: number;
  created_at: string;
}

const CATEGORIES: { id: string; label: string; icon: string; color: string }[] = [
  { id: "fuel",         label: "Fuel",         icon: "ri-gas-station-line",    color: "#f59e0b" },
  { id: "tyres",        label: "Tyres",         icon: "ri-steering-2-line",     color: "var(--color-danger)" },
  { id: "service",      label: "Service",       icon: "ri-tools-line",          color: "var(--color-warning)" },
  { id: "parts",        label: "Parts",         icon: "ri-settings-3-line",     color: "#6366f1" },
  { id: "camping",      label: "Camping",       icon: "ri-tent-line",           color: "var(--color-success)" },
  { id: "insurance",    label: "Insurance",     icon: "ri-shield-check-line",   color: "#0ea5e9" },
  { id: "registration", label: "Registration",  icon: "ri-file-text-line",      color: "#8b5cf6" },
  { id: "tolls",        label: "Tolls",         icon: "ri-road-map-line",       color: "#64748b" },
  { id: "food",         label: "Food",          icon: "ri-restaurant-line",     color: "#84cc16" },
  { id: "other",        label: "Other",         icon: "ri-more-line",           color: "#94a3b8" },
];

function getCat(id: string) {
  return CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[CATEGORIES.length - 1];
}

function formatCurrency(amount: number, currency?: string) {
  const cur = currency || getUserCurrency();
  const locale = getUserLocale();
  return new Intl.NumberFormat(locale, { style: "currency", currency: cur }).format(amount);
}

// ── OCR Receipt Modal ─────────────────────────────────────────────────────────
function OcrReceiptModal({
  onExtracted,
  onClose,
}: {
  onExtracted: (data: Partial<Expense>) => void;
  onClose: () => void;
}) {
  const { user } = useAuth();
  const [scanning, setScanning] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [result, setResult] = useState<Record<string, unknown> | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleFile = async (file: File) => {
    const reader = new FileReader();
    reader.onload = async (e) => {
      const dataUrl = e.target?.result as string;
      setPreview(dataUrl);
      setScanning(true);

      try {
        const base64 = dataUrl.split(",")[1];
        const mediaType = file.type as "image/jpeg" | "image/png" | "image/webp";
        const { data, error } = await supabase.functions.invoke("ocr-receipt", {
          body: { photo: { base64, mediaType }, currency: getUserCurrency() },
        });
        if (error) throw error;
        setResult(data);
      } catch {
        setResult({ quality: "poor", qualityNote: "Could not scan — fill in manually", confidence: 0 });
      } finally {
        setScanning(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleUse = () => {
    if (!result) return;
    onExtracted({
      merchant: (result.merchant as string) ?? "",
      date: (result.date as string) ?? new Date().toISOString().split("T")[0],
      amount: (result.amount as number) ?? 0,
      currency: (result.currency as string) ?? "AUD",
      category: (result.category as string) ?? "other",
      subcategory: (result.subcategory as string) ?? undefined,
      notes: (result.notes as string) ?? undefined,
      odometer: (result.odometer as number) ?? undefined,
      litres: (result.litres as number) ?? undefined,
      price_per_litre: (result.pricePerLitre as number) ?? undefined,
    });
    onClose();
  };

  const quality = result?.quality as string;
  const qualityColor = quality === "great" ? "var(--color-success)" : quality === "ok" ? "var(--color-warning)" : "var(--color-danger)";

  return (
    <div className="fixed inset-0 z-[500] flex items-center justify-center p-4">
      {/* Backdrop — site standard warm overlay */}
      <div
        className="absolute inset-0"
        style={{ background: "rgba(28,43,30,0.45)", backdropFilter: "blur(8px)" }}
        onClick={onClose}
      />
      <div
        className="relative w-full max-w-sm rounded-2xl border overflow-hidden"
        style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)", animation: "modalEnter 220ms cubic-bezier(0.22, 1, 0.36, 1) forwards" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b flex items-center justify-between" style={{ borderColor: "var(--color-surface-border)" }}>
          <div>
            <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>Scan Receipt</p>
            <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>Claude Vision extracts all details automatically</p>
          </div>
          <button onClick={onClose} className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer" style={{ background: "var(--color-surface-alt)" }}>
            <i className="ri-close-line text-sm" style={{ color: "var(--color-ink-muted)" }} />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Upload area */}
          <div
            onClick={() => fileRef.current?.click()}
            className="relative rounded-2xl border-2 border-dashed flex flex-col items-center justify-center cursor-pointer transition-all overflow-hidden"
            style={{ borderColor: "var(--color-surface-border)", minHeight: 160, background: "var(--color-surface-alt)" }}
          >
            {preview ? (
              <img src={preview} alt="Receipt" className="w-full h-40 object-contain" loading="lazy" />
            ) : (
              <>
                <div className="w-12 h-12 flex items-center justify-center rounded-2xl mb-3" style={{ background: "rgba(249,115,22,0.1)" }}>
                  <i className="ri-camera-line text-2xl" style={{ color: "var(--color-warning)" }} />
                </div>
                <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Tap to photograph receipt</p>
                <p className="text-[10px] mt-1" style={{ color: "var(--color-ink-faint)" }}>JPG, PNG, WEBP — works with crumpled receipts</p>
              </>
            )}
            {scanning && (
              <div className="absolute inset-0 flex flex-col items-center justify-center" style={{ background: "color-mix(in srgb, #0000.6)" }}>
                <i className="ri-loader-4-line animate-spin text-2xl text-white mb-2" />
                <p className="text-xs font-bold text-white">Claude is reading your receipt...</p>
              </div>
            )}
          </div>
          <input ref={fileRef} type="file" accept="image/*" capture="environment" className="hidden"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); }} />

          {/* Result preview */}
          {result && !scanning && (
            <div className="rounded-xl border p-3 space-y-2" style={{ background: "var(--color-surface-alt)", borderColor: "var(--color-surface-border)" }}>
              <div className="flex items-center gap-2 mb-1">
                <span className="text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full" style={{ background: `${qualityColor}15`, color: qualityColor }}>
                  {quality === "great" ? "Great scan" : quality === "ok" ? "OK scan" : "Poor scan"}
                </span>
                {result.confidence && <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>{result.confidence as number}% confidence</span>}
              </div>
              {result.qualityNote && <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>{result.qualityNote as string}</p>}
              {result.merchant && <div className="flex justify-between text-xs"><span style={{ color: "var(--color-ink-faint)" }}>Merchant</span><span className="font-bold" style={{ color: "var(--color-ink)" }}>{result.merchant as string}</span></div>}
              {result.date && <div className="flex justify-between text-xs"><span style={{ color: "var(--color-ink-faint)" }}>Date</span><span className="font-bold" style={{ color: "var(--color-ink)" }}>{result.date as string}</span></div>}
              {result.amount && <div className="flex justify-between text-xs"><span style={{ color: "var(--color-ink-faint)" }}>Amount</span><span className="font-bold" style={{ color: "var(--color-ink)" }}>{formatCurrency(result.amount as number, result.currency as string)}</span></div>}
              {result.category && <div className="flex justify-between text-xs"><span style={{ color: "var(--color-ink-faint)" }}>Category</span><span className="font-bold capitalize" style={{ color: getCat(result.category as string).color }}>{result.category as string}</span></div>}
              {result.litres && <div className="flex justify-between text-xs"><span style={{ color: "var(--color-ink-faint)" }}>Litres</span><span className="font-bold" style={{ color: "var(--color-ink)" }}>{result.litres as number}L</span></div>}
            </div>
          )}

          <div className="flex gap-2">
            <button onClick={onClose} className="flex-1 py-2.5 rounded-xl border text-sm font-semibold cursor-pointer" style={{ borderColor: "var(--color-surface-border)", color: "var(--color-ink-muted)" }}>
              Cancel
            </button>
            {result && !scanning && (
              <button onClick={handleUse} className="flex-1 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer" style={{ background: "var(--color-warning)" }}>
                Use this data
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Add Expense Modal ─────────────────────────────────────────────────────────
function AddExpenseModal({
  prefill,
  onSave,
  onClose,
}: {
  prefill?: Partial<Expense>;
  onSave: (expense: Omit<Expense, "id" | "created_at">) => void;
  onClose: () => void;
}) {
  const [form, setForm] = useState<Omit<Expense, "id" | "created_at">>({
    date: prefill?.date ?? new Date().toISOString().split("T")[0],
    merchant: prefill?.merchant ?? "",
    category: prefill?.category ?? "fuel",
    subcategory: prefill?.subcategory ?? "",
    amount: prefill?.amount ?? 0,
    currency: prefill?.currency ?? getUserCurrency(),
    notes: prefill?.notes ?? "",
    odometer: prefill?.odometer,
    litres: prefill?.litres,
    price_per_litre: prefill?.price_per_litre,
  });

  const cat = getCat(form.category);

  return (
    <div className="fixed inset-0 z-[450] flex items-start justify-center p-4 pt-12 md:items-center md:pt-4">
      {/* Backdrop — site standard warm overlay */}
      <div
        className="absolute inset-0"
        style={{ background: "rgba(28,43,30,0.45)", backdropFilter: "blur(8px)" }}
        onClick={onClose}
      />
      <div
        className="relative w-full max-w-sm rounded-2xl border overflow-hidden"
        style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)", animation: "modalEnter 220ms cubic-bezier(0.22, 1, 0.36, 1) forwards" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="max-h-[85vh] overflow-y-auto">
          <div className="px-5 py-4 border-b flex items-center justify-between sticky top-0 z-10" style={{ borderColor: "var(--color-surface-border)", background: "var(--color-card)" }}>
            <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>Add Expense</p>
            <button onClick={onClose} className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer" style={{ background: "var(--color-surface-alt)" }}>
              <i className="ri-close-line text-sm" style={{ color: "var(--color-ink-muted)" }} />
            </button>
          </div>
          <div className="p-5 space-y-4">
            {/* Category picker */}
            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider block mb-2" style={{ color: "var(--color-ink-faint)" }}>Category</label>
              <div className="grid grid-cols-5 gap-1.5">
                {CATEGORIES.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => setForm((f) => ({ ...f, category: c.id }))}
                    className="flex flex-col items-center gap-1 p-2 rounded-xl border cursor-pointer transition-all"
                    style={{
                      borderColor: form.category === c.id ? c.color : "var(--color-surface-border)",
                      background: form.category === c.id ? `${c.color}12` : "var(--color-surface-alt)",
                    }}
                  >
                    <i className={`${c.icon} text-sm`} style={{ color: form.category === c.id ? c.color : "var(--color-ink-faint)" }} />
                    <span className="text-[8px] font-bold" style={{ color: form.category === c.id ? c.color : "var(--color-ink-faint)" }}>{c.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Date + Amount */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider block mb-1" style={{ color: "var(--color-ink-faint)" }}>Date</label>
                <input type="date" value={form.date} onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border text-sm outline-none"
                  style={{ borderColor: "var(--color-surface-border)", background: "var(--color-surface-alt)", color: "var(--color-ink)" }} />
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider block mb-1" style={{ color: "var(--color-ink-faint)" }}>Amount</label>
                <input type="number" step="0.01" min="0" value={form.amount || ""} onChange={(e) => setForm((f) => ({ ...f, amount: parseFloat(e.target.value) || 0 }))}
                  className="w-full px-3 py-2 rounded-xl border text-sm outline-none"
                  style={{ borderColor: "var(--color-surface-border)", background: "var(--color-surface-alt)", color: "var(--color-ink)" }}
                  placeholder="0.00" />
              </div>
            </div>

            {/* Merchant */}
            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider block mb-1" style={{ color: "var(--color-ink-faint)" }}>Merchant / Description</label>
              <input value={form.merchant} onChange={(e) => setForm((f) => ({ ...f, merchant: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border text-sm outline-none"
                style={{ borderColor: "var(--color-surface-border)", background: "var(--color-surface-alt)", color: "var(--color-ink)" }}
                placeholder="e.g. BP Fuel Station, Bob Jane T-Marts" />
            </div>

            {/* Fuel-specific fields */}
            {form.category === "fuel" && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider block mb-1" style={{ color: "var(--color-ink-faint)" }}>Volume (L / gal)</label>
                  <input type="number" step="0.1" min="0" value={form.litres || ""} onChange={(e) => setForm((f) => ({ ...f, litres: parseFloat(e.target.value) || undefined }))}
                    className="w-full px-3 py-2 rounded-xl border text-sm outline-none"
                    style={{ borderColor: "var(--color-surface-border)", background: "var(--color-surface-alt)", color: "var(--color-ink)" }}
                    placeholder="e.g. 65.4" />
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider block mb-1" style={{ color: "var(--color-ink-faint)" }}>Price per unit</label>
                  <input type="number" step="0.1" min="0" value={form.price_per_litre || ""} onChange={(e) => setForm((f) => ({ ...f, price_per_litre: parseFloat(e.target.value) || undefined }))}
                    className="w-full px-3 py-2 rounded-xl border text-sm outline-none"
                    style={{ borderColor: "var(--color-surface-border)", background: "var(--color-surface-alt)", color: "var(--color-ink)" }}
                    placeholder="e.g. 1.89" />
                </div>
              </div>
            )}

            {/* Odometer */}
            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider block mb-1" style={{ color: "var(--color-ink-faint)" }}>Odometer (km / mi) — optional</label>
              <input type="number" min="0" value={form.odometer || ""} onChange={(e) => setForm((f) => ({ ...f, odometer: parseInt(e.target.value) || undefined }))}
                className="w-full px-3 py-2 rounded-xl border text-sm outline-none"
                style={{ borderColor: "var(--color-surface-border)", background: "var(--color-surface-alt)", color: "var(--color-ink)" }}
                placeholder="e.g. 142500" />
            </div>

            {/* Notes */}
            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider block mb-1" style={{ color: "var(--color-ink-faint)" }}>Notes (optional)</label>
              <textarea value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                rows={2} maxLength={500}
                className="w-full px-3 py-2 rounded-xl border text-sm outline-none resize-none"
                style={{ borderColor: "var(--color-surface-border)", background: "var(--color-surface-alt)", color: "var(--color-ink)" }}
                placeholder="Any extra details..." />
            </div>

            <div className="flex gap-2 pt-1">
              <button onClick={onClose} className="flex-1 py-2.5 rounded-xl border text-sm font-semibold cursor-pointer" style={{ borderColor: "var(--color-surface-border)", color: "var(--color-ink-muted)" }}>Cancel</button>
              <button
                onClick={() => { if (form.merchant && form.amount > 0) onSave(form); }}
                disabled={!form.merchant || form.amount <= 0}
                className="flex-1 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer disabled:opacity-50"
                style={{ background: cat.color }}
              >
                Save Expense
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Edit Expense Modal ────────────────────────────────────────────────────────
function EditExpenseModal({ expense, onSave, onClose }: { expense: Expense; onSave: (e: Expense) => void; onClose: () => void }) {
  const [form, setForm] = useState<Expense>({ ...expense });
  const cat = getCat(form.category);
  return (
    <div className="fixed inset-0 z-[450] flex items-center justify-center p-4">
      {/* Backdrop — site standard warm overlay */}
      <div
        className="absolute inset-0"
        style={{ background: "rgba(28,43,30,0.45)", backdropFilter: "blur(8px)" }}
        onClick={onClose}
      />
      <div
        className="relative w-full max-w-sm rounded-2xl border overflow-hidden max-h-[90vh] overflow-y-auto"
        style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)", animation: "modalEnter 220ms cubic-bezier(0.22, 1, 0.36, 1) forwards" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b flex items-center justify-between sticky top-0" style={{ borderColor: "var(--color-surface-border)", background: "var(--color-card)" }}>
          <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>Edit Expense</p>
          <button onClick={onClose} className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer" style={{ background: "var(--color-surface-alt)" }}>
            <i className="ri-close-line text-sm" style={{ color: "var(--color-ink-muted)" }} />
          </button>
        </div>
        <div className="p-5 space-y-4">
          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider block mb-2" style={{ color: "var(--color-ink-faint)" }}>Category</label>
            <div className="grid grid-cols-5 gap-1.5">
              {CATEGORIES.map((c) => (
                <button key={c.id} onClick={() => setForm((f) => ({ ...f, category: c.id }))}
                  className="flex flex-col items-center gap-1 p-2 rounded-xl border cursor-pointer transition-all"
                  style={{ borderColor: form.category === c.id ? c.color : "var(--color-surface-border)", background: form.category === c.id ? `${c.color}12` : "var(--color-surface-alt)" }}>
                  <i className={`${c.icon} text-sm`} style={{ color: form.category === c.id ? c.color : "var(--color-ink-faint)" }} />
                  <span className="text-[8px] font-bold" style={{ color: form.category === c.id ? c.color : "var(--color-ink-faint)" }}>{c.label}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider block mb-1" style={{ color: "var(--color-ink-faint)" }}>Date</label>
              <input type="date" value={form.date} onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border text-sm outline-none"
                style={{ borderColor: "var(--color-surface-border)", background: "var(--color-surface-alt)", color: "var(--color-ink)" }} />
            </div>
            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider block mb-1" style={{ color: "var(--color-ink-faint)" }}>Amount</label>
              <input type="number" step="0.01" min="0" value={form.amount || ""} onChange={(e) => setForm((f) => ({ ...f, amount: parseFloat(e.target.value) || 0 }))}
                className="w-full px-3 py-2 rounded-xl border text-sm outline-none"
                style={{ borderColor: "var(--color-surface-border)", background: "var(--color-surface-alt)", color: "var(--color-ink)" }} />
            </div>
          </div>
          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider block mb-1" style={{ color: "var(--color-ink-faint)" }}>Merchant / Description</label>
            <input value={form.merchant} onChange={(e) => setForm((f) => ({ ...f, merchant: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border text-sm outline-none"
              style={{ borderColor: "var(--color-surface-border)", background: "var(--color-surface-alt)", color: "var(--color-ink)" }} />
          </div>
          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider block mb-1" style={{ color: "var(--color-ink-faint)" }}>Notes</label>
            <textarea value={form.notes || ""} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} rows={2} maxLength={500}
              className="w-full px-3 py-2 rounded-xl border text-sm outline-none resize-none"
              style={{ borderColor: "var(--color-surface-border)", background: "var(--color-surface-alt)", color: "var(--color-ink)" }} />
          </div>
          <div className="flex gap-2 pt-1">
            <button onClick={onClose} className="flex-1 py-2.5 rounded-xl border text-sm font-semibold cursor-pointer" style={{ borderColor: "var(--color-surface-border)", color: "var(--color-ink-muted)" }}>Cancel</button>
            <button onClick={() => { if (form.merchant && form.amount > 0) onSave(form); }} disabled={!form.merchant || form.amount <= 0}
              className="flex-1 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer disabled:opacity-50"
              style={{ background: cat.color }}>Save Changes</button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Main ExpenseLog ───────────────────────────────────────────────────────────
interface Props {
  systemId: string;
  expenses: Expense[];
  onAdd: (expense: Omit<Expense, "id" | "created_at">) => void;
  onEdit: (expense: Expense) => void;
  onDelete: (id: string) => void;
  loading: boolean;
}

export default function ExpenseLog({ systemId, expenses, onAdd, onEdit, onDelete, loading }: Props) {
  const [showOcr, setShowOcr] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [editExpense, setEditExpense] = useState<Expense | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [ocrPrefill, setOcrPrefill] = useState<Partial<Expense> | undefined>();
  const [filterCat, setFilterCat] = useState<string>("all");
  const filtered = filterCat === "all" ? expenses : expenses.filter((e) => e.category === filterCat);

  const totalByCategory = expenses.reduce<Record<string, number>>((acc, e) => {
    acc[e.category] = (acc[e.category] ?? 0) + e.amount;
    return acc;
  }, {});

  const totalAll = expenses.reduce((s, e) => s + e.amount, 0);

  const handleOcrExtracted = (data: Partial<Expense>) => {
    setOcrPrefill(data);
    setShowAdd(true);
  };

  const timeAgo = (dateStr: string) => {
    const diff = Date.now() - new Date(dateStr).getTime();
    const days = Math.floor(diff / 86400000);
    if (days === 0) return "Today";
    if (days === 1) return "Yesterday";
    if (days < 7) return `${days}d ago`;
    if (days < 30) return `${Math.floor(days / 7)}w ago`;
    return `${Math.floor(days / 30)}mo ago`;
  };

  const formatDate = (dateStr: string) => {
    try { return new Date(dateStr).toLocaleDateString(getUserLocale()); } catch { return dateStr; }
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>Expense Log</p>
          <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>Track every rig cost — fuel, tyres, service, camping</p>
        </div>
        <div className="flex items-center gap-2">
          {expenses.length > 0 && (
            <button
              onClick={() => exportExpensesToCSV(expenses)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl border text-[11px] font-bold cursor-pointer whitespace-nowrap"
              style={{ borderColor: "var(--color-surface-border)", color: "var(--color-ink-muted)" }}
              title="Export to CSV"
            >
              <i className="ri-download-line text-xs" />CSV
            </button>
          )}
          <button
            onClick={() => setShowOcr(true)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl border text-[11px] font-bold cursor-pointer whitespace-nowrap"
            style={{ borderColor: "rgba(249,115,22,0.3)", color: "var(--color-warning)", background: "rgba(249,115,22,0.06)" }}
          >
            <i className="ri-camera-line text-xs" />Scan Receipt
          </button>
          <button
            onClick={() => { setOcrPrefill(undefined); setShowAdd(true); }}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-[11px] font-bold text-white cursor-pointer whitespace-nowrap"
            style={{ background: "var(--color-warning)" }}
          >
            <i className="ri-add-line text-xs" />Add
          </button>
        </div>
      </div>

      {/* Summary + chart toggle */}
      {expenses.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <div className="p-3 rounded-xl border" style={{ background: "var(--color-surface-alt)", borderColor: "var(--color-surface-border)" }}>
            <p className="text-[9px] font-bold uppercase tracking-wider mb-1" style={{ color: "var(--color-ink-faint)" }}>Total Spent</p>
            <p className="text-base font-black" style={{ color: "var(--color-ink)" }}>{formatCurrency(totalAll)}</p>
          </div>
          {Object.entries(totalByCategory).slice(0, 3).map(([cat, total]) => {
            const c = getCat(cat);
            return (
              <div key={cat} className="p-3 rounded-xl border" style={{ background: "var(--color-surface-alt)", borderColor: "var(--color-surface-border)" }}>
                <p className="text-[9px] font-bold uppercase tracking-wider mb-1" style={{ color: c.color }}>{c.label}</p>
                <p className="text-base font-black" style={{ color: "var(--color-ink)" }}>{formatCurrency(total)}</p>
              </div>
            );
          })}
        </div>
      )}

      {/* Category filter */}
      {expenses.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            onClick={() => setFilterCat("all")}
            className="px-3 py-1.5 rounded-full text-[10px] font-bold cursor-pointer whitespace-nowrap flex-shrink-0"
            style={{ background: filterCat === "all" ? "var(--color-warning)" : "var(--color-surface-alt)", color: filterCat === "all" ? "white" : "var(--color-ink-muted)" }}
          >
            All ({expenses.length})
          </button>
          {CATEGORIES.filter((c) => totalByCategory[c.id]).map((c) => (
            <button
              key={c.id}
              onClick={() => setFilterCat(c.id)}
              className="px-3 py-1.5 rounded-full text-[10px] font-bold cursor-pointer whitespace-nowrap flex-shrink-0"
              style={{ background: filterCat === c.id ? c.color : "var(--color-surface-alt)", color: filterCat === c.id ? "white" : "var(--color-ink-muted)" }}
            >
              {c.label}
            </button>
          ))}
        </div>
      )}

      {/* Expense list */}
      <div className="rounded-2xl border overflow-hidden" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
        {loading ? (
          <div className="flex items-center justify-center py-10">
            <i className="ri-loader-4-line animate-spin text-xl" style={{ color: "var(--color-ink-faint)" }} />
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-10 text-center px-4">
            <i className="ri-receipt-line text-2xl mb-2" style={{ color: "var(--color-ink-faint)" }} />
            <p className="text-xs font-semibold mb-1" style={{ color: "var(--color-ink)" }}>No expenses yet</p>
            <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>Scan a receipt or add manually to start tracking your rig costs.</p>
          </div>
        ) : (
          <div className="divide-y" style={{ borderColor: "var(--color-surface-border)" }}>
            {filtered.map((expense) => {
              const cat = getCat(expense.category);
              return (
                <div key={expense.id} className="flex items-center gap-3 px-4 py-3 group">
                  <div className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: `${cat.color}12` }}>
                    <i className={`${cat.icon} text-sm`} style={{ color: cat.color }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold truncate" style={{ color: "var(--color-ink)" }}>{expense.merchant}</p>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: `${cat.color}12`, color: cat.color }}>{cat.label}</span>
                      {expense.litres && <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>{expense.litres}L</span>}
                      <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>{formatDate(expense.date)}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>{formatCurrency(expense.amount, expense.currency)}</p>
                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button onClick={() => setEditExpense(expense)} className="w-6 h-6 flex items-center justify-center rounded-lg cursor-pointer" style={{ background: "var(--color-surface-alt)" }}>
                        <i className="ri-pencil-line text-[10px]" style={{ color: "var(--color-ink-muted)" }} />
                      </button>
                      <button onClick={() => setConfirmDelete(expense.id)} className="w-6 h-6 flex items-center justify-center rounded-lg cursor-pointer" style={{ background: "rgba(239,68,68,0.08)" }}>
                        <i className="ri-delete-bin-line text-[10px]" style={{ color: "var(--color-danger)" }} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {showOcr && <OcrReceiptModal onExtracted={handleOcrExtracted} onClose={() => setShowOcr(false)} />}
      {showAdd && (
        <AddExpenseModal
          prefill={ocrPrefill}
          onSave={(e) => { onAdd(e); setShowAdd(false); setOcrPrefill(undefined); }}
          onClose={() => { setShowAdd(false); setOcrPrefill(undefined); }}
        />
      )}
      {editExpense && (
        <EditExpenseModal
          expense={editExpense}
          onSave={(e) => { onEdit(e); setEditExpense(null); }}
          onClose={() => setEditExpense(null)}
        />
      )}
      {confirmDelete && (
        <div className="fixed inset-0 z-[500] flex items-center justify-center p-4">
          {/* Backdrop — site standard warm overlay */}
          <div
            className="absolute inset-0"
            style={{ background: "rgba(28,43,30,0.45)", backdropFilter: "blur(8px)" }}
            onClick={() => setConfirmDelete(null)}
          />
          <div
            className="relative w-full max-w-xs rounded-2xl border p-5 space-y-4"
            style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)", animation: "modalEnter 220ms cubic-bezier(0.22, 1, 0.36, 1) forwards" }}
            onClick={(e) => e.stopPropagation()}
          >
            <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>Delete expense?</p>
            <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>This can&apos;t be undone.</p>
            <div className="flex gap-2">
              <button onClick={() => setConfirmDelete(null)} className="flex-1 py-2.5 rounded-xl border text-sm font-semibold cursor-pointer" style={{ borderColor: "var(--color-surface-border)", color: "var(--color-ink-muted)" }}>Cancel</button>
              <button onClick={() => { onDelete(confirmDelete); setConfirmDelete(null); }} className="flex-1 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer" style={{ background: "var(--color-danger)" }}>Delete</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
