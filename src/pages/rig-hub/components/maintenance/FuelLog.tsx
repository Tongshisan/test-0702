import { useState } from "react";
import { getSavedRegion } from "@/lib/regionData";

function getUserLocale(): string { return navigator.language || "en-AU"; }
function getUserCurrency(): string {
  try { return getSavedRegion().currency || "AUD"; } catch { return "AUD"; }
}
function getUserCurrencySymbol(): string {
  try { return getSavedRegion().currencySymbol || "$"; } catch { return "$"; }
}
// Detect if user is in an imperial (miles/gallons) locale
function isImperialLocale(): boolean {
  const lang = navigator.language || "";
  return lang === "en-US" || lang.startsWith("en-US");
}
function formatMoney(amount: number): string {
  const locale = getUserLocale();
  const currency = getUserCurrency();
  return new Intl.NumberFormat(locale, { style: "currency", currency, maximumFractionDigits: 2 }).format(amount);
}

export interface FuelEntry {
  id: string;
  date: string;
  litres: number;
  amount: number;
  price_per_litre: number;
  odometer?: number;
  location?: string;
  fuel_type: "diesel" | "petrol" | "lpg" | "adblue";
  full_tank: boolean;
  notes?: string;
}

const FUEL_TYPES = [
  { id: "diesel", label: "Diesel", color: "#f59e0b" },
  { id: "petrol", label: "Petrol", color: "var(--color-success)" },
  { id: "lpg",    label: "LPG",    color: "var(--color-warning)" },
  { id: "adblue", label: "AdBlue", color: "#0ea5e9" },
];

function calcEconomy(entries: FuelEntry[]): { l100km: number | null; mpg: number | null; costPer100km: number | null; lastFillKm: number | null } {
  const withOdo = entries.filter((e) => e.odometer && e.full_tank).sort((a, b) => (a.odometer ?? 0) - (b.odometer ?? 0));
  if (withOdo.length < 2) return { l100km: null, mpg: null, costPer100km: null, lastFillKm: null };
  const last = withOdo[withOdo.length - 1];
  const prev = withOdo[withOdo.length - 2];
  const km = (last.odometer ?? 0) - (prev.odometer ?? 0);
  if (km <= 0) return { l100km: null, mpg: null, costPer100km: null, lastFillKm: km };
  const l100km = (last.litres / km) * 100;
  const miles = km * 0.621371;
  const gallons = last.litres * 0.264172;
  const mpg = gallons > 0 ? miles / gallons : null;
  const costPer100km = (last.amount / km) * 100;
  return {
    l100km: Math.round(l100km * 10) / 10,
    mpg: mpg ? Math.round(mpg * 10) / 10 : null,
    costPer100km: Math.round(costPer100km * 10) / 10,
    lastFillKm: km,
  };
}

function EditFuelModal({ entry, onSave, onClose }: { entry: FuelEntry; onSave: (e: FuelEntry) => void; onClose: () => void }) {
  const [form, setForm] = useState<FuelEntry>({ ...entry });
  const autoPrice = form.litres > 0 && form.amount > 0 ? Math.round((form.amount / form.litres) * 100) / 100 : 0;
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
          <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>Edit Fill-Up</p>
          <button onClick={onClose} className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer" style={{ background: "var(--color-surface-alt)" }}>
            <i className="ri-close-line text-sm" style={{ color: "var(--color-ink-muted)" }} />
          </button>
        </div>
        <div className="p-5 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider block mb-1" style={{ color: "var(--color-ink-faint)" }}>Date</label>
              <input type="date" value={form.date} onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border text-sm outline-none"
                style={{ borderColor: "var(--color-surface-border)", background: "var(--color-surface-alt)", color: "var(--color-ink)" }} />
            </div>
            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider block mb-1" style={{ color: "var(--color-ink-faint)" }}>Litres</label>
              <input type="number" step="0.1" min="0" value={form.litres || ""} onChange={(e) => setForm((f) => ({ ...f, litres: parseFloat(e.target.value) || 0 }))}
                className="w-full px-3 py-2 rounded-xl border text-sm outline-none"
                style={{ borderColor: "var(--color-surface-border)", background: "var(--color-surface-alt)", color: "var(--color-ink)" }} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider block mb-1" style={{ color: "var(--color-ink-faint)" }}>Total Cost</label>
              <input type="number" step="0.01" min="0" value={form.amount || ""} onChange={(e) => setForm((f) => ({ ...f, amount: parseFloat(e.target.value) || 0 }))}
                className="w-full px-3 py-2 rounded-xl border text-sm outline-none"
                style={{ borderColor: "var(--color-surface-border)", background: "var(--color-surface-alt)", color: "var(--color-ink)" }} />
            </div>
            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider block mb-1" style={{ color: "var(--color-ink-faint)" }}>¢/L</label>
              <input type="number" step="0.1" min="0" value={form.price_per_litre || autoPrice || ""} onChange={(e) => setForm((f) => ({ ...f, price_per_litre: parseFloat(e.target.value) || 0 }))}
                className="w-full px-3 py-2 rounded-xl border text-sm outline-none"
                style={{ borderColor: "var(--color-surface-border)", background: "var(--color-surface-alt)", color: "var(--color-ink)" }} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider block mb-1" style={{ color: "var(--color-ink-faint)" }}>Odometer (km)</label>
              <input type="number" min="0" value={form.odometer || ""} onChange={(e) => setForm((f) => ({ ...f, odometer: parseInt(e.target.value) || undefined }))}
                className="w-full px-3 py-2 rounded-xl border text-sm outline-none"
                style={{ borderColor: "var(--color-surface-border)", background: "var(--color-surface-alt)", color: "var(--color-ink)" }} />
            </div>
            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider block mb-1" style={{ color: "var(--color-ink-faint)" }}>Location</label>
              <input value={form.location || ""} onChange={(e) => setForm((f) => ({ ...f, location: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border text-sm outline-none"
                style={{ borderColor: "var(--color-surface-border)", background: "var(--color-surface-alt)", color: "var(--color-ink)" }} />
            </div>
          </div>
          <div className="flex gap-2 pt-1">
            <button onClick={onClose} className="flex-1 py-2.5 rounded-xl border text-sm font-semibold cursor-pointer" style={{ borderColor: "var(--color-surface-border)", color: "var(--color-ink-muted)" }}>Cancel</button>
            <button onClick={() => { if (form.litres > 0 && form.amount > 0) onSave(form); }} disabled={form.litres <= 0 || form.amount <= 0}
              className="flex-1 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer disabled:opacity-50"
              style={{ background: "#f59e0b" }}>Save Changes</button>
          </div>
        </div>
      </div>
    </div>
  );
}

function AddFuelModal({ onSave, onClose, tankSize }: { onSave: (e: Omit<FuelEntry, "id">) => void; onClose: () => void; tankSize?: number }) {
  const [form, setForm] = useState<Omit<FuelEntry, "id">>({
    date: new Date().toISOString().split("T")[0],
    litres: 0,
    amount: 0,
    price_per_litre: 0,
    fuel_type: "diesel",
    full_tank: true,
    location: "",
    notes: "",
  });

  const autoPrice = form.litres > 0 && form.amount > 0 ? Math.round((form.amount / form.litres) * 100) / 100 : 0;
  const overflowWarning = tankSize && tankSize > 0 && form.litres > tankSize;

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
          <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>Log Fill-Up</p>
          <button onClick={onClose} className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer" style={{ background: "var(--color-surface-alt)" }}>
            <i className="ri-close-line text-sm" style={{ color: "var(--color-ink-muted)" }} />
          </button>
        </div>
        <div className="p-5 space-y-4">
          {/* Fuel type */}
          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider block mb-2" style={{ color: "var(--color-ink-faint)" }}>Fuel Type</label>
            <div className="flex gap-2">
              {FUEL_TYPES.map((ft) => (
                <button key={ft.id} onClick={() => setForm((f) => ({ ...f, fuel_type: ft.id as FuelEntry["fuel_type"] }))}
                  className="flex-1 py-2 rounded-xl border text-[10px] font-bold cursor-pointer"
                  style={{ borderColor: form.fuel_type === ft.id ? ft.color : "var(--color-surface-border)", background: form.fuel_type === ft.id ? `${ft.color}12` : "var(--color-surface-alt)", color: form.fuel_type === ft.id ? ft.color : "var(--color-ink-faint)" }}>
                  {ft.label}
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
              <label className="text-[10px] font-bold uppercase tracking-wider block mb-1" style={{ color: "var(--color-ink-faint)" }}>Litres</label>
              <input type="number" step="0.1" min="0" value={form.litres || ""} onChange={(e) => setForm((f) => ({ ...f, litres: parseFloat(e.target.value) || 0 }))}
                className="w-full px-3 py-2 rounded-xl border text-sm outline-none"
                style={{ borderColor: "var(--color-surface-border)", background: "var(--color-surface-alt)", color: "var(--color-ink)" }}
                placeholder="e.g. 65.4" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider block mb-1" style={{ color: "var(--color-ink-faint)" }}>Total Cost ({getUserCurrency()})</label>
              <input type="number" step="0.01" min="0" value={form.amount || ""} onChange={(e) => setForm((f) => ({ ...f, amount: parseFloat(e.target.value) || 0 }))}
                className="w-full px-3 py-2 rounded-xl border text-sm outline-none"
                style={{ borderColor: "var(--color-surface-border)", background: "var(--color-surface-alt)", color: "var(--color-ink)" }}
                placeholder="e.g. 124.50" />
            </div>
            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider block mb-1" style={{ color: "var(--color-ink-faint)" }}>Price per unit ({getUserCurrencySymbol()}/L or /gal)</label>
              <input type="number" step="0.01" min="0" value={form.price_per_litre || autoPrice || ""} onChange={(e) => setForm((f) => ({ ...f, price_per_litre: parseFloat(e.target.value) || 0 }))}
                className="w-full px-3 py-2 rounded-xl border text-sm outline-none"
                style={{ borderColor: "var(--color-surface-border)", background: "var(--color-surface-alt)", color: "var(--color-ink)" }}
                placeholder={autoPrice ? String(autoPrice) : "e.g. 1.89"} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider block mb-1" style={{ color: "var(--color-ink-faint)" }}>Odometer (km / mi)</label>
              <input type="number" min="0" value={form.odometer || ""} onChange={(e) => setForm((f) => ({ ...f, odometer: parseInt(e.target.value) || undefined }))}
                className="w-full px-3 py-2 rounded-xl border text-sm outline-none"
                style={{ borderColor: "var(--color-surface-border)", background: "var(--color-surface-alt)", color: "var(--color-ink)" }}
                placeholder="e.g. 142500" />
            </div>
            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider block mb-1" style={{ color: "var(--color-ink-faint)" }}>Location</label>
              <input value={form.location} onChange={(e) => setForm((f) => ({ ...f, location: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border text-sm outline-none"
                style={{ borderColor: "var(--color-surface-border)", background: "var(--color-surface-alt)", color: "var(--color-ink)" }}
                placeholder="e.g. Broken Hill" />
            </div>
          </div>

          {/* Overflow warning */}
          {overflowWarning && (
            <div className="flex items-start gap-2 px-3 py-2 rounded-xl" style={{ background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.2)" }}>
              <i className="ri-error-warning-line text-sm flex-shrink-0" style={{ color: "var(--color-danger)" }} />
              <p className="text-[11px]" style={{ color: "var(--color-danger)" }}>
                <strong>{form.litres}L exceeds your tank size ({tankSize}L)</strong> — possible OCR misread or partial fill. Double-check the amount.
              </p>
            </div>
          )}
          {/* Full tank toggle */}
          <div className="flex items-center justify-between p-3 rounded-xl border" style={{ background: "var(--color-surface-alt)", borderColor: "var(--color-surface-border)" }}>
            <div>
              <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Full tank fill-up</p>
              <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>Required for accurate economy calculation</p>
            </div>
            <button onClick={() => setForm((f) => ({ ...f, full_tank: !f.full_tank }))}
              className="w-10 h-6 rounded-full transition-all cursor-pointer flex-shrink-0"
              style={{ background: form.full_tank ? "var(--color-success)" : "var(--color-surface-muted)" }}>
              <div className="w-4 h-4 rounded-full bg-white transition-all mx-1" style={{ transform: form.full_tank ? "translateX(16px)" : "translateX(0)" }} />
            </button>
          </div>

          <div className="flex gap-2 pt-1">
            <button onClick={onClose} className="flex-1 py-2.5 rounded-xl border text-sm font-semibold cursor-pointer" style={{ borderColor: "var(--color-surface-border)", color: "var(--color-ink-muted)" }}>Cancel</button>
            <button
              onClick={() => { if (form.litres > 0 && form.amount > 0) onSave(form); }}
              disabled={form.litres <= 0 || form.amount <= 0}
              className="flex-1 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer disabled:opacity-50"
              style={{ background: "#f59e0b" }}
            >
              Log Fill-Up
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface Props {
  entries: FuelEntry[];
  onAdd: (entry: Omit<FuelEntry, "id">) => void;
  onEdit: (entry: FuelEntry) => void;
  onDelete: (id: string) => void;
  loading: boolean;
  tankSize?: number;
}

export default function FuelLog({ entries, onAdd, onEdit, onDelete, loading, tankSize }: Props) {
  const [showAdd, setShowAdd] = useState(false);
  const [editEntry, setEditEntry] = useState<FuelEntry | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const { l100km, mpg, costPer100km, lastFillKm } = calcEconomy(entries);
  const totalSpent = entries.reduce((s, e) => s + e.amount, 0);
  const totalLitres = entries.reduce((s, e) => s + e.litres, 0);
  const imperial = isImperialLocale();
  const currencySymbol = getUserCurrencySymbol();

  const timeAgo = (dateStr: string) => {
    const diff = Date.now() - new Date(dateStr).getTime();
    const days = Math.floor(diff / 86400000);
    if (days === 0) return "Today";
    if (days === 1) return "Yesterday";
    if (days < 7) return `${days}d ago`;
    if (days < 30) return `${Math.floor(days / 7)}w ago`;
    return `${Math.floor(days / 30)}mo ago`;
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>Fuel Log</p>
          <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>Track fill-ups, economy, and fuel costs over time</p>
        </div>
        <button onClick={() => setShowAdd(true)}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-[11px] font-bold text-white cursor-pointer whitespace-nowrap"
          style={{ background: "#f59e0b" }}>
          <i className="ri-add-line text-xs" />Log Fill-Up
        </button>
      </div>

      {/* Stats */}
      {entries.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          <div className="p-3 rounded-xl border" style={{ background: "var(--color-surface-alt)", borderColor: "var(--color-surface-border)" }}>
            <p className="text-[9px] font-bold uppercase tracking-wider mb-1" style={{ color: "var(--color-ink-faint)" }}>Economy</p>
            {imperial && mpg ? (
              <p className="text-base font-black" style={{ color: mpg > 30 ? "var(--color-success)" : mpg > 20 ? "var(--color-warning)" : "var(--color-danger)" }}>{mpg} MPG</p>
            ) : (
              <p className="text-base font-black" style={{ color: l100km ? (l100km < 10 ? "var(--color-success)" : l100km < 14 ? "var(--color-warning)" : "var(--color-danger)") : "var(--color-ink)" }}>
                {l100km ? `${l100km}L/100` : "—"}
              </p>
            )}
            {lastFillKm && <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>last {imperial ? `${Math.round(lastFillKm * 0.621)}mi` : `${lastFillKm}km`}</p>}
          </div>
          <div className="p-3 rounded-xl border" style={{ background: "var(--color-surface-alt)", borderColor: "var(--color-surface-border)" }}>
            <p className="text-[9px] font-bold uppercase tracking-wider mb-1" style={{ color: "var(--color-ink-faint)" }}>{imperial ? "Cost/100mi" : "Cost/100km"}</p>
            <p className="text-base font-black" style={{ color: "var(--color-ink)" }}>{costPer100km ? `${currencySymbol}${costPer100km}` : "—"}</p>
            {tankSize && tankSize > 0 && <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>Tank: {imperial ? `${Math.round(tankSize * 0.264)}gal` : `${tankSize}L`}</p>}
          </div>
          <div className="p-3 rounded-xl border" style={{ background: "var(--color-surface-alt)", borderColor: "var(--color-surface-border)" }}>
            <p className="text-[9px] font-bold uppercase tracking-wider mb-1" style={{ color: "var(--color-ink-faint)" }}>Total Cost</p>
            <p className="text-base font-black" style={{ color: "var(--color-ink)" }}>{formatMoney(totalSpent)}</p>
            <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>{imperial ? `${(totalLitres * 0.264).toFixed(0)}gal` : `${totalLitres.toFixed(0)}L`} total</p>
          </div>
        </div>
      )}

      <div className="rounded-2xl border overflow-hidden" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
        {loading ? (
          <div className="flex items-center justify-center py-10">
            <i className="ri-loader-4-line animate-spin text-xl" style={{ color: "var(--color-ink-faint)" }} />
          </div>
        ) : entries.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-10 text-center px-4">
            <i className="ri-gas-station-line text-2xl mb-2" style={{ color: "var(--color-ink-faint)" }} />
            <p className="text-xs font-semibold mb-1" style={{ color: "var(--color-ink)" }}>No fill-ups logged yet</p>
            <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>Log your first fill-up to start tracking fuel economy and costs.</p>
          </div>
        ) : (
          <div className="divide-y" style={{ borderColor: "var(--color-surface-border)" }}>
            {entries.map((entry) => {
              const ft = FUEL_TYPES.find((f) => f.id === entry.fuel_type) ?? FUEL_TYPES[0];
              return (
                <div key={entry.id} className="flex items-center gap-3 px-4 py-3 group">
                  <div className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: `${ft.color}12` }}>
                    <i className="ri-gas-station-line text-sm" style={{ color: ft.color }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{entry.litres}L {ft.label}</p>
                      {entry.location && <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>{entry.location}</span>}
                      {entry.odometer && <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>{entry.odometer.toLocaleString()}km</span>}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>{timeAgo(entry.date)}</span>
                      {entry.price_per_litre > 0 && <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>{currencySymbol}{entry.price_per_litre.toFixed(2)}/{imperial ? "gal" : "L"}</span>}
                      {!entry.full_tank && <span className="text-[9px] px-1.5 py-0.5 rounded-full" style={{ background: "rgba(249,115,22,0.1)", color: "var(--color-warning)" }}>Partial</span>}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>{formatMoney(entry.amount)}</p>
                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button onClick={() => setEditEntry(entry)} className="w-6 h-6 flex items-center justify-center rounded-lg cursor-pointer" style={{ background: "var(--color-surface-alt)" }}>
                        <i className="ri-pencil-line text-[10px]" style={{ color: "var(--color-ink-muted)" }} />
                      </button>
                      <button onClick={() => setConfirmDelete(entry.id)} className="w-6 h-6 flex items-center justify-center rounded-lg cursor-pointer" style={{ background: "rgba(239,68,68,0.08)" }}>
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

      {showAdd && <AddFuelModal tankSize={tankSize} onSave={(e) => { onAdd(e); setShowAdd(false); }} onClose={() => setShowAdd(false)} />}
      {editEntry && <EditFuelModal entry={editEntry} onSave={(e) => { onEdit(e); setEditEntry(null); }} onClose={() => setEditEntry(null)} />}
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
            <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>Delete fill-up?</p>
            <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>This will also remove the matching expense entry. This can&apos;t be undone.</p>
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
