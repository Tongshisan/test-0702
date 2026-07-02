import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@14";

const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") ?? "", {
  apiVersion: "2024-04-10",
});

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Product definitions
const PRODUCTS = [
  {
    name: "Builder Plan — Monthly",
    key: "builder_monthly",
    unitAmount: 1300, // $13.00 in cents (USD base)
    interval: "month" as const,
    lookupKey: "builder_monthly_usd",
    description: "Monthly subscription for the Builder plan — planning and building your off-grid system",
  },
  {
    name: "Builder Plan — Annual",
    key: "builder_annual",
    unitAmount: 12000, // $120.00 in cents (USD base)
    interval: "year" as const,
    lookupKey: "builder_annual_usd",
    description: "Annual subscription for the Builder plan — best value for system builders",
  },
  {
    name: "Traveller Plan — Monthly",
    key: "traveller_monthly",
    unitAmount: 1300, // $13.00 in cents
    interval: "month" as const,
    lookupKey: "traveller_monthly_usd",
    description: "Monthly subscription for the Traveller plan — live monitoring and trip planning",
  },
  {
    name: "Traveller Plan — Annual",
    key: "traveller_annual",
    unitAmount: 12000, // $120.00 in cents
    interval: "year" as const,
    lookupKey: "traveller_annual_usd",
    description: "Annual subscription for the Traveller plan — best value for travellers",
  },
  {
    name: "Vanlifer Plan — Monthly",
    key: "vanlifer_monthly",
    unitAmount: 2300, // $23.00 in cents
    interval: "month" as const,
    lookupKey: "vanlifer_monthly_usd",
    description: "Monthly subscription for the Vanlifer plan — full access to everything",
  },
  {
    name: "Vanlifer Plan — Annual",
    key: "vanlifer_annual",
    unitAmount: 20400, // $204.00 in cents
    interval: "year" as const,
    lookupKey: "vanlifer_annual_usd",
    description: "Annual subscription for the Vanlifer plan — best value for full-time van lifers",
  },
  {
    name: "Fleet Plan — Monthly",
    key: "fleet_monthly",
    unitAmount: 5000, // $50.00 in cents
    interval: "month" as const,
    lookupKey: "fleet_monthly_usd",
    description: "Monthly subscription for the Fleet plan — installer and fleet operator tools",
  },
  {
    name: "Fleet Plan — Annual",
    key: "fleet_annual",
    unitAmount: 48000, // $480.00 in cents
    interval: "year" as const,
    lookupKey: "fleet_annual_usd",
    description: "Annual subscription for the Fleet plan — best value for installers and fleet operators",
  },
];

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    // Verify admin access via secret header
    const adminSecret = req.headers.get("x-admin-secret");
    const expectedSecret = Deno.env.get("STRIPE_SETUP_SECRET");
    
    if (!adminSecret || adminSecret !== expectedSecret) {
      return new Response(JSON.stringify({ error: "Unauthorized — invalid admin secret" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const results: Array<{
      key: string;
      status: "created" | "exists" | "error";
      priceId?: string;
      productId?: string;
      error?: string;
    }> = [];

    for (const def of PRODUCTS) {
      try {
        // Check if price already exists by lookup key
        const existingPrices = await stripe.prices.search({
          query: `lookup_key:"${def.lookupKey}"`,
        });

        if (existingPrices.data.length > 0) {
          const price = existingPrices.data[0];
          results.push({
            key: def.key,
            status: "exists",
            priceId: price.id,
            productId: typeof price.product === "string" ? price.product : price.product?.id,
          });
          continue;
        }

        // Create product
        const product = await stripe.products.create({
          name: def.name,
          description: def.description,
          metadata: { tier: def.key.split("_")[0], billing: def.key.split("_")[1], auto_created: "true" },
        });

        // Create recurring price
        const price = await stripe.prices.create({
          product: product.id,
          unit_amount: def.unitAmount,
          currency: "usd",
          recurring: { interval: def.interval },
          lookup_key: def.lookupKey,
          metadata: { tier: def.key.split("_")[0], billing: def.key.split("_")[1] },
        });

        results.push({
          key: def.key,
          status: "created",
          priceId: price.id,
          productId: product.id,
        });

        // Small delay to avoid rate limits
        await new Promise((resolve) => setTimeout(resolve, 200));
      } catch (err) {
        results.push({
          key: def.key,
          status: "error",
          error: String(err),
        });
      }
    }

    // Build env var output
    const envVars = results
      .filter((r) => r.priceId)
      .map((r) => `STRIPE_PRICE_${r.key.toUpperCase()}=${r.priceId}`)
      .join("\n");

    return new Response(
      JSON.stringify({
        results,
        envVars,
        instructions: [
          "1. Copy the envVars block above",
          "2. Go to your Supabase Dashboard → Project Settings → Edge Functions Secrets",
          "3. Add each key-value pair as a secret",
          "4. Redeploy your stripe-checkout edge function to pick up the new secrets",
        ],
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (err) {
    console.error("Stripe setup error:", err);
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});