# DIY Off-Grid Advisor — Master Recommendation & Sprint Plan (May 2026)

> Supersedes: MASTER_RECOMMENDATION_AND_BUILD_PLAN_APR2026.md
> Written: 2026-05-14 | Post ShadowFlux spec correction + full platform audit
> This document consolidates ALL recommendations into a single actionable plan.

---

## Current Platform State (Honest Assessment)

The platform is **functionally world-class** — 9.4/10 on feature depth, competitive moat is deep. But beneath the surface, there are structural issues that will compound if left unaddressed:

| Layer | Grade | Issue |
|-------|:-----:|-------|
| Features | A+ | 100+ pages, 200+ components, deeply integrated |
| Database Integrity | C+ | Product specs manually maintained, no verification pipeline. ShadowFlux incident proves real data can be wrong |
| Code Quality | B | V2 sprawl, dead components, 100+ edge functions (many tiny/single-purpose) |
| Performance | B+ | Bundle likely massive, no recent audit, image optimization unclear |
| Mobile UX | B | Desktop-first throughout, MOBILE_UX_AUDIT exists but unaddressed |
| Watt AI | A- | Context dumping is expensive, no action retry/fallback, memory grows unbounded |
| Security/RLS | B+ | 150+ tables, `_rls_policy_backup` exists but coverage unknown |
| Conversion | C+ | Feature gates exist but passive, no "taste" mechanics, Stripe price ID sync unchecked |
| SEO | B | PageSEO exists but coverage unknown, structured data sparse |

**The Pattern:** You built an incredible product incredibly fast. Now it needs **tightening** before it needs **expanding**.

---

## The Priority Stack (Ruthless)

### What We Fix First (P0 — Sprints 1-3)
1. **Database spec integrity** — The ShadowFlux incident wasn't a one-off. Any manually-maintained electrical spec can be wrong, and wrong specs in Watt's context are dangerous.
2. **V2 cleanup + dead code removal** — Cognitive load is real. Every dev navigating `WattMessage` vs `WattMessageV2` wastes time. Bundle bloat is real.
3. **Bundle size + performance audit** — 200+ components, 100+ pages. Mobile users in remote areas (your core audience) need this to load fast.
4. **Wiring topology editor** — Already marked pending in the todo list. Users with solar need to see and edit string configurations visually.

### What We Fix Next (P1 — Sprints 4-6)
5. **Watt context efficiency** — Stop dumping entire inventory into every request. Summarize, prioritize, compress.
6. **Mobile UX audit** — Vanlifers live on phones. The Rig Hub multi-tab layout likely breaks on mobile.
7. **RLS policy audit** — 150+ tables. One unprotected table is a data breach waiting to happen.
8. **Watt action reliability** — Actions need retry, fallback, and user feedback when APIs fail.

### What We Polish (P2 — Sprints 7-8)
9. **Conversion layer** — Contextual upgrade prompts with "taste" mechanics (blur preview, partial unlock).
10. **SEO structured data audit** — Schema.org coverage across all public pages.
11. **Stripe license sync check** — Verify DB prices match Stripe (since you're selling licenses).
12. **Content freshness** — "Last updated" dates on technical content.

### What We Defer (P3)
13. **Contribution economy monetization** — You said "not now." Table it.
14. **Native mobile app** — PWA first. App stores when you have 5K+ active users.
15. **New verticals (marine, cabin)** — Nail vanlife first.
16. **Marketplace escrow** — You said not selling products, only licenses. Not needed.

---

## Detailed Recommendations by Category

---

### 1. Database & Backend Integrity (P0)

#### 1.1 Product Spec Verification Pipeline
**Problem:** The `products` table has electrical specs that are manually maintained. The ShadowFlux 200W had completely wrong Voc/Vmp values (12V monocrystalline numbers instead of high-voltage N-Type specs). This isn't just inaccurate — it's dangerous when Watt uses these specs for string voltage calculations.

**Recommendation:**
- Add `verified_at` timestamp and `verified_by` field to `products` table
- Add `spec_source` enum: `manufacturer_datasheet` | `community_submission` | `estimated` | `unknown`
- Build a spec diff alert in the admin dashboard: flag products where Vmp < 15V for panels >100W (physics check)
- Build a `spec_review_queue` in admin: products with `unknown` or `estimated` source get flagged for review
- Foreign key constraints from `user_products` and `component_selections` to `products` to prevent orphan references

**Effort:** 2 days  
**Impact:** Critical — prevents dangerous electrical advice

#### 1.2 Edge Function Consolidation
**Problem:** 100+ edge functions. Many are tiny single-purpose notification functions (`notify-brand-request`, `notify-learn-request`, `notify-load-request`). Fewer functions = faster deploys, less cold start variance, easier monitoring.

**Recommendation:**
- Consolidate all `notify-*` functions into a single `unified-notify` dispatcher with internal routing table
- Consolidate all `explain-*` functions into a single `explain-content` function with mode parameter
- Keep specialized functions separate (Stripe, security, AI tutor)
- Document which functions are consolidated and why

**Effort:** 3 days  
**Impact:** Medium — improves deploy speed and monitoring

#### 1.3 Table Overlap Audit
**Problem:** 150+ tables. Some likely overlap:
- `build_journal_entries` vs `trip_journal_entries`
- `watt_messages` vs `chat_messages`
- `community_posts` vs `platform_forum_posts` vs `community_questions`

**Recommendation:**
- Map entity relationships, identify tables that can merge
- Standardize naming: `community_*` for all user-generated content
- Archive old tables rather than drop them (data safety)
- Document the table purpose in a `TABLE_GUIDE.md`

**Effort:** 1 day (audit) + 2 days (cleanup)  
**Impact:** Low-Medium — reduces complexity

---

### 2. Code Quality & Architecture (P0)

#### 2.1 V2 Component Cleanup
**Problem:** `WattPanelV2`, `WattMessageV2`, `RigComponentsTabV2` exist alongside originals. Developers don't know which is canonical. Bundle includes both.

**Recommendation:**
- Confirm V2s are stable and being used in production
- Delete original `WattMessage`, `WattPanel`, `RigComponentsTab` after confirming no imports
- Run `grep` for all `V2` suffixes, verify originals have zero imports
- Rename V2s to canonical names (remove V2 suffix) after originals are gone
- Update all imports

**Effort:** 1 day  
**Impact:** Medium — reduces cognitive load and bundle size

#### 2.2 Dead Component Audit
**Problem:** 200+ components in `src/components/feature/`. I'd estimate 20-30% are orphaned — built for features that pivoted or got superseded.

**Recommendation:**
- Run import analysis: find components with zero imports across the project
- Cross-reference with `SmokeTestRunner` results
- Create a `DEPRECATED_COMPONENTS.md` list
- Delete confirmed orphans after backup
- Set up a CI check that flags new orphaned components

**Effort:** 1 day (audit) + 1 day (cleanup)  
**Impact:** Medium — reduces bundle size and build time

#### 2.3 Mock Data Hygiene
**Problem:** Mock files scattered across `src/mocks/` with nested language folders. Some mocks likely drifted from real schemas after DB changes.

**Recommendation:**
- Audit each mock file: is it still used? Does it match current schemas?
- Delete mocks for features that now use real data
- Keep mocks only for truly offline/guest scenarios
- Add schema version comments to mock files

**Effort:** 1 day  
**Impact:** Low — reduces maintenance burden

---

### 3. Performance (P0)

#### 3.1 Bundle Size Audit
**Problem:** 100+ pages, 200+ feature components, heavy libraries. Main bundle is likely massive.

**Recommendation:**
- Run `vite-bundle-visualizer` to see chunk breakdown
- Verify code-splitting at route level (should already be happening via lazy loading)
- Check for accidental duplication across wizard components
- Ensure heavy libraries (maps, charting, PDF generation) are loaded lazily
- Set a performance budget: main chunk <200KB, route chunks <100KB each

**Effort:** 1 day  
**Impact:** High — mobile users need fast loads

#### 3.2 Image Strategy
**Problem:** Hero images, rig photos, campsite photos — user-generated or AI-generated. No evidence of image CDN or optimization pipeline.

**Recommendation:**
- Audit all image loading: are we using `loading="lazy"`?
- Are hero images optimized for mobile?
- Do we have responsive image sizes?
- Set max file size limits on uploads (2MB per photo)
- Consider image CDN (Cloudflare Images or Supabase Storage transforms)

**Effort:** 1 day  
**Impact:** High — images are the #1 cause of slow mobile loads

#### 3.3 Edge Function Cold Starts
**Problem:** 100+ functions means some are rarely invoked and will cold-start frequently.

**Recommendation:**
- After consolidating notification functions, monitor cold start times
- Consider warming critical functions (checkout, auth, Watt)
- Document which functions need warming

**Effort:** 0.5 day  
**Impact:** Low-Medium — improves response time

---

### 4. Watt AI Assistant (P1)

#### 4.1 Context Window Efficiency
**Problem:** `ask-my-system` dumps entire `atomicInventory` and `existingComponents` into every request. For users with large rigs, that's expensive tokens and slower responses.

**Recommendation:**
- Summarize arrays: "3x Renogy ShadowFlux 200W in series (Voc 109.5V, Vmp 93.9V)" instead of 3 separate entries
- Prioritize: only include full component detail for items relevant to the user's question
- If user asks about solar, don't dump battery monitor specs
- Add a `contextBudget` parameter: max 2000 chars for component context
- Compress: use abbreviations and structured format, not prose

**Effort:** 2 days  
**Impact:** High — reduces token cost and improves response speed

#### 4.2 Watt Memory Longevity
**Problem:** `watt_memory` exists but no compression or decay. For users with 6+ months of history, the memory table could be huge.

**Recommendation:**
- Add memory summarization: compress threads older than 30 days into key facts
- Add memory expiration: auto-archive memories older than 6 months unless flagged "keep"
- Add memory deduplication: if 5 threads all say "user has 200Ah LiFePO4", store once
- Add a `memory_size_limit` per user (e.g., max 50 memory entries)

**Effort:** 2 days  
**Impact:** Medium — prevents unbounded growth

#### 4.3 Watt Action Reliability
**Problem:** `wattActions.ts` defines actions Watt can take, but no retry or fallback mechanism. If Watt suggests "Add a 200W panel" and the API fails, user gets no feedback.

**Recommendation:**
- Add action confirmation UI: "Watt wants to add a 200W panel. Approve?"
- Add retry logic: 3 attempts with exponential backoff
- Add fallback: if action fails, show user a manual "Do this yourself" instruction
- Add action logging: every action attempt logged to `watt_actions_log` table

**Effort:** 2 days  
**Impact:** Medium — improves trust in AI actions

---

### 5. UX/UI Consistency (P1)

#### 5.1 Mobile UX Audit
**Problem:** `MOBILE_UX_AUDIT_AND_BUILD_PLAN.md` exists, suggesting this is a known gap. Many components are desktop-first. The Rig Hub multi-tab layout likely needs a mobile rethink.

**Recommendation:**
- Run the platform on actual mobile devices (iOS Safari, Android Chrome)
- Identify pages that overflow horizontally, have tiny tap targets, or break layout
- Fix Rig Hub tabs: use bottom sheet or accordion on mobile instead of side tabs
- Fix calculator inputs: use number keyboards, larger tap targets
- Fix navigation: ensure mobile menu covers all routes
- Fix tables: horizontal scroll or card layout for data tables

**Effort:** 3 days  
**Impact:** High — core audience lives on phones

#### 5.2 Design Token Enforcement
**Problem:** You have `tailwind.config.ts` and `themePalettes.ts`, but with this many components, visual drift is inevitable.

**Recommendation:**
- Spot-check: are all buttons using `Button.tsx` base component?
- Spot-check: is `Card.tsx` used everywhere, or do pages have custom card styles?
- Spot-check: are color values hardcoded anywhere (besides accent colors)?
- Add an ESLint rule to catch hardcoded hex colors for UI surfaces (already partially done)

**Effort:** 1 day  
**Impact:** Low-Medium — improves consistency

#### 5.3 Loading States Consistency
**Problem:** `PageSkeleton.tsx` and `SkeletonCard.tsx` exist, but some pages may still flash "Loading..." text.

**Recommendation:**
- Audit all async pages for consistent skeleton usage
- Replace any "Loading..." text with proper skeleton screens
- Ensure skeletons match the actual layout (correct height/width placeholders)

**Effort:** 1 day  
**Impact:** Low — polish

---

### 6. Feature Gaps (P0)

#### 6.1 Wiring Topology Editor
**Problem:** Marked as pending in the todo list. Users can configure arrays in the wizard, but there's no visual string/parallel editor in the Rig Hub Components tab. For users with complex setups (multiple strings, mixed panel types), this is a real gap.

**Recommendation:**
- Build a visual topology editor in `RigComponentsTabV2`
- Show arrays as cards: "String 1: 3x Renogy 200W in series"
- Allow drag-and-drop reconfiguration
- Show string voltage, current, and power totals
- Validate: string Voc < MPPT max input, string current < MPPT max current
- Show warnings: "String voltage (109.5V) is 90% of MPPT max (120V) — safe but close"

**Effort:** 3 days  
**Impact:** High — closes major feature gap for solar users

#### 6.2 Battery Health Timeline
**Problem:** `soc_history`, `health_score_history`, `monitoring_readings` tables exist, but is there a unified battery health timeline? Users want to see "my battery capacity has degraded 8% over 12 months."

**Recommendation:**
- Build a battery health chart in the Rig Hub or Dashboard
- Show capacity degradation over time from SOC data
- Show cycle count estimates
- Show "replace soon" prediction based on chemistry + age + usage
- Integrate with `PredictiveMaintenancePanel`

**Effort:** 2 days  
**Impact:** Medium — unique differentiator

---

### 7. SEO & Discoverability (P2)

#### 7.1 Structured Data Coverage
**Problem:** Schema.org requirements exist in the rules, but are all public pages outputting JSON-LD?

**Recommendation:**
- Audit all public pages for JSON-LD: `/public-rig`, `/public-trip`, `/public-wire-guide`
- Add `FAQPage` schema to `/faq`
- Add `HowTo` schema to `/wire-guide` (already done for public wire guide)
- Add `Product` schema to product pages
- Add `Article` schema to learn content
- Test with Google's Rich Results Test

**Effort:** 2 days  
**Impact:** Medium — improves search visibility

#### 7.2 Page SEO Coverage
**Problem:** `PageSEO.tsx` exists, but with 100+ pages, I'd audit whether every public page uses it.

**Recommendation:**
- Check all routes in `config.tsx`: does every page have `PageSEO`?
- Ensure shareable pages (`/public-rig`, `/public-trip`) have Open Graph tags
- Add `last-modified` meta tags to content pages
- Verify canonical URLs are absolute and consistent

**Effort:** 1 day  
**Impact:** Low-Medium — SEO foundation

---

### 8. Security & Trust (P1)

#### 8.1 RLS Policy Audit
**Problem:** 150+ tables. `_rls_policy_backup` exists, suggesting RLS is taken seriously, but coverage may be incomplete.

**Recommendation:**
- Query for tables without RLS enabled: `SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = pg_tables.tablename)`
- For any table without RLS, assess if it contains user data
- Add RLS to any user-facing table that's missing it
- Document tables that are intentionally public (e.g., `campsites`)

**Effort:** 1 day  
**Impact:** Critical — data security

#### 8.2 E2EE Key Verification UI
**Problem:** `e2ee_keys` table exists but is there a UI for users to verify each other's keys?

**Recommendation:**
- Add key verification flow in Settings or Profile
- Show fingerprint comparison UI
- Without key verification, you have encryption without authentication
- This is especially important for the installer network

**Effort:** 1 day  
**Impact:** Medium — completes security model

---

### 9. Business Logic (P2)

#### 9.1 Stripe License Sync Check
**Problem:** You're selling licenses. Are the license prices in Stripe synced with `product_pricing` and `component_prices` tables?

**Recommendation:**
- Audit `product_pricing` against Stripe dashboard
- Build a simple admin view showing: DB price vs Stripe price for each tier
- Flag mismatches
- Since you're only selling licenses (not physical products), this should be simple

**Effort:** 0.5 day  
**Impact:** Medium — prevents pricing desync

#### 9.2 Conversion Layer Polish
**Problem:** Feature gates exist but they're passive. A locked icon doesn't create desire.

**Recommendation:**
- Add "taste" mechanics: blur preview of wire diagram, "see first 3 steps" preview
- Add contextual upgrade prompts: "Your wire diagram is ready — you're 1 step from seeing it"
- Show Watt quota usage: "You've used 3 of 5 free questions this month"
- Founding member urgency: "47 of 500 Founding Builder spots left" (already exists, verify it's wired)

**Effort:** 2 days  
**Impact:** High — directly impacts revenue

---

## Sprint Plan

---

### Sprint 1: Foundation (Week 1) — P0
**Theme:** Fix what's broken before building what's next

| # | Task | Effort | Owner |
|---|------|--------|-------|
| 1.1 | Product spec verification pipeline (`verified_at`, `spec_source`, physics checks) | 2 days | Dev |
| 1.2 | V2 cleanup: delete originals, rename V2s to canonical | 1 day | Dev |
| 1.3 | Dead component audit + deletion | 1 day | Dev |
| 1.4 | RLS policy audit: find tables without RLS | 1 day | Dev |
| 1.5 | Bundle size audit with `vite-bundle-visualizer` | 1 day | Dev |

**Exit Criteria:**
- All product specs have a source field
- No V2 components remain (all renamed to canonical)
- Zero confirmed orphan components
- All user-facing tables have RLS enabled
- Bundle visualization report generated with action items

---

### Sprint 2: Performance (Week 2) — P0
**Theme:** Make it fast for users in remote areas

| # | Task | Effort | Owner |
|---|------|--------|-------|
| 2.1 | Image optimization audit: lazy loading, size limits, CDN | 1 day | Dev |
| 2.2 | Code-splitting verification: route-level lazy loading | 0.5 day | Dev |
| 2.3 | Performance budget: set and enforce chunk limits | 0.5 day | Dev |
| 2.4 | Loading states audit: replace all "Loading..." with skeletons | 1 day | Dev |
| 2.5 | Edge function consolidation: merge notification functions | 1 day | Dev |

**Exit Criteria:**
- Main bundle <200KB
- All images have lazy loading
- No "Loading..." text anywhere
- Notification functions consolidated

---

### Sprint 3: Feature Completion (Week 3) — P0
**Theme:** Close the gaps that users actually need

| # | Task | Effort | Owner |
|---|------|--------|-------|
| 3.1 | Wiring topology editor in Rig Hub Components tab | 3 days | Dev |
| 3.2 | Watt context efficiency: summarize arrays, prioritize relevant | 1 day | Dev |
| 3.3 | Mobile UX fixes: Rig Hub tabs, calculator inputs, tables | 1 day | Dev |
| 3.4 | Battery health timeline chart | 1 day | Dev |

**Exit Criteria:**
- Users can visually edit solar array topology
- Watt context budget <2000 chars for component data
- Rig Hub works on mobile without horizontal scroll
- Battery health chart shows degradation over time

---

### Sprint 4: Watt Polish (Week 4) — P1
**Theme:** Make the AI feel reliable and fast

| # | Task | Effort | Owner |
|---|------|--------|-------|
| 4.1 | Watt memory compression + decay | 1 day | Dev |
| 4.2 | Watt action reliability: retry, fallback, confirmation UI | 1.5 days | Dev |
| 4.3 | Watt action logging table | 0.5 day | Dev |
| 4.4 | Table overlap audit + merge plan | 1 day | Dev |

**Exit Criteria:**
- Watt memory auto-summarizes after 30 days
- Actions have retry + fallback + confirmation
- Table audit document complete

---

### Sprint 5: Conversion + SEO (Week 5) — P2
**Theme:** Turn visitors into members

| # | Task | Effort | Owner |
|---|------|--------|-------|
| 5.1 | Conversion layer: "taste" mechanics, contextual prompts | 1.5 days | Dev |
| 5.2 | Stripe license sync check | 0.5 day | Dev |
| 5.3 | Structured data audit: JSON-LD on all public pages | 1 day | Dev |
| 5.4 | Content freshness: "last updated" dates on technical content | 0.5 day | Dev |
| 5.5 | SEO meta tag audit across all routes | 0.5 day | Dev |

**Exit Criteria:**
- Scout users see blur preview of locked features
- Stripe prices match DB prices
- All public pages have structured data
- Technical content shows last updated date

---

### Sprint 6: Habit + Growth (Week 6) — P2
**Theme:** Make users come back daily

| # | Task | Effort | Owner |
|---|------|--------|-------|
| 6.1 | Morning briefing push notification wiring | 1 day | Dev |
| 6.2 | Streak system surfacing on dashboard | 0.5 day | Dev |
| 6.3 | "Continue where you left off" prominence | 0.5 day | Dev |
| 6.4 | Referral system: simple code + tracking | 1 day | Dev |
| 6.5 | Community seeding: 50 realistic questions + answers | 1 day | Content |

**Exit Criteria:**
- Morning briefing sends push notifications
- Streak visible on dashboard
- Referral codes generated for all users
- Community has seeded content

---

## What We're NOT Building Right Now

| Feature | Why Not Now | When |
|---------|-------------|------|
| Contribution economy monetization | You said "not now" | Future sprint |
| Marketplace escrow | Not selling physical products | If/when marketplace expands |
| Native mobile app | PWA is sufficient for current scale | At 5K+ active users |
| New verticals (marine, cabin) | Nail vanlife first | At 10K+ users |
| Phase 5 content generation engine | Need 10 great guides, not 50 mediocre | Sprint 6 content seeding first |
| E2EE key verification UI | Nice to have, not critical | Sprint 7+ |
| Theme unification (remaining hardcoded colors) | Real users don't notice | Ongoing polish |

---

## Success Metrics

### Sprint-Level Metrics

| Sprint | Metric | Target |
|--------|--------|--------|
| 1 | Tables with RLS coverage | 100% of user-facing tables |
| 1 | Orphan components removed | >20 components deleted |
| 2 | Main bundle size | <200KB |
| 2 | Image load time on 3G | <2 seconds for hero images |
| 3 | Wiring topology editor usage | >30% of solar users interact with it |
| 4 | Watt action success rate | >95% (with retry) |
| 5 | Scout → paid conversion | >3% (from unknown) |
| 6 | Daily active users | >500 |
| 6 | Day 7 retention | >40% |

### North Star Metrics (90-day targets)

| Metric | Current | 30-day | 90-day |
|--------|---------|--------|--------|
| Founding Builder spots claimed | 47 | 200 | 500 |
| Founding Vanlifer spots claimed | 23 | 100 | 200 |
| Free → paid conversion rate | Unknown | 3% | 5% |
| Day 7 retention | Unknown | 40% | 55% |
| Daily active users | Unknown | 500 | 2,000 |
| MRR | $0 | $8K | $35K |

---

## Revenue Projection (Conservative)

If founding spots sell out:
- 500 × $149 = **$74,500** (Founding Builder)
- 200 × $249 = **$49,800** (Founding Vanlifer)
- **Total founding cohort: $124,300 upfront**

After founding closes, regular pricing:
- At 1,000 paying users: ~$35K MRR
- At 5,000 paying users: ~$175K MRR

---

## Decision Log

| Date | Decision | Rationale |
|------|----------|-----------|
| 2026-05-14 | P0 = Database integrity + Performance + Feature gaps | ShadowFlux proved data errors have real consequences |
| 2026-05-14 | Defer contribution economy monetization | User explicitly said "not now" |
| 2026-05-14 | Defer marketplace escrow | Only selling licenses, not physical products |
| 2026-05-14 | Defer native app | PWA sufficient, app stores at 5K+ users |
| 2026-05-14 | Edge function consolidation before new features | 100+ functions is operational overhead |
| 2026-05-14 | Watt context efficiency before more AI features | Dumping full inventory is expensive and slow |

---

## Files to Update After This Plan

- [ ] `project_plan.md` — Update "Technical Debt & Maintenance" section
- [ ] `project_sprint_master_v6_apr2026.md` — Append new sprint plan
- [ ] `MASTER_BUILD_PLAN.md` — Cross-reference if it exists

---

*This is a living document. Updated 2026-05-14.*