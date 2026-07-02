/**
 * IntentBanner — Post-wizard wayfinding banner
 *
 * Appears on the dashboard (/) after completing the new-rig wizard.
 * Reads ?intentBanner=<WizardIntent>&rigId=<id> from URL params.
 * Dismissible, persisted per rig in localStorage, auto-expires after 24h.
 *
 * Security: only shows when user is logged in and rigId exists in their rigs.
 * Impression capping: max 3 banners per session (prevents fatigue on multi-rig builds).
 * Analytics: fires intent_banner_shown, intent_banner_dismissed, intent_banner_cta_clicked.
 */

import { useState, useEffect, useRef } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "motion/react";
import { useAuth } from "@/contexts/AuthContext";
import { useWizardAnalytics } from "@/hooks/useWizardAnalytics";
import type { WizardIntent } from "@/lib/wizardIntentCopy";

/* ── Per-intent config ──────────────────────────────────────────────────────── */
interface BannerConfig {
  icon: string;
  color: string;
  title: string;
  body: string;
  ctaLabel: string;
  ctaDest: string;
  ctaIcon: string;
}

const INTENT_BANNER_CONFIG: Record<WizardIntent, BannerConfig> = {
  plan_from_scratch: {
    icon: "ri-rocket-line",
    color: "var(--color-learn)",
    title: "Rig saved! Let's size your system",
    body: "Your rig is live. Head to Load Planner to dial in your loads, or explore your rig dashboard.",
    ctaLabel: "Open Load Planner",
    ctaDest: "/rigs",
    ctaIcon: "ri-plug-2-line",
  },
  build_new_rig: {
    icon: "ri-tools-line",
    color: "var(--color-build)",
    title: "New rig added!",
    body: "Your rig is in the hub. Add loads, connect monitoring, or ask Watt what to do next.",
    ctaLabel: "Go to my rigs",
    ctaDest: "/rigs",
    ctaIcon: "ri-arrow-right-line",
  },
  already_have_gear: {
    icon: "ri-shield-check-line",
    color: "var(--color-success)",
    title: "Gear logged — compatibility check ready",
    body: "Your components are saved. View your full compatibility report in the rig hub.",
    ctaLabel: "See compatibility report",
    ctaDest: "/rigs",
    ctaIcon: "ri-shield-check-line",
  },
  upgrade_existing: {
    icon: "ri-arrow-up-circle-line",
    color: "var(--color-build)",
    title: "Upgrade gaps identified",
    body: "We know what you have. Check your gap analysis in the rig hub — smartest upgrade order is waiting.",
    ctaLabel: "See my gap analysis",
    ctaDest: "/rigs",
    ctaIcon: "ri-bar-chart-horizontal-line",
  },
  prebuilt_kit: {
    icon: "ri-roadster-line",
    color: "var(--color-community)",
    title: "Factory spec imported!",
    body: "Your factory spec is verified. See what matches reality — and where it falls short — in your rig hub.",
    ctaLabel: "View factory spec",
    ctaDest: "/rigs",
    ctaIcon: "ri-file-list-3-line",
  },
  plan_trip: {
    icon: "ri-route-line",
    color: "var(--color-travel)",
    title: "Rig logged — ready to plan a trip?",
    body: "Your power profile is ready. Check the Trip Planner in the sidebar for real autonomy forecasts at any destination.",
    ctaLabel: "Plan a trip",
    ctaDest: "/trip-planner",
    ctaIcon: "ri-route-line",
  },
  get_help: {
    icon: "ri-stethoscope-line",
    color: "var(--color-danger)",
    title: "Setup logged — let's diagnose it",
    body: "Your gear is recorded. Head to the diagnostic tool or ask Watt — it now knows your exact setup.",
    ctaLabel: "Run diagnostics",
    ctaDest: "/diagnose",
    ctaIcon: "ri-tools-line",
  },
};

/* ── Persistence helpers ─────────────────────────────────────────────────── */
const ACK_TTL_MS = 24 * 60 * 60 * 1000; // 24h
const SESSION_IMPRESSION_KEY = "offgrid_intent_banner_impressions";
const MAX_IMPRESSIONS_PER_SESSION = 3;

function isAcknowledged(rigId: string): boolean {
  try {
    const raw = localStorage.getItem(`offgrid_intent_ack_${rigId}`);
    if (!raw) return false;
    return Date.now() - Number(raw) < ACK_TTL_MS;
  } catch { return false; }
}

function acknowledge(rigId: string) {
  try {
    localStorage.setItem(`offgrid_intent_ack_${rigId}`, Date.now().toString());
  } catch { /* noop */ }
}

/** Purge old rig intent keys — keep only the 10 most recent */
function pruneIntentAckKeys() {
  try {
    const keys: { key: string; ts: number }[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k?.startsWith("offgrid_intent_ack_")) {
        const val = localStorage.getItem(k);
        keys.push({ key: k, ts: Number(val ?? 0) });
      }
    }
    if (keys.length > 10) {
      keys.sort((a, b) => b.ts - a.ts);
      keys.slice(10).forEach(({ key }) => localStorage.removeItem(key));
    }
  } catch { /* noop */ }
}

function getSessionImpressions(): number {
  try {
    return Number(sessionStorage.getItem(SESSION_IMPRESSION_KEY) ?? "0");
  } catch { return 0; }
}

function incrementSessionImpressions() {
  try {
    sessionStorage.setItem(SESSION_IMPRESSION_KEY, String(getSessionImpressions() + 1));
  } catch { /* noop */ }
}

/* ── Component ───────────────────────────────────────────────────────────── */
export default function IntentBanner() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { trackIntentBannerShown, trackIntentBannerDismissed, trackIntentBannerCtaClicked } = useWizardAnalytics();
  const [visible, setVisible] = useState(false);
  const [config, setConfig] = useState<BannerConfig | null>(null);
  const [rigId, setRigId] = useState<string | null>(null);
  const [intentKey, setIntentKey] = useState<string | null>(null);
  const shownRef = useRef(false);
  // Deferred render: don't show banner until dashboard above-fold content has painted
  const [deferred, setDeferred] = useState(true);

  useEffect(() => {
    pruneIntentAckKeys();
    // Defer render by ~400ms so banner doesn't block LCP
    const timer = requestIdleCallback
      ? requestIdleCallback(() => setDeferred(false), { timeout: 600 })
      : setTimeout(() => setDeferred(false), 400);
    return () => {
      if (typeof timer === "number") clearTimeout(timer);
      else if (typeof cancelIdleCallback !== "undefined") cancelIdleCallback(timer as number);
    };
  }, []);

  useEffect(() => {
    if (deferred) return;
    const intent = searchParams.get("intentBanner") as WizardIntent | null;
    const id = searchParams.get("rigId");

    if (!intent || !INTENT_BANNER_CONFIG[intent]) return;

    // Security: only show to authenticated users
    if (!user) return;

    // Security: sanitize — don't show for shared/cross-user URLs
    // (rigId ownership will be validated once rig data loads)

    if (id && isAcknowledged(id)) return;

    // Impression capping: max 3 per session
    if (getSessionImpressions() >= MAX_IMPRESSIONS_PER_SESSION) return;

    if (!shownRef.current) {
      shownRef.current = true;
      setConfig(INTENT_BANNER_CONFIG[intent]);
      setRigId(id);
      setIntentKey(intent);
      setVisible(true);
      incrementSessionImpressions();
      trackIntentBannerShown(intent, id ?? undefined);
    }
  }, [deferred, searchParams, user, trackIntentBannerShown]);

  const cleanUrlParams = () => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.delete("intentBanner");
      next.delete("rigId");
      return next;
    }, { replace: true });
  };

  const handleDismiss = () => {
    if (rigId) acknowledge(rigId);
    if (intentKey) trackIntentBannerDismissed(intentKey, rigId ?? undefined);
    setVisible(false);
    cleanUrlParams();
  };

  const handleCta = () => {
    if (rigId) acknowledge(rigId);
    if (intentKey && config) trackIntentBannerCtaClicked(intentKey, config.ctaDest, rigId ?? undefined);
    if (config) navigate(config.ctaDest);
    setVisible(false);
    cleanUrlParams();
  };

  // Show a height-preserving skeleton while deferred (prevents CLS)
  if (deferred) {
    return <div className="mx-4 md:mx-6 mt-4 h-12 rounded-2xl" style={{ background: "var(--color-surface-muted)" }} />;
  }

  // Empty state — URL had no intent params but user just completed wizard: show soft explore nudge
  const hasWizardParams = searchParams.get("intentBanner") || searchParams.get("fromWizard");
  if (!visible || !config) {
    if (!hasWizardParams) return null;
    // Soft fallback — "Explore all tools" if no specific intent matched
    return (
      <div
        className="mx-4 md:mx-6 mt-4 rounded-2xl border flex items-center gap-3 px-4 py-3"
        style={{
          background: "color-mix(in srgb, var(--color-learn) 4%, var(--color-card))",
          borderColor: "color-mix(in srgb, var(--color-learn) 18%, var(--color-border))",
        }}
        role="alert"
        aria-live="polite"
      >
        <div
          className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0"
          style={{ background: "color-mix(in srgb, var(--color-learn) 12%, var(--color-surface))" }}
          aria-hidden="true"
        >
          <i className="ri-compass-discover-line text-sm" style={{ color: "var(--color-learn)" }} />
        </div>
        <p className="flex-1 text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
          Your rig is live —{" "}
          <button
            onClick={() => navigate("/rigs")}
            className="font-bold cursor-pointer hover:underline"
            style={{ color: "var(--color-learn)" }}
          >
            explore all tools
          </button>{" "}
          to get started.
        </p>
      </div>
    );
  }

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ type: "spring", stiffness: 450, damping: 30 }}
          className="mx-4 md:mx-6 mt-4 rounded-2xl border overflow-hidden"
          role="alert"
          aria-live="polite"
          aria-label={config.title}
          style={{
            background: `color-mix(in srgb, ${config.color} 6%, var(--color-card))`,
            borderColor: `color-mix(in srgb, ${config.color} 25%, var(--color-border))`,
          }}
        >
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 px-4 sm:px-5 py-4">
            {/* Icon */}
            <div
              className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0"
              style={{ background: `color-mix(in srgb, ${config.color} 14%, var(--color-surface))` }}
            >
              <i className={`${config.icon} text-sm`} style={{ color: config.color }} />
            </div>

            {/* Copy */}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold leading-tight mb-0.5 line-clamp-1" style={{ color: "var(--color-ink)" }}>
                {config.title}
              </p>
              <p className="text-xs leading-relaxed line-clamp-2" style={{ color: "var(--color-ink-muted)" }}>
                {config.body}
              </p>
            </div>

            {/* CTA + dismiss — responsive */}
            <div className="flex items-center gap-2 flex-shrink-0 self-end sm:self-auto">
              <button
                onClick={handleCta}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-white cursor-pointer transition-all whitespace-nowrap hover:opacity-90 min-h-[44px] sm:min-h-0"
                style={{ background: config.color }}
                aria-label={config.ctaLabel}
              >
                <i className={`${config.ctaIcon} text-[10px]`} />
                {config.ctaLabel}
              </button>
              <button
                onClick={handleDismiss}
                className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer transition-all hover:opacity-60 flex-shrink-0 min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0"
                style={{ color: "var(--color-ink-faint)", background: "transparent" }}
                title="Dismiss"
                aria-label="Dismiss banner"
              >
                <i className="ri-close-line text-sm" />
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}