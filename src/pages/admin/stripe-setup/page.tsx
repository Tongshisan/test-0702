import { useState } from "react";
import { supabase } from "@/lib/supabase";

export default function StripeSetupPage() {
  const [token, setToken] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  const runSetup = async () => {
    if (!token.trim()) return;
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const accessToken = sessionData?.session?.access_token;
      const supabaseUrl = import.meta.env.VITE_PUBLIC_SUPABASE_URL as string;

      const res = await fetch(`${supabaseUrl}/functions/v1/stripe-setup-prices`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-admin-secret": token.trim(),
          ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        },
        body: JSON.stringify({}),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data?.error ?? `HTTP ${res.status}`);
        return;
      }
      setResult(data);
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4" style={{ background: "var(--color-surface)" }}>
      <div className="w-full max-w-2xl">
        <div className="text-center mb-8">
          <div className="w-14 h-14 flex items-center justify-center rounded-2xl mx-auto mb-4" style={{ background: "rgba(45,106,79,0.1)", border: "1px solid rgba(45,106,79,0.2)" }}>
            <i className="ri-bank-card-line text-2xl" style={{ color: "#2d6a4f" }} />
          </div>
          <h1 className="text-2xl font-extrabold mb-2" style={{ color: "var(--color-ink)" }}>Stripe Product Setup</h1>
          <p className="text-sm" style={{ color: "var(--color-ink-muted)" }}>
            One-click creation of all 8 missing subscription products in Stripe.
          </p>
        </div>

        <div className="rounded-2xl border p-6 mb-6" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
          <h2 className="text-sm font-black uppercase tracking-wider mb-4" style={{ color: "var(--color-ink)" }}>Products to create</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-6">
            {[
              { name: "Builder Monthly", price: "$13.00/mo", key: "builder_monthly" },
              { name: "Builder Annual", price: "$120.00/yr", key: "builder_annual" },
              { name: "Traveller Monthly", price: "$13.00/mo", key: "traveller_monthly" },
              { name: "Traveller Annual", price: "$120.00/yr", key: "traveller_annual" },
              { name: "Vanlifer Monthly", price: "$23.00/mo", key: "vanlifer_monthly" },
              { name: "Vanlifer Annual", price: "$204.00/yr", key: "vanlifer_annual" },
              { name: "Fleet Monthly", price: "$50.00/mo", key: "fleet_monthly" },
              { name: "Fleet Annual", price: "$480.00/yr", key: "fleet_annual" },
            ].map((p) => (
              <div key={p.key} className="flex items-center justify-between px-3 py-2.5 rounded-lg border" style={{ background: "var(--color-surface-muted)", borderColor: "var(--color-border)" }}>
                <span className="text-xs font-semibold" style={{ color: "var(--color-ink)" }}>{p.name}</span>
                <span className="text-xs font-bold" style={{ color: "#2d6a4f" }}>{p.price}</span>
              </div>
            ))}
          </div>

          <div className="flex flex-col gap-3">
            <label className="text-xs font-semibold" style={{ color: "var(--color-ink-muted)" }}>
              Setup Token <span className="text-[10px] font-normal">(set this in Supabase Edge Function Secrets as <code className="font-mono text-[10px] px-1 py-0.5 rounded" style={{ background: "var(--color-surface-muted)" }}>STRIPE_SETUP_SECRET</code>)</span>
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="Enter your setup secret..."
                className="flex-1 border rounded-xl px-4 py-2.5 text-sm outline-none"
                style={{ borderColor: "var(--color-border)", color: "var(--color-ink)", background: "var(--color-surface-muted)" }}
              />
              <button
                onClick={runSetup}
                disabled={loading || !token.trim()}
                className="px-6 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap transition-all"
                style={{ backgroundColor: loading ? "#2d6a4f80" : "#2d6a4f", opacity: !token.trim() ? 0.5 : 1 }}
              >
                {loading ? (
                  <span className="flex items-center gap-2">
                    <i className="ri-loader-4-line animate-spin text-sm" />
                    Creating...
                  </span>
                ) : (
                  <span className="flex items-center gap-2">
                    <i className="ri-add-circle-line text-sm" />
                    Create Products
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>

        {error && (
          <div className="rounded-xl px-5 py-4 mb-4" style={{ background: "rgba(220,80,60,0.08)", border: "1px solid rgba(220,80,60,0.2)" }}>
            <p className="text-sm font-semibold" style={{ color: "#dc5038" }}>Error: {error}</p>
          </div>
        )}

        {result && (
          <div className="rounded-2xl border overflow-hidden" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
            <div className="px-5 py-4 border-b" style={{ borderColor: "var(--color-border)", background: "rgba(45,106,79,0.06)" }}>
              <div className="flex items-center gap-2">
                <i className="ri-checkbox-circle-fill text-lg" style={{ color: "#2d6a4f" }} />
                <span className="text-sm font-black" style={{ color: "#2d6a4f" }}>Products Created Successfully</span>
              </div>
            </div>

            <div className="p-5">
              <h3 className="text-xs font-black uppercase tracking-wider mb-3" style={{ color: "var(--color-ink)" }}>Results</h3>
              <div className="flex flex-col gap-2 mb-5">
                {result.results?.map((r: any) => (
                  <div key={r.key} className="flex items-center justify-between px-3 py-2 rounded-lg" style={{ background: "var(--color-surface-muted)", border: "1px solid var(--color-border)" }}>
                    <span className="text-xs font-semibold font-mono" style={{ color: "var(--color-ink)" }}>{r.key}</span>
                    <div className="flex items-center gap-2">
                      {r.status === "created" && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: "rgba(45,106,79,0.1)", color: "#2d6a4f" }}>Created</span>
                      )}
                      {r.status === "exists" && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: "rgba(180,132,60,0.1)", color: "#b4843c" }}>Already Exists</span>
                      )}
                      {r.status === "error" && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: "rgba(220,80,60,0.1)", color: "#dc5038" }}>Error</span>
                      )}
                      <span className="text-[10px] font-mono" style={{ color: "var(--color-ink-faint)" }}>{r.priceId ?? "—"}</span>
                    </div>
                  </div>
                ))}
              </div>

              <h3 className="text-xs font-black uppercase tracking-wider mb-3" style={{ color: "var(--color-ink)" }}>
                Copy these into Supabase Edge Function Secrets
              </h3>
              <div className="relative">
                <pre
                  className="rounded-xl p-4 text-xs font-mono overflow-x-auto"
                  style={{ background: "#1c2b1e", color: "#e8f0e9", border: "1px solid #2d3d30" }}
                >
                  {result.envVars}
                </pre>
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(result.envVars);
                    const btn = document.getElementById("copy-btn");
                    if (btn) btn.textContent = "Copied!";
                    setTimeout(() => { if (btn) btn.textContent = "Copy"; }, 2000);
                  }}
                  id="copy-btn"
                  className="absolute top-3 right-3 px-3 py-1 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap"
                  style={{ background: "rgba(255,255,255,0.1)", color: "#e8f0e9", border: "1px solid rgba(255,255,255,0.15)" }}
                >
                  Copy
                </button>
              </div>

              <div className="mt-4 p-3 rounded-lg" style={{ background: "rgba(45,106,79,0.06)", border: "1px solid rgba(45,106,79,0.15)" }}>
                <p className="text-xs font-semibold mb-1" style={{ color: "#2d6a4f" }}>Next Steps</p>
                <ol className="text-xs space-y-1" style={{ color: "var(--color-ink-muted)" }}>
                  <li>1. Copy the green secrets block above</li>
                  <li>2. Go to <strong>Supabase Dashboard → Project Settings → Edge Functions Secrets</strong></li>
                  <li>3. Add each line as a new secret (key = before the =, value = after the =)</li>
                  <li>4. Redeploy the <code className="font-mono">stripe-checkout</code> function to pick up the new secrets</li>
                </ol>
              </div>
            </div>
          </div>
        )}

        <div className="mt-6 text-center">
          <a href="/pricing" className="text-xs font-semibold" style={{ color: "#2d6a4f" }}>
            ← Back to Pricing
          </a>
        </div>
      </div>
    </div>
  );
}