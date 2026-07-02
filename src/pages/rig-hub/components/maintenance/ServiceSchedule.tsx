import { useState } from "react";
import { getSavedRegion } from "@/lib/regionData";

function isImperialLocale(): boolean {
  const lang = navigator.language || "";
  return lang === "en-US" || lang.startsWith("en-US") || lang === "en-GB" || lang.startsWith("en-GB");
}
function kmToMi(km: number): number { return Math.round(km * 0.621371); }
function getUserLocale(): string { return navigator.language || "en-AU"; }

export interface ServiceItem {
  id: string;
  name: string;
  category: "engine" | "tyres" | "brakes" | "fluids" | "filters" | "belts" | "electrical" | "body" | "safety";
  interval_km?: number;
  interval_months?: number;
  last_done_km?: number;
  last_done_date?: string;
  next_due_km?: number;
  next_due_date?: string;
  notes?: string;
  service_notes?: string; // notes recorded when marked done
  cost_estimate?: number;
  year_from?: number; // only applies from this model year
  year_to?: number;   // only applies up to this model year
}

// Tank sizes by preset (litres)
export const VEHICLE_TANK_SIZES: Record<string, number> = {
  sprinter: 75,
  transit: 80,
  hiace: 70,
  crafter: 75,
  iveco: 90,
  boxer: 75,
  ducato: 75,
  master: 80,
  express: 60,
  landcruiser: 87,
  defender: 90,
  promaster: 75,
  chevy_express: 60,
  nv200: 55,
  custom: 0,
};

const VEHICLE_PRESETS: Record<string, ServiceItem[]> = {
  sprinter: [
    { id: "oil", name: "Engine Oil & Filter", category: "engine", interval_km: 15000, interval_months: 12 },
    { id: "airfilter", name: "Air Filter", category: "filters", interval_km: 30000, interval_months: 24 },
    { id: "fuelfilter", name: "Fuel Filter", category: "filters", interval_km: 30000, interval_months: 24 },
    { id: "tyres_rotate", name: "Tyre Rotation", category: "tyres", interval_km: 10000 },
    { id: "tyres_replace", name: "Tyre Replacement", category: "tyres", interval_km: 50000 },
    { id: "brakes_front", name: "Front Brake Pads", category: "brakes", interval_km: 40000 },
    { id: "brakes_rear", name: "Rear Brake Pads", category: "brakes", interval_km: 60000 },
    { id: "coolant", name: "Coolant Flush", category: "fluids", interval_km: 60000, interval_months: 36 },
    { id: "adblue", name: "AdBlue Top-Up", category: "fluids", interval_km: 10000, notes: "Check AdBlue level — required on Euro 6 models (2014+)" },
    { id: "timing_belt", name: "Timing Belt", category: "belts", interval_km: 120000, year_to: 2018, notes: "Pre-2019 Sprinters use a timing belt. 2019+ use a chain — no replacement needed." },
    { id: "timing_chain", name: "Timing Chain Inspection", category: "belts", interval_km: 150000, year_from: 2019, notes: "2019+ Sprinters use a timing chain. Inspect for stretch/noise at 150,000km." },
    { id: "gearbox", name: "Gearbox Oil", category: "fluids", interval_km: 60000 },
    { id: "battery_vehicle", name: "Vehicle Battery Check", category: "electrical", interval_months: 24 },
  ],
  transit: [
    { id: "oil", name: "Engine Oil & Filter", category: "engine", interval_km: 15000, interval_months: 12 },
    { id: "airfilter", name: "Air Filter", category: "filters", interval_km: 30000, interval_months: 24 },
    { id: "fuelfilter", name: "Fuel Filter", category: "filters", interval_km: 30000, interval_months: 24 },
    { id: "tyres_rotate", name: "Tyre Rotation", category: "tyres", interval_km: 10000 },
    { id: "tyres_replace", name: "Tyre Replacement", category: "tyres", interval_km: 50000 },
    { id: "brakes_front", name: "Front Brake Pads", category: "brakes", interval_km: 35000 },
    { id: "coolant", name: "Coolant Flush", category: "fluids", interval_km: 60000, interval_months: 36 },
    { id: "timing_chain", name: "Timing Chain Check", category: "belts", interval_km: 100000 },
    { id: "battery_vehicle", name: "Vehicle Battery Check", category: "electrical", interval_months: 24 },
  ],
  hiace: [
    { id: "oil", name: "Engine Oil & Filter", category: "engine", interval_km: 10000, interval_months: 12 },
    { id: "airfilter", name: "Air Filter", category: "filters", interval_km: 40000, interval_months: 24 },
    { id: "fuelfilter", name: "Fuel Filter", category: "filters", interval_km: 40000, interval_months: 24 },
    { id: "tyres_rotate", name: "Tyre Rotation", category: "tyres", interval_km: 10000 },
    { id: "tyres_replace", name: "Tyre Replacement", category: "tyres", interval_km: 60000 },
    { id: "brakes_front", name: "Front Brake Pads", category: "brakes", interval_km: 40000 },
    { id: "coolant", name: "Coolant Flush", category: "fluids", interval_km: 80000, interval_months: 48 },
    { id: "timing_belt", name: "Timing Belt", category: "belts", interval_km: 100000 },
    { id: "battery_vehicle", name: "Vehicle Battery Check", category: "electrical", interval_months: 24 },
  ],
  crafter: [
    { id: "oil", name: "Engine Oil & Filter", category: "engine", interval_km: 15000, interval_months: 12 },
    { id: "airfilter", name: "Air Filter", category: "filters", interval_km: 30000, interval_months: 24 },
    { id: "fuelfilter", name: "Fuel Filter", category: "filters", interval_km: 30000, interval_months: 24 },
    { id: "tyres_rotate", name: "Tyre Rotation", category: "tyres", interval_km: 10000 },
    { id: "tyres_replace", name: "Tyre Replacement", category: "tyres", interval_km: 50000 },
    { id: "brakes_front", name: "Front Brake Pads", category: "brakes", interval_km: 40000 },
    { id: "coolant", name: "Coolant Flush", category: "fluids", interval_km: 60000, interval_months: 36 },
    { id: "battery_vehicle", name: "Vehicle Battery Check", category: "electrical", interval_months: 24 },
  ],
  iveco: [
    { id: "oil", name: "Engine Oil & Filter", category: "engine", interval_km: 15000, interval_months: 12 },
    { id: "airfilter", name: "Air Filter", category: "filters", interval_km: 30000, interval_months: 24 },
    { id: "fuelfilter", name: "Fuel Filter", category: "filters", interval_km: 30000, interval_months: 24 },
    { id: "tyres_rotate", name: "Tyre Rotation", category: "tyres", interval_km: 10000 },
    { id: "tyres_replace", name: "Tyre Replacement", category: "tyres", interval_km: 50000 },
    { id: "brakes_front", name: "Front Brake Pads", category: "brakes", interval_km: 40000 },
    { id: "coolant", name: "Coolant Flush", category: "fluids", interval_km: 60000, interval_months: 36 },
    { id: "battery_vehicle", name: "Vehicle Battery Check", category: "electrical", interval_months: 24 },
  ],
  boxer: [
    { id: "oil", name: "Engine Oil & Filter", category: "engine", interval_km: 15000, interval_months: 12 },
    { id: "airfilter", name: "Air Filter", category: "filters", interval_km: 30000, interval_months: 24 },
    { id: "fuelfilter", name: "Fuel Filter", category: "filters", interval_km: 30000, interval_months: 24 },
    { id: "tyres_rotate", name: "Tyre Rotation", category: "tyres", interval_km: 10000 },
    { id: "tyres_replace", name: "Tyre Replacement", category: "tyres", interval_km: 50000 },
    { id: "brakes_front", name: "Front Brake Pads", category: "brakes", interval_km: 35000 },
    { id: "timing_belt", name: "Timing Belt", category: "belts", interval_km: 120000 },
    { id: "battery_vehicle", name: "Vehicle Battery Check", category: "electrical", interval_months: 24 },
  ],
  ducato: [
    { id: "oil", name: "Engine Oil & Filter", category: "engine", interval_km: 15000, interval_months: 12 },
    { id: "airfilter", name: "Air Filter", category: "filters", interval_km: 30000, interval_months: 24 },
    { id: "fuelfilter", name: "Fuel Filter", category: "filters", interval_km: 30000, interval_months: 24 },
    { id: "tyres_rotate", name: "Tyre Rotation", category: "tyres", interval_km: 10000 },
    { id: "tyres_replace", name: "Tyre Replacement", category: "tyres", interval_km: 50000 },
    { id: "brakes_front", name: "Front Brake Pads", category: "brakes", interval_km: 35000 },
    { id: "timing_belt", name: "Timing Belt", category: "belts", interval_km: 120000 },
    { id: "battery_vehicle", name: "Vehicle Battery Check", category: "electrical", interval_months: 24 },
  ],
  master: [
    { id: "oil", name: "Engine Oil & Filter", category: "engine", interval_km: 15000, interval_months: 12 },
    { id: "airfilter", name: "Air Filter", category: "filters", interval_km: 30000, interval_months: 24 },
    { id: "fuelfilter", name: "Fuel Filter", category: "filters", interval_km: 30000, interval_months: 24 },
    { id: "tyres_rotate", name: "Tyre Rotation", category: "tyres", interval_km: 10000 },
    { id: "tyres_replace", name: "Tyre Replacement", category: "tyres", interval_km: 50000 },
    { id: "brakes_front", name: "Front Brake Pads", category: "brakes", interval_km: 40000 },
    { id: "battery_vehicle", name: "Vehicle Battery Check", category: "electrical", interval_months: 24 },
  ],
  express: [
    { id: "oil", name: "Engine Oil & Filter", category: "engine", interval_km: 10000, interval_months: 12 },
    { id: "airfilter", name: "Air Filter", category: "filters", interval_km: 40000, interval_months: 24 },
    { id: "tyres_rotate", name: "Tyre Rotation", category: "tyres", interval_km: 10000 },
    { id: "tyres_replace", name: "Tyre Replacement", category: "tyres", interval_km: 60000 },
    { id: "brakes_front", name: "Front Brake Pads", category: "brakes", interval_km: 40000 },
    { id: "timing_belt", name: "Timing Belt", category: "belts", interval_km: 100000 },
    { id: "battery_vehicle", name: "Vehicle Battery Check", category: "electrical", interval_months: 24 },
  ],
  landcruiser: [
    { id: "oil", name: "Engine Oil & Filter", category: "engine", interval_km: 10000, interval_months: 12 },
    { id: "airfilter", name: "Air Filter", category: "filters", interval_km: 40000, interval_months: 24 },
    { id: "fuelfilter", name: "Fuel Filter", category: "filters", interval_km: 40000, interval_months: 24 },
    { id: "tyres_rotate", name: "Tyre Rotation", category: "tyres", interval_km: 10000 },
    { id: "tyres_replace", name: "Tyre Replacement", category: "tyres", interval_km: 60000 },
    { id: "brakes_front", name: "Front Brake Pads", category: "brakes", interval_km: 40000 },
    { id: "diff_oil", name: "Diff & Transfer Case Oil", category: "fluids", interval_km: 40000 },
    { id: "coolant", name: "Coolant Flush", category: "fluids", interval_km: 80000, interval_months: 48 },
    { id: "battery_vehicle", name: "Vehicle Battery Check", category: "electrical", interval_months: 24 },
  ],
  defender: [
    { id: "oil", name: "Engine Oil & Filter", category: "engine", interval_km: 10000, interval_months: 12 },
    { id: "airfilter", name: "Air Filter", category: "filters", interval_km: 30000, interval_months: 24 },
    { id: "fuelfilter", name: "Fuel Filter", category: "filters", interval_km: 30000, interval_months: 24 },
    { id: "tyres_rotate", name: "Tyre Rotation", category: "tyres", interval_km: 10000 },
    { id: "tyres_replace", name: "Tyre Replacement", category: "tyres", interval_km: 50000 },
    { id: "brakes_front", name: "Front Brake Pads", category: "brakes", interval_km: 35000 },
    { id: "diff_oil", name: "Diff & Transfer Case Oil", category: "fluids", interval_km: 40000 },
    { id: "coolant", name: "Coolant Flush", category: "fluids", interval_km: 60000, interval_months: 36 },
    { id: "battery_vehicle", name: "Vehicle Battery Check", category: "electrical", interval_months: 24 },
  ],
  // US vans
  promaster: [
    { id: "oil", name: "Engine Oil & Filter", category: "engine", interval_km: 10000, interval_months: 12 },
    { id: "airfilter", name: "Air Filter", category: "filters", interval_km: 40000, interval_months: 24 },
    { id: "fuelfilter", name: "Fuel Filter", category: "filters", interval_km: 40000, interval_months: 24 },
    { id: "tyres_rotate", name: "Tyre Rotation", category: "tyres", interval_km: 10000 },
    { id: "tyres_replace", name: "Tyre Replacement", category: "tyres", interval_km: 60000 },
    { id: "brakes_front", name: "Front Brake Pads", category: "brakes", interval_km: 40000 },
    { id: "coolant", name: "Coolant Flush", category: "fluids", interval_km: 80000, interval_months: 48 },
    { id: "timing_chain", name: "Timing Chain Inspection", category: "belts", interval_km: 150000 },
    { id: "battery_vehicle", name: "Vehicle Battery Check", category: "electrical", interval_months: 24 },
  ],
  chevy_express: [
    { id: "oil", name: "Engine Oil & Filter", category: "engine", interval_km: 8000, interval_months: 12 },
    { id: "airfilter", name: "Air Filter", category: "filters", interval_km: 40000, interval_months: 24 },
    { id: "tyres_rotate", name: "Tyre Rotation", category: "tyres", interval_km: 10000 },
    { id: "tyres_replace", name: "Tyre Replacement", category: "tyres", interval_km: 60000 },
    { id: "brakes_front", name: "Front Brake Pads", category: "brakes", interval_km: 40000 },
    { id: "coolant", name: "Coolant Flush", category: "fluids", interval_km: 80000, interval_months: 48 },
    { id: "battery_vehicle", name: "Vehicle Battery Check", category: "electrical", interval_months: 24 },
  ],
  nv200: [
    { id: "oil", name: "Engine Oil & Filter", category: "engine", interval_km: 10000, interval_months: 12 },
    { id: "airfilter", name: "Air Filter", category: "filters", interval_km: 30000, interval_months: 24 },
    { id: "tyres_rotate", name: "Tyre Rotation", category: "tyres", interval_km: 10000 },
    { id: "tyres_replace", name: "Tyre Replacement", category: "tyres", interval_km: 50000 },
    { id: "brakes_front", name: "Front Brake Pads", category: "brakes", interval_km: 35000 },
    { id: "timing_chain", name: "Timing Chain Check", category: "belts", interval_km: 100000 },
    { id: "battery_vehicle", name: "Vehicle Battery Check", category: "electrical", interval_months: 24 },
  ],
  custom: [],
};

const CATEGORY_META: Record<string, { icon: string; color: string }> = {
  engine:     { icon: "ri-settings-3-line",    color: "#f59e0b" },
  tyres:      { icon: "ri-steering-2-line",     color: "var(--color-danger)" },
  brakes:     { icon: "ri-stop-circle-line",    color: "var(--color-warning)" },
  fluids:     { icon: "ri-drop-line",           color: "#0ea5e9" },
  filters:    { icon: "ri-filter-3-line",       color: "var(--color-success)" },
  belts:      { icon: "ri-loop-right-line",     color: "#8b5cf6" },
  electrical: { icon: "ri-flashlight-line",     color: "#eab308" },
  body:       { icon: "ri-car-line",            color: "#64748b" },
  safety:     { icon: "ri-shield-check-line",   color: "var(--color-success)" },
};

function getStatus(item: ServiceItem, currentKm: number): "overdue" | "due_soon" | "ok" | "unknown" {
  const kmDue = item.next_due_km ?? (item.last_done_km && item.interval_km ? item.last_done_km + item.interval_km : null);
  const dateDue = item.next_due_date ?? (item.last_done_date && item.interval_months
    ? new Date(new Date(item.last_done_date).getTime() + item.interval_months * 30 * 86400000).toISOString().split("T")[0]
    : null);

  const kmOverdue = kmDue && currentKm > 0 && currentKm >= kmDue;
  const kmDueSoon = kmDue && currentKm > 0 && currentKm >= kmDue - 2000;
  const dateOverdue = dateDue && new Date(dateDue) < new Date();
  const dateDueSoon = dateDue && new Date(dateDue) < new Date(Date.now() + 60 * 86400000);

  if (kmOverdue || dateOverdue) return "overdue";
  if (kmDueSoon || dateDueSoon) return "due_soon";
  if (kmDue || dateDue) return "ok";
  return "unknown";
}

interface Props {
  items: ServiceItem[];
  currentKm: number;
  vehicleYear?: number;
  onUpdateKm: (km: number) => void;
  onMarkDone: (itemId: string, km: number, date: string, notes: string) => void;
  onLoadPreset: (preset: string) => void;
  onAddCustomItem: (item: Omit<ServiceItem, "id">) => void;
  loading: boolean;
}

function AddCustomItemModal({ onSave, onClose }: { onSave: (item: Omit<ServiceItem, "id">) => void; onClose: () => void }) {
  const [form, setForm] = useState<Omit<ServiceItem, "id">>({ name: "", category: "engine", interval_km: undefined, interval_months: undefined });
  const cats = Object.keys(CATEGORY_META) as ServiceItem["category"][];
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
          <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>Add Custom Service Item</p>
          <button onClick={onClose} className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer" style={{ background: "var(--color-surface-alt)" }}>
            <i className="ri-close-line text-sm" style={{ color: "var(--color-ink-muted)" }} />
          </button>
        </div>
        <div className="p-5 space-y-4">
          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider block mb-1" style={{ color: "var(--color-ink-faint)" }}>Item Name</label>
            <input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border text-sm outline-none"
              style={{ borderColor: "var(--color-surface-border)", background: "var(--color-surface-alt)", color: "var(--color-ink)" }}
              placeholder="e.g. Roof rack bolt check" />
          </div>
          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider block mb-2" style={{ color: "var(--color-ink-faint)" }}>Category</label>
            <div className="grid grid-cols-3 gap-1.5">
              {cats.map((cat) => {
                const meta = CATEGORY_META[cat];
                return (
                  <button key={cat} onClick={() => setForm((f) => ({ ...f, category: cat }))}
                    className="flex items-center gap-1.5 px-2 py-1.5 rounded-xl border text-[10px] font-bold cursor-pointer"
                    style={{ borderColor: form.category === cat ? meta.color : "var(--color-surface-border)", background: form.category === cat ? `${meta.color}12` : "var(--color-surface-alt)", color: form.category === cat ? meta.color : "var(--color-ink-faint)" }}>
                    <i className={`${meta.icon} text-[10px]`} />{cat}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider block mb-1" style={{ color: "var(--color-ink-faint)" }}>Interval (km)</label>
              <input type="number" min="0" value={form.interval_km || ""} onChange={(e) => setForm((f) => ({ ...f, interval_km: parseInt(e.target.value) || undefined }))}
                className="w-full px-3 py-2 rounded-xl border text-sm outline-none"
                style={{ borderColor: "var(--color-surface-border)", background: "var(--color-surface-alt)", color: "var(--color-ink)" }}
                placeholder="e.g. 5000" />
            </div>
            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider block mb-1" style={{ color: "var(--color-ink-faint)" }}>Interval (months)</label>
              <input type="number" min="0" value={form.interval_months || ""} onChange={(e) => setForm((f) => ({ ...f, interval_months: parseInt(e.target.value) || undefined }))}
                className="w-full px-3 py-2 rounded-xl border text-sm outline-none"
                style={{ borderColor: "var(--color-surface-border)", background: "var(--color-surface-alt)", color: "var(--color-ink)" }}
                placeholder="e.g. 6" />
            </div>
          </div>
          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider block mb-1" style={{ color: "var(--color-ink-faint)" }}>Notes (optional)</label>
            <input value={form.notes || ""} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border text-sm outline-none"
              style={{ borderColor: "var(--color-surface-border)", background: "var(--color-surface-alt)", color: "var(--color-ink)" }}
              placeholder="Any reminders or details" />
          </div>
          <div className="flex gap-2 pt-1">
            <button onClick={onClose} className="flex-1 py-2.5 rounded-xl border text-sm font-semibold cursor-pointer" style={{ borderColor: "var(--color-surface-border)", color: "var(--color-ink-muted)" }}>Cancel</button>
            <button onClick={() => { if (form.name) onSave(form); }} disabled={!form.name}
              className="flex-1 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer disabled:opacity-50"
              style={{ background: "#6366f1" }}>Add Item</button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ServiceSchedule({ items, currentKm, vehicleYear, onUpdateKm, onMarkDone, onLoadPreset, onAddCustomItem, loading }: Props) {
  const [editKm, setEditKm] = useState(false);
  const [kmInput, setKmInput] = useState(String(currentKm || ""));
  const [markingDone, setMarkingDone] = useState<string | null>(null);
  const [doneKm, setDoneKm] = useState(String(currentKm || ""));
  const [doneDate, setDoneDate] = useState(new Date().toISOString().split("T")[0]);
  const [doneNotes, setDoneNotes] = useState("");
  const [showPresets, setShowPresets] = useState(items.length === 0);
  const [showAddCustom, setShowAddCustom] = useState(false);

  // Filter items by year if vehicleYear is set — MUST be before derived status arrays
  const filteredItems = vehicleYear
    ? items.filter((item) => {
        if (item.year_from && vehicleYear < item.year_from) return false;
        if (item.year_to && vehicleYear > item.year_to) return false;
        return true;
      })
    : items;

  const overdue = filteredItems.filter((i) => getStatus(i, currentKm) === "overdue");
  const dueSoon = filteredItems.filter((i) => getStatus(i, currentKm) === "due_soon");
  const ok = filteredItems.filter((i) => getStatus(i, currentKm) === "ok");
  const unknown = filteredItems.filter((i) => getStatus(i, currentKm) === "unknown");

  const imperial = isImperialLocale();
  const locale = getUserLocale();
  const fmtDist = (km: number) => imperial ? `${kmToMi(km).toLocaleString(locale)}mi` : `${km.toLocaleString(locale)}km`;
  const fmtDate = (d: string) => { try { return new Date(d).toLocaleDateString(locale); } catch { return d; } };

  const renderItem = (item: ServiceItem, status: "overdue" | "due_soon" | "ok" | "unknown") => {
    const meta = CATEGORY_META[item.category] ?? { icon: "ri-tools-line", color: "#94a3b8" };
    const statusColor = status === "overdue" ? "var(--color-danger)" : status === "due_soon" ? "var(--color-warning)" : status === "ok" ? "var(--color-success)" : "#94a3b8";
    const kmDue = item.next_due_km ?? (item.last_done_km && item.interval_km ? item.last_done_km + item.interval_km : null);

    return (
      <div key={item.id} className="flex items-start gap-3 px-4 py-3">
        <div className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0 mt-0.5" style={{ background: `${meta.color}12` }}>
          <i className={`${meta.icon} text-sm`} style={{ color: meta.color }} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{item.name}</p>
            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: `${statusColor}12`, color: statusColor }}>
              {status === "overdue" ? "OVERDUE" : status === "due_soon" ? "DUE SOON" : status === "ok" ? "OK" : "NOT SET"}
            </span>
            {item.year_from && vehicleYear && vehicleYear >= item.year_from && (
              <span className="text-[9px] px-1.5 py-0.5 rounded-full" style={{ background: "rgba(99,102,241,0.1)", color: "#6366f1" }}>{item.year_from}+</span>
            )}
          </div>
          <div className="flex items-center gap-2 flex-wrap mt-0.5">
            {item.interval_km && (
              <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
                Every {fmtDist(item.interval_km)}{imperial && ` (${item.interval_km.toLocaleString()}km)`}
              </span>
            )}
            {item.interval_months && <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>or {item.interval_months}mo</span>}
            {kmDue && currentKm > 0 && <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>Due at {fmtDist(kmDue)}</span>}
            {item.last_done_date && <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>Last: {fmtDate(item.last_done_date)}</span>}
          </div>
          {item.notes && <p className="text-[9px] mt-0.5 italic" style={{ color: "var(--color-ink-faint)" }}>{item.notes}</p>}
          {item.service_notes && <p className="text-[9px] mt-0.5" style={{ color: "var(--color-success)" }}>Note: {item.service_notes}</p>}
          {/* Set baseline for unknown items */}
          {status === "unknown" && (
            <button onClick={() => { setMarkingDone(item.id); setDoneKm(String(currentKm || "")); }}
              className="mt-1 text-[10px] font-bold cursor-pointer whitespace-nowrap"
              style={{ color: "#6366f1" }}>Set baseline date/km</button>
          )}
        </div>
        {(status === "overdue" || status === "due_soon") && (
          <button onClick={() => { setMarkingDone(item.id); setDoneKm(String(currentKm || "")); setDoneNotes(""); }}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[10px] font-bold text-white cursor-pointer whitespace-nowrap flex-shrink-0"
            style={{ background: statusColor }}>
            <i className="ri-check-line text-[9px]" />Done
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>Service Schedule</p>
          <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>Km/time-based reminders for your vehicle{vehicleYear ? ` (${vehicleYear})` : ""}</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setShowAddCustom(true)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl border text-[11px] font-bold cursor-pointer whitespace-nowrap"
            style={{ borderColor: "rgba(99,102,241,0.3)", color: "#6366f1", background: "rgba(99,102,241,0.06)" }}>
            <i className="ri-add-line text-xs" />Custom
          </button>
          <button onClick={() => setShowPresets(true)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl border text-[11px] font-bold cursor-pointer whitespace-nowrap"
            style={{ borderColor: "var(--color-surface-border)", color: "var(--color-ink-muted)" }}>
            <i className="ri-car-line text-xs" />Preset
          </button>
        </div>
      </div>

      {/* Odometer */}
      <div className="flex items-center gap-3 p-3 rounded-xl border" style={{ background: "var(--color-surface-alt)", borderColor: "var(--color-surface-border)" }}>
        <div className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "rgba(99,102,241,0.1)" }}>
          <i className="ri-dashboard-line text-sm" style={{ color: "#6366f1" }} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Current Odometer</p>
          {editKm ? (
            <div className="flex items-center gap-2 mt-1">
              <input type="number" value={kmInput} onChange={(e) => setKmInput(e.target.value)}
                className="w-32 px-2 py-1 rounded-lg border text-sm outline-none"
                style={{ borderColor: "var(--color-surface-border)", background: "var(--color-card)", color: "var(--color-ink)" }} />
              <button onClick={() => { onUpdateKm(parseInt(kmInput) || 0); setEditKm(false); }}
                className="px-3 py-1 rounded-lg text-xs font-bold text-white cursor-pointer" style={{ background: "#6366f1" }}>Save</button>
              <button onClick={() => setEditKm(false)} className="text-xs cursor-pointer" style={{ color: "var(--color-ink-faint)" }}>Cancel</button>
            </div>
          ) : (
            <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>
              {currentKm > 0 ? fmtDist(currentKm) : "Not set"}
              <button onClick={() => setEditKm(true)} className="ml-2 text-[10px] cursor-pointer" style={{ color: "#6366f1" }}>Edit</button>
            </p>
          )}
        </div>
      </div>

      {/* Preset picker */}
      {showPresets && (
        <div className="rounded-xl border p-4 space-y-3" style={{ background: "var(--color-surface-alt)", borderColor: "var(--color-surface-border)" }}>
          <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Load service schedule for your van</p>
          <div className="grid grid-cols-2 gap-2">
            {[
              { id: "sprinter", label: "Mercedes Sprinter", sub: "2006+ · EU/AU" },
              { id: "transit", label: "Ford Transit", sub: "2014+ · Global" },
              { id: "hiace", label: "Toyota HiAce", sub: "All years · AU/JP" },
              { id: "crafter", label: "VW Crafter", sub: "2017+ · EU" },
              { id: "iveco", label: "Iveco Daily", sub: "All years · EU" },
              { id: "boxer", label: "Peugeot Boxer", sub: "All years · EU" },
              { id: "ducato", label: "Fiat Ducato", sub: "All years · EU" },
              { id: "master", label: "Renault Master", sub: "All years · EU" },
              { id: "express", label: "Mitsubishi Express", sub: "All years · AU" },
              { id: "landcruiser", label: "Toyota LandCruiser", sub: "All years · Global" },
              { id: "defender", label: "Land Rover Defender", sub: "All years · Global" },
              { id: "promaster", label: "Ram ProMaster", sub: "2014+ · US/CA" },
              { id: "chevy_express", label: "Chevy Express / GMC Savana", sub: "All years · US" },
              { id: "nv200", label: "Nissan NV200", sub: "All years · US/Global" },
            ].map((p) => (
              <button key={p.id} onClick={() => { onLoadPreset(p.id); setShowPresets(false); }}
                className="p-3 rounded-xl border text-left cursor-pointer transition-all"
                style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
                <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{p.label}</p>
                <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>{p.sub}</p>
              </button>
            ))}
          </div>
          <button onClick={() => setShowPresets(false)} className="text-[10px] cursor-pointer" style={{ color: "var(--color-ink-faint)" }}>Skip — I'll add manually</button>
        </div>
      )}

      {/* Items by status */}
      {loading ? (
        <div className="flex items-center justify-center py-10">
          <i className="ri-loader-4-line animate-spin text-xl" style={{ color: "var(--color-ink-faint)" }} />
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border p-8 text-center" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)", borderStyle: "dashed" }}>
          <i className="ri-calendar-check-line text-2xl mb-2" style={{ color: "var(--color-ink-faint)" }} />
          <p className="text-xs font-semibold mb-1" style={{ color: "var(--color-ink)" }}>No service items yet</p>
          <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>Load a preset for your van or add items manually.</p>
        </div>
      ) : (
        <>
          {vehicleYear && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl" style={{ background: "rgba(99,102,241,0.06)", border: "1px solid rgba(99,102,241,0.15)" }}>
              <i className="ri-information-line text-xs" style={{ color: "#6366f1" }} />
              <p className="text-[10px]" style={{ color: "#6366f1" }}>Showing year-specific items for your <strong>{vehicleYear}</strong> model — timing belt vs chain, AdBlue, etc.</p>
            </div>
          )}
          {overdue.length > 0 && (
            <div className="rounded-2xl border overflow-hidden" style={{ background: "var(--color-card)", borderColor: "rgba(239,68,68,0.25)" }}>
              <div className="px-4 py-2 border-b" style={{ borderColor: "rgba(239,68,68,0.15)", background: "rgba(239,68,68,0.04)" }}>
                <p className="text-[9px] font-black uppercase tracking-widest" style={{ color: "var(--color-danger)" }}>Overdue — {overdue.length}</p>
              </div>
              <div className="divide-y" style={{ borderColor: "var(--color-surface-border)" }}>
                {overdue.map((i) => renderItem(i, "overdue"))}
              </div>
            </div>
          )}
          {dueSoon.length > 0 && (
            <div className="rounded-2xl border overflow-hidden" style={{ background: "var(--color-card)", borderColor: "rgba(249,115,22,0.2)" }}>
              <div className="px-4 py-2 border-b" style={{ borderColor: "rgba(249,115,22,0.1)", background: "rgba(249,115,22,0.03)" }}>
                <p className="text-[9px] font-black uppercase tracking-widest" style={{ color: "var(--color-warning)" }}>Due Soon — {dueSoon.length}</p>
              </div>
              <div className="divide-y" style={{ borderColor: "var(--color-surface-border)" }}>
                {dueSoon.map((i) => renderItem(i, "due_soon"))}
              </div>
            </div>
          )}
          {ok.length > 0 && (
            <div className="rounded-2xl border overflow-hidden" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
              <div className="px-4 py-2 border-b" style={{ borderColor: "var(--color-surface-border)" }}>
                <p className="text-[9px] font-black uppercase tracking-widest" style={{ color: "var(--color-success)" }}>All Good — {ok.length}</p>
              </div>
              <div className="divide-y" style={{ borderColor: "var(--color-surface-border)" }}>
                {ok.map((i) => renderItem(i, "ok"))}
              </div>
            </div>
          )}
          {unknown.length > 0 && (
            <div className="rounded-2xl border overflow-hidden" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
              <div className="px-4 py-2 border-b" style={{ borderColor: "var(--color-surface-border)" }}>
                <p className="text-[9px] font-black uppercase tracking-widest" style={{ color: "var(--color-ink-faint)" }}>Not Tracked — set a baseline to start tracking</p>
              </div>
              <div className="divide-y" style={{ borderColor: "var(--color-surface-border)" }}>
                {unknown.map((i) => renderItem(i, "unknown"))}
              </div>
            </div>
          )}
        </>
      )}
      {showAddCustom && (
        <AddCustomItemModal
          onSave={(item) => { onAddCustomItem(item); setShowAddCustom(false); }}
          onClose={() => setShowAddCustom(false)}
        />
      )}

      {/* Mark done / set baseline modal */}
      {markingDone && (
        <div className="fixed inset-0 z-[450] flex items-center justify-center p-4">
          {/* Backdrop — site standard warm overlay */}
          <div
            className="absolute inset-0"
            style={{ background: "rgba(28,43,30,0.45)", backdropFilter: "blur(8px)" }}
            onClick={() => setMarkingDone(null)}
          />
          <div
            className="relative w-full max-w-xs rounded-2xl border overflow-hidden"
            style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)", animation: "modalEnter 220ms cubic-bezier(0.22, 1, 0.36, 1) forwards" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b" style={{ borderColor: "var(--color-surface-border)" }}>
              <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>
                {getStatus(items.find((i) => i.id === markingDone)!, currentKm) === "unknown" ? "Set Baseline" : "Mark as Done"}
              </p>
              <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{items.find((i) => i.id === markingDone)?.name}</p>
            </div>
            <div className="p-5 space-y-3">
              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider block mb-1" style={{ color: "var(--color-ink-faint)" }}>Date Done</label>
                <input type="date" value={doneDate} onChange={(e) => setDoneDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border text-sm outline-none"
                  style={{ borderColor: "var(--color-surface-border)", background: "var(--color-surface-alt)", color: "var(--color-ink)" }} />
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider block mb-1" style={{ color: "var(--color-ink-faint)" }}>Odometer at Service (km)</label>
                <input type="number" value={doneKm} onChange={(e) => setDoneKm(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border text-sm outline-none"
                  style={{ borderColor: "var(--color-surface-border)", background: "var(--color-surface-alt)", color: "var(--color-ink)" }} />
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider block mb-1" style={{ color: "var(--color-ink-faint)" }}>Notes (optional)</label>
                <input value={doneNotes} onChange={(e) => setDoneNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border text-sm outline-none"
                  style={{ borderColor: "var(--color-surface-border)", background: "var(--color-surface-alt)", color: "var(--color-ink)" }}
                  placeholder="e.g. Castrol 5W-30, 7L used" />
              </div>
              <div className="flex gap-2">
                <button onClick={() => setMarkingDone(null)} className="flex-1 py-2.5 rounded-xl border text-sm font-semibold cursor-pointer" style={{ borderColor: "var(--color-surface-border)", color: "var(--color-ink-muted)" }}>Cancel</button>
                <button onClick={() => { onMarkDone(markingDone, parseInt(doneKm) || 0, doneDate, doneNotes); setMarkingDone(null); setDoneNotes(""); }}
                  className="flex-1 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer" style={{ background: "var(--color-success)" }}>
                  Confirm
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export { VEHICLE_PRESETS };
