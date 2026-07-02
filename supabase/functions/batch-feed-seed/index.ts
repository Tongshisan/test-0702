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
  region_code: string;
  active: boolean;
}

interface FeedSyncResult {
  brand: string;
  url: string;
  productsFound: number;
  newProducts: number;
  error?: string;
}

interface ParsedProduct {
  brand: string;
  model_name: string;
  category: string;
  specs: Record<string, unknown>;
  affiliate_url?: string;
  image_url?: string;
  confidence: "high" | "medium" | "low";
  parse_issues?: string[];
  [key: string]: unknown;
}

const FUNCTIONS_BASE = Deno.env.get("SUPABASE_URL") + "/functions/v1";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

async function callEdgeFunction(name: string, body: Record<string, unknown>): Promise<Record<string, unknown>> {
  const res = await fetch(`${FUNCTIONS_BASE}/${name}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${SERVICE_KEY}`,
      "x-supabase-auth": "service_role",
    },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(`${name} failed: ${data.error ?? res.statusText}`);
  }
  return data;
}

async function feedSync(supabase: ReturnType<typeof createClient>, feedId?: string, limitFeeds?: number): Promise<FeedSyncResult[]> {
  let feeds: FeedConfig[] = [];
  if (feedId) {
    const { data } = await supabase.from("brand_feeds").select("id,url,brand,region_code,active").eq("id", feedId).eq("active", true).maybeSingle();
    if (data) feeds = [data as FeedConfig];
  } else {
    const { data } = await supabase.from("brand_feeds").select("id,url,brand,region_code,active").eq("active", true).order("last_synced_at", { ascending: true, nullsFirst: true }).limit(limitFeeds ?? 10);
    feeds = (data ?? []) as FeedConfig[];
  }
  const results: FeedSyncResult[] = [];
  for (const feed of feeds) {
    try {
      const data = await callEdgeFunction("feed-product-sync", { feedId: feed.id });
      const r = (data.results as Array<Record<string, unknown>>)?.[0];
      results.push({
        brand: feed.brand,
        url: feed.url,
        productsFound: Number(r?.productsFound ?? 0),
        newProducts: Number(r?.newProducts ?? 0),
        error: r?.error as string | undefined,
      });
    } catch (err) {
      results.push({ brand: feed.brand, url: feed.url, productsFound: 0, newProducts: 0, error: String(err) });
    }
  }
  return results;
}

async function parseAndImportNewProducts(
  supabase: ReturnType<typeof createClient>,
  feedResults: FeedSyncResult[],
  maxNewPerFeed: number
): Promise<Record<string, unknown>> {
  const allParsed: ParsedProduct[] = [];
  const parseFailures: Array<{ brand: string; url: string; error: string }> = [];

  for (const fr of feedResults) {
    if (!fr.error && fr.newProducts > 0) {
      // Fetch the seed_audit_log entry that feed-product-sync created — it stores new product URLs in errors field
      const { data: logs } = await supabase
        .from("seed_audit_log")
        .select("errors")
        .eq("triggered_by", "feed-sync")
        .eq("mode", "feed_poll")
        .order("run_at", { ascending: false })
        .limit(1);

      const newUrls: Array<{ url: string; title: string }> = [];
      const latestLog = logs?.[0];
      if (latestLog?.errors?.newProducts && Array.isArray(latestLog.errors.newProducts)) {
        newUrls.push(...latestLog.errors.newProducts.slice(0, maxNewPerFeed));
      }

      for (const np of newUrls) {
        try {
          const parseData = await callEdgeFunction("product-page-parser", {
            url: np.url,
            regionCode: fr.brand === "Redarc" || fr.brand === "Enerdrive" || fr.brand === "Projecta" ? "AU" : undefined,
          });
          if (parseData.success && parseData.product) {
            const p = parseData.product as ParsedProduct;
            if (p.brand && p.model_name && p.category) {
              allParsed.push(p);
            }
          }
        } catch (err) {
          parseFailures.push({ brand: fr.brand, url: np.url, error: String(err) });
        }
        // Small delay to not hammer Claude
        await new Promise((res) => setTimeout(res, 800));
      }
    }
  }

  let importResult: Record<string, unknown> = { skipped: true };
  if (allParsed.length > 0) {
    try {
      const batch = allParsed.map((p) => ({
        brand: p.brand,
        model_name: p.model_name,
        category: p.category,
        tier: p.tier || "mid",
        price_aud: p.price_aud ?? null,
        price_usd: p.price_usd ?? null,
        affiliate_url: p.affiliate_url || null,
        image_url: p.image_url || null,
        notes: p.notes || null,
        status: "approved",
        spec_source_url: p.affiliate_url || null,
        ...p.specs,
      }));
      importResult = await callEdgeFunction("bulk-product-import", {
        products: batch,
        dryRun: false,
        triggeredBy: "batch-feed-seed",
      });
    } catch (err) {
      importResult = { error: String(err) };
    }
  }

  return {
    feedsChecked: feedResults.length,
    feedResults,
    parsedCount: allParsed.length,
    parseFailures,
    importResult,
  };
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
    const feedId = body.feedId as string | undefined;
    const limitFeeds = body.limitFeeds as number | undefined;
    const dryRun = Boolean(body.dryRun);
    const maxNewPerFeed = body.maxNewPerFeed as number ?? 5;

    // Step 1: Feed sync — discover products
    const feedResults = await feedSync(supabase, feedId, limitFeeds);

    if (dryRun) {
      return new Response(
        JSON.stringify({
          success: true,
          dryRun: true,
          feedsChecked: feedResults.length,
          feedResults,
          note: "Dry run complete. Set dryRun:false to parse and import new products.",
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Step 2+3: Parse new products + bulk import
    const result = await parseAndImportNewProducts(supabase, feedResults, maxNewPerFeed);

    return new Response(
      JSON.stringify({
        success: true,
        dryRun: false,
        ...result,
        timestamp: new Date().toISOString(),
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("batch-feed-seed error:", err);
    return new Response(
      JSON.stringify({ error: err.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
