# DIY Off-Grid Advisor — Master Recommendation & Build Plan
> Written: 2026-04-29 | Full platform audit + prioritised build plan
> This supersedes all previous sprint plans as the single source of truth.

---

## Platform Health Score (Honest Assessment)

| Layer | Score | Status |
|-------|-------|--------|
| Foundation (Auth, Profiles, Mobile) | 9.2/10 | ✅ Excellent |
| Build & Planning (Calculators, Wizard) | 9.0/10 | ✅ Excellent |
| Learn (AI Tutor, Adaptive, Skill) | 9.5/10 | ✅ World-class |
| Community (Q&A, Hub, Contribution) | 8.8/10 | ✅ Strong |
| Trip & Travel (Planner, Campsites) | 8.5/10 | ✅ Good |
| Monetization (Stripe, Tiers) | 7.5/10 | ⚠️ Needs Stripe price IDs |
| Safety & Privacy | 8.5/10 | ✅ Strong |
| UI/UX Polish | 7.8/10 | ⚠️ Several issues found |
| Contribution/Sentinel System | 8.0/10 | ✅ Good foundation |
| **Overall** | **8.7/10** | **Near launch-ready** |

---

## Critical Issues Fixed (This Session)

| Issue | Fix Applied | Status |
|-------|-------------|--------|
| Black screen flash on page navigation | PageTransition now uses white bg, 80ms transition | ✅ Fixed |
| User menu overflows off-screen | max-height + overflow-y-auto added | ✅ Fixed |
| Nav dropdowns blocked by RigIdentityBar | Full z-index stack reordered | ✅ Fixed |
| Navbar z-index conflict with bars | Navbar → z-[55], dropdowns → z-[65] | ✅ Fixed |

---

## Full Recommendation List

### TIER 1 — CRITICAL (Fix Before Any Marketing)

#### R1. Stripe Price IDs — Revenue Blocker
**Problem:** Stripe is connected but 8 price IDs are missing from Supabase secrets. Zero revenue possible.
**Fix:** Add 8 secrets to Supabase edge function config:
- `STRIPE_PRICE_BUILDER_MONTHLY`, `STRIPE_PRICE_BUILDER_ANNUAL`
- `STRIPE_PRICE_TRAVELLER_MONTHLY`, `STRIPE_PRICE_TRAVELLER_ANNUAL`
- `STRIPE_PRICE_VANLIFER_MONTHLY`, `STRIPE_PRICE_VANLIFER_ANNUAL`
- `STRIPE_PRICE_FLEET_MONTHLY`, `STRIPE_PRICE_FLEET_ANNUAL`
**Effort:** 30 minutes (user action in Supabase dashboard)
**Impact:** Unlocks all revenue

#### R2. UI Navigation Issues (FIXED THIS SESSION)
**Problem:** Black screen flash, user menu overflow, dropdown z-index conflicts
**Status:** ✅ Fixed

#### R3. RigIdentityBar + CrossDomainContextBar — Chrome Overload
**Problem:** Logged-in users have 178px of chrome before any page content (navbar 62px + context bar 36px + rig bar 80px). On a 768px screen that's 23% of the viewport eaten by bars.
**Fix:** Merge CrossDomainContextBar and RigIdentityBar into a single 48px unified bar. Show rig name, SOC, and contextual action in one row.
**Effort:** 2-3 days
**Impact:** High — every logged-in page feels more spacious

#### R4. Splash Screen — Shows Every Page Load
**Problem:** The splash screen fires on every hard refresh, not just first visit. Returning users see it every time.
**Fix:** Check `sessionStorage` — skip splash if already shown this session.
**Effort:** 30 minutes
**Impact:** Medium — reduces friction for returning users

---

### TIER 2 — HIGH PRIORITY (Next 2-4 Weeks)

#### R5. Verified Contributor Public Profile Page
**Problem:** The tier/contribution system exists but there's no public, shareable credential page. Contributors can't prove their expertise outside the platform.
**Fix:** Build `/contributor/:username` — public page showing tier, contribution history, verified badge, shareable URL. LinkedIn-linkable.
**Effort:** 2-3 days
**Impact:** High — makes the contribution system feel real and valuable

#### R6. Contribution Feedback Loops — Points Toast + Ceremonies
**Problem:** Points are awarded silently. Users don't know they earned points or levelled up.
**Status:** Built in previous session (PointsToast, FirstContributionCeremony, TierUpgradeCeremony)
**Remaining:** Verify all ceremonies fire correctly in production

#### R7. Partner Rewards Infrastructure
**Problem:** Guardian+ contributors have no commercial incentive. The "Coming Soon" section exists but needs real brand outreach.
**Fix:** Approach Victron, Renogy, Battle Born with the pitch: "Our Guardian+ contributors are your most knowledgeable customers." Build the discount code redemption flow.
**Effort:** 1 week (code) + ongoing (partnerships)
**Impact:** High — makes tier progression commercially valuable

#### R8. Early Access Feature Flag System
**Problem:** The early access promise (Sleuth = 2 weeks early, Guardian = 4 weeks, Sentinel = 6 weeks) has no implementation.
**Fix:** Add `early_access_tier` column to `feature_status` table. Gate feature visibility by contributor tier.
**Effort:** 2-3 days
**Impact:** Medium — makes upper tiers feel exclusive

#### R9. Premium Fee Waiver — Active Contributor Check
**Problem:** The fee waiver promise (Guardian with 10+ contributions/30 days = premium free) has no implementation.
**Fix:** Build `check-contributor-premium-waiver` edge function (already exists in Supabase functions list). Wire into Stripe checkout flow.
**Effort:** 2-3 days
**Impact:** High — powerful retention mechanic for top contributors

#### R10. Content Licensing / Featured Contributor
**Problem:** No mechanism to credit or reward contributors whose content gets featured.
**Fix:** Add `featured_at` and `featured_context` columns to `experience_reports`, `community_questions`, `campsite_submissions`. Build "Featured Contributor" badge. Show on public profile.
**Effort:** 2 days
**Impact:** Medium — aspirational goal for contributors

---

### TIER 3 — MEDIUM PRIORITY (4-8 Weeks)

#### R11. Trip Planner — "Will I Make It?" Calculator
**Problem:** The trip planner shows stops and weather but doesn't calculate power budget across the route. This is the killer feature that nobody else has.
**Fix:** Build `TripViabilityEngine` — calculates SOC at each stop based on solar yield, driving charge, and daily loads. Shows green/yellow/red battery timeline.
**Effort:** 1.5 weeks
**Impact:** Very High — unique differentiator, screenshot-worthy

#### R12. Campsite Monthly Solar Data
**Problem:** The `psh_jan` through `psh_dec` columns exist in the schema but are NULL for all campsites. The month selector does nothing.
**Fix:** Run the campsite seeder to populate monthly PSH data. Add sparkline to campsite cards.
**Effort:** 2-3 days
**Impact:** High — makes campsite cards actually useful

#### R13. Smart Equipment Recommendations on Trips
**Problem:** When trip viability is low, users don't know what to buy to fix it.
**Fix:** Build `InvestmentRecommendationEngine` — calculates marginal utility of each upgrade (100W panel, DC-DC charger, bigger battery) and ranks by ROI.
**Effort:** 1 week
**Impact:** High — revenue opportunity + user value

#### R14. Offline Mode for Core Features
**Problem:** Vanlifers are often offline. The app is 100% online-dependent.
**Fix:** Service worker + IndexedDB for calculators, learn content, and saved trip data. "Download offline pack" for regions.
**Effort:** 2 weeks
**Impact:** High — table stakes for the target user

#### R15. Installer Commercial Pathway
**Problem:** Installers on the platform have no commercial advantage from contributing.
**Fix:** Connect contributor tier to installer profile. "Community-Verified Installer" badge for Guardian+ installers. Higher search ranking.
**Effort:** 1 week
**Impact:** High — Airbnb Superhost model

#### R16. Monitoring Data in Trip Planner
**Problem:** Trip planner assumes 100% starting SOC. Users with Victron/Renogy monitoring have real SOC data that's ignored.
**Fix:** Pull real SOC from `monitoring_readings` as trip starting point. Compare actual vs predicted yield.
**Effort:** 1 week
**Impact:** Medium — closes the prediction loop

#### R17. SOC History & Battery Health Trend
**Problem:** SOC history table exists but there's no visualization. Users can't see battery health trends over time.
**Fix:** Build SOC history sparkline on dashboard. Battery health trend card. Health score history chart.
**Effort:** 3-4 days
**Impact:** Medium — engagement + retention

#### R18. Bookmark Sync to Supabase
**Problem:** Feed bookmarks and learn bookmarks are localStorage only. Lost on new device.
**Fix:** Sync bookmarks to `profiles.metadata` or a dedicated `user_bookmarks` table.
**Effort:** 1-2 days
**Impact:** Medium — data persistence

#### R19. Feed Search — Server-Side
**Problem:** Community feed search filters client-side only. Breaks with large datasets.
**Fix:** Wire to Supabase full-text search on `community_posts`.
**Effort:** 1-2 days
**Impact:** Medium — scalability

#### R20. Installer Verification — Write to Supabase
**Problem:** "I've used them" button is optimistic only — doesn't persist.
**Fix:** Insert verification record to `community_installers` table.
**Effort:** Half a day
**Impact:** Low-Medium — data integrity

---

### TIER 4 — POLISH & SCALE (8-16 Weeks)

#### R21. Theme Unification
**Problem:** ~1,000 hardcoded hex colors across 500+ files. Two navbar items ignore the theme.
**Fix:** Systematic replacement with semantic CSS tokens. 7-week project.
**Effort:** 7 weeks
**Impact:** Medium — visual consistency

#### R22. AI Trip Optimization (Natural Language)
**Problem:** Users have to manually build trips stop by stop.
**Fix:** "I want to go from Melbourne to Cairns in 3 weeks" → AI returns complete solar-optimized itinerary.
**Effort:** 2 weeks
**Impact:** Very High — "holy shit" feature

#### R23. Route-Aware Solar Optimization
**Problem:** Trip planner doesn't suggest alternative campsites that would improve power budget.
**Fix:** Build `RouteOptimizer` — scores nearby campsites by solar yield + driving distance + power impact.
**Effort:** 1.5 weeks
**Impact:** High — unique differentiator

#### R24. Global Campsite Database
**Problem:** 12 campsites (Australia only) vs iOverlander's 30,000+.
**Fix:** Expand OSM seeder to global. Target 10,000+ campsites.
**Effort:** 2 weeks
**Impact:** High — growth engine

#### R25. Mobile App (PWA → Capacitor)
**Problem:** No app store presence. Vanlifers live on their phones.
**Fix:** PWA first (manifest + service worker), then Capacitor wrapper for iOS/Android.
**Effort:** 3-4 weeks
**Impact:** High — distribution

#### R26. New Verticals
**Problem:** Platform is van-focused. Marine, cabin, RV builders are underserved.
**Fix:** Add system types: marine (ABYC), cabin, RV, emergency backup.
**Effort:** 2-3 weeks each
**Impact:** High — market expansion

#### R27. Referral System
**Problem:** No word-of-mouth mechanics.
**Fix:** Referral codes, invite flow, affiliate tracking.
**Effort:** 1 week
**Impact:** High — growth

#### R28. Notification Digest Email
**Problem:** No email engagement loop. Users forget to come back.
**Fix:** Weekly system status summary email. "Your battery health dropped 3 points this week."
**Effort:** 1 week
**Impact:** Medium — retention

#### R29. Build Readiness Score
**Problem:** Users don't know when their build is "ready" to go live.
**Fix:** Post-completion Claude assessment. "Your build is 87% ready. Missing: fuse sizing, earthing plan."
**Effort:** 1 week
**Impact:** Medium — engagement

#### R30. Contribution Streak Tracker
**Problem:** No streak mechanic for contributions. Duolingo's most powerful retention tool.
**Fix:** Track consecutive days with at least one contribution. Streak freeze for Guardian+.
**Effort:** 2-3 days
**Impact:** Medium — retention

---

## Build Plan — Phased Execution

### Phase 0: Revenue Unlock (This Week)
**Goal:** Unblock Stripe so the platform can earn money.

| Task | Owner | Effort | Blocker? |
|------|-------|--------|----------|
| Add 8 Stripe price IDs to Supabase secrets | User | 30 min | YES — blocks all revenue |
| Verify Stripe checkout flows (all 4 tiers × 2 billing) | Dev | 2 hours | — |
| Test webhook role assignment | Dev | 1 hour | — |

**Exit criteria:** A user can subscribe to any tier and get the correct role.

---

### Phase 1: UI/UX Foundation (Week 1-2)
**Goal:** Fix the experience issues that make the platform feel unpolished.

| Task | Effort | Priority |
|------|--------|----------|
| ✅ Fix black screen flash (DONE) | — | P0 |
| ✅ Fix user menu overflow (DONE) | — | P0 |
| ✅ Fix nav dropdown z-index (DONE) | — | P0 |
| Fix splash screen — skip on return visit | 30 min | P1 |
| Merge RigIdentityBar + CrossDomainContextBar into unified bar | 2-3 days | P1 |
| Add contribution streak tracker | 2-3 days | P2 |
| Wire premium fee waiver edge function | 2-3 days | P1 |

**Exit criteria:** Navigation feels smooth. No chrome overload. Contribution system has commercial hooks.

---

### Phase 2: Contributor Credential System (Week 2-3)
**Goal:** Make the contribution tier feel real and valuable outside the platform.

| Task | Effort | Priority |
|------|--------|----------|
| Build `/contributor/:username` public profile page | 2-3 days | P1 |
| Add tier badge to community answers and posts | 1 day | P1 |
| Add "Partner Rewards — Coming Soon" section | 0.5 day | P2 |
| Build early access feature flag system | 2-3 days | P2 |
| Add "Featured Contributor" status for content licensing | 2 days | P2 |
| Approach 3 brands for discount partnerships | Ongoing | P1 |

**Exit criteria:** A Guardian contributor has a public, shareable credential page. Tier progression has commercial value.

---

### Phase 3: Trip Planner — The Killer Feature (Week 3-6)
**Goal:** Build the "Will I Make It?" calculator that nobody else has.

| Task | Effort | Priority |
|------|--------|----------|
| Populate campsite monthly PSH data (run seeder) | 2-3 days | P1 |
| Add sparkline to campsite cards | 1 day | P1 |
| Build TripViabilityEngine | 1.5 weeks | P1 |
| Build TripViabilityPanel (battery timeline) | 3-4 days | P1 |
| Build InvestmentRecommendationEngine | 1 week | P2 |
| Wire real SOC from monitoring as trip start | 1 week | P2 |
| Add weather-adjusted yield (14-day forecast) | 1.5 weeks | P2 |

**Exit criteria:** Every trip shows a viability score with per-stop battery timeline. Low-viability trips show specific upgrade recommendations.

---

### Phase 4: Data Persistence & Scale (Week 6-8)
**Goal:** Fix data that's currently lost or client-side only.

| Task | Effort | Priority |
|------|--------|----------|
| Sync bookmarks to Supabase | 1-2 days | P2 |
| Wire feed search to server-side | 1-2 days | P2 |
| Wire installer verification to Supabase | 0.5 day | P2 |
| SOC history sparkline on dashboard | 3-4 days | P2 |
| Battery health trend card | 2-3 days | P2 |
| Notification digest email (weekly) | 1 week | P3 |

**Exit criteria:** No user data is lost on device change. All community interactions persist correctly.

---

### Phase 5: Offline & Mobile (Week 8-12)
**Goal:** Make the platform work for vanlifers who are actually off-grid.

| Task | Effort | Priority |
|------|--------|----------|
| Service worker + manifest (PWA) | 1 week | P1 |
| Offline calculators (loads, cable, MPPT) | 1 week | P1 |
| Offline learn content (top 3 modules) | 1 week | P2 |
| Download offline packs (regional campsite data) | 1 week | P2 |
| Capacitor wrapper (iOS/Android) | 3-4 weeks | P3 |

**Exit criteria:** Core calculators and learn content work in airplane mode.

---

### Phase 6: Scale & Expansion (Week 12-20)
**Goal:** Grow beyond vanlife. Expand globally.

| Task | Effort | Priority |
|------|--------|----------|
| AI trip optimization (natural language) | 2 weeks | P1 |
| Route-aware solar optimization | 1.5 weeks | P1 |
| Global campsite database (10,000+) | 2 weeks | P2 |
| New verticals (marine, cabin, RV) | 2-3 weeks each | P2 |
| Referral system | 1 week | P2 |
| Installer commercial pathway | 1 week | P2 |
| Build readiness score | 1 week | P3 |
| Theme unification | 7 weeks | P3 |

**Exit criteria:** Platform serves 4+ build verticals. 10,000+ campsites. AI trip planning live.

---

## What Makes This Platform Unique (The Moat)

These are the features that competitors cannot easily copy because they require the data flywheel:

1. **Build-aware AI tutor** — Claude knows your actual components, voltage, chemistry, region. Nobody else has this.
2. **"Will I Make It?" trip calculator** — Power budget across a multi-stop route using your actual system specs. Nobody else has this.
3. **Community accuracy program** — Spec corrections, fact checks, and bug reports all feed into one reputation ladder. Nobody else has this.
4. **Contributor credential system** — A Guardian-tier contributor has a verifiable, LinkedIn-linkable credential. Nobody else has this.
5. **Regional theme system** — 216 regional variants that adapt the entire UI to your location. Nobody else has this.

---

## The One Thing

If you could only do one thing in the next 30 days, it's this:

**Add the Stripe price IDs and run a full checkout test.**

Everything else is polish. Without revenue, the platform can't sustain itself. The moment Stripe is live, the platform is a business.

After that: build the "Will I Make It?" trip calculator. That's the feature that will get press coverage, social shares, and word-of-mouth. It's the screenshot-worthy moment that makes someone say "I've never seen anything like this."

---

*Written: 2026-04-29. Next review: 2026-05-15.*
