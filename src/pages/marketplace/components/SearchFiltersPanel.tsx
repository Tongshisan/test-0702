import { useState, useEffect } from "react";
import { type ListingCondition, type ListingCategory, CONDITION_LABELS, CATEGORY_LABELS } from "@/mocks/marketplace";
import { supabase } from "@/lib/supabase";
import { useBrandPreferences } from "@/hooks/useBrandPreferences";

export interface SearchFilters {
  priceMin: string;
  priceMax: string;
  conditions: ListingCondition[];
  voltage: string;
  brand: string;
  sortBy: "distance" | "price_asc" | "price_desc" | "newest" | "most_interested";
  compatibleOnly: boolean;
}

interface Props {
  filters: SearchFilters;
  onChange: (f: SearchFilters) => void;
  buyerVoltage?: string;
  regionCode?: string;
}

const CONDITIONS: ListingCondition[] = ["new_in_box", "installed_working", "tested_working", "untested", "for_parts"];
const VOLTAGES = ["12V", "24V", "48V", "12V/24V", "12V/24V/48V"];
const SORT_OPTIONS: { id: SearchFilters["sortBy"]; label: string }[] = [
  { id: "distance", label: "Closest first" },
  { id: "price_asc", label: "Price: low to high" },
  { id: "price_desc", label: "Price: high to low" },
  { id: "newest", label: "Newest first" },
  { id: "most_interested", label: "Most interested" },
];

export default function SearchFiltersPanel({ filters, onChange, buyerVoltage, regionCode }: Props) {
  const update = (partial: Partial<SearchFilters>) => onChange({ ...filters, ...partial });
  const { preferredBrands } = useBrandPreferences();

  const [dynamicBrands, setDynamicBrands] = useState<string[]>([]);

  useEffect(() => {
    supabase
      .from("brands")
      .select("name, regions")
      .eq("is_active", true)
      .order("name", { ascending: true })
      .then(({ data }) => {
        if (!data) return;
        const filtered = data
          .filter((b: { name: string; regions: string[] | null }) => {
            if (!regionCode) return true;
            if (!b.regions || b.regions.length === 0) return true;
            return b.regions.includes(regionCode);
          })
          .map((b: { name: string }) => b.name);
        setDynamicBrands(filtered);
      })
      .catch(() => setDynamicBrands([]));
  }, [regionCode]);

  // Preferred brands first, then rest
  const brandList = [
    ...preferredBrands,
    ...dynamicBrands.filter((b) => !preferredBrands.includes(b)),
  ];

  const toggleCondition = (c: ListingCondition) => {
    const next = filters.conditions.includes(c)
      ? filters.conditions.filter((x) => x !== c)
      : [...filters.conditions, c];
    update({ conditions: next });
  };

  const hasActiveFilters =
    filters.priceMin || filters.priceMax || filters.conditions.length > 0 ||
    filters.voltage || filters.brand || filters.compatibleOnly;

  return (
    <div className="rounded-xl border p-4 flex flex-col gap-4" style={{ background: "#fff", borderColor: "#e0dbd0" }}>
      <div className="flex items-center justify-between">
        <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: "#a0b0a4" }}>Filters & Sort</p>
        {hasActiveFilters && (
          <button
            onClick={() => onChange({ priceMin: "", priceMax: "", conditions: [], voltage: "", brand: "", sortBy: "distance", compatibleOnly: false })}
            className="text-[9px] font-bold cursor-pointer whitespace-nowrap"
            style={{ color: "var(--color-learn)" }}
          >
            Clear all
          </button>
        )}
      </div>

      {/* Sort */}
      <div>
        <p className="text-[9px] font-bold uppercase tracking-wider mb-1.5" style={{ color: "#a0b0a4" }}>Sort by</p>
        <select
          value={filters.sortBy}
          onChange={(e) => update({ sortBy: e.target.value as SearchFilters["sortBy"] })}
          className="w-full px-3 py-2 rounded-xl text-xs border outline-none cursor-pointer"
          style={{ borderColor: "#e0dbd0", background: "#fff", color: "var(--color-ink)" }}
        >
          {SORT_OPTIONS.map((o) => (
            <option key={o.id} value={o.id}>{o.label}</option>
          ))}
        </select>
      </div>

      {/* Price range */}
      <div>
        <p className="text-[9px] font-bold uppercase tracking-wider mb-1.5" style={{ color: "#a0b0a4" }}>Price (AUD)</p>
        <div className="flex items-center gap-2">
          <input
            type="number"
            value={filters.priceMin}
            onChange={(e) => update({ priceMin: e.target.value })}
            placeholder="Min"
            className="flex-1 px-3 py-2 rounded-xl text-xs border outline-none"
            style={{ borderColor: "#e0dbd0", background: "#fff", color: "var(--color-ink)" }}
          />
          <span className="text-xs" style={{ color: "#9aab9d" }}>–</span>
          <input
            type="number"
            value={filters.priceMax}
            onChange={(e) => update({ priceMax: e.target.value })}
            placeholder="Max"
            className="flex-1 px-3 py-2 rounded-xl text-xs border outline-none"
            style={{ borderColor: "#e0dbd0", background: "#fff", color: "var(--color-ink)" }}
          />
        </div>
      </div>

      {/* Condition */}
      <div>
        <p className="text-[9px] font-bold uppercase tracking-wider mb-1.5" style={{ color: "#a0b0a4" }}>Condition</p>
        <div className="flex flex-col gap-1">
          {CONDITIONS.map((c) => {
            const isActive = filters.conditions.includes(c);
            return (
              <button
                key={c}
                onClick={() => toggleCondition(c)}
                className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[10px] font-semibold transition-all cursor-pointer text-left"
                style={{
                  background: isActive ? "var(--color-learn-08)" : "transparent",
                  color: isActive ? "var(--color-learn)" : "var(--color-ink)",
                }}
              >
                <div
                  className="w-3.5 h-3.5 rounded border flex items-center justify-center flex-shrink-0"
                  style={{ borderColor: isActive ? "var(--color-learn)" : "#c8c0b0", background: isActive ? "var(--color-learn)" : "#fff" }}
                >
                  {isActive && <i className="ri-check-line text-white text-[8px]" />}
                </div>
                {CONDITION_LABELS[c]}
              </button>
            );
          })}
        </div>
      </div>

      {/* Voltage */}
      <div>
        <p className="text-[9px] font-bold uppercase tracking-wider mb-1.5" style={{ color: "#a0b0a4" }}>Voltage</p>
        <div className="flex flex-wrap gap-1">
          {VOLTAGES.map((v) => {
            const isActive = filters.voltage === v;
            return (
              <button
                key={v}
                onClick={() => update({ voltage: isActive ? "" : v })}
                className="px-2.5 py-1 rounded-lg text-[10px] font-bold border transition-all cursor-pointer whitespace-nowrap"
                style={{
                  borderColor: isActive ? "var(--color-learn)" : "#e0dbd0",
                  background: isActive ? "var(--color-learn-08)" : "#fff",
                  color: isActive ? "var(--color-learn)" : "var(--color-ink)",
                }}
              >
                {v}
              </button>
            );
          })}
        </div>
      </div>

      {/* Brand — chip selector + text fallback */}
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "#a0b0a4" }}>Brand (components only)</p>
          {filters.brand && (
            <button onClick={() => update({ brand: "" })} className="text-[9px] font-bold cursor-pointer" style={{ color: "var(--color-learn)" }}>
              Clear
            </button>
          )}
        </div>
        {brandList.length > 0 && (
          <div className="flex flex-wrap gap-1 mb-2">
            {brandList.slice(0, 10).map((b) => {
              const active = filters.brand.toLowerCase() === b.toLowerCase();
              const isPref = preferredBrands.includes(b);
              return (
                <button
                  key={b}
                  onClick={() => update({ brand: active ? "" : b })}
                  className="flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[9px] font-semibold border cursor-pointer whitespace-nowrap transition-all"
                  style={{
                    background: active ? "var(--color-learn)" : isPref ? "rgba(45,106,79,0.06)" : "#fff",
                    borderColor: active ? "var(--color-learn)" : isPref ? "rgba(45,106,79,0.3)" : "#e0dbd0",
                    color: active ? "#fff" : isPref ? "var(--color-learn)" : "var(--color-ink-muted)",
                  }}
                >
                  {isPref && !active && <i className="ri-star-fill text-[7px]" />}
                  {b}
                </button>
              );
            })}
          </div>
        )}
        <input
          type="text"
          value={filters.brand}
          onChange={(e) => update({ brand: e.target.value })}
          placeholder="Or type a brand..."
          className="w-full px-3 py-2 rounded-xl text-xs border outline-none"
          style={{ borderColor: "#e0dbd0", background: "#fff", color: "var(--color-ink)" }}
        />
        <p className="text-[9px] mt-1" style={{ color: "#a0b0a4" }}>
          Brand filtering is for rig components (batteries, inverters, panels) — not appliances.
        </p>
      </div>

      {/* Compatible only toggle */}
      {buyerVoltage && (
        <button
          onClick={() => update({ compatibleOnly: !filters.compatibleOnly })}
          className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-bold border transition-all cursor-pointer text-left"
          style={{
            borderColor: filters.compatibleOnly ? "var(--color-learn)" : "#e0dbd0",
            background: filters.compatibleOnly ? "var(--color-learn-08)" : "#fff",
            color: filters.compatibleOnly ? "var(--color-learn)" : "var(--color-ink)",
          }}
        >
          <div
            className="w-4 h-4 rounded border flex items-center justify-center flex-shrink-0"
            style={{ borderColor: filters.compatibleOnly ? "var(--color-learn)" : "#c8c0b0", background: filters.compatibleOnly ? "var(--color-learn)" : "#fff" }}
          >
            {filters.compatibleOnly && <i className="ri-check-line text-white text-[9px]" />}
          </div>
          <span>Compatible with my {buyerVoltage} rig only</span>
        </button>
      )}
    </div>
  );
}