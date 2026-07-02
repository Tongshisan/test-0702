/**
 * WattComponentCards — Renders AI-recommended components as actionable cards.
 *
 * Each card shows the component recommendation with specs, rationale, and
 * an "Add this" button that can be wired to the component picker flow.
 */

import { useState } from "react";

export interface ComponentRecommendation {
  category: string;
  brand: string;
  model: string;
  specs: string;
  qty: number;
  why: string;
  estimatedPrice: string;
  priority: "critical" | "important" | "recommended";
  capCategory?: "battery_storage" | "solar_generation" | "mppt_charging" | "ac_inversion" | "dc_dc_charging" | "monitoring" | "portable_power_station";
}

interface Props {
  recommendations: ComponentRecommendation[];
  summary: string;
  onAddComponent?: (rec: ComponentRecommendation) => void;
}

const CATEGORY_ICONS: Record<string, string> = {
  battery: "ri-battery-2-charge-line",
  solar_panel: "ri-sun-line",
  mppt_charger: "ri-cpu-line",
  inverter: "ri-flashlight-line",
  inverter_charger: "ri-plug-line",
  dc_dc_charger: "ri-car-line",
  monitoring: "ri-dashboard-line",
  power_hub: "ri-battery-charge-line",
};

const PRIORITY_META = {
  critical: { color: "var(--color-danger)", label: "Must have", icon: "ri-error-warning-line" },
  important: { color: "var(--color-warning)", label: "Important", icon: "ri-alert-line" },
  recommended: { color: "var(--color-learn)", label: "Nice to have", icon: "ri-thumb-up-line" },
};

const CATEGORY_COLORS: Record<string, string> = {
  battery: "var(--color-success)",
  solar_panel: "var(--color-warning)",
  mppt_charger: "var(--color-learn)",
  inverter: "var(--color-danger)",
  inverter_charger: "var(--color-danger)",
  dc_dc_charger: "var(--color-travel)",
  monitoring: "var(--color-learn)",
  power_hub: "var(--color-build)",
};

export default function WattComponentCards({ recommendations, summary, onAddComponent }: Props) {
  const [addedIds, setAddedIds] = useState<Set<number>>(new Set());

  if (!recommendations?.length) return null;

  const handleAdd = (rec: ComponentRecommendation, idx: number) => {
    setAddedIds((prev) => new Set([...prev, idx]));
    onAddComponent?.(rec);
  };

  const criticalCount = recommendations.filter((r) => r.priority === "critical").length;
  const importantCount = recommendations.filter((r) => r.priority === "important").length;

  return (
    <div className="my-3 flex flex-col gap-3">
      {/* ── Summary header ── */}
      <div className="rounded-xl p-3" style={{ background: "color-mix(in srgb, var(--color-build) 6%, var(--color-watt-surface))", border: "1px solid color-mix(in srgb, var(--color-build) 15%, var(--color-watt-border))" }}>
        <div className="flex items-center gap-2 mb-1">
          <i className="ri-sparkling-2-line text-xs" style={{ color: "var(--color-build)" }} />
          <span className="text-[10px] font-black uppercase tracking-wider" style={{ color: "var(--color-build)" }}>Watt's Build Plan</span>
        </div>
        <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{summary}</p>
        <div className="flex items-center gap-3 mt-2">
          {criticalCount > 0 && (
            <span className="text-[10px] font-bold" style={{ color: "var(--color-danger)" }}>
              <i className="ri-error-warning-line text-[9px] mr-0.5" />{criticalCount} must-have
            </span>
          )}
          {importantCount > 0 && (
            <span className="text-[10px] font-bold" style={{ color: "var(--color-warning)" }}>
              <i className="ri-alert-line text-[9px] mr-0.5" />{importantCount} important
            </span>
          )}
          <span className="text-[10px] font-bold" style={{ color: "var(--color-ink-faint)" }}>
            {recommendations.length} items total
          </span>
        </div>
      </div>

      {/* ── Component cards ── */}
      <div className="flex flex-col gap-2">
        {recommendations.map((rec, idx) => {
          const meta = PRIORITY_META[rec.priority];
          const catColor = CATEGORY_COLORS[rec.category] ?? "var(--color-learn)";
          const icon = CATEGORY_ICONS[rec.category] ?? "ri-box-3-line";
          const added = addedIds.has(idx);

          return (
            <div
              key={idx}
              className="rounded-xl border overflow-hidden"
              style={{
                background: "var(--color-watt-surface)",
                borderColor: added ? "color-mix(in srgb, var(--color-success) 30%, var(--color-watt-border))" : "var(--color-watt-border)",
                borderLeft: `3px solid ${meta.color}`,
                opacity: added ? 0.7 : 1,
              }}
            >
              <div className="flex items-start gap-3 p-3">
                {/* Icon */}
                <div
                  className="w-9 h-9 flex items-center justify-center rounded-lg flex-shrink-0"
                  style={{ background: `color-mix(in srgb, ${catColor} 12%, transparent)` }}
                >
                  <i className={`${icon} text-sm`} style={{ color: catColor }} />
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-xs font-extrabold" style={{ color: "var(--color-ink)" }}>
                      {rec.qty > 1 ? `${rec.qty}\u00d7 ` : ""}{rec.brand} {rec.model}
                    </p>
                    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: `color-mix(in srgb, ${meta.color} 10%, transparent)`, color: meta.color }}>
                      {meta.label}
                    </span>
                  </div>
                  <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>{rec.specs}</p>
                  <div className="flex items-start gap-1.5 mt-1.5 p-2 rounded-lg" style={{ background: "color-mix(in srgb, var(--color-warning) 5%, var(--color-watt-surface))" }}>
                    <i className="ri-lightbulb-line text-[9px] flex-shrink-0 mt-0.5" style={{ color: "var(--color-warning)" }} />
                    <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{rec.why}</p>
                  </div>
                  {rec.estimatedPrice && (
                    <p className="text-[9px] mt-1 font-semibold" style={{ color: "var(--color-ink-faint)" }}>
                      <i className="ri-money-dollar-circle-line text-[9px] mr-0.5" />
                      ~{rec.estimatedPrice}
                    </p>
                  )}
                </div>

                {/* Add button */}
                <button
                  onClick={() => handleAdd(rec, idx)}
                  disabled={added}
                  className="flex items-center gap-1 px-3 py-2 rounded-lg text-[10px] font-extrabold cursor-pointer whitespace-nowrap transition-all flex-shrink-0 disabled:opacity-50"
                  style={{
                    background: added ? "color-mix(in srgb, var(--color-success) 10%, transparent)" : catColor,
                    color: added ? "var(--color-success)" : "white",
                    border: added ? "1px solid color-mix(in srgb, var(--color-success) 25%, var(--color-watt-border))" : "none",
                  }}
                >
                  <i className={`${added ? "ri-check-line" : "ri-add-line"} text-[10px]`} />
                  {added ? "Added" : "Add"}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}