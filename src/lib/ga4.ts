/**
 * ga4.ts — Non-React GA4 event dispatcher
 * Use this when you need to fire events outside of React hooks
 * (e.g., inside edge function callbacks, service workers, or library code).
 */

export function hasAnalyticsConsent(): boolean {
  try {
    if (navigator.doNotTrack === "1") return false;
    const consent = localStorage.getItem("cookie-consent");
    if (consent === "accepted") return true;
    if (consent === "rejected") return false;
    return true;
  } catch { return false; }
}

export function ga4Event(
  eventName: string,
  params?: Record<string, unknown>
) {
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
  } catch { /* ignore — analytics should never block UX */ }
}

// ─── Funnel-specific helpers ─────────────────────────────────────────────────
export function ga4SignUp(method: string, tier?: string) {
  ga4Event("sign_up", { method, tier: tier ?? "free" });
}

export function ga4BeginCheckout(value: number, currency: string, tier: string, billing: string) {
  ga4Event("begin_checkout", { value, currency, tier, billing });
}

export function ga4AddPaymentInfo(tier: string, billing: string) {
  ga4Event("add_payment_info", { tier, billing });
}

export function ga4Purchase(
  transactionId: string,
  value: number,
  currency: string,
  items: Array<{
    item_id: string;
    item_name: string;
    item_category?: string;
    price: number;
    quantity: number;
  }>
) {
  ga4Event("purchase", { transaction_id: transactionId, value, currency, items });
}

export function ga4ViewItem(params: {
  item_id: string;
  item_name: string;
  item_category?: string;
  price: number;
  currency: string;
}) {
  ga4Event("view_item", params);
}

export function ga4Conversion(step: string, funnel?: string, extra?: Record<string, unknown>) {
  ga4Event("conversion_step", { event_label: step, funnel: funnel ?? "general", ...extra });
}

export function ga4FeatureUsed(feature: string, action: string) {
  ga4Event("feature_used", { feature, action });
}

export function ga4ToolCompleted(tool: string, extra?: Record<string, unknown>) {
  ga4Event("tool_completed", { tool, ...extra });
}

export function ga4Error(errorMessage: string, context?: string) {
  ga4Event("error_occurred", { error_message: errorMessage.slice(0, 100), context: context ?? "unknown" });
}

export function ga4Login(method: string, tier?: string) {
  ga4Event("login", { method, tier: tier ?? "free" });
}

export function ga4Search(searchTerm: string, resultCount?: number) {
  ga4Event("search", { search_term: searchTerm.slice(0, 100), result_count: resultCount ?? -1 });
}

export function ga4FileDownload(fileName: string, fileExtension: string, contentType?: string) {
  ga4Event("file_download", { file_name: fileName, file_extension: fileExtension, content_type: contentType ?? "document" });
}

export function ga4SelectContent(contentType: string, itemId?: string, itemName?: string) {
  ga4Event("select_content", { content_type: contentType, item_id: itemId ?? "", item_name: itemName ?? "" });
}

export function ga4ViewItemList(itemListName: string, itemListId?: string, items?: Array<{ item_id: string; item_name: string }>) {
  ga4Event("view_item_list", { item_list_name: itemListName, item_list_id: itemListId ?? "", items: JSON.stringify(items ?? []).slice(0, 200) });
}

export function ga4GenerateLead(value?: number, currency?: string, contentName?: string) {
  ga4Event("generate_lead", { value: value ?? 0, currency: currency ?? "USD", content_name: contentName ?? "" });
}