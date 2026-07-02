import { useState } from "react";
import {
  type ListingCategory,
  type ListingCondition,
  CATEGORY_LABELS,
  CATEGORY_ICONS,
  CONDITION_LABELS,
  CONDITION_GRADES,
  MOCK_BUYER_SUBURB,
  MOCK_BUYER_STATE,
} from "@/mocks/marketplace";

interface Props {
  open: boolean;
  onClose: () => void;
  onSubmit: (data: CreateListingData) => void;
}

export interface CreateListingData {
  title: string;
  description: string;
  price: number;
  category: ListingCategory;
  condition: ListingCondition;
  brand: string;
  model: string;
  voltage: string;
  wattage?: number;
  capacity_ah?: number;
  year_purchased?: number;
  handover_suburb: string;
  handover_state: string;
  shipping_options: string[];
  origin_story: string;
  photos: string[];
}

const CATEGORIES: ListingCategory[] = [
  "solar_panels",
  "charge_controllers",
  "inverters",
  "dc_dc_chargers",
  "batteries",
  "monitoring",
  "wiring",
  "mounting",
  "water_systems",
  "appliances",
  "tools",
  "complete_systems",
  "accessories",
];

const CONDITIONS: ListingCondition[] = [
  "new_in_box",
  "installed_working",
  "tested_working",
  "untested",
  "for_parts",
];

const ORIGIN_STORIES = [
  "From my build",
  "Bought for project, never used",
  "Selling for a friend",
  "Parting out a system",
];

const SHIPPING_OPTIONS = [
  { id: "local_pickup", label: "Local pickup" },
  { id: "post", label: "Happy to post" },
  { id: "deliver", label: "Will deliver locally" },
];

export default function CreateListingModal({ open, onClose, onSubmit }: Props) {
  const [step, setStep] = useState(1);
  const [data, setData] = useState<Partial<CreateListingData>>({
    handover_suburb: MOCK_BUYER_SUBURB,
    handover_state: MOCK_BUYER_STATE,
    shipping_options: ["local_pickup"],
    origin_story: "From my build",
    photos: [],
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  if (!open) return null;

  const update = (field: keyof CreateListingData, value: unknown) => {
    setData((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => {
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const validateStep = () => {
    const e: Record<string, string> = {};
    if (step === 1) {
      if (!data.title?.trim()) e.title = "Title is required";
      if (!data.description?.trim()) e.description = "Description is required";
      if (!data.price || data.price <= 0) e.price = "Price must be greater than 0";
      if (!data.category) e.category = "Category is required";
      if (!data.condition) e.condition = "Condition is required";
    }
    if (step === 2) {
      if (!data.brand?.trim()) e.brand = "Brand is required";
      if (!data.model?.trim()) e.model = "Model is required";
      if (!data.voltage?.trim()) e.voltage = "Voltage is required";
    }
    if (step === 3) {
      if (!data.handover_suburb?.trim()) e.handover_suburb = "Handover suburb is required";
      if (!data.handover_state?.trim()) e.handover_state = "State is required";
      if (!data.origin_story) e.origin_story = "Origin is required";
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleNext = () => {
    if (validateStep()) setStep((s) => Math.min(s + 1, 4));
  };

  const handleBack = () => setStep((s) => Math.max(s - 1, 1));

  const handleSubmit = () => {
    if (!validateStep()) return;
    if (!data.title || !data.price || !data.category || !data.condition) return;
    onSubmit(data as CreateListingData);
    setStep(1);
    setData({
      handover_suburb: MOCK_BUYER_SUBURB,
      handover_state: MOCK_BUYER_STATE,
      shipping_options: ["local_pickup"],
      origin_story: "From my build",
      photos: [],
    });
  };

  const toggleShipping = (id: string) => {
    const current = data.shipping_options ?? [];
    if (current.includes(id)) {
      update("shipping_options", current.filter((x) => x !== id));
    } else {
      update("shipping_options", [...current, id]);
    }
  };

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center px-4">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div
        className="relative w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl"
        style={{ background: "#fff", border: "1px solid #e0dbd0" }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b sticky top-0 z-10" style={{ background: "#fff", borderColor: "#f0ece4" }}>
          <div>
            <h2 className="text-base font-black" style={{ color: "var(--color-ink)" }}>List an Item</h2>
            <p className="text-[10px]" style={{ color: "#9aab9d" }}>Step {step} of 4</p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-lg transition-colors cursor-pointer"
            style={{ background: "#f0ece4", color: "#6b7c6e" }}
            aria-label="Close"
          >
            <i className="ri-close-line" />
          </button>
        </div>

        {/* Progress */}
        <div className="flex gap-1 px-5 pt-4">
          {[1, 2, 3, 4].map((s) => (
            <div
              key={s}
              className="h-1 flex-1 rounded-full transition-all"
              style={{
                background: s <= step ? "var(--color-learn)" : "#e0dbd0",
              }}
            />
          ))}
        </div>

        <div className="p-5">
          {/* Step 1: Basics */}
          {step === 1 && (
            <div className="flex flex-col gap-4">
              <div>
                <label className="text-xs font-bold mb-1.5 block" style={{ color: "var(--color-ink-muted)" }}>
                  Title <span className="text-[var(--color-danger)]">*</span>
                </label>
                <input
                  type="text"
                  value={data.title ?? ""}
                  onChange={(e) => update("title", e.target.value)}
                  placeholder="e.g. Victron SmartSolar MPPT 100/30"
                  className="w-full px-3 py-2.5 rounded-xl text-sm border outline-none"
                  style={{ borderColor: errors.title ? "var(--color-danger)" : "#e0dbd0", background: "#fff", color: "var(--color-ink)" }}
                />
                {errors.title && <p className="text-[10px] text-[var(--color-danger)] mt-1">{errors.title}</p>}
              </div>

              <div>
                <label className="text-xs font-bold mb-1.5 block" style={{ color: "var(--color-ink-muted)" }}>
                  Description <span className="text-[var(--color-danger)]">*</span>
                </label>
                <textarea
                  value={data.description ?? ""}
                  onChange={(e) => update("description", e.target.value)}
                  placeholder="Describe the item, its history, why you're selling..."
                  rows={4}
                  className="w-full px-3 py-2.5 rounded-xl text-sm border outline-none resize-none"
                  style={{ borderColor: errors.description ? "var(--color-danger)" : "#e0dbd0", background: "#fff", color: "var(--color-ink)" }}
                  maxLength={500}
                />
                <p className="text-[9px] text-right mt-1" style={{ color: "#9aab9d" }}>
                  {(data.description ?? "").length}/500
                </p>
                {errors.description && <p className="text-[10px] text-[var(--color-danger)] mt-1">{errors.description}</p>}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold mb-1.5 block" style={{ color: "var(--color-ink-muted)" }}>
                    Price (AUD) <span className="text-[var(--color-danger)]">*</span>
                  </label>
                  <input
                    type="number"
                    value={data.price ?? ""}
                    onChange={(e) => update("price", parseInt(e.target.value) || 0)}
                    placeholder="0"
                    className="w-full px-3 py-2.5 rounded-xl text-sm border outline-none"
                    style={{ borderColor: errors.price ? "var(--color-danger)" : "#e0dbd0", background: "#fff", color: "var(--color-ink)" }}
                  />
                  {errors.price && <p className="text-[10px] text-[var(--color-danger)] mt-1">{errors.price}</p>}
                </div>
                <div>
                  <label className="text-xs font-bold mb-1.5 block" style={{ color: "var(--color-ink-muted)" }}>
                    Year Purchased
                  </label>
                  <input
                    type="number"
                    value={data.year_purchased ?? ""}
                    onChange={(e) => update("year_purchased", parseInt(e.target.value) || undefined)}
                    placeholder="2024"
                    className="w-full px-3 py-2.5 rounded-xl text-sm border outline-none"
                    style={{ borderColor: "#e0dbd0", background: "#fff", color: "var(--color-ink)" }}
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold mb-1.5 block" style={{ color: "var(--color-ink-muted)" }}>
                  Category <span className="text-[var(--color-danger)]">*</span>
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {CATEGORIES.map((cat) => {
                    const isActive = data.category === cat;
                    return (
                      <button
                        key={cat}
                        onClick={() => update("category", cat)}
                        className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer text-left"
                        style={{
                          borderColor: isActive ? "var(--color-learn)" : "#e0dbd0",
                          background: isActive ? "var(--color-learn-08)" : "#fff",
                          color: isActive ? "var(--color-learn)" : "var(--color-ink)",
                        }}
                      >
                        <i className={`${CATEGORY_ICONS[cat]} text-xs`} />
                        {CATEGORY_LABELS[cat]}
                      </button>
                    );
                  })}
                </div>
                {errors.category && <p className="text-[10px] text-[var(--color-danger)] mt-1">{errors.category}</p>}
              </div>

              <div>
                <label className="text-xs font-bold mb-1.5 block" style={{ color: "var(--color-ink-muted)" }}>
                  Condition <span className="text-[var(--color-danger)]">*</span>
                </label>
                <div className="flex flex-col gap-2">
                  {CONDITIONS.map((cond) => {
                    const isActive = data.condition === cond;
                    return (
                      <button
                        key={cond}
                        onClick={() => update("condition", cond)}
                        className="flex items-start gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer text-left"
                        style={{
                          borderColor: isActive ? "var(--color-learn)" : "#e0dbd0",
                          background: isActive ? "var(--color-learn-08)" : "#fff",
                          color: isActive ? "var(--color-learn)" : "var(--color-ink)",
                        }}
                      >
                        <div className="mt-0.5 w-4 h-4 rounded-full border flex items-center justify-center flex-shrink-0" style={{ borderColor: isActive ? "var(--color-learn)" : "#c8c0b0" }}>
                          {isActive && <div className="w-2 h-2 rounded-full" style={{ background: "var(--color-learn)" }} />}
                        </div>
                        <div>
                          <p className="font-bold">{CONDITION_LABELS[cond]}</p>
                          <p className="text-[9px] font-normal mt-0.5" style={{ color: "#9aab9d" }}>{CONDITION_GRADES[cond]}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
                {errors.condition && <p className="text-[10px] text-[var(--color-danger)] mt-1">{errors.condition}</p>}
              </div>
            </div>
          )}

          {/* Step 2: Specs */}
          {step === 2 && (
            <div className="flex flex-col gap-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold mb-1.5 block" style={{ color: "var(--color-ink-muted)" }}>
                    Brand <span className="text-[var(--color-danger)]">*</span>
                  </label>
                  <input
                    type="text"
                    value={data.brand ?? ""}
                    onChange={(e) => update("brand", e.target.value)}
                    placeholder="e.g. Victron"
                    className="w-full px-3 py-2.5 rounded-xl text-sm border outline-none"
                    style={{ borderColor: errors.brand ? "var(--color-danger)" : "#e0dbd0", background: "#fff", color: "var(--color-ink)" }}
                  />
                  {errors.brand && <p className="text-[10px] text-[var(--color-danger)] mt-1">{errors.brand}</p>}
                </div>
                <div>
                  <label className="text-xs font-bold mb-1.5 block" style={{ color: "var(--color-ink-muted)" }}>
                    Model <span className="text-[var(--color-danger)]">*</span>
                  </label>
                  <input
                    type="text"
                    value={data.model ?? ""}
                    onChange={(e) => update("model", e.target.value)}
                    placeholder="e.g. SmartSolar 100/30"
                    className="w-full px-3 py-2.5 rounded-xl text-sm border outline-none"
                    style={{ borderColor: errors.model ? "var(--color-danger)" : "#e0dbd0", background: "#fff", color: "var(--color-ink)" }}
                  />
                  {errors.model && <p className="text-[10px] text-[var(--color-danger)] mt-1">{errors.model}</p>}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-bold mb-1.5 block" style={{ color: "var(--color-ink-muted)" }}>
                    Voltage <span className="text-[var(--color-danger)]">*</span>
                  </label>
                  <select
                    value={data.voltage ?? ""}
                    onChange={(e) => update("voltage", e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl text-sm border outline-none cursor-pointer"
                    style={{ borderColor: errors.voltage ? "var(--color-danger)" : "#e0dbd0", background: "#fff", color: "var(--color-ink)" }}
                  >
                    <option value="">Select</option>
                    <option value="12V">12V</option>
                    <option value="24V">24V</option>
                    <option value="48V">48V</option>
                    <option value="12V/24V">12V/24V</option>
                    <option value="12V/24V/48V">12V/24V/48V</option>
                    <option value="N/A">N/A</option>
                  </select>
                  {errors.voltage && <p className="text-[10px] text-[var(--color-danger)] mt-1">{errors.voltage}</p>}
                </div>
                <div>
                  <label className="text-xs font-bold mb-1.5 block" style={{ color: "var(--color-ink-muted)" }}>
                    Wattage
                  </label>
                  <input
                    type="number"
                    value={data.wattage ?? ""}
                    onChange={(e) => update("wattage", parseInt(e.target.value) || undefined)}
                    placeholder="W"
                    className="w-full px-3 py-2.5 rounded-xl text-sm border outline-none"
                    style={{ borderColor: "#e0dbd0", background: "#fff", color: "var(--color-ink)" }}
                  />
                </div>
                <div>
                  <label className="text-xs font-bold mb-1.5 block" style={{ color: "var(--color-ink-muted)" }}>
                    Capacity (Ah)
                  </label>
                  <input
                    type="number"
                    value={data.capacity_ah ?? ""}
                    onChange={(e) => update("capacity_ah", parseInt(e.target.value) || undefined)}
                    placeholder="Ah"
                    className="w-full px-3 py-2.5 rounded-xl text-sm border outline-none"
                    style={{ borderColor: "#e0dbd0", background: "#fff", color: "var(--color-ink)" }}
                  />
                </div>
              </div>
            </div>
          )}

          {/* Step 3: Location & Logistics */}
          {step === 3 && (
            <div className="flex flex-col gap-4">
              <div className="p-3 rounded-xl bg-[color-mix(in_srgb,var(--color-warning)_5%,transparent)] border border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]">
                <p className="text-[10px] leading-relaxed text-[var(--color-warning)]">
                  <strong>Handover location</strong> is where the buyer will physically collect the item.
                  This must be accurate — it's your dropshipping defence. Buyers can get directions to this location.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold mb-1.5 block" style={{ color: "var(--color-ink-muted)" }}>
                    Handover Suburb <span className="text-[var(--color-danger)]">*</span>
                  </label>
                  <input
                    type="text"
                    value={data.handover_suburb ?? ""}
                    onChange={(e) => update("handover_suburb", e.target.value)}
                    placeholder="e.g. Fremantle"
                    className="w-full px-3 py-2.5 rounded-xl text-sm border outline-none"
                    style={{ borderColor: errors.handover_suburb ? "var(--color-danger)" : "#e0dbd0", background: "#fff", color: "var(--color-ink)" }}
                  />
                  {errors.handover_suburb && <p className="text-[10px] text-[var(--color-danger)] mt-1">{errors.handover_suburb}</p>}
                </div>
                <div>
                  <label className="text-xs font-bold mb-1.5 block" style={{ color: "var(--color-ink-muted)" }}>
                    State <span className="text-[var(--color-danger)]">*</span>
                  </label>
                  <select
                    value={data.handover_state ?? ""}
                    onChange={(e) => update("handover_state", e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl text-sm border outline-none cursor-pointer"
                    style={{ borderColor: errors.handover_state ? "var(--color-danger)" : "#e0dbd0", background: "#fff", color: "var(--color-ink)" }}
                  >
                    <option value="">Select</option>
                    <option value="WA">WA</option>
                    <option value="SA">SA</option>
                    <option value="QLD">QLD</option>
                    <option value="NSW">NSW</option>
                    <option value="VIC">VIC</option>
                    <option value="TAS">TAS</option>
                    <option value="NT">NT</option>
                    <option value="ACT">ACT</option>
                  </select>
                  {errors.handover_state && <p className="text-[10px] text-[var(--color-danger)] mt-1">{errors.handover_state}</p>}
                </div>
              </div>

              <div>
                <label className="text-xs font-bold mb-1.5 block" style={{ color: "var(--color-ink-muted)" }}>
                  Where did this come from? <span className="text-[var(--color-danger)]">*</span>
                </label>
                <div className="flex flex-col gap-2">
                  {ORIGIN_STORIES.map((story) => {
                    const isActive = data.origin_story === story;
                    return (
                      <button
                        key={story}
                        onClick={() => update("origin_story", story)}
                        className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer text-left"
                        style={{
                          borderColor: isActive ? "var(--color-learn)" : "#e0dbd0",
                          background: isActive ? "var(--color-learn-08)" : "#fff",
                          color: isActive ? "var(--color-learn)" : "var(--color-ink)",
                        }}
                      >
                        <div className="w-4 h-4 rounded-full border flex items-center justify-center flex-shrink-0" style={{ borderColor: isActive ? "var(--color-learn)" : "#c8c0b0" }}>
                          {isActive && <div className="w-2 h-2 rounded-full" style={{ background: "var(--color-learn)" }} />}
                        </div>
                        {story}
                      </button>
                    );
                  })}
                </div>
                {errors.origin_story && <p className="text-[10px] text-[var(--color-danger)] mt-1">{errors.origin_story}</p>}
              </div>

              <div>
                <label className="text-xs font-bold mb-1.5 block" style={{ color: "var(--color-ink-muted)" }}>
                  Handover Options
                </label>
                <div className="flex flex-wrap gap-2">
                  {SHIPPING_OPTIONS.map((opt) => {
                    const isActive = (data.shipping_options ?? []).includes(opt.id);
                    return (
                      <button
                        key={opt.id}
                        onClick={() => toggleShipping(opt.id)}
                        className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer"
                        style={{
                          borderColor: isActive ? "var(--color-learn)" : "#e0dbd0",
                          background: isActive ? "var(--color-learn-08)" : "#fff",
                          color: isActive ? "var(--color-learn)" : "var(--color-ink)",
                        }}
                      >
                        <div className="w-4 h-4 rounded border flex items-center justify-center flex-shrink-0" style={{ borderColor: isActive ? "var(--color-learn)" : "#c8c0b0" }}>
                          {isActive && <i className="ri-check-line text-[8px]" style={{ color: "var(--color-learn)" }} />}
                        </div>
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Step 4: Photos & Review */}
          {step === 4 && (
            <div className="flex flex-col gap-4">
              <div className="p-3 rounded-xl bg-[var(--color-surface-muted)] border border-[var(--color-border)]">
                <p className="text-[10px] font-bold mb-2" style={{ color: "var(--color-ink-muted)" }}>Listing Preview</p>
                <div className="flex flex-col gap-1 text-xs" style={{ color: "var(--color-ink)" }}>
                  <p><strong>{data.title}</strong></p>
                  <p style={{ color: "#9aab9d" }}>${data.price} · {CATEGORY_LABELS[data.category!]} · {CONDITION_LABELS[data.condition!]}</p>
                  <p style={{ color: "#9aab9d" }}>{data.brand} {data.model} · {data.voltage}</p>
                  <p style={{ color: "#9aab9d" }}>Handover: {data.handover_suburb}, {data.handover_state}</p>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold mb-1.5 block" style={{ color: "var(--color-ink-muted)" }}>
                  Photos (at least 1 required)
                </label>
                <div className="flex flex-col gap-2">
                  <div className="flex items-center gap-2 p-3 rounded-xl border border-dashed" style={{ borderColor: "#e0dbd0", background: "#f8f6f1" }}>
                    <i className="ri-camera-line text-lg" style={{ color: "#a0b0a4" }} />
                    <div>
                      <p className="text-xs font-semibold" style={{ color: "var(--color-ink-muted)" }}>Upload photos</p>
                      <p className="text-[9px]" style={{ color: "#9aab9d" }}>Clear photos of the actual item. No stock photos.</p>
                    </div>
                  </div>
                  <p className="text-[9px]" style={{ color: "#9aab9d" }}>
                    <i className="ri-information-line mr-1" />
                    For batteries: include a close-up of the casing showing no swelling
                  </p>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-[color-mix(in_srgb,var(--color-warning)_5%,transparent)] border border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]">
                <p className="text-[10px] leading-relaxed text-[var(--color-warning)]">
                  <strong>Before you list:</strong> This listing will be visible to the community.
                  Be honest about condition. Accurate handover location is required.
                  Listings expire in 30 days and can be renewed.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Footer buttons */}
        <div className="flex items-center gap-3 px-5 py-4 border-t sticky bottom-0 z-10" style={{ background: "#fff", borderColor: "#f0ece4" }}>
          {step > 1 && (
            <button
              onClick={handleBack}
              className="px-4 py-2.5 rounded-xl text-xs font-bold border transition-all cursor-pointer whitespace-nowrap"
              style={{ borderColor: "#e0dbd0", color: "var(--color-ink)", background: "#fff" }}
            >
              Back
            </button>
          )}
          <div className="flex-1" />
          {step < 4 ? (
            <button
              onClick={handleNext}
              className="px-5 py-2.5 rounded-xl text-xs font-bold text-white transition-all cursor-pointer whitespace-nowrap"
              style={{ background: "var(--color-learn)" }}
            >
              Next
            </button>
          ) : (
            <button
              onClick={handleSubmit}
              className="px-5 py-2.5 rounded-xl text-xs font-bold text-white transition-all cursor-pointer whitespace-nowrap"
              style={{ background: "var(--color-learn)" }}
            >
              List Item
            </button>
          )}
        </div>
      </div>
    </div>
  );
}