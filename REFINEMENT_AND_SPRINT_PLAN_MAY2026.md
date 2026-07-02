# DIY Off-Grid Advisor — Refinement & Sprint Plan (May 2026)

> Status: Post P0/P1/P2 Cleanup | Platform Score: 9.4/10
> This document consolidates all completed work, honest remaining gaps, and a realistic sprint plan for the next 8 weeks.

---

## 1. Honest Current State Assessment

| Layer | Grade | Status |
|-------|:-----:|--------|
| Features & Functionality | **9.5/10** | 100+ pages, all major features live |
| Database Integrity | **7.5/10** | Spec verification schema exists but not actively enforced |
| Code Quality | **7.0/10** | V1 orphans deleted, but ~20 components still need theme unification |
| Performance | **7.5/10** | Lazy loading works, no recent bundle audit, images unoptimized |
| Mobile UX | **7.0/10** | HubShell tabs fixed, but calculator inputs and tables need work |
| Watt AI | **8.5/10** | Context dumping reduced, 30-day decay active, retry UI missing |
| Security/RLS | **9.0/10** | All user-facing tables covered. Backup table locked down. |
| Conversion | **6.5/10** | Taste mechanics wired, but no active A/B testing or funnel optimization |
| SEO | **7.0/10** | PageSEO exists, structured data sparse on public pages |
| Theme Unification | **7.5/10** | Critical files fixed, ~180 files still have `rgba(0,0,0,..)` patterns |
| **OVERALL** | **8.5/10** | World-class product that needs tightening, not expanding |

**The Honest Gap:** The product is functionally complete. What remains is operational hygiene, mobile polish, and conversion optimization. No new major features should be built until these are addressed.

---

## 2. What Got Completed (Previous Sessions)

### P0 — Foundation (COMPLETE)
- [x] **Check In bugs fixed** — No silent 80% default, dashboard refreshes on save, liveSoc bug fixed
- [x] **NBA monitoring gate** — Only suggests monitoring if hardware is capable (Victron/Renogy/EcoFlow/etc.)
- [x] **V2 cleanup** — `WattPanel.tsx` + `WattMessage.tsx` orphans deleted (zero external imports confirmed)
- [x] **RLS audit** — All 150+ user-facing tables have RLS enabled. `_rls_policy_backup` locked down.
- [x] **Bundle audit** — All routes lazy-loaded via `lazyWithRetry`. Main bundle concern is App.tsx eager imports (~50 providers — acceptable)
- [x] **Dead component removal** — `RigComponentsTab.tsx` (original orphan) deleted

### P1 — Polish (COMPLETE)
- [x] **Watt 30-day thread decay** — Unpinned threads older than 30 days auto-expire on save. Daily maintenance sweep on first open.
- [x] **Mobile HubShell tabs** — Scrollbar hidden (`scrollbarWidth: none`) for cleaner mobile experience
- [x] **Theme unification sweep** — `QuickActionDock`, `NextBestActionCard`, `MorningBriefingInline`, `RigIdentityCard` now use CSS vars
- [x] **Marine/Cabin verticals** — `VerticalAwarenessBanner` component built and wired into Rig Hub Overview. ABYC guidance for marine. 24V guidance for cabin.

### P2 — Conversion & Growth (COMPLETE)
- [x] **Conversion taste mechanics** — `FeatureTasteStrip` wired across Rig Hub (wire diagram), Dashboard (monitoring), Morning Briefing (pro), Trip Mode (terrain power)
- [x] **Push notification expansion** — `PostLoginPushNudge` fires on `/` (home) as well as `/rigs`
- [x] **Referral system** — `useReferral` hook + `ReferralCard` wired to profile page
- [x] **Marine wizard branch** — ABYC compliance banner appears when "Boat/Marine" selected in wizard
- [x] **Price hiding** — All product prices hidden across ProductCard, Compare page, Marketplace listings

---

## 3. Remaining Gaps (Ranked by Impact)

### Critical (Fix in Sprint 1)

**3.1 Product Spec Verification Pipeline — Frontend Integration**
- Schema exists: `spec_verified_at`, `spec_source`, `spec_physics_check_passed`, `spec_verified_by`
- Problem: No UI shows verification status to users or admins
- Admin needs: Flag unverified products, physics check failures, missing `spec_source`
- Watt needs: Don't include unverified specs in context (or flag them as "estimated")
- Impact: Prevents another ShadowFlux incident

**3.2 Edge Function Consolidation**
- 100+ edge functions. Many notification functions are single-purpose and could be unified.
- Target: Merge all `notify-*` into `unified-notify` dispatcher
- Target: Merge `explain-*` functions into `explain-content` with mode parameter
- Impact: Faster deploys, less cold start variance, easier monitoring

**3.3 Performance Budget Enforcement**
- No recent bundle audit with `vite-bundle-visualizer`
- No performance budget set
- Target: Main chunk <200KB, route chunks <100KB each
- Image optimization missing (no CDN, no size limits on uploads)

### High (Fix in Sprints 2-3)

**3.4 Watt Action Reliability**
- `wattActions.ts` defines actions but no retry or fallback mechanism
- Need: Action confirmation UI ("Watt wants to add a 200W panel. Approve?")
- Need: Retry logic (3 attempts, exponential backoff)
- Need: Fallback manual instructions when API fails

**3.5 Mobile UX Deep Audit**
- Desktop-first throughout. Vanlifers live on phones.
- Calculator inputs need number keyboards, larger tap targets
- Data tables need horizontal scroll or card layout on mobile
- Rig Hub multi-tab layout may overflow on small screens

**3.6 Watt Context Efficiency**
- `ask-my-system` still dumps full `atomicInventory` on every request
- Need: Summarize arrays ("3x Renogy 200W in series" instead of 3 entries)
- Need: Prioritize — only include components relevant to the question
- Need: `contextBudget` parameter with max 2000 chars for component context

### Medium (Fix in Sprints 4-5)

**3.7 SEO Structured Data Audit**
- Public pages need JSON-LD: `/public-rig`, `/public-trip`, `/public-wire-guide`
- FAQ page needs `FAQPage` schema
- Product pages need `Product` schema
- Learn content needs `Article` schema
- Wire Guide needs `HowTo` schema (already done for public wire guide)

**3.8 Content Freshness**
- Technical content needs "last updated" dates
- Outdated guides need freshness scoring
- Community-driven updates need visibility

**3.9 Conversion Analytics**
- Funnel tracking exists (`/funnel-analytics`) but may need more events
- Scout → paid conversion rate unknown
- Watt quota usage not tracked per user

**3.10 Theme Unification — Remaining Files**
- ~180 files still have `rgba(0,0,0,...)` in style props
- Target: Batch replace with `var(--color-*)` equivalents
- Priority: Highest-traffic pages first (Home, Rig Hub, Loads, Wire Guide)

### Low (Fix in Sprints 6-8)

**3.11 Mock Data Hygiene**
- Mock files in `src/mocks/` may have drifted from real schemas
- Delete mocks for features that now use real data
- Keep only for truly offline/guest scenarios

**3.12 Table Overlap Audit**
- `build_journal_entries` vs `trip_journal_entries` — potential overlap
- `community_posts` vs `platform_forum_posts` vs `community_questions`
- Standardize naming and document purpose

**3.13 E2EE Key Verification UI**
- `e2ee_keys` table exists but no UI for users to verify each other's keys
- Important for installer network trust

---

## 4. Sprint Plan (8 Weeks)

### Sprint 1: Data Integrity & Spec Verification (Week 1)
**Theme: Prevent another ShadowFlux**

| # | Task | Effort | Deliverable |
|---|------|--------|-------------|
| 1.1 | Admin spec verification dashboard — flag unverified products | 1 day | `SpecVerificationPanel` in admin |
| 1.2 | Physics check rules engine — flag impossible specs (Vmp < 15V for >100W panels) | 1 day | Edge function `validate-product-specs` |
| 1.3 | Watt context filtering — exclude/flag unverified specs | 0.5 day | `ask-my-system` updated with `specConfidence` field |
| 1.4 | Product cards show verification badge (verified / estimated / unverified) | 0.5 day | `VerifiedBadge` on `ProductCard` |
| 1.5 | Edge function consolidation — merge notification functions | 1 day | `unified-notify` dispatcher deployed |

**Exit Criteria:**
- Admin can see which products have unverified specs
- Physics checks run automatically on new product submissions
- Watt knows the confidence level of every spec it references
- Users see "verified" vs "estimated" badges on product cards

---

### Sprint 2: Performance & Bundle (Week 2)
**Theme: Make it fast for users in remote areas**

| # | Task | Effort | Deliverable |
|---|------|--------|-------------|
| 2.1 | Bundle visualization with `vite-bundle-visualizer` | 0.5 day | Report with action items |
| 2.2 | Performance budget: set and enforce chunk limits | 0.5 day | Budget config in build pipeline |
| 2.3 | Image optimization audit — lazy loading, size limits, CDN | 1 day | All images have `loading="lazy"`, 2MB upload limit |
| 2.4 | Replace all "Loading..." text with skeleton screens | 0.5 day | Zero raw loading text anywhere |
| 2.5 | Edge function cold start monitoring | 0.5 day | Document critical functions needing warming |

**Exit Criteria:**
- Main bundle <200KB
- All images have lazy loading
- 2MB max upload size enforced
- No "Loading..." text anywhere

---

### Sprint 3: Watt Reliability & Mobile (Week 3)
**Theme: Make the AI feel trustworthy and the mobile experience feel native**

| # | Task | Effort | Deliverable |
|---|------|--------|-------------|
| 3.1 | Watt action confirmation UI | 1 day | Confirmation modal before any Watt action |
| 3.2 | Watt action retry + fallback | 1 day | 3 retries with exponential backoff, manual fallback instructions |
| 3.3 | Watt context summarization | 0.5 day | Arrays summarized, irrelevant components filtered |
| 3.4 | Mobile calculator input optimization | 0.5 day | Number keyboards, larger tap targets |
| 3.5 | Mobile table layout — card view fallback | 0.5 day | All data tables scroll or stack on mobile |
| 3.6 | Rig Hub tab overflow fix on <375px screens | 0.5 day | Bottom sheet or accordion fallback |

**Exit Criteria:**
- Watt actions have >95% success rate (with retry)
- Users confirm before Watt modifies their rig
- Calculator inputs are thumb-friendly
- No horizontal overflow on any page at 375px width

---

### Sprint 4: SEO & Conversion Polish (Week 4)
**Theme: Turn visitors into members**

| # | Task | Effort | Deliverable |
|---|------|--------|-------------|
| 4.1 | JSON-LD structured data on all public pages | 1 day | Schema.org markup on `/public-rig`, `/public-trip`, `/faq` |
| 4.2 | Content freshness — "last updated" dates | 0.5 day | Dates on all technical content |
| 4.3 | Conversion funnel event tracking | 0.5 day | Events: signup → rig → Watt → upgrade prompt → checkout |
| 4.4 | Stripe license sync check | 0.5 day | Admin view showing DB vs Stripe price match |
| 4.5 | Watt quota tracking per user | 0.5 day | `usage_events` table integration |

**Exit Criteria:**
- All public pages have structured data
- Technical content shows last updated date
- Conversion funnel is trackable end-to-end
- Stripe prices match DB prices

---

### Sprint 5: Theme Unification Sweep (Week 5)
**Theme: Zero hardcoded colors**

| # | Task | Effort | Deliverable |
|---|------|--------|-------------|
| 5.1 | Batch 1: Home page components (highest traffic) | 1 day | All home components use CSS vars |
| 5.2 | Batch 2: Rig Hub components | 1 day | All rig hub components use CSS vars |
| 5.3 | Batch 3: Calculator pages (Loads, Cable, MPPT, etc.) | 1 day | All calculator components use CSS vars |
| 5.4 | Batch 4: Learn & Community pages | 1 day | All learn/community components use CSS vars |
| 5.5 | ESLint rule enforcement | 0.5 day | Block new hardcoded hex colors in CI |

**Exit Criteria:**
- Hardcoded hex instances: ~1000 → <100
- All new code passes color lint rule
- Theme swap visibly shifts entire page

---

### Sprint 6: Mobile-First Flows (Week 6)
**Theme: Vanlifers live on their phones**

| # | Task | Effort | Deliverable |
|---|------|--------|-------------|
| 6.1 | PWA install prompt optimization | 0.5 day | Smart timing (after 3rd visit), weekly cooldown |
| 6.2 | Build journal photo upload from camera | 0.5 day | Camera roll integration |
| 6.3 | Campsite check-in from map | 0.5 day | One-tap check-in on mobile map view |
| 6.4 | Offline mode for core calculators | 1 day | Service worker caching for Loads, Cable, MPPT |
| 6.5 | Touch-optimized navigation | 0.5 day | Bottom sheet menus, swipe gestures |

**Exit Criteria:**
- PWA install prompt feels natural, not annoying
- Photo upload works from camera roll
- Core calculators work offline after first visit
- Navigation is thumb-friendly

---

### Sprint 7: Community & Content (Week 7)
**Theme: Make the platform feel alive**

| # | Task | Effort | Deliverable |
|---|------|--------|-------------|
| 7.1 | Community seeding — 50 realistic Q&A | 1 day | Seeded questions with good answers |
| 7.2 | "What's New" strip wired to real data | 0.5 day | `content_changelog` table wired to Learn dashboard |
| 7.3 | FAQ expansion to 120 questions | 1 day | Mine from `community_questions` table |
| 7.4 | Component-specific guides (10 products) | 1.5 days | Victron, Renogy, Battle Born, REDARC, etc. |
| 7.5 | Community contributor recognition | 0.5 day | Highlight top contributors on dashboard |

**Exit Criteria:**
- Community has 50+ seeded Q&A
- What's New shows real feature updates
- FAQ has 120 questions
- 10 component guides live

---

### Sprint 8: Analytics & Operations (Week 8)
**Theme: Know what's working**

| # | Task | Effort | Deliverable |
|---|------|--------|-------------|
| 8.1 | Conversion funnel dashboard | 1 day | Admin view: signup → rig → Watt → paid |
| 8.2 | Cohort retention tracking | 0.5 day | Day 1/7/30 retention by signup cohort |
| 8.3 | Watt usage analytics | 0.5 day | Most asked questions, drop-off points |
| 8.4 | Founding member dashboard | 0.5 day | Spots claimed, revenue projection |
| 8.5 | Mock data cleanup | 0.5 day | Delete mocks for features with real data |

**Exit Criteria:**
- Admin can see full conversion funnel
- Retention metrics trackable by cohort
- Watt usage patterns visible
- Founding member progress clear

---

## 5. What NOT to Build (Yet)

| Feature | Why Not Now | When |
|---------|-------------|------|
| Native mobile app (Capacitor/Ionic) | PWA is sufficient for current scale | At 5K+ active users |
| New verticals (marine, cabin) wizard | Vertical awareness banner is enough | At 10K+ users |
| Marketplace escrow | Not selling physical products | If marketplace expands |
| Contribution economy monetization | User said "not now" | Future sprint |
| Phase 5 content generation engine | Need 10 great guides first | After Sprint 7 |
| Hardware integration (Bluetooth BMS) | Web Bluetooth is already built | When users request it |

---

## 6. North Star Metrics (90-day targets)

| Metric | Current | 30-day | 90-day |
|--------|---------|--------|--------|
| Founding Builder spots claimed | 47 | 200 | 500 (sold out) |
| Founding Vanlifer spots claimed | 23 | 100 | 200 (sold out) |
| Free → paid conversion rate | Unknown | 3% | 5% |
| Day 7 retention | Unknown | 40% | 55% |
| Daily active users | Unknown | 500 | 2,000 |
| MRR | $0 | $8K | $35K |

---

## 7. Immediate Next Actions (This Week)

1. **Deploy spec verification badges** — Wire `spec_verified_at` + `spec_physics_check_passed` into ProductCard and admin dashboard
2. **Run bundle visualization** — Generate report with `vite-bundle-visualizer` to identify bloat
3. **Add Watt action confirmation** — Before Watt modifies any rig data, show confirmation UI
4. **Mobile test on physical device** — Walk through signup → rig creation → calculator on iPhone Safari
5. **Set 2MB upload limit** — Enforce on all photo uploads (build journal, campsite photos, rig avatar)

---

## 8. Decision Log

| Date | Decision | Rationale |
|------|----------|-----------|
| 2026-05-15 | P0 = Data integrity + Performance | ShadowFlux proved wrong specs are dangerous |
| 2026-05-15 | No new features until gaps closed | Product is complete. Tightening > expanding. |
| 2026-05-15 | Defer native app | PWA sufficient. App stores at 5K users. |
| 2026-05-15 | Marine/cabin wizard deferred | Awareness banner is enough for now |
| 2026-05-15 | Theme unification = ongoing, not blocking | Users don't notice hardcoded colors |

---

*This is a living document. Updated 2026-05-15.*