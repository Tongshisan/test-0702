import { useState } from "react";

/**
 * FeatureAccessTab — Live feature access matrix for the admin panel.
 *
 * This is the single source of truth for what each role can do.
 * It mirrors useFeatureAccess.ts exactly — when you add a new feature
 * to the hook, add a row here so the matrix stays in sync.
 *
 * HOW TO ADD A NEW FEATURE:
 * 1. Add the feature to useFeatureAccess.ts (the hook)
 * 2. Add a row to FEATURE_MATRIX below in the correct category
 * 3. The admin panel will automatically show it
 */

type RoleKey = "unauth" | "free" | "outfitter" | "convoy" | "installer";

type CellValue = boolean | string;

interface FeatureRow {
  label: string;
  description?: string;
  unauth: CellValue;
  free: CellValue;
  outfitter: CellValue;
  convoy: CellValue;
  installer: CellValue;
  /** Highlight this row as a key conversion trigger */
  conversionTrigger?: boolean;
}

interface FeatureCategory {
  name: string;
  icon: string;
  color: string;
  rows: FeatureRow[];
}

const FEATURE_MATRIX: FeatureCategory[] = [
  {
    name: "Always Open — No Sign-up Needed",
    icon: "ri-global-line",
    color: "#22c55e",
    rows: [
      { label: "Quick Calculators (cable, panel, battery, etc.)", unauth: true, free: true, outfitter: true, convoy: true, installer: true },
      { label: "Solar Forecast", unauth: true, free: true, outfitter: true, convoy: true, installer: true },
      { label: "Knowledge Base & Learn Hub", unauth: true, free: true, outfitter: true, convoy: true, installer: true },
      { label: "Browse Community Builds", unauth: true, free: true, outfitter: true, convoy: true, installer: true },
      { label: "Browse Community Q&A (read only)", unauth: true, free: true, outfitter: true, convoy: true, installer: true },
      { label: "Trip Mode", description: "Sample data for unauth/free — great top-of-funnel hook", unauth: true, free: true, outfitter: true, convoy: true, installer: true },
    ],
  },
  {
    name: "Sample Build — Open to All",
    icon: "ri-eye-line",
    color: "#38bdf8",
    rows: [
      { label: "View Sample Build (read-only)", unauth: true, free: true, outfitter: true, convoy: true, installer: true },
      { label: "Edit Sample Build", unauth: true, free: true, outfitter: true, convoy: true, installer: true },
      { label: "Sample Health Score", unauth: true, free: true, outfitter: true, convoy: true, installer: true },
      { label: "Sample Wire Diagram", unauth: true, free: true, outfitter: true, convoy: true, installer: true },
      { label: "Sample PDF Export", unauth: true, free: true, outfitter: true, convoy: true, installer: true },
      { label: "Generic Wizard from Sample", unauth: true, free: true, outfitter: true, convoy: true, installer: true },
      { label: "Save Quote from Sample", description: "Key conversion trigger → sign up CTA", unauth: "❌ Sign up", free: "❌ Upgrade", outfitter: true, convoy: true, installer: true, conversionTrigger: true },
      { label: "Add Journal Entry (sample)", description: "Key conversion trigger → sign up CTA", unauth: "❌ Sign up", free: "❌ Upgrade", outfitter: true, convoy: true, installer: true, conversionTrigger: true },
    ],
  },
  {
    name: "Own Builds",
    icon: "ri-stack-line",
    color: "#f97316",
    rows: [
      { label: "Create Own Build", description: "Conversion trigger for unauth", unauth: "❌ Sign up", free: "1 build", outfitter: "3 builds", convoy: "10 builds", installer: "Unlimited", conversionTrigger: true },
      { label: "Add Loads (own build)", unauth: "❌ Sign up", free: "Max 5", outfitter: "Unlimited", convoy: "Unlimited", installer: "Unlimited", conversionTrigger: true },
      { label: "Location Profiles", unauth: "❌ Sign up", free: "1", outfitter: "Unlimited", convoy: "Unlimited", installer: "Unlimited" },
      { label: "Component Wizard (own build)", unauth: "❌ Sign up", free: "Generic only", outfitter: "Branded + prices", convoy: "Branded + prices", installer: "Trade pricing", conversionTrigger: true },
      { label: "Wire Diagram (own build)", unauth: "❌ Sign up", free: "Generic only", outfitter: true, convoy: true, installer: true },
      { label: "PDF Export (own build)", description: "Key Scout → Outfitter trigger", unauth: "❌ Sign up", free: "❌ Upgrade", outfitter: true, convoy: true, installer: true, conversionTrigger: true },
      { label: "System Health Score (own build)", unauth: "❌ Sign up", free: true, outfitter: true, convoy: true, installer: true },
    ],
  },
  {
    name: "Saving & Storage",
    icon: "ri-save-line",
    color: "#a78bfa",
    rows: [
      { label: "Save Quotes / Shopping Lists", description: "Key Scout → Outfitter trigger", unauth: "❌ Sign up", free: "❌ Upgrade", outfitter: true, convoy: true, installer: true, conversionTrigger: true },
      { label: "Build Journal", description: "Key Scout → Outfitter trigger", unauth: "❌ Sign up", free: "❌ Upgrade", outfitter: true, convoy: true, installer: true, conversionTrigger: true },
      { label: "Usage Tracker", unauth: "❌ Sign up", free: "❌ Upgrade", outfitter: true, convoy: true, installer: true },
      { label: "Upgrade Planner", unauth: "❌ Sign up", free: "❌ Upgrade", outfitter: true, convoy: true, installer: true },
    ],
  },
  {
    name: "Price Tracker",
    icon: "ri-price-tag-3-line",
    color: "#eab308",
    rows: [
      { label: "View Price Tracker", description: "Unauth/free see sample data only, clearly labelled", unauth: "Sample data", free: "Sample data", outfitter: "Real data", convoy: "Real data", installer: "Real data" },
      { label: "Submit Prices", description: "Key Scout → Outfitter trigger", unauth: "❌ Sign up", free: "❌ Upgrade", outfitter: true, convoy: true, installer: true, conversionTrigger: true },
    ],
  },
  {
    name: "Community",
    icon: "ri-group-line",
    color: "#f97316",
    rows: [
      { label: "Answer Questions", unauth: "❌ Sign up", free: true, outfitter: true, convoy: true, installer: true },
      { label: "Ask Questions", unauth: "❌ Sign up", free: "1 / month", outfitter: "1 / month", convoy: "Unlimited", installer: "Unlimited" },
      { label: "React & Vote", description: "Key Scout → Outfitter trigger", unauth: "❌ Sign up", free: "❌ Upgrade", outfitter: true, convoy: true, installer: true, conversionTrigger: true },
      { label: "Publish Own Build", description: "Key Outfitter → Convoy trigger", unauth: false, free: false, outfitter: "❌ Upgrade", convoy: true, installer: true, conversionTrigger: true },
      { label: "Share Build with Link", description: "Key Outfitter → Convoy trigger", unauth: false, free: false, outfitter: "❌ Upgrade", convoy: true, installer: true, conversionTrigger: true },
      { label: "Community Reputation & Leaderboard", unauth: false, free: false, outfitter: false, convoy: true, installer: true },
    ],
  },
  {
    name: "Installer (Coming Soon — No Pricing)",
    icon: "ri-briefcase-4-line",
    color: "#f59e0b",
    rows: [
      { label: "Client Management Dashboard", unauth: false, free: false, outfitter: false, convoy: false, installer: true },
      { label: "Multiple Team Members", unauth: false, free: false, outfitter: false, convoy: false, installer: true },
      { label: "Trade Pricing on Components", unauth: false, free: false, outfitter: false, convoy: false, installer: true },
      { label: "Branded PDF Exports", unauth: false, free: false, outfitter: false, convoy: false, installer: true },
      { label: "Invoice-ready Quote Exports", unauth: false, free: false, outfitter: false, convoy: false, installer: true },
      { label: "Multi-system Overview", unauth: false, free: false, outfitter: false, convoy: false, installer: true },
      { label: "Dedicated Installer Support", unauth: false, free: false, outfitter: false, convoy: false, installer: true },
    ],
  },
];

const ROLE_COLS: { key: RoleKey; label: string; color: string; icon: string }[] = [
  { key: "unauth",    label: "Unauth",    color: "text-white/30",  icon: "ri-user-forbid-line" },
  { key: "free",      label: "Scout",     color: "text-white/50",  icon: "ri-compass-3-line" },
  { key: "outfitter", label: "Outfitter", color: "text-[var(--color-success)]", icon: "ri-tools-line" },
  { key: "convoy",    label: "Convoy",    color: "text-[#f97316]", icon: "ri-group-line" },
  { key: "installer", label: "Installer", color: "text-[var(--color-warning)]", icon: "ri-briefcase-4-line" },
];

function Cell({ val, roleKey }: { val: CellValue; roleKey: RoleKey }) {
  const checkColor =
    roleKey === "installer" ? "text-[var(--color-warning)]" :
    roleKey === "convoy"    ? "text-[#f97316]" :
    roleKey === "outfitter" ? "text-[var(--color-success)]" :
    roleKey === "free"      ? "text-[var(--color-ink-muted)]" :
    "text-[var(--color-ink-faint)]";

  if (val === true) return (
    <div className="flex items-center justify-center">
      <div className="w-5 h-5 flex items-center justify-center">
        <i className={`ri-check-line text-sm ${checkColor}`} />
      </div>
    </div>
  );
  if (val === false) return (
    <div className="flex items-center justify-center">
      <div className="w-5 h-5 flex items-center justify-center">
        <i className="ri-subtract-line text-white/12 text-sm" />
      </div>
    </div>
  );
  // String value
  const isGate = String(val).startsWith("❌");
  return (
    <div className="flex items-center justify-center">
      <span className={`text-[10px] font-semibold text-center leading-tight px-1 ${isGate ? "text-[var(--color-danger)]/70" : "text-white/45"}`}>
        {String(val).replace("❌ ", "")}
      </span>
    </div>
  );
}

export default function FeatureAccessTab() {
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set(FEATURE_MATRIX.map((c) => c.name)));
  const [showOnlyTriggers, setShowOnlyTriggers] = useState(false);

  const toggleCategory = (name: string) => {
    setExpandedCategories((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  };

  const totalFeatures = FEATURE_MATRIX.reduce((s, c) => s + c.rows.length, 0);
  const triggerCount = FEATURE_MATRIX.reduce((s, c) => s + c.rows.filter((r) => r.conversionTrigger).length, 0);

  return (
    <div>
      {/* Header */}
      <div className="flex items-start justify-between gap-4 mb-5 flex-wrap">
        <div>
          <h2 className="text-lg font-bold text-white mb-1">Feature Access Matrix</h2>
          <p className="text-xs text-[var(--color-ink-muted)] leading-relaxed max-w-xl">
            Live reference for what each role can access. When you add a new feature to the platform, add it here too.
            Role changes in the Users tab take effect immediately — no deploy needed.
          </p>
        </div>
        <div className="flex items-center gap-3 flex-shrink-0">
          <div className="flex items-center gap-2 px-3 py-2 bg-white/[0.03] border border-[var(--color-border)] rounded-xl">
            <span className="text-xs text-[var(--color-ink-muted)]">{totalFeatures} features</span>
            <span className="text-white/15">·</span>
            <span className="text-xs text-[#f97316]">{triggerCount} conversion triggers</span>
          </div>
          <button
            onClick={() => setShowOnlyTriggers((v) => !v)}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer whitespace-nowrap ${showOnlyTriggers ? "bg-[#f97316]/15 border-[#f97316]/40 text-[#f97316]" : "border-[var(--color-border)] text-[var(--color-ink-muted)] hover:text-[var(--color-ink-muted)]"}`}
          >
            <i className="ri-flashlight-line text-xs" />
            {showOnlyTriggers ? "Show All" : "Triggers Only"}
          </button>
        </div>
      </div>

      {/* How to update notice */}
      <div className="flex items-start gap-3 bg-[color-mix(in_srgb,var(--color-warning)_8%,transparent)] border border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)] rounded-xl px-4 py-3 mb-5">
        <div className="w-5 h-5 flex items-center justify-center flex-shrink-0 mt-0.5">
          <i className="ri-code-line text-[var(--color-warning)] text-sm" />
        </div>
        <div>
          <p className="text-xs font-bold text-[var(--color-warning)] mb-0.5">Adding a new feature?</p>
          <p className="text-xs text-[color-mix(in_srgb,var(--color-warning)_60%,transparent)] leading-relaxed">
            1. Add the permission flag to <code className="bg-[color-mix(in_srgb,var(--color-warning)_15%,transparent)] px-1 rounded text-[var(--color-warning)]">src/hooks/useFeatureAccess.ts</code> &nbsp;
            2. Add a row to <code className="bg-[color-mix(in_srgb,var(--color-warning)_15%,transparent)] px-1 rounded text-[var(--color-warning)]">FeatureAccessTab.tsx</code> in the right category &nbsp;
            3. Use <code className="bg-[color-mix(in_srgb,var(--color-warning)_15%,transparent)] px-1 rounded text-[var(--color-warning)]">&lt;UpgradePrompt&gt;</code> in the page at the gate point.
            Role changes via the Users tab are instant — no code deploy needed.
          </p>
        </div>
      </div>

      {/* Conversion funnel summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6">
        {[
          { from: "Unauth", to: "Scout", color: "text-white/50", bg: "bg-[var(--color-surface-alt)] border-[var(--color-border)]", triggers: ["Save quote from sample", "Add journal entry", "Create own build", "Add loads", "Answer questions"] },
          { from: "Scout", to: "Outfitter", color: "text-[var(--color-success)]", bg: "bg-[color-mix(in_srgb,var(--color-success)_5%,transparent)]0/8 border-[color-mix(in_srgb,var(--color-success)_20%,transparent)]", triggers: ["Hit 5-load limit", "Want branded wizard results", "Want PDF export", "Submit prices", "React/vote in community"] },
          { from: "Outfitter", to: "Convoy", color: "text-[#f97316]", bg: "bg-[#f97316]/8 border-[#f97316]/20", triggers: ["Publish build to community", "Share build with link", "Unlimited Q&A questions", "Community reputation"] },
        ].map((funnel) => (
          <div key={funnel.from} className={`border rounded-xl p-4 ${funnel.bg}`}>
            <div className="flex items-center gap-2 mb-3">
              <span className="text-xs text-[var(--color-ink-muted)] font-semibold">{funnel.from}</span>
              <i className="ri-arrow-right-line text-[var(--color-ink-faint)] text-xs" />
              <span className={`text-xs font-bold ${funnel.color}`}>{funnel.to}</span>
            </div>
            <div className="flex flex-col gap-1.5">
              {funnel.triggers.map((t) => (
                <div key={t} className="flex items-center gap-2">
                  <div className="w-3 h-3 flex items-center justify-center flex-shrink-0">
                    <i className="ri-flashlight-line text-[9px] text-[#f97316]" />
                  </div>
                  <span className="text-[10px] text-white/50 leading-tight">{t}</span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Matrix table */}
      <div className="bg-[var(--color-surface-muted)] border border-[var(--color-border)] rounded-2xl overflow-hidden">
        {/* Column headers */}
        <div className="grid border-b border-[var(--color-border)] bg-[var(--color-surface-alt)]" style={{ gridTemplateColumns: "1fr repeat(5, 90px)" }}>
          <div className="px-5 py-3.5 text-xs font-bold text-white/25 uppercase tracking-wider">Feature</div>
          {ROLE_COLS.map((col) => (
            <div key={col.key} className="px-2 py-3.5 text-center">
              <div className="flex flex-col items-center gap-1">
                <div className="w-5 h-5 flex items-center justify-center">
                  <i className={`${col.icon} text-sm ${col.color}`} />
                </div>
                <span className={`text-[10px] font-black uppercase tracking-wider ${col.color}`}>{col.label}</span>
              </div>
            </div>
          ))}
        </div>

        {FEATURE_MATRIX.map((category) => {
          const isExpanded = expandedCategories.has(category.name);
          const visibleRows = showOnlyTriggers ? category.rows.filter((r) => r.conversionTrigger) : category.rows;
          if (showOnlyTriggers && visibleRows.length === 0) return null;

          return (
            <div key={category.name}>
              {/* Category header */}
              <button
                onClick={() => toggleCategory(category.name)}
                className="w-full grid border-b border-white/6 bg-white/[0.025] hover:bg-white/[0.04] transition-colors cursor-pointer"
                style={{ gridTemplateColumns: "1fr repeat(5, 90px)" }}
              >
                <div className="px-5 py-2.5 flex items-center gap-2.5 col-span-6">
                  <div className="w-5 h-5 flex items-center justify-center flex-shrink-0">
                    <i className={`${category.icon} text-sm`} style={{ color: category.color }} />
                  </div>
                  <span className="text-[10px] font-black uppercase tracking-widest text-white/50">{category.name}</span>
                  <span className="text-[9px] text-[var(--color-ink-faint)] ml-1">({visibleRows.length} feature{visibleRows.length !== 1 ? "s" : ""})</span>
                  <i className={`${isExpanded ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} text-[var(--color-ink-faint)] text-sm ml-auto`} />
                </div>
              </button>

              {/* Feature rows */}
              {isExpanded && visibleRows.map((row, i) => (
                <div
                  key={row.label}
                  className={`grid border-b border-white/5 last:border-0 ${i % 2 === 0 ? "bg-transparent" : "bg-white/[0.012]"} ${row.conversionTrigger ? "border-l-2" : ""}`}
                  style={{
                    gridTemplateColumns: "1fr repeat(5, 90px)",
                    borderLeftColor: row.conversionTrigger ? "#f97316" : undefined,
                  }}
                >
                  <div className="px-5 py-3 flex flex-col justify-center">
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-[var(--color-ink-muted)]">{row.label}</span>
                      {row.conversionTrigger && (
                        <span className="text-[8px] font-black px-1.5 py-0.5 rounded-full bg-[#f97316]/15 text-[#f97316] border border-[#f97316]/25 whitespace-nowrap flex-shrink-0">
                          TRIGGER
                        </span>
                      )}
                    </div>
                    {row.description && (
                      <p className="text-[10px] text-white/25 mt-0.5 leading-tight">{row.description}</p>
                    )}
                  </div>
                  {ROLE_COLS.map((col) => (
                    <div key={col.key} className="px-2 py-3 flex items-center justify-center">
                      <Cell val={row[col.key]} roleKey={col.key} />
                    </div>
                  ))}
                </div>
              ))}
            </div>
          );
        })}
      </div>

      {/* Footer note */}
      <div className="mt-4 flex items-start gap-2 text-[10px] text-white/25">
        <i className="ri-information-line text-xs flex-shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          Orange left border = conversion trigger (the moment a user hits a gate and sees an upgrade CTA).
          Role changes via the Users tab write directly to <code className="bg-white/8 px-1 rounded">profiles.role</code> in Supabase and take effect on next page load — no deploy needed.
          To add a new feature gate, update <code className="bg-white/8 px-1 rounded">useFeatureAccess.ts</code> + this file + add <code className="bg-white/8 px-1 rounded">&lt;UpgradePrompt&gt;</code> in the relevant page.
        </p>
      </div>
    </div>
  );
}
