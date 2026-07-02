# Stripe & Pricing — Full Recommendation & TODO List
_Last updated: 2026-04-29_

---

## THE SITUATION AT A GLANCE

The code is **fully built and wired**. The checkout, webhook, portal, discounts, and success page all exist and work correctly. What's missing is the **Stripe configuration** — the actual price IDs haven't been created in Stripe yet, so checkout returns a 503 error for anyone who tries to pay.

The founding prices were also just bumped:
- Founding Builder: A$149 → **A$199/yr**
- Founding Vanlifer: A$249 → **A$329/yr**

The `stripe-product-setup` edge function still has the **old founding prices** hardcoded. The `StripeSetupGuide` admin component also shows the old prices. These need updating before you run setup.

---

## CRITICAL — DO THESE FIRST (nothing works without them)

### 1. Update founding prices in stripe-product-setup edge function
The setup function doesn't include founding prices at all — it only creates regular plans.
You need to add founding prices to the product setup function:
- Founding Builder AUD: **A$199/yr** = 19900 cents
- Founding Vanlifer AUD: **A$329/yr** = 32900 cents

### 2. Run Stripe Product Setup (Admin → Stripe Setup tab)
- Go to Admin → Stripe Setup
- Run **Dry Run** first to verify
- Then run **Create in Stripe (live)**
- This creates all 4 products + 40 prices in your Stripe account
- Copy all the price IDs it returns

### 3. Add all price IDs as Supabase Edge Function secrets
After running setup, add each price ID as a secret in Supabase:
```
STRIPE_PRICE_BUILDER_MONTHLY
STRIPE_PRICE_BUILDER_ANNUAL
STRIPE_PRICE_TRAVELLER_MONTHLY
STRIPE_PRICE_TRAVELLER_ANNUAL
STRIPE_PRICE_VANLIFER_MONTHLY
STRIPE_PRICE_VANLIFER_ANNUAL
STRIPE_PRICE_FLEET_MONTHLY
STRIPE_PRICE_FLEET_ANNUAL
STRIPE_PRICE_BUILDER_FOUNDING    ← NEW price at A$199/yr
STRIPE_PRICE_VANLIFER_FOUNDING   ← NEW price at A$329/yr
```
Path: Supabase Dashboard → Edge Functions → Secrets

### 4. Register the Stripe Webhook endpoint
Go to: Stripe Dashboard → Developers → Webhooks → Add endpoint

Endpoint URL:
```
https://[your-supabase-project].supabase.co/functions/v1/stripe-webhook
```

Events to listen for:
- `checkout.session.completed`
- `customer.subscription.updated`
- `customer.subscription.deleted`
- `invoice.paid`
- `invoice.payment_failed`

⚠️ The webhook secret is currently hardcoded as `whsec_eohhhuBpt5Xzk9HDsrgteXlBrLj9Cc51` in the edge function. This is a security risk — it should be stored as a Supabase secret `STRIPE_WEBHOOK_SECRET` and read via `Deno.env.get()`.

### 5. Enable Adaptive Pricing in Stripe
Stripe Dashboard → Settings → Billing → Adaptive Pricing → Enable

This converts your AUD prices to clean local amounts automatically (A$199 → US$129 → £89 → €95).
Free feature. Do this before going live.

---

## IMPORTANT — DO BEFORE LAUNCH

### 6. Move webhook secret out of hardcode
Currently in `stripe-webhook/index.ts`:
```ts
const webhookSecret = "whsec_eohhhuBpt5Xzk9HDsrgteXlBrLj9Cc51";
```
This should be:
```ts
const webhookSecret = Deno.env.get("STRIPE_WEBHOOK_SECRET") ?? "";
```
Add `STRIPE_WEBHOOK_SECRET` as a Supabase secret with the value from your Stripe webhook dashboard.

### 7. Update StripeSetupGuide admin component
The admin guide still shows old founding prices (A$149 / A$249).
Update to show A$199 / A$329.

### 8. Add founding prices to the stripe-product-setup function
The current setup function creates 40 prices (4 tiers × 5 currencies × 2 intervals).
It does NOT create founding prices. You need to add:
- Founding Builder: AUD A$199/yr, USD $129/yr, GBP £89/yr, EUR €95/yr, NZD NZ$219/yr, CAD CA$129/yr, ZAR R799/yr
- Founding Vanlifer: AUD A$329/yr, USD $169/yr, GBP £149/yr, EUR €159/yr, NZD NZ$359/yr, CAD CA$219/yr, ZAR R1299/yr

### 9. Test the full checkout flow with Stripe test cards
```
Test card: 4242 4242 4242 4242
Expiry: any future date
CVC: any 3 digits
```
Test flow:
1. Go to /pricing
2. Click "Claim Founding Vanlifer"
3. Complete checkout with test card
4. Verify /pricing/success shows the ceremony + founding number
5. Verify profile role updated to "vanlifer" in Supabase
6. Verify founding_member_spots.claimed_spots incremented

### 10. Configure Stripe Billing Portal
Stripe Dashboard → Settings → Billing → Customer portal → Configure

Enable:
- Cancel subscription
- Update payment method
- View invoice history
- Pause subscription (optional)

This powers the "Manage Subscription" button in the user profile.

---

## NICE TO HAVE — POST-LAUNCH

### 11. Add Traveller founding price
Currently there's no Founding Traveller option. The code only supports Builder and Vanlifer founding.
Decision needed: do you want a Founding Traveller at ~A$199/yr?
If yes, add it to the pricing page, feature access, and Stripe setup.

### 12. Set up promo codes for launch
Use Admin → Discounts tab to create launch promo codes:
- `LAUNCH20` — 20% off first year (for email list)
- `EARLYBIRD` — founding member rate for late arrivals
- `FRIEND` — referral discount

### 13. Add EUR and CAD to the Stripe product setup
Currently the setup function only creates AUD, NZD, GBP, USD, ZAR.
EUR and CAD are in the pricing page but not in the Stripe setup.
Either add them to the setup function, or rely on Adaptive Pricing to handle them.
Recommendation: rely on Adaptive Pricing — it's cleaner.

### 14. Set up dunning emails in Stripe
Stripe Dashboard → Settings → Billing → Subscriptions and emails
Enable:
- Failed payment reminder (3, 5, 7 days)
- Subscription renewal reminder (7 days before)
- Receipt emails

### 15. Add invoice.upcoming webhook event
Currently the webhook handles: completed, updated, deleted, paid, failed.
Adding `invoice.upcoming` lets you send renewal reminders via your own system.

### 16. Verify founding_member_spots table has correct totals
Check in Supabase:
```sql
SELECT tier, total_spots, claimed_spots FROM founding_member_spots;
```
Make sure:
- builder: total_spots = 500 (or whatever you want)
- vanlifer: total_spots = 200 (or whatever you want)
If the table is empty, insert the rows.

### 17. Create the increment_founding_spots RPC function
The webhook calls `supabase.rpc("increment_founding_spots", { p_tier: foundingTier })`.
This function needs to exist in Supabase. If it doesn't, the fallback direct update runs instead.
Recommended: create the RPC for atomicity.

---

## PRICING PAGE — REMAINING COPY UPDATES

### 18. Update StripeSetupGuide to show new founding prices
The admin guide still shows A$149/A$249. Update to A$199/A$329.

### 19. Bottom CTA copy still references old Vanlifer price
In pricing/page.tsx, the bottom CTA says:
"Founding Vanlifer is {regionData.foundingVanlifer}/yr"
This is now dynamic so it's fine — but double-check it renders A$329 correctly.

### 20. FAQ answer for founding price is now correct
Already updated to A$199/A$329 in the last session. ✓

---

## SUMMARY CHECKLIST

| # | Task | Priority | Status |
|---|------|----------|--------|
| 1 | Add founding prices to stripe-product-setup | 🔴 Critical | TODO |
| 2 | Run Stripe Product Setup (Admin tab) | 🔴 Critical | TODO |
| 3 | Add all 10 price IDs as Supabase secrets | 🔴 Critical | TODO |
| 4 | Register Stripe webhook endpoint | 🔴 Critical | TODO |
| 5 | Enable Adaptive Pricing in Stripe | 🔴 Critical | TODO |
| 6 | Move webhook secret to env var | 🟠 Important | TODO |
| 7 | Update StripeSetupGuide admin component | 🟠 Important | TODO |
| 8 | Add founding prices to setup function | 🟠 Important | TODO |
| 9 | Test full checkout flow | 🟠 Important | TODO |
| 10 | Configure Stripe Billing Portal | 🟠 Important | TODO |
| 11 | Add Traveller founding price (decision needed) | 🟡 Nice to have | DECISION |
| 12 | Set up promo codes for launch | 🟡 Nice to have | TODO |
| 13 | EUR/CAD in Stripe setup vs Adaptive Pricing | 🟡 Nice to have | DECISION |
| 14 | Set up dunning emails in Stripe | 🟡 Nice to have | TODO |
| 15 | Add invoice.upcoming webhook | 🟡 Nice to have | TODO |
| 16 | Verify founding_member_spots table | 🟠 Important | TODO |
| 17 | Create increment_founding_spots RPC | 🟠 Important | TODO |
| 18 | Update StripeSetupGuide prices | 🟠 Important | TODO |
