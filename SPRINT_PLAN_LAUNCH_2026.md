# DIY Off-Grid Advisor — Consolidated Sprint Plan
> **As of:** 2026-05-25 | **Status:** Post-TOP10 Cleanup | **Goal:** Launch-Ready + Differentiation Lock-In
> 
> This document supersedes: `TOP_10_SPRINT_PLAN.md`, `MASTER_BUILD_PLAN.md` Phase 0-5, and all scattered sprint audit files.

---

## Executive Summary

**Where we actually are:**
- The TOP 10 cleanup items are functionally complete (98%)
- The product graph feature was just built (not in any prior plan)
- Pre-built rig types (Phase 1) and Product Intake Pipeline (Phases 1-4) are done but not wired into user journeys
- The platform has 500+ components, 100+ edge functions, 120+ database tables
- Monitoring save bug was flagged as launch-blocking in prior audits — status unknown
- Mobile PWA offline mode exists for wire guide only, not core calculators
- **Real talk:** You're at ~85% "complete" but ~60% "polished and wired together"

**Thesis:** Stop building new features. The next 4-6 weeks should be exclusively about wiring what exists together, fixing the last critical bugs, and making the user journey feel intentional rather than "20 apps stitched together."

---

## Phase L: LAUNCH PREP (Weeks 1-3) — DO FIRST

**Theme:** Fix the broken, wire the orphaned, verify the critical.

### Sprint L1: Critical Path Verification (Days 1-3)

| Task | Why It Matters | Status | Action |
|------|--------------|--------|--------|
| **Monitoring save bug** | Flagged as 🔴 launch-blocking in prior audits. If users can't save monitoring connections, the live data pipeline is dead. | Unknown | Verify `monitoring_connections` insert works end-to-end. Test RLS policies. Confirm `soc_history` fallback works. |
| **Wizard → Load Profile wiring** | User finishes wizard, loads should appear in `/loads`. If not, the core journey is broken. | Unknown | Test: create new rig via wizard → verify loads pre-populate in load calculator. |
| **Stripe checkout end-to-end** | Price IDs exist in edge functions but real checkout flow may have regressions. | Unknown | Run test checkout session. Verify webhook updates `profiles.role`. Test portal redirect. |
| **Mobile signup → rig creation** | Most users will find you on mobile. If the signup flow breaks on Safari, you lose them forever. | Unknown | Walk through signup → onboarding → first rig on iPhone Safari. Document every overflow, every broken keyboard, every missing tap target. |

**Exit Criteria:**
- [ ] Monitoring connection saves successfully for Victron + Renogy test accounts
- [ ] New user completes wizard → sees loads in `/loads` → can edit them
- [ ] Stripe test payment succeeds → role updates → tier features unlock
- [ ] Mobile signup journey documented with screenshots, zero critical blockers

---

### Sprint L2: Orphaned Feature Wiring (Days 4-8)

These features are "built" but not connected to user journeys:

| Feature | Built? | Wired? | Action |
|---------|--------|--------|--------|
| **Product Relationship Graph** | ✅ (schema, edge function, UI component, seeder) | ❌ | Wire `ProductRelationshipGraph` into Component Wizard product cards. Show "Works with" / "Requires" on product selection. |
| **Pre-built Rig Types (Phase 1)** | ✅ (manufacturer DB, Watt context, setup types) | ❌ | Add "DIY or Pre-built?" branch to wizard. Auto-populate factory specs when model selected. |
| **Product Intake Drawer** | ✅ (frontend drawer, OCR, fuzzy matching) | ❌ | Replace `LogDeviceDrawer` in Rig Hub with `ProductIntakeDrawer`. Wire intake → `system_devices` → Component Wizard. |
| **Spec Verification Pipeline** | ✅ (schema fields, edge function, admin panel) | 🟡 | Wire `SpecCompletenessGate` into ALL product selector flows. Show verified/estimated/unknown badges on product cards in Component Wizard. |
| **Wiring Topology Editor** | ✅ (full visual editor) | 🟡 | Verify it's live in Rig Hub Components tab. Test with real saved systems. |
| **Skill Assessment / Life Stage Router** | ✅ (edge function, hooks, badges) | 🟡 | Verify it actually changes content depth. Test: beginner user sees simpler explanations, expert sees formulas. |
| **Build Readiness Score** | 🟡 (hook exists, edge function exists?) | ❌ | Calculate and display on `/learn` dashboard. Link to missing topics. |

**Exit Criteria:**
- [ ] Product graph shows on product cards in Component Wizard
- [ ] Pre-built rig branch exists in wizard with manufacturer selector
- [ ] Rig Hub uses Product Intake Drawer instead of free-text device logging
- [ ] Spec badges (verified/estimated/unknown) visible on all product selectors
- [ ] Wiring Topology Editor renders and edits real system data
- [ ] Build Readiness Score displayed on Learn dashboard with actionable gaps

---

### Sprint L3: Cross-Page Consistency + Trust (Days 9-12)

| Task | Why It Matters | Action |
|------|--------------|--------|
| **Terminology sweep — final 5%** | "System" still appears in some user-facing strings (error messages, toast notifications, email copy in edge functions). | Grep all edge functions for `"system"` as noun in user-facing strings. Replace with `"rig"`. Grep toast notifications. |
| **Theme token sweep — edge files** | ~150 low-traffic page components still have `rgba(0,0,0,...)` hardcodes. No user impact but tech debt. | Batch replace in batches of 20 files. Use token equivalents. |
| **"What's New" real data** | `WhatsNewStrip` on homepage and Learn may still show mock data or stale entries. | Verify it's wired to `content_changelog`. If empty, seed 5 real recent updates. |
| **Content freshness dates** | Technical content without "last updated" dates feels stale and untrustworthy. | Add `ContentFreshness` component to `/electrical-basics`, `/electrical-deep-dive`, `/wire-guide`, `/rules`. Show actual `updated_at` or manual last-verified date. |
| **Empty state audit** | Every table, list, and gallery needs a graceful empty state. | Spot-check: community Q&A empty, campsite search empty, build journal empty, notifications empty. Fix any "0 items" that show blank screens. |

**Exit Criteria:**
- [ ] Zero "system" as noun in user-facing copy
- [ ] All major technical pages show last-updated dates
- [ ] WhatsNewStrip shows real content changelog entries
- [ ] All empty tables/lists have intentional empty states with CTAs

---

## Phase D: DIFFERENTIATION LOCK-IN (Weeks 4-7)

**Theme:** These are the "holy shit" moments that no competitor has. Build them now while you have momentum.

### Sprint D1: Pre-Built Rig Full Integration (Days 13-17)

**The market opportunity:** 750,000+ registered caravans in AU alone. These owners didn't build their electrical system — they bought it. They need troubleshooting and upgrade guidance, not design help.

| Task | Action |
|------|--------|
| **Wizard "DIY or Pre-built?" branch** | Add first step to wizard: "Are you designing from scratch, or do you have a pre-built unit?" Branch logic: DIY → existing flow. Pre-built → manufacturer selector. |
| **Manufacturer fuzzy search** | `ManufacturerModelSelector` component with search across 20 models. Filter by rig type. Show factory spec summary in selector dropdown. |
| **Auto-populate factory specs** | When model selected, pre-fill: battery type/Ah, solar W, inverter W, MPPT model, DC-DC model, shore power. Store `manufacturerModelId` on `saved_systems`. |
| **"Known Issues" card on dashboard** | Show factory-known issues for selected model (e.g., "Bushwakka Weekender pre-2024: factory 100Ah AGM often dies in year 2"). |
| **"Recommended Upgrades" card** | Show common upgrades from `manufacturerModels.ts` with community confirmation count. |
| **"N other [model] owners" community link** | Query `saved_systems` for same `manufacturerModelId`. Show count + link to filter community builds. |
| **Watt pre-built context** | Already built — verify `manufacturerRig` parameter is passed when user has pre-built model. Test: "My Jayco Expanda factory battery died" → Watt knows factory spec. |

**Exit Criteria:**
- [ ] Pre-built user can complete wizard in 3 taps (mode → type → model)
- [ ] Dashboard shows known issues + recommended upgrades for their model
- [ ] Watt answers questions with factory spec context (no user typing needed)
- [ ] Community link shows "N other owners of your rig"

---

### Sprint D2: Fault Code + Diagnostic Wizard (Days 18-23)

**The market opportunity:** "Victron Error 26" and "Renogy E08" are high-intent Google searches. Nobody owns this traffic.

| Task | Action |
|------|--------|
| **Fault code database seed** | `fault_codes` table exists. Seed 30 codes: Victron MPPT (1-20), Victron MultiPlus (10 codes), Renogy (E01-E10). |
| **Fault code reference page** | `/fault-codes` — searchable, brand filter, severity badges. Link from troubleshooting sidebar. |
| **Diagnostic wizard frontend** | `/diagnose` page — symptom picker → component picker → AI-guided questions → fix steps. |
| **"Did this fix it?" feedback** | After fix steps, thumbs up/down. Store in `diagnostic_sessions`. Feed into `fault_codes.confidence_score`. |
| **Watt diagnostic integration** | "My battery isn't charging" → Watt suggests running Diagnostic Wizard. Pre-fills component from user's rig. |
| **Monitoring-triggered diagnostics** | If live monitoring shows anomaly (e.g., SOC not reaching 100%), banner appears: "Your system shows [symptom]. Run diagnostic?" |

**Exit Criteria:**
- [ ] 30 fault codes searchable with real fix steps
- [ ] Diagnostic wizard functional end-to-end with feedback loop
- [ ] Monitoring anomalies suggest relevant diagnostics
- [ ] SEO: `/fault-codes` indexed by Google for "Victron Error 26"

---

### Sprint D3: Build Readiness + Mastery (Days 24-28)

**The market opportunity:** Users who complete content are 3x more likely to subscribe. But right now there's no "you're ready to build" moment.

| Task | Action |
|------|--------|
| **Build Readiness Score calculation** | Combine: completed learn sections (40%), skill assessment (20%), setup completeness (30%), regulation compliance (10%). |
| **Score display on Learn dashboard** | Prominent hero card: "Build Readiness: 73/100" with breakdown + "To improve: complete Cable Sizing section (+12 pts)". |
| **"Build Ready" badge unlock** | Score ≥ 80 unlocks sharable badge + certificate preview. Triggers celebration confetti. |
| **Module completion certificates** | PDF-printable certificate per completed module (Electrical Basics, Deep Dive, Wire Guide, etc.). |
| **Learning streaks** | `user_skill_profiles` already tracks clicks. Add `last_active_date`, `streak_days`. Show streak flame on dashboard. |
| **Community points wiring** | `community_points` table exists. Wire to: complete section (+2), answer question (+10), experience report (+5), verified report (+15). Show points in profile. |

**Exit Criteria:**
- [ ] Build Readiness Score calculates from real data and displays on Learn
- [ ] Score ≥ 80 triggers "Build Ready" celebration + badge
- [ ] Learning streaks active and visible
- [ ] Community points accrue from real platform activity

---

## Phase M: MOBILE + OFFLINE MOAT (Weeks 8-10)

**Theme:** Vanlifers live on phones and camp without signal. This is table stakes for the category.

### Sprint M1: Mobile Polish (Days 29-33)

| Task | Action |
|------|--------|
| **Physical device test pass** | iPhone SE (375px), iPhone 14, Android Chrome. Signup → wizard → dashboard → calculator → community. Screenshot every screen. |
| **Calculator number keyboards** | All wattage, Ah, voltage, length inputs must use `inputMode="decimal"` or `type="number"`. |
| **Table overflow fix** | Any horizontal table scroll on <375px becomes a card stack. Rig Hub tables, Loads tables, Admin tables. |
| **Bottom sheet patterns** | Mobile action menus (rig switcher, notifications, user menu) should use bottom sheets, not dropdowns. |
| **Touch targets** | All primary buttons ≥ 44px. All secondary buttons ≥ 40px. |

**Exit Criteria:**
- [ ] Zero horizontal scroll on tables at 375px
- [ ] All numeric inputs trigger decimal keyboard on mobile
- [ ] All tap targets meet 44px minimum
- [ ] Test pass documented with screenshots

---

### Sprint M2: PWA + Offline Calculators (Days 34-38)

| Task | Action |
|------|--------|
| **PWA install prompt** | Smart timing: after 3rd visit, weekly cooldown. Don't show on first visit. Don't show if installed. |
| **Service worker caching** | Currently only `/wire-guide` is cached. Add: `/loads`, `/cable-checker`, `/mppt-sizer`, `/panel-checker`. |
| **Offline badge** | "Works offline" badge on cached calculator pages. |
| **Offline error states** | If user tries to access non-cached page while offline, show "You're offline. These tools work: [list]" instead of generic error. |

**Exit Criteria:**
- [ ] PWA install prompt feels natural, not annoying
- [ ] Core 4 calculators work offline after first visit
- [ ] Offline state is graceful and helpful

---

### Sprint M3: Push Notifications + Field Mode (Days 39-42)

| Task | Action |
|------|--------|
| **Push notification setup** | `PushNotificationSetup` component exists. Wire to actual Supabase `push_subscriptions`. Test end-to-end delivery. |
| **SOC alert notifications** | "Battery at 50% — 4 hours until empty at current draw." Triggered from monitoring data or manual check-in trend. |
| **Trip reminder notifications** | "Leaving tomorrow? Your system shows 85% SOC. Expected sun: 6.2h. You'll reach 100% by noon." |
| **Field Mode toggle polish** | Already built. Verify it actually hides non-essential UI. Test on mobile. |

**Exit Criteria:**
- [ ] Push notification permission flow works
- [ ] SOC alerts fire from real data
- [ ] Trip reminders contextual to actual trip + weather

---

## Phase C: CONTENT + COMMUNITY FLYWHEEL (Weeks 11-13)

**Theme:** The platform needs to feel alive on day one. Seed content + activate community loops.

### Sprint C1: Content Seeding (Days 43-46)

| Task | Action |
|------|--------|
| **Seed 50 Q&A pairs** | `community_questions` + `community_answers`. Focus on beginner questions: "What size solar for my van?", "Lithium vs AGM?", "Series or parallel?" |
| **Seed 10 component guides** | Victron MPPT, Renogy panels, Battle Born, REDARC, EcoFlow Delta, etc. Link to products in database. |
| **Seed 20 fault codes** | Complete the fault code database with real fix steps from manuals. |
| **Seed 5 experience reports** | Realistic reports for common products with ratings and notes. |
| **FAQ expansion to 120** | Mine from seeded Q&A, wizard analytics, Watt common questions. |

**Exit Criteria:**
- [ ] 50 seeded Q&A live and searchable
- [ ] 10 component guides linked to product cards
- [ ] FAQ page has 120 entries with structured data for SEO

---

### Sprint C2: Community Integration (Days 47-50)

| Task | Action |
|------|--------|
| **"Builds Like Yours" on dashboard** | Already built. Verify it queries real data. Show match percentage + component overlap. |
| **Community answers in Learn** | Each learn section sidebar: "3 builders asked this — see their questions." Query `community_questions` by topic slug. |
| **Experience reports on product pages** | Product cards / Buyer's Guide: show live experience report count + avg rating. |
| **"What's New" from real data** | Verify `WhatsNewStrip` pulls from `content_changelog`. Auto-populate when new guides/FAQ published. |

**Exit Criteria:**
- [ ] Dashboard shows real "Builds Like Yours" with clickable profiles
- [ ] Learn sections surface related community Q&A
- [ ] Product pages show real experience report summaries

---

### Sprint C3: Analytics + Conversion Tracking (Days 51-53)

| Task | Action |
|------|--------|
| **Conversion funnel events** | `signup_started`, `rig_created`, `watt_first_question`, `upgrade_prompt_seen`, `checkout_initiated`, `subscription_completed`. Fire from actual UI elements. |
| **Admin funnel dashboard** | New admin tab showing: signups → rigs created → Watt used → upgrade prompt clicked → paid. |
| **Wizard analytics** | `wizard_analytics` table exists. Verify events fire for: step completion, load additions, "I'm done" clicks, abandonment. |
| **Drop-off analysis** | Which wizard step loses the most users? Which calculator page has highest bounce? |

**Exit Criteria:**
- [ ] All major conversion events fire and are queryable
- [ ] Admin dashboard shows end-to-end funnel
- [ ] Wizard drop-off points identified with data

---

## Phase S: SCALE PREP (Week 14+)

**Theme:** Not for launch — for the month after. But plan it now so you don't panic-build.

| Sprint | Theme | What It Builds |
|--------|-------|-------------|
| S1 | Monitoring v2 | Real Victron VRM API (not just generic), Renogy ONE deep integration, MQTT broker support |
| S2 | Marine/Cabin verticals | ABYC wizard branch, cabin load presets, community gallery filters |
| S3 | EU expansion | IEC 60364 regulations, German/French localization, EU pricing |
| S4 | Installer marketplace | Verified installer profiles, client build sharing, certification program |
| S5 | Referral system | Affiliate codes, invite rewards, growth loop |
| S6 | AI depth | Trip analysis scoring, predictive maintenance from monitoring patterns, voice input for Watt |

---

## Honest Launch Definition

**You CAN launch when these are true:**

| Item | Status Needed |
|------|---------------|
| Signup → rig creation works on mobile | ✅ Verified |
| Core calculators work (loads, cable, MPPT, battery, inverter) | ✅ Verified |
| Wizard produces sensible results and saves loads | ✅ Verified |
| Stripe checkout succeeds and unlocks tier | ✅ Verified |
| Community Q&A is browsable and postable | ✅ Verified |
| Campsites are searchable | ✅ Verified |
| Watt answers basic build questions accurately | ✅ Verified |
| No critical mobile layout breaks | ✅ Verified |
| Page load times < 3s on 4G | ✅ Verified |

**You SHOULD NOT wait for:**
- Fault code database (high impact but not launch-blocking)
- Offline mode (PWA install works, calculators online is fine for launch)
- Push notifications (nice to have, not critical)
- Build Readiness Score (engagement feature, not core journey)
- 120 FAQ entries (seed 50 for launch, expand after)
- Native mobile app (PWA is sufficient until 5K+ active)

**My recommendation:** Target launch at the end of **Phase D** (Week 7). That's when you have:
1. Critical bugs fixed
2. Orphaned features wired
3. Pre-built rig differentiation (unique to you)
4. Fault code traffic capture (unique to you)
5. Build Readiness engagement loop (unique to you)

Everything in Phase M and C can ship in weekly releases post-launch.

---

## Risk Register

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| Monitoring save still broken | Medium | 🔴 Critical | Test on Day 1. Have manual check-in fallback ready. |
| Bundle size > 500KB | Medium | 🟡 High | Run analyzer. Code-split charts/maps. Defer non-core routes. |
| Terminology rename broke edge function copy | Medium | 🟡 High | Grep all edge functions for `"system"` in user strings. Batch fix. |
| Mobile test reveals 10+ layout issues | High | 🟡 High | Fix critical (overlapping buttons, unreachable CTAs) only. Defer polish. |
| Stripe price IDs changed | Low | 🔴 Critical | Re-verify all 8 price IDs in Supabase dashboard match edge function secrets. |
| Supabase costs spike at scale | Low | 🟡 High | Set up usage alerts. Optimize queries (add indexes, reduce N+1). |
| User doesn't create rig → misses personalisation | High | 🟡 High | Guest experience must be compelling. Verify guest build preview works. |

---

## Weekly Rhythm Recommendation

| Day | Focus |
|-----|-------|
| **Monday** | Sprint planning + bug triage. Pick 3 tasks max. |
| **Tuesday-Wednesday** | Deep work on sprint tasks. No new feature requests. |
| **Thursday** | Integration testing. Wire what was built to adjacent features. |
| **Friday** | Build check + demo. Record 2-min Loom of what changed. If build fails, fix before weekend. |

**The rule until launch:** No new major features. Only wiring, fixing, and polishing what exists.

---

## Refinements (Things I Noticed)

1. **Component count is high (500+).** Consider if some feature-specific components can be lazy-loaded deeper (not just route-level). The diagnostic wizard, for example, doesn't need to be in the main bundle.

2. **Edge function sprawl (100+).** Many of these are notification/webhook functions that could be consolidated. Post-launch, audit which ones fire < 10x/day and consider merging.

3. **The product graph you just built is excellent** — but it needs to be the default view in the Component Wizard, not a separate admin tool. Users should see "This MPPT works with these 4 batteries" as they're shopping.

4. **Pre-built rigs are your biggest untapped market.** 750K caravans in AU alone. The factory spec database is built. The wizard branch is not. This should be Sprint D1, not Phase 8.

5. **Watt is your moat** — but only if it knows the user's build. Verify that `ask-my-system` actually receives `userProducts`, `skillLevel`, and `lifeStage` on EVERY request. A single missing parameter makes it generic.

6. **The Rules Registry + Wire Guide combo is genuinely world-class.** Feature it more prominently in the homepage and navigation. Most users won't find it buried in "Projects → Wire Guide."

7. **Dark mode is comprehensive** — but verify that every new component from the last 4 weeks (product graph, diagnostic wizard, build readiness) respects the dark palette.

---

*This plan was generated on 2026-05-25 based on comprehensive audit of project_plan.md, TOP_10_SPRINT_PLAN.md, MASTER_BUILD_PLAN.md, and all sprint audit files.*
*Single source of truth until launch. Update status column as sprints complete.*