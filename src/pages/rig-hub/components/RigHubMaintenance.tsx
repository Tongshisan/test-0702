/**
 * RigHubMaintenance — Complete van lifer maintenance & expense hub
 *
 * Tabs:
 * 1. Overview — health summary, upcoming items, quick stats
 * 2. Expenses — full expense log with Claude Vision OCR receipt scanning
 * 3. Fuel — fill-up log, economy calculation, cost trends
 * 4. Service — km/time-based service schedule with vehicle presets
 * 5. Warranty — warranty tracker for components and vehicle parts
 * 6. Costs — cost of ownership dashboard + insurance/rego tracker
 */

import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { supabase } from "@/lib/supabase";
import type { OffGridSystem } from "@/lib/systemData";
import { getSavedRegion } from "@/lib/regionData";
import { getOverdueRules, getUpcomingRules, type MaintenanceRule } from "@/lib/maintenanceRules";
import { useMaintenanceReminders } from "@/hooks/useMaintenanceReminders";
import ExpenseLog, { type Expense } from "./maintenance/ExpenseLog";
import FuelLog, { type FuelEntry } from "./maintenance/FuelLog";
import ServiceSchedule, { type ServiceItem, VEHICLE_PRESETS, VEHICLE_TANK_SIZES } from "./maintenance/ServiceSchedule";
import WarrantyTracker, { type WarrantyItem } from "./maintenance/WarrantyTracker";
import CostDashboard, { type AdminItem } from "./maintenance/CostDashboard";
import MaintenanceTasks from "./maintenance/MaintenanceTasks";
import { safeParseJson } from "@/lib/safeStorage";

function getUserCurrency(): string {
  try { return getSavedRegion().currency || "AUD"; } catch { return "AUD"; }
}

interface ServiceLogEntry {
  id: string;
  component_type: string;
  description: string;
  performed_at: string;
  notes?: string;
}

interface Props {
  system: OffGridSystem;
}

type TabId = "overview" | "expenses" | "fuel" | "service" | "warranty" | "costs" | "tasks";

const TABS: { id: TabId; label: string; icon: string }[] = [
  { id: "overview",  label: "Overview",  icon: "ri-dashboard-3-line" },
  { id: "expenses",  label: "Expenses",  icon: "ri-receipt-line" },
  { id: "fuel",      label: "Fuel",      icon: "ri-gas-station-line" },
  { id: "service",   label: "Service",   icon: "ri-calendar-check-line" },
  { id: "warranty",  label: "Warranty",  icon: "ri-shield-check-line" },
  { id: "costs",     label: "Costs",     icon: "ri-money-dollar-circle-line" },
  { id: "tasks",     label: "Tasks",     icon: "ri-checkbox-line" },
];

// ── Derive component install dates from system ────────────────────────────────
function getComponentsWithDates(system: OffGridSystem) {
  const ec = system.existingComponents ?? { battery: null, inverter: null, panels: null, mppt: null, dcdc: null };
  const fallback = system.createdAt ?? new Date(Date.now() - 365 * 24 * 60 * 60 * 1000).toISOString();
  const items: Array<{ type: string; label: string; installDate: string | null }> = [];
  if (ec.battery) items.push({ type: ec.battery.chemistry ?? "lifepo4", label: `Battery — ${ec.battery.brand ?? ""} ${ec.battery.ah * ec.battery.qty}Ah`, installDate: fallback });
  if (ec.panels) items.push({ type: "solar_panel", label: `Solar — ${ec.panels.qty}× ${ec.panels.watts}W`, installDate: fallback });
  if (ec.mppt) items.push({ type: "mppt", label: `MPPT — ${ec.mppt.brand ?? ""} ${ec.mppt.maxChargeA}A`, installDate: fallback });
  if (ec.inverter) items.push({ type: "inverter", label: `Inverter — ${ec.inverter.brand ?? ""} ${ec.inverter.watts}W`, installDate: fallback });
  if (ec.dcdc) items.push({ type: "dcdc", label: `DC-DC — ${ec.dcdc.brand ?? ""} ${ec.dcdc.outputA}A`, installDate: fallback });
  return items;
}

// ── Auto-detect vehicle preset from system make/model ─────────────────────────
function detectVehiclePreset(system: OffGridSystem): string | null {
  const make = (system.vehicleMake ?? "").toLowerCase();
  const model = (system.vehicleModel ?? "").toLowerCase();
  const combined = `${make} ${model}`;
  if (combined.includes("sprinter") || (combined.includes("mercedes") && combined.includes("van"))) return "sprinter";
  if (combined.includes("transit") && combined.includes("ford")) return "transit";
  if (combined.includes("hiace") || combined.includes("hi-ace")) return "hiace";
  if (combined.includes("crafter") || (combined.includes("volkswagen") && combined.includes("van"))) return "crafter";
  if (combined.includes("daily") || combined.includes("iveco")) return "iveco";
  if (combined.includes("boxer") || combined.includes("peugeot")) return "boxer";
  if (combined.includes("ducato") || combined.includes("fiat")) return "ducato";
  if (combined.includes("master") || combined.includes("renault")) return "master";
  if (combined.includes("express") || combined.includes("mitsubishi")) return "express";
  if (combined.includes("landcruiser") || combined.includes("land cruiser")) return "landcruiser";
  if (combined.includes("defender") || combined.includes("land rover")) return "defender";
  if (combined.includes("promaster") || (combined.includes("ram") && combined.includes("van"))) return "promaster";
  if (combined.includes("express") || combined.includes("chevy") || combined.includes("savana") || combined.includes("econoline")) return "chevy_express";
  if (combined.includes("nv200") || combined.includes("nv 200")) return "nv200";
  return null;
}

// ── Derive warranty items from existing components ────────────────────────────
function deriveWarrantiesFromSystem(system: OffGridSystem): Omit<WarrantyItem, "id" | "expiry_date">[] {
  const ec = system.existingComponents ?? { battery: null, inverter: null, panels: null, mppt: null, dcdc: null };
  const installDate = system.createdAt
    ? system.createdAt.split("T")[0]
    : new Date(Date.now() - 365 * 86400000).toISOString().split("T")[0];
  const items: Omit<WarrantyItem, "id" | "expiry_date">[] = [];

  if (ec.battery) {
    const brand = (ec.battery.brand ?? "").toLowerCase();
    const years = brand.includes("victron") || brand.includes("lithionics") ? 5 : brand.includes("renogy") ? 3 : 2;
    items.push({
      name: `Battery — ${ec.battery.brand ?? ""} ${ec.battery.ah * ec.battery.qty}Ah`.trim(),
      brand: ec.battery.brand ?? "",
      category: "electrical",
      purchase_date: installDate,
      warranty_years: years,
      serial_number: "",
      notes: `${ec.battery.chemistry?.toUpperCase() ?? ""} · ${ec.battery.qty}× ${ec.battery.ah}Ah`,
    });
  }
  if (ec.mppt) {
    const brand = (ec.mppt.brand ?? "").toLowerCase();
    const years = brand.includes("victron") ? 5 : brand.includes("renogy") ? 3 : 2;
    items.push({
      name: `MPPT — ${ec.mppt.brand ?? ""} ${ec.mppt.maxChargeA}A`.trim(),
      brand: ec.mppt.brand ?? "",
      category: "electrical",
      purchase_date: installDate,
      warranty_years: years,
      serial_number: "",
    });
  }
  if (ec.inverter) {
    const brand = (ec.inverter.brand ?? "").toLowerCase();
    const years = brand.includes("victron") ? 5 : brand.includes("renogy") ? 3 : 2;
    items.push({
      name: `Inverter — ${ec.inverter.brand ?? ""} ${ec.inverter.watts}W`.trim(),
      brand: ec.inverter.brand ?? "",
      category: "electrical",
      purchase_date: installDate,
      warranty_years: years,
      serial_number: "",
    });
  }
  if (ec.panels) {
    items.push({
      name: `Solar Panels — ${ec.panels.brand ?? ""} ${ec.panels.qty}× ${ec.panels.watts}W`.trim(),
      brand: ec.panels.brand ?? "",
      category: "electrical",
      purchase_date: installDate,
      warranty_years: 10,
      serial_number: "",
      notes: "Product warranty (performance warranty may be 25yr)",
    });
  }
  if (ec.dcdc) {
    items.push({
      name: `DC-DC Charger — ${ec.dcdc.brand ?? ""} ${ec.dcdc.outputA}A`.trim(),
      brand: ec.dcdc.brand ?? "",
      category: "electrical",
      purchase_date: installDate,
      warranty_years: 2,
      serial_number: "",
    });
  }
  return items;
}

// ── Maintenance card (for overview) ──────────────────────────────────────────
function MaintenanceCard({ rule, componentLabel, isOverdue, onDismiss, onLog }: {
  rule: MaintenanceRule; componentLabel: string; isOverdue: boolean; onDismiss: () => void; onLog: () => void;
}) {
  const borderColor = isOverdue ? "color-mix(in srgb, var(--color-danger) 25%, transparent)" : "color-mix(in srgb, var(--color-warning) 20%, transparent)";
  const bgColor = isOverdue ? "color-mix(in srgb, var(--color-danger) 3%, transparent)" : "color-mix(in srgb, var(--color-warning) 3%, transparent)";
  return (
    <div className="rounded-2xl border p-4" style={{ background: bgColor, borderColor }}>
      <div className="flex items-start gap-3">
        <div className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: `${rule.color}12` }}>
          <i className={`${rule.icon} text-base`} style={{ color: rule.color }} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-0.5">
            <p className="text-xs font-extrabold" style={{ color: "var(--color-ink)" }}>{rule.label}</p>
            <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full" style={{ background: isOverdue ? "color-mix(in srgb, var(--color-danger) 12%, transparent)" : "color-mix(in srgb, var(--color-warning) 12%, transparent)", color: isOverdue ? "var(--color-danger)" : "var(--color-warning)" }}>
              {isOverdue ? "OVERDUE" : "DUE SOON"}
            </span>
          </div>
          <p className="text-[10px] mb-0.5" style={{ color: "var(--color-ink-faint)" }}>{componentLabel}</p>
          <p className="text-xs leading-relaxed mb-3" style={{ color: "var(--color-ink-muted)" }}>{rule.message}</p>
          <div className="flex items-center gap-2 flex-wrap">
            <button onClick={onLog} className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-bold text-white cursor-pointer whitespace-nowrap" style={{ background: rule.color }}>
              <i className="ri-check-line text-[10px]" />Mark as done
            </button>
            {rule.actionPath && (
              <a href={rule.actionPath} className="flex items-center gap-1 text-[11px] font-semibold cursor-pointer whitespace-nowrap" style={{ color: rule.color }}>
                {rule.actionLabel} <i className="ri-arrow-right-line text-[9px]" />
              </a>
            )}
            <button onClick={onDismiss} className="text-[10px] cursor-pointer ml-auto" style={{ color: "var(--color-ink-faint)" }}>Dismiss</button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Log service modal ─────────────────────────────────────────────────────────
function LogServiceModal({ componentLabel, onSave, onClose }: { componentLabel: string; onSave: (d: string, n: string) => void; onClose: () => void }) {
  const [description, setDescription] = useState(`Maintenance completed: ${componentLabel}`);
  const [notes, setNotes] = useState("");
  return (
    <div className="fixed inset-0 z-[400] flex items-center justify-center p-4">
      {/* Backdrop — site standard warm overlay */}
      <div
        className="absolute inset-0"
        style={{ background: "rgba(28,43,30,0.45)", backdropFilter: "blur(8px)" }}
        onClick={onClose}
      />
      <div
        className="relative w-full max-w-sm rounded-2xl border overflow-hidden"
        style={{
          background: "var(--color-card)",
          borderColor: "var(--color-surface-border)",
          animation: "modalEnter 220ms cubic-bezier(0.22, 1, 0.36, 1) forwards",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b" style={{ borderColor: "var(--color-surface-border)" }}>
          <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>Log Service</p>
          <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{componentLabel}</p>
        </div>
        <div className="p-5 space-y-3">
          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider block mb-1" style={{ color: "var(--color-ink-faint)" }}>What was done</label>
            <input value={description} onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border text-sm outline-none"
              style={{ borderColor: "var(--color-surface-border)", background: "var(--color-surface-alt)", color: "var(--color-ink)" }} />
          </div>
          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider block mb-1" style={{ color: "var(--color-ink-faint)" }}>Notes (optional)</label>
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} maxLength={500}
              className="w-full px-3 py-2 rounded-xl border text-sm outline-none resize-none"
              style={{ borderColor: "var(--color-surface-border)", background: "var(--color-surface-alt)", color: "var(--color-ink)" }}
              placeholder="Parts replaced, readings taken, observations..." />
          </div>
          <div className="flex gap-2 pt-1">
            <button onClick={onClose} className="flex-1 py-2.5 rounded-xl border text-sm font-semibold cursor-pointer" style={{ borderColor: "var(--color-surface-border)", color: "var(--color-ink-muted)" }}>Cancel</button>
            <button onClick={() => onSave(description, notes)} disabled={!description.trim()}
              className="flex-1 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer disabled:opacity-50"
              style={{ background: "var(--color-learn)" }}>
              Save
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────
export default function RigHubMaintenance({ system }: Props) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState<TabId>("overview");

  // ── Maintenance reminders (auto-generated from component ageing) ────────────
  const { reminders, loading: remindersLoading, generateReminders, dismissReminder, completeReminder } = useMaintenanceReminders(system.id, system);

  // Generate reminders on first load
  useEffect(() => {
    generateReminders();
  }, [generateReminders]);

  // ── Electrical component maintenance (existing) ───────────────────────────
  const [serviceLog, setServiceLog] = useState<ServiceLogEntry[]>([]);
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());
  const [logModal, setLogModal] = useState<{ componentLabel: string; componentType: string } | null>(null);
  const [loadingLog, setLoadingLog] = useState(true);

  // ── New van lifer data ────────────────────────────────────────────────────
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [fuelEntries, setFuelEntries] = useState<FuelEntry[]>([]);
  const [serviceItems, setServiceItems] = useState<ServiceItem[]>([]);
  const [warrantyItems, setWarrantyItems] = useState<WarrantyItem[]>([]);
  const [adminItems, setAdminItems] = useState<AdminItem[]>([]);
  const [currentKm, setCurrentKm] = useState(0);
  const [purchasePrice, setPurchasePrice] = useState<number | undefined>();
  const [loadingData, setLoadingData] = useState(true);
  const [autoPresetLoaded, setAutoPresetLoaded] = useState(false);

  const storageKey = `offgrid_maintenance_v2_${system.id}`;

  // Load all data from Supabase (cloud-first) with localStorage fallback
  useEffect(() => {
    const loadData = async () => {
      setLoadingData(true);
      
      // Try Supabase first
      if (user) {
        const { data } = await supabase
          .from("maintenance_data")
          .select("data")
          .eq("user_id", user.id)
          .eq("system_id", system.id)
          .eq("data_type", "maintenance_v2")
          .maybeSingle();
        
        if (data?.data) {
          const cloudData = data.data as {
            expenses?: Expense[];
            fuelEntries?: FuelEntry[];
            serviceItems?: ServiceItem[];
            warrantyItems?: WarrantyItem[];
            adminItems?: AdminItem[];
            currentKm?: number;
            purchasePrice?: number;
            autoPresetLoaded?: boolean;
          };
          setExpenses(cloudData.expenses ?? []);
          setFuelEntries(cloudData.fuelEntries ?? []);
          setServiceItems(cloudData.serviceItems ?? []);
          setWarrantyItems(cloudData.warrantyItems ?? []);
          setAdminItems(cloudData.adminItems ?? []);
          setCurrentKm(cloudData.currentKm ?? 0);
          setPurchasePrice(cloudData.purchasePrice);
          setAutoPresetLoaded(cloudData.autoPresetLoaded ?? false);
          setLoadingData(false);
          return;
        }
      }
      
      // Fallback to localStorage
      try {
        const raw = localStorage.getItem(storageKey);
        if (raw) {
          const data = safeParseJson(raw, {} as Record<string, unknown>);
          setExpenses((data.expenses as unknown[]) ?? []);
          setFuelEntries((data.fuelEntries as unknown[]) ?? []);
          setServiceItems(data.serviceItems ?? []);
          setWarrantyItems(data.warrantyItems ?? []);
          setAdminItems(data.adminItems ?? []);
          setCurrentKm(data.currentKm ?? 0);
          setPurchasePrice(data.purchasePrice);
          setAutoPresetLoaded(data.autoPresetLoaded ?? false);
        }
      } catch { /* ignore */ }
      setLoadingData(false);
    };
    loadData();
  }, [storageKey, user, system.id]);

  // ── Auto-load service preset from rig make/model ──────────────────────────
  useEffect(() => {
    if (loadingData || autoPresetLoaded || serviceItems.length > 0) return;
    const preset = detectVehiclePreset(system);
    if (!preset) return;
    const items = VEHICLE_PRESETS[preset] ?? [];
    if (items.length === 0) return;
    setServiceItems(items);
    setAutoPresetLoaded(true);
    try {
      const raw = localStorage.getItem(storageKey);
      const existing = raw ? safeParseJson(raw, {} as Record<string, unknown>) : {};
      localStorage.setItem(storageKey, JSON.stringify({ ...existing, serviceItems: items, autoPresetLoaded: true }));
    } catch { /* ignore */ }
    const vehicleName = `${system.vehicleMake ?? ""} ${system.vehicleModel ?? ""}`.trim() || "your vehicle";
    showToast(`Service schedule loaded for ${vehicleName}`, "success");
  }, [loadingData, autoPresetLoaded, serviceItems.length, system, storageKey, showToast]);

  const persist = useCallback(async (updates: Record<string, unknown>) => {
    // Primary: write to Supabase if logged in
    if (user) {
      try {
        const { data } = await supabase
          .from("maintenance_data")
          .select("data")
          .eq("user_id", user.id)
          .eq("system_id", system.id)
          .eq("data_type", "maintenance_v2")
          .maybeSingle();
        const existingData = (data?.data as Record<string, unknown> | null) ?? {};
        const mergedData = { ...existingData, ...updates };
        
        await supabase
          .from("maintenance_data")
          .upsert({
            user_id: user.id,
            system_id: system.id,
            data_type: "maintenance_v2",
            data: mergedData,
            updated_at: new Date().toISOString(),
          }, { onConflict: "user_id,system_id,data_type" });
      } catch { /* ignore */ }
    }
    
    // Backup: always save to localStorage for offline resilience
    try {
      const raw = localStorage.getItem(storageKey);
      const existing = safeParseJson(raw, {} as Record<string, unknown>);
      localStorage.setItem(storageKey, JSON.stringify({ ...existing, ...updates }));
    } catch { /* ignore */ }
  }, [storageKey, user, system.id]);

  // ── Electrical maintenance (existing logic) ───────────────────────────────
  const loadLog = useCallback(async () => {
    if (!user) { setLoadingLog(false); return; }
    const { data } = await supabase.from("service_log").select("*").eq("system_id", system.id).eq("user_id", user.id).order("performed_at", { ascending: false }).limit(20);
    if (data) setServiceLog(data as ServiceLogEntry[]);
    setLoadingLog(false);
  }, [user, system.id]);

  useEffect(() => { loadLog(); }, [loadLog]);

  // Load dismissed from Supabase (cloud-first) with localStorage fallback
  useEffect(() => {
    const loadDismissed = async () => {
      if (user) {
        const { data } = await supabase
          .from("maintenance_data")
          .select("data")
          .eq("user_id", user.id)
          .eq("system_id", system.id)
          .eq("data_type", "maintenance_dismissed")
          .maybeSingle();
        if (data?.data) {
          const keys = (data.data as Record<string, unknown>).dismissedKeys as string[] | undefined;
          if (keys && keys.length > 0) {
            setDismissed(new Set(keys));
            return;
          }
        }
      }
      // Fallback to localStorage
      try {
        const raw = localStorage.getItem(`offgrid_maintenance_dismissed_${system.id}`);
        if (raw) setDismissed(new Set(safeParseJson(raw, [] as string[])));
      } catch { /* ignore */ }
    };
    loadDismissed();
  }, [system.id, user]);

  const handleDismiss = async (key: string) => {
    const next = new Set(dismissed);
    next.add(key);
    setDismissed(next);
    // Persist to Supabase
    if (user) {
      try {
        await supabase
          .from("maintenance_data")
          .upsert({
            user_id: user.id,
            system_id: system.id,
            data_type: "maintenance_dismissed",
            data: { dismissedKeys: [...next] },
            updated_at: new Date().toISOString(),
          }, { onConflict: "user_id,system_id,data_type" });
      } catch { /* ignore */ }
    }
    // Also keep localStorage as fallback
    try { localStorage.setItem(`offgrid_maintenance_dismissed_${system.id}`, JSON.stringify([...next])); } catch { /* ignore */ }
  };

  const handleLogService = async (description: string, notes: string) => {
    if (!logModal) return;
    const entry: ServiceLogEntry = { id: `svc-${Date.now()}`, component_type: logModal.componentType, description, notes, performed_at: new Date().toISOString() };
    if (user) await supabase.from("service_log").insert({ ...entry, system_id: system.id, user_id: user.id }).then(() => {});
    setServiceLog((prev) => [entry, ...prev]);
    handleDismiss(`${logModal.componentType}-${description}`);
    setLogModal(null);
    showToast("Service logged", "success");
  };

  // ── Expense handlers ──────────────────────────────────────────────────────
  const handleAddExpense = (expense: Omit<Expense, "id" | "created_at">) => {
    const newExpense: Expense = { ...expense, id: `exp-${Date.now()}`, created_at: new Date().toISOString() };
    const updated = [newExpense, ...expenses];
    setExpenses(updated);
    persist({ expenses: updated });
    showToast("Expense logged", "success");
  };

  const handleEditExpense = (expense: Expense) => {
    const updated = expenses.map((e) => e.id === expense.id ? expense : e);
    setExpenses(updated);
    persist({ expenses: updated });
    showToast("Expense updated", "success");
  };

  const handleDeleteExpense = (id: string) => {
    const updated = expenses.filter((e) => e.id !== id);
    setExpenses(updated);
    persist({ expenses: updated });
    showToast("Expense deleted", "success");
  };

  const handleEditFuel = (entry: FuelEntry) => {
    const updated = fuelEntries.map((e) => e.id === entry.id ? entry : e);
    setFuelEntries(updated);
    persist({ fuelEntries: updated });
    showToast("Fill-up updated", "success");
  };

  const handleDeleteFuel = (id: string) => {
    const updatedFuel = fuelEntries.filter((e) => e.id !== id);
    // Also remove the auto-created fuel expense
    const updatedExp = expenses.filter((e) => !e.id.startsWith("exp-fuel-") || !fuelEntries.find((f) => f.id === id && e.date === f.date));
    setFuelEntries(updatedFuel);
    setExpenses(updatedExp);
    persist({ fuelEntries: updatedFuel, expenses: updatedExp });
    showToast("Fill-up deleted", "success");
  };

  const handleAddFuel = (entry: Omit<FuelEntry, "id">) => {
    const newEntry: FuelEntry = { ...entry, id: `fuel-${Date.now()}` };
    const updated = [newEntry, ...fuelEntries];
    setFuelEntries(updated);

    // Deduplication: only create expense if no matching fuel expense exists within 1 hour
    const isDuplicate = expenses.some((e) => {
      if (e.category !== "fuel" || !e.litres) return false;
      const timeDiff = Math.abs(new Date(e.date).getTime() - new Date(entry.date).getTime());
      return timeDiff < 3600000 && Math.abs((e.litres ?? 0) - (entry.litres ?? 0)) < 1;
    });

    if (!isDuplicate) {
      const fuelExpense: Expense = {
        id: `exp-fuel-${Date.now()}`, created_at: new Date().toISOString(),
        date: entry.date, merchant: entry.location ? `Fuel — ${entry.location}` : "Fuel Fill-Up",
        category: "fuel", amount: entry.amount, currency: getUserCurrency(),
        litres: entry.litres, price_per_litre: entry.price_per_litre, odometer: entry.odometer,
      };
      const updatedExp = [fuelExpense, ...expenses];
      setExpenses(updatedExp);
      persist({ fuelEntries: updated, expenses: updatedExp });
    } else {
      persist({ fuelEntries: updated });
    }
    showToast("Fill-up logged", "success");
  };

  const handleLoadPreset = (preset: string) => {
    const items = VEHICLE_PRESETS[preset] ?? [];
    setServiceItems(items);
    persist({ serviceItems: items });
    showToast(`${preset.charAt(0).toUpperCase() + preset.slice(1)} service schedule loaded`, "success");
  };

  const handleMarkServiceDone = (itemId: string, km: number, date: string, notes: string) => {
    const updated = serviceItems.map((item) => {
      if (item.id !== itemId) return item;
      const nextKm = item.interval_km ? km + item.interval_km : undefined;
      const nextDate = item.interval_months ? new Date(new Date(date).getTime() + item.interval_months * 30 * 86400000).toISOString().split("T")[0] : undefined;
      return { ...item, last_done_km: km, last_done_date: date, next_due_km: nextKm, next_due_date: nextDate, service_notes: notes || undefined };
    });
    setServiceItems(updated);
    if (km > currentKm) {
      setCurrentKm(km);
      persist({ serviceItems: updated, currentKm: km });
    } else {
      persist({ serviceItems: updated });
    }
    showToast("Service marked as done", "success");
  };

  const handleAddCustomServiceItem = (item: Omit<ServiceItem, "id">) => {
    const newItem: ServiceItem = { ...item, id: `svc-custom-${Date.now()}` };
    const updated = [...serviceItems, newItem];
    setServiceItems(updated);
    persist({ serviceItems: updated });
    showToast("Custom service item added", "success");
  };

  const handleUpdateKm = (km: number) => {
    setCurrentKm(km);
    persist({ currentKm: km });
  };

  const handleAddWarranty = (item: Omit<WarrantyItem, "id" | "expiry_date">) => {
    const expiryDate = new Date(new Date(item.purchase_date).getTime() + item.warranty_years * 365 * 86400000).toISOString().split("T")[0];
    const newItem: WarrantyItem = { ...item, id: `war-${Date.now()}`, expiry_date: expiryDate };
    const updated = [newItem, ...warrantyItems];
    setWarrantyItems(updated);
    persist({ warrantyItems: updated });
    showToast("Warranty added", "success");
  };

  // ── Import warranties from rig components ─────────────────────────────────
  const handleImportWarrantiesFromRig = useCallback(() => {
    const derived = deriveWarrantiesFromSystem(system);
    if (derived.length === 0) {
      showToast("No components found in your rig to import", "info");
      return;
    }
    const newItems: WarrantyItem[] = derived.map((item) => {
      const expiryDate = new Date(new Date(item.purchase_date).getTime() + item.warranty_years * 365 * 86400000).toISOString().split("T")[0];
      return { ...item, id: `war-rig-${Date.now()}-${Math.random().toString(36).slice(2)}`, expiry_date: expiryDate };
    });
    const updated = [...newItems, ...warrantyItems];
    setWarrantyItems(updated);
    persist({ warrantyItems: updated });
    showToast(`Imported ${newItems.length} component warranties from your rig`, "success");
  }, [system, warrantyItems, persist, showToast]);

  const handleAddAdmin = (item: Omit<AdminItem, "id">) => {
    const newItem: AdminItem = { ...item, id: `adm-${Date.now()}` };
    const updated = [newItem, ...adminItems];
    setAdminItems(updated);
    persist({ adminItems: updated });
    showToast("Admin item added", "success");
  };

  const handleSetPurchasePrice = (price: number) => {
    setPurchasePrice(price);
    persist({ purchasePrice: price });
  };

  // ── Detect tank size from preset ─────────────────────────────────────────
  const detectedPreset = detectVehiclePreset(system);
  const tankSize = detectedPreset ? VEHICLE_TANK_SIZES[detectedPreset] : undefined;

  // ── Vehicle year ──────────────────────────────────────────────────────────
  const vehicleYear = system.vehicleYear ? parseInt(String(system.vehicleYear)) : undefined;

  // ── Costs tab badge (renewals due in 60 days) ─────────────────────────────
  const renewalsDueSoon = adminItems.filter((i) => {
    const days = Math.floor((new Date(i.renewal_date).getTime() - Date.now()) / 86400000);
    return days >= 0 && days <= 60;
  }).length;

  // ── Electrical component maintenance items ────────────────────────────────
  const components = getComponentsWithDates(system);
  const overdueItems: Array<{ rule: MaintenanceRule; componentLabel: string; key: string }> = [];
  const upcomingItems: Array<{ rule: MaintenanceRule; componentLabel: string; key: string }> = [];
  for (const comp of components) {
    if (!comp.installDate) continue;
    for (const rule of getOverdueRules(comp.type, comp.installDate)) {
      const key = `${comp.type}-${rule.id}`;
      if (!dismissed.has(key)) overdueItems.push({ rule, componentLabel: comp.label, key });
    }
    for (const rule of getUpcomingRules(comp.type, comp.installDate)) {
      const key = `${comp.type}-${rule.id}`;
      if (!dismissed.has(key)) upcomingItems.push({ rule, componentLabel: comp.label, key });
    }
  }

  // ── Quick stats ───────────────────────────────────────────────────────────
  const totalExpenses = expenses.reduce((s, e) => s + e.amount, 0);
  const totalFuel = fuelEntries.reduce((s, e) => s + e.amount, 0);
  const expiringWarranties = warrantyItems.filter((w) => {
    const days = Math.floor((new Date(w.expiry_date).getTime() - Date.now()) / 86400000);
    return days >= 0 && days <= 30;
  });
  const overdueService = serviceItems.filter((i) => {
    const kmDue = i.next_due_km ?? (i.last_done_km && i.interval_km ? i.last_done_km + i.interval_km : null);
    return kmDue && currentKm > 0 && currentKm >= kmDue;
  });
  const pendingReminders = reminders.filter((r) => r.status === "pending");
  const overdueReminders = pendingReminders.filter((r) => r.due_date && new Date(r.due_date) < new Date());

  return (
    <div className="space-y-4">
      {/* Header */}
      <div>
        <p className="text-sm font-extrabold mb-0.5" style={{ color: "var(--color-ink)" }}>Maintenance & Expenses</p>
        <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>
          Complete van lifer maintenance hub — expenses, fuel, service, warranties, and costs for {system.name ?? "your rig"}.
        </p>
      </div>

      {/* Sub-tab bar */}
      <div className="flex items-center gap-1 overflow-x-auto pb-1">
        {TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          // Badge counts
          let badge = 0;
          if (tab.id === "service") badge = overdueService.length;
          if (tab.id === "warranty") badge = expiringWarranties.length;
          if (tab.id === "overview") badge = overdueItems.length + upcomingItems.length;
          if (tab.id === "costs") badge = renewalsDueSoon;

          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-[11px] font-bold cursor-pointer whitespace-nowrap flex-shrink-0 transition-all relative"
              style={{
                background: isActive ? "var(--color-learn)" : "var(--color-surface-alt)",
                color: isActive ? "white" : "var(--color-ink-muted)",
              }}
            >
              <i className={`${tab.icon} text-xs`} />
              {tab.label}
              {badge > 0 && (
                <span className="w-4 h-4 flex items-center justify-center rounded-full text-[8px] font-black text-white flex-shrink-0"
                  style={{ background: "#ef4444" }}>{badge}</span>
              )}
            </button>
          );
        })}
      </div>

      {/* ── OVERVIEW TAB ── */}
      {activeTab === "overview" && (
        <div className="space-y-4">
          {/* Cloud backup warning — removed per user request */}
          {/* Quick stats */}
          <div className="grid grid-cols-2 xs:grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
            <div className="p-3 rounded-xl border cursor-pointer" style={{ background: "var(--color-surface-alt)", borderColor: "var(--color-surface-border)" }} onClick={() => setActiveTab("expenses")}>
              <p className="text-[9px] font-bold uppercase tracking-wider mb-1" style={{ color: "var(--color-ink-faint)" }}>Total Expenses</p>
              <p className="text-base font-black" style={{ color: "var(--color-ink)" }}>${totalExpenses.toFixed(0)}</p>
            </div>
            <div className="p-3 rounded-xl border cursor-pointer" style={{ background: "var(--color-surface-alt)", borderColor: "var(--color-surface-border)" }} onClick={() => setActiveTab("fuel")}>
              <p className="text-[9px] font-bold uppercase tracking-wider mb-1" style={{ color: "var(--color-ink-faint)" }}>Fuel Spent</p>
              <p className="text-base font-black" style={{ color: "var(--color-ink)" }}>${totalFuel.toFixed(0)}</p>
            </div>
            <div className="p-3 rounded-xl border cursor-pointer" style={{ background: overdueService.length > 0 ? "color-mix(in srgb, var(--color-danger) 4%, transparent)" : "var(--color-surface-alt)", borderColor: overdueService.length > 0 ? "color-mix(in srgb, var(--color-danger) 20%, transparent)" : "var(--color-surface-border)" }} onClick={() => setActiveTab("service")}>
              <p className="text-[9px] font-bold uppercase tracking-wider mb-1" style={{ color: overdueService.length > 0 ? "var(--color-danger)" : "var(--color-ink-faint)" }}>Service</p>
              <p className="text-base font-black" style={{ color: overdueService.length > 0 ? "var(--color-danger)" : "var(--color-ink)" }}>{overdueService.length > 0 ? `${overdueService.length} overdue` : "All good"}</p>
            </div>
            <div className="p-3 rounded-xl border cursor-pointer" style={{ background: expiringWarranties.length > 0 ? "color-mix(in srgb, var(--color-warning) 4%, transparent)" : "var(--color-surface-alt)", borderColor: expiringWarranties.length > 0 ? "color-mix(in srgb, var(--color-warning) 20%, transparent)" : "var(--color-surface-border)" }} onClick={() => setActiveTab("warranty")}>
              <p className="text-[9px] font-bold uppercase tracking-wider mb-1" style={{ color: expiringWarranties.length > 0 ? "var(--color-warning)" : "var(--color-ink-faint)" }}>Warranties</p>
              <p className="text-base font-black" style={{ color: expiringWarranties.length > 0 ? "var(--color-warning)" : "var(--color-ink)" }}>{expiringWarranties.length > 0 ? `${expiringWarranties.length} expiring` : `${warrantyItems.length} tracked`}</p>
            </div>
            <div className="p-3 rounded-xl border cursor-pointer" style={{ background: pendingReminders.length > 0 ? "color-mix(in srgb, var(--color-warning) 4%, transparent)" : "var(--color-surface-alt)", borderColor: pendingReminders.length > 0 ? "color-mix(in srgb, var(--color-warning) 20%, transparent)" : "var(--color-surface-border)" }} onClick={() => setActiveTab("service")}>
              <p className="text-[9px] font-bold uppercase tracking-wider mb-1" style={{ color: pendingReminders.length > 0 ? "var(--color-warning)" : "var(--color-ink-faint)" }}>Reminders</p>
              <p className="text-base font-black" style={{ color: pendingReminders.length > 0 ? "var(--color-warning)" : "var(--color-ink)" }}>{pendingReminders.length > 0 ? `${pendingReminders.length} due` : "All clear"}</p>
            </div>
          </div>

          {/* Auto-generated maintenance reminders */}
          {pendingReminders.length > 0 && (
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: "var(--color-warning)" }}>Component Ageing Reminders — {pendingReminders.length}</p>
              <div className="space-y-3">
                {pendingReminders.map((reminder) => (
                  <div key={reminder.id} className="rounded-2xl border p-4" style={{ background: "color-mix(in srgb, var(--color-warning) 3%, transparent)", borderColor: "color-mix(in srgb, var(--color-warning) 15%, transparent)" }}>
                    <div className="flex items-start gap-3">
                      <div className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-warning) 10%, transparent)" }}>
                        <i className="ri-time-line text-base" style={{ color: "var(--color-warning)" }} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap mb-0.5">
                          <p className="text-xs font-extrabold" style={{ color: "var(--color-ink)" }}>{reminder.component_label} — {reminder.reminder_type}</p>
                          <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full" style={{ background: reminder.priority === "critical" ? "color-mix(in srgb, var(--color-danger) 12%, transparent)" : reminder.priority === "high" ? "color-mix(in srgb, var(--color-warning) 12%, transparent)" : "rgba(56,189,248,0.12)", color: reminder.priority === "critical" ? "var(--color-danger)" : reminder.priority === "high" ? "var(--color-warning)" : "#38bdf8" }}>
                            {reminder.priority.toUpperCase()}
                          </span>
                          {reminder.due_date && new Date(reminder.due_date) < new Date() && (
                            <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-danger) 12%, transparent)", color: "var(--color-danger)" }}>OVERDUE</span>
                          )}
                        </div>
                        <p className="text-xs leading-relaxed mb-3" style={{ color: "var(--color-ink-muted)" }}>{reminder.message}</p>
                        <div className="flex items-center gap-2 flex-wrap">
                          <button onClick={() => completeReminder(reminder.id)} className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-bold text-white cursor-pointer whitespace-nowrap" style={{ background: "var(--color-success)" }}>
                            <i className="ri-check-line text-[10px]" />Mark done
                          </button>
                          {reminder.action_path && (
                            <a href={reminder.action_path} className="flex items-center gap-1 text-[11px] font-semibold cursor-pointer whitespace-nowrap" style={{ color: "var(--color-warning)" }}>
                              {reminder.action_label} <i className="ri-arrow-right-line text-[9px]" />
                            </a>
                          )}
                          <button onClick={() => dismissReminder(reminder.id)} className="text-[10px] cursor-pointer ml-auto" style={{ color: "var(--color-ink-faint)" }}>Dismiss</button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Electrical component maintenance */}
          {overdueItems.length === 0 && upcomingItems.length === 0 && components.length > 0 && (
            <div className="rounded-2xl border p-5 flex items-center gap-4" style={{ background: "color-mix(in srgb, var(--color-success) 4%, transparent)", borderColor: "color-mix(in srgb, var(--color-success) 20%, transparent)" }}>
              <div className="w-10 h-10 flex items-center justify-center rounded-2xl flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-success) 12%, transparent)" }}>
                <i className="ri-shield-check-line text-lg" style={{ color: "var(--color-success)" }} />
              </div>
              <div>
                <p className="text-sm font-extrabold mb-0.5" style={{ color: "var(--color-ink)" }}>Electrical components — all clear</p>
                <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>No component maintenance overdue or due in the next 3 months.</p>
              </div>
            </div>
          )}

          {overdueItems.length > 0 && (
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: "var(--color-danger)" }}>Component Maintenance Overdue — {overdueItems.length}</p>
              <div className="space-y-3">
                {overdueItems.map(({ rule, componentLabel, key }) => (
                  <MaintenanceCard key={key} rule={rule} componentLabel={componentLabel} isOverdue onDismiss={() => handleDismiss(key)} onLog={() => setLogModal({ componentLabel, componentType: rule.componentType })} />
                ))}
              </div>
            </div>
          )}

          {upcomingItems.length > 0 && (
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: "var(--color-warning)" }}>Component Maintenance Due Soon — {upcomingItems.length}</p>
              <div className="space-y-3">
                {upcomingItems.map(({ rule, componentLabel, key }) => (
                  <MaintenanceCard key={key} rule={rule} componentLabel={componentLabel} isOverdue={false} onDismiss={() => handleDismiss(key)} onLog={() => setLogModal({ componentLabel, componentType: rule.componentType })} />
                ))}
              </div>
            </div>
          )}

          {/* Service log */}
          <div className="rounded-2xl border overflow-hidden" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
            <div className="flex items-center justify-between px-4 py-3 border-b" style={{ borderColor: "var(--color-surface-border)" }}>
              <p className="text-xs font-extrabold" style={{ color: "var(--color-ink)" }}>Component Service Log</p>
              <button onClick={() => setLogModal({ componentLabel: "General maintenance", componentType: "general" })}
                className="flex items-center gap-1.5 text-[10px] font-bold cursor-pointer whitespace-nowrap" style={{ color: "var(--color-learn)" }}>
                <i className="ri-add-line text-xs" />Log service
              </button>
            </div>
            {loadingLog ? (
              <div className="flex items-center justify-center py-8"><i className="ri-loader-4-line animate-spin text-xl" style={{ color: "var(--color-ink-faint)" }} /></div>
            ) : serviceLog.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 text-center px-4">
                <i className="ri-file-list-3-line text-2xl mb-2" style={{ color: "var(--color-ink-faint)" }} />
                <p className="text-xs font-semibold mb-1" style={{ color: "var(--color-ink)" }}>No service entries yet</p>
                <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>Log maintenance tasks to build a service history.</p>
              </div>
            ) : (
              <div className="divide-y" style={{ borderColor: "var(--color-surface-border)" }}>
                {serviceLog.map((entry) => (
                  <div key={entry.id} className="flex items-start gap-3 px-4 py-3">
                    <div className="w-6 h-6 flex items-center justify-center rounded-full flex-shrink-0 mt-0.5" style={{ background: "color-mix(in srgb, var(--color-success) 12%, transparent)" }}>
                      <i className="ri-check-line text-[10px]" style={{ color: "var(--color-success)" }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold" style={{ color: "var(--color-ink)" }}>{entry.description}</p>
                      {entry.notes && <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-muted)" }}>{entry.notes}</p>}
                      <p className="text-[9px] mt-1" style={{ color: "var(--color-ink-faint)" }}>{entry.component_type} · {new Date(entry.performed_at).toLocaleDateString()}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── EXPENSES TAB ── */}
      {activeTab === "expenses" && (
        <ExpenseLog systemId={system.id} expenses={expenses} onAdd={handleAddExpense} onEdit={handleEditExpense} onDelete={handleDeleteExpense} loading={loadingData} />
      )}

      {/* ── FUEL TAB ── */}
      {activeTab === "fuel" && (
        <FuelLog entries={fuelEntries} onAdd={handleAddFuel} onEdit={handleEditFuel} onDelete={handleDeleteFuel} loading={loadingData} tankSize={tankSize} />
      )}

      {/* ── SERVICE TAB ── */}
      {activeTab === "service" && (
        <ServiceSchedule
          items={serviceItems}
          currentKm={currentKm}
          vehicleYear={vehicleYear}
          onUpdateKm={handleUpdateKm}
          onMarkDone={handleMarkServiceDone}
          onLoadPreset={handleLoadPreset}
          onAddCustomItem={handleAddCustomServiceItem}
          loading={loadingData}
        />
      )}

      {/* ── WARRANTY TAB ── */}
      {activeTab === "warranty" && (
        <WarrantyTracker
          items={warrantyItems}
          onAdd={handleAddWarranty}
          onImportFromRig={handleImportWarrantiesFromRig}
          hasRigComponents={Object.values(system.existingComponents ?? {}).some(Boolean)}
          loading={loadingData}
        />
      )}

      {/* ── COSTS TAB ── */}
      {activeTab === "costs" && (
        <CostDashboard
          expenses={expenses}
          fuelEntries={fuelEntries}
          adminItems={adminItems}
          purchasePrice={purchasePrice}
          onAddAdmin={handleAddAdmin}
          onSetPurchasePrice={handleSetPurchasePrice}
        />
      )}

      {/* ── TASKS TAB ── */}
      {activeTab === "tasks" && (
        <MaintenanceTasks systemId={system.id} systemName={system.name ?? "this rig"} />
      )}

      {/* Log service modal */}
      {logModal && (
        <LogServiceModal componentLabel={logModal.componentLabel} onSave={handleLogService} onClose={() => setLogModal(null)} />
      )}
    </div>
  );
}
