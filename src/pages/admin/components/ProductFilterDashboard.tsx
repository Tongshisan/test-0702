import { useState, useMemo, useCallback } from "react";
import { useToast } from "@/contexts/ToastContext";

export type ViewMode = "list" | "grid" | "compact" | "table";

export interface FilterState {
  search: string;
  category: string;
  status: string;
  tier: string;
  voltage: string;
  priceRange: string;
  capabilities: string[];
  panelType: string;
  needsLove: boolean;
}

export const EMPTY_FILTERS: FilterState = {
  search: "",
  category: "all",
  status: "all",
  tier: "all",
  voltage: "all",
  priceRange: "all",
  capabilities: [],
  panelType: "all",
  needsLove: false,
};

const CATEGORY_LABELS: Record<string, string> = {
  battery: "Battery",
  inverter: "Inverter",
  solar_panel: "Solar Panel",
  mppt_charger: "MPPT Charger",
  dc_dc_charger: "DC-DC Charger",
  alternator_charger: "Alternator Charger",
  monitoring: "Monitoring",
  accessory: "Accessory",
};

const TIER_LABELS: Record<string, string> = {
  premium: "Premium",
  mid: "Mid-Range",
  budget: "Budget",
};

const VOLTAGE_LABELS: Record<string, string> = {
  "12": "12V",
  "24": "24V",
  "48": "48V",
};

const PRICE_LABELS: Record<string, string> = {
  all: "All Prices",
  under200: "Under $200",
  "200to500": "$200 – $500",
  "500to1000": "$500 – $1,000",
  over1000: "$1,000+",
};

const PANEL_TYPE_LABELS: Record<string, string> = {
  Mono: "Mono",
  Poly: "Poly",
  Flexible: "Flexible",
  Bifacial: "Bifacial",
  PERC: "PERC",
  Portable: "Portable",
  Suitcase: "Suitcase",
  Folding: "Folding",
};

interface Product {
  id: string;
  brand: string;
  model_name: string;
  category: string;
  tier: string;
  price_aud: number | null;
  status: string;
  discontinued: boolean;
  voltage_v?: number | null;
  capacity_ah?: number | null;
  continuous_watts?: number | null;
  watt_peak_wp?: number | null;
  max_charge_current_a?: number | null;
  output_current_a?: number | null;
  capabilities?: string[];
  panel_type?: string | null;
}

interface HealthStats {
  average: string;
  needsLoveCount: number;
}

interface ProductFilterDashboardProps {
  products: Product[];
  filters: FilterState;
  onChange: (filters: FilterState) => void;
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  onAddProduct: () => void;
  resultCount: number;
  availableCapabilities: string[];
  onSortChange: (sort: string) => void;
  sortValue: string;
  healthStats?: HealthStats;
}

export default function ProductFilterDashboard({
  products,
  filters,
  onChange,
  viewMode,
  onViewModeChange,
  onAddProduct,
  resultCount,
  availableCapabilities,
  onSortChange,
  sortValue,
  healthStats,
}: ProductFilterDashboardProps) {
  const { showToast } = useToast();
  const [showFilters, setShowFilters] = useState(true);
  const [showSaved, setShowSaved] = useState(false);

  const accent = "var(--color-warning)";
  const border = "var(--color-border)";
  const borderColor = border;
  const text = "var(--color-ink)";
  const textMuted = "var(--color-ink-muted)";
  const textFaint = "var(--color-ink-faint)";
  const cardBg = "var(--color-card)";
  const sidebarBg = "var(--color-surface-muted)";

  const stats = useMemo(() => {
    const total = products.length;
    const pending = products.filter((p) => p.status === "pending").length;
    const approved = products.filter((p) => p.status === "approved").length;
    const discontinued = products.filter((p) => p.discontinued).length;
    const categories: Record<string, number> = {};
    const tiers: Record<string, number> = {};
    const voltages: Record<string, number> = {};
    for (const p of products) {
      categories[p.category] = (categories[p.category] || 0) + 1;
      tiers[p.tier] = (tiers[p.tier] || 0) + 1;
      if (p.voltage_v) {
        const v = String(p.voltage_v);
        voltages[v] = (voltages[v] || 0) + 1;
      }
    }
    return { total, pending, approved, discontinued, categories, tiers, voltages };
  }, [products]);

  const hasActiveFilters =
    filters.category !== "all" ||
    filters.status !== "all" ||
    filters.tier !== "all" ||
    filters.voltage !== "all" ||
    filters.priceRange !== "all" ||
    filters.capabilities.length > 0 ||
    filters.panelType !== "all" ||
    filters.search !== "" ||
    filters.needsLove;

  const update = useCallback(
    (patch: Partial<FilterState>) => {
      onChange({ ...filters, ...patch });
    },
    [filters, onChange],
  );

  const toggleCapability = useCallback(
    (cap: string) => {
      const next = filters.capabilities.includes(cap)
        ? filters.capabilities.filter((c) => c !== cap)
        : [...filters.capabilities, cap];
      update({ capabilities: next });
    },
    [filters.capabilities, update],
  );

  const clearAll = useCallback(() => {
    onChange(EMPTY_FILTERS);
    showToast("Filters cleared", "info");
  }, [onChange, showToast]);

  const saveFilterSet = useCallback(() => {
    const name = window.prompt("Name this filter set:");
    if (!name) return;
    const saved = JSON.parse(localStorage.getItem("admin_product_filters") || "[]");
    saved.push({ name, filters, createdAt: new Date().toISOString() });
    localStorage.setItem("admin_product_filters", JSON.stringify(saved.slice(-10)));
    showToast(`Saved filter "${name}"`, "success");
  }, [filters, showToast]);

  const savedFilters = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem("admin_product_filters") || "[]");
    } catch {
      return [];
    }
  }, [showSaved]);

  const loadSaved = useCallback((saved: { filters: FilterState }) => {
    onChange(saved.filters);
    setShowSaved(false);
  }, [onChange]);

  const chipBase =
    "flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer whitespace-nowrap border";

  const Pill = ({
    label,
    count,
    active,
    onClick,
    color,
    icon,
  }: {
    label: string;
    count: number;
    active: boolean;
    onClick: () => void;
    color: string;
    icon?: string;
  }) => (
    <button
      onClick={onClick}
      className={chipBase}
      style={
        active
          ? {
              backgroundColor: `${color}15`,
              borderColor: `${color}40`,
              color: color,
            }
          : {
              backgroundColor: sidebarBg,
              borderColor: border,
              color: textMuted,
            }
      }
    >
      {icon && <i className={`${icon} text-[10px]`} />}
      <span>{label}</span>
      <span
        className="text-[10px] font-bold px-1 py-0.5 rounded-full"
        style={
          active
            ? { backgroundColor: `${color}20`, color }
            : { backgroundColor: "#ffffff", color: textFaint }
        }
      >
        {count}
      </span>
    </button>
  );

  return (
    <div className="rounded-2xl border p-5 space-y-5" style={{ background: cardBg, borderColor: border }}>
      {/* Top bar: search, view toggle, add product */}
      <div className="flex items-center gap-3 flex-wrap">
        <button
          onClick={() => setShowFilters(!showFilters)}
          className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer border whitespace-nowrap"
          style={{
            borderColor: showFilters ? `${accent}40` : border,
            background: showFilters ? `${accent}08` : sidebarBg,
            color: showFilters ? accent : textMuted,
          }}
        >
          <i className={`${showFilters ? "ri-filter-fill" : "ri-filter-line"} text-sm`} />
          Filters
          {hasActiveFilters && (
            <span className="w-2 h-2 rounded-full" style={{ background: accent }} />
          )}
        </button>

        <div className="relative flex-1 min-w-[200px]">
          <div className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 flex items-center justify-center pointer-events-none">
            <i className="ri-search-line text-sm" style={{ color: textFaint }} />
          </div>
          <input
            type="text"
            value={filters.search}
            onChange={(e) => update({ search: e.target.value })}
            placeholder="Search brand, model, notes..."
            className="w-full border rounded-xl pl-9 pr-3 py-2 text-sm focus:outline-none transition-colors"
            style={{
              background: sidebarBg,
              borderColor: filters.search ? `${accent}40` : border,
              color: text,
            }}
          />
          {filters.search && (
            <button
              onClick={() => update({ search: "" })}
              className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 flex items-center justify-center cursor-pointer"
            >
              <i className="ri-close-line text-xs" style={{ color: textFaint }} />
            </button>
          )}
        </div>

        {/* Sort */}
        <select
          value={sortValue}
          onChange={(e) => onSortChange(e.target.value)}
          className="px-3 py-2 rounded-lg text-xs border cursor-pointer focus:outline-none"
          style={{ background: sidebarBg, borderColor, color: textMuted }}
        >
          <option value="brand_asc">Brand A-Z</option>
          <option value="brand_desc">Brand Z-A</option>
          <option value="price_asc">Price: Low to High</option>
          <option value="price_desc">Price: High to Low</option>
          <option value="newest">Created: Newest</option>
          <option value="oldest">Created: Oldest</option>
          <option value="pending_first">Status: Pending First</option>
        </select>

        {/* View toggle */}
        <div className="flex items-center rounded-lg border overflow-hidden" style={{ borderColor: border }}>
          {([
            { mode: "list" as ViewMode, icon: "ri-list-check" },
            { mode: "grid" as ViewMode, icon: "ri-grid-line" },
            { mode: "compact" as ViewMode, icon: "ri-align-left" },
            { mode: "table" as ViewMode, icon: "ri-table-line" },
          ]).map(({ mode, icon }) => (
            <button
              key={mode}
              onClick={() => onViewModeChange(mode)}
              className="w-8 h-8 flex items-center justify-center transition-all cursor-pointer"
              style={{
                background: viewMode === mode ? `${accent}15` : sidebarBg,
                color: viewMode === mode ? accent : textFaint,
              }}
              title={`${mode} view`}
            >
              <i className={`${icon} text-sm`} />
            </button>
          ))}
        </div>

        {/* Add product */}
        <button
          onClick={onAddProduct}
          className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-white transition-colors cursor-pointer whitespace-nowrap"
          style={{ background: accent }}
          onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.backgroundColor = "#ea580c"; }}
          onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.backgroundColor = accent; }}
        >
          <i className="ri-add-line" />
          Add Product
        </button>
      </div>

      {/* Status summary strip */}
      <div className="flex items-center gap-2 flex-wrap">
        <Pill
          label="All"
          count={stats.total}
          active={filters.status === "all" && filters.category === "all" && filters.tier === "all" && filters.needsLove === false && !hasActiveFilters}
          onClick={clearAll}
          color={text}
        />
        <Pill
          label="Pending"
          count={stats.pending}
          active={filters.status === "pending"}
          onClick={() => update({ status: filters.status === "pending" ? "all" : "pending" })}
          color="#f59e0b"
        />
        <Pill
          label="Approved"
          count={stats.approved}
          active={filters.status === "approved"}
          onClick={() => update({ status: filters.status === "approved" ? "all" : "approved" })}
          color="var(--color-success)"
        />
        <Pill
          label="Discontinued"
          count={stats.discontinued}
          active={filters.status === "discontinued"}
          onClick={() => update({ status: filters.status === "discontinued" ? "all" : "discontinued" })}
          color="#a0b0a4"
        />
        <div className="w-px h-5" style={{ background: border }} />
        {Object.entries(CATEGORY_LABELS).map(([key, label]) => (
          <Pill
            key={key}
            label={label}
            count={stats.categories[key] || 0}
            active={filters.category === key}
            onClick={() => update({ category: filters.category === key ? "all" : key })}
            color={accent}
          />
        ))}
        <div className="w-px h-5" style={{ background: border }} />
        {Object.entries(TIER_LABELS).map(([key, label]) => (
          <Pill
            key={key}
            label={label}
            count={stats.tiers[key] || 0}
            active={filters.tier === key}
            onClick={() => update({ tier: filters.tier === key ? "all" : key })}
            color={key === "premium" ? "var(--color-warning)" : key === "mid" ? "var(--color-success)" : "var(--color-info)"}
          />
        ))}
        <div className="w-px h-5" style={{ background: border }} />
        {Object.entries(VOLTAGE_LABELS).map(([key, label]) => (
          <Pill
            key={key}
            label={label}
            count={stats.voltages[key] || 0}
            active={filters.voltage === key}
            onClick={() => update({ voltage: filters.voltage === key ? "all" : key })}
            color="#8b5cf6"
          />
        ))}
        <div className="w-px h-5" style={{ background: border }} />
        {/* Health Score summary */}
        {healthStats && (
          <div
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border"
            style={{ background: sidebarBg, borderColor, color: textMuted }}
            title="Average health score across the catalog"
          >
            <i className="ri-heart-pulse-line text-[10px]" style={{ color: "var(--color-success)" }} />
            <span>Avg Health</span>
            <span className="text-[10px] font-bold px-1 py-0.5 rounded-full" style={{ background: "var(--color-card)", color: "var(--color-success)" }}>
              {healthStats.average}%
            </span>
          </div>
        )}
        {/* Needs Love filter */}
        {healthStats && healthStats.needsLoveCount > 0 && (
          <Pill
            label="Needs Love"
            count={healthStats.needsLoveCount}
            active={filters.needsLove}
            onClick={() => update({ needsLove: !filters.needsLove })}
            color="var(--color-danger)"
            icon="ri-heart-3-line"
          />
        )}
      </div>

      {/* Expanded filters */}
      {showFilters && (
        <div className="space-y-4 pt-2" style={{ borderTop: `1px solid ${border}` }}>
          {/* Price range */}
          <div className="space-y-2">
            <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: textFaint }}>
              Price Range
            </p>
            <div className="flex items-center gap-2 flex-wrap">
              {Object.entries(PRICE_LABELS).map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => update({ priceRange: filters.priceRange === key ? "all" : key })}
                  className={chipBase}
                  style={
                    filters.priceRange === key
                      ? { backgroundColor: `${accent}15`, borderColor: `${accent}40`, color: accent }
                      : { backgroundColor: sidebarBg, borderColor: border, color: textMuted }
                  }
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Panel type (only when solar category selected or all) */}
          {(filters.category === "all" || filters.category === "solar_panel") && (
            <div className="space-y-2">
              <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: textFaint }}>
                Panel Type
              </p>
              <div className="flex items-center gap-2 flex-wrap">
                {Object.entries(PANEL_TYPE_LABELS).map(([key, label]) => (
                  <button
                    key={key}
                    onClick={() => update({ panelType: filters.panelType === key ? "all" : key })}
                    className={chipBase}
                    style={
                      filters.panelType === key
                        ? { backgroundColor: `${accent}15`, borderColor: `${accent}40`, color: accent }
                        : { backgroundColor: sidebarBg, borderColor: border, color: textMuted }
                    }
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Capabilities */}
          {availableCapabilities.length > 0 && (
            <div className="space-y-2">
              <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: textFaint }}>
                Capabilities
              </p>
              <div className="flex items-center gap-2 flex-wrap">
                {availableCapabilities.slice(0, 12).map((cap) => (
                  <button
                    key={cap}
                    onClick={() => toggleCapability(cap)}
                    className={chipBase}
                    style={
                      filters.capabilities.includes(cap)
                        ? { backgroundColor: `${accent}15`, borderColor: `${accent}40`, color: accent }
                        : { backgroundColor: sidebarBg, borderColor: border, color: textMuted }
                    }
                  >
                    {filters.capabilities.includes(cap) && (
                      <i className="ri-check-line text-[10px]" />
                    )}
                    {cap}
                  </button>
                ))}
                {availableCapabilities.length > 12 && (
                  <span className="text-[10px]" style={{ color: textFaint }}>
                    +{availableCapabilities.length - 12} more
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Active filter chips + clear */}
          <div className="flex items-center gap-2 flex-wrap">
            {hasActiveFilters && (
              <button
                onClick={clearAll}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer border transition-all whitespace-nowrap"
                style={{
                  borderColor: "var(--color-danger-30)",
                  color: "var(--color-danger)",
                  background: "var(--color-danger-10)",
                }}
              >
                <i className="ri-close-line text-[10px]" />
                Clear all
              </button>
            )}
            <button
              onClick={() => setShowSaved(!showSaved)}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer border transition-all whitespace-nowrap"
              style={{ borderColor, color: textMuted, background: sidebarBg }}
            >
              <i className="ri-bookmark-line text-[10px]" />
              Saved Filters
            </button>
            {hasActiveFilters && (
              <button
                onClick={saveFilterSet}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer border transition-all whitespace-nowrap"
                style={{ borderColor, color: textMuted, background: sidebarBg }}
              >
                <i className="ri-save-line text-[10px]" />
                Save Current
              </button>
            )}
          </div>

          {/* Saved filters dropdown */}
          {showSaved && savedFilters.length > 0 && (
            <div className="rounded-lg border p-3 space-y-1" style={{ background: sidebarBg, borderColor }}>
              {savedFilters.map((saved: { name: string; createdAt: string; filters: FilterState }, i: number) => (
                <button
                  key={i}
                  onClick={() => loadSaved(saved)}
                  className="flex items-center justify-between w-full px-3 py-2 rounded-lg text-xs transition-all cursor-pointer"
                  style={{ color: textMuted }}
                  onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.backgroundColor = "#ffffff"; }}
                  onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.backgroundColor = "transparent"; }}
                >
                  <span>{saved.name}</span>
                  <span style={{ color: textFaint }}>
                    {new Date(saved.createdAt).toLocaleDateString()}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Results count */}
      <div className="flex items-center justify-between">
        <p className="text-xs" style={{ color: textMuted }}>
          Showing <strong style={{ color: text }}>{resultCount}</strong> of {stats.total} products
        </p>
        {hasActiveFilters && (
          <p className="text-xs" style={{ color: textFaint }}>
            {stats.total - resultCount} filtered out
          </p>
        )}
      </div>
    </div>
  );
}