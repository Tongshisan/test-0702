/**
 * PastDueBanner — shown app-wide when stripe_subscription_status is past_due
 * Prompts user to update their payment method via Stripe portal.
 */
import { useState, useCallback, useRef } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { supabase } from "@/lib/supabase";

export default function PastDueBanner() {
  const { profile } = useAuth();
  const { showToast } = useToast();
  const [loading, setLoading] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const inFlightRef = useRef(false);

  const status = (profile as Record<string, unknown> | null)?.stripe_subscription_status as string | null;
  const isPastDue = status === "past_due";

  const handlePortal = useCallback(async () => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setLoading(true);

    // Open blank tab immediately while user gesture is valid
    const portalTab = window.open("about:blank", "_blank");

    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData?.session?.access_token;
      if (!token) {
        if (portalTab) portalTab.close();
        showToast("Session expired — please sign in again.", "error");
        inFlightRef.current = false;
        setLoading(false);
        return;
      }

      const supabaseUrl = import.meta.env.VITE_PUBLIC_SUPABASE_URL as string;
      const supabaseAnonKey = import.meta.env.VITE_PUBLIC_SUPABASE_ANON_KEY as string;

      const res = await fetch(`${supabaseUrl}/functions/v1/stripe-portal`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`,
          "apikey": supabaseAnonKey,
        },
        body: JSON.stringify({ returnUrl: window.location.href }),
      });
      const data = await res.json();
      if (data?.url) {
        if (portalTab) {
          portalTab.location.href = data.url;
          showToast("Billing portal opened in a new tab", "success");
        } else {
          window.location.href = data.url;
        }
      } else {
        if (portalTab) portalTab.close();
        showToast(data?.error ?? "Could not open billing portal. Please try again.", "error");
      }
    } catch (e) {
      if (portalTab) portalTab.close();
      showToast(`Error: ${String(e)}`, "error");
    }
    inFlightRef.current = false;
    setLoading(false);
  }, [showToast]);

  if (!isPastDue || dismissed) return null;

  return (
    <div
      className="fixed top-0 left-0 right-0 z-[100] flex items-center justify-between gap-3 px-4 py-2.5"
      style={{ background: "#dc2626", color: "white" }}
    >
      <div className="flex items-center gap-2.5 flex-1 min-w-0">
        <i className="ri-error-warning-line text-base flex-shrink-0" />
        <p className="text-xs font-semibold leading-snug">
          <strong>Payment failed.</strong> Your subscription is past due — update your payment method to keep access.
        </p>
      </div>
      <div className="flex items-center gap-2 flex-shrink-0">
        <button
          onClick={handlePortal}
          disabled={loading}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-black bg-white cursor-pointer whitespace-nowrap"
          style={{ color: "#dc2626" }}
        >
          {loading ? <i className="ri-loader-4-line animate-spin text-xs" /> : <i className="ri-bank-card-line text-xs" />}
          {loading ? "Opening portal…" : "Update card"}
        </button>
        <button
          onClick={() => setDismissed(true)}
          className="w-6 h-6 flex items-center justify-center rounded-full cursor-pointer opacity-70 hover:opacity-100"
          style={{ background: "rgba(255,255,255,0.2)" }}
        >
          <i className="ri-close-line text-xs" />
        </button>
      </div>
    </div>
  );
}