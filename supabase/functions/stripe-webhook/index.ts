import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import Stripe from "https://esm.sh/stripe@14";

const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") ?? "", {
  apiVersion: "2024-04-10",
});

const webhookSecret = Deno.env.get("STRIPE_WEBHOOK_SECRET") ?? "";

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
  if (metaTier && ["builder", "traveller", "vanlifer", "fleet", "installer"].includes(metaTier)) return metaTier;
  const metaRole = sub.metadata?.role;
  if (metaRole && ["builder", "traveller", "vanlifer", "fleet", "installer"].includes(metaRole)) return metaRole;
  const priceId = sub.items?.data?.[0]?.price?.id;
  if (priceId && PRICE_TO_TIER[priceId]) return PRICE_TO_TIER[priceId];
  return "builder";
}

function tierToRole(tier: string): string {
  const map: Record<string, string> = {
    builder: "builder", traveller: "traveller", vanlifer: "vanlifer", fleet: "fleet", installer: "installer",
  };
  return map[tier] ?? "scout";
}

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const body = await req.text();
  const sig = req.headers.get("stripe-signature") ?? "";

  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(body, sig, webhookSecret);
  } catch (err) {
    console.error("Webhook signature verification failed:", err);
    return new Response(JSON.stringify({ error: "Invalid signature" }), {
      status: 400, headers: { "Content-Type": "application/json" },
    });
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
  );

  const getUserIdFromCustomer = async (customerId: string): Promise<string | null> => {
    const { data } = await supabase.from("profiles").select("id").eq("stripe_customer_id", customerId).maybeSingle();
    return data?.id ?? null;
  };

  const getCurrentRole = async (userId: string): Promise<string | null> => {
    const { data } = await supabase.from("profiles").select("role").eq("id", userId).maybeSingle();
    return data?.role ?? null;
  };

  // Log automatic tier transitions to role_audit_log
  const logRoleChange = async (userId: string, previousRole: string | null, newRole: string, reason: string, expiresAt?: string | null) => {
    try {
      await supabase.from("role_audit_log").insert({
        target_user_id: userId,
        admin_user_id: null,
        action: "system_auto_update",
        role_value: newRole,
        previous_role: previousRole,
        expires_at: expiresAt ?? null,
        note: reason,
      });
    } catch (logErr) {
      console.error("role_audit_log insert failed (non-fatal):", logErr);
    }
  };

  const checkProcessed = async (eventId: string): Promise<boolean> => {
    const { data } = await supabase
      .from("stripe_webhook_events")
      .select("id")
      .eq("stripe_event_id", eventId)
      .maybeSingle();
    return !!data;
  };

  const markProcessed = async (eventId: string, eventType: string) => {
    await supabase.from("stripe_webhook_events").upsert({
      stripe_event_id: eventId,
      event_type: eventType,
      processed_at: new Date().toISOString(),
    }, { onConflict: "stripe_event_id" });
  };

  const alreadyProcessed = await checkProcessed(event.id);
  if (alreadyProcessed) {
    console.log(`Skipping already-processed event: ${event.id}`);
    return new Response(JSON.stringify({ received: true, skipped: true }), {
      headers: { "Content-Type": "application/json" },
    });
  }

  const claimFoundingSpot = async (tier: string) => {
    const foundingTier = tier === "vanlifer" ? "vanlifer" : "builder";
    try {
      await supabase.rpc("increment_founding_spots", { p_tier: foundingTier });
    } catch {
      const { data } = await supabase
        .from("founding_member_spots")
        .select("claimed_spots")
        .eq("tier", foundingTier)
        .maybeSingle();
      if (data) {
        await supabase
          .from("founding_member_spots")
          .update({ claimed_spots: (data.claimed_spots ?? 0) + 1, updated_at: new Date().toISOString() })
          .eq("tier", foundingTier);
      }
    }
  };

  const applyReferralCredit = async (userId: string, tier: string) => {
    try {
      const { data: refConversion } = await supabase
        .from("referral_conversions")
        .select("id, referrer_id")
        .eq("referred_id", userId)
        .is("converted_at", null)
        .maybeSingle();

      if (!refConversion?.referrer_id) return;

      await supabase.from("referral_conversions").update({
        converted_at: new Date().toISOString(),
        tier,
        stripe_credit_applied: false,
      }).eq("id", refConversion.id);

      const { data: referrerProfile } = await supabase
        .from("profiles")
        .select("stripe_customer_id, stripe_subscription_tier")
        .eq("id", refConversion.referrer_id)
        .maybeSingle();

      if (!referrerProfile?.stripe_customer_id) return;

      const tierPrices: Record<string, number> = { vanlifer: 4500, traveller: 2500, builder: 2500, scout: 0 };
      const creditCents = tierPrices[referrerProfile.stripe_subscription_tier ?? "builder"] ?? 2500;

      if (creditCents > 0) {
        await stripe.customers.createBalanceTransaction(referrerProfile.stripe_customer_id, {
          amount: -creditCents,
          currency: "aud",
          description: `Referral reward — friend subscribed to ${tier}`,
        });
        await supabase.from("referral_conversions").update({
          stripe_credit_applied: true,
          stripe_credit_amount_cents: creditCents,
        }).eq("id", refConversion.id);

        await supabase.from("notifications").insert({
          user_id: refConversion.referrer_id,
          type: "referral_reward",
          title: "Referral reward earned!",
          body: `Your friend just subscribed to ${tier}. A free month credit has been applied to your next invoice.`,
          read: false,
          created_at: new Date().toISOString(),
        }).then(() => {}).catch(() => {});
      }
    } catch (refErr) {
      console.error("Referral credit error (non-fatal):", refErr);
    }
  };

  try {
    switch (event.type) {

      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        const userId = session.metadata?.supabase_user_id ?? await getUserIdFromCustomer(session.customer as string);
        if (!userId) { console.error("checkout.session.completed: no user ID", session.id); break; }

        const tier = session.metadata?.tier ?? session.metadata?.role ?? "builder";
        const role = tierToRole(tier);
        const isFounding = session.metadata?.is_founding === "true";

        console.log(`checkout.session.completed: user=${userId} tier=${tier} role=${role} founding=${isFounding}`);

        await applyReferralCredit(userId, tier);

        let foundingNumber: number | null = null;
        if (isFounding) {
          const { data: spotData } = await supabase
            .from("founding_member_spots")
            .select("claimed_spots")
            .eq("tier", tier === "vanlifer" ? "vanlifer" : "builder")
            .maybeSingle();
          foundingNumber = (spotData?.claimed_spots ?? 0) + 1;
          await claimFoundingSpot(tier);
        }

        const previousRole = await getCurrentRole(userId);

        const updatePayload: Record<string, unknown> = {
          role,
          stripe_customer_id: session.customer as string,
          stripe_subscription_id: session.subscription as string,
          stripe_subscription_status: "active",
          stripe_subscription_tier: tier,
        };

        if (isFounding) {
          updatePayload.is_founding_member = true;
          updatePayload.founding_tier = tier;
          if (foundingNumber) updatePayload.founding_number = foundingNumber;
        }

        const { error: profileUpdateError } = await supabase.from("profiles").update(updatePayload).eq("id", userId);
        if (profileUpdateError) {
          console.error("[stripe-webhook] Profile update FAILED:", profileUpdateError.message, profileUpdateError.details, profileUpdateError.hint);
          return new Response(JSON.stringify({ error: "Profile update failed", details: profileUpdateError.message }), {
            status: 500, headers: { "Content-Type": "application/json" },
          });
        }

        await logRoleChange(userId, previousRole, role, `stripe_webhook: checkout.session.completed → ${tier}`, null);

        console.log(`[stripe-webhook] Profile updated: user=${userId} role=${role} tier=${tier} founding=${isFounding}`);
        break;
      }

      case "customer.subscription.updated": {
        const sub = event.data.object as Stripe.Subscription;
        const userId = sub.metadata?.supabase_user_id ?? await getUserIdFromCustomer(sub.customer as string);
        if (!userId) break;

        const isActive = sub.status === "active" || sub.status === "trialing";
        const tier = isActive ? resolveTierFromSubscription(sub) : null;
        const role = isActive ? tierToRole(tier!) : "scout";

        const previousRole = await getCurrentRole(userId);

        const updateData: Record<string, unknown> = {
          role,
          stripe_subscription_status: sub.status,
          stripe_subscription_tier: isActive ? tier : null,
        };

        if (sub.status === "past_due") {
          updateData.past_due_since = new Date().toISOString();
        } else {
          updateData.past_due_since = null;
        }

        const { error: updateErr } = await supabase.from("profiles").update(updateData).eq("id", userId);
        if (updateErr) {
          console.error("[stripe-webhook] subscription.updated update FAILED:", updateErr.message);
          return new Response(JSON.stringify({ error: "Profile update failed", details: updateErr.message }), {
            status: 500, headers: { "Content-Type": "application/json" },
          });
        }

        if (previousRole !== role) {
          const reason = isActive
            ? `stripe_webhook: subscription.updated → ${tier} (status: ${sub.status})`
            : `stripe_webhook: subscription.updated → downgraded to scout (status: ${sub.status})`;
          await logRoleChange(userId, previousRole, role, reason, null);
        }
        break;
      }

      case "customer.subscription.deleted": {
        const sub = event.data.object as Stripe.Subscription;
        const userId = sub.metadata?.supabase_user_id ?? await getUserIdFromCustomer(sub.customer as string);
        if (!userId) break;

        const previousRole = await getCurrentRole(userId);

        const { error: updateErr } = await supabase.from("profiles").update({
          role: "scout",
          stripe_subscription_status: "canceled",
          stripe_subscription_tier: null,
          past_due_since: null,
        }).eq("id", userId);
        if (updateErr) {
          console.error("[stripe-webhook] subscription.deleted update FAILED:", updateErr.message);
          return new Response(JSON.stringify({ error: "Profile update failed", details: updateErr.message }), {
            status: 500, headers: { "Content-Type": "application/json" },
          });
        }

        if (previousRole !== "scout") {
          await logRoleChange(userId, previousRole, "scout", `stripe_webhook: subscription.deleted (canceled)`, null);
        }
        break;
      }

      case "invoice.payment_failed": {
        const invoice = event.data.object as Stripe.Invoice;
        const userId = await getUserIdFromCustomer(invoice.customer as string);
        if (!userId) break;

        const { error: updateErr } = await supabase.from("profiles").update({
          stripe_subscription_status: "past_due",
          past_due_since: new Date().toISOString(),
        }).eq("id", userId);
        if (updateErr) {
          console.error("[stripe-webhook] invoice.payment_failed update FAILED:", updateErr.message);
          return new Response(JSON.stringify({ error: "Profile update failed", details: updateErr.message }), {
            status: 500, headers: { "Content-Type": "application/json" },
          });
        }
        break;
      }

      case "invoice.paid": {
        const invoice = event.data.object as Stripe.Invoice;
        const userId = await getUserIdFromCustomer(invoice.customer as string);
        if (!userId) break;

        const subId = invoice.subscription as string | null;
        if (subId) {
          const sub = await stripe.subscriptions.retrieve(subId);
          const tier = resolveTierFromSubscription(sub);
          const role = tierToRole(tier);

          const previousRole = await getCurrentRole(userId);

          const { error: updateErr } = await supabase.from("profiles").update({
            role,
            stripe_subscription_status: "active",
            stripe_subscription_tier: tier,
            past_due_since: null,
          }).eq("id", userId);
          if (updateErr) {
            console.error("[stripe-webhook] invoice.paid update FAILED:", updateErr.message);
            return new Response(JSON.stringify({ error: "Profile update failed", details: updateErr.message }), {
              status: 500, headers: { "Content-Type": "application/json" },
            });
          }

          if (previousRole !== role) {
            await logRoleChange(userId, previousRole, role, `stripe_webhook: invoice.paid → ${tier}`, null);
          }
        }
        break;
      }

      default:
        console.log(`Unhandled event: ${event.type}`);
    }

    await markProcessed(event.id, event.type);

  } catch (err) {
    console.error("Webhook handler error:", err);
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500, headers: { "Content-Type": "application/json" },
    });
  }

  return new Response(JSON.stringify({ received: true }), { headers: { "Content-Type": "application/json" } });
});