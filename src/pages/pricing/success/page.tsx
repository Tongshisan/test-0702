import { useEffect, useState, useCallback, useRef } from "react";
import { useNavigate, useSearchParams, Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useAnalytics } from "@/hooks/useAnalytics";
import { supabase } from "@/lib/supabase";
import PageShell from "@/components/feature/PageShell";
import CelebrationBurst from "@/components/base/CelebrationBurst";

// ── Verification state types ──────────────────────────────────────────────
type VerifyStatus = "checking" | "confirming" | "active" | "error" | "timeout";

interface VerifyResponse {
  status: string;
  tier?: string;
  role?: string;
  isFounding?: boolean;
  foundingNumber?: number;
  subscriptionId?: string | null;
  error?: string;
}

// ── Confetti particle ───────────────────────────────────────────────────────
function ConfettiParticle({ delay, x, color }: { delay: number; x: number; color: string }) {
  return (
    <div
      className="absolute top-0 w-2 h-2 rounded-sm pointer-events-none"
      style={{
        left: `${x}%`,
        background: color,
        animation: `confettiFall 3s ${delay}s ease-in forwards`,
        opacity: 0,
      }}
    />
  );
}

const CONFETTI_COLORS = ["var(--color-warning-alt)", "var(--color-success)", "var(--color-warning)", "#a78bfa", "#38bdf8", "#ec4899"];

function ConfettiRain() {
  const particles = Array.from({ length: 60 }, (_, i) => ({
    id: i,
    delay: Math.random() * 2,
    x: Math.random() * 100,
    color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
  }));

  return (
    <div className="fixed inset-0 pointer-events-none overflow-hidden z-50">
      <style>{`
        @keyframes confettiFall {
          0% { transform: translateY(-20px) rotate(0deg); opacity: 1; }
          100% { transform: translateY(100vh) rotate(720deg); opacity: 0; }
        }
      `}</style>
      {particles.map((p) => (
        <ConfettiParticle key={p.id} delay={p.delay} x={p.x} color={p.color} />
      ))}
    </div>
  );
}

// ── Tier config ─────────────────────────────────────────────────────────────
const TIER_CONFIG: Record<string, {
  name: string; icon: string; color: string;
  headline: string; subline: string;
  unlocks: string[];
}> = {
  builder: {
    name: "Builder",
    icon: "ri-hammer-line",
    color: "var(--color-success)",
    headline: "You're a Founding Builder.",
    subline: "Your price is locked forever. The wire diagram is yours. Let's build something great.",
    unlocks: [
      "Component wizard — all brands + real prices",
      "Wire diagram generator for your own build",
      "PDF export — full system documentation",
      "Build journal — unlimited entries",
      "Up to 5 systems",
      "Upgrade planner + saved quotes",
      "Community posting + reputation",
      "Watt AI — full access, memory, context",
      "Priority support",
    ],
  },
  traveller: {
    name: "Traveller",
    icon: "ri-road-map-line",
    color: "var(--color-warning)",
    headline: "You're a Founding Traveller.",
    subline: "Live monitoring, trip planning, campsite intel — all yours. Your price is locked forever.",
    unlocks: [
      "Live monitoring (Victron VRM + Renogy ONE)",
      "Morning Briefing — daily AI energy summary",
      "Full Trip Mode — unlimited trips",
      "Campsite compatibility score + reports",
      "SOC history + health trends",
      "Usage Tracker",
      "Watt AI — full access, memory, context",
      "Priority support",
    ],
  },
  vanlifer: {
    name: "Vanlifer",
    icon: "ri-car-washing-line",
    color: "var(--color-warning-alt)",
    headline: "You're a Founding Vanlifer.",
    subline: "Builder + Traveller + exclusives. Everything, forever. Your price is locked for life.",
    unlocks: [
      "Everything in Builder + Traveller",
      "Convoy / group trip sharing",
      "AI trip analysis (post-trip debrief)",
      "Vanlifer community badge",
      "Custom morning briefing schedule",
      "Early access to new features",
      "Unlimited everything",
      "Watt AI — full access, memory, context",
    ],
  },
  fleet: {
    name: "Fleet",
    icon: "ri-building-4-line",
    color: "#a78bfa",
    headline: "You're on Fleet.",
    subline: "Client management, installer listing, white-label PDFs — the full professional toolkit.",
    unlocks: [
      "Everything in Vanlifer",
      "Up to 25 systems",
      "Client management",
      "Installer Finder listing",
      "White-label PDF exports",
      "Dedicated support",
    ],
  },
};

export default function PricingSuccessPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { refreshProfile } = useAuth();
  const [showConfetti, setShowConfetti] = useState(false);
  const [foundingNumber, setFoundingNumber] = useState<number | null>(null);
  const [referralCode, setReferralCode] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // ── Verification state ────────────────────────────────────────────────────
  const [verifyStatus, setVerifyStatus] = useState<VerifyStatus>("checking");
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [resolvedTier, setResolvedTier] = useState<string>("builder");
  const [resolvedRole, setResolvedRole] = useState<string>("builder");
  const [resolvedFounding, setResolvedFounding] = useState<boolean>(false);

  const sessionId = searchParams.get("session_id");
  const urlTier = searchParams.get("tier") ?? "builder";
  const urlIsFounding = searchParams.get("founding") === "true";

  const { trackPurchase } = useAnalytics();

  // Use refs to avoid stale closures in the polling effect
  const verifyStatusRef = useRef<VerifyStatus>("checking");
  const resolvedTierRef = useRef<string>("builder");
  const resolvedRoleRef = useRef<string>("builder");
  const resolvedFoundingRef = useRef<boolean>(false);
  const urlTierRef = useRef<string>(urlTier);
  const urlIsFoundingRef = useRef<boolean>(urlIsFounding);

  // Keep refs in sync
  useEffect(() => { verifyStatusRef.current = verifyStatus; }, [verifyStatus]);
  useEffect(() => { resolvedTierRef.current = resolvedTier; }, [resolvedTier]);
  useEffect(() => { resolvedRoleRef.current = resolvedRole; }, [resolvedRole]);
  useEffect(() => { resolvedFoundingRef.current = resolvedFounding; }, [resolvedFounding]);
  useEffect(() => { urlTierRef.current = urlTier; }, [urlTier]);
  useEffect(() => { urlIsFoundingRef.current = urlIsFounding; }, [urlIsFounding]);

  // ── Verification polling ────────────────────────────────────────────────
  const verifyCheckout = useCallback(async () => {
    if (!sessionId) {
      setVerifyStatus("error");
      setVerifyError("No checkout session found in URL.");
      return;
    }

    try {
      const res = await fetch(
        `${import.meta.env.VITE_PUBLIC_SUPABASE_URL}/functions/v1/verify-checkout-session`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ session_id: sessionId }),
        }
      );

      const data: VerifyResponse = await res.json();

      if (!res.ok) {
        setVerifyStatus("error");
        setVerifyError(data.error ?? "Failed to verify subscription.");
        return;
      }

      if (data.status === "active") {
        setVerifyStatus("active");
        setResolvedTier(data.tier ?? urlTierRef.current);
        setResolvedRole(data.role ?? urlTierRef.current);
        setResolvedFounding(data.isFounding ?? urlIsFoundingRef.current);
        if (data.foundingNumber) setFoundingNumber(data.foundingNumber);

        // Refresh local profile so it's correct before redirect
        await refreshProfile();

        // Fire analytics
        trackPurchase({
          transaction_id: sessionId,
          value: (data.isFounding ?? urlIsFoundingRef.current) ? 199 : 25,
          currency: "AUD",
          items: [{
            item_id: data.tier ?? urlTierRef.current,
            item_name: `${(TIER_CONFIG[data.tier ?? urlTierRef.current] ?? TIER_CONFIG.builder).name} Plan`,
            item_category: "subscription",
            price: (data.isFounding ?? urlIsFoundingRef.current) ? 199 : 25,
            quantity: 1,
          }],
        });

        // Wait 2 seconds so user sees confirmation, then redirect
        setTimeout(() => {
          navigate(`/?subscription=verified&tier=${data.tier ?? urlTierRef.current}`, { replace: true });
        }, 2500);
        return;
      }

      if (data.status === "unpaid" || data.status === "incomplete") {
        // Payment pending — keep polling
        setVerifyStatus("confirming");
      } else {
        setVerifyStatus("error");
        setVerifyError("Payment could not be confirmed.");
      }
    } catch (err) {
      console.error("[PricingSuccess] Verification error:", err);
      setVerifyStatus("error");
      setVerifyError("Network error. Please check your account or contact support.");
    }
  }, [sessionId, refreshProfile, trackPurchase, navigate]);

  // Poll every 2 seconds, with 30-second timeout
  // Uses refs to avoid stale closure issues
  useEffect(() => {
    if (!sessionId) {
      setVerifyStatus("error");
      setVerifyError("No checkout session found.");
      return;
    }

    // Immediate first check
    verifyCheckout();

    const interval = setInterval(() => {
      if (verifyStatusRef.current === "active" || verifyStatusRef.current === "error") return;
      verifyCheckout();
    }, 2000);

    const timeout = setTimeout(() => {
      if (verifyStatusRef.current !== "active") {
        clearInterval(interval);
        setVerifyStatus("timeout");
        setVerifyError("Verification is taking longer than expected. Your subscription is likely active — check your account.");
      }
    }, 30000);

    return () => {
      clearInterval(interval);
      clearTimeout(timeout);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId, verifyCheckout]);

  // Confetti on active confirmation
  useEffect(() => {
    if (verifyStatus === "active") {
      setShowConfetti(true);
      const t = setTimeout(() => setShowConfetti(false), 4000);
      return () => clearTimeout(t);
    }
  }, [verifyStatus]);

  // Load referral code
  useEffect(() => {
    const load = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user?.id) return;
      const { data } = await supabase
        .from("profiles")
        .select("referral_code, is_founding_member")
        .eq("id", user.id)
        .maybeSingle();
      if (data?.referral_code) setReferralCode(data.referral_code);
      else {
        const code = `WATT-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;
        await supabase.from("profiles").update({ referral_code: code }).eq("id", user.id);
        setReferralCode(code);
      }
    };
    load();
  }, []);

  const copyReferral = useCallback(async () => {
    if (!referralCode) return;
    const url = `${window.location.origin}/signup?ref=${referralCode}`;
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  }, [referralCode]);

  // ── Render tier config (use resolved or fallback to URL params) ─────────
  const tierKey = resolvedTier || urlTier;
  const tierCfg = TIER_CONFIG[tierKey] ?? TIER_CONFIG.builder;
  const isFounding = resolvedFounding || urlIsFounding;

  // ── Progress indicator states ────────────────────────────────────────────
  const progressSteps = [
    { label: "Verifying payment", active: verifyStatus === "checking" || verifyStatus === "confirming", done: verifyStatus === "active" },
    { label: "Activating plan", active: verifyStatus === "confirming", done: verifyStatus === "active" },
    { label: "Ready", active: verifyStatus === "active", done: verifyStatus === "active" },
  ];

  return (
    <PageShell seoTitle="Welcome to DIY Off-Grid Advisor" seoDescription="Your subscription is confirmed.">
      {showConfetti && <ConfettiRain />}

      <div className="flex-1 px-4 py-16 md:py-24">
        <div className="max-w-2xl mx-auto">

          {/* ── Verification in progress ───────────────────────────────── */}
          {verifyStatus !== "active" && verifyStatus !== "error" && verifyStatus !== "timeout" && (
            <div className="text-center mb-12">
              <div
                className="w-20 h-20 flex items-center justify-center rounded-full mx-auto mb-6 relative"
                style={{
                  background: `${tierCfg.color}15`,
                  border: `2px solid ${tierCfg.color}40`,
                }}
              >
                <i className={`${tierCfg.icon} text-3xl animate-pulse`} style={{ color: tierCfg.color }} />
              </div>
              <h1 className="text-2xl md:text-3xl font-extrabold mb-3" style={{ color: "var(--color-ink)" }}>
                {verifyStatus === "checking" ? "Verifying your payment…" : "Confirming your subscription…"}
              </h1>
              <p className="text-sm" style={{ color: "var(--color-ink-muted)" }}>
                This usually takes a few seconds. Don't close this page.
              </p>

              {/* Progress steps */}
              <div className="flex items-center justify-center gap-2 mt-8">
                {progressSteps.map((step, i) => (
                  <div key={step.label} className="flex items-center gap-2">
                    <div
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold"
                      style={{
                        background: step.done
                          ? "rgba(34,197,94,0.12)"
                          : step.active
                            ? "rgba(249,115,22,0.12)"
                            : "var(--color-surface-muted)",
                        border: `1px solid ${step.done ? "rgba(34,197,94,0.3)" : step.active ? "rgba(249,115,22,0.3)" : "var(--color-border)"}`,
                        color: step.done ? "var(--color-success)" : step.active ? "var(--color-warning)" : "var(--color-ink-faint)",
                      }}
                    >
                      {step.done ? (
                        <i className="ri-check-line" />
                      ) : step.active ? (
                        <i className="ri-loader-4-line animate-spin" />
                      ) : (
                        <i className="ri-circle-line" />
                      )}
                      {step.label}
                    </div>
                    {i < progressSteps.length - 1 && (
                      <div className="w-6 h-px" style={{ background: "var(--color-border)" }} />
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ── Error / Timeout state ─────────────────────────────────────── */}
          {(verifyStatus === "error" || verifyStatus === "timeout") && (
            <div className="text-center mb-12">
              <div
                className="w-20 h-20 flex items-center justify-center rounded-full mx-auto mb-6"
                style={{ background: "rgba(239,68,68,0.12)", border: "2px solid rgba(239,68,68,0.3)" }}
              >
                <i className="ri-error-warning-line text-3xl" style={{ color: "#ef4444" }} />
              </div>
              <h1 className="text-2xl md:text-3xl font-extrabold mb-3" style={{ color: "var(--color-ink)" }}>
                {verifyStatus === "timeout" ? "Taking longer than expected" : "Something went wrong"}
              </h1>
              <p className="text-sm mb-6" style={{ color: "var(--color-ink-muted)" }}>
                {verifyError}
              </p>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                <button
                  onClick={() => navigate("/profile")}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap"
                  style={{ background: "var(--color-ink)" }}
                >
                  <i className="ri-user-line" />
                  Check my account
                </button>
                <button
                  onClick={() => window.location.reload()}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold cursor-pointer whitespace-nowrap"
                  style={{ background: "var(--color-surface-muted)", border: "1px solid var(--color-border)", color: "var(--color-ink)" }}
                >
                  <i className="ri-refresh-line" />
                  Retry verification
                </button>
              </div>
              <p className="text-xs mt-4" style={{ color: "var(--color-ink-faint)" }}>
                If your card was charged, your subscription is active. Contact support if you're unsure.
              </p>
            </div>
          )}

          {/* ── Active / confirmed state ──────────────────────────────────── */}
          {verifyStatus === "active" && (
            <>
              {/* Crown + number */}
              <div className="text-center mb-10">
                <div
                  className="w-24 h-24 flex items-center justify-center rounded-full mx-auto mb-5 relative"
                  style={{
                    background: `${tierCfg.color}15`,
                    border: `2px solid ${tierCfg.color}40`,
                  }}
                >
                  <i className={`${tierCfg.icon} text-4xl`} style={{ color: tierCfg.color }} />
                  {isFounding && (
                    <div
                      className="absolute -top-2 -right-2 w-8 h-8 flex items-center justify-center rounded-full"
                      style={{ background: "var(--color-warning-alt)", border: "2px solid white" }}
                    >
                      <i className="ri-vip-crown-fill text-sm text-white" />
                    </div>
                  )}
                </div>

                {isFounding && foundingNumber && (
                  <div
                    className="inline-flex items-center gap-2 rounded-full px-5 py-2 mb-4"
                    style={{ background: "rgba(234,179,8,0.12)", border: "1px solid rgba(234,179,8,0.35)" }}
                  >
                    <i className="ri-vip-crown-fill text-sm" style={{ color: "var(--color-warning-alt)" }} />
                    <span className="text-sm font-black" style={{ color: "#ca8a04" }}>
                      Founding {tierCfg.name} #{foundingNumber}
                    </span>
                  </div>
                )}

                {isFounding && !foundingNumber && (
                  <div
                    className="inline-flex items-center gap-2 rounded-full px-5 py-2 mb-4"
                    style={{ background: "rgba(234,179,8,0.12)", border: "1px solid rgba(234,179,8,0.35)" }}
                  >
                    <i className="ri-vip-crown-fill text-sm" style={{ color: "var(--color-warning-alt)" }} />
                    <span className="text-sm font-black" style={{ color: "#ca8a04" }}>Founding {tierCfg.name}</span>
                  </div>
                )}

                <h1 className="text-3xl md:text-4xl font-extrabold mb-3 leading-tight" style={{ color: "var(--color-ink)" }}>
                  {tierCfg.headline}
                </h1>
                <p className="text-base leading-relaxed max-w-lg mx-auto" style={{ color: "var(--color-ink-muted)" }}>
                  {tierCfg.subline}
                </p>

                {isFounding && (
                  <div
                    className="mt-5 inline-flex items-center gap-2 px-4 py-2 rounded-xl"
                    style={{ background: "rgba(34,197,94,0.08)", border: "1px solid rgba(34,197,94,0.2)" }}
                  >
                    <i className="ri-lock-2-line text-sm" style={{ color: "var(--color-success)" }} />
                    <span className="text-sm font-semibold" style={{ color: "var(--color-success)" }}>
                      Your price is locked forever — it never increases while you stay subscribed
                    </span>
                  </div>
                )}
              </div>

              {/* What's unlocked */}
              <div
                className="rounded-2xl border p-6 mb-6"
                style={{ background: "var(--color-surface)", borderColor: "var(--color-border)" }}
              >
                <p className="text-xs font-black uppercase tracking-widest mb-4" style={{ color: "var(--color-ink-faint)" }}>
                  What's now unlocked
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {tierCfg.unlocks.map((f) => (
                    <div key={f} className="flex items-start gap-2">
                      <div className="w-4 h-4 flex items-center justify-center flex-shrink-0 mt-0.5">
                        <i className="ri-check-line text-sm" style={{ color: tierCfg.color }} />
                      </div>
                      <span className="text-sm leading-snug" style={{ color: "var(--color-ink-muted)" }}>{f}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Referral card */}
              {referralCode && (
                <div
                  className="rounded-2xl border p-6 mb-6"
                  style={{ background: "linear-gradient(135deg, var(--color-primary-10), var(--color-secondary-10))", borderColor: "var(--color-border)" }}
                >
                  <div className="flex items-start gap-3 mb-4">
                    <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "rgba(34,197,94,0.1)" }}>
                      <i className="ri-gift-line text-lg" style={{ color: "var(--color-success)" }} />
                    </div>
                    <div>
                      <p className="text-sm font-black" style={{ color: "var(--color-ink)" }}>Share the love — get a free month</p>
                      <p className="text-xs mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
                        When a friend subscribes using your link, you both get a bonus month free.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <div
                      className="flex-1 min-w-0 px-3 py-2 rounded-xl text-sm font-mono truncate"
                      style={{ background: "var(--color-surface-muted)", border: "1px solid var(--color-border)", color: "var(--color-ink)" }}
                    >
                      {window.location.origin}/signup?ref={referralCode}
                    </div>
                    <button
                      onClick={copyReferral}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap flex-shrink-0"
                      style={{ background: copied ? "var(--color-success)" : "var(--color-ink)" }}
                    >
                      <i className={`${copied ? "ri-check-line" : "ri-file-copy-line"} text-sm`} />
                      {copied ? "Copied!" : "Copy link"}
                    </button>
                  </div>
                </div>
              )}

              {/* 3 first actions */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-8">
                {[
                  { icon: "ri-tools-line", label: "Add your rig", desc: "Set up your system", href: "/rigs", color: tierCfg.color },
                  { icon: "ri-robot-line", label: "Ask Watt", desc: "Your first question", href: "/support-hub", color: "var(--color-success)" },
                  { icon: "ri-group-line", label: "Meet the community", desc: "Say hello", href: "/community-hub", color: "var(--color-warning-alt)" },
                ].map((action) => (
                  <Link
                    key={action.label}
                    to={action.href}
                    className="flex flex-col items-center text-center gap-2 p-4 rounded-xl border cursor-pointer transition-all hover:scale-[1.02]"
                    style={{ background: "var(--color-surface)", borderColor: "var(--color-border)" }}
                  >
                    <div
                      className="w-10 h-10 flex items-center justify-center rounded-xl"
                      style={{ background: `${action.color}12` }}
                    >
                      <i className={`${action.icon} text-lg`} style={{ color: action.color }} />
                    </div>
                    <div>
                      <div className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{action.label}</div>
                      <div className="text-xs" style={{ color: "var(--color-ink-faint)" }}>{action.desc}</div>
                    </div>
                  </Link>
                ))}
              </div>

              <p className="text-sm text-center" style={{ color: "var(--color-ink-muted)" }}>
                Taking you to your dashboard in a moment…
              </p>
            </>
          )}
        </div>
      </div>
    </PageShell>
  );
}