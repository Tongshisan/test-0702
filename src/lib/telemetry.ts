/**
 * trackEvent — lightweight telemetry for dashboard interactions
 * Non-blocking. Best-effort. No PII.
 */
export function trackEvent(event: string, props?: Record<string, unknown>): void {
  try {
    // Fire-and-forget to edge function
    const payload = {
      event,
      props,
      path: window.location.pathname,
      ts: Date.now(),
    };
    // Lazy import supabase to avoid circular deps
    import("@/lib/supabase").then(({ supabase }) => {
      supabase.functions.invoke("telemetry", { body: payload }).catch(() => {});
    }).catch(() => {});
  } catch {
    // Telemetry should never break the app
  }
}