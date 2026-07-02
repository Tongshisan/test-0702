import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import Stripe from "https://esm.sh/stripe@14";

const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") ?? "", {
  apiVersion: "2024-04-10",
});

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

async function verifyAdmin(req: Request): Promise<boolean> {
  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) return false;
  const jwt = authHeader.replace("Bearer ", "").trim();
  const adminClient = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    { auth: { autoRefreshToken: false, persistSession: false } }
  );
  const { data: { user }, error } = await adminClient.auth.getUser(jwt);
  if (error || !user) return false;
  const { data: profile } = await adminClient
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();
  return profile?.role === "admin";
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  const isAdmin = await verifyAdmin(req);
  if (!isAdmin) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const url = new URL(req.url);
  const action = url.searchParams.get("action") ?? (req.method === "GET" ? "list" : "");

  try {
    // ── LIST all coupons + their promo codes ──────────────────────────────────
    if (req.method === "GET" || action === "list") {
      const [couponsRes, promoCodesRes] = await Promise.all([
        stripe.coupons.list({ limit: 100 }),
        stripe.promotionCodes.list({ limit: 100, active: undefined }),
      ]);

      // Map promo codes to their coupons
      const promoMap: Record<string, Stripe.PromotionCode[]> = {};
      for (const pc of promoCodesRes.data) {
        const couponId = typeof pc.coupon === "string" ? pc.coupon : pc.coupon.id;
        if (!promoMap[couponId]) promoMap[couponId] = [];
        promoMap[couponId].push(pc);
      }

      const result = couponsRes.data.map((coupon) => ({
        id: coupon.id,
        name: coupon.name ?? coupon.id,
        percent_off: coupon.percent_off,
        amount_off: coupon.amount_off,
        currency: coupon.currency,
        duration: coupon.duration,
        duration_in_months: coupon.duration_in_months,
        max_redemptions: coupon.max_redemptions,
        times_redeemed: coupon.times_redeemed,
        redeem_by: coupon.redeem_by,
        valid: coupon.valid,
        created: coupon.created,
        metadata: coupon.metadata,
        promo_codes: (promoMap[coupon.id] ?? []).map((pc) => ({
          id: pc.id,
          code: pc.code,
          active: pc.active,
          times_redeemed: pc.times_redeemed,
          max_redemptions: pc.max_redemptions,
          expires_at: pc.expires_at,
          customer: pc.customer,
        })),
      }));

      return new Response(JSON.stringify({ coupons: result }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = await req.json();

    // ── CREATE coupon + promo code ────────────────────────────────────────────
    if (action === "create") {
      const {
        name,
        discount_type, // "percent" | "amount"
        percent_off,
        amount_off,
        currency = "aud",
        duration, // "once" | "repeating" | "forever"
        duration_in_months,
        max_redemptions,
        redeem_by, // unix timestamp or null
        promo_code, // the actual code string e.g. "WELCOME20"
        promo_max_redemptions, // per-code limit (1 = single use)
        note, // internal note stored in metadata
      } = body;

      // Create the coupon
      const couponParams: Stripe.CouponCreateParams = {
        name,
        duration: duration ?? "once",
        metadata: { note: note ?? "", created_by: "admin" },
      };
      if (discount_type === "percent") {
        couponParams.percent_off = Number(percent_off);
      } else {
        couponParams.amount_off = Math.round(Number(amount_off) * 100); // cents
        couponParams.currency = currency;
      }
      if (duration === "repeating" && duration_in_months) {
        couponParams.duration_in_months = Number(duration_in_months);
      }
      if (max_redemptions) couponParams.max_redemptions = Number(max_redemptions);
      if (redeem_by) couponParams.redeem_by = Number(redeem_by);

      const coupon = await stripe.coupons.create(couponParams);

      // Create the promo code
      const promoParams: Stripe.PromotionCodeCreateParams = {
        coupon: coupon.id,
        code: promo_code.toUpperCase().replace(/\s+/g, "-"),
        metadata: { note: note ?? "" },
      };
      if (promo_max_redemptions) promoParams.max_redemptions = Number(promo_max_redemptions);
      if (redeem_by) promoParams.expires_at = Number(redeem_by);

      const promoCode = await stripe.promotionCodes.create(promoParams);

      return new Response(JSON.stringify({ coupon, promo_code: promoCode }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // ── DEACTIVATE promo code ─────────────────────────────────────────────────
    if (action === "deactivate_promo") {
      const { promo_code_id } = body;
      const updated = await stripe.promotionCodes.update(promo_code_id, { active: false });
      return new Response(JSON.stringify({ promo_code: updated }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // ── REACTIVATE promo code ─────────────────────────────────────────────────
    if (action === "reactivate_promo") {
      const { promo_code_id } = body;
      const updated = await stripe.promotionCodes.update(promo_code_id, { active: true });
      return new Response(JSON.stringify({ promo_code: updated }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // ── DELETE coupon (and all its promo codes) ───────────────────────────────
    if (action === "delete_coupon") {
      const { coupon_id } = body;
      const deleted = await stripe.coupons.del(coupon_id);
      return new Response(JSON.stringify({ deleted }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // ── GET Scout users who haven't upgraded (for nudge emails) ──────────────
    if (action === "scout_nudge_list") {
      const adminClient = createClient(
        Deno.env.get("SUPABASE_URL") ?? "",
        Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
        { auth: { autoRefreshToken: false, persistSession: false } }
      );

      const { days_since_signup = 7 } = body;
      const cutoff = new Date();
      cutoff.setDate(cutoff.getDate() - Number(days_since_signup));

      const { data: profiles, error } = await adminClient
        .from("profiles")
        .select("id, email, display_name, created_at, stripe_customer_id")
        .eq("role", "free")
        .lt("created_at", cutoff.toISOString())
        .order("created_at", { ascending: false })
        .limit(200);

      if (error) {
        return new Response(JSON.stringify({ error: error.message }), {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      return new Response(JSON.stringify({ users: profiles ?? [] }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ error: "Unknown action" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("stripe-discounts error:", err);
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
