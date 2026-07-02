import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@14";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") ?? "", {
  apiVersion: "2024-04-10",
});

// ── Regular pricing matrix ────────────────────────────────────────────────────
const PRODUCTS = [
  {
    key: "builder",
    name: "Builder — DIY Off-Grid Advisor",
    description: "Component wizard, wire diagrams, PDF exports, build journal, marketplace access. For people planning or building a solar system.",
    statementDescriptor: "OFFGRID BUILDER",
    prices: [
      { currency: "aud", amount: 2500,  interval: "month", label: "builder_aud_monthly" },
      { currency: "nzd", amount: 2700,  interval: "month", label: "builder_nzd_monthly" },
      { currency: "gbp", amount: 1100,  interval: "month", label: "builder_gbp_monthly" },
      { currency: "usd", amount: 1300,  interval: "month", label: "builder_usd_monthly" },
      { currency: "zar", amount: 9500,  interval: "month", label: "builder_zar_monthly" },
      { currency: "aud", amount: 22800, interval: "year",  label: "builder_aud_annual" },
      { currency: "nzd", amount: 24000, interval: "year",  label: "builder_nzd_annual" },
      { currency: "gbp", amount: 9600,  interval: "year",  label: "builder_gbp_annual" },
      { currency: "usd", amount: 12000, interval: "year",  label: "builder_usd_annual" },
      { currency: "zar", amount: 86400, interval: "year",  label: "builder_zar_annual" },
    ],
  },
  {
    key: "traveller",
    name: "Traveller — DIY Off-Grid Advisor",
    description: "Live monitoring (Victron/Renogy), morning briefing, trip mode, campsite reports, Ask My System AI. For people travelling with their rig.",
    statementDescriptor: "OFFGRID TRAVELLR",
    prices: [
      { currency: "aud", amount: 2500,  interval: "month", label: "traveller_aud_monthly" },
      { currency: "nzd", amount: 2700,  interval: "month", label: "traveller_nzd_monthly" },
      { currency: "gbp", amount: 1100,  interval: "month", label: "traveller_gbp_monthly" },
      { currency: "usd", amount: 1300,  interval: "month", label: "traveller_usd_monthly" },
      { currency: "zar", amount: 9500,  interval: "month", label: "traveller_zar_monthly" },
      { currency: "aud", amount: 22800, interval: "year",  label: "traveller_aud_annual" },
      { currency: "nzd", amount: 24000, interval: "year",  label: "traveller_nzd_annual" },
      { currency: "gbp", amount: 9600,  interval: "year",  label: "traveller_gbp_annual" },
      { currency: "usd", amount: 12000, interval: "year",  label: "traveller_usd_annual" },
      { currency: "zar", amount: 86400, interval: "year",  label: "traveller_zar_annual" },
    ],
  },
  {
    key: "vanlifer",
    name: "Vanlifer — DIY Off-Grid Advisor",
    description: "Everything in Builder + Traveller, plus marketplace, convoy mode, AI trip analysis, Vanlifer badge, and early access. Full-time van life tier.",
    statementDescriptor: "OFFGRID VANLIFER",
    prices: [
      { currency: "aud", amount: 4500,   interval: "month", label: "vanlifer_aud_monthly" },
      { currency: "nzd", amount: 4800,   interval: "month", label: "vanlifer_nzd_monthly" },
      { currency: "gbp", amount: 2000,   interval: "month", label: "vanlifer_gbp_monthly" },
      { currency: "usd", amount: 2300,   interval: "month", label: "vanlifer_usd_monthly" },
      { currency: "zar", amount: 17000,  interval: "month", label: "vanlifer_zar_monthly" },
      { currency: "aud", amount: 40800,  interval: "year",  label: "vanlifer_aud_annual" },
      { currency: "nzd", amount: 43200,  interval: "year",  label: "vanlifer_nzd_annual" },
      { currency: "gbp", amount: 18000,  interval: "year",  label: "vanlifer_gbp_annual" },
      { currency: "usd", amount: 20400,  interval: "year",  label: "vanlifer_usd_annual" },
      { currency: "zar", amount: 153600, interval: "year",  label: "vanlifer_zar_annual" },
    ],
  },
  {
    key: "fleet",
    name: "Fleet — DIY Off-Grid Advisor",
    description: "Up to 25 systems, client management, Installer Finder listing, white-label PDFs. For installers and professionals.",
    statementDescriptor: "OFFGRID FLEET",
    prices: [
      { currency: "aud", amount: 9900,   interval: "month", label: "fleet_aud_monthly" },
      { currency: "nzd", amount: 10900,  interval: "month", label: "fleet_nzd_monthly" },
      { currency: "gbp", amount: 4500,   interval: "month", label: "fleet_gbp_monthly" },
      { currency: "usd", amount: 5000,   interval: "month", label: "fleet_usd_monthly" },
      { currency: "zar", amount: 37500,  interval: "month", label: "fleet_zar_monthly" },
      { currency: "aud", amount: 94800,  interval: "year",  label: "fleet_aud_annual" },
      { currency: "nzd", amount: 104400, interval: "year",  label: "fleet_nzd_annual" },
      { currency: "gbp", amount: 43200,  interval: "year",  label: "fleet_gbp_annual" },
      { currency: "usd", amount: 48000,  interval: "year",  label: "fleet_usd_annual" },
      { currency: "zar", amount: 360000, interval: "year",  label: "fleet_zar_annual" },
    ],
  },
];

// ── Founding member prices (annual only, locked forever) ──────────────────────
const FOUNDING_PRODUCTS = [
  {
    key: "builder_founding",
    name: "Founding Builder — DIY Off-Grid Advisor",
    description: "Founding Member rate — locked forever. Builder plan at A$199/yr. Price never increases while subscribed.",
    statementDescriptor: "OFFGRID FOUNDER",
    prices: [
      { currency: "aud", amount: 19900, interval: "year", label: "builder_aud_founding" },
      { currency: "nzd", amount: 21900, interval: "year", label: "builder_nzd_founding" },
      { currency: "gbp", amount: 8900,  interval: "year", label: "builder_gbp_founding" },
      { currency: "usd", amount: 9900,  interval: "year", label: "builder_usd_founding" },
      { currency: "zar", amount: 79900, interval: "year", label: "builder_zar_founding" },
    ],
  },
  {
    key: "vanlifer_founding",
    name: "Founding Vanlifer — DIY Off-Grid Advisor",
    description: "Founding Member rate — locked forever. Vanlifer plan (Builder + Traveller + Exclusives) at A$329/yr. Price never increases while subscribed.",
    statementDescriptor: "OFFGRID FOUNDER",
    prices: [
      { currency: "aud", amount: 32900,  interval: "year", label: "vanlifer_aud_founding" },
      { currency: "nzd", amount: 35900,  interval: "year", label: "vanlifer_nzd_founding" },
      { currency: "gbp", amount: 14900,  interval: "year", label: "vanlifer_gbp_founding" },
      { currency: "usd", amount: 16900,  interval: "year", label: "vanlifer_usd_founding" },
      { currency: "zar", amount: 129900, interval: "year", label: "vanlifer_zar_founding" },
    ],
  },
];

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  // ── Auth — admin only ────────────────────────────────────────────────────
  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
  const jwt = authHeader.replace("Bearer ", "").trim();
  const adminClient = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    { auth: { autoRefreshToken: false, persistSession: false } }
  );
  const { data: { user }, error: userError } = await adminClient.auth.getUser(jwt);
  if (userError || !user) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
  const { data: profile } = await adminClient
    .from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (profile?.role !== "admin") {
    return new Response(JSON.stringify({ error: "Admin only" }), {
      status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  // ── Dry run check ───────────────────────────────────────────────────────
  let body: Record<string, unknown> = {};
  try { body = await req.json(); } catch { /* empty body */ }
  const dryRun = body.dryRun === true;
  const foundingOnly = body.foundingOnly === true;
  const regularOnly = body.regularOnly === true;

  const results: Record<string, string> = {};
  const log: string[] = [];

  try {
    const allProducts = regularOnly
      ? PRODUCTS
      : foundingOnly
        ? FOUNDING_PRODUCTS
        : [...PRODUCTS, ...FOUNDING_PRODUCTS];

    for (const product of allProducts) {
      log.push(`\nCreating product: ${product.name}`);

      let stripeProduct: Stripe.Product;
      if (dryRun) {
        stripeProduct = { id: `dry_prod_${product.key}` } as Stripe.Product;
        log.push(`  [DRY RUN] Would create product ${product.key}`);
      } else {
        stripeProduct = await stripe.products.create({
          name: product.name,
          description: product.description,
          statement_descriptor: product.statementDescriptor,
          metadata: {
            tier: product.key,
            platform: "diyo-offgrid",
            is_founding: product.key.includes("founding") ? "true" : "false",
          },
        });
        log.push(`  Created product: ${stripeProduct.id}`);
      }

      for (const price of product.prices) {
        let stripePrice: Stripe.Price;
        if (dryRun) {
          stripePrice = { id: `dry_price_${price.label}` } as Stripe.Price;
          log.push(`  [DRY RUN] Would create price ${price.label} — ${price.currency.toUpperCase()} ${price.amount / 100}/${price.interval}`);
        } else {
          stripePrice = await stripe.prices.create({
            product: stripeProduct.id,
            currency: price.currency,
            unit_amount: price.amount,
            recurring: { interval: price.interval as "month" | "year" },
            metadata: {
              tier: product.key,
              label: price.label,
              platform: "diyo-offgrid",
              is_founding: product.key.includes("founding") ? "true" : "false",
            },
            nickname: price.label,
          });
          log.push(`  Created price ${price.label}: ${stripePrice.id}`);
        }
        results[price.label] = stripePrice.id;
      }
    }

    log.push("\n\n✅ All products and prices created successfully!");
    log.push("\n📋 IMPORTANT: The AUD founding prices are the ones to use as Supabase secrets:");
    log.push(`  STRIPE_PRICE_BUILDER_FOUNDING  = ${results["builder_aud_founding"] ?? "(dry run)"}`);
    log.push(`  STRIPE_PRICE_VANLIFER_FOUNDING = ${results["vanlifer_aud_founding"] ?? "(dry run)"}`);
    log.push("\nFor regular plans, use the AUD prices:");
    log.push(`  STRIPE_PRICE_BUILDER_MONTHLY   = ${results["builder_aud_monthly"] ?? "(dry run)"}`);
    log.push(`  STRIPE_PRICE_BUILDER_ANNUAL    = ${results["builder_aud_annual"] ?? "(dry run)"}`);
    log.push(`  STRIPE_PRICE_TRAVELLER_MONTHLY = ${results["traveller_aud_monthly"] ?? "(dry run)"}`);
    log.push(`  STRIPE_PRICE_TRAVELLER_ANNUAL  = ${results["traveller_aud_annual"] ?? "(dry run)"}`);
    log.push(`  STRIPE_PRICE_VANLIFER_MONTHLY  = ${results["vanlifer_aud_monthly"] ?? "(dry run)"}`);
    log.push(`  STRIPE_PRICE_VANLIFER_ANNUAL   = ${results["vanlifer_aud_annual"] ?? "(dry run)"}`);
    log.push(`  STRIPE_PRICE_FLEET_MONTHLY     = ${results["fleet_aud_monthly"] ?? "(dry run)"}`);
    log.push(`  STRIPE_PRICE_FLEET_ANNUAL      = ${results["fleet_aud_annual"] ?? "(dry run)"}`);
    log.push("\n(Adaptive Pricing handles all other currencies automatically from the AUD base price)");

    return new Response(
      JSON.stringify({
        success: true,
        dryRun,
        foundingOnly,
        regularOnly,
        priceIds: results,
        log: log.join("\n"),
        formatted: Object.entries(results).map(([k, v]) => `${k}: ${v}`).join("\n"),
        secretsNeeded: {
          STRIPE_PRICE_BUILDER_MONTHLY:   results["builder_aud_monthly"]   ?? "",
          STRIPE_PRICE_BUILDER_ANNUAL:    results["builder_aud_annual"]    ?? "",
          STRIPE_PRICE_TRAVELLER_MONTHLY: results["traveller_aud_monthly"] ?? "",
          STRIPE_PRICE_TRAVELLER_ANNUAL:  results["traveller_aud_annual"]  ?? "",
          STRIPE_PRICE_VANLIFER_MONTHLY:  results["vanlifer_aud_monthly"]  ?? "",
          STRIPE_PRICE_VANLIFER_ANNUAL:   results["vanlifer_aud_annual"]   ?? "",
          STRIPE_PRICE_FLEET_MONTHLY:     results["fleet_aud_monthly"]     ?? "",
          STRIPE_PRICE_FLEET_ANNUAL:      results["fleet_aud_annual"]      ?? "",
          STRIPE_PRICE_BUILDER_FOUNDING:  results["builder_aud_founding"]  ?? "",
          STRIPE_PRICE_VANLIFER_FOUNDING: results["vanlifer_aud_founding"] ?? "",
        },
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("Stripe setup error:", err);
    return new Response(
      JSON.stringify({ error: String(err), log: log.join("\n") }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});