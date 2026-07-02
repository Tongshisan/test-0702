import { useState } from "react";
import { type ListingCategory, CATEGORY_LABELS, CATEGORY_ICONS } from "@/mocks/marketplace";

interface Props {
  onClose: () => void;
  onComplete: (listings: PartOutItem[]) => void;
}

export interface PartOutItem {
  title: string;
  category: ListingCategory;
  brand: string;
  model: string;
  price: number;
  condition: string;
  description: string;
}

const COMMON_COMPONENTS: { category: ListingCategory; label: string; placeholder: string }[] = [
  { category: "solar_panels", label: "Solar Panel(s)", placeholder: "e.g. 200W Renogy Mono" },
  { category: "charge_controllers", label: "Charge Controller", placeholder: "e.g. Victron SmartSolar 100/30" },
  { category: "batteries", label: "Battery / Battery Bank", placeholder: "e.g. 100Ah LiFePO4" },
  { category: "inverters", label: "Inverter / Inverter-Charger", placeholder: "e.g. Victron MultiPlus 12/1600" },
  { category: "dc_dc_chargers", label: "DC-DC Charger", placeholder: "e.g. Redarc BCDC1225D" },
  { category: "monitoring", label: "Battery Monitor", placeholder: "e.g. Victron BMV-712" },
  { category: "wiring", label: "Wiring & Fuses", placeholder: "e.g. 6mm twin core, fuse box" },
  { category: "mounting", label: "Mounting Hardware", placeholder: "e.g. Roof brackets, tilt mounts" },
  { category: "appliances", label: "12V Appliances", placeholder: "e.g. Dometic CFX3 35L fridge" },
];

export default function PartOutWizard({ onClose, onComplete }: Props) {
  const [step, setStep] = useState(1);
  const [selectedCategories, setSelectedCategories] = useState<ListingCategory[]>([]);
  const [items, setItems] = useState<Partial<PartOutItem>[]>([]);
  const [currentItem, setCurrentItem] = useState(0);
  const [submitted, setSubmitted] = useState(false);

  const toggleCategory = (cat: ListingCategory) => {
    setSelectedCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };

  const handleStartItems = () => {
    setItems(selectedCategories.map((cat) => ({ category: cat, condition: "installed_working" })));
    setCurrentItem(0);
    setStep(2);
  };

  const updateItem = (partial: Partial<PartOutItem>) => {
    setItems((prev) => prev.map((item, i) => i === currentItem ? { ...item, ...partial } : item));
  };

  const handleNext = () => {
    if (currentItem < items.length - 1) {
      setCurrentItem((i) => i + 1);
    } else {
      setStep(3);
    }
  };

  const handleSubmit = () => {
    const complete = items.filter((i) => i.title && i.price && i.category) as PartOutItem[];
    onComplete(complete);
    setSubmitted(true);
  };

  const current = items[currentItem];
  const currentCatInfo = COMMON_COMPONENTS.find((c) => c.category === current?.category);

  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center px-4">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div
        className="relative w-full max-w-lg rounded-2xl overflow-hidden max-h-[90vh] flex flex-col"
        style={{ background: "#fff", border: "1px solid #e0dbd0" }}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b" style={{ borderColor: "#f0ece4" }}>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: "var(--color-learn-08)" }}>
              <i className="ri-stack-line text-sm" style={{ color: "var(--color-learn)" }} />
            </div>
            <div>
              <h3 className="text-sm font-black" style={{ color: "var(--color-ink)" }}>Part-Out Wizard</h3>
              <p className="text-[10px]" style={{ color: "#9aab9d" }}>List multiple components from one system</p>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer" style={{ background: "#f0ece4", color: "#6b7c6e" }}>
            <i className="ri-close-line" />
          </button>
        </div>

        {/* Progress */}
        <div className="flex gap-1 px-5 pt-4">
          {[1, 2, 3].map((s) => (
            <div key={s} className="h-1 flex-1 rounded-full transition-all" style={{ background: s <= step ? "var(--color-learn)" : "#e0dbd0" }} />
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {submitted ? (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <div className="w-14 h-14 rounded-2xl flex items-center justify-center mb-3" style={{ background: "var(--color-learn-08)" }}>
                <i className="ri-checkbox-circle-fill text-3xl" style={{ color: "var(--color-learn)" }} />
              </div>
              <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>
                {items.length} listing{items.length !== 1 ? "s" : ""} created!
              </p>
              <p className="text-xs" style={{ color: "#9aab9d" }}>
                All your components are now listed. They&apos;ll appear after review.
              </p>
              <button onClick={onClose} className="mt-4 px-5 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap" style={{ background: "var(--color-learn)" }}>
                Done
              </button>
            </div>
          ) : step === 1 ? (
            <div className="flex flex-col gap-3">
              <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>
                Select all the components you want to list. We&apos;ll walk you through each one.
              </p>
              <div className="grid grid-cols-2 gap-2">
                {COMMON_COMPONENTS.map((comp) => {
                  const isSelected = selectedCategories.includes(comp.category);
                  return (
                    <button
                      key={comp.category}
                      onClick={() => toggleCategory(comp.category)}
                      className="flex items-center gap-2 px-3 py-2.5 rounded-xl border transition-all cursor-pointer text-left"
                      style={{
                        borderColor: isSelected ? "var(--color-learn)" : "#e0dbd0",
                        background: isSelected ? "var(--color-learn-08)" : "#fff",
                      }}
                    >
                      <div className="w-4 h-4 rounded border flex items-center justify-center flex-shrink-0" style={{ borderColor: isSelected ? "var(--color-learn)" : "#c8c0b0", background: isSelected ? "var(--color-learn)" : "#fff" }}>
                        {isSelected && <i className="ri-check-line text-white text-[8px]" />}
                      </div>
                      <div>
                        <i className={`${CATEGORY_ICONS[comp.category]} text-[10px] mr-1`} style={{ color: isSelected ? "var(--color-learn)" : "#9aab9d" }} />
                        <span className="text-[10px] font-semibold" style={{ color: isSelected ? "var(--color-learn)" : "var(--color-ink)" }}>
                          {comp.label}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
              <button
                onClick={handleStartItems}
                disabled={selectedCategories.length === 0}
                className="w-full py-3 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap disabled:opacity-40 mt-2"
                style={{ background: "var(--color-learn)" }}
              >
                Next: Fill in details ({selectedCategories.length} item{selectedCategories.length !== 1 ? "s" : ""})
              </button>
            </div>
          ) : step === 2 && current ? (
            <div className="flex flex-col gap-4">
              <div className="flex items-center gap-2 mb-1">
                <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: "var(--color-learn-08)" }}>
                  <i className={`${CATEGORY_ICONS[current.category!]} text-sm`} style={{ color: "var(--color-learn)" }} />
                </div>
                <div>
                  <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>
                    Item {currentItem + 1} of {items.length}: {CATEGORY_LABELS[current.category!]}
                  </p>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold mb-1.5 block" style={{ color: "var(--color-ink-muted)" }}>Title</label>
                <input
                  type="text"
                  value={current.title ?? ""}
                  onChange={(e) => updateItem({ title: e.target.value })}
                  placeholder={currentCatInfo?.placeholder ?? "Item title"}
                  className="w-full px-3 py-2.5 rounded-xl text-sm border outline-none"
                  style={{ borderColor: "#e0dbd0", background: "#fff", color: "var(--color-ink)" }}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold mb-1.5 block" style={{ color: "var(--color-ink-muted)" }}>Brand</label>
                  <input
                    type="text"
                    value={current.brand ?? ""}
                    onChange={(e) => updateItem({ brand: e.target.value })}
                    placeholder="e.g. Victron"
                    className="w-full px-3 py-2.5 rounded-xl text-xs border outline-none"
                    style={{ borderColor: "#e0dbd0", background: "#fff", color: "var(--color-ink)" }}
                  />
                </div>
                <div>
                  <label className="text-xs font-bold mb-1.5 block" style={{ color: "var(--color-ink-muted)" }}>Price (AUD)</label>
                  <input
                    type="number"
                    value={current.price ?? ""}
                    onChange={(e) => updateItem({ price: parseInt(e.target.value) || 0 })}
                    placeholder="0"
                    className="w-full px-3 py-2.5 rounded-xl text-xs border outline-none"
                    style={{ borderColor: "#e0dbd0", background: "#fff", color: "var(--color-ink)" }}
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold mb-1.5 block" style={{ color: "var(--color-ink-muted)" }}>Condition</label>
                <select
                  value={current.condition ?? "installed_working"}
                  onChange={(e) => updateItem({ condition: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl text-xs border outline-none cursor-pointer"
                  style={{ borderColor: "#e0dbd0", background: "#fff", color: "var(--color-ink)" }}
                >
                  <option value="new_in_box">New in box</option>
                  <option value="installed_working">Installed, working</option>
                  <option value="tested_working">Tested working</option>
                  <option value="untested">Untested</option>
                  <option value="for_parts">For parts</option>
                </select>
              </div>

              <div className="flex gap-2">
                {currentItem > 0 && (
                  <button onClick={() => setCurrentItem((i) => i - 1)} className="px-4 py-2.5 rounded-xl text-xs font-bold border cursor-pointer whitespace-nowrap" style={{ borderColor: "#e0dbd0", color: "#6b7c6e", background: "#fff" }}>
                    Back
                  </button>
                )}
                <button
                  onClick={handleNext}
                  disabled={!current.title || !current.price}
                  className="flex-1 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap disabled:opacity-40"
                  style={{ background: "var(--color-learn)" }}
                >
                  {currentItem < items.length - 1 ? `Next item →` : "Review all"}
                </button>
              </div>
            </div>
          ) : step === 3 ? (
            <div className="flex flex-col gap-3">
              <p className="text-xs font-bold mb-1" style={{ color: "var(--color-ink-muted)" }}>Review your listings</p>
              {items.map((item, i) => (
                <div key={i} className="flex items-center gap-3 px-3 py-2.5 rounded-xl border" style={{ background: "#f8f6f1", borderColor: "#e0dbd0" }}>
                  <i className={`${CATEGORY_ICONS[item.category!]} text-sm`} style={{ color: "var(--color-learn)" }} />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold truncate" style={{ color: "var(--color-ink)" }}>{item.title || "Untitled"}</p>
                    <p className="text-[9px]" style={{ color: "#9aab9d" }}>{CATEGORY_LABELS[item.category!]} · {item.condition}</p>
                  </div>
                  <span className="text-sm font-black flex-shrink-0" style={{ color: "var(--color-learn)" }}>${item.price ?? 0}</span>
                </div>
              ))}
              <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-[color-mix(in_srgb,var(--color-success)_5%,transparent)] border border-[color-mix(in_srgb,var(--color-success)_20%,transparent)]">
                <i className="ri-information-line text-[var(--color-success)] text-xs" />
                <p className="text-[10px] text-[var(--color-success)]">
                  All {items.length} listings will be created and submitted for review.
                </p>
              </div>
              <button
                onClick={handleSubmit}
                className="w-full py-3 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap"
                style={{ background: "var(--color-learn)" }}
              >
                Create {items.length} Listing{items.length !== 1 ? "s" : ""}
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
