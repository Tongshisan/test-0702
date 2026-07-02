import { useState } from "react";
import { type ListingCategory, CATEGORY_LABELS } from "@/mocks/marketplace";

interface Props {
  prefillCategory?: ListingCategory;
  prefillQuery?: string;
  onClose: () => void;
  onSave: (search: SavedSearchData) => void;
}

export interface SavedSearchData {
  name: string;
  query: string;
  category: string;
  minPrice: string;
  maxPrice: string;
  voltage: string;
  brand: string;
  maxDistanceKm: number;
  notifyEmail: boolean;
  notifyPush: boolean;
}

const CATEGORIES: { id: string; label: string }[] = [
  { id: "", label: "All categories" },
  { id: "solar_panels", label: "Solar Panels" },
  { id: "charge_controllers", label: "Charge Controllers" },
  { id: "inverters", label: "Inverters" },
  { id: "dc_dc_chargers", label: "DC-DC Chargers" },
  { id: "batteries", label: "Batteries" },
  { id: "monitoring", label: "Monitoring" },
  { id: "wiring", label: "Wiring & Fuses" },
  { id: "complete_systems", label: "Complete Systems" },
];

export default function SavedSearchModal({ prefillCategory, prefillQuery, onClose, onSave }: Props) {
  const [data, setData] = useState<SavedSearchData>({
    name: prefillQuery ? `Alert: ${prefillQuery}` : prefillCategory ? `Alert: ${CATEGORY_LABELS[prefillCategory]}` : "",
    query: prefillQuery ?? "",
    category: prefillCategory ?? "",
    minPrice: "",
    maxPrice: "",
    voltage: "",
    brand: "",
    maxDistanceKm: 100,
    notifyEmail: true,
    notifyPush: false,
  });
  const [saved, setSaved] = useState(false);

  const update = (partial: Partial<SavedSearchData>) => setData((prev) => ({ ...prev, ...partial }));

  const handleSave = () => {
    if (!data.name.trim()) return;
    onSave(data);
    setSaved(true);
  };

  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center px-4">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div
        className="relative w-full max-w-md rounded-2xl overflow-hidden max-h-[90vh] flex flex-col"
        style={{ background: "#fff", border: "1px solid #e0dbd0" }}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b" style={{ borderColor: "#f0ece4" }}>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: "var(--color-learn-08)" }}>
              <i className="ri-notification-3-line text-sm" style={{ color: "var(--color-learn)" }} />
            </div>
            <div>
              <h3 className="text-sm font-black" style={{ color: "var(--color-ink)" }}>Save Search Alert</h3>
              <p className="text-[10px]" style={{ color: "#9aab9d" }}>Get notified when matching items are listed</p>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer" style={{ background: "#f0ece4", color: "#6b7c6e" }}>
            <i className="ri-close-line" />
          </button>
        </div>

        {saved ? (
          <div className="flex flex-col items-center justify-center py-10 px-5 text-center">
            <div className="w-12 h-12 rounded-2xl flex items-center justify-center mb-3" style={{ background: "var(--color-learn-08)" }}>
              <i className="ri-notification-3-fill text-2xl" style={{ color: "var(--color-learn)" }} />
            </div>
            <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>Alert saved!</p>
            <p className="text-xs" style={{ color: "#9aab9d" }}>
              We&apos;ll notify you when a matching listing appears near you.
            </p>
            <button onClick={onClose} className="mt-4 px-5 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap" style={{ background: "var(--color-learn)" }}>
              Done
            </button>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto p-5 flex flex-col gap-4">
            <div>
              <label className="text-xs font-bold mb-1.5 block" style={{ color: "var(--color-ink-muted)" }}>
                Alert name <span className="text-[var(--color-danger)]">*</span>
              </label>
              <input
                type="text"
                value={data.name}
                onChange={(e) => update({ name: e.target.value })}
                placeholder="e.g. Victron MPPT under $200"
                className="w-full px-3 py-2.5 rounded-xl text-sm border outline-none"
                style={{ borderColor: "#e0dbd0", background: "#fff", color: "var(--color-ink)" }}
              />
            </div>

            <div>
              <label className="text-xs font-bold mb-1.5 block" style={{ color: "var(--color-ink-muted)" }}>Keywords</label>
              <input
                type="text"
                value={data.query}
                onChange={(e) => update({ query: e.target.value })}
                placeholder="e.g. Victron SmartSolar"
                className="w-full px-3 py-2.5 rounded-xl text-sm border outline-none"
                style={{ borderColor: "#e0dbd0", background: "#fff", color: "var(--color-ink)" }}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold mb-1.5 block" style={{ color: "var(--color-ink-muted)" }}>Category</label>
                <select
                  value={data.category}
                  onChange={(e) => update({ category: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl text-xs border outline-none cursor-pointer"
                  style={{ borderColor: "#e0dbd0", background: "#fff", color: "var(--color-ink)" }}
                >
                  {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs font-bold mb-1.5 block" style={{ color: "var(--color-ink-muted)" }}>Voltage</label>
                <select
                  value={data.voltage}
                  onChange={(e) => update({ voltage: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl text-xs border outline-none cursor-pointer"
                  style={{ borderColor: "#e0dbd0", background: "#fff", color: "var(--color-ink)" }}
                >
                  <option value="">Any</option>
                  <option value="12V">12V</option>
                  <option value="24V">24V</option>
                  <option value="48V">48V</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold mb-1.5 block" style={{ color: "var(--color-ink-muted)" }}>Max price (AUD)</label>
                <input
                  type="number"
                  value={data.maxPrice}
                  onChange={(e) => update({ maxPrice: e.target.value })}
                  placeholder="No limit"
                  className="w-full px-3 py-2.5 rounded-xl text-xs border outline-none"
                  style={{ borderColor: "#e0dbd0", background: "#fff", color: "var(--color-ink)" }}
                />
              </div>
              <div>
                <label className="text-xs font-bold mb-1.5 block" style={{ color: "var(--color-ink-muted)" }}>Max distance (km)</label>
                <select
                  value={data.maxDistanceKm}
                  onChange={(e) => update({ maxDistanceKm: parseInt(e.target.value) })}
                  className="w-full px-3 py-2.5 rounded-xl text-xs border outline-none cursor-pointer"
                  style={{ borderColor: "#e0dbd0", background: "#fff", color: "var(--color-ink)" }}
                >
                  {[25, 50, 100, 200, 500].map((d) => <option key={d} value={d}>{d}km</option>)}
                  <option value={9999}>Anywhere in AU</option>
                </select>
              </div>
            </div>

            <div>
              <p className="text-xs font-bold mb-2" style={{ color: "var(--color-ink-muted)" }}>Notify me via</p>
              <div className="flex gap-2">
                {[
                  { id: "notifyEmail", label: "Email", icon: "ri-mail-line" },
                  { id: "notifyPush", label: "Push notification", icon: "ri-notification-3-line" },
                ].map((opt) => {
                  const isActive = data[opt.id as keyof SavedSearchData] as boolean;
                  return (
                    <button
                      key={opt.id}
                      onClick={() => update({ [opt.id]: !isActive } as Partial<SavedSearchData>)}
                      className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer"
                      style={{
                        borderColor: isActive ? "var(--color-learn)" : "#e0dbd0",
                        background: isActive ? "var(--color-learn-08)" : "#fff",
                        color: isActive ? "var(--color-learn)" : "var(--color-ink)",
                      }}
                    >
                      <i className={`${opt.icon} text-xs`} />
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              onClick={handleSave}
              disabled={!data.name.trim()}
              className="w-full py-3 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap disabled:opacity-40"
              style={{ background: "var(--color-learn)" }}
            >
              <i className="ri-notification-3-line mr-2" />
              Save Alert
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
