import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import Stripe from "https://esm.sh/stripe@14";

const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") ?? "", {
  apiVersion: "2024-04-10",
});

const PRICE_IDS: Record<string, string> = {
  builder_monthly:    Deno.env.get("STRIPE_PRICE_BUILDER_MONTHLY")    ?? "price_builder_monthly_REPLACE_ME",
  builder_annual:     Deno.env.get("STRIPE_PRICE_BUILDER_ANNUAL")     ?? "price_builder_annual_REPLACE_ME",
  traveller_monthly:  Deno.env.get("STRIPE_PRICE_TRAVELLER_MONTHLY")  ?? "price_traveller_monthly_REPLACE_ME",
  traveller_annual:   Deno.env.get("STRIPE_PRICE_TRAVELLER_ANNUAL")   ?? "price_traveller_annual_REPLACE_ME",
  vanlifer_monthly:   Deno.env.get("STRIPE_PRICE_VANLIFER_MONTHLY")   ?? "price_vanlifer_monthly_REPLACE_ME",
  vanlifer_annual:    Deno.env.get("STRIPE_PRICE_VANLIFER_ANNUAL")    ?? "price_vanlifer_annual_REPLACE_ME",
  fleet_monthly:      Deno.env.get("STRIPE_PRICE_FLEET_MONTHLY")      ?? "price_fleet_monthly_REPLACE_ME",
  fleet_annual:       Deno.env.get("STRIPE_PRICE_FLEET_ANNUAL")       ?? "price_fleet_annual_REPLACE_ME",
  builder_founding:   Deno.env.get("STRIPE_PRICE_BUILDER_FOUNDING")   ?? "price_builder_founding_REPLACE_ME",
  vanlifer_founding:  Deno.env.get("STRIPE_PRICE_VANLIFER_FOUNDING")  ?? "price_vanlifer_founding_REPLACE_ME",
  convoy_monthly:     "price_1TO9PSCFXYEkSTrKP1LuupHb",
  convoy_annual:      "price_1TO9RKCFXYEkSTrKiQYACys5",
};

const PRICE_TO_TIER: Record<string, string> = {
  [Deno.env.get("STRIPE_PRICE_BUILDER_MONTHLY")   ?? "x"]: "builder",
  [Deno.env.get("STRIPE_PRICE_BUILDER_ANNUAL")    ?? "x"]: "builder",
  [Deno.env.get("STRIPE_PRICE_BUILDER_FOUNDING")  ?? "x"]: "builder",
  [Deno.env.get("STRIPE_PRICE_TRAVELLER_MONTHLY") ?? "x"]: "traveller",
  [Deno.env.get("STRIPE_PRICE_TRAVELLER_ANNUAL")  ?? "x"]: "traveller",
  [Deno.env.get("STRIPE_PRICE_VANLIFER_MONTHLY")  ?? "x"]: "vanlifer",
  [Deno.env.get("STRIPE_PRICE_VANLIFER_ANNUAL")   ?? "x"]: "vanlifer",
  [Deno.env.get("STRIPE_PRICE_VANLIFER_FOUNDING") ?? "x"]: "vanlifer",
  [Deno.env.get("STRIPE_PRICE_FLEET_MONTHLY")     ?? "x"]: "fleet",
  [Deno.env.get("STRIPE_PRICE_FLEET_ANNUAL")      ?? "x"]: "fleet",
  "price_1TO9PSCFXYEkSTrKP1LuupHb": "builder",
  "price_1TO9RKCFXYEkSTrKiQYACys5": "builder",
};

const VALID_TIERS = ["builder", "traveller", "vanlifer", "fleet"];
const VALID_BILLING = ["monthly", "annual"];
const FOUNDING_TIERS = ["builder", "vanlifer"];

const TIER_RANK: Record<string, number> = { scout: 0, builder: 1, traveller: 1, vanlifer: 2, fleet: 3 };

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const VALID_ORIGINS = [
  "https://app.readdy.ai",
  "https://readdy.ai",
  "https://www.diyoffgridadvisor.com",
  "https://diyoffgridadvisor.com",
  Deno.env.get("ALLOWED_ORIGIN") ?? "",
].filter(Boolean);

async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  const timeout = new Promise<never>((_, reject) => {
    setTimeout(() => reject(new Error(`Stripe API timeout after ${ms}ms`)), ms);
  });
  return Promise.race([promise, timeout]);
}

async function validatePromoCode(code: string): Promise<string | null> {
  try {
    const res = await fetch(`https://api.stripe.com/v1/promotion_codes?code=${encodeURIComponent(code)}&active=true&limit=1`, {
      headers: { Authorization: `Bearer ${Deno.env.get("STRIPE_SECRET_KEY") ?? ""}` },
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data?.data?.length) return null;
    const promo = data.data[0];
    if (!promo.active) return null;
    if (promo.expires_at && promo.expires_at * 1000 < Date.now()) return null;
    if (promo.max_redemptions && promo.times_redeemed >= promo.max_redemptions) return null;
    return promo.id;
  } catch {
    return null;
  }
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const origin = req.headers.get("origin") ?? "";
    const isAllowed = !origin || VALID_ORIGINS.includes(origin) || origin.includes("localhost");
    if (!isAllowed) {
      console.error("[stripe-checkout] Blocked origin:", origin);
      return new Response(JSON.stringify({ error: "Origin not allowed" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    let body: Record<string, unknown> = {};
    try {
      body = await req.json();
    } catch {
      // ignore parse errors for ping
    }

    if (body.ping === true) {
      return new Response(JSON.stringify({ pong: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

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
      console.error("[stripe-checkout] Auth error:", userError);
      return new Response(JSON.stringify({ error: "Unauthorized — invalid token" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const tier: string = body.tier as string ?? "builder";
    const billing: string = body.billing as string ?? "monthly";
    const isFounding: boolean = body.founding === true;
    const promoCode: string | undefined = (body.promoCode as string | undefined)?.trim();
    const couponCode: string | undefined = body.couponCode as string | undefined;
    const { successUrl, cancelUrl } = body as { successUrl?: string; cancelUrl?: string };

    console.log("[stripe-checkout] Request:", { userId: user.id, tier, billing, isFounding, promoCode });

    if (!VALID_TIERS.includes(tier)) {
      return new Response(JSON.stringify({ error: `Invalid tier: ${tier}` }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (!VALID_BILLING.includes(billing)) {
      return new Response(JSON.stringify({ error: `Invalid billing: ${billing}` }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: profile } = await adminClient
      .from("profiles")
      .select("stripe_customer_id, stripe_subscription_status, stripe_subscription_tier, role, email, display_name")
      .eq("id", user.id)
      .maybeSingle();

    const currentStatus = profile?.stripe_subscription_status as string | null;
    const currentTier = (profile?.stripe_subscription_tier as string | null) ?? (profile?.role as string | null);
    const isAlreadyActive = currentStatus === "active" || currentStatus === "trialing";

    if (isAlreadyActive) {
      const currentRank = TIER_RANK[currentTier ?? "scout"] ?? 0;
      const requestedRank = TIER_RANK[tier] ?? 0;

      if (currentTier === tier) {
        return new Response(JSON.stringify({
          error: "already_subscribed",
          message: `You're already on the ${tier} plan. Use the billing portal to manage your subscription.`,
          portalRedirect: true,
        }), { status: 409, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      if (requestedRank <= currentRank) {
        return new Response(JSON.stringify({
          error: "use_portal_to_downgrade",
          message: `To switch from ${currentTier} to ${tier}, please use the billing portal.`,
          portalRedirect: true,
        }), { status: 409, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      return new Response(JSON.stringify({
        error: "use_portal_to_upgrade",
        message: `To upgrade from ${currentTier} to ${tier}, please use the billing portal. Stripe will prorate the difference.`,
        portalRedirect: true,
      }), { status: 409, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    if (isFounding && FOUNDING_TIERS.includes(tier)) {
      const foundingTier = tier === "vanlifer" ? "vanlifer" : "builder";
      const { data: spotData } = await adminClient
        .from("founding_member_spots")
        .select("total_spots, claimed_spots")
        .eq("tier", foundingTier)
        .maybeSingle();

      if (spotData) {
        const remaining = (spotData.total_spots ?? 0) - (spotData.claimed_spots ?? 0);
        if (remaining <= 0) {
          return new Response(JSON.stringify({
            error: "founding_spots_full",
            message: `Founding ${tier} spots are full. You can still subscribe at the regular rate.`,
            fallbackTier: tier,
            fallbackBilling: billing,
          }), { status: 410, headers: { ...corsHeaders, "Content-Type": "application/json" } });
        }
      }
    }

    let promoCodeId: string | null = null;
    if (promoCode) {
      promoCodeId = await validatePromoCode(promoCode);
      if (!promoCodeId) {
        return new Response(JSON.stringify({
          error: "invalid_promo_code",
          message: `The promo code "${promoCode}" is invalid, expired, or has reached its usage limit.`,
        }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
    }

    let priceKey: string;
    if (isFounding && FOUNDING_TIERS.includes(tier)) {
      priceKey = `${tier}_founding`;
    } else {
      priceKey = `${tier}_${billing}`;
    }

    const priceId = PRICE_IDS[priceKey];
    if (!priceId || priceId.includes("REPLACE_ME")) {
      console.error("[stripe-checkout] Price ID not configured:", priceKey, "→", priceId);
      return new Response(JSON.stringify({
        error: `Stripe price not yet configured for ${priceKey}. Please contact support.`,
        priceKey,
      }), { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const role = PRICE_TO_TIER[priceId] ?? tier;

    let customerId: string | undefined = profile?.stripe_customer_id ?? undefined;
    if (!customerId) {
      const customer = await withTimeout(
        stripe.customers.create({
          email: profile?.email ?? user.email ?? "",
          name: profile?.display_name ?? undefined,
          metadata: { supabase_user_id: user.id },
        }),
        10000
      );
      customerId = customer.id;
      await adminClient.from("profiles").update({ stripe_customer_id: customerId }).eq("id", user.id);
    }

    const idempotencyKey = `checkout_${user.id}_${tier}_${billing}_${isFounding ? "founding" : "regular"}_${new Date().toISOString().slice(0, 10)}`;

    const sessionParams: Stripe.Checkout.SessionCreateParams = {
      customer: customerId,
      payment_method_types: ["card"],
      line_items: [{ price: priceId, quantity: 1 }],
      mode: "subscription",
      success_url: successUrl ?? `${origin}/pricing/success?session_id={CHECKOUT_SESSION_ID}&tier=${tier}&founding=${isFounding}`,
      cancel_url: cancelUrl ?? `${origin}/pricing`,
      subscription_data: {
        metadata: {
          supabase_user_id: user.id,
          tier,
          billing_period: isFounding ? "founding_annual" : billing,
          role,
          is_founding: isFounding ? "true" : "false",
          promo_code: promoCode ?? "",
        },
      },
      metadata: {
        supabase_user_id: user.id,
        tier,
        billing_period: isFounding ? "founding_annual" : billing,
        role,
        is_founding: isFounding ? "true" : "false",
        idempotency_key: idempotencyKey,
        promo_code: promoCode ?? "",
      },
    };

    if (promoCodeId) {
      sessionParams.discounts = [{ promotion_code: promoCodeId }];
      sessionParams.allow_promotion_codes = false;
    } else {
      sessionParams.allow_promotion_codes = true;
    }

    if (couponCode) {
      sessionParams.discounts = [{ coupon: couponCode }];
      sessionParams.allow_promotion_codes = false;
    }

    const session = await withTimeout(
      stripe.checkout.sessions.create(sessionParams, { idempotencyKey }),
      15000
    );

    console.log("[stripe-checkout] Created session:", session.id, "URL:", session.url ? "(present)" : "(missing)");

    return new Response(JSON.stringify({ url: session.url, sessionId: session.id, tier, role, isFounding }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("[stripe-checkout] Unhandled error:", err);
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
