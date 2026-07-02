/**
 * DataProvenanceBadge — Shows WHERE a calculation input came from.
 *
 * The wizard collects a ton of data. Some of it is real (ERA5 satellite, community
 * measured, user-entered). Some of it is assumed/defaulted. Users deserve to know
 * which is which — especially when they're making a $5000 battery purchase.
 *
 * Use this badge anywhere a number is displayed to tell users:
 *   - "ERA5 satellite"  → green → real data, high confidence
 *   - "Community measured" → green → real data, crowd-sourced
 *   - "You entered this" → teal → user input, accurate
 *   - "Rig-type default" → amber → assumed from rig category
 *   - "Assumed / hardcoded" → orange → generic fallback, can be improved
 *
 * Where the user can change the value, we also show a link/action hint.
 */

import { useState } from "react";
import { createPortal } from "react-dom";

export type ProvenanceSource =
  | "era5_satellite"       // ERA5 reanalysis climate data — high accuracy
  | "community_measured"   // Community-reported measurements
  | "user_entered"         // User explicitly typed/selected this
  | "rig_type_default"     // Derived from rig type (van/cabin/etc)
  | "region_average"       // Regional average from preset data
  | "wizard_computed"      // Computed from other wizard inputs
  | "assumed"              // Generic assumption / hardcoded fallback
  | "not_yet_collected";   // This info hasn't been gathered yet

export interface ProvenanceInfo {
  source: ProvenanceSource;
  /** The actual value being described */
  value: string;
  /** What this value is used for */
  usedFor: string;
  /** Where/how the user can change or improve this value */
  howToImprove?: string;
  /** Which wizard step collected this — for "you entered" sources */
  collectedAtStep?: string;
  /** Confidence level (0–1) — shown as a visual indicator */
  confidence?: number;
}

interface DataProvenanceBadgeProps {
  /** The provenance info for this specific data point */
  provenance: ProvenanceInfo;
  /** Whether to show the full tooltip panel on click */
  expandable?: boolean;
  /** Compact mode — just a colored dot, no text */
  compact?: boolean;
  /** Custom class names */
  className?: string;
}

const SOURCE_CONFIG: Record<ProvenanceSource, {
  icon: string;
  label: string;
  shortLabel: string;
  color: string;
  bgColor: string;
  borderColor: string;
  confidence: number;
  description: string;
}> = {
  era5_satellite: {
    icon: "ri-earth-line",
    label: "ERA5 satellite data",
    shortLabel: "Satellite",
    color: "var(--color-success)",
    bgColor: "color-mix(in srgb, var(--color-success) 8%, var(--color-surface))",
    borderColor: "color-mix(in srgb, var(--color-success) 25%, var(--color-border))",
    confidence: 0.92,
    description: "Real climate data from ERA5 reanalysis — 20+ years of satellite measurements averaged by month.",
  },
  community_measured: {
    icon: "ri-group-line",
    label: "Community measured",
    shortLabel: "Community",
    color: "var(--color-success)",
    bgColor: "color-mix(in srgb, var(--color-success) 8%, var(--color-surface))",
    borderColor: "color-mix(in srgb, var(--color-success) 25%, var(--color-border))",
    confidence: 0.85,
    description: "Measured and verified by real campers in your region. Community data often outperforms satellite for local conditions.",
  },
  user_entered: {
    icon: "ri-user-line",
    label: "You entered this",
    shortLabel: "You set this",
    color: "var(--color-learn)",
    bgColor: "color-mix(in srgb, var(--color-learn) 8%, var(--color-surface))",
    borderColor: "color-mix(in srgb, var(--color-learn) 25%, var(--color-border))",
    confidence: 0.95,
    description: "This comes directly from your input — it's as accurate as what you entered.",
  },
  rig_type_default: {
    icon: "ri-caravan-line",
    label: "Rig-type default",
    shortLabel: "Rig default",
    color: "var(--color-ink-muted)",
    bgColor: "color-mix(in srgb, var(--color-ink-muted) 8%, var(--color-surface))",
    borderColor: "color-mix(in srgb, var(--color-ink-muted) 25%, var(--color-border))",
    confidence: 0.65,
    description: "Derived from typical values for your rig type. Accurate for the category but may not match your specific setup.",
  },
  region_average: {
    icon: "ri-map-pin-line",
    label: "Regional average",
    shortLabel: "Region avg",
    color: "var(--color-connect)",
    bgColor: "color-mix(in srgb, var(--color-connect) 8%, var(--color-surface))",
    borderColor: "color-mix(in srgb, var(--color-connect) 25%, var(--color-border))",
    confidence: 0.70,
    description: "A preset average for your region. Good enough to get started, but ERA5 or community data is more accurate.",
  },
  wizard_computed: {
    icon: "ri-calculator-line",
    label: "Calculated from your inputs",
    shortLabel: "Calculated",
    color: "var(--color-connect)",
    bgColor: "color-mix(in srgb, var(--color-connect) 8%, var(--color-surface))",
    borderColor: "color-mix(in srgb, var(--color-connect) 25%, var(--color-border))",
    confidence: 0.80,
    description: "Computed from other data you've provided in this wizard. Accuracy depends on the quality of inputs.",
  },
  assumed: {
    icon: "ri-question-line",
    label: "Assumed (improve me)",
    shortLabel: "Assumed",
    color: "var(--color-ink-muted)",
    bgColor: "color-mix(in srgb, var(--color-ink-muted) 8%, var(--color-surface))",
    borderColor: "color-mix(in srgb, var(--color-ink-muted) 25%, var(--color-border))",
    confidence: 0.50,
    description: "A reasonable assumption but not based on your specific data. Improving this will improve accuracy.",
  },
  not_yet_collected: {
    icon: "ri-time-line",
    label: "Not yet collected",
    shortLabel: "Not set",
    color: "var(--color-ink-faint)",
    bgColor: "color-mix(in srgb, var(--color-ink-faint) 8%, var(--color-surface))",
    borderColor: "color-mix(in srgb, var(--color-ink-faint) 25%, var(--color-border))",
    confidence: 0.30,
    description: "This data hasn't been collected yet. We're using a fallback — refine it later for better accuracy.",
  },
};

export default function DataProvenanceBadge({
  provenance,
  expandable = true,
  compact = false,
  className = "",
}: DataProvenanceBadgeProps) {
  const [expanded, setExpanded] = useState(false);
  const config = SOURCE_CONFIG[provenance.source];
  const confidence = provenance.confidence ?? config.confidence;

  if (compact) {
    return (
      <span
        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-bold cursor-help ${className}`}
        style={{
          background: config.bgColor,
          color: config.color,
          border: `1px solid ${config.borderColor}`,
        }}
        title={`${config.label}: ${provenance.usedFor}`}
      >
        <i className={`${config.icon} text-[8px]`} />
        {config.shortLabel}
      </span>
    );
  }

  return (
    <div className={`relative ${className}`}>
      <button
        onClick={() => expandable && setExpanded((v) => !v)}
        className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg text-[10px] font-semibold transition-all ${expandable ? "cursor-pointer hover:opacity-80" : "cursor-default"}`}
        style={{
          background: config.bgColor,
          color: config.color,
          border: `1px solid ${config.borderColor}`,
        }}
      >
        <i className={`${config.icon} text-[9px]`} />
        {config.shortLabel}

        {/* Confidence bar */}
        <div
          className="flex items-center gap-0.5 ml-1"
          title={`${Math.round(confidence * 100)}% confidence`}
        >
          {[0, 0.25, 0.5, 0.75].map((threshold) => (
            <div
              key={threshold}
              className="w-1 h-2.5 rounded-sm"
              style={{
                background: confidence > threshold ? config.color : `${config.color}30`,
              }}
            />
          ))}
        </div>

        {expandable && (
          <i className={`${expanded ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} text-[9px] ml-0.5`} />
        )}
      </button>

      {expanded && expandable && createPortal(
        <>
          <div
            className="fixed inset-0 z-[9998]"
            style={{ background: "color-mix(in srgb, #000 30%, transparent)" }}
            onClick={() => setExpanded(false)}
          />
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center p-4 pointer-events-none"
          >
            <div
              className="w-full max-w-sm max-h-[80vh] overflow-y-auto rounded-xl p-3.5 space-y-2.5 pointer-events-auto"
              style={{
                background: "var(--color-card)",
                border: `1px solid ${config.borderColor}`,
                boxShadow: "0 20px 60px color-mix(in srgb, #000 30%, transparent)",
              }}
            >
              {/* Source header */}
              <div className="flex items-start gap-2.5">
                <div
                  className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0"
                  style={{ background: config.bgColor }}
                >
                  <i className={`${config.icon} text-xs`} style={{ color: config.color }} />
                </div>
                <div>
                  <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>
                    {config.label}
                  </p>
                  <p className="text-[10px] leading-relaxed mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
                    {config.description}
                  </p>
                </div>
              </div>

              {/* Value being described */}
              <div
                className="rounded-lg px-3 py-2"
                style={{
                  background: "var(--color-surface-alt)",
                  border: "1px solid var(--color-surface-border)",
                }}
              >
                <p className="text-[9px] font-bold uppercase tracking-wider mb-0.5" style={{ color: "var(--color-ink-faint)" }}>
                  Current value
                </p>
                <p className="text-sm font-black" style={{ color: config.color }}>
                  {provenance.value}
                </p>
                <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>
                  {provenance.usedFor}
                </p>
              </div>

              {/* Confidence bar */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>
                    Confidence
                  </span>
                  <span className="text-[9px] font-bold" style={{ color: config.color }}>
                    {Math.round(confidence * 100)}%
                  </span>
                </div>
                <div className="h-1.5 rounded-full overflow-hidden" style={{ background: "var(--color-surface-muted)" }}>
                  <div
                    className="h-full rounded-full transition-all"
                    style={{ width: `${confidence * 100}%`, background: config.color }}
                  />
                </div>
              </div>

              {/* Where it was collected */}
              {provenance.collectedAtStep && (
                <div className="flex items-start gap-2">
                  <i className="ri-map-pin-line text-[10px] mt-0.5 flex-shrink-0" style={{ color: "var(--color-ink-faint)" }} />
                  <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                    Collected at: <strong style={{ color: "var(--color-ink-muted)" }}>{provenance.collectedAtStep}</strong>
                  </p>
                </div>
              )}

              {/* How to improve */}
              {provenance.howToImprove && (
                <div
                  className="flex items-start gap-2 px-2.5 py-2 rounded-lg"
                  style={{
                    background: `color-mix(in srgb, ${config.color} 6%, var(--color-surface))`,
                    border: `1px solid ${config.borderColor}`,
                  }}
                >
                  <i className="ri-edit-line text-[10px] mt-0.5 flex-shrink-0" style={{ color: config.color }} />
                  <p className="text-[10px] leading-relaxed" style={{ color: config.color }}>
                    <strong>To improve: </strong>
                    {provenance.howToImprove}
                  </p>
                </div>
              )}

              {/* Close */}
              <button
                onClick={() => setExpanded(false)}
                className="w-full text-center text-[9px] font-semibold cursor-pointer py-1"
                style={{ color: "var(--color-ink-faint)" }}
              >
                Close
              </button>
            </div>
          </div>
        </>,
        document.body
      )}
    </div>
  );
}

/**
 * CalcDataSourceStrip — shows a row of provenance badges for a calculation.
 * Use this at the bottom of any panel that shows solar/battery numbers
 * to give users full transparency on what went into the math.
 */
export interface CalcDataSource {
  label: string;
  value: string;
  source: ProvenanceSource;
  usedFor?: string;
  howToImprove?: string;
  collectedAtStep?: string;
}

interface CalcDataSourceStripProps {
  sources: CalcDataSource[];
  title?: string;
  className?: string;
}

export function CalcDataSourceStrip({
  sources,
  title = "What's powering these numbers",
  className = "",
}: CalcDataSourceStripProps) {
  const [expanded, setExpanded] = useState(false);

  // Count sources that can be improved — assumed or not yet collected
  const assumedCount = sources.filter((s) => s.source === "assumed" || s.source === "not_yet_collected").length;
  const allGood = assumedCount === 0;

  // Neutral/positive theme colors — assumed defaults are SAFE baselines, not warnings
  const statusColor = allGood ? "var(--color-success)" : "var(--color-ink-muted)";
  const statusIcon = allGood ? "ri-check-double-line" : "ri-information-line";
  const statusLabel = allGood
    ? "All inputs are from real data"
    : `${assumedCount} smart default${assumedCount !== 1 ? "s" : ""} — refine for better accuracy`;

  return (
    <div
      className={`rounded-xl overflow-hidden ${className}`}
      style={{
        background: "var(--color-surface-alt)",
        border: "1px solid var(--color-border)",
      }}
    >
      <button
        onClick={() => setExpanded((v) => !v)}
        className="w-full flex items-center gap-2.5 px-3 py-2.5 cursor-pointer hover:opacity-80 transition-all text-left"
      >
        <div
          className="w-6 h-6 flex items-center justify-center rounded-md flex-shrink-0"
          style={{ background: `color-mix(in srgb, ${statusColor} 12%, var(--color-surface))` }}
        >
          <i className={`${statusIcon} text-[10px]`} style={{ color: statusColor }} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-[10px] font-bold" style={{ color: "var(--color-ink)" }}>{title}</p>
          <p className="text-[9px]" style={{ color: statusColor }}>{statusLabel}</p>
        </div>
        <i
          className={`${expanded ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} text-sm flex-shrink-0`}
          style={{ color: "var(--color-ink-faint)" }}
        />
      </button>

      {expanded && (
        <div className="px-3 pb-3 space-y-1.5" style={{ borderTop: "1px solid var(--color-border)" }}>
          <p className="text-[9px] pt-2 pb-1" style={{ color: "var(--color-ink-faint)" }}>
            Click any badge to learn more and find out how to improve accuracy.
          </p>
          {sources.map((src, i) => {
            const config = SOURCE_CONFIG[src.source];
            return (
              <div
                key={i}
                className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg"
                style={{
                  background: "var(--color-card)",
                  border: "1px solid var(--color-border)",
                }}
              >
                <div className="flex-1 min-w-0">
                  <p className="text-[10px] font-semibold" style={{ color: "var(--color-ink)" }}>
                    {src.label}
                  </p>
                  <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
                    {src.value}
                  </p>
                  {src.howToImprove && src.source === "assumed" && (
                    <p className="text-[9px] mt-0.5" style={{ color: config.color }}>
                      <i className="ri-edit-line mr-0.5" />{src.howToImprove}
                    </p>
                  )}
                </div>
                <DataProvenanceBadge
                  provenance={{
                    source: src.source,
                    value: src.value,
                    usedFor: src.usedFor ?? src.label,
                    howToImprove: src.howToImprove,
                    collectedAtStep: src.collectedAtStep,
                  }}
                  compact={false}
                  expandable={true}
                />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}