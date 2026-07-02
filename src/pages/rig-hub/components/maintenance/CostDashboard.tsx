import { useState } from "react";
import type { Expense } from "./ExpenseLog";
import type { FuelEntry } from "./FuelLog";
import { getSavedRegion } from "@/lib/regionData";

function getUserLocale(): string { return navigator.language || "en-AU"; }
function getUserCurrency(): string {
  try { return getSavedRegion().currency || "AUD"; } catch { return "AUD"; }
}
function getUserCurrencySymbol(): string {
  try { return getSavedRegion().currencySymbol || "$"; } catch { return "$"; }
}
function formatMoney(amount: number): string {
  const locale = getUserLocale();
  const currency = getUserCurrency();
  return new Intl.NumberFormat(locale, { style: "currency", currency, maximumFractionDigits: 0 }).format(amount);
}
function fmtDate(d: string): string {
  try { return new Date(d).toLocaleDateString(getUserLocale()); } catch { return d; }
}

interface AdminItem {
  id: string;
  type: "insurance" | "registration" | "roadside" | "other";
  name: string;
  provider?: string;
  renewal_date: string;
  cost?: number;
  policy_number?: string;
  notes?: string;
}

const ADMIN_TYPES: { id: AdminItem["type"]; label: string; icon: string; color: string }[] = [
  { id: "insurance",    label: "Insurance",              icon: "ri-shield-check-line",  color: "var(--color-success)" },
  { id: "registration", label: "Road Tax / Rego",        icon: "ri-file-text-line",     color: "#6366f1" },
  { id: "roadside",     label: "Roadside Assist",        icon: "ri-roadster-line",      color: "#f59e0b" },
  { id: "other",        label: "Other",                  icon: "ri-calendar-line",      color: "#94a3b8" },
];

function getDaysUntil(dateStr: string): number {
  return Math.floor((new Date(dateStr).getTime() - Date.now()) / 86400000);
}

function AddAdminModal({ onSave, onClose }: { onSave: (item: Omit<AdminItem, "id">) => void; onClose: () => void }) {
  const [form, setForm] = useState<Omit<AdminItem, "id">>({
    type: "insurance",
    name: "",
    provider: "",
    renewal_date: new Date(Date.now() + 365 * 86400000).toISOString().split("T")[0],
    cost: undefined,
    policy_number: "",
    notes: "",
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
        className="relative w-full max-w-sm rounded-2xl border overflow-hidden"
        style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)", animation: "modalEnter 220ms cubic-bezier(0.22, 1, 0.36, 1) forwards" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b flex items-center justify-between" style={{ borderColor: "var(--color-surface-border)" }}>
          <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>Add Admin Item</p>
          <button onClick={onClose} className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer" style={{ background: "var(--color-surface-alt)" }}>
            <i className="ri-close-line text-sm" style={{ color: "var(--color-ink-muted)" }} />
          </button>
        </div>
        <div className="p-5 space-y-4">
          <div className="grid grid-cols-4 gap-1.5">
            {ADMIN_TYPES.map((t) => (
              <button key={t.id} onClick={() => setForm((f) => ({ ...f, type: t.id }))}
                className="flex flex-col items-center gap-1 p-2 rounded-xl border cursor-pointer"
                style={{ borderColor: form.type === t.id ? t.color : "var(--color-surface-border)", background: form.type === t.id ? `${t.color}12` : "var(--color-surface-alt)" }}>
                <i className={`${t.icon} text-sm`} style={{ color: form.type === t.id ? t.color : "var(--color-ink-faint)" }} />
                <span className="text-[8px] font-bold text-center" style={{ color: form.type === t.id ? t.color : "var(--color-ink-faint)" }}>{t.label}</span>
              </button>
            ))}
          </div>
          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider block mb-1" style={{ color: "var(--color-ink-faint)" }}>Name</label>
            <input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border text-sm outline-none"
              style={{ borderColor: "var(--color-surface-border)", background: "var(--color-surface-alt)", color: "var(--color-ink)" }}
              placeholder="e.g. Comprehensive Insurance" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider block mb-1" style={{ color: "var(--color-ink-faint)" }}>Renewal Date</label>
              <input type="date" value={form.renewal_date} onChange={(e) => setForm((f) => ({ ...f, renewal_date: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border text-sm outline-none"
                style={{ borderColor: "var(--color-surface-border)", background: "var(--color-surface-alt)", color: "var(--color-ink)" }} />
            </div>
            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider block mb-1" style={{ color: "var(--color-ink-faint)" }}>Annual Cost ({getUserCurrency()})</label>
              <input type="number" step="0.01" min="0" value={form.cost || ""}
                onChange={(e) => setForm((f) => ({ ...f, cost: parseFloat(e.target.value) || undefined }))}
                className="w-full px-3 py-2 rounded-xl border text-sm outline-none"
                style={{ borderColor: "var(--color-surface-border)", background: "var(--color-surface-alt)", color: "var(--color-ink)" }}
                placeholder="e.g. 1200" />
            </div>
          </div>
          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider block mb-1" style={{ color: "var(--color-ink-faint)" }}>Provider</label>
            <input value={form.provider} onChange={(e) => setForm((f) => ({ ...f, provider: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border text-sm outline-none"
              style={{ borderColor: "var(--color-surface-border)", background: "var(--color-surface-alt)", color: "var(--color-ink)" }}
              placeholder="e.g. your insurer or provider name" />
          </div>
          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider block mb-1" style={{ color: "var(--color-ink-faint)" }}>Policy / Reference Number</label>
            <input value={form.policy_number} onChange={(e) => setForm((f) => ({ ...f, policy_number: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border text-sm outline-none"
              style={{ borderColor: "var(--color-surface-border)", background: "var(--color-surface-alt)", color: "var(--color-ink)" }}
              placeholder="For quick reference" />
          </div>
          <div className="flex gap-2 pt-1">
            <button onClick={onClose} className="flex-1 py-2.5 rounded-xl border text-sm font-semibold cursor-pointer" style={{ borderColor: "var(--color-surface-border)", color: "var(--color-ink-muted)" }}>Cancel</button>
            <button onClick={() => { if (form.name) onSave(form); }} disabled={!form.name}
              className="flex-1 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer disabled:opacity-50"
              style={{ background: "var(--color-success)" }}>
              Save
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface Props {
  expenses: Expense[];
  fuelEntries: FuelEntry[];
  adminItems: AdminItem[];
  purchasePrice?: number;
  buildCost?: number;
  onAddAdmin: (item: Omit<AdminItem, "id">) => void;
  onSetPurchasePrice: (price: number) => void;
}

export type { AdminItem };

export default function CostDashboard({ expenses, fuelEntries, adminItems, purchasePrice, buildCost, onAddAdmin, onSetPurchasePrice }: Props) {
  const [showAddAdmin, setShowAddAdmin] = useState(false);
  const [editPurchase, setEditPurchase] = useState(false);
  const [purchaseInput, setPurchaseInput] = useState(String(purchasePrice || ""));

  const totalExpenses = expenses.reduce((s, e) => s + e.amount, 0);
  const totalFuel = fuelEntries.reduce((s, e) => s + e.amount, 0);
  const totalAdmin = adminItems.reduce((s, i) => s + (i.cost ?? 0), 0);
  const totalRunning = totalExpenses + totalFuel;
  const totalOwnership = (purchasePrice ?? 0) + (buildCost ?? 0) + totalRunning;
  const currencySymbol = getUserCurrencySymbol();

  const byCategory = expenses.reduce<Record<string, number>>((acc, e) => {
    acc[e.category] = (acc[e.category] ?? 0) + e.amount;
    return acc;
  }, {});

  const upcomingAdmin = adminItems
    .filter((i) => getDaysUntil(i.renewal_date) <= 60 && getDaysUntil(i.renewal_date) >= 0)
    .sort((a, b) => getDaysUntil(a.renewal_date) - getDaysUntil(b.renewal_date));

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>Cost of Ownership</p>
          <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>The real cost of your rig — purchase, build, and running costs</p>
        </div>
        <button onClick={() => setShowAddAdmin(true)}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl border text-[11px] font-bold cursor-pointer whitespace-nowrap"
          style={{ borderColor: "var(--color-surface-border)", color: "var(--color-ink-muted)" }}>
          <i className="ri-add-line text-xs" />Add Admin
        </button>
      </div>

      {/* Big number */}
      <div className="p-5 rounded-2xl border" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
        <p className="text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: "var(--color-ink-faint)" }}>Total Cost of Ownership</p>
        <p className="text-3xl font-black mb-1" style={{ color: "var(--color-ink)" }}>
          {formatMoney(totalOwnership)}
        </p>
        <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
          Purchase + build + all running costs to date
        </p>
      </div>

      {/* Breakdown */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {/* Purchase price */}
        <div className="p-3 rounded-xl border" style={{ background: "var(--color-surface-alt)", borderColor: "var(--color-surface-border)" }}>
          <p className="text-[9px] font-bold uppercase tracking-wider mb-1" style={{ color: "var(--color-ink-faint)" }}>Purchase</p>
          {editPurchase ? (
            <div className="flex items-center gap-1">
              <input type="number" value={purchaseInput} onChange={(e) => setPurchaseInput(e.target.value)}
                className="w-full px-2 py-1 rounded-lg border text-xs outline-none"
                style={{ borderColor: "var(--color-surface-border)", background: "var(--color-card)", color: "var(--color-ink)" }} />
              <button onClick={() => { onSetPurchasePrice(parseInt(purchaseInput) || 0); setEditPurchase(false); }}
                className="text-[9px] font-bold cursor-pointer whitespace-nowrap" style={{ color: "var(--color-success)" }}>✓</button>
            </div>
          ) : (
            <p className="text-base font-black cursor-pointer" style={{ color: "var(--color-ink)" }} onClick={() => setEditPurchase(true)}>
              {purchasePrice ? formatMoney(purchasePrice) : <span style={{ color: "var(--color-ink-faint)" }}>Set price</span>}
            </p>
          )}
        </div>
        <div className="p-3 rounded-xl border" style={{ background: "var(--color-surface-alt)", borderColor: "var(--color-surface-border)" }}>
          <p className="text-[9px] font-bold uppercase tracking-wider mb-1" style={{ color: "var(--color-ink-faint)" }}>Build Cost</p>
          <p className="text-base font-black" style={{ color: "var(--color-ink)" }}>{buildCost ? formatMoney(buildCost) : "—"}</p>
        </div>
        <div className="p-3 rounded-xl border" style={{ background: "var(--color-surface-alt)", borderColor: "var(--color-surface-border)" }}>
          <p className="text-[9px] font-bold uppercase tracking-wider mb-1" style={{ color: "var(--color-ink-faint)" }}>Running Costs</p>
          <p className="text-base font-black" style={{ color: "var(--color-ink)" }}>{formatMoney(totalRunning)}</p>
        </div>
        <div className="p-3 rounded-xl border" style={{ background: "var(--color-surface-alt)", borderColor: "var(--color-surface-border)" }}>
          <p className="text-[9px] font-bold uppercase tracking-wider mb-1" style={{ color: "var(--color-ink-faint)" }}>Fuel</p>
          <p className="text-base font-black" style={{ color: "var(--color-ink)" }}>{formatMoney(totalFuel)}</p>
        </div>
      </div>

      {/* Upcoming renewals */}
      {upcomingAdmin.length > 0 && (
        <div className="rounded-2xl border overflow-hidden" style={{ background: "var(--color-card)", borderColor: "rgba(249,115,22,0.2)" }}>
          <div className="px-4 py-2 border-b" style={{ borderColor: "rgba(249,115,22,0.1)", background: "rgba(249,115,22,0.03)" }}>
            <p className="text-[9px] font-black uppercase tracking-widest" style={{ color: "var(--color-warning)" }}>Renewals Due Soon</p>
          </div>
          <div className="divide-y" style={{ borderColor: "var(--color-surface-border)" }}>
            {upcomingAdmin.map((item) => {
              const days = getDaysUntil(item.renewal_date);
              const meta = ADMIN_TYPES.find((t) => t.id === item.type) ?? ADMIN_TYPES[3];
              return (
                <div key={item.id} className="flex items-center gap-3 px-4 py-3">
                  <div className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: `${meta.color}12` }}>
                    <i className={`${meta.icon} text-sm`} style={{ color: meta.color }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{item.name}</p>
                    <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>{item.provider} · {fmtDate(item.renewal_date)}</p>
                  </div>
                  <span className="text-[9px] font-bold px-2 py-1 rounded-full flex-shrink-0" style={{ background: "rgba(249,115,22,0.12)", color: "var(--color-warning)" }}>
                    {days === 0 ? "Today" : `${days}d`}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* All admin items */}
      {adminItems.length > 0 && (
        <div className="rounded-2xl border overflow-hidden" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
          <div className="px-4 py-3 border-b" style={{ borderColor: "var(--color-surface-border)" }}>
            <p className="text-xs font-extrabold" style={{ color: "var(--color-ink)" }}>Insurance & Registration</p>
          </div>
          <div className="divide-y" style={{ borderColor: "var(--color-surface-border)" }}>
            {adminItems.map((item) => {
              const days = getDaysUntil(item.renewal_date);
              const meta = ADMIN_TYPES.find((t) => t.id === item.type) ?? ADMIN_TYPES[3];
              const statusColor = days < 0 ? "var(--color-danger)" : days <= 30 ? "var(--color-warning)" : "var(--color-success)";
              return (
                <div key={item.id} className="flex items-center gap-3 px-4 py-3">
                  <div className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: `${meta.color}12` }}>
                    <i className={`${meta.icon} text-sm`} style={{ color: meta.color }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{item.name}</p>
                    <div className="flex items-center gap-2 flex-wrap mt-0.5">
                      {item.provider && <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>{item.provider}</span>}
                      {item.policy_number && <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>#{item.policy_number}</span>}
                    </div>
                  </div>
                  <div className="text-right flex-shrink-0">
                    {item.cost && <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{formatMoney(item.cost)}/yr</p>}
                    <p className="text-[9px]" style={{ color: statusColor }}>
                      {days < 0 ? `Expired ${Math.abs(days)}d ago` : days === 0 ? "Due today" : `${days}d`}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {showAddAdmin && <AddAdminModal onSave={(item) => { onAddAdmin(item); setShowAddAdmin(false); }} onClose={() => setShowAddAdmin(false)} />}
    </div>
  );
}
