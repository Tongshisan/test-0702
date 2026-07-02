import { useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";

interface SetupResult {
  success: boolean;
  dryRun: boolean;
  priceIds: Record<string, string>;
  log: string;
  formatted: string;
  error?: string;
}

const PRICE_LABEL_GROUPS = [
  {
    tier: "Builder",
    color: "var(--color-success)",
    icon: "ri-hammer-line",
    labels: [
      "builder_aud_monthly", "builder_aud_annual",
      "builder_nzd_monthly", "builder_nzd_annual",
      "builder_gbp_monthly", "builder_gbp_annual",
      "builder_usd_monthly", "builder_usd_annual",
      "builder_zar_monthly", "builder_zar_annual",
    ],
  },
  {
    tier: "Traveller",
    color: "var(--color-warning)",
    icon: "ri-road-map-line",
    labels: [
      "traveller_aud_monthly", "traveller_aud_annual",
      "traveller_nzd_monthly", "traveller_nzd_annual",
      "traveller_gbp_monthly", "traveller_gbp_annual",
      "traveller_usd_monthly", "traveller_usd_annual",
      "traveller_zar_monthly", "traveller_zar_annual",
    ],
  },
  {
    tier: "Vanlifer",
    color: "#eab308",
    icon: "ri-car-washing-line",
    labels: [
      "vanlifer_aud_monthly", "vanlifer_aud_annual",
      "vanlifer_nzd_monthly", "vanlifer_nzd_annual",
      "vanlifer_gbp_monthly", "vanlifer_gbp_annual",
      "vanlifer_usd_monthly", "vanlifer_usd_annual",
      "vanlifer_zar_monthly", "vanlifer_zar_annual",
    ],
  },
  {
    tier: "Fleet",
    color: "#a78bfa",
    icon: "ri-building-4-line",
    labels: [
      "fleet_aud_monthly", "fleet_aud_annual",
      "fleet_nzd_monthly", "fleet_nzd_annual",
      "fleet_gbp_monthly", "fleet_gbp_annual",
      "fleet_usd_monthly", "fleet_usd_annual",
      "fleet_zar_monthly", "fleet_zar_annual",
    ],
  },
];

function formatLabel(label: string): string {
  const parts = label.split("_");
  const currency = parts[1]?.toUpperCase() ?? "";
  const interval = parts[2] === "monthly" ? "Monthly" : "Annual";
  return `${currency} ${interval}`;
}

export default function StripeSetupTab() {
  const [status, setStatus] = useState<"idle" | "running" | "done" | "error">("idle");
  const [result, setResult] = useState<SetupResult | null>(null);
  const [copiedAll, setCopiedAll] = useState(false);
  const [copiedLog, setCopiedLog] = useState(false);
  const [showLog, setShowLog] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const border = "var(--color-border)";
  const text = "var(--color-ink)";
  const textMuted = "var(--color-ink-muted)";
  const textFaint = "var(--color-ink-faint)";
  const bg = "var(--color-surface)";

  const runSetup = useCallback(async (dryRun: boolean, mode: "all" | "regular" | "founding" = "all") => {
    setStatus("running");
    setResult(null);
    setConfirming(false);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const accessToken = sessionData?.session?.access_token;
      if (!accessToken) throw new Error("No session — please sign in again");

      const supabaseUrl = import.meta.env.VITE_PUBLIC_SUPABASE_URL as string;
      const supabaseAnonKey = import.meta.env.VITE_PUBLIC_SUPABASE_ANON_KEY as string;

      const body: Record<string, unknown> = { dryRun };
      if (mode === "regular") body.regularOnly = true;
      if (mode === "founding") body.foundingOnly = true;

      const res = await fetch(`${supabaseUrl}/functions/v1/stripe-product-setup`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${accessToken}`,
          "apikey": supabaseAnonKey,
        },
        body: JSON.stringify(body),
      });

      const data: SetupResult = await res.json();
      setResult(data);
      setStatus(data.success ? "done" : "error");
    } catch (err) {
      setResult({ success: false, dryRun, priceIds: {}, log: "", formatted: "", error: String(err) });
      setStatus("error");
    }
  }, []);

  const copyAll = useCallback(() => {
    if (!result?.formatted) return;
    navigator.clipboard.writeText(result.formatted).then(() => {
      setCopiedAll(true);
      setTimeout(() => setCopiedAll(false), 2500);
    });
  }, [result]);

  const copyLog = useCallback(() => {
    if (!result?.log) return;
    navigator.clipboard.writeText(result.log).then(() => {
      setCopiedLog(true);
      setTimeout(() => setCopiedLog(false), 2500);
    });
  }, [result]);

  return (
    <div className="flex flex-col gap-6 max-w-4xl">

      {/* Header */}
      <div className="flex items-start gap-4 p-5 rounded-2xl border" style={{ borderColor: border, background: "white" }}>
        <div className="w-12 h-12 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "rgba(99,102,241,0.1)", border: "1px solid rgba(99,102,241,0.2)" }}>
          <i className="ri-store-3-line text-xl" style={{ color: "#6366f1" }} />
        </div>
        <div className="flex-1 min-w-0">
          <h2 className="text-base font-extrabold mb-1" style={{ color: text }}>One-Time Stripe Product Setup</h2>
          <p className="text-sm leading-relaxed" style={{ color: textMuted }}>
            Creates all <strong style={{ color: text }}>4 products</strong> and <strong style={{ color: text }}>40 prices</strong> in your Stripe account —
            covering Builder, Traveller, Vanlifer and Fleet across AUD, NZD, GBP, USD and ZAR, monthly and annual.
            Run this once. After it completes, paste the price IDs back to your developer to wire up checkout.
          </p>
          <div className="flex items-center gap-4 mt-3 flex-wrap">
            {[
              { icon: "ri-shield-check-line", color: "var(--color-success)", text: "Admin only — requires admin role" },
              { icon: "ri-error-warning-line", color: "var(--color-warning)", text: "Run once — creates real Stripe records" },
              { icon: "ri-test-tube-line", color: "var(--color-warning)", text: "Use Dry Run first to verify" },
            ].map((t) => (
              <div key={t.text} className="flex items-center gap-1.5">
                <div className="w-4 h-4 flex items-center justify-center flex-shrink-0">
                  <i className={`${t.icon} text-sm`} style={{ color: t.color }} />
                </div>
                <span className="text-xs" style={{ color: textMuted }}>{t.text}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* What it creates */}
      <div className="rounded-2xl border overflow-hidden" style={{ borderColor: border, background: "white" }}>
        <div className="px-5 py-4 border-b flex items-center gap-2" style={{ borderColor: border, background: bg }}>
          <i className="ri-list-check-2 text-sm" style={{ color: textMuted }} />
          <span className="text-sm font-bold" style={{ color: text }}>What gets created</span>
          <span className="ml-auto text-xs" style={{ color: textFaint }}>4 products · 40 prices · 5 currencies</span>
        </div>
        <div className="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {PRICE_LABEL_GROUPS.map((group) => (
            <div key={group.tier} className="rounded-xl border p-4" style={{ borderColor: border, background: bg }}>
              <div className="flex items-center gap-2 mb-3">
                <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${group.color}12`, border: `1px solid ${group.color}25` }}>
                  <i className={`${group.icon} text-sm`} style={{ color: group.color }} />
                </div>
                <span className="text-sm font-bold" style={{ color: group.color }}>{group.tier}</span>
              </div>
              <div className="flex flex-col gap-1">
                {["AUD", "NZD", "GBP", "USD", "ZAR"].map((currency) => (
                  <div key={currency} className="flex items-center justify-between">
                    <span className="text-xs" style={{ color: textMuted }}>{currency}</span>
                    <div className="flex items-center gap-1">
                      <span className="text-[10px] px-1.5 py-0.5 rounded" style={{ background: `${group.color}10`, color: group.color }}>mo</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded" style={{ background: `${group.color}10`, color: group.color }}>yr</span>
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-2 pt-2 border-t" style={{ borderColor: border }}>
                <span className="text-[10px]" style={{ color: textFaint }}>10 prices</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Action buttons */}
      {status === "idle" && (
        <div className="flex items-center gap-3 flex-wrap">
          <button
            onClick={() => runSetup(true, "all")}
            className="flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-bold border transition-all cursor-pointer whitespace-nowrap"
            style={{ borderColor: "var(--color-warning)", color: "var(--color-warning)", background: "color-mix(in srgb, var(--color-warning) 6%, transparent)" }}
          >
            <i className="ri-test-tube-line text-sm" />
            Dry Run (no changes)
          </button>
          <button
            onClick={() => runSetup(true, "regular")}
            className="flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-bold border transition-all cursor-pointer whitespace-nowrap"
            style={{ borderColor: "var(--color-success)", color: "var(--color-success)", background: "color-mix(in srgb, var(--color-success) 6%, transparent)" }}
          >
            <i className="ri-test-tube-line text-sm" />
            Dry Run Regular Only
          </button>
          {!confirming ? (
            <button
              onClick={() => setConfirming(true)}
              className="flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-bold text-white transition-all cursor-pointer whitespace-nowrap"
              style={{ background: "#6366f1" }}
            >
              <i className="ri-store-3-line text-sm" />
              Create in Stripe (live)
            </button>
          ) : (
            <div className="flex items-center gap-3 px-5 py-3 rounded-xl border" style={{ borderColor: "rgba(99,102,241,0.4)", background: "rgba(99,102,241,0.06)" }}>
              <i className="ri-error-warning-line" style={{ color: "#6366f1" }} />
              <span className="text-sm font-semibold" style={{ color: "#6366f1" }}>This creates real Stripe products. Continue?</span>
              <button
                onClick={() => runSetup(false, "regular")}
                className="px-4 py-1.5 rounded-lg text-xs font-bold text-white cursor-pointer whitespace-nowrap"
                style={{ background: "var(--color-success)" }}
              >
                Create Regular Only
              </button>
              <button
                onClick={() => runSetup(false, "all")}
                className="px-4 py-1.5 rounded-lg text-xs font-bold text-white cursor-pointer whitespace-nowrap"
                style={{ background: "#6366f1" }}
              >
                Create All
              </button>
              <button
                onClick={() => setConfirming(false)}
                className="px-4 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer whitespace-nowrap"
                style={{ borderColor: border, color: textMuted }}
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      )}

      {/* Running state */}
      {status === "running" && (
        <div className="flex items-center gap-4 p-5 rounded-2xl border" style={{ borderColor: "rgba(99,102,241,0.3)", background: "rgba(99,102,241,0.05)" }}>
          <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "rgba(99,102,241,0.1)" }}>
            <i className="ri-loader-4-line text-xl animate-spin" style={{ color: "#6366f1" }} />
          </div>
          <div>
            <p className="text-sm font-bold" style={{ color: "#6366f1" }}>Creating products and prices in Stripe...</p>
            <p className="text-xs mt-0.5" style={{ color: textMuted }}>This takes about 30–60 seconds. Don&apos;t close the tab.</p>
          </div>
        </div>
      )}

      {/* Results */}
      {result && status !== "running" && (
        <div className="flex flex-col gap-5">

          {/* Status banner */}
          <div
            className="flex items-center gap-4 p-5 rounded-2xl border"
            style={{
              borderColor: result.success ? "rgba(34,197,94,0.3)" : "rgba(220,80,60,0.3)",
              background: result.success ? "rgba(34,197,94,0.05)" : "rgba(220,80,60,0.05)",
            }}
          >
            <div
              className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0"
              style={{ background: result.success ? "rgba(34,197,94,0.12)" : "rgba(220,80,60,0.12)" }}
            >
              <i
                className={`${result.success ? "ri-checkbox-circle-line" : "ri-error-warning-line"} text-xl`}
                style={{ color: result.success ? "var(--color-success)" : "#dc5038" }}
              />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-extrabold" style={{ color: result.success ? "var(--color-success)" : "var(--color-danger)" }}>
                {result.dryRun
                  ? result.success
                    ? (result.priceIds && Object.keys(result.priceIds).length <= 10)
                      ? "Dry run complete — 8 regular prices would be created"
                      : "Dry run complete — all 40 prices would be created"
                    : "Dry run failed"
                  : result.success
                    ? (result.priceIds && Object.keys(result.priceIds).length <= 10)
                      ? "Done! 4 regular products and 8 AUD prices created in Stripe"
                      : "Done! All 4 products and 40 prices created in Stripe"
                    : "Setup failed"}
              </p>
              {result.success && !result.dryRun && (
                <p className="text-xs mt-0.5" style={{ color: textMuted }}>
                  Copy all price IDs below and paste them back to your developer to wire up checkout.
                </p>
              )}
              {result.error && (
                <p className="text-xs mt-0.5" style={{ color: "#dc5038" }}>{result.error}</p>
              )}
            </div>
            {result.success && !result.dryRun && (
              <button
                onClick={copyAll}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap flex-shrink-0 transition-all"
                style={{ background: copiedAll ? "var(--color-success)" : "#6366f1" }}
              >
                <i className={`${copiedAll ? "ri-check-line" : "ri-clipboard-line"} text-sm`} />
                {copiedAll ? "Copied!" : "Copy all IDs"}
              </button>
            )}
          </div>

          {/* Price ID grid */}
          {result.success && Object.keys(result.priceIds).length > 0 && (
            <div className="rounded-2xl border overflow-hidden" style={{ borderColor: border, background: "white" }}>
              <div className="px-5 py-4 border-b flex items-center justify-between" style={{ borderColor: border, background: bg }}>
                <div className="flex items-center gap-2">
                  <i className="ri-price-tag-3-line text-sm" style={{ color: textMuted }} />
                  <span className="text-sm font-bold" style={{ color: text }}>
                    {result.dryRun ? "Price IDs (Dry Run Preview)" : "Price IDs — copy these"}
                  </span>
                  <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: result.dryRun ? "rgba(249,115,22,0.1)" : "rgba(34,197,94,0.1)", color: result.dryRun ? "var(--color-warning)" : "var(--color-success)" }}>
                    {result.dryRun ? "DRY RUN" : "LIVE"}
                  </span>
                </div>
                <button
                  onClick={copyAll}
                  className="flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-lg cursor-pointer whitespace-nowrap transition-all"
                  style={{
                    background: copiedAll ? "rgba(34,197,94,0.1)" : "rgba(99,102,241,0.1)",
                    border: `1px solid ${copiedAll ? "rgba(34,197,94,0.3)" : "rgba(99,102,241,0.3)"}`,
                    color: copiedAll ? "var(--color-success)" : "#6366f1",
                  }}
                >
                  <i className={`${copiedAll ? "ri-check-line" : "ri-clipboard-line"} text-xs`} />
                  {copiedAll ? "Copied!" : "Copy all"}
                </button>
              </div>

              <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-6">
                {PRICE_LABEL_GROUPS.map((group) => (
                  <div key={group.tier}>
                    <div className="flex items-center gap-2 mb-3">
                      <div className="w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${group.color}12` }}>
                        <i className={`${group.icon} text-xs`} style={{ color: group.color }} />
                      </div>
                      <span className="text-sm font-bold" style={{ color: group.color }}>{group.tier}</span>
                    </div>
                    <div className="flex flex-col gap-1.5">
                      {group.labels.map((label) => {
                        const priceId = result.priceIds[label];
                        return (
                          <div key={label} className="flex items-center gap-3 py-1.5 px-3 rounded-lg" style={{ background: bg }}>
                            <span className="text-xs font-semibold w-24 flex-shrink-0" style={{ color: textMuted }}>
                              {formatLabel(label)}
                            </span>
                            <code
                              className="flex-1 text-xs font-mono truncate"
                              style={{ color: priceId?.startsWith("dry_") ? textFaint : text }}
                            >
                              {priceId ?? "—"}
                            </code>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>

              {/* Raw formatted output */}
              {result.formatted && (
                <div className="border-t mx-5 mb-5 pt-4" style={{ borderColor: border }}>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold" style={{ color: textFaint }}>Formatted for developer</span>
                    <button
                      onClick={copyAll}
                      className="text-xs cursor-pointer" style={{ color: "#6366f1" }}
                    >
                      Copy
                    </button>
                  </div>
                  <pre
                    className="text-xs font-mono leading-relaxed p-4 rounded-xl overflow-x-auto"
                    style={{ background: bg, border: `1px solid ${border}`, color: textMuted }}
                  >
                    {result.formatted}
                  </pre>
                </div>
              )}
            </div>
          )}

          {/* Log */}
          {result.log && (
            <div className="rounded-2xl border overflow-hidden" style={{ borderColor: border }}>
              <button
                onClick={() => setShowLog((v) => !v)}
                className="w-full px-5 py-3.5 flex items-center justify-between cursor-pointer"
                style={{ background: bg, borderBottom: showLog ? `1px solid ${border}` : "none" }}
              >
                <div className="flex items-center gap-2">
                  <i className="ri-terminal-line text-sm" style={{ color: textMuted }} />
                  <span className="text-sm font-bold" style={{ color: text }}>Execution log</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={(e) => { e.stopPropagation(); copyLog(); }}
                    className="text-xs px-2.5 py-1 rounded-lg cursor-pointer"
                    style={{ background: "white", border: `1px solid ${border}`, color: textMuted }}
                  >
                    {copiedLog ? "Copied!" : "Copy"}
                  </button>
                  <i className={`${showLog ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} text-sm`} style={{ color: textFaint }} />
                </div>
              </button>
              {showLog && (
                <pre className="p-5 text-xs font-mono leading-relaxed overflow-x-auto" style={{ background: "white", color: textMuted, maxHeight: "400px", overflowY: "auto" }}>
                  {result.log}
                </pre>
              )}
            </div>
          )}

          {/* Next steps */}
          {result.success && !result.dryRun && (
            <div className="rounded-2xl border p-5" style={{ borderColor: "rgba(34,197,94,0.3)", background: "rgba(34,197,94,0.04)" }}>
              <div className="flex items-center gap-2 mb-3">
                <i className="ri-arrow-right-circle-line" style={{ color: "var(--color-success)" }} />
                <span className="text-sm font-bold" style={{ color: "var(--color-success)" }}>Next step</span>
              </div>
              <p className="text-sm leading-relaxed" style={{ color: textMuted }}>
                Copy all the price IDs above and paste them into chat. Your developer will wire them into the
                <code className="mx-1 px-1.5 py-0.5 rounded text-xs" style={{ background: "#f0ece4", color: text }}>stripe-checkout</code>
                and
                <code className="mx-1 px-1.5 py-0.5 rounded text-xs" style={{ background: "#f0ece4", color: text }}>stripe-webhook</code>
                edge functions to complete Sprint L3.
              </p>
            </div>
          )}

          {/* Reset button */}
          <button
            onClick={() => { setStatus("idle"); setResult(null); setConfirming(false); }}
            className="self-start flex items-center gap-2 px-4 py-2 rounded-xl text-sm border cursor-pointer whitespace-nowrap transition-all"
            style={{ borderColor: border, color: textMuted, background: "white" }}
          >
            <i className="ri-refresh-line text-sm" />
            Run again
          </button>
        </div>
      )}
    </div>
  );
}
