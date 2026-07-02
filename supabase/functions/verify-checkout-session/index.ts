import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import Stripe from "https://esm.sh/stripe@14";

const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") ?? "", {
  apiVersion: "2024-04-10",
});

const PRICE_TO_TIER: Record<string, string> = {
  [Deno.env.get("STRIPE_PRICE_BUILDER_MONTHLY")    ?? "x"]: "builder",
  [Deno.env.get("STRIPE_PRICE_BUILDER_ANNUAL")     ?? "x"]: "builder",
  [Deno.env.get("STRIPE_PRICE_BUILDER_FOUNDING")   ?? "x"]: "builder",
  [Deno.env.get("STRIPE_PRICE_TRAVELLER_MONTHLY")  ?? "x"]: "traveller",
  [Deno.env.get("STRIPE_PRICE_TRAVELLER_ANNUAL")   ?? "x"]: "traveller",
  [Deno.env.get("STRIPE_PRICE_VANLIFER_MONTHLY")   ?? "x"]: "vanlifer",
  [Deno.env.get("STRIPE_PRICE_VANLIFER_ANNUAL")    ?? "x"]: "vanlifer",
  [Deno.env.get("STRIPE_PRICE_VANLIFER_FOUNDING")  ?? "x"]: "vanlifer",
  [Deno.env.get("STRIPE_PRICE_FLEET_MONTHLY")      ?? "x"]: "fleet",
  [Deno.env.get("STRIPE_PRICE_FLEET_ANNUAL")       ?? "x"]: "fleet",
  "price_1TO9PSCFXYEkSTrKP1LuupHb": "builder",
  "price_1TO9RKCFXYEkSTrKiQYACys5": "builder",
};

function resolveTierFromSubscription(sub: Stripe.Subscription): string {
  const metaTier = sub.metadata?.tier;
  if (metaTier && ["builder", "traveller", "vanlifer", "fleet"].includes(metaTier)) return metaTier;
  const metaRole = sub.metadata?.role;
  if (metaRole && ["builder", "traveller", "vanlifer", "fleet"].includes(metaRole)) return metaRole;
  const priceId = sub.items?.data?.[0]?.price?.id;
  if (priceId && PRICE_TO_TIER[priceId]) return PRICE_TO_TIER[priceId];
  return "builder";
}

function tierToRole(tier: string): string {
  const map: Record<string, string> = {
    builder: "builder",
    traveller: "traveller",
    vanlifer: "vanlifer",
    fleet: "fleet",
  };
  return map[tier] ?? "scout";
}

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const body = await req.json();
    const sessionId = body.session_id as string;

    if (!sessionId || typeof sessionId !== "string") {
      return new Response(
        JSON.stringify({ error: "Missing session_id" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { autoRefreshToken: false, persistSession: false } }
    );

    // ── 1. Retrieve checkout session from Stripe ──────────────────────────
    const checkoutSession = await stripe.checkout.sessions.retrieve(sessionId, {
      expand: ["subscription"],
    });

    if (!checkoutSession) {
      return new Response(
        JSON.stringify({ error: "Session not found" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Verify payment status
    const isPaid = checkoutSession.payment_status === "paid";
    const isComplete = checkoutSession.status === "complete";

    if (!isComplete) {
      return new Response(
        JSON.stringify({ status: "incomplete", message: "Checkout session is not complete" }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!isPaid) {
      return new Response(
        JSON.stringify({ status: "unpaid", message: "Payment not yet confirmed" }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // ── 2. Resolve user and tier ──────────────────────────────────────────
    const userId = checkoutSession.metadata?.supabase_user_id;
    const customerId = checkoutSession.customer as string;

    if (!userId && !customerId) {
      return new Response(
        JSON.stringify({ error: "No user or customer associated with session" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get subscription details
    let subscription: Stripe.Subscription | null = null;
    if (checkoutSession.subscription) {
      if (typeof checkoutSession.subscription === "string") {
        subscription = await stripe.subscriptions.retrieve(checkoutSession.subscription);
      } else {
        subscription = checkoutSession.subscription as Stripe.Subscription;
      }
    }

    // Determine tier from subscription or session metadata
    let tier: string;
    if (subscription) {
      tier = resolveTierFromSubscription(subscription);
    } else {
      tier = checkoutSession.metadata?.tier
        ?? checkoutSession.metadata?.role
        ?? "builder";
    }

    const role = tierToRole(tier);
    const isFounding = checkoutSession.metadata?.is_founding === "true";

    // ── 3. Find user in our database ──────────────────────────────────────
    let resolvedUserId = userId;
    if (!resolvedUserId && customerId) {
      const { data } = await supabase
        .from("profiles")
        .select("id")
        .eq("stripe_customer_id", customerId)
        .maybeSingle();
      resolvedUserId = data?.id ?? null;
    }

    if (!resolvedUserId) {
      return new Response(
        JSON.stringify({ error: "User not found in database" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // ── 4. Fetch current profile ─────────────────────────────────────────
    const { data: profile } = await supabase
      .from("profiles")
      .select("id, role, stripe_subscription_status, stripe_subscription_tier, stripe_customer_id, stripe_subscription_id, is_founding_member, founding_tier, founding_number")
      .eq("id", resolvedUserId)
      .maybeSingle();

    // ── 5. Get founding number if applicable ─────────────────────────────
    let foundingNumber: number | null = null;
    if (isFounding) {
      const foundingTier = tier === "vanlifer" ? "vanlifer" : "builder";
      const { data: spotData } = await supabase
        .from("founding_member_spots")
        .select("claimed_spots")
        .eq("tier", foundingTier)
        .maybeSingle();
      foundingNumber = (spotData?.claimed_spots ?? 0) + 1;

      // Claim the spot if not already claimed
      if (!profile?.is_founding_member) {
        try {
          await supabase.rpc("increment_founding_spots", { p_tier: foundingTier });
        } catch {
          await supabase
            .from("founding_member_spots")
            .update({
              claimed_spots: (spotData?.claimed_spots ?? 0) + 1,
              updated_at: new Date().toISOString(),
            })
            .eq("tier", foundingTier);
        }
      }
    }

    // ── 6. Build update payload ──────────────────────────────────────────
    const updatePayload: Record<string, unknown> = {
      role,
      stripe_subscription_status: subscription?.status ?? "active",
      stripe_subscription_tier: tier,
    };

    // Only set these if not already present (idempotent)
    if (!profile?.stripe_customer_id && customerId) {
      updatePayload.stripe_customer_id = customerId;
    }
    if (!profile?.stripe_subscription_id && subscription?.id) {
      updatePayload.stripe_subscription_id = subscription.id;
    }

    if (isFounding && !profile?.is_founding_member) {
      updatePayload.is_founding_member = true;
      updatePayload.founding_tier = tier;
      if (foundingNumber) updatePayload.founding_number = foundingNumber;
    }

    // ── 7. Apply the update directly ─────────────────────────────────────
    const { error: updateError } = await supabase
      .from("profiles")
      .update(updatePayload)
      .eq("id", resolvedUserId);

    if (updateError) {
      console.error("[verify-checkout-session] Update error:", updateError);
      return new Response(
        JSON.stringify({ error: "Failed to update profile", details: updateError.message }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // ── 8. Apply referral credit (same logic as webhook) ─────────────────
    try {
      const { data: refConversion } = await supabase
        .from("referral_conversions")
        .select("id, referrer_id")
        .eq("referred_id", resolvedUserId)
        .is("converted_at", null)
        .maybeSingle();

      if (refConversion?.referrer_id) {
        await supabase.from("referral_conversions").update({
          converted_at: new Date().toISOString(),
          tier,
        }).eq("id", refConversion.id);

        // Try to apply Stripe credit
        const { data: referrerProfile } = await supabase
          .from("profiles")
          .select("stripe_customer_id, stripe_subscription_tier")
          .eq("id", refConversion.referrer_id)
          .maybeSingle();

        if (referrerProfile?.stripe_customer_id) {
          const tierPrices: Record<string, number> = {
            vanlifer: 4500, traveller: 2500, builder: 2500, scout: 0,
          };
          const creditCents = tierPrices[referrerProfile.stripe_subscription_tier ?? "builder"] ?? 2500;
          if (creditCents > 0) {
            await stripe.customers.createBalanceTransaction(
              referrerProfile.stripe_customer_id,
              {
                amount: -creditCents,
                currency: "aud",
                description: `Referral reward — friend subscribed to ${tier}`,
              }
            );
            await supabase.from("referral_conversions").update({
              stripe_credit_applied: true,
              stripe_credit_amount_cents: creditCents,
            }).eq("id", refConversion.id);
          }
        }
      }
    } catch (refErr) {
      console.error("[verify-checkout-session] Referral credit error (non-fatal):", refErr);
    }

    // ── 9. Return confirmed status ───────────────────────────────────────
    return new Response(
      JSON.stringify({
        status: "active",
        tier,
        role,
        isFounding,
        foundingNumber,
        subscriptionId: subscription?.id ?? null,
        customerId,
        userId: resolvedUserId,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("[verify-checkout-session] Unhandled error:", err);
    return new Response(
      JSON.stringify({ error: String(err) }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
