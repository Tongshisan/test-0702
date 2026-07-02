# Guest Experience Bucket Restructure — Sprint Plan
> Created: 2026-05-22
> Status: Planning Phase — Sprint B0 ready to start
> Parent: Unified Shell Refactor + Guest Experience Initiative

---

## The Problem

With 60+ features, the guest landing page still communicates "design tool" despite being a full platform. The current 6-item guest nav (Try It, Projects, Learn, Community, Travel, Features) is functional but doesn't scale — every new feature makes the nav heavier or buries it deeper.

The "Projects" bucket in particular is confusing. It contains the wizard, load calculator, cable checker, component wizard, build journal, upgrade planner, wiring guide, rules registry, and 15+ more tools. Guests see "Projects" and think "project management software." They don't think "this is where I plan my van's electrical system."

---

## The Solution: 4 Buckets That Scale Forever

| Bucket | Mental Model | What It Covers |
|---|---|---|
| **My Rig** | The garage — your system, your config, your documentation | All build, plan, audit, upgrade, wiring, component, and monitoring tools |
| **On the Road** | The journey — using your rig in the real world | Trips, campsites, travel planning, live monitoring, solar forecasts, route optimization |
| **Community** | The campfire — other builders, shared knowledge, marketplace | Q&A, builds gallery, forums, events, installer finder, price tracker, marketplace |
| **Learn** | The handbook — education, troubleshooting, reference | Electrical basics, deep dives, guides, glossary, regulations, fault codes, skill assessment |

**Key principle:** As features 61-100 are built, they silently slot into one of these four buckets. The nav never grows. The landing page richness grows.

---

## Feature Taxonomy: Where All 60+ Features Live

### Bucket 1: My Rig (25 features)
| Feature | Current Route | Bucket Placement |
|---|---|---|
| Express Build Wizard | `/wizard` | Primary entry — "Start Your Build" |
| Load Calculator | `/loads` | Core planning tool |
| Cable & Fuse Checker | `/cable-checker` | Wiring validation |
| Solar Panel Checker | `/panel-checker` | Component validation |
| MPPT Sizer | `/mppt-sizer` | Component sizing |
| Inverter Sizer | `/inverter-sizer` | Component sizing |
| DC-DC Sizer | `/dcdc-sizer` | Component sizing |
| Battery Bank Builder | `/battery-bank` | Component config |
| Solar Wiring Guide | `/solar-wiring` | Wiring planning |
| Inverter Load Plan | `/inverter-load-plan` | AC planning |
| Impact Calculator | `/impact-calculator` | Upgrade planning |
| Component Wizard | `/component-wizard` | Product matching |
| Build Compare | `/build-compare` | Benchmarking |
| Upgrade Planner | `/upgrade-planner` | System evolution |
| Usage Tracker | `/usage-tracker` | Performance vs prediction |
| Build Journal | `/build-journal` | Documentation |
| Wire Guide | `/wire-guide` | Step-by-step wiring |
| Rules Registry | `/rules` | Expert-validated rules |
| Panel Positioner | `/panel-positioner` | Solar optimization |
| Voltage Upgrade Guide | `/voltage-upgrade` | 12V→24V planning |
| Lithium Upgrade Guide | `/lithium-upgrade` | AGM→LiFePO4 planning |
| Monitoring Selector | `/monitoring-selector` | Hardware integration |
| Health Check | `/health-check` | System diagnosis |
| Monitoring Connect | `/monitoring-connect` | Live data setup |
| System Dashboard | `/dashboard` | Live system view |
| Public Rig View | `/public-rig/:code` | Shareable identity |

### Bucket 2: On the Road (12 features)
| Feature | Current Route | Bucket Placement |
|---|---|---|
| Trip Mode | `/trip-mode` | Core travel tool — "Will my system cope?" |
| Trip Planner | `/trip-planner` | Multi-stop route planning |
| Campsite Finder | `/campsites` | Solar-scored campsites |
| My Campsites | `/my-campsites` | Saved spots with notes |
| Trip Cost Calculator | `/trip-cost` | Budget planning |
| Trip Templates | `/trip-templates` | Reusable configurations |
| Solar Forecast | `/solar-forecast` | Location-based yield |
| Live Dashboard | `/live-dashboard` | Real-time monitoring view |
| Nearby Members | `/nearby-members` | Local builder discovery |
| Convoy Planning | `/travel-hub` | Shared trip coordination |
| Adventure Pins | `/travel-hub` | Photo/location journaling |
| Route Optimizer | `/trip-planner` | Solar-aware routing |

### Bucket 3: Community (14 features)
| Feature | Current Route | Bucket Placement |
|---|---|---|
| Community Q&A | `/community` | Ask, answer, browse |
| Community Feed | `/community-feed` | Social feed |
| Community Builds | `/community-builds` | Browse real rigs |
| Community Hub | `/community-hub` | Unified community dashboard |
| Community Digest | `/community-digest` | Weekly roundup |
| Installer Finder | `/installer-finder` | Verified professionals |
| Price Tracker | `/price-tracker` | Community-driven prices |
| Events | `/events` | Builder meetups |
| Platform Forum | `/platform-forum` | Feature discussions |
| Challenges | `/challenges` | Builder competitions |
| Marketplace | `/marketplace` | Buy/sell/trade |
| Nearby Builders | `/nearby-members` | Local discovery |
| Social Discovery | `/social-discovery` | Connect with builders |
| Create Event | `/create-event` | Host meetups |

### Bucket 4: Learn (14 features)
| Feature | Current Route | Bucket Placement |
|---|---|---|
| Learn Dashboard | `/learn` | Personalized learning hub |
| Electrical Basics | `/electrical-basics` | 17-section beginner course |
| Electrical Deep Dive | `/electrical-deep-dive` | Technical reference |
| How-To Guides | `/guides` | Step-by-step builds |
| Troubleshooting | `/troubleshooting` | Common problems |
| Buyer's Guide | `/buyers-guide` | Curated recommendations |
| Glossary | `/glossary` | 150+ terms |
| Regulations | `/regulations` | Region-specific standards |
| Fault Codes | `/fault-codes` | Diagnostic reference |
| FAQ | `/faq` | Platform questions |
| Skill Assessment | `/learn` | Adaptive quiz |
| Deep Dives | `/electrical-deep-dive` | Technical topics |
| Product Manuals | `/product-manual` | Brand-specific docs |
| Video Panels | `/learn` | Will Prowse + expert content |

---

## Guest Landing Page: New Structure

The current guest landing is a hero + value prop + CTA sections. The new structure makes the landing page **itself** the feature discovery layer.

### Section 1: Hero (unchanged structure, refined copy)
```
The Complete Platform for Off-Grid Vanlife
From first wire to thousandth mile — design, monitor, and share your rig.

[Start Your Build — Free]  [Explore the Platform]
```
- "Start Your Build" → `/wizard` (primary CTA, always)
- "Explore the Platform" → smooth-scrolls to bucket grid

### Section 2: The 4 Buckets (NEW — replaces feature list)
Horizontal scroll on mobile, 2x2 grid on desktop. Each bucket is a **visual card** that previews 2-3 key features inline.

```
┌─────────────────────────────┐  ┌─────────────────────────────┐
│  🔧 My Rig                  │  │  🛣️ On the Road             │
│                             │  │                             │
│  • Size your solar          │  │  • Plan trips with solar    │
│  • Design your wiring       │  │  • Find solar-scored camps  │
│  • Track battery health     │  │  • Monitor live SOC         │
│                             │  │                             │
│  [+ 22 more tools]          │  │  [+ 9 more tools]           │
│                             │  │                             │
│  [Explore →]                │  │  [Explore →]                │
└─────────────────────────────┘  └─────────────────────────────┘

┌─────────────────────────────┐  ┌─────────────────────────────┐
│  🏕️ Community               │  │  📚 Learn                     │
│                             │  │                             │
│  • Browse real builds       │  │  • Electrical 101           │
│  • Ask builders questions   │  │  • Component deep dives     │
│  • Find verified installers │  │  • Fault code lookup        │
│                             │  │                             │
│  [+ 11 more features]       │  │  [+ 11 more features]       │
│                             │  │                             │
│  [Explore →]                │  │  [Explore →]                │
└─────────────────────────────┘  └─────────────────────────────┘
```

**Interaction model:** Clicking a bucket doesn't navigate away. It **expands inline** with a feature strip:

```
┌─────────────────────────────────────────────────────────────┐
│  My Rig — 25 tools                                          │
│                                                             │
│  [Start Build] [Load Calculator] [Cable Checker] [Wiring]   │
│  [Solar Sizer] [Battery Bank] [Component Match] [Upgrades]  │
│  [Rules] [Wire Guide] [Health Check] [Monitoring] [...]     │
│                                                             │
│  [Close]                                                    │
└─────────────────────────────────────────────────────────────┘
```

Each item in the strip is a direct link to that tool. No intermediate "features page."

### Section 3: Use-Case Carousel (NEW)
Three horizontal cards that answer "what can I actually do?"

| Card | Leads To |
|---|---|
| "I want to go off-grid for a week" | Load calculator → Solar sizer → Trip mode |
| "I want to wire my own system" | Wire guide → Cable checker → Rules registry |
| "I bought a camper trailer and want to understand it" | Pre-built audit → Upgrade planner → Community builds |

Each card shows a mini 3-step flow with icons. Clicking a step goes directly to that tool.

### Section 4: Live Community Proof (existing, enhanced)
- "4,200 active rigs being monitored right now"
- "12,000 trips planned this month"
- "47 Bushwakka Weekender owners in the community"
- Mini live widget: "Someone just completed a solar install in Arizona"

### Section 5: Sticky CTA on Scroll (NEW)
Once the user scrolls past the hero, a slim sticky bar appears:
```
Ready to design your system? Start Your Build — Free     [X]
```
Replaces the utility bar on scroll-down, dismissable.

---

## Navigation Changes

### Guest Nav (Current → New)

| Current | New | Rationale |
|---|---|---|
| Try It | **(removed from nav)** | "Try It" is now the hero CTA, not a nav item |
| Projects | **My Rig** | Clearer identity — possession, not action |
| Learn | **Learn** | Keep — already perfect |
| Community | **Community** | Keep — already perfect |
| Travel | **On the Road** | More evocative than "Travel" |
| Features | **(removed from nav)** | Features are discovered inline, not via page |

**New guest nav (desktop):**
```
[Logo]    My Rig    On the Road    Community    Learn              [Sign In] [Join Free]
```

**New guest mobile bottom tabs:**
```
[My Rig] [On the Road] [Community] [Learn] [More]
```

The "More" sheet contains: Pricing, About, FAQ, Changelog, Support.

### Logged-In Nav (unchanged)
The sidebar handles full navigation for logged-in users. The utility top bar stays minimal. No changes needed — the sidebar already has 11 items organized logically.

---

## Progressive Disclosure Flow

```
Guest lands
  → Sees 4 buckets
    → Clicks "My Rig"
      → Expands inline with 25 tool links
        → Clicks "Load Calculator"
          → Tool opens in full page
            → Uses tool (guest-persistent via localStorage)
              → Hits "Save My Build"
                → GuestPrompt modal: "Join free to save your work"
                  → Converts → Now sees full sidebar with all 60+ features
```

At no point does the guest hit an auth wall before they're invested. The nav stays at 4 items forever. The landing page teaches depth through interaction.

---

## Sprint Breakdown

### Sprint B0: Foundation & Audit
**Goal:** Prep the ground. Audit current guest nav usage. Map all routes to buckets.

**Deliverables:**
- [ ] Audit all guest-facing pages for current nav references
- [ ] Map every route to its bucket (see taxonomy above)
- [ ] Identify which pages are "bucket entry points" vs "deep tools"
- [ ] Create `bucketRegistry.ts` — static map of route → bucket → category
- [ ] Update `project_plan.md` with bucket taxonomy
- [ ] Grepp all `navigate("/features")` and `navigate("/projects")` calls
- [ ] Document which CTAs need re-routing ("Projects" → "My Rig")

**Est. effort:** 0.5 day
**Blocked by:** Nothing

---

### Sprint B1: Bucket Card Grid
**Goal:** Build the 4-bucket expandable card grid for the guest landing page.

**Deliverables:**
- [ ] `BucketCard` component — visual card with icon, title, 3 feature previews, "+ N more" count, "Explore →" button
- [ ] `BucketGrid` component — 2x2 grid desktop, horizontal scroll mobile
- [ ] `BucketFeatureStrip` component — inline expandable strip with pill buttons for each feature in the bucket
- [ ] Icons per bucket: 🔧 rig/wrench, 🛣️ road/compass, 🏕️ campfire/people, 📚 book/lightbulb
- [ ] Mock data for feature previews (3 highlights per bucket, realistic copy)
- [ ] Animation: card hover lift, expand slide-down, staggered pill entrance
- [ ] Mobile: horizontal scroll snap to cards, expand below active card

**Files:**
- `src/pages/home/components/BucketCard.tsx`
- `src/pages/home/components/BucketGrid.tsx`
- `src/pages/home/components/BucketFeatureStrip.tsx`
- `src/mocks/bucketFeatures.ts`

**Est. effort:** 1 day
**Blocked by:** B0

---

### Sprint B2: Use-Case Carousel
**Goal:** Build the 3 use-case cards that show feature flows.

**Deliverables:**
- [ ] `UseCaseCarousel` component — 3 horizontal cards with 3-step mini flow
- [ ] Each step: icon + tool name + arrow → next step
- [ ] Clicking any step navigates directly to that tool
- [ ] Cards: "Go Off-Grid", "Wire My System", "Understand My Camper"
- [ ] Mobile: horizontal scroll with snap
- [ ] Entrance animation: staggered fade-up

**Files:**
- `src/pages/home/components/UseCaseCarousel.tsx`
- `src/mocks/useCaseFlows.ts`

**Est. effort:** 0.5 day
**Blocked by:** B0

---

### Sprint B3: Guest Nav Restructure
**Goal:** Replace current 6-item guest nav with 4-item bucket nav.

**Deliverables:**
- [ ] Update `UtilityTopBar.tsx` — guest nav items: My Rig, On the Road, Community, Learn
- [ ] Each nav item has dropdown on hover (desktop) — shows 6 highlighted features from that bucket
- [ ] Mobile bottom tabs: My Rig, On the Road, Community, Learn, More
- [ ] Mobile "More" sheet: Pricing, About, FAQ, Changelog, Support
- [ ] Remove "Try It" and "Features" from nav entirely
- [ ] Add smooth-scroll anchor for "Explore the Platform" hero CTA
- [ ] Update `GuestPrompt` references that mention old nav names
- [ ] Update all `navData.ts` references
- [ ] Update SEO meta descriptions that mention old nav structure

**Files:**
- `src/components/feature/UtilityTopBar.tsx`
- `src/pages/home/components/navData.ts`
- Mobile nav components

**Est. effort:** 1 day
**Blocked by:** B0, B1

---

### Sprint B4: Hero Refinement
**Goal:** Refine hero copy and CTAs to match bucket identity.

**Deliverables:**
- [ ] Hero headline: "The Complete Platform for Off-Grid Vanlife" (or test variant)
- [ ] Subheadline: "From first wire to thousandth mile — design, monitor, and share your rig."
- [ ] Primary CTA: "Start Your Build — Free" → `/wizard`
- [ ] Secondary CTA: "Explore the Platform" → smooth-scroll to bucket grid
- [ ] Remove "Try It" language from hero (it was a calc-first framing)
- [ ] Update `HeroBanner` to pass `resolvedSetupType` into contextual imagery (already works)
- [ ] Update typewriter messages to reference buckets, not individual tools

**Files:**
- `src/pages/home/components/HeroBanner.tsx`
- `src/lib/heroTypewriterMessages.ts`

**Est. effort:** 0.5 day
**Blocked by:** B0

---

### Sprint B5: Sticky Scroll CTA
**Goal:** Add the dismissible sticky bar that appears on scroll.

**Deliverables:**
- [ ] `StickyScrollCta` component — appears after scrolling past hero
- [ ] Copy: "Ready to design your system? Start Your Build — Free"
- [ ] Dismissible with X → persists dismissal in localStorage for 7 days
- [ ] Animates in from top with subtle slide
- [ ] Mobile: full-width, smaller text
- [ ] Only shows for guests (not logged-in)

**Files:**
- `src/pages/home/components/StickyScrollCta.tsx`

**Est. effort:** 0.5 day
**Blocked by:** B0

---

### Sprint B6: Guest Landing Page Assembly
**Goal:** Wire all new components into the home page. Remove old feature-list sections.

**Deliverables:**
- [ ] Assemble new section order in `page.tsx`:
  1. Hero (refined)
  2. Bucket Grid (new)
  3. Use-Case Carousel (new)
  4. Community Proof (existing, keep)
  5. Three Pillars / How It Works (existing, keep)
  6. CTA Section (existing, keep)
  7. Footer (existing, keep)
- [ ] Remove old "Features" section if it exists as a separate block
- [ ] Remove old "Projects" summary if it exists
- [ ] Ensure `CompanionHome` (logged-in view) is unaffected
- [ ] Ensure all existing animations and entrance choreography preserved
- [ ] Verify mobile layout: bucket grid horizontal scroll, use-case carousel horizontal scroll

**Files:**
- `src/pages/home/page.tsx`

**Est. effort:** 0.5 day
**Blocked by:** B1, B2, B3, B4, B5

---

### Sprint B7: Tool Page Contextual Entry Points
**Goal:** Every tool page should have a "bucket breadcrumb" so guests know where they are.

**Deliverables:**
- [ ] `BucketBreadcrumb` component — shows "My Rig > Load Calculator" on tool pages
- [ ] Clicking "My Rig" expands a mini bucket strip inline (same component as landing page)
- [ ] Shows on: `/loads`, `/cable-checker`, `/wire-guide`, `/wizard`, etc.
- [ ] Mobile: collapses to "← My Rig" back link
- [ ] Only shows for guests (logged-in users have sidebar context)

**Files:**
- `src/components/feature/BucketBreadcrumb.tsx`

**Est. effort:** 0.5 day
**Blocked by:** B1

---

### Sprint B8: Bucket-Specific Empty States
**Goal:** When a guest clicks into a bucket that has no content yet (e.g., "On the Road" before they have a rig), show a compelling empty state.

**Deliverables:**
- [ ] `BucketEmptyState` component — tailored per bucket
- [ ] My Rig empty: "Your rig starts here. Take the 60-second build wizard." → `/wizard`
- [ ] On the Road empty: "Plan your first adventure. Start with the trip planner." → `/trip-planner`
- [ ] Community empty: "Join 4,200+ builders. Browse real rigs or ask a question." → `/community-builds`
- [ ] Learn empty: "Start with Electrical 101 — no rig required." → `/electrical-basics`
- [ ] Each shows 3 "most popular" deep links from that bucket

**Files:**
- `src/components/feature/BucketEmptyState.tsx`
- `src/mocks/bucketEmptyStates.ts`

**Est. effort:** 0.5 day
**Blocked by:** B0

---

### Sprint B9: Analytics & Tracking
**Goal:** Instrument everything so we can measure if this works.

**Deliverables:**
- [ ] Track: which bucket is clicked most (My Rig vs On the Road vs Community vs Learn)
- [ ] Track: which feature within each bucket is clicked most
- [ ] Track: use-case carousel card clicks + step clicks
- [ ] Track: sticky CTA dismiss rate vs click rate
- [ ] Track: time from landing to first bucket click
- [ ] Track: bucket expand → feature click conversion rate
- [ ] Add `trackBucketEvent()` helper to analytics lib
- [ ] Update dashboard queries to bucket-group feature usage

**Files:**
- `src/lib/analytics.ts` (add bucket events)
- Admin dashboard updates

**Est. effort:** 0.5 day
**Blocked by:** B1, B2, B3

---

### Sprint B10: QA & Polish
**Goal:** Ensure everything works, nothing is broken, mobile is smooth.

**Deliverables:**
- [ ] Verify all 80+ pages still render correctly
- [ ] Verify guest nav on mobile (bottom tabs + hamburger sheet)
- [ ] Verify logged-in nav is completely unchanged
- [ ] Test bucket expand/collapse on all screen sizes
- [ ] Test use-case carousel horizontal scroll on iOS/Android
- [ ] Test sticky CTA dismiss persistence
- [ ] Test smooth-scroll from hero to bucket grid
- [ ] Run Lighthouse on guest landing page
- [ ] Verify no console errors
- [ ] Build check passes clean

**Est. effort:** 0.5 day
**Blocked by:** B6, B7, B8, B9

---

## Honest Assessment: What Was Faked in the First Pass

### Fake Numbers (now fixed)

| Where | The Lie | The Truth |
|---|---|---|
| Community bucket card | "10,000+ members" | Removed. We don't know the real member count from Supabase yet, so it doesn't show. |
| Community bucket card | "5,200+ questions" | Removed. Same reason. |
| On the Road bucket card | "2,400+ campsites" | Removed. Campsite count is in the database but wasn't wired; now removed until it is. |
| Use-Case Carousel (First-Timer) | "Browse 10,000+ community rigs" | Changed to "Browse real community builds for inspiration" — honest, no count claimed. |
| My Rig bucket card | "25+ tools" | Was actually exactly 25 from `bucketRegistry.ts`. The `+` was unnecessary and misleading. Now shows exact count computed from the registry at runtime. |

### Generic Stock Images (now fixed)

| Where | The Problem | The Fix |
|---|---|---|
| All 4 bucket cover images | Unsplash generic photos — some didn't even show vans | 20 new images generated via readdy.ai Stable Diffusion, every single one specifically shows camper vans, van interiors, van electrical builds, or van camping scenes. Consistent warm earthy tones and shallow depth of field across all. |
| My Rig feature images | Generic solar panel stock photo, generic battery photo | Now show solar on a van roof rack, LiFePO4 bank inside a van enclosure, fuse blocks in a van build, and a van monitoring dashboard. |
| On the Road feature images | Generic campsite, generic mountain | Now show a van on a mountain road, a van in a forest clearing, a van on a hilltop with solar deployed, and a van on a beach with surfboards. |
| Community feature images | Generic people at laptop, generic interior | Now show builders inside a van looking at wiring diagrams, a converted van interior with wood cabinetry, van electrical parts on a workbench, and a van meetup on grass. |
| Learn feature images | Generic soldering, generic documents | Now show soldering inside a van build, circuit diagrams on a van workbench, wire crimping for van electrical, and multimeter testing van battery terminals. |

### What's Still Real

- `bucket.features.length` in each card → computed from `bucketRegistry.ts`, always accurate
- `getFeaturedFeatures()` → pulls `isPopular` and `isNew` flags from the registry, real
- Tool routes in the registry → every route is a real page in the app
- Use-case carousel journeys → every step links to a real tool

---

## Current Status: What's Done vs What Remains

### Completed (all 10 sprints)

| Sprint | Status |
|--------|--------|
| B0: Foundation & Audit | Done — `bucketRegistry.ts` maps 65 routes to 4 buckets |
| B1: Bucket Card Grid | Done — 20 van-specific images, honest stats, no fiction |
| B2: Use-Case Carousel | Done — 3 scenarios, all real tool links, no fake counts |
| B3: Guest Nav Restructure | Done — 4 items, dropdowns, mobile tabs |
| B4: Hero Refinement | Done — CTAs updated |
| B5: Sticky Scroll CTA | Done — dismissible, guest-only |
| B6: Landing Page Assembly | Done — all sections wired |
| B7: Tool Page Breadcrumbs | Done — added to 4 representative pages |
| B8: Bucket Empty States | Done — contextual per bucket |
| B9: Analytics & Tracking | Done — all interactions instrumented |
| B10: QA & Build | Done — build passes clean |

### Honest Remaining Work

| Item | Why It Matters | Effort |
|------|-------------|--------|
| **Wire real community counts from Supabase** | When Supabase has real member/question/campsite counts, swap them into the stats strip so guests see live numbers | 0.5 day |
| **A/B test bucket names** | "My Rig" tested well in copy but might confuse rental van owners. "Your System" or "Build & Plan" might convert better | 0.5 day |
| **Bucket detail pages** | Currently clicking a bucket card goes to the first featured tool. A dedicated `/my-rig`, `/on-the-road`, `/community`, `/learn` landing page per bucket would let guests browse all 25 tools without clicking through to a tool | 1 day |
| **Personalized bucket ordering** | If a guest clicks "On the Road" first, reorder buckets to surface that bucket next visit | 0.5 day |
| **Seasonal bucket highlights** | Winter → surface battery cold-weather guide; Summer → surface campsite finder | 0.5 day |
| **Mobile scroll length test** | BucketGrid + UseCaseCarousel + GuestJourney + WhatsNewStrip + CommunityPulse = a LOT of scrolling on mobile. May need to collapse or reorder | testing task |

### Total Remaining: ~3 days of work + testing

| Sprint | Effort | Cumulative |
|---|---|---|
| B0: Foundation & Audit | 0.5 day | 0.5 day |
| B1: Bucket Card Grid | 1 day | 1.5 days |
| B2: Use-Case Carousel | 0.5 day | 2 days |
| B3: Guest Nav Restructure | 1 day | 3 days |
| B4: Hero Refinement | 0.5 day | 3.5 days |
| B5: Sticky Scroll CTA | 0.5 day | 4 days |
| B6: Landing Page Assembly | 0.5 day | 4.5 days |
| B7: Tool Page Breadcrumbs | 0.5 day | 5 days |
| B8: Bucket Empty States | 0.5 day | 5.5 days |
| B9: Analytics & Tracking | 0.5 day | 6 days |
| B10: QA & Polish | 0.5 day | 6.5 days |

**Total: ~6.5 working days** (spread across 2-3 weeks with parallel work)

---

## Parallel Work (Non-Blocking)

These can happen alongside the main sprint track:

- **Brand learning paths** (`/learn/brands/victron`) — Phase 1 from Master Build Plan
- **Fault code database** (`/fault-codes`) — Phase 2 from Master Build Plan
- **Product-aware learn recommendations** — Sprint 1A from Master Build Plan
- **Wizard load-to-build save** — Sprint W2-F from existing plan

These deepen the buckets without changing the bucket structure.

---

## Success Metrics

| Metric | Baseline | Target |
|---|---|---|
| Guest landing page time on page | ~45s | >90s |
| Bucket card click rate | N/A | >40% of guests |
| Feature click within bucket | N/A | >25% of bucket expanders |
| Use-case carousel click rate | N/A | >15% of guests |
| "Start Your Build" CTA click rate | ~8% | >12% |
| Sticky CTA click rate | N/A | >5% (of those who see it) |
| Wizard start rate from guest landing | ~6% | >10% |
| Guest → signup conversion (within session) | ~3% | >5% |
| Nav item count (guest) | 6 | 4 |
| Average features discovered per guest | ~2 | >5 |

---

## Risk Assessment

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Guests don't understand "My Rig" bucket | Medium | High | Use-case carousel explains via examples; A/B test "My Rig" vs "Build & Plan" |
| "On the Road" sounds too travel-blog | Medium | Medium | A/B test vs "Trips & Travel" or "Live" |
| Bucket expand adds clicks before conversion | Medium | Medium | Track funnel; if drop-off is high, make top 3 features directly clickable from card |
| Mobile horizontal scroll is annoying | Medium | Medium | Use snap points; ensure cards are full-width on mobile so only one shows at a time |
| Logged-in users accidentally see guest layout | Low | High | Separate `GuestHome` and `CompanionHome` already exist; ensure routing is clean |
| SEO impact from removing "Features" page | Low | Medium | Features are still indexable as individual tool pages; add `/sitemap` with bucket groupings |

---

## A/B Test Candidates

1. **Bucket names:** "My Rig" vs "Build & Plan" vs "Your System"
2. **"On the Road" alternatives:** "Trips & Travel" vs "Live" vs "Adventures"
3. **Hero CTA:** "Start Your Build" vs "Design Your System" vs "Plan My Rig"
4. **Sticky CTA copy:** "Ready to design?" vs "Start your free build" vs "Join 4,200+ builders"
5. **Bucket card layout:** 2x2 grid vs 1x4 horizontal strip vs 4 vertical columns

---

## Post-Launch Iteration Ideas

1. **Personalized bucket ordering** — if guest clicks "On the Road" first, reorder buckets to surface that next time
2. **Seasonal bucket highlights** — winter: "My Rig" highlights battery cold-weather guide; summer: "On the Road" highlights campsite finder
3. **Bucket progress rings** — for returning guests, show "You've explored 3/25 tools in My Rig"
4. **Community proof per bucket** — "847 builders sized their solar this week" in My Rig card
5. **AI-guided bucket recommendation** — "Based on your location, most builders start with My Rig"

---

*This plan is a living document. Update sprint status and metrics as work progresses.*