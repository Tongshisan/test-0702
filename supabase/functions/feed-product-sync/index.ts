import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

interface FeedConfig {
  id: string;
  url: string;
  brand: string;
  category: string;
  region_code: string;
  active: boolean;
  last_synced_at: string | null;
  last_products_count: number | null;
  selector?: string;
}

interface SyncResult {
  feedId: string;
  brand: string;
  url: string;
  success: boolean;
  productsFound: number;
  newProducts: number;
  error?: string;
  htmlLength: number;
}

async function fetchFeedPage(url: string): Promise<{ success: boolean; text: string; error?: string; status?: number }> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    const res = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
      },
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (!res.ok) {
      return { success: false, text: "", status: res.status, error: `HTTP ${res.status}: ${res.statusText}` };
    }

    const text = await res.text();
    return { success: true, text };
  } catch (err) {
    return { success: false, text: "", error: String(err) };
  }
}

function extractProductUrls(html: string, baseUrl: string, brand: string): Array<{ url: string; title: string }> {
  const products: Array<{ url: string; title: string }> = [];
  const seen = new Set<string>();

  // Match <a> tags with href containing "/products/" or similar patterns
  const linkRegex = /<a[^>]+href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let match;

  while ((match = linkRegex.exec(html)) !== null) {
    let href = match[1];
    const innerHtml = match[2];

    // Skip non-product links
    if (href.includes("/cart") || href.includes("/account") || href.includes("/search")) continue;
    if (!href.includes("/products/") && !href.includes("/collections/")) continue;

    // Resolve relative URLs
    if (href.startsWith("/")) {
      const base = new URL(baseUrl);
      href = `${base.protocol}//${base.host}${href}`;
    } else if (!href.startsWith("http")) {
      href = new URL(href, baseUrl).href;
    }

    if (seen.has(href)) continue;
    seen.add(href);

    // Extract title from inner HTML (strip tags)
    const title = innerHtml
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 120);

    if (title.length > 3) {
      products.push({ url: href, title });
    }
  }

  return products.slice(0, 50);
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    const supabase = createClient(supabaseUrl, supabaseKey);

    const body = await req.json();
    const feedId = body.feedId;
    const manualUrl = body.manualUrl;
    const manualBrand = body.manualBrand;
    const manualCategory = body.manualCategory;
    const regionCode = body.regionCode?.toUpperCase() ?? "";

    const start = Date.now();
    const results: SyncResult[] = [];
    let feeds: FeedConfig[] = [];

    if (manualUrl) {
      feeds = [{
        id: "manual",
        url: manualUrl,
        brand: manualBrand ?? "Unknown",
        category: manualCategory ?? "",
        region_code: regionCode,
        active: true,
        last_synced_at: null,
        last_products_count: null,
      }];
    } else if (feedId) {
      const { data } = await supabase
        .from("brand_feeds")
        .select("*")
        .eq("id", feedId)
        .eq("active", true)
        .maybeSingle();
      if (data) feeds = [data as FeedConfig];
    } else {
      const { data } = await supabase
        .from("brand_feeds")
        .select("*")
        .eq("active", true)
        .order("last_synced_at", { ascending: true })
        .limit(10);
      feeds = (data ?? []) as FeedConfig[];
    }

    for (const feed of feeds) {
      const fetchResult = await fetchFeedPage(feed.url);

      if (!fetchResult.success) {
        results.push({
          feedId: feed.id,
          brand: feed.brand,
          url: feed.url,
          success: false,
          productsFound: 0,
          newProducts: 0,
          error: fetchResult.error,
          htmlLength: 0,
        });
        continue;
      }

      const products = extractProductUrls(fetchResult.text, feed.url, feed.brand);
      const productUrls = products.map((p) => p.url);

      // Check which products already exist
      const { data: existing } = await supabase
        .from("products")
        .select("affiliate_url")
        .in("affiliate_url", productUrls.slice(0, 30))
        .limit(50);

      const existingUrls = new Set((existing ?? []).map((e) => e.affiliate_url));
      const newProducts = products.filter((p) => !existingUrls.has(p.url));

      // Update feed record
      if (feed.id !== "manual") {
        await supabase
          .from("brand_feeds")
          .update({
            last_synced_at: new Date().toISOString(),
            last_products_count: products.length,
            updated_at: new Date().toISOString(),
          })
          .eq("id", feed.id);
      }

      results.push({
        feedId: feed.id,
        brand: feed.brand,
        url: feed.url,
        success: true,
        productsFound: products.length,
        newProducts: newProducts.length,
        htmlLength: fetchResult.text.length,
      });

      // If new products found, log to seed_audit_log
      if (newProducts.length > 0) {
        await supabase.from("seed_audit_log").insert({
          triggered_by: "feed-sync",
          mode: "feed_poll",
          inserted: 0,
          updated: 0,
          skipped: products.length - newProducts.length,
          errors: { newProducts: newProducts.map((p) => ({ url: p.url, title: p.title })) },
          duration_ms: Date.now() - start,
          notes: `${feed.brand} feed: ${products.length} found, ${newProducts.length} new`,
        });
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        feedsChecked: feeds.length,
        results,
        durationMs: Date.now() - start,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("feed-product-sync error:", err);
    return new Response(
      JSON.stringify({ error: err.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});