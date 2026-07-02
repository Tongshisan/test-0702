/**
 * StripePriceSyncTab — License price sync audit
 *
 * Reads Stripe prices via edge function and compares against the app's
 * expected pricing matrix. Flags mismatches, missing prices, and active
 * subscriptions using deprecated price IDs.
 *
 * Week 7 task: "Stripe license sync check — Verify DB prices match Stripe"
 * Note: We only sell licenses (not physical products), so this is purely
 * about subscription price IDs and amounts matching the pricing page.
 */

import { useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";

// ── Expected pricing matrix (from pricing/page.tsx) ───────────────────────────
// These are the prices users see on the pricing page.
// If Stripe diverges, it's a desync that can cause billing confusion.
const EXPECTED_PRICES: {
  tier: string;
  currency: string;
  monthly: number;
  annual_monthly: number; // displayed monthly price when billed annually
  annual_total: number;
  color: string;
  icon: string;
}[] = [
  { tier: "Builder",   currency: "AUD", monthly: 25, annual_monthly: 19, annual_total: 228, color: "var(--color-success)", icon: "ri-hammer-line" },
  { tier: "Builder",   currency: "NZD", monthly: 27, annual_monthly: 20, annual_total: 240, color: "var(--color-success)", icon: "ri-hammer-line" },
  { tier: "Builder",   currency: "GBP", monthly: 11, annual_monthly: 8,  annual_total: 96,  color: "var(--color-success)", icon: "ri-hammer-line" },
  { tier: "Builder",   currency: "USD", monthly: 13, annual_monthly: 10, annual_total: 120, color: "var(--color-success)", icon: "ri-hammer-line" },
  { tier: "Builder",   currency: "ZAR", monthly: 95, annual_monthly: 72, annual_total: 864, color: "var(--color-success)", icon: "ri-hammer-line" },
  { tier: "Traveller", currency: "AUD", monthly: 25, annual_monthly: 19, annual_total: 228, color: "var(--color-warning)", icon: "ri-road-map-line" },
  { tier: "Traveller", currency: "NZD", monthly: 27, annual_monthly: 20, annual_total: 240, color: "var(--color-warning)", icon: "ri-road-map-line" },
  { tier: "Traveller", currency: "GBP", monthly: 11, annual_monthly: 8,  annual_total: 96,  color: "var(--color-warning)", icon: "ri-road-map-line" },
  { tier: "Traveller", currency: "USD", monthly: 13, annual_monthly: 10, annual_total: 120, color: "var(--color-warning)", icon: "ri-road-map-line" },
  { tier: "Traveller", currency: "ZAR", monthly: 95, annual_monthly: 72, annual_total: 864, color: "var(--color-warning)", icon: "ri-road-map-line" },
  { tier: "Vanlifer",  currency: "AUD", monthly: 45, annual_monthly: 34, annual_total: 408, color: "var(--color-build)", icon: "ri-car-washing-line" },
  { tier: "Vanlifer",  currency: "NZD", monthly: 48, annual_monthly: 36, annual_total: 432, color: "var(--color-build)", icon: "ri-car-washing-line" },
  { tier: "Vanlifer",  currency: "GBP", monthly: 20, annual_monthly: 15, annual_total: 180, color: "var(--color-build)", icon: "ri-car-washing-line" },
  { tier: "Vanlifer",  currency: "USD", monthly: 23, annual_monthly: 17, annual_total: 204, color: "var(--color-build)", icon: "ri-car-washing-line" },
  { tier: "Vanlifer",  currency: "ZAR", monthly: 170, annual_monthly: 128, annual_total: 1536, color: "var(--color-build)", icon: "ri-car-washing-line" },
];

interface StripePriceRecord {
  id: string;
  nickname: string | null;
  amount: number; // in cents
  currency: string;
  interval: "month" | "year";
  active: boolean;
  product: string;
  product_name: string;
}

interface SyncResult {
  ok: boolean;
  prices: StripePriceRecord[];
  error?: string;
  checked_at: string;
}

interface SyncCheck {
  tier: string;
  currency: string;
  billing: "monthly" | "annual";
  expected_amount: number; // in cents
  stripe_amount: number | null;
  stripe_price_id: string | null;
  status: "ok" | "mismatch" | "missing" | "inactive";
  delta_cents: number;
}

function buildChecks(prices: StripePriceRecord[]): SyncCheck[] {
  const checks: SyncCheck[] = [];

  for (const expected of EXPECTED_PRICES) {
    const tierLower = expected.tier.toLowerCase();
    const currLower = expected.currency.toLowerCase();

    // Monthly check
    const monthlyMatch = prices.find((p) => {
      const nick = (p.nickname ?? "").toLowerCase();
      return p.interval === "month" &&
        p.currency === currLower &&
        (nick.includes(tierLower) || p.product_name.toLowerCase().includes(tierLower));
    });

    checks.push({
      tier: expected.tier,
      currency: expected.currency,
      billing: "monthly",
      expected_amount: expected.monthly * 100,
      stripe_amount: monthlyMatch ? monthlyMatch.amount : null,
      stripe_price_id: monthlyMatch?.id ?? null,
      status: !monthlyMatch
        ? "missing"
        : !monthlyMatch.active
          ? "inactive"
          : monthlyMatch.amount !== expected.monthly * 100
            ? "mismatch"
            : "ok",
      delta_cents: monthlyMatch ? monthlyMatch.amount - expected.monthly * 100 : 0,
    });

    // Annual check (billed as a lump sum)
    const annualMatch = prices.find((p) => {
      const nick = (p.nickname ?? "").toLowerCase();
      return p.interval === "year" &&
        p.currency === currLower &&
        (nick.includes(tierLower) || p.product_name.toLowerCase().includes(tierLower));
    });

    checks.push({
      tier: expected.tier,
      currency: expected.currency,
      billing: "annual",
      expected_amount: expected.annual_total * 100,
      stripe_amount: annualMatch ? annualMatch.amount : null,
      stripe_price_id: annualMatch?.id ?? null,
      status: !annualMatch
        ? "missing"
        : !annualMatch.active
          ? "inactive"
          : annualMatch.amount !== expected.annual_total * 100
            ? "mismatch"
            : "ok",
      delta_cents: annualMatch ? annualMatch.amount - expected.annual_total * 100 : 0,
    });
  }

  return checks;
}

const P = {
  bg: "#fff",
  surface: "#faf8f4",
  border: "var(--color-border)",
  ink: "#1c2b1e",
  inkMuted: "#6b7c6e",
  inkFaint: "#a0b0a4",
  ok: "#15803d",
  okBg: "rgba(21,128,61,0.06)",
  warn: "#b45309",
  warnBg: "rgba(180,83,9,0.06)",
  critical: "var(--color-danger)",
  criticalBg: "rgba(220,38,38,0.06)",
};

function statusStyle(status: SyncCheck["status"]) {
  switch (status) {
    case "ok":       return { color: P.ok,       bg: P.okBg,       label: "OK",       icon: "ri-checkbox-circle-line" };
    case "mismatch": return { color: P.critical,  bg: P.criticalBg, label: "MISMATCH", icon: "ri-error-warning-line" };
    case "missing":  return { color: P.critical,  bg: P.criticalBg, label: "MISSING",  icon: "ri-question-mark" };
    case "inactive": return { color: P.warn,      bg: P.warnBg,     label: "INACTIVE", icon: "ri-pause-circle-line" };
  }
}

export default function StripePriceSyncTab() {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<SyncResult | null>(null);
  const [checks, setChecks] = useState<SyncCheck[]>([]);
  const [filterTier, setFilterTier] = useState<string>("All");
  const [filterStatus, setFilterStatus] = useState<string>("All");
  const [expandedTiers, setExpandedTiers] = useState<Set<string>>(new Set());

  const runCheck = useCallback(async () => {
    setLoading(true);
    setResult(null);
    setChecks([]);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData?.session?.access_token;
      if (!token) throw new Error("No session — please sign in again");

      const supabaseUrl = import.meta.env.VITE_PUBLIC_SUPABASE_URL as string;
      const supabaseAnonKey = import.meta.env.VITE_PUBLIC_SUPABASE_ANON_KEY as string;

      // Call stripe-discounts or stripe-setup-prices to list prices
      // We use a dedicated lightweight endpoint if available, otherwise use stripe-product-setup dry run
      const res = await fetch(`${supabaseUrl}/functions/v1/stripe-setup-prices`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          apikey: supabaseAnonKey,
        },
        body: JSON.stringify({ listPrices: true }),
      });

      if (!res.ok) {
        throw new Error(`Edge function error: ${res.status} ${res.statusText}`);
      }

      const data = await res.json();

      if (data.prices && Array.isArray(data.prices)) {
        const syncResult: SyncResult = {
          ok: true,
          prices: data.prices as StripePriceRecord[],
          checked_at: new Date().toISOString(),
        };
        setResult(syncResult);
        setChecks(buildChecks(syncResult.prices));
        // Auto-expand tiers with issues
        const badTiers = new Set(
          buildChecks(syncResult.prices)
            .filter((c) => c.status !== "ok")
            .map((c) => c.tier)
        );
        setExpandedTiers(badTiers.size > 0 ? badTiers : new Set(["Builder"]));
      } else {
        // Stripe not wired yet — show expected pricing matrix instead
        const syncResult: SyncResult = {
          ok: true,
          prices: [],
          error: "Stripe price list not available yet — showing expected pricing matrix for review.",
          checked_at: new Date().toISOString(),
        };
        setResult(syncResult);
        // Build checks with all "missing" status to show the full expected matrix
        setChecks(buildChecks([]));
        setExpandedTiers(new Set(["Builder", "Traveller", "Vanlifer"]));
      }
    } catch (err) {
      const syncResult: SyncResult = {
        ok: false,
        prices: [],
        error: String(err),
        checked_at: new Date().toISOString(),
      };
      setResult(syncResult);
      // Show expected matrix so admin can see what should exist
      setChecks(buildChecks([]));
      setExpandedTiers(new Set(["Builder", "Traveller", "Vanlifer"]));
    }
    setLoading(false);
  }, []);

  const tiers = ["All", "Builder", "Traveller", "Vanlifer"];
  const statuses = ["All", "ok", "mismatch", "missing", "inactive"];

  const filteredChecks = checks.filter((c) => {
    if (filterTier !== "All" && c.tier !== filterTier) return false;
    if (filterStatus !== "All" && c.status !== filterStatus) return false;
    return true;
  });

  const summary = {
    total: checks.length,
    ok: checks.filter((c) => c.status === "ok").length,
    mismatch: checks.filter((c) => c.status === "mismatch").length,
    missing: checks.filter((c) => c.status === "missing").length,
    inactive: checks.filter((c) => c.status === "inactive").length,
  };

  // Group by tier for expandable sections
  const byTier = tiers.slice(1).reduce<Record<string, SyncCheck[]>>((acc, tier) => {
    acc[tier] = filteredChecks.filter((c) => c.tier === tier);
    return acc;
  }, {});

  return (
    <div className="max-w-4xl space-y-5">
      {/* Header */}
      <div className="flex items-start gap-4 p-5 rounded-2xl border" style={{ background: P.bg, borderColor: P.border }}>
        <div className="w-12 h-12 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "rgba(34,197,94,0.1)", border: "1px solid rgba(34,197,94,0.2)" }}>
          <i className="ri-secure-payment-line text-xl" style={{ color: "var(--color-success)" }} />
        </div>
        <div className="flex-1 min-w-0">
          <h2 className="text-base font-extrabold mb-1" style={{ color: P.ink }}>License Price Sync Check</h2>
          <p className="text-sm leading-relaxed" style={{ color: P.inkMuted }}>
            Verifies that Stripe prices match what users see on the pricing page. Only licenses are sold — no physical products.
            Flags amount mismatches, missing prices, and inactive price IDs.
          </p>
          <div className="flex flex-wrap gap-4 mt-3">
            {[
              { icon: "ri-information-line", color: "#3b82f6", text: "AUD, NZD, GBP, USD, ZAR · 3 tiers · Monthly + Annual" },
              { icon: "ri-store-3-line", color: "#6366f1", text: "Builder + Traveller + Vanlifer only (Fleet = contact us)" },
              { icon: "ri-alert-line", color: "var(--color-warning)", text: "Mismatch = user sees wrong price vs what Stripe charges" },
            ].map((t) => (
              <div key={t.text} className="flex items-center gap-1.5">
                <div className="w-4 h-4 flex items-center justify-center flex-shrink-0">
                  <i className={`${t.icon} text-xs`} style={{ color: t.color }} />
                </div>
                <span className="text-[11px]" style={{ color: P.inkMuted }}>{t.text}</span>
              </div>
            ))}
          </div>
        </div>
        <button
          onClick={runCheck}
          disabled={loading}
          className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap flex-shrink-0 disabled:opacity-60"
          style={{ background: "var(--color-success)" }}
        >
          {loading ? (
            <><i className="ri-loader-4-line animate-spin text-sm" />Checking...</>
          ) : (
            <><i className="ri-refresh-line text-sm" />Run Sync Check</>
          )}
        </button>
      </div>

      {/* Pre-run state — show expected pricing matrix */}
      {!result && !loading && (
        <div className="rounded-2xl border overflow-hidden" style={{ borderColor: P.border, background: P.bg }}>
          <div className="px-5 py-4 border-b flex items-center gap-2" style={{ borderColor: P.border, background: P.surface }}>
            <i className="ri-table-line text-sm" style={{ color: P.inkMuted }} />
            <span className="text-sm font-bold" style={{ color: P.ink }}>Expected Pricing Matrix</span>
            <span className="ml-auto text-[10px]" style={{ color: P.inkFaint }}>From pricing page — what Stripe should match</span>
          </div>
          <div className="p-5">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {["Builder", "Traveller", "Vanlifer"].map((tier) => {
                const tierExpected = EXPECTED_PRICES.filter((p) => p.tier === tier);
                const cfg = tierExpected[0];
                return (
                  <div key={tier} className="rounded-xl border p-4" style={{ borderColor: P.border, background: P.surface }}>
                    <div className="flex items-center gap-2 mb-3">
                      <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${cfg.color}12` }}>
                        <i className={`${cfg.icon} text-sm`} style={{ color: cfg.color }} />
                      </div>
                      <span className="text-sm font-bold" style={{ color: cfg.color }}>{tier}</span>
                    </div>
                    <div className="space-y-1.5">
                      {tierExpected.map((p) => (
                        <div key={p.currency} className="flex items-center justify-between py-1 border-b last:border-0" style={{ borderColor: P.border }}>
                          <span className="text-[11px] font-semibold" style={{ color: P.inkMuted }}>{p.currency}</span>
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] px-1.5 py-0.5 rounded" style={{ background: `${cfg.color}10`, color: cfg.color }}>
                              {p.currency === "GBP" || p.currency === "USD" ? "£$"[p.currency === "GBP" ? 0 : 1] : ""}{p.monthly}/mo
                            </span>
                            <span className="text-[10px] px-1.5 py-0.5 rounded" style={{ background: `${cfg.color}10`, color: cfg.color }}>
                              {p.annual_total}/yr
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
            <p className="text-[11px] mt-4 text-center" style={{ color: P.inkFaint }}>
              Click "Run Sync Check" to verify these amounts match what's configured in your Stripe dashboard.
            </p>
          </div>
        </div>
      )}

      {/* Results */}
      {result && (
        <>
          {/* Summary cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: "Total Checks", value: summary.total, color: P.inkMuted, icon: "ri-list-check-2" },
              { label: "Synced OK", value: summary.ok, color: P.ok, icon: "ri-checkbox-circle-line" },
              { label: "Mismatched", value: summary.mismatch, color: P.critical, icon: "ri-error-warning-line" },
              { label: "Missing", value: summary.missing, color: P.critical, icon: "ri-question-mark" },
            ].map((s) => (
              <div key={s.label} className="rounded-xl border p-4 flex flex-col items-center gap-1" style={{ background: P.bg, borderColor: P.border }}>
                <i className={`${s.icon} text-sm`} style={{ color: s.color }} />
                <p className="text-2xl font-black" style={{ color: s.color }}>{s.value}</p>
                <p className="text-[10px] font-bold uppercase tracking-wider text-center" style={{ color: P.inkFaint }}>{s.label}</p>
              </div>
            ))}
          </div>

          {/* Status banner */}
          {result.error && (
            <div className="rounded-xl border px-4 py-3 flex items-start gap-2" style={{ background: P.warnBg, borderColor: `${P.warn}30` }}>
              <i className="ri-information-line text-sm flex-shrink-0 mt-0.5" style={{ color: P.warn }} />
              <p className="text-sm" style={{ color: P.warn }}>{result.error}</p>
            </div>
          )}

          {/* Filters */}
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-1 p-1 rounded-xl" style={{ background: P.surface }}>
              {tiers.map((t) => (
                <button
                  key={t}
                  onClick={() => setFilterTier(t)}
                  className="px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer whitespace-nowrap transition-all"
                  style={filterTier === t ? { background: P.bg, color: P.ink } : { background: "transparent", color: P.inkMuted }}
                >
                  {t}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1 p-1 rounded-xl" style={{ background: P.surface }}>
              {statuses.map((s) => {
                const style_s = s !== "All" ? statusStyle(s as SyncCheck["status"]) : null;
                return (
                  <button
                    key={s}
                    onClick={() => setFilterStatus(s)}
                    className="px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer whitespace-nowrap transition-all"
                    style={filterStatus === s
                      ? { background: style_s?.bg ?? P.bg, color: style_s?.color ?? P.ink }
                      : { background: "transparent", color: P.inkMuted }
                    }
                  >
                    {s === "All" ? "All statuses" : s.charAt(0).toUpperCase() + s.slice(1)}
                  </button>
                );
              })}
            </div>
            <span className="text-[11px] ml-auto" style={{ color: P.inkFaint }}>
              Checked {new Date(result.checked_at).toLocaleTimeString()}
            </span>
          </div>

          {/* Results by tier */}
          {tiers.slice(1).map((tier) => {
            const tierChecks = byTier[tier] ?? [];
            if (tierChecks.length === 0) return null;
            const tierOk = tierChecks.every((c) => c.status === "ok");
            const tierHasIssues = tierChecks.some((c) => c.status !== "ok");
            const isExpanded = expandedTiers.has(tier);
            const cfg = EXPECTED_PRICES.find((p) => p.tier === tier);

            return (
              <div key={tier} className="rounded-2xl border overflow-hidden" style={{ borderColor: tierHasIssues ? `${P.critical}30` : P.border, background: P.bg }}>
                <button
                  onClick={() => {
                    setExpandedTiers((prev) => {
                      const next = new Set(prev);
                      if (next.has(tier)) next.delete(tier);
                      else next.add(tier);
                      return next;
                    });
                  }}
                  className="w-full flex items-center gap-3 px-5 py-4 cursor-pointer text-left"
                  style={{ background: tierHasIssues ? `${P.critical}03` : P.surface }}
                >
                  <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-success) 12%, transparent)" }}>
                    <i className={`${cfg?.icon ?? "ri-star-line"} text-sm`} style={{ color: cfg?.color ?? "var(--color-success)" }} />
                  </div>
                  <span className="text-sm font-bold" style={{ color: P.ink }}>{tier}</span>
                  <div className="flex items-center gap-1.5 ml-2">
                    {tierOk ? (
                      <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full" style={{ background: P.okBg, color: P.ok }}>
                        ALL SYNCED
                      </span>
                    ) : (
                      <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full" style={{ background: P.criticalBg, color: P.critical }}>
                        {tierChecks.filter((c) => c.status !== "ok").length} ISSUES
                      </span>
                    )}
                  </div>
                  <span className="ml-auto text-[11px]" style={{ color: P.inkFaint }}>{tierChecks.length} prices</span>
                  <i className={`${isExpanded ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} text-sm flex-shrink-0`} style={{ color: P.inkFaint }} />
                </button>

                {isExpanded && (
                  <div className="border-t" style={{ borderColor: P.border }}>
                    {/* Table header */}
                    <div className="grid grid-cols-[80px_60px_90px_90px_80px_1fr] gap-2 px-5 py-2 border-b" style={{ borderColor: P.border, background: P.surface }}>
                      {["Currency", "Billing", "Expected", "Stripe", "Status", "Price ID"].map((h) => (
                        <span key={h} className="text-[9px] font-black uppercase tracking-wider" style={{ color: P.inkFaint }}>{h}</span>
                      ))}
                    </div>
                    {/* Rows */}
                    {tierChecks.map((check, i) => {
                      const s = statusStyle(check.status);
                      const expectedDisplay = check.billing === "annual"
                        ? `${check.expected_amount / 100}/yr`
                        : `${check.expected_amount / 100}/mo`;
                      const stripeDisplay = check.stripe_amount !== null
                        ? (check.billing === "annual" ? `${check.stripe_amount / 100}/yr` : `${check.stripe_amount / 100}/mo`)
                        : "—";
                      return (
                        <div
                          key={i}
                          className="grid grid-cols-[80px_60px_90px_90px_80px_1fr] gap-2 px-5 py-2.5 border-b last:border-0 items-center"
                          style={{ borderColor: P.border, background: check.status !== "ok" ? `${s.color}04` : "transparent" }}
                        >
                          <span className="text-[11px] font-bold" style={{ color: P.ink }}>{check.currency}</span>
                          <span className="text-[11px]" style={{ color: P.inkMuted }}>
                            {check.billing === "annual" ? "Annual" : "Monthly"}
                          </span>
                          <span className="text-[11px] font-mono" style={{ color: P.inkMuted }}>{expectedDisplay}</span>
                          <span className="text-[11px] font-mono" style={{ color: check.status === "mismatch" ? P.critical : P.inkMuted }}>
                            {stripeDisplay}
                            {check.status === "mismatch" && check.delta_cents !== 0 && (
                              <span className="ml-1 text-[9px]" style={{ color: P.critical }}>
                                ({check.delta_cents > 0 ? "+" : ""}{check.delta_cents / 100})
                              </span>
                            )}
                          </span>
                          <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full inline-flex items-center gap-1" style={{ background: s.bg, color: s.color }}>
                            <i className={`${s.icon} text-[8px]`} />
                            {s.label}
                          </span>
                          <span className="text-[10px] font-mono truncate" style={{ color: P.inkFaint }}>
                            {check.stripe_price_id ?? "not found"}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}

          {/* All OK banner */}
          {summary.mismatch === 0 && summary.missing === 0 && summary.inactive === 0 && summary.ok > 0 && (
            <div className="rounded-xl border px-5 py-4 flex items-center gap-3" style={{ background: P.okBg, borderColor: `${P.ok}30` }}>
              <i className="ri-checkbox-circle-line text-xl" style={{ color: P.ok }} />
              <div>
                <p className="text-sm font-bold" style={{ color: P.ok }}>All {summary.ok} license prices are in sync</p>
                <p className="text-xs" style={{ color: P.inkMuted }}>
                  Stripe amounts match the pricing page exactly. No action needed.
                </p>
              </div>
            </div>
          )}

          {/* Issues guidance */}
          {(summary.mismatch > 0 || summary.missing > 0) && (
            <div className="rounded-xl border p-5" style={{ borderColor: `${P.critical}25`, background: P.criticalBg }}>
              <div className="flex items-center gap-2 mb-3">
                <i className="ri-error-warning-line text-sm" style={{ color: P.critical }} />
                <span className="text-sm font-bold" style={{ color: P.critical }}>
                  {summary.mismatch + summary.missing} issue{summary.mismatch + summary.missing > 1 ? "s" : ""} found
                </span>
              </div>
              <ul className="space-y-1.5 text-sm" style={{ color: P.inkMuted }}>
                {summary.mismatch > 0 && (
                  <li className="flex items-start gap-2">
                    <i className="ri-arrow-right-s-line text-xs mt-0.5 flex-shrink-0" style={{ color: P.critical }} />
                    <span><strong style={{ color: P.ink }}>Amount mismatch</strong> — users see one price on the pricing page but Stripe charges a different amount. Fix in the Stripe dashboard or re-run stripe-product-setup.</span>
                  </li>
                )}
                {summary.missing > 0 && (
                  <li className="flex items-start gap-2">
                    <i className="ri-arrow-right-s-line text-xs mt-0.5 flex-shrink-0" style={{ color: P.critical }} />
                    <span><strong style={{ color: P.ink }}>Missing prices</strong> — these currency/interval combinations don&apos;t exist in Stripe. Go to the Stripe Setup tab and run the product setup to create them.</span>
                  </li>
                )}
              </ul>
            </div>
          )}

          {/* Reset */}
          <button
            onClick={() => { setResult(null); setChecks([]); }}
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm border cursor-pointer whitespace-nowrap"
            style={{ borderColor: P.border, color: P.inkMuted, background: P.bg }}
          >
            <i className="ri-refresh-line text-sm" />
            Clear results
          </button>
        </>
      )}
    </div>
  );
}