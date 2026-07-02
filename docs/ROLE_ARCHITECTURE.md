# Role & Permission Architecture — Dev Reference

> ⚠️ NAMING COLLISION ALERT: `scout` appears in TWO separate systems. Read carefully to avoid confusion.

## The Four Identity Systems

Our platform has **four independent identity fields** on the `profiles` table. They do NOT overlap.

| Column | Type | What it means | Who sets it |
|--------|------|---------------|-------------|
| `role` | `text` (single enum) | **Account tier** — what the user paid for | Stripe webhooks (automatic) or admin (manual) |
| `contributor_level` | `text` (single enum) | **Community reputation** — earned via points | System (automatic, based on activity score) |
| `roles[]` | `text[]` (array) | **Capability subroles** — what they can DO | Admin (manual assignment only) |
| `installer_id` | `uuid` (FK) | **Directory profile** — linked installer business | Admin (manual, separate from `role='installer'`) |

---

## 1. `role` — Account Tier (PAID TIER)

**This is the Stripe subscription tier.** It controls what features the user can access.

### Enum values (in order):
```
scout → builder → traveller → vanlifer → fleet → installer → admin
```

- `scout` — free tier, no subscription
- `builder` — paid, DIY planning tools
- `traveller` — paid, live monitoring & trip tools
- `vanlifer` — paid, everything + exclusives
- `fleet` — paid, multi-rig/team (contact sales, not self-serve yet)
- `installer` — paid, pro installer tools (manual admin assignment until Stripe products exist)
- `admin` — internal staff, gets vanlifer-equivalent access

### How it's set:
- **Stripe webhooks** auto-update `role` on subscription events (`checkout.session.completed`, `subscription.updated`, `subscription.deleted`, `invoice.paid`)
- **Manual admin** can override via admin panel (logged to `role_audit_log`)

### Source of truth strategy (Option A — preferred):
Make `role` the single source of truth. `stripe_subscription_tier` should be derived from or synced with `role`, not the other way around. Currently both coexist and can drift — the frontend (`useUserTier.ts`, `useCurrentTier`) defensively checks both.

---

## 2. `contributor_level` — Community Reputation (EARNED)

**This is independent community standing.** It carries across account tier changes.

### Ladder:
```
scout (0-99 pts) → spotter (100-499) → sleuth (500-1999) → guardian (2000-4999) → sentinel (5000+)
```

### Key rules:
- **NOT in `roles[]`**. Do NOT migrate it there. Contributor reputation is earned; `roles[]` is admin-assigned capabilities.
- **Carries across tier changes.** A Builder who upgrades to Vanlifer keeps their `sleuth` status.
- **Visual badge only.** Does NOT gate features (except maybe leaderboard rank).

---

## 3. `roles[]` — Capability Subroles (ADMIN-ASSIGNED)

**Stackable capabilities.** A user can have zero, one, or many.

### Examples:
- `spec_checker` — can verify/edit component specs
- `moderator` — can moderate community content
- `tester` — early feature access
- `forum_rep` — community representative
- `installer` — wait, NO. Installer PAID TIER is `role = 'installer'`. Do NOT use `roles[]` for that.

### How it's set:
- Admin panel only
- Manual assignment, no automatic assignment

---

## 4. `installer_id` — Directory Profile (SEPARATE FK)

**Links to the installer directory table.** A user can have an `installer_id` without having `role = 'installer'` (e.g., a retired installer who downgraded to Scout but kept their directory listing).

### Key rule:
- `installer_id` and `role = 'installer'` are SEPARATE concerns
- One does not imply the other

---

## Naming Collision: `scout`

| System | `scout` means |
|--------|---------------|
| `role` | Free user, no subscription |
| `contributor_level` | 0-99 reputation points, new community member |

These are **semantically different.** A user can be `role='vanlifer'` AND `contributor_level='scout'` (paid subscriber, low community activity). Or `role='scout'` AND `contributor_level='sentinel'` (free user, highly active community member).

Always qualify which system you're talking about: "account tier scout" vs "contributor level scout".

---

## Role Audit Log (`role_audit_log` table)

Tracks ALL role changes for accountability and debugging.

| Column | Purpose |
|--------|---------|
| `target_user_id` | Who changed |
| `admin_user_id` | Who made the change (`null` = system/webhook) |
| `action` | `manual_assign`, `manual_revoke`, `system_auto_update` |
| `role_value` | New role after change |
| `previous_role` | Role before change (added for Stripe webhooks) |
| `expires_at` | If temporary assignment |
| `note` | Human-readable reason |
| `created_at` | When |

### Stripe webhook events logged:
- `checkout.session.completed` — new subscription
- `customer.subscription.updated` — tier change or status change
- `customer.subscription.deleted` — cancellation → downgrade to scout
- `invoice.paid` — renewal or reactivation

### Manual admin events logged:
- Admin panel assignments
- Admin panel revocations

---

## Guest Users

- No DB row
- No writes to any system
- `localStorage`/anonymous state only
- Effectively `role = null` for all permission checks

---

## Future: Installer Stripe Integration

When ready:
1. Create Stripe products + price IDs for Installer tier
2. Add `STRIPE_PRICE_INSTALLER_MONTHLY` and `STRIPE_PRICE_INSTALLER_ANNUAL` env vars
3. Update all 4 Stripe edge functions:
   - `stripe-checkout` — add installer price mapping
   - `stripe-webhook` — already handles installer in `resolveTierFromSubscription` (done)
   - `stripe-product-setup` — add installer product
   - `verify-checkout-session` — add installer tier mapping
4. Add Installer to `TierBadge`, `useUserTier`, and `/pricing` page as self-serve
5. Update `role_audit_log` to track installer transitions

---

## Checklist Before Adding a New Tier

- [ ] Add to `role` enum in DB
- [ ] Add to `profiles_role_check` constraint
- [ ] Add to `TierBadge.tsx` `UserTier` + `TIER_CONFIG`
- [ ] Add to `useUserTier.ts` detection logic
- [ ] Add to pricing page `TierId` + `useCurrentTier` + `TIER_RANK`
- [ ] Add to `resolveTierFromSubscription` in stripe-webhook
- [ ] Add to `tierToRole` in stripe-webhook
- [ ] Add Stripe price env vars (if paid tier)
- [ ] Update all 4 Stripe edge functions (if paid tier)
- [ ] Add current plan banner handling in pricing page (if not in card grid)
- [ ] Document in this file