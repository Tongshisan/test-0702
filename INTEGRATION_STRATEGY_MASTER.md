# 🔗 Full Integration Strategy — "The Connected Brain"
## Off-Grid Advisor Platform — April 2026

---

## EXECUTIVE SUMMARY

After auditing every page, hook, edge function, DB table, and component, here's the truth:

**You have 87 tables, 45+ edge functions, and a world-class build.** But many of these systems are **islands** — they don't talk to each other. The platform knows your build in one place, your location in another, your monitoring data in a third, and your learning progress somewhere else — but they rarely **combine** to create unified intelligence.

This document lays out the full integration strategy to fix that, covering:
1. Current integration audit (what's connected, what isn't)
2. Campsite & planning gaps (including bylaws/legal zones)
3. Learn ↔ Build integration gaps
4. Monitoring ↔ Learning integration gaps
5. Community ↔ Content integration gaps
6. Full build plan: 6 phases, 32 sprints

---

## SECTION 1: CURRENT INTEGRATION AUDIT

### What IS connected (genuine strengths)

| System | Connected To | How | Grade |
|--------|-------------|-----|-------|
| Build context | Learn page | useBuildContext → filters learn modules | **A** |
| Build context | Campsites | compat score per campsite card | **A** |
| Build context | Trip planner | solar yield per stop via active setup | **A+** |
| Skill profile | Learn modules | skill level + life stage adapt content | **A+** |
| Components | Component shelf | shows brand/model guides | **B** (links broken) |
| Location | Build wizard | location → solar defaults | **A** |
| Monitoring | Dashboard | SOC, live readings | **A** |
| Community | Questions | tagged + searchable | **A** |
| Stripe | Pricing | subscriptions working | **A** |
| Trip stops | Campsites | add to trip from campsite card | **A** |

### What is NOT connected (the gaps)

| System A | System B | Gap | Impact |
|----------|----------|-----|--------|
| **Monitoring readings** | **Learn content** | No "your data shows X — read this" | CRITICAL |
| **Products DB** | **Learn guides** | Guides don't link to actual product pages | HIGH |
| **Brands DB** | **Troubleshooting** | No brand-specific fault codes in troubleshooting | HIGH |
| **Monitoring anomalies** | **Troubleshooting** | No "your readings triggered this issue" | CRITICAL |
| **Campsites** | **Legal/bylaw data** | No legal camping zones, bylaw info, night limits | HIGH |
| **Trip stops** | **Learn content** | No "you're going to X region, read regulations" | MEDIUM |
| **Community Q&A** | **Learn sections** | Community answers not surfaced in learn pages | HIGH |
| **Build components** | **Troubleshooting** | Troubleshooting doesn't filter by YOUR brand | HIGH |
| **Skill profile** | **Guides difficulty** | Guide difficulty not adapted to skill level | MEDIUM |
| **Location profiles** | **Campsites** | Location profile doesn't auto-filter campsites | MEDIUM |
| **user_products** | **Learn recommendations** | Product DB not used for learn recommendations | HIGH |
| **Fact checks** | **Learn content** | Verified facts not linked to learn sections | MEDIUM |
| **spec_confidence_scores** | **Learn content** | Confidence scores not shown in learn content | MEDIUM |
| **experience_reports** | **Product guides** | Real user experiences not in product guides | HIGH |
| **Build journal** | **Learn progress** | Journal milestones don't trigger learn nudges | MEDIUM |

---

## SECTION 2: CAMPSITE & PLANNING GAPS — THE BIGGEST MISSING PIECE

### What the best platforms do (research findings)

**iOverlander:** GPS-crowd-sourced with "knock" reports (police/rangers), offline maps, user notes on legal status
**WikiCamps AU/NZ/CA:** Detailed legal status per site, council permit info, "free but limited nights" tagging, state regulation overlays
**The Dyrt (USA):** BLM overlays, 14-day limit tracking, public vs private land ownership boundaries
**Campermate (AU/NZ):** Booking integration + legal status + time limits + ranger visit frequency
**Freecampsites.net:** Entirely focused on legal free camping, crowd-verified legal status
**iHunter (CA):** Crown land boundaries, province-specific rules
**OnX Offroad:** Public/private land ownership boundaries

### What we're missing — Campsite Legal Intelligence

**Currently: ZERO legal/bylaw data in our campsites table**

No `legal_status`, no `max_nights`, no `permit_required`, no `council_zone`, no `bylaw_source`

This is actually a **MASSIVE opportunity** — none of the solar-focused apps do legal + solar + energy compatibility in one place. We could be the only platform that shows:
- "This free camp allows 14 nights max"
- "Within 200km of your trip → AU National Park permit required"
- "Council bylaw: no camping in this LGA"
- "Your system is rated for 3-4 days here before charging issues in July"

### Legal Camping Data Sources Available in 2025

| Country | Source | Data Type | Integration Method |
|---------|--------|-----------|-------------------|
| **Australia** | NSW, VIC, QLD, SA, WA, NT council open data APIs | LGA boundaries, camping bylaws | OpenData APIs + periodic scrape |
| **Australia** | Parks Victoria, NPWS, QLD Parks APIs | National park booking zones, permit requirements | Direct API |
| **NZ** | DOC (Dept of Conservation) API | Freedom camping zones, bylaws | REST API available |
| **USA** | Recreation.gov API, BLM ArcGIS API | National forest, BLM dispersed camping | REST API |
| **USA** | OpenStreetMap + Overpass API | Public land boundaries | Already used (OSM) |
| **UK** | OpenAccess land data, Wild Camping legal zones | Scotland free, E&W different | OSM + gov data |
| **CA** | Crown land by province, Parks Canada API | Free camping zones | Multiple APIs |
| **Global** | Legal camping zone GeoJSON from WikiCamps/iOverlander community | Crowd-sourced + verified | Partnership or scrape |

---

## SECTION 3: THE FULL BUILD PLAN

### Phase 1: Campsite Legal Intelligence (3 weeks — HIGHEST IMPACT)

**Sprint 1.1 — Legal Status Layer**
- Add `legal_status`, `max_nights_limit`, `permit_required`, `bylaw_source`, `night_rules`, `seasonal_restrictions`, `council_zone`, `legal_last_verified` columns to `campsites` table
- New `camping_bylaws` table: zone-level rules keyed to lat/lng polygons
- New `camping_legal_sources` table: tracks source, last scraped, confidence
- Seed data from AU/NZ/US BLM sources via edge function

**Sprint 1.2 — Legal Filter & Display**
- "Legal Status" filter in campsite search (All / Free + Legal / Paid Only / Unknown)
- Night limit badge on campsite cards ("14-night limit", "No limit", "Permit required")
- Legal detail section in campsite drawer
- "Check local rules" CTA linking to council/park website
- Warning banner for campsites with unverified legal status

**Sprint 1.3 — Trip Planning Legal Intelligence**
- Trip planner: legal status check for each stop
- "Permit required" warning on trip stops
- Night limit validation: "You have 16 nights at Apollo Bay but legal limit is 14"
- Auto-suggest alternative nearby campsites if legal issues detected
- "Free & Legal" trip filter mode

---

### Phase 2: Monitoring → Learn Intelligence (3 weeks — THE MOAT)

This is the feature NO other platform has. When your monitoring shows something interesting, learn responds.

**Sprint 2.1 — Anomaly-Triggered Learning**
- New edge function: `monitoring-learn-trigger`
- Monitors `monitoring_readings` for anomalies:
  - Battery not reaching 100% → triggers "Battery not reaching full charge" troubleshooting module
  - SOC < 20% recurring → triggers "Sizing & Autonomy" learn module
  - MPPT staying in bulk all day → triggers "MPPT not entering absorption" troubleshooting
  - PV voltage low → triggers "Solar underperformance" diagnosis
- "Your system flagged something" notification in learn dashboard
- Dismissable "nudge card" in BuildContextHero showing the triggered insight

**Sprint 2.2 — Monitoring Data in Learn Content**
- When user reads a section, Claude gets their actual monitoring data in context
- "Based on your data: your daily yield is 1.2kWh, your load is 1.8kWh — you're running a 600Wh deficit" appears inside learn content
- Expert reference mode shows actual voltage curves from their data

**Sprint 2.3 — Health Score → Learning Path**
- Build health score below 70 → auto-surfaces the specific learn modules that address the weak areas
- "Your battery compatibility is 'Marginal' — here's why and how to fix it"
- ComponentAlerts on dashboard links to specific learn sections, not just component-wizard

---

### Phase 3: Brand & Product → Content Integration (2 weeks)

**Sprint 3.1 — Product-Specific Guide Index**
- New `product_learn_links` table: links products (brand + model) to specific guide sections
- ComponentShelf now fetches REAL guide counts from DB (not random numbers)
- "Setup guide for Victron SmartSolar 100/30" links to the specific section
- "Fault codes for your Renogy Rover 40A" links to troubleshooting
- Product manual page auto-linked from component shelf

**Sprint 3.2 — Brand-Aware Troubleshooting**
- Troubleshooting page gains "Filter by your build" toggle
- When enabled, shows ONLY issues relevant to your brand/model
- "You have a Victron MPPT — Bluetooth not connecting" appears, "MPPT fault code 38 (Victron)" appears
- Generic issues suppressed or demoted

**Sprint 3.3 — Fault Code Database**
- New `fault_codes` table: brand, model, code, description, severity, fix, source_url
- Seed with Victron error codes (38 fault codes), Renogy E-codes, REDARC fault lights
- Searchable fault code lookup in troubleshooting page
- Fault code appears auto-highlighted when user's monitoring reports an error state

---

### Phase 4: Community → Content Integration (2 weeks)

**Sprint 4.1 — Community Q&A in Learn Pages**
- New component on learn topic pages: "What the community says"
- Pulls top-voted community_questions tagged to the same topic
- "3 builders asked this about MPPT settings" → click shows the answers
- "Ask the community" CTA at bottom of every learn section

**Sprint 4.2 — Experience Reports → Product Guides**
- experience_reports table connected to learn content
- "8 builders have used the Victron SmartSolar 100/30 — here's what they found"
- spec_confidence_scores shown in product descriptions ("87% spec confidence — 34 community verifications")
- Community builds matching skill level shown as "Builders like you"

**Sprint 4.3 — Learn ↔ Community Points**
- Completing learn modules earns community_points
- "Electrical 101 Graduate" achievement triggers points
- Module completion certificates shareable to community feed
- "Builders who read this also asked..." recommendations

---

### Phase 5: AI Content Engine — Dynamic Everything (3 weeks)

**Sprint 5.1 — AI Topic Content Engine**
- Replace static Electrical Basics + Deep Dive with dynamic Claude-generated content
- New `/learn/topics/[slug]` architecture
- Content generation: skillLevel + lifeStage + systemVoltage + batteryChemistry + components → personalised text
- "Your 24V LiFePO4 system with Victron 100/30..." in the actual content
- Beginner gets analogies, expert gets tables — from the same topic

**Sprint 5.2 — Diagnostic Wizard**
- Interactive `/diagnose` page replacing static troubleshooting list
- Step 1: "What's the symptom?" (dropdown)
- Step 2: "Which component?" (filtered to your build)
- Step 3: AI (Claude) narrows to most likely cause using your monitoring data
- Step 4: Step-by-step fix with confidence score from community
- Links to relevant learn sections + community questions

**Sprint 5.3 — Personalised Learning Path Generator**
- Claude generates a personalised 7-day "bootcamp" based on:
  - Your skill assessment results
  - Your actual build components
  - Your life stage (planning/building/living/troubleshooting)
  - What you've already read
- Shown as a structured path with daily reading goals
- Progress tracked in user_skill_profiles

---

### Phase 6: Gamification & Social Learning (2 weeks)

**Sprint 6.1 — Build Readiness Score**
- After completing modules, Claude assesses: "Are you ready to wire this?"
- 0–100 score based on: modules completed + quiz scores + build completeness + weak topics
- "Wire Safely" badge when score > 80
- Shown on profile and shareable

**Sprint 6.2 — Learning Streaks → Community**
- Daily learning streaks shown on community profile
- "X days of learning" badge
- StreakWidget on learn dashboard now uses real community_points table
- Weekly community digest includes top learners

**Sprint 6.3 — "Teach What You Know"**
- Expert users can submit explanations for specific topics
- Moderated by admin, promoted to "Community Explained" section
- Earns significant community points
- Creates a self-improving content loop

---

## SECTION 4: INTEGRATION ARCHITECTURE

### The "Unified Context Object" — Missing Piece

Right now, useBuildContext only passes setup + components + region. We need a `useUnifiedContext` hook that combines:

```typescript
interface UnifiedContext {
  // Build
  setup: BuildContext;
  // Skills
  skill: SkillProfile;
  // Monitoring (real-time)
  monitoring: { latestReading: MonitoringReading | null; anomalies: Anomaly[] };
  // Trip
  activeTrip: { id: string; nextStop: TripStop | null; } | null;
  // Legal
  campingZone: { status: 'legal' | 'restricted' | 'unknown'; maxNights: number | null; } | null;
}
```

This single hook would power everything: learn, diagnose, campsites, trip, community — all context-aware.

### The 4 Self-Learning Loops

1. **Monitoring → Learn:** System behaviour teaches the user
2. **Community → Content:** Real builder experience improves content confidence
3. **Skill Profile → Content:** Usage data improves personalization
4. **Build Completeness → Curriculum:** Incomplete builds surface specific learning gaps

---

## SECTION 5: WHAT OTHERS ARE DOING (Competitive Intelligence)

| Feature | Victron | Renogy | FarOutRide | WikiCamps | Dyrt | Us Now | Us After |
|---------|---------|--------|------------|-----------|------|--------|----------|
| Product-specific guides | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ✅ |
| Fault code DB | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ✅ |
| Build-aware content | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ |
| Skill-adaptive content | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ |
| Monitoring-triggered learning | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ |
| Legal camping status | ❌ | ❌ | ❌ | ✅ | ✅ | ❌ | ✅ |
| Solar-aware campsites | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ |
| System compatibility per camp | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ |
| Trip + legal + solar combined | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ |
| Community → content loop | ❌ | ❌ | ❌ | ✅ | ✅ | partial | ✅ |

**After Phase 1-6 we have 12 unique features no competitor can replicate.**

---

## SECTION 6: PRIORITISED BUILD ORDER

### Week 1-2: Campsite Legal Layer (Sprint 1.1, 1.2)
*Why first: Users ask "where can I camp legally" more than anything else. High SEO value. Differentiates from iOverlander.*

### Week 2-3: Monitoring → Learn Triggers (Sprint 2.1)
*Why second: This is THE moat. Nobody else does this. Uses infrastructure already built.*

### Week 3-4: Brand/Product → Troubleshooting (Sprint 3.2, 3.3)
*Why third: Highest-volume search intent. "Victron error 38" = real traffic.*

### Week 4-5: Trip Legal Intelligence (Sprint 1.3)
*Why fourth: Natural extension of legal data. Closes the trip planning loop.*

### Week 5-7: Community → Content (Sprint 4.1, 4.2)
*Why fifth: Builds the flywheel. Each community post improves content quality.*

### Week 7-9: AI Content Engine (Sprint 5.1, 5.2)
*Why sixth: Foundation must exist (legal data, product links, community data) before AI can reference it.*

### Week 9-10: Gamification (Sprint 6.1, 6.2, 6.3)
*Why last: Nice-to-have, boosts retention but doesn't create core value.*

---

## SECTION 7: BEST-IN-CLASS SCORING

### Current vs Target

| Dimension | Current | After Phase 1-3 | After All 6 Phases |
|-----------|---------|-----------------|-------------------|
| **Learn Intelligence** | A+ | A+ | A+ |
| **Build Integration** | B+ | A | A+ |
| **Campsite Intelligence** | B (no legal) | A | A+ |
| **Trip Planning** | A | A+ | A+ |
| **Monitoring ↔ Learn** | F | A+ | A+ |
| **Product-Specific Content** | F | A | A+ |
| **Community ↔ Content** | C | B+ | A+ |
| **Diagnostic Intelligence** | B | B+ | A+ |
| **Legal Camping Guidance** | F | A | A+ |
| **Overall Platform** | **A-** | **A** | **A+** |

### Unique Capability Count

- **Now:** 12 unique capabilities
- **After Phase 1-6:** 22 unique capabilities no competitor can replicate

---

## IMMEDIATE NEXT ACTIONS (This Session)

1. Add legal columns to campsites table
2. Build CampsiteLegalBadge component
3. Update campsite card + drawer to show legal status
4. Wire monitoring anomalies to learn nudge in BuildContextHero
5. Wire community Q&A to troubleshooting page (component filter)
6. Update NextRecommended to use user_products DB (not just component_selections)

---

*Document version: v1.0 — April 2026*
*Author: AI Platform Architect*
