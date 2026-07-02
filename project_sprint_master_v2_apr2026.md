# DIY Off-Grid Advisor — Master Sprint Plan v2
> Supersedes: project_sprint_master.md + project_sprint_reassessment_apr2026.md
> Written: 2026-04-22 | Full reassessment incorporating all completed work, known bugs, and new licensing model
> This is the single source of truth for all sprint planning going forward.

---

## Platform State — Honest Summary

| Area | Built | Testing Ready | MVP Ready |
|------|-------|:---:|:---:|
| Core tools (loads, wizard, calculators) | ✅ Done | 92% | 88% |
| My Systems + Dashboard | ✅ Done | 95% | 90% |
| Locations | ✅ Done | 90% | 85% |
| Community Q&A + Feed | ✅ Done | 88% | 80% |
| AI integrations (Claude — all 8 functions) | ✅ Done | 85% | 80% |
| Auth + Profiles | ✅ Done | 90% | 85% |
| Stripe / Revenue (2 tiers) | ✅ Done | 85% | 75% |
| Cable Checker (derating, insulation, fuse standards) | ✅ Done | 85% | 80% |
| Smart Defaults + Onboarding Wizard | ✅ Done | 80% | 72% |
| Monitoring (Victron + Renogy) | 🟡 Built, save broken | 55% | 40% |
| Trip Planner (multi-stop) | ✅ Done | 78% | 72% |
| Campsite Layer (browse, solar score) | ✅ Done | 76% | 65% |
| Build Journal + Upgrade Planner | ✅ Done | 87% | 82% |
| Support Tickets | ✅ Done | 85% | 80% |
| Installer Finder | ✅ Done | 82% | 74% |
| **OVERALL** | | **88%** | **80%** |

---

## Licensing Model — NEW (Locked as of 2026-04-22)

This is the foundation everything billing-related is built on. All sprint work involving gates, upgrade prompts, Stripe, and pricing pages references this model.

### The Five Tiers

| Tier | DB Role | Monthly | Annual/mo | Annual Total | Persona |
|------|---------|---------|-----------|--------------|---------|
| **Scout** | `free` | Free | Free | — | Exploring, learning |
| **Builder** | `builder` | A$25 | A$19 | A$228 | Planning or building a system |
| **Traveller** | `traveller` | A$25 | A$19 | A$228 | Already built, optimising travel |
| **Vanlifer** | `vanlifer` | A$45 | A$34 | A$408 | Full-time, wants everything |
| **Fleet** | `fleet` | A$99 | A$79 | A$948 | Installers, pro, multi-rig |

### Tier Positioning

**Scout** — The hook. All calculators, full learn hub, sample build (view/edit/wire/PDF/health score), 1 saved system with basic loads. Enough to show the value, not enough to live on it.

**Builder** — For people planning or building. Full component wizard with all brands + real prices, wire diagram generator, PDF export, build journal, cable checker saved runs, up to 5 systems, upgrade planner, quote/shopping list saving, community reputation + publish builds. **No monitoring** (they haven't installed it yet). **Basic trip mode** (3 saved trips — planning deployments, not daily travel).

**Traveller** — For people who already have a rig and want to get the most out of travel. Monitoring connection (Victron/Renogy), morning briefing, Ask My System AI, full trip mode (unlimited trips), trip planner, campsite system compatibility scores, community campsite reports (view + submit), offline campsite cache, usage tracker, full SOC history + health trends. **No component wizard branded results** (they're not building). **No wire diagram, PDF export, build journal**.

**Vanlifer** — Everything in Builder + Traveller, plus exclusive features: Vanlifer community badge, convoy/group trip sharing, AI trip analysis (post-trip debrief), unlimited systems + location profiles + trips, priority support, early access to new features, custom morning briefing schedule.

**Fleet** — Everything in Vanlifer, plus: up to 25 systems, client management (installer-facing), listed in installer finder with verification, white-label PDF exports (custom branding), multiple user profiles (family/fleet), priority + dedicated support.

### Feature Gate Matrix

| Feature | Scout | Builder | Traveller | Vanlifer | Fleet |
|---------|:-----:|:-------:|:---------:|:--------:|:-----:|
| Calculators, Learn, Solar Forecast | ✅ | ✅ | ✅ | ✅ | ✅ |
| Browse community + sample build | ✅ | ✅ | ✅ | ✅ | ✅ |
| Sample build — full (wire, PDF, health) | ✅ | ✅ | ✅ | ✅ | ✅ |
| 1 saved system + unlimited loads | ✅ | ✅ | ✅ | ✅ | ✅ |
| Health Score (basic) | ✅ | ✅ | ✅ | ✅ | ✅ |
| Trip Mode (1 active trip, no compat score) | ✅ | ✅ | ✅ | ✅ | ✅ |
| Community — browse + answer | ✅ | ✅ | ✅ | ✅ | ✅ |
| Community — ask (3/month) | ✅ | ✅ | ✅ | ✅ | ✅ |
| Price Tracker — sample data | ✅ | ✅ | ✅ | ✅ | ✅ |
| **Component wizard — all brands + prices** | ❌ | ✅ | ❌ | ✅ | ✅ |
| **Wire diagram (own build)** | ❌ | ✅ | ❌ | ✅ | ✅ |
| **PDF export** | ❌ | ✅ | ❌ | ✅ | ✅ |
| **Build journal** | ❌ | ✅ | ❌ | ✅ | ✅ |
| **Up to 5 systems** | ❌ | ✅ | 1 only | ✅ | ✅ |
| **Upgrade planner** | ❌ | ✅ | ❌ | ✅ | ✅ |
| **Save quotes/shopping lists** | ❌ | ✅ | ❌ | ✅ | ✅ |
| **Publish + share build** | ❌ | ✅ | ❌ | ✅ | ✅ |
| **Community reputation + leaderboard** | ❌ | ✅ | ❌ | ✅ | ✅ |
| **Price Tracker — real data + submit** | ❌ | ✅ | ✅ | ✅ | ✅ |
| **Monitoring (Victron/Renogy)** | ❌ | ❌ | ✅ | ✅ | ✅ |
| **Morning Briefing** | ❌ | ❌ | ✅ | ✅ | ✅ |
| **Ask My System** | ❌ | ❌ | ✅ | ✅ | ✅ |
| **Full Trip Mode + Trip Planner** | ❌ | 3 trips | ✅ | ✅ | ✅ |
| **Campsite system compat score** | ❌ | ❌ | ✅ | ✅ | ✅ |
| **Campsite reports — view + submit** | ❌ | ❌ | ✅ | ✅ | ✅ |
| **Offline campsite cache** | ❌ | ❌ | ✅ | ✅ | ✅ |
| **Usage Tracker** | ❌ | ❌ | ✅ | ✅ | ✅ |
| **SOC history + health trend** | ❌ | ❌ | ✅ | ✅ | ✅ |
| **Up to 3 location profiles** | ❌ | ✅ | ✅ | ✅ | ✅ |
| **Vanlifer community badge** | ❌ | ❌ | ❌ | ✅ | ✅ |
| **Convoy/group trip sharing** | ❌ | ❌ | ❌ | ✅ | ✅ |
| **AI trip analysis (post-trip)** | ❌ | ❌ | ❌ | ✅ | ✅ |
| **Unlimited systems + trips** | ❌ | 5 max | 1 only | ✅ | ✅ |
| **Custom morning briefing schedule** | ❌ | ❌ | ❌ | ✅ | ✅ |
| **Client management** | ❌ | ❌ | ❌ | ❌ | ✅ |
| **Installer Finder listing** | ❌ | ❌ | ❌ | ❌ | ✅ |
| **White-label PDF exports** | ❌ | ❌ | ❌ | ❌ | ✅ |
| **Up to 25 systems** | ❌ | ❌ | ❌ | ❌ | ✅ |

### Upgrade Routing Logic

The smarter upgrade prompt — route to the RIGHT tier based on what they're trying to do:

```
User hits component wizard branded gate → "That's a Builder feature"
User hits monitoring gate → "That's a Traveller feature — or get everything with Vanlifer"
User on Builder hits monitoring → "You're a Builder — add Traveller features with Vanlifer for $20 more"
User on Traveller hits wire diagram → "You're a Traveller — add Builder features with Vanlifer for $20 more"
```

This cross-tier upsell is gold. Most SaaS never does this. Implement it.

### Stripe Price IDs Needed

New price IDs to create in Stripe dashboard before billing sprints can be wired:

| Tier | Billing | Price ID (to be filled) |
|------|---------|------------------------|
| Builder | Monthly | `price_builder_monthly` — NEEDS CREATING |
| Builder | Annual | `price_builder_annual` — NEEDS CREATING |
| Traveller | Monthly | `price_traveller_monthly` — NEEDS CREATING |
| Traveller | Annual | `price_traveller_annual` — NEEDS CREATING |
| Vanlifer | Monthly | `price_vanlifer_monthly` — NEEDS CREATING |
| Vanlifer | Annual | `price_vanlifer_annual` — NEEDS CREATING |
| Fleet | Monthly | `price_fleet_monthly` — NEEDS CREATING |
| Fleet | Annual | `price_fleet_annual` — NEEDS CREATING |

> Note: Existing Convoy price IDs (`price_1TO9PSCFXYEkSTrKP1LuupHb`, `price_1TO9RKCFXYEkSTrKiQYACys5`) remain active for existing subscribers. New subscribers go through the new tier system.

---

## Known Bugs — Must Fix Before Any New Sprints

These are confirmed broken. They block other features.

| Bug | Impact | Root Cause | Fix |
|-----|--------|-----------|-----|
| **Monitoring connection save hangs** | Blocks monitoring feature entirely | Almost certainly RLS policy blocking INSERT — session token may not be sent | Check RLS policies on `monitoring_connections` in Supabase dashboard. Add logging before/after insert call |
| **Smart defaults don't write load profiles** | New user dashboard shows "no loads" — health score and energy balance cards incomplete | `getSmartDefaults()` returns loads but they're not written to localStorage load profiles | Write `SmartDefaultLoad[]` to load profile localStorage on auto-create |
| **No default location profile on auto-create** | Solar forecast shows "Add a location" for new users | Auto-create uses splash region data for system but doesn't create a location profile | Create basic `LocationProfile` from splash region data (sun hours, region label) on auto-create |
| **SmartSetupBanner doesn't dismiss on component save** | Persists even after user has explicitly updated gear | Flag only cleared on explicit dismiss button | Clear `smartDefaultFlag` when user saves from component editor or equipment editor |

---

## The Three Phases

```
PHASE 1 — FIX + LICENSING (Sprints L1–L3)
  Fix critical bugs. Build the new 5-tier licensing model end-to-end.
  Pricing page. Feature gates. Stripe wired for all tiers.
  Exit: Revenue working for all 5 tiers. No broken features.

PHASE 2 — UAT READINESS (Sprints U1–U4)
  Close out all incomplete features.
  Monitoring working end-to-end. Smart defaults complete.
  UX polish. Performance audit. Mobile audit.
  Exit: Platform is testing-ready. Real users can be invited.

PHASE 3 — MVP + GO-LIVE (Sprints M1–M3)
  Campsite check-in flow. Campsite report UI.
  Monitoring → AI context integration.
  Launch checklist. End-to-end QA pass. Ship it.
  Exit: Platform is live, discoverable, and generating revenue.

POST-LAUNCH HORIZON
  Referral system. Shared trips (Convoy mode).
  Community campsite flywheel. In-app messaging.
  SOC-aware trip forecasting. Global expansion.
```

---

## PHASE 1 — FIX + LICENSING

### Sprint L1 — Critical Bug Fixes
**Theme:** Fix what's broken before building anything new.
**Effort:** Small | **Must complete before:** L2, L3, everything else

| # | Item | Size | Notes |
|---|------|------|-------|
| L1.1 | **Fix monitoring_connections save** | M | Add console logging. Check RLS on `monitoring_connections`. Fix insert. Confirm working |
| L1.2 | **Write default loads on auto-create** | S | `getSmartDefaults` load data → write to localStorage load profile on auto-create |
| L1.3 | **Create default location profile from splash region** | S | Region detected at splash → create basic `LocationProfile` with sun hours + region label |
| L1.4 | **Clear SmartSetupBanner on component editor save** | XS | Call `clearSmartDefaultFlag()` when user saves from EquipmentEditor or QuickEntryModal |

**Exit criteria:** Monitoring saves. New user dashboard shows loads + location. SmartSetupBanner clears correctly.

---

### Sprint L2 — Licensing Foundation
**Theme:** Build the 5-tier role model. The foundation everything billing depends on.
**Effort:** Medium | **Depends:** L1 complete | **Blocks:** L3, all gate wiring

| # | Item | Size | Notes |
|---|------|------|-------|
| L2.1 | **Update `useFeatureAccess.ts`** — add `builder`, `traveller`, `vanlifer`, `fleet` roles | M | Full feature gate matrix per tier. `outfitter` / `convoy` treated as `builder` for backward compat |
| L2.2 | **Update `UpgradePrompt.tsx`** — support all 5 upgrade targets with smart cross-tier messaging | M | Builder→Traveller gate: "That's a Traveller feature — Vanlifer has both" logic |
| L2.3 | **Update `resolveRole()`** — handle all 5 new DB role values | S | `free` → Scout, `builder` → Builder, `traveller` → Traveller, `vanlifer` → Vanlifer, `fleet` → Fleet. Backward compat: `convoy` / `outfitter` → Builder |
| L2.4 | **Add `UserRole` type to `supabase.ts`** — extend type to include new roles | XS | Add `builder`, `traveller`, `vanlifer`, `fleet` to `UserRole` union type |
| L2.5 | **Wire key feature gates** — monitoring, trip mode, wizard, morning briefing, ask my system | M | These are the most visible gates. Use new `useFeatureAccess` to gate correctly |
| L2.6 | **Pricing page redesign — 5-tier layout** | L | Scout / Builder / Traveller / Vanlifer / Fleet. Builder + Traveller as parallel tiers at $25. Vanlifer as premium combo at $45. Founding Member framing on each paid tier. Annual is the hero CTA. |
| L2.7 | **Onboarding → tier routing** | M | After signup, ask "Are you building or already travelling?" → route to Builder or Traveller pricing page. One question. Clean conversion path. |

**Exit criteria:** 5 tiers exist in code. Feature gates work. Pricing page shows all tiers correctly.

---

### Sprint L3 — Stripe Multi-Tier Wiring
**Theme:** Revenue working for all 5 tiers.
**Effort:** Medium | **Depends:** L2 complete, Stripe price IDs created in dashboard | **Blocks:** Revenue

> ⚠️ **Prerequisite:** Create 8 new Stripe price IDs in Stripe dashboard before this sprint starts. See Stripe Price IDs table above.

| # | Item | Size | Notes |
|---|------|------|-------|
| L3.1 | **Update `stripe-checkout` edge function** | M | Support `tier` param (builder/traveller/vanlifer/fleet) + `billing` (monthly/annual). Map to correct price ID |
| L3.2 | **Update `stripe-webhook` edge function** | M | Map each price ID to the correct DB role on checkout.session.completed and subscription.updated |
| L3.3 | **Update pricing page CTAs** — route each tier to correct Stripe checkout | S | Pass `tier` + `billing` to checkout function |
| L3.4 | **Subscription management page (`/billing`)** | M | Show current tier. Stripe Customer Portal link for upgrade/downgrade/cancel. Downgrade grace period handling |
| L3.5 | **Role downgrade handling** — graceful feature removal when subscription lapses | S | Don't break things. Show upgrade CTA. Existing data preserved |
| L3.6 | **Test all 5 checkout flows end-to-end** | M | Each tier × monthly + annual. Confirm role assigned correctly via webhook |
| L3.7 | **Founding Member badge and pricing lock** | S | Store `founding_member: true` on profile when subscribing in launch window. Price locked in Stripe via coupon |

**Exit criteria:** All 5 paid tiers can be purchased. Webhook assigns correct role. Billing management works.

---

## PHASE 2 — UAT READINESS

### Sprint U1 — Monitoring Complete
**Theme:** Monitoring is your killer feature. Make it work end-to-end.
**Effort:** Medium | **Depends:** L1 (monitoring save fixed)

| # | Item | Size | Notes |
|---|------|------|-------|
| U1.1 | **Wizard MonitoringStep — connect CTA** | M | If user selected Victron/Renogy in wizard, show "Connect live monitoring" CTA with link to `/monitoring-connect`. Detect if already connected |
| U1.2 | **Dashboard monitoring nudge card** | S | Show "Connect live monitoring" card when user has compatible hardware in component_selections but no monitoring connection |
| U1.3 | **Ask My System — inject live readings** | S | Pass current SOC + PV power + daily yield to edge function context when monitoring connected and reading < 30 min old |
| U1.4 | **Morning Briefing — inject live readings** | S | If latest monitoring reading < 30 min, pass to morning-briefing function. Claude says "Your batteries are at 78% right now" not "How full are your batteries?" |
| U1.5 | **Monitoring → Build Diagnosis context** | S | If SOC never hits 100%, if yield consistently < spec → Claude flags it. "Your SOC data shows you never reach 100% — battery may be undersized or charging issue." |
| U1.6 | **Monitoring selector page polish** | S | EcoFlow/Bluetti clearly "coming soon". Focus UI on Victron + Renogy. Remove placeholder content |
| U1.7 | **Gate monitoring at Traveller+** | S | Unauthenticated + Scout + Builder → upgrade prompt. "Monitoring is a Traveller feature — or get everything with Vanlifer" |

**Exit criteria:** Monitoring connects, saves, reads live data. Wizard and dashboard surface it. Claude uses live data.

---

### Sprint U2 — Smart Defaults Completion + C3 Energy Depth
**Theme:** Complete the energy intelligence layer.
**Effort:** Medium | **Depends:** L1 complete

| # | Item | Size | Notes |
|---|------|------|-------|
| U2.1 | **SOC history log** | S | Write SOC readings to `soc_history` table over time. Source: manual check-in or live monitoring. Confirm `soc_history` table structure |
| U2.2 | **Battery health trend sparkline** | S | 7-day SOC history sparkline on dashboard SocSummaryCard. Trend arrow (improving/declining/stable) |
| U2.3 | **Health score history chart** | S | Confirm `HealthHistoryChart.tsx` is properly wired. Fix if not |
| U2.4 | **SOC history feeds Claude** | S | Pass last 7 days of SOC readings to Ask My System + Build Diagnosis edge function context |
| U2.5 | **"Your data this week" summary card** | S | Weekly aggregate: total solar yield, avg morning SOC, biggest load day, autonomy days achieved. From `monitoring_readings` |
| U2.6 | **Monitoring-aware build recommendations** | M | Build Diagnosis edge function: if SOC never > 80% → "battery may be undersized". If PV yield < 50% expected → "panels may be shaded or tilted wrong". Hard data → hard arguments |
| U2.7 | **Anonymous user personalised PreBuildState** | S | Show personalised version for anonymous users with onboarding data (not just the generic "create a system" state) |

**Exit criteria:** SOC history tracked. Sparkline on dashboard. Claude uses real data in advice.

---

### Sprint U3 — UX Polish Pass
**Theme:** Close out all the known UX issues. Get the platform feeling finished.
**Effort:** Medium | **Depends:** L2 (licensing complete — upgrade prompts need to know tiers)

| # | Item | Size | Notes |
|---|------|------|-------|
| U3.1 | **Installer verification → Supabase** | S | Write "I've used them" to `community_installers` table. Not just optimistic |
| U3.2 | **Bookmark sync to Supabase** | S | Write bookmarks to `profiles` metadata or dedicated `bookmarks` table. Currently localStorage only — lost on new device |
| U3.3 | **Feed search — server-side** | M | Supabase full-text search (`ilike` or `ts_vector`). Client-side only breaks on large datasets |
| U3.4 | **Number stepper (+/-) on watt/Ah inputs** | S | AddLoadModal, QuickEntryModal — replace bare `<input type="number">` |
| U3.5 | **Date picker component** | M | Replace native `<input type="date">` across the app. Build `DatePicker` base component |
| U3.6 | **Day labels on Usage Tracker chart** | XS | Mon/Tue/Wed etc below each bar |
| U3.7 | **Cable checker UX improvements** | S | Install options inline nudge. Volt drop quality label (✓ Excellent / ⚠ Acceptable / ✗ Too high). One-way/round-trip toggle |
| U3.8 | **Trip Mode gate — Traveller+** | S | Basic Trip Mode (1 trip) stays free. Full Trip Planner + unlimited trips → Traveller+. Upgrade CTA at the right gate |
| U3.9 | **Campsite system compat score gate — Traveller+** | S | The "how well does your system work here" score is the killer campsite feature. Gate it at Traveller+ |
| U3.10 | **Morning Briefing gate — Traveller+** | S | Gate morning briefing personalisation at Traveller+. Scout/Builder get generic weather summary only |
| U3.11 | **OSM attribution** | XS | "© OpenStreetMap contributors" on campsite pages footer. ODbL licence requirement |

**Exit criteria:** All known UX issues resolved. Gates wired correctly. Attribution present.

---

### Sprint U4 — Performance + SEO + Mobile
**Theme:** Get to launch quality. Lighthouse 85+. No broken mobile flows.
**Effort:** Large | **Depends:** U3 complete

| # | Item | Size | Notes |
|---|------|------|-------|
| U4.1 | **Lighthouse audit** | L | Target 85+ on all pages. Code splitting, lazy loading, image optimisation |
| U4.2 | **SEO audit** | M | Title tags, descriptions, structured data, canonical URLs on all pages |
| U4.3 | **Sitemap generation** | S | `public/sitemap.xml`. Submit to Google Search Console |
| U4.4 | **Mobile responsiveness audit** | L | All core pages: Loads, Wizard, My Systems, Dashboard, Community, Campsite, Trip Planner |
| U4.5 | **Mobile loads FAB** | S | Floating action button for save on Loads page mobile |
| U4.6 | **Rate limiting on edge functions** | S | Prevent abuse. Add per-user rate limit to Claude-calling edge functions |
| U4.7 | **Privacy + GDPR consent flows** | M | Location data opt-in. Data deletion from profile page. Required before EU traffic |
| U4.8 | **Remove dev-only pages** | XS | Gate `/hero-concepts`, `/theme-concepts`, `/testing` to admin only. Not public |
| U4.9 | **Remove palette picker from nav** | XS | Auto-palette only. No manual picker for users |

**Exit criteria:** Lighthouse 85+. All core pages work on mobile. No dev pages visible to public.

---

## PHASE 3 — MVP + GO-LIVE

### Sprint M1 — Campsite Check-in + Report UI
**Theme:** Activate the campsite flywheel. The DB is ready, the UI is missing.
**Effort:** Medium | **Depends:** U1 (Traveller gating done)

| # | Item | Size | Notes |
|---|------|------|-------|
| M1.1 | **Campsite report submit modal** | M | Full UI for `campsite_reports` table. Fields: actual yield %, shade level, signal (carrier + bars), Starlink workable Y/N, road condition, date visited, notes (300 chars). No photos for v1 (no storage bucket) |
| M1.2 | **"Submit a Report" CTA in campsite drawer** | S | Currently the drawer says "Be the first to report" with no action. Add the button |
| M1.3 | **Display community reports in drawer** | M | Show submitted yield reports (anonymised by default). "400W setups average 87% charge in July here" |
| M1.4 | **Fix campsite map** | S | Switch from broken Google Maps embed to native OSM embed or deep link to Google Maps. No API key needed |
| M1.5 | **Campsite reports gate — Traveller+** | S | View reports and submit → Traveller+. Scout can see "X reports available — upgrade to read them" |
| M1.6 | **Community points for first campsite report** | S | Hooks into existing `community_points` system. "Earn 50 points for your first campsite report" |
| M1.7 | **Seed campsites admin trigger** | S | Admin button to trigger `seed-campsites` edge function. Currently no UI trigger |

**Exit criteria:** Users can submit campsite reports. Reports display in the drawer. Map works.

---

### Sprint M2 — AI Integration Depth + Trip Analysis
**Theme:** Wire the edge functions that exist but aren't connected.
**Effort:** Medium | **Depends:** U1, U2 complete

| # | Item | Size | Notes |
|---|------|------|-------|
| M2.1 | **Wire `analyse-trip-result` edge function** | M | Currently exists and is functional but never called from trip planner UI. Fire it after a trip is completed. Show AI trip debrief card |
| M2.2 | **AI trip debrief — Vanlifer-only gate** | S | Post-trip analysis is an exclusive Vanlifer feature. Gate it appropriately |
| M2.3 | **Share trip feature** | M | `is_public` + `share_token` columns exist on `trips` table. Build the "Share my trip" UI. Public URL shows trip card + solar stats + system type (no auth required to view) |
| M2.4 | **Smart campsite recommendations** | M | Claude + campsite data + system profile + trip dates → "Best camps between [A] and [B] for your 400W setup in July" |
| M2.5 | **Monitoring → trip forecast** | S | If user has 6+ months of monitoring data, use their actual yield data in trip forecasts instead of NASA POWER estimates. "Using your actual recorded data (not estimates)" |
| M2.6 | **"Prove it" SOC data in upgrade prompts** | S | When showing upgrade recs, if SOC history shows user hitting 20% reserve regularly, use that data: "Your SOC has hit below 25% on 14 of the last 30 days. Adding 50Ah would change that to 2 days." |

**Exit criteria:** Trip analysis fires and displays. Share trip works. Monitoring data influences forecasts.

---

### Sprint M3 — Launch Checklist + UAT Sign-off
**Theme:** Ship it.
**Effort:** Large | **Depends:** All previous phases complete

| # | Item | Size | Notes |
|---|------|------|-------|
| M3.1 | **End-to-end UAT pass** — all critical flows with real user account | L | See UAT Checklist below |
| M3.2 | **New user onboarding flow review** | M | Walk through as a complete new user. Sign up → auto-create → loads → wizard → first check-in. Fix dead ends |
| M3.3 | **Content audit** | M | No placeholder text. No "TODO". All CTAs wired. All tier names updated (no "Outfitter", no "Convoy" in UI) |
| M3.4 | **Error state audit** | S | Network errors show helpful messages. Auth errors handled gracefully |
| M3.5 | **Empty state audit** | S | All empty states are friendly and have clear next actions |
| M3.6 | **Community moderation check** | S | Flags, warnings, and mod queue working |
| M3.7 | **Admin panel functional check** | S | No errors. All tabs working. Dev commands clean |
| M3.8 | **Launch checklist sign-off** | L | Final review with you before making public |

**Exit criteria:** Platform is live and generating revenue.

---

## UAT Checklist — Critical Path

Every item below must be manually tested end-to-end before go-live. Most will be done during Sprint M3.

### New User Flow
| Flow | Status | Sprint |
|------|--------|--------|
| Sign up with email | ✅ Built | M3 |
| Auto-create system from onboarding data | 🟡 Partial (loads not written) | L1 |
| Smart default system shows loads + location | ❌ Bug | L1 |
| First morning check-in completes successfully | ✅ Built | M3 |
| SmartSetupBanner clears after setup | ❌ Bug | L1 |
| Onboarding tier routing (building vs travelling) | ❌ Not built | L2 |

### Core Tool Flows
| Flow | Status | Sprint |
|------|--------|--------|
| Add loads manually, save, export | ✅ Built | M3 |
| Run component wizard (own build) | ✅ Built | M3 |
| Save wizard result to system | ✅ Built | M3 |
| Create location profile (GPS) | ✅ Built | M3 |
| Cable checker — derating + save run | ✅ Built | M3 |

### Monitoring Flow
| Flow | Status | Sprint |
|------|--------|--------|
| Connect Victron monitoring | 🔴 Broken (save hangs) | L1 |
| Connect Renogy monitoring | 🔴 Broken (save hangs) | L1 |
| Live SOC visible on dashboard | 🟡 Built, blocked by save | L1 |
| Live data in morning briefing | ❌ Not wired | U1 |
| Live data in Ask My System | ❌ Not wired | U1 |

### Trip + Campsite Flows
| Flow | Status | Sprint |
|------|--------|--------|
| Create a multi-stop trip | ✅ Built | M3 |
| Per-stop solar forecast | ✅ Built | M3 |
| Browse campsites (map + list) | ✅ Built | M3 |
| View campsite solar score | ✅ Built | M3 |
| Submit a campsite report | ❌ Not built | M1 |
| View community campsite reports | ❌ Not built | M1 |

### Billing Flows
| Flow | Status | Sprint |
|------|--------|--------|
| Upgrade to Builder (Stripe checkout) | ✅ Built | L3 |
| Upgrade to Traveller | ❌ Not built | L3 |
| Upgrade to Vanlifer | ❌ Not built | L3 |
| Upgrade to Fleet | ❌ Not built | L3 |
| Cancel subscription (Stripe Portal) | ✅ Built | M3 |
| Downgrade handling (data preserved) | 🟡 Partial | L3 |
| Role assigned correctly via webhook | ✅ Built (convoy only) | L3 |

### Community Flows
| Flow | Status | Sprint |
|------|--------|--------|
| Post a community question | ✅ Built | M3 |
| Answer a question | ✅ Built | M3 |
| Publish own build | ✅ Built | M3 |
| Community feed search | ✅ Built (client-side) | U3 |
| Bookmark posts (Supabase-synced) | 🟡 localStorage only | U3 |

### Account + Auth Flows
| Flow | Status | Sprint |
|------|--------|--------|
| Sign in / sign out | ✅ Built | M3 |
| Reset password | ✅ Built | M3 |
| Delete account / data | ❓ Unknown | M3 |
| Profile completeness | ✅ Built | M3 |

---

## Post-Launch Backlog (Horizon 2 — After Go-Live)

These are confirmed scope but not needed for MVP. Do them in order after launch based on usage data.

| Sprint | Feature | Why |
|--------|---------|-----|
| **P1** | Campsite community flywheel (check-in, yield index, matching) | Most impactful post-launch feature. Accumulates data with every user |
| **P2** | Vanlifer convoy/group trip sharing | Killer differentiator. Drives Vanlifer upgrades |
| **P3** | Referral system (share trip → signup → reward) | Every shared trip is a marketing asset |
| **P4** | SOC-aware multi-day trip forecast | "Will MY battery, at MY current SOC, survive MY trip?" |
| **P5** | AI-powered onboarding recovery | Claude detects incomplete setup, gives personalised next steps |
| **P6** | Connectivity intelligence per campsite | Signal, Starlink suitability, road surface data |
| **P7** | Global expansion (units, wiring standards, currency, regional campsite data) | US, UK, EU, ZA, CA — all need localisation |
| **P8** | In-app trip messaging | Between Vanlifer convoy members. Async first, real-time later |
| **P9** | Public trip share pages + OG images | Share a trip publicly. Beautiful link previews |
| **P10** | Notifications + engagement loop | Trip countdown, arrival reminders, solar alerts, weekly digest |

---

## Sprint Summary — What We're Building

### Phases at a Glance

```
PHASE 1 — FIX + LICENSING (3 sprints)
  L1: Bug fixes (monitoring save, smart defaults loads/location, banner dismiss)
  L2: 5-tier licensing (useFeatureAccess, UpgradePrompt, pricing page, onboarding routing)
  L3: Stripe multi-tier (8 price IDs, webhook role mapping, billing management)

PHASE 2 — UAT READINESS (4 sprints)
  U1: Monitoring complete (wizard integration, Claude context, gates)
  U2: Smart defaults complete + SOC history + monitoring-aware AI advice
  U3: UX polish (all known issues, gates wired, attribution)
  U4: Performance + SEO + mobile (Lighthouse 85+, sitemap, GDPR)

PHASE 3 — MVP + GO-LIVE (3 sprints)
  M1: Campsite check-in + report UI (activates the flywheel)
  M2: AI depth + trip analysis (wire orphaned edge functions)
  M3: Launch checklist + UAT sign-off
```

### Sprint Count

| Phase | Sprints | What It Delivers |
|-------|---------|-----------------|
| **Phase 1 — Fix + Licensing** | 3 | Revenue working for all 5 tiers. No broken bugs. |
| **Phase 2 — UAT Readiness** | 4 | Platform is testing-ready. Monitoring works. Polish complete. |
| **Phase 3 — MVP + Go-Live** | 3 | Platform is live. Campsite flywheel active. Revenue generating. |
| **Total to Go-Live** | **10 sprints** | |
| **Post-launch** | 10+ | Social layer, convoy mode, referrals, global expansion |

### Readiness Milestones

```
After Sprint L3 (Phase 1 complete):
  Revenue: ✅ Working for all 5 tiers
  Bugs: ✅ All critical bugs fixed
  Platform: 85% testing ready

After Sprint U4 (Phase 2 complete):
  Testing-ready: ✅ Platform ready for real users
  Performance: ✅ Lighthouse 85+
  Mobile: ✅ All core flows work on mobile
  Platform: 93% testing ready

After Sprint M3 (Phase 3 complete):
  Go-live: ✅ Platform is live
  Campsite flywheel: ✅ Active
  AI depth: ✅ All edge functions wired
  Platform: 96% — LAUNCH
```

---

## What We Haven't Discussed (But Should Factor In)

These aren't in any sprint yet and are worth factoring into planning:

### 1. The "First Check-in Hook" Problem — HIGH VALUE
The morning modal is the retention hook. But the first check-in needs special handling. If a new user checks in with no location/loads set up, they get generic output and never return. Fix: Claude detects "first check-in with incomplete profile" and delivers a personalised onboarding message instead of a generic briefing. "Nice work! Here's what to set up to unlock your full daily briefing..." → links directly to Loads and Location. This is 5 lines of prompt engineering with outsized activation impact. **Add to Sprint U1.**

### 2. Account Data Deletion — REQUIRED FOR GDPR
Currently unknown if a user can fully delete their account and all associated data from the profile page. This is required under GDPR before accepting EU users. If it doesn't exist, it needs to be in Sprint U4. **Check and confirm in Sprint U4.**

### 3. Stripe Trial Strategy
Instead of just "join waitlist", consider: "Try Vanlifer free for 14 days, then choose your tier." Reverse trial — they experience the best version, then decide how much they need. Significantly higher conversion than gating upfront. Implement as a Stripe trial period on the Vanlifer checkout. Can be added to Sprint L3.

### 4. Content SEO from Campsite Data — MEDIUM TERM
Every campsite with community reports is a piece of SEO content. "Solar yield at [campsite] in [month] — community reports" is a real search query. Make campsite pages publicly accessible (no auth required to view) from day one. Add Schema.org markup. Add to Sprint M1.

### 5. The `roles` Array vs `role` String Mismatch
`supabase.ts` defines both a `role: UserRole` string AND a `roles: FunctionalRole[]` array on the `Profile` interface. The new tier system uses `role` string. The moderation system uses `roles` array. This is clean and correct — just document it clearly so future work doesn't get confused. The billing tier is always `role`. Moderation permissions are always in `roles`. Never mix them.

### 6. "Looks Like You're a Traveller" Cross-Tier Upsell
When a Builder user hits a Traveller-gated feature (monitoring, morning briefing, trip planner), don't just show a generic upgrade prompt. Show: "This is a Traveller feature. Want both Builder and Traveller features? Vanlifer is $20 more than Convoy and includes everything." This specific cross-sell message is your highest-converting upsell. Add to Sprint L2 UpgradePrompt work.

---

## Decisions Required Before Sprints Can Proceed

| Decision | Blocks | Status |
|---------|--------|--------|
| **Create 8 Stripe price IDs** in dashboard | Sprint L3 | ❌ Pending — need Builder/Traveller/Vanlifer/Fleet monthly + annual prices created in Stripe |
| **Confirm campsite photos scope** | Sprint M1 | The `campsite_reports.photos` column is JSONB but there's no Supabase Storage bucket. Decision: skip photos for v1 (text reports only) or create bucket. Recommendation: skip photos for v1 |
| **Confirm Fleet/installer client management scope** | Post-launch or M2 | Is client management (assigning systems to clients) in MVP or post-launch? Recommendation: post-launch |
| **Trial strategy** | Sprint L3 | 14-day free trial on Vanlifer tier (reverse trial)? Or waitlist + launch date? Recommendation: 14-day trial |

---

*Single source of truth for all sprint planning. Update this document as sprints complete.*
*Previous planning docs superseded: project_sprint_master.md, project_sprint_reassessment_apr2026.md*
