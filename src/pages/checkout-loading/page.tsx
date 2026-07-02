import { useEffect, useState, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/contexts/ToastContext";
import { useAnalytics } from "@/hooks/useAnalytics";

// ── Stripe Checkout Bridge Interstitial ───────────────────────────────────────
// A branded loading page that opens on checkout click, calls the edge function
// from within its own page context, then redirects to Stripe. No blank tabs.
//
// Usage: /checkout-loading?tier=builder&billing=annual&promo=CODE

const TIER_META: Record<string, { name: string; color: string; icon: string }> = {
  builder: { name: "Builder", color: "#2d6a4f", icon: "ri-hammer-line" },
  traveller: { name: "Traveller", color: "#b4843c", icon: "ri-road-map-line" },
  vanlifer: { name: "Vanlifer", color: "#b8953a", icon: "ri-car-washing-line" },
  scout: { name: "Scout", color: "#6b7c6e", icon: "ri-compass-3-line" },
};

const HARD_TIMEOUT_MS = 12000;

export default function CheckoutLoadingPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const { showToast } = useToast();

  const tier = searchParams.get("tier") ?? "builder";
  const billing = searchParams.get("billing") ?? "annual";
  const promoCode = searchParams.get("promo") ?? "";
  const founding = searchParams.get("founding") === "true";

  const [status, setStatus] = useState<string>("Connecting to Stripe…");
  const [dots, setDots] = useState("");
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const inFlightRef = useRef(false);
  const analyticsRef = useRef(false);
  const hardTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const meta = TIER_META[tier] ?? TIER_META.builder;
  const { track } = useAnalytics();

  // Animate dots
  useEffect(() => {
    const interval = setInterval(() => {
      setDots((d) => (d.length >= 3 ? "" : d + "."));
    }, 500);
    return () => clearInterval(interval);
  }, []);

  // Progress bar animation
  useEffect(() => {
    const interval = setInterval(() => {
      setProgress((p) => {
        if (p >= 90) return p;
        return p + Math.random() * 8 + 2;
      });
    }, 300);
    return () => clearInterval(interval);
  }, []);

  // Hard timeout: if nothing happens in 12s, force an error
  useEffect(() => {
    hardTimeoutRef.current = setTimeout(() => {
      if (!error) {
        console.error("[Checkout] Hard timeout fired — edge function or redirect never completed");
        setError("This is taking longer than expected. Our payment server may be busy. Please try again.");
        setProgress(100);
      }
    }, HARD_TIMEOUT_MS);
    return () => {
      if (hardTimeoutRef.current) clearTimeout(hardTimeoutRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Fire checkout_initiated analytics event once on mount
  useEffect(() => {
    if (analyticsRef.current) return;
    analyticsRef.current = true;
    track("conversion_step", {
      step: "checkout_initiated",
      tier,
      billing,
      founding,
      funnel: "subscription",
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Actually call the edge function
  useEffect(() => {
    if (!user) {
      navigate(`/signup?returnTo=/checkout-loading?tier=${tier}&billing=${billing}&promo=${promoCode}`);
      return;
    }
    if (inFlightRef.current) return;
    inFlightRef.current = true;

    const doCheckout = async (retryCount = 0) => {
      try {
        console.log("[Checkout] Starting checkout flow…", { tier, billing, founding, promoCode });
        setStatus("Authenticating…");

        const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
        if (sessionError || !sessionData?.session?.access_token) {
          console.error("[Checkout] Session error:", sessionError);
          setError("Your session has expired. Please sign in again.");
          return;
        }
        const accessToken = sessionData.session.access_token;
        const supabaseUrl = import.meta.env.VITE_PUBLIC_SUPABASE_URL as string;
        const supabaseAnonKey = import.meta.env.VITE_PUBLIC_SUPABASE_ANON_KEY as string;

        if (!supabaseUrl || !supabaseAnonKey) {
          console.error("[Checkout] Missing Supabase env vars");
          setError("Configuration error. Please contact support.");
          return;
        }

        const edgeUrl = `${supabaseUrl.replace(/\/$/, "")}/functions/v1/stripe-checkout`;
        console.log("[Checkout] Calling edge function:", edgeUrl);

        setStatus("Preparing your checkout…");
        const res = await fetch(edgeUrl, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${accessToken}`,
            "apikey": supabaseAnonKey,
          },
          body: JSON.stringify({
            tier,
            billing,
            founding,
            promoCode: promoCode || undefined,
            successUrl: `${window.location.origin}/pricing/success?session_id={CHECKOUT_SESSION_ID}&tier=${tier}`,
            cancelUrl: `${window.location.origin}/pricing`,
          }),
        });

        console.log("[Checkout] Edge function response:", res.status, res.statusText);
        let data: Record<string, unknown> = {};
        try {
          data = await res.json();
          console.log("[Checkout] Edge function body:", data);
        } catch (parseErr) {
          console.error("[Checkout] Failed to parse response:", parseErr);
          const text = await res.text().catch(() => "(no body)");
          console.error("[Checkout] Raw response:", text);
          setError(`Payment server returned an unexpected response (${res.status}). Please try again.`);
          return;
        }

        if (res.status === 409 && data?.portalRedirect) {
          setStatus("Redirecting to billing portal…");
          try {
            const portalUrl = `${supabaseUrl.replace(/\/$/, "")}/functions/v1/stripe-portal`;
            const portalRes = await fetch(portalUrl, {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${accessToken}`,
                "apikey": supabaseAnonKey,
              },
              body: JSON.stringify({ returnUrl: window.location.origin + "/pricing" }),
            });
            const portalData = await portalRes.json();
            if (portalData?.url) {
              setProgress(100);
              if (hardTimeoutRef.current) clearTimeout(hardTimeoutRef.current);
              window.location.href = portalData.url;
              return;
            }
          } catch (e) {
            console.error("[Checkout] Portal redirect failed:", e);
          }
          setError("You're already subscribed. Please use the billing portal to manage your subscription.");
          return;
        }

        if (res.status === 410 && data?.error === "founding_spots_full") {
          setError(`Founding ${meta.name} spots are full. You can still subscribe at the regular rate.`);
          return;
        }

        if (!res.ok) {
          const msg = typeof data?.error === "string" ? data.error : `Server error (${res.status})`;
          console.error("[Checkout] Edge function error:", msg);
          setError(msg);
          return;
        }

        if (!data?.url || typeof data.url !== "string") {
          console.error("[Checkout] Missing Stripe URL in response:", data);
          setError("Payment link was not generated. Please contact support.");
          return;
        }

        setStatus("Almost there…");
        setProgress(100);
        showToast("Redirecting to Stripe checkout…", "success");
        if (hardTimeoutRef.current) clearTimeout(hardTimeoutRef.current);
        // Replace current page with Stripe — no orphan tabs, no blank tabs
        window.location.replace(data.url);
      } catch (e) {
        console.error("[Checkout] Exception:", e);
        if (retryCount < 1) {
          setStatus("Retrying connection…");
          setTimeout(() => doCheckout(retryCount + 1), 800);
          return;
        }
        setError("Connection failed. Please check your internet and try again.");
      }
    };

    const timer = setTimeout(() => doCheckout(), 400);
    return () => clearTimeout(timer);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, tier, billing, promoCode, founding]);

  return (
    <div className="min-h-screen flex items-center justify-center px-4" style={{ background: "var(--color-bg)" }}>
      <div className="w-full max-w-md">
        {/* Card */}
        <div
          className="rounded-2xl border p-8 md:p-10 text-center"
          style={{
            background: "var(--color-card)",
            borderColor: "var(--color-border)",
          }}
        >
          {/* Icon */}
          <div
            className="w-16 h-16 flex items-center justify-center rounded-2xl mx-auto mb-6"
            style={{ background: `${meta.color}15`, border: `1px solid ${meta.color}25` }}
          >
            <i className={`${meta.icon} text-3xl`} style={{ color: meta.color }} />
          </div>

          {/* Title */}
          <h1 className="text-lg font-extrabold mb-2" style={{ color: "var(--color-ink)" }}>
            {founding ? `Founding ${meta.name}` : meta.name}
          </h1>
          <p className="text-sm mb-6" style={{ color: "var(--color-ink-faint)" }}>
            {billing === "annual" ? "Annual billing" : "Monthly billing"}
          </p>

          {/* Progress bar */}
          <div className="w-full h-1.5 rounded-full overflow-hidden mb-6" style={{ background: "var(--color-surface-muted)" }}>
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${Math.min(100, progress)}%`,
                background: error
                  ? "#dc5038"
                  : `linear-gradient(90deg, ${meta.color}, ${meta.color}aa)`,
              }}
            />
          </div>

          {/* Status / Error text */}
          {!error ? (
            <div className="flex items-center justify-center gap-2 mb-4">
              <i className="ri-loader-4-line animate-spin text-sm" style={{ color: meta.color }} />
              <span className="text-sm font-semibold" style={{ color: meta.color }}>
                {status}{dots}
              </span>
            </div>
          ) : (
            <div
              className="rounded-xl px-4 py-3 mb-4 text-left"
              style={{ background: "rgba(220,80,60,0.08)", border: "1px solid rgba(220,80,60,0.2)" }}
            >
              <div className="flex items-start gap-2">
                <i className="ri-error-warning-line mt-0.5 text-sm shrink-0" style={{ color: "#dc5038" }} />
                <div>
                  <p className="text-sm font-semibold" style={{ color: "#dc5038" }}>Something went wrong</p>
                  <p className="text-xs mt-1 leading-relaxed" style={{ color: "#b44" }}>{error}</p>
                </div>
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="flex flex-col gap-2">
            {error ? (
              <>
                <button
                  onClick={() => window.location.reload()}
                  className="w-full py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap"
                  style={{ background: meta.color }}
                >
                  <i className="ri-refresh-line text-sm mr-1" />
                  Try again
                </button>
                <button
                  onClick={() => navigate("/pricing")}
                  className="w-full py-2.5 rounded-xl text-sm font-semibold cursor-pointer whitespace-nowrap border"
                  style={{ borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }}
                >
                  Back to pricing
                </button>
              </>
            ) : (
              <button
                onClick={() => navigate("/pricing")}
                className="w-full py-2 rounded-xl text-sm font-semibold cursor-pointer whitespace-nowrap border"
                style={{ borderColor: "var(--color-border)", color: "var(--color-ink-faint)" }}
              >
                Cancel and go back
              </button>
            )}
          </div>

          {/* Trust footer */}
          <div className="mt-6 pt-4 flex items-center justify-center gap-4" style={{ borderTop: "1px solid var(--color-surface-border)" }}>
            <div className="flex items-center gap-1" style={{ color: "var(--color-ink-faint)" }}>
              <i className="ri-secure-payment-line text-xs" />
              <span className="text-[10px] font-semibold">PCI Secure</span>
            </div>
            <div className="flex items-center gap-1" style={{ color: "var(--color-ink-faint)" }}>
              <i className="ri-lock-2-line text-xs" />
              <span className="text-[10px] font-semibold">End-to-end encrypted</span>
            </div>
          </div>
        </div>

        {/* Powered by Stripe */}
        <p className="text-center mt-4 text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
          Payments powered by Stripe
        </p>
      </div>
    </div>
  );
}