/**
 * useAnalytics — GA4 + Plausible + PostHog instrumentation
 * Tracks page views, feature usage, conversion funnels, and custom events
 * Respects Do Not Track and GDPR consent
 */
import { useEffect, useCallback, useRef } from "react";
import { useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";

// ─── Configuration ──────────────────────────────────────────────────────────
const GA4_ID = import.meta.env.VITE_GA4_MEASUREMENT_ID || "";
const PLAUSIBLE_DOMAIN = "diyoffgridadvisor.com";
const PLAUSIBLE_SCRIPT = "https://plausible.io/js/script.js";
const POSTHOG_KEY = import.meta.env.VITE_POSTHOG_KEY || "";
const POSTHOG_HOST = "https://us.i.posthog.com";

// ─── Types ──────────────────────────────────────────────────────────────────
export type AnalyticsEvent =
  | "page_view"
  | "feature_used"
  | "tool_completed"
  | "conversion_step"
  | "error_occurred"
  | "engagement"
  | "subscription_event"
  | "community_action"
  | "build_action";

interface EventPayload {
  event: AnalyticsEvent;
  properties: Record<string, unknown>;
  timestamp: string;
}

// ─── Consent Check ────────────────────────────────────────────────────────────
function hasAnalyticsConsent(): boolean {
  try {
    // Check DNT
    if (navigator.doNotTrack === "1") return false;
    // Check stored consent
    const consent = localStorage.getItem("cookie-consent");
    if (consent === "accepted") return true;
    if (consent === "rejected") return false;
    // Default: allow (non-EU users)
    return true;
  } catch { return false; }
}

// ─── GA4 gtag wrapper ────────────────────────────────────────────────────────
function ga4Event(eventName: string, params?: Record<string, unknown>) {
  if (!hasAnalyticsConsent()) return;
  try {
    if (typeof window.gtag === "function") {
      const clean: Record<string, string | number | boolean | null> = {};
      for (const [k, v] of Object.entries(params ?? {})) {
        if (v === null || v === undefined) continue;
        if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") {
          clean[k] = v;
        } else {
          clean[k] = JSON.stringify(v).slice(0, 100);
        }
      }
      window.gtag("event", eventName, clean);
    }
  } catch { /* ignore */ }
}

// ─── Plausible ────────────────────────────────────────────────────────────────
function plausible(event: string, props?: Record<string, unknown>) {
  if (!hasAnalyticsConsent()) return;
  // @ts-expect-error — plausible global
  const fn = window.plausible;
  if (typeof fn === "function") {
    try { fn(event, { props }); } catch { /* ignore */ }
  }
}

// ─── PostHog ──────────────────────────────────────────────────────────────────
interface PostHogInstance {
  capture: (event: string, props?: Record<string, unknown>) => void;
  identify: (id: string, props?: Record<string, unknown>) => void;
  reset: () => void;
  opt_in_capturing: () => void;
  opt_out_capturing: () => void;
}

let posthogInstance: PostHogInstance | null = null;

async function initPostHog(): Promise<PostHogInstance | null> {
  if (!POSTHOG_KEY || !hasAnalyticsConsent()) return null;
  if (posthogInstance) return posthogInstance;

  try {
    const { posthog } = await import("posthog-js");
    posthog.init(POSTHOG_KEY, {
      api_host: POSTHOG_HOST,
      capture_pageview: false, // We handle this manually
      capture_pageleave: true,
      autocapture: false, // Manual event tracking only
      session_recording: { maskAllInputs: true, maskTextSelector: "[data-sensitive]" },
      loaded: (ph: PostHogInstance) => { posthogInstance = ph; },
    });
    return posthog;
  } catch {
    return null;
  }
}

function capturePostHog(event: string, props?: Record<string, unknown>) {
  if (!hasAnalyticsConsent()) return;
  posthogInstance?.capture(event, props);
}

// ─── Buffer for offline events ──────────────────────────────────────────────
const eventBuffer: EventPayload[] = [];
const MAX_BUFFER = 100;

function bufferEvent(payload: EventPayload) {
  eventBuffer.push(payload);
  if (eventBuffer.length > MAX_BUFFER) eventBuffer.shift();
}

// ─── Hook ────────────────────────────────────────────────────────────────────
// Standalone conversion tracker for non-hook contexts
export function trackConversion(step: string, extraProps?: Record<string, unknown>) {
  const payload: EventPayload = {
    event: "conversion_step",
    properties: { step, funnel: getFunnelName(window.location.pathname), ...extraProps },
    timestamp: new Date().toISOString(),
  };
  ga4Event("conversion_step", { event_category: "conversion", event_label: step, ...extraProps });
  plausible("conversion_step", payload.properties);
  capturePostHog("conversion_step", payload.properties);
  bufferEvent(payload);
}

export function useAnalytics() {
  const { pathname } = useLocation();
  const { user, profile } = useAuth();
  const initRef = useRef(false);
  const sessionStartRef = useRef(Date.now());

  // Initialize on mount
  useEffect(() => {
    if (initRef.current) return;
    initRef.current = true;

    // Load Plausible
    if (hasAnalyticsConsent() && !document.querySelector('script[data-plausible]')) {
      const script = document.createElement("script");
      script.src = PLAUSIBLE_SCRIPT;
      script.defer = true;
      script.setAttribute("data-domain", PLAUSIBLE_DOMAIN);
      script.setAttribute("data-plausible", "true");
      document.head.appendChild(script);
    }

    // Init PostHog
    initPostHog().catch(() => {});
  }, []);

  // Track page views
  useEffect(() => {
    if (!hasAnalyticsConsent()) return;

    const props = {
      path: pathname,
      page_category: getPageCategory(pathname),
      user_tier: profile?.role || "anonymous",
      has_active_rig: !!localStorage.getItem("offgrid_active_setup"),
    };

    ga4Event("page_view", { page_path: pathname, page_category: props.page_category, user_tier: props.user_tier });
    plausible("pageview", props);
    capturePostHog("$pageview", props);

    // Session duration tracking
    const duration = Date.now() - sessionStartRef.current;
    if (duration > 30000) { // Only after 30s of engagement
      ga4Event("engagement_session", { duration_ms: duration, page_path: pathname, engagement_time_msec: duration });
      capturePostHog("engagement_session", { duration_ms: duration, path: pathname });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  // Identify user when auth changes — also set GA4 user properties for segmentation
  useEffect(() => {
    if (!hasAnalyticsConsent() || !user) return;
    const tier = profile?.role || "scout";
    const contributorLevel = (profile as Record<string, unknown>)?.contributor_level as string | null;
    const props = {
      email: user.email,
      tier,
      region: (profile as Record<string, unknown>)?.region as string || "unknown",
      contributor_level: contributorLevel ?? "scout",
    };
    const hasActiveRig = !!localStorage.getItem("offgrid_active_setup");
    // Send identify event to PostHog
    posthogInstance?.identify(user.id, props);
    // GA4: send user properties via config so they persist across sessions
    if (typeof window.gtag === "function" && GA4_ID) {
      try {
        window.gtag("config", GA4_ID, {
          user_id: user.id,
          user_properties: {
            user_tier: { value: tier },
            user_region: { value: props.region },
            has_active_rig: { value: String(hasActiveRig) },
            contributor_level: { value: contributorLevel ?? "scout" },
          },
        });
      } catch { /* ignore */ }
    }
    // Also fire an explicit identify event for backward compatibility
    ga4Event("identify", { user_id: user.id, user_tier: tier, user_region: props.region, contributor_level: contributorLevel ?? "scout", method: "supabase_auth" });
  }, [user, profile]);

  const track = useCallback((event: AnalyticsEvent, properties: Record<string, unknown> = {}) => {
    const payload: EventPayload = {
      event,
      properties: { ...properties, path: pathname, user_tier: profile?.role || "anonymous" },
      timestamp: new Date().toISOString(),
    };

    ga4Event(event, { event_category: getPageCategory(pathname), ...properties });
    plausible(event, payload.properties);
    capturePostHog(event, payload.properties);
    bufferEvent(payload);

    // Also send to Supabase for our own analytics
    if (navigator.onLine) {
      import("@/lib/supabase").then(({ supabase }) => {
        Promise.resolve(
          supabase.from("usage_events").insert({
            event_type: event,
            event_data: payload.properties,
            page_path: pathname,
            user_id: user?.id || null,
          })
        ).catch(() => {});
      });
    }
  }, [pathname, profile, user]);

  const trackConversion = useCallback((step: string, value?: number) => {
    track("conversion_step", { step, value, funnel: getFunnelName(pathname) });
  }, [track]);

  const trackError = useCallback((error: Error, context?: string) => {
    track("error_occurred", {
      error_message: error.message,
      error_stack: error.stack?.slice(0, 500),
      context,
    });
  }, [track]);

  const trackFeature = useCallback((featureName: string, action: string) => {
    track("feature_used", { feature: featureName, action });
  }, [track]);

  const trackToolCompletion = useCallback((toolName: string, resultSummary: Record<string, unknown>) => {
    track("tool_completed", { tool: toolName, ...resultSummary });
  }, [track]);

  const trackScrollDepth = useCallback((depth: number, pagePath?: string) => {
    const dp = Math.round(depth * 100);
    ga4Event("scroll", { percent_scrolled: dp, page_path: pagePath ?? pathname });
    plausible("scroll", { percent_scrolled: dp, path: pagePath ?? pathname });
    capturePostHog("scroll", { percent_scrolled: dp, path: pagePath ?? pathname });
    bufferEvent({ event: "engagement", properties: { action: "scroll_depth", percent_scrolled: dp, path: pagePath ?? pathname }, timestamp: new Date().toISOString() });
  }, [pathname]);

  const trackPurchase = useCallback((params: {
    transaction_id: string;
    value: number;
    currency: string;
    items: Array<{ item_id: string; item_name: string; item_category?: string; price: number; quantity: number }>;
  }) => {
    ga4Event("purchase", params);
    plausible("purchase", params);
    capturePostHog("purchase", params);
    bufferEvent({ event: "purchase", properties: params, timestamp: new Date().toISOString() });
  }, []);

  const trackBeginCheckout = useCallback((params: {
    value: number;
    currency: string;
    tier: string;
    billing: string;
  }) => {
    ga4Event("begin_checkout", params);
    plausible("begin_checkout", params);
    capturePostHog("begin_checkout", params);
    bufferEvent({ event: "begin_checkout", properties: params, timestamp: new Date().toISOString() });
  }, []);

  const trackAddPaymentInfo = useCallback((params: { tier: string; billing: string }) => {
    ga4Event("add_payment_info", params);
    plausible("add_payment_info", params);
    capturePostHog("add_payment_info", params);
    bufferEvent({ event: "add_payment_info", properties: params, timestamp: new Date().toISOString() });
  }, []);

  const trackSignUp = useCallback((params: { method: string; tier?: string }) => {
    ga4Event("sign_up", { method: params.method, tier: params.tier ?? "scout" });
    plausible("sign_up", params);
    capturePostHog("sign_up", params);
    bufferEvent({ event: "sign_up", properties: params, timestamp: new Date().toISOString() });
  }, []);

  const trackLogin = useCallback((params: { method: string; tier?: string }) => {
    ga4Event("login", { method: params.method, tier: params.tier ?? "scout" });
    plausible("login", params);
    capturePostHog("login", params);
    bufferEvent({ event: "login", properties: params, timestamp: new Date().toISOString() });
  }, []);

  const trackSearch = useCallback((params: { search_term: string; result_count?: number }) => {
    ga4Event("search", { search_term: params.search_term.slice(0, 100), result_count: params.result_count ?? -1 });
    plausible("search", params);
    capturePostHog("search", params);
    bufferEvent({ event: "search", properties: params, timestamp: new Date().toISOString() });
  }, []);

  const trackFileDownload = useCallback((params: { file_name: string; file_extension: string; content_type?: string }) => {
    ga4Event("file_download", { file_name: params.file_name, file_extension: params.file_extension, content_type: params.content_type ?? "document" });
    plausible("file_download", params);
    capturePostHog("file_download", params);
    bufferEvent({ event: "file_download", properties: params, timestamp: new Date().toISOString() });
  }, []);

  const trackSelectContent = useCallback((params: { content_type: string; item_id?: string; item_name?: string }) => {
    ga4Event("select_content", { content_type: params.content_type, item_id: params.item_id ?? "", item_name: params.item_name ?? "" });
    plausible("select_content", params);
    capturePostHog("select_content", params);
    bufferEvent({ event: "select_content", properties: params, timestamp: new Date().toISOString() });
  }, []);

  const trackViewItemList = useCallback((params: { item_list_name: string; item_list_id?: string; items?: Array<{ item_id: string; item_name: string }> }) => {
    ga4Event("view_item_list", { item_list_name: params.item_list_name, item_list_id: params.item_list_id ?? "", items: JSON.stringify(params.items ?? []).slice(0, 200) });
    plausible("view_item_list", params);
    capturePostHog("view_item_list", params);
    bufferEvent({ event: "view_item_list", properties: params, timestamp: new Date().toISOString() });
  }, []);

  const trackGenerateLead = useCallback((params: { value?: number; currency?: string; content_name?: string }) => {
    ga4Event("generate_lead", { value: params.value ?? 0, currency: params.currency ?? "USD", content_name: params.content_name ?? "" });
    plausible("generate_lead", params);
    capturePostHog("generate_lead", params);
    bufferEvent({ event: "generate_lead", properties: params, timestamp: new Date().toISOString() });
  }, []);

  const trackViewItem = useCallback((params: {
    item_id: string;
    item_name: string;
    item_category?: string;
    price: number;
    currency: string;
  }) => {
    ga4Event("view_item", params);
    plausible("view_item", params);
    capturePostHog("view_item", params);
  }, []);

  return {
    track,
    trackConversion,
    trackError,
    trackFeature,
    trackToolCompletion,
    trackScrollDepth,
    trackPurchase,
    trackBeginCheckout,
    trackAddPaymentInfo,
    trackSignUp,
    trackViewItem,
    trackLogin,
    trackSearch,
    trackFileDownload,
    trackSelectContent,
    trackViewItemList,
    trackGenerateLead,
    isConsentGiven: hasAnalyticsConsent(),
  };
}

// ─── Helpers ────────────────────────────────────────────────────────────────
function getPageCategory(path: string): string {
  if (path === "/") return "home";
  if (path.includes("load") || path.includes("calc")) return "tool";
  if (path.includes("learn") || path.includes("guide") || path.includes("basics")) return "learn";
  if (path.includes("community")) return "community";
  if (path.includes("trip") || path.includes("camp")) return "travel";
  if (path.includes("rig") || path.includes("build") || path.includes("system")) return "build";
  if (path.includes("admin") || path.includes("moderat") || path.includes("test")) return "admin";
  if (path.includes("profile") || path.includes("setting")) return "account";
  if (path.includes("price") || path.includes("market")) return "commerce";
  return "other";
}

function getFunnelName(path: string): string {
  if (path.includes("pricing")) return "subscription";
  if (path.includes("auth") || path.includes("signup")) return "signup";
  if (path.includes("consult")) return "consultation";
  if (path.includes("wizard")) return "build_creation";
  return "general";
}