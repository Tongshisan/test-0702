import { useState } from "react";

export interface WarrantyItem {
  id: string;
  name: string;
  brand?: string;
  category: "electrical" | "vehicle" | "tyres" | "appliance" | "other";
  purchase_date: string;
  warranty_years: number;
  expiry_date: string;
  purchase_price?: number;
  serial_number?: string;
  notes?: string;
  claim_url?: string;
}

const CATEGORY_META: Record<string, { icon: string; color: string; label: string }> = {
  electrical: { icon: "ri-flashlight-line",   color: "#f59e0b", label: "Electrical" },
  vehicle:    { icon: "ri-car-line",           color: "#6366f1", label: "Vehicle" },
  tyres:      { icon: "ri-steering-2-line",    color: "var(--color-danger)", label: "Tyres" },
  appliance:  { icon: "ri-fridge-line",        color: "var(--color-success)", label: "Appliance" },
  other:      { icon: "ri-box-3-line",         color: "#94a3b8", label: "Other" },
};

function getWarrantyStatus(item: WarrantyItem): { status: "expired" | "expiring_soon" | "active"; daysLeft: number; label: string; color: string } {
  const expiry = new Date(item.expiry_date);
  const now = new Date();
  const daysLeft = Math.floor((expiry.getTime() - now.getTime()) / 86400000);

  if (daysLeft < 0) return { status: "expired", daysLeft, label: `Expired ${Math.abs(daysLeft)}d ago`, color: "var(--color-danger)" };
  if (daysLeft <= 30) return { status: "expiring_soon", daysLeft, label: `Expires in ${daysLeft}d`, color: "var(--color-warning)" };
  if (daysLeft <= 90) return { status: "expiring_soon", daysLeft, label: `Expires in ${Math.floor(daysLeft / 30)}mo`, color: "#eab308" };
  const months = Math.floor(daysLeft / 30);
  const years = Math.floor(months / 12);
  const label = years > 0 ? `${years}yr ${months % 12}mo left` : `${months}mo left`;
  return { status: "active", daysLeft, label, color: "var(--color-success)" };
}

function AddWarrantyModal({ onSave, onClose }: { onSave: (item: Omit<WarrantyItem, "id" | "expiry_date">) => void; onClose: () => void }) {
  const [form, setForm] = useState<Omit<WarrantyItem, "id" | "expiry_date">>({
    name: "",
    brand: "",
    category: "electrical",
    purchase_date: new Date().toISOString().split("T")[0],
    warranty_years: 2,
    purchase_price: undefined,
    serial_number: "",
    notes: "",
    claim_url: "",
  });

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
          <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>Add Warranty</p>
          <button onClick={onClose} className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer" style={{ background: "var(--color-surface-alt)" }}>
            <i className="ri-close-line text-sm" style={{ color: "var(--color-ink-muted)" }} />
          </button>
        </div>
        <div className="p-5 space-y-4">
          {/* Category */}
          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider block mb-2" style={{ color: "var(--color-ink-faint)" }}>Category</label>
            <div className="grid grid-cols-5 gap-1.5">
              {Object.entries(CATEGORY_META).map(([id, meta]) => (
                <button key={id} onClick={() => setForm((f) => ({ ...f, category: id as WarrantyItem["category"] }))}
                  className="flex flex-col items-center gap-1 p-2 rounded-xl border cursor-pointer"
                  style={{ borderColor: form.category === id ? meta.color : "var(--color-surface-border)", background: form.category === id ? `${meta.color}12` : "var(--color-surface-alt)" }}>
                  <i className={`${meta.icon} text-sm`} style={{ color: form.category === id ? meta.color : "var(--color-ink-faint)" }} />
                  <span className="text-[8px] font-bold" style={{ color: form.category === id ? meta.color : "var(--color-ink-faint)" }}>{meta.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider block mb-1" style={{ color: "var(--color-ink-faint)" }}>Item Name</label>
            <input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border text-sm outline-none"
              style={{ borderColor: "var(--color-surface-border)", background: "var(--color-surface-alt)", color: "var(--color-ink)" }}
              placeholder="e.g. Victron SmartSolar MPPT 100/50" />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider block mb-1" style={{ color: "var(--color-ink-faint)" }}>Brand</label>
              <input value={form.brand} onChange={(e) => setForm((f) => ({ ...f, brand: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border text-sm outline-none"
                style={{ borderColor: "var(--color-surface-border)", background: "var(--color-surface-alt)", color: "var(--color-ink)" }}
                placeholder="e.g. Victron" />
            </div>
            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider block mb-1" style={{ color: "var(--color-ink-faint)" }}>Warranty (years)</label>
              <input type="number" min="0.5" max="20" step="0.5" value={form.warranty_years}
                onChange={(e) => setForm((f) => ({ ...f, warranty_years: parseFloat(e.target.value) || 1 }))}
                className="w-full px-3 py-2 rounded-xl border text-sm outline-none"
                style={{ borderColor: "var(--color-surface-border)", background: "var(--color-surface-alt)", color: "var(--color-ink)" }} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider block mb-1" style={{ color: "var(--color-ink-faint)" }}>Purchase Date</label>
              <input type="date" value={form.purchase_date} onChange={(e) => setForm((f) => ({ ...f, purchase_date: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border text-sm outline-none"
                style={{ borderColor: "var(--color-surface-border)", background: "var(--color-surface-alt)", color: "var(--color-ink)" }} />
            </div>
            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider block mb-1" style={{ color: "var(--color-ink-faint)" }}>Purchase Price</label>
              <input type="number" step="0.01" min="0" value={form.purchase_price || ""}
                onChange={(e) => setForm((f) => ({ ...f, purchase_price: parseFloat(e.target.value) || undefined }))}
                className="w-full px-3 py-2 rounded-xl border text-sm outline-none"
                style={{ borderColor: "var(--color-surface-border)", background: "var(--color-surface-alt)", color: "var(--color-ink)" }}
                placeholder="e.g. 349.00" />
            </div>
          </div>

          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider block mb-1" style={{ color: "var(--color-ink-faint)" }}>Serial Number (optional)</label>
            <input value={form.serial_number} onChange={(e) => setForm((f) => ({ ...f, serial_number: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border text-sm outline-none"
              style={{ borderColor: "var(--color-surface-border)", background: "var(--color-surface-alt)", color: "var(--color-ink)" }}
              placeholder="For warranty claims" />
          </div>

          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider block mb-1" style={{ color: "var(--color-ink-faint)" }}>Warranty Claim URL (optional)</label>
            <input value={form.claim_url} onChange={(e) => setForm((f) => ({ ...f, claim_url: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border text-sm outline-none"
              style={{ borderColor: "var(--color-surface-border)", background: "var(--color-surface-alt)", color: "var(--color-ink)" }}
              placeholder="https://..." />
          </div>

          <div className="flex gap-2 pt-1">
            <button onClick={onClose} className="flex-1 py-2.5 rounded-xl border text-sm font-semibold cursor-pointer" style={{ borderColor: "var(--color-surface-border)", color: "var(--color-ink-muted)" }}>Cancel</button>
            <button
              onClick={() => { if (form.name) onSave(form); }}
              disabled={!form.name}
              className="flex-1 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer disabled:opacity-50"
              style={{ background: "var(--color-success)" }}
            >
              Save Warranty
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface Props {
  items: WarrantyItem[];
  onAdd: (item: Omit<WarrantyItem, "id" | "expiry_date">) => void;
  onImportFromRig?: () => void;
  hasRigComponents?: boolean;
  loading: boolean;
}

export default function WarrantyTracker({ items, onAdd, onImportFromRig, hasRigComponents, loading }: Props) {
  const [showAdd, setShowAdd] = useState(false);

  const expired = items.filter((i) => getWarrantyStatus(i).status === "expired");
  const expiringSoon = items.filter((i) => getWarrantyStatus(i).status === "expiring_soon");
  const active = items.filter((i) => getWarrantyStatus(i).status === "active");

  const renderItem = (item: WarrantyItem) => {
    const { label, color } = getWarrantyStatus(item);
    const meta = CATEGORY_META[item.category] ?? CATEGORY_META.other;
    return (
      <div key={item.id} className="flex items-center gap-3 px-4 py-3">
        <div className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: `${meta.color}12` }}>
          <i className={`${meta.icon} text-sm`} style={{ color: meta.color }} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-bold truncate" style={{ color: "var(--color-ink)" }}>{item.name}</p>
          <div className="flex items-center gap-2 flex-wrap mt-0.5">
            {item.brand && <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>{item.brand}</span>}
            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: `${color}12`, color }}>{label}</span>
            {item.purchase_price && <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>${item.purchase_price.toFixed(0)}</span>}
          </div>
        </div>
        {item.claim_url && (
          <a href={item.claim_url} target="_blank" rel="noopener noreferrer"
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[10px] font-bold cursor-pointer whitespace-nowrap flex-shrink-0 border"
            style={{ borderColor: `${color}30`, color, background: `${color}08` }}>
            Claim <i className="ri-external-link-line text-[9px]" />
          </a>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>Warranty Tracker</p>
          <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>Track warranties for components, tyres, and vehicle parts</p>
        </div>
        <div className="flex items-center gap-2">
          {hasRigComponents && onImportFromRig && (
            <button onClick={onImportFromRig}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-[11px] font-bold cursor-pointer whitespace-nowrap border"
              style={{ borderColor: "rgba(99,102,241,0.3)", color: "#6366f1", background: "rgba(99,102,241,0.06)" }}>
              <i className="ri-download-line text-xs" />{items.length === 0 ? "Import from rig" : "Re-import rig"}
            </button>
          )}
          <button onClick={() => setShowAdd(true)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-[11px] font-bold text-white cursor-pointer whitespace-nowrap"
            style={{ background: "var(--color-success)" }}>
            <i className="ri-add-line text-xs" />Add
          </button>
        </div>
      </div>

      {/* Summary */}
      {items.length > 0 && (
        <div className="grid grid-cols-3 gap-2">
          <div className="p-3 rounded-xl border" style={{ background: "var(--color-surface-alt)", borderColor: "var(--color-surface-border)" }}>
            <p className="text-[9px] font-bold uppercase tracking-wider mb-1" style={{ color: "var(--color-success)" }}>Active</p>
            <p className="text-lg font-black" style={{ color: "var(--color-ink)" }}>{active.length}</p>
          </div>
          <div className="p-3 rounded-xl border" style={{ background: "var(--color-surface-alt)", borderColor: "var(--color-surface-border)" }}>
            <p className="text-[9px] font-bold uppercase tracking-wider mb-1" style={{ color: "var(--color-warning)" }}>Expiring</p>
            <p className="text-lg font-black" style={{ color: "var(--color-ink)" }}>{expiringSoon.length}</p>
          </div>
          <div className="p-3 rounded-xl border" style={{ background: "var(--color-surface-alt)", borderColor: "var(--color-surface-border)" }}>
            <p className="text-[9px] font-bold uppercase tracking-wider mb-1" style={{ color: "var(--color-danger)" }}>Expired</p>
            <p className="text-lg font-black" style={{ color: "var(--color-ink)" }}>{expired.length}</p>
          </div>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-10">
          <i className="ri-loader-4-line animate-spin text-xl" style={{ color: "var(--color-ink-faint)" }} />
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border p-8 text-center" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)", borderStyle: "dashed" }}>
          <i className="ri-shield-check-line text-2xl mb-2" style={{ color: "var(--color-ink-faint)" }} />
          <p className="text-xs font-semibold mb-1" style={{ color: "var(--color-ink)" }}>No warranties tracked yet</p>
          <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>Add your Victron gear, tyres, and vehicle components to never miss a warranty claim.</p>
        </div>
      ) : (
        <>
          {expiringSoon.length > 0 && (
            <div className="rounded-2xl border overflow-hidden" style={{ background: "var(--color-card)", borderColor: "rgba(249,115,22,0.2)" }}>
              <div className="px-4 py-2 border-b" style={{ borderColor: "rgba(249,115,22,0.1)", background: "rgba(249,115,22,0.03)" }}>
                <p className="text-[9px] font-black uppercase tracking-widest" style={{ color: "var(--color-warning)" }}>Expiring Soon — {expiringSoon.length}</p>
              </div>
              <div className="divide-y" style={{ borderColor: "var(--color-surface-border)" }}>
                {expiringSoon.map(renderItem)}
              </div>
            </div>
          )}
          {active.length > 0 && (
            <div className="rounded-2xl border overflow-hidden" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
              <div className="px-4 py-2 border-b" style={{ borderColor: "var(--color-surface-border)" }}>
                <p className="text-[9px] font-black uppercase tracking-widest" style={{ color: "var(--color-success)" }}>Active — {active.length}</p>
              </div>
              <div className="divide-y" style={{ borderColor: "var(--color-surface-border)" }}>
                {active.map(renderItem)}
              </div>
            </div>
          )}
          {expired.length > 0 && (
            <div className="rounded-2xl border overflow-hidden" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
              <div className="px-4 py-2 border-b" style={{ borderColor: "var(--color-surface-border)" }}>
                <p className="text-[9px] font-black uppercase tracking-widest" style={{ color: "var(--color-ink-faint)" }}>Expired — {expired.length}</p>
              </div>
              <div className="divide-y" style={{ borderColor: "var(--color-surface-border)" }}>
                {expired.map(renderItem)}
              </div>
            </div>
          )}
        </>
      )}

      {showAdd && <AddWarrantyModal onSave={(item) => { onAdd(item); setShowAdd(false); }} onClose={() => setShowAdd(false)} />}
    </div>
  );
}
