# Lobby + Rig Hub Recommendations & Build Plan

## Executive Summary

`/dashboard` is dead. The home page (`/`) IS the dashboard. The rig hub (`/rigs/:id`) is the deep-dive rig management page. Every feature must live in exactly one of these two places — never both.

---

## The New Mental Model: Two Pages, Clear Purposes

| Page | Mental Frame | Analogy |
|------|-------------|---------|
| **Home `/`** | "What's happening TODAY and what's NEXT?" | Your morning newspaper + command center |
| **Rig Hub `/rigs/:id`** | "What's IN this rig and is it READY?" | Opening the hood of your car |

Everything else (Trip Planner, Community, Learn Hub) is a **dedicated tool page** — not a tab, not a dashboard section.

---

## Current State: What's Where

### Home Page (`/`) — The Lobby

**Hero (above fold):**
- SOC gauge with sparkline trend
- Solar Now (condition-adjusted watts)
- Net Daily energy balance
- Remaining battery Ah
- Location + sun hours
- Daily Energy Balance bar chart
- Build readiness ring ("1 thing to sort")
- "Check in with Watt" CTA
- Quick actions grid (Watt Architect, Component Wizard, Trip Mode, Community, Learn Hub)
- Rig selector with preview mode
- Morning Briefing (AI)

**Below fold (CompanionHome + StageAwareHomeBody):**
- HeroMoment — priority-based "one thing that matters most"
- CompanionStrip — 8 quick tool links (includes "My Dashboard" → DEAD LINK)
- ActivityCompanion — recent journal entries, community posts, trips
- CommunityCompanion — builders like you
- LearningCompanion — Electrical 101 progress + next chapter
- WhatsNewStrip — platform updates
- CommunityEngagementSection — recent questions + similar builds
- LoggedInCta — "Open My Dashboard" → DEAD LINK

### Rig Hub (`/rigs/:id`) — The Rig's Source of Truth

**Overview tab:**
- RigIdentityHeader — name, type, voltage, health score badge
- RigHubDashboard — health score ring, 4 lens cards, gaps list, installed components, still-to-add, location line, system snapshot, monitoring nudge, Watt prompts

**Context tab:**
- RigContextTab — location profiles (CRUD), sun hours, autonomy targets

**Loads tab:**
- RigLoadsTab — DC + AC load management for THIS rig

**Components tab:**
- SystemDiagramPreview — visual system diagram
- BuildCategoryCards — generation, storage, conversion, distribution, safety, automation
- ProductIntakeDrawer — add components
- Empty state with "Add Battery" + "Component Wizard"

**Readiness tab:**
- Same as Overview tab's RigHubDashboard (duplicated!)

**Tasks tab:**
- RigHubTasks — task templates with auto-complete

**Journal tab:**
- BuildTab — build guide progress (5 phases) + recent journal entries

**Photos tab:**
- RigHubPhotos — build documentation gallery

### Dashboard (`/dashboard`) — DEAD BUT STILL LINKED

**Tabs:** Today / Build / Live / Travel / Community

**Today tab:** TodayView — full energy status card, alerts, next action, proactive Watt, power flow diagram, historical charts
**Build tab:** BuildItTab — setup checklist for new users, build guide widget
**Live tab:** LiveWithItTab — streak tracker, check-in history, energy balance mini, monitoring CTA
**Travel tab:** TravelWithItTab — campsite scores, saved campsites, trip templates
**Community tab:** CommunityWithItTab — Q&A, builds, reputation

**Sidebar:** Build selector, BuildersLikeYou, ConvoyTripCard, BuildReadinessCard

---

## The Problem: Three Competing Dashboards

1. **Home page hero** shows SOC, solar, energy balance, readiness ring, quick actions
2. **Dashboard Today tab** shows SOC, energy status, alerts, power flow, charts
3. **Rig Hub Readiness tab** shows health score, system snapshot, energy stats

**The navigation is pointing users away from the better experience.** "My Dashboard" links in the home page go to `/dashboard`, which is worse than the home page itself.

---

## Recommendation 1: Kill `/dashboard` Completely (P0 — This Week)

### Actions:
1. **Add redirect in router:** `/dashboard` → `/` for all users
2. **Fix "My Dashboard" links:**
   - `LoggedInHero` quick actions grid — change "My Dashboard" → "My Rigs" (`/rigs`)
   - `BuildQuickLinks` in `LoggedInHomeBody` — change "My Dashboard" → "My Rigs"
   - `CompanionHome.CompanionStrip` — change "My Dashboard" → "My Rigs"
   - `StageAwareHomeBody.LoggedInCta` — change "Open My Dashboard" → "Open My Rigs"
   - `ActiveBuilderHomeBody.LoggedInCta` — change "Open My Dashboard" → "Open My Rigs"
3. **Remove Dashboard page from router** (or keep as redirect-only)
4. **Delete or archive** `src/pages/dashboard/` directory

### What happens to Dashboard's valuable content?

| Dashboard Feature | Migrates To | How |
|-------------------|-------------|-----|
| TodayView energy status | **Home hero** (already there) | Merge week comparison + proactive Watt into hero |
| TodayView alerts | **Home hero** | Add alert pills below energy stats |
| TodayView power flow diagram | **Home below-fold** | Add as collapsible section |
| TodayView historical charts | **Home below-fold** | Add 7-day energy chart |
| BuildItTab setup checklist | **Home (new users only)** | One-time onboarding modal, not permanent section |
| BuildItTab build guide widget | **Rig Hub Journal tab** | Already there in BuildTab |
| LiveWithItTab streak tracker | **Home below-fold** | Add "Your Streak" card |
| LiveWithItTab check-in history | **Home below-fold** | Add "Recent Check-ins" mini list |
| LiveWithItTab monitoring CTA | **Home hero** | Add "Connect Monitoring" pill when not connected |
| TravelWithItTab campsite scores | **Trip Planner page** | Already a dedicated page |
| TravelWithItTab saved campsites | **My Campsites page** | Already a dedicated page |
| CommunityWithItTab Q&A | **Community Hub page** | Already a dedicated page |
| Sidebar BuildersLikeYou | **Home below-fold** | Add to CompanionHome |
| Sidebar ConvoyTripCard | **Home below-fold** | Add to CompanionHome |
| Sidebar BuildReadinessCard | **Rig Hub Readiness tab** | Already there |

---

## Recommendation 2: Consolidate Home Page Below-Fold (P0 — This Week)

The home page currently has **three competing below-fold implementations:**
1. `CompanionHome` — used when `LoggedInBodyRouter` returns `<CompanionHome />`
2. `StageAwareHomeBody` — stage-specific content
3. `LoggedInHomeBody` — generic logged-in content

**The `home/page.tsx` currently does:**
```tsx
{user ? <LoggedInBodyRouter /> : <guest marketing>}
```

And `LoggedInBodyRouter` returns `<CompanionHome />`.

But `StageAwareHomeBody` and `LoggedInHomeBody` exist and are imported but not used!

### Actions:
1. **Pick ONE below-fold implementation** — `CompanionHome` is the best (contextual, adaptive, persona-driven)
2. **Merge missing pieces from StageAwareHomeBody into CompanionHome:**
   - NewUserBody's "What you'll unlock" tool preview → add to CompanionHome for new users
   - EarlyBuilderBody's build checklist → add as HeroMoment variant
   - ActiveBuilderBody's PowerFlowDiagramV2 + SystemCharts → add as collapsible section
   - LivingUserBody's upcoming trips + live monitoring → add to HeroMoment
3. **Delete `LoggedInHomeBody` and `ActiveBuilderHomeBody`** — they're redundant with CompanionHome
4. **Keep `StageAwareHomeBody` as the stage-router** but have it render `CompanionHome` with stage-specific props

### The Consolidated Home Page Structure:

```
Home /
├── Navbar
├── UnifiedRigShell (compact) — rig switcher bar
├── LoggedInHero — SOC, solar, energy, check-in, quick actions, morning briefing
├── HeroMoment — ONE priority card (urgent trip / health crisis / build milestone / casual)
├── CompanionStrip — 8 tool quick links
├── ActivityCompanion — recent actions (journal, posts, trips)
├── CommunityCompanion — builders like you
├── LearningCompanion — Electrical 101 progress
├── WhatsNewStrip — platform updates
├── (collapsible) Energy Deep Dive — power flow diagram + 7-day charts
├── (collapsible) Streak & Check-ins — gamification
├── LoggedInCta — "Open My Rigs" / "Plan a Trip"
└── Footer
```

---

## Recommendation 3: Deduplicate Rig Hub (P0 — This Week)

### Problem: Readiness tab duplicates Overview tab

The `RigHubDashboard` component is rendered in BOTH:
- Overview tab (as the main content)
- Readiness tab (as the main content)

**Fix:**
1. **Overview tab** — Keep RigIdentityHeader + ADD a "Next Best Action" widget (see Recommendation 4). Remove RigHubDashboard from Overview.
2. **Readiness tab** — Keep RigHubDashboard as the ONLY place for deep health analysis.
3. **Remove energy snapshot duplication** — The system snapshot in RigHubDashboard shows generation/demand stats. These should pull from the latest home page check-in, not recalculate. Add a "Last check-in: 78% SOC this morning. [View full energy report →]" link to home page.

---

## Recommendation 4: Add Next Best Action to Rig Hub Overview (P1 — Week 2)

### The Problem:
A new user creates a rig. They land on `/rigs/:id` Overview tab. They see:
- Rig name
- Health score (probably low or empty)
- Some stats

They don't know what to click next.

### The Fix:
A single, dynamic "Next Best Action" card that reads the rig's state:

| Rig State | Next Best Action | CTA |
|-----------|-----------------|-----|
| No loads + no components | "Start by telling us what you want to power" | → Loads tab |
| Loads added, no components | "Now let's size your battery and solar" | → Component Wizard |
| Components added, no location | "Add where you camp for solar forecasts" | → Context tab |
| Location added, no monitoring | "Connect monitoring to track real-time stats" | → Monitoring |
| Everything looks good | "Plan your first trip" | → Trip Planner |
| Health score < 50 | "Your system has critical issues — fix them before buying" | → Readiness tab |

**Lives in:** Rig Hub Overview tab (replaces the duplicated RigHubDashboard)

---

## Recommendation 5: Migrate Dashboard Sidebar Widgets to Home (P1 — Week 2)

### BuildersLikeYou
- **Current:** Dashboard sidebar
- **New home:** Home below-fold, after CommunityCompanion
- **Why:** Community matching is a discovery feature, not a rig management feature

### ConvoyTripCard
- **Current:** Dashboard sidebar
- **New home:** Home below-fold, conditional on having trips planned
- **Why:** "Builders near you" is a daily briefing item, not rig-specific

---

## Recommendation 6: Rig Hub Deepening (P1 — Week 2-3)

### 6a. SystemBirthCertificate in Journal Tab
- The `SystemBirthCertificate` component exists but isn't wired into the build flow
- When user marks "First Power On" in Build Guide, auto-generate and save to journal
- Show certificate in Journal tab as a milestone

### 6b. Rig-Type-Specific Task Templates
- `RigHubTasks` uses generic tasks
- Expand `taskTemplates.ts` with van, cabin, boat, RV templates
- Auto-complete based on logged components

### 6c. "First Power" Commissioning
- Add a "Commissioning" phase to BuildTab
- When 100% complete, show celebration burst + certificate generation
- Auto-prompt to connect monitoring

---

## Recommendation 7: Seasonal Profile Switching (P2 — Week 3)

- **Current:** Single location profile per rig
- **Problem:** Winter vs summer completely changes solar math
- **Fix:** Add "Summer Mode" / "Winter Mode" toggle to Rig Hub Context tab
- Two location profiles per rig: "Summer Camping" and "Winter Camping"
- Health score, trip viability, solar forecasts adapt automatically
- Show seasonal comparison in Rig Hub Readiness tab

---

## Recommendation 8: Maintenance Reminders (P2 — Week 3)

- **Current:** `usePredictiveAlerts` exists but isn't wired into daily experience
- **New:** Add "Maintenance" section to Home HeroMoment
- Auto-generated reminders based on component install dates:
  - AGM battery: "18 months old — capacity may be down 20%. Test it."
  - LiFePO4: "2 years old — check BMS firmware."
  - Solar panels: "3 years old — clean panels, check MC4 connectors."
  - Inverter: "Annual inspection due — check torques, fans."

---

## Recommendation 9: Audit Existing Rig Flow (P2 — Week 4)

- **Problem:** Users who bought a van with solar already installed have no reverse-engineering flow
- **Fix:** New "Audit Existing Rig" flow accessible from Rig Hub Overview:
  1. User selects "I bought a van with solar already"
  2. Uploads photos of battery, panels, charge controller, inverter
  3. Claude Vision (`analyze-product-submission`) identifies each component
  4. Fuzzy-matches against `products` database
  5. Auto-populates rig with confidence scores
  6. User reviews + confirms

---

## Recommendation 10: Auto-Generated Shopping List (P2 — Week 4)

- **Problem:** User completes Component Wizard. Has full system spec. No "buy this" button.
- **Fix:** "Generate Shopping List" in Component Wizard results + Rig Hub Components tab
- Structured BOM with:
  - Component specs + estimated price range
  - Affiliate links to retailers
  - Price comparison
  - PDF/CSV export

---

## The 4-Week Build Plan

| Week | Focus | Deliverables |
|------|-------|--------------|
| **Week 1** | Kill Dashboard + Fix Nav | `/dashboard` redirect, fix all "My Dashboard" links, remove from quick actions, deduplicate Rig Hub Overview/Readiness |
| **Week 2** | Home Consolidation | Merge CompanionHome + StageAwareHomeBody, add Energy Deep Dive collapsible, add Streak section, migrate BuildersLikeYou + Convoy |
| **Week 3** | Rig Hub Deepening | NextBestAction widget, SystemBirthCertificate wired, rig-type task templates, seasonal profile switching |
| **Week 4** | Advanced Features | Maintenance reminders, Audit Existing Rig flow, Shopping List generator, final data fidelity pass |

---

## What NOT To Build (Yet)

- **Native mobile app** — PWA is sufficient
- **Marine/cabin verticals** — Vanlife is 80% of users, nail it first
- **Installer marketplace** — Need more builder density
- **Insurance integration** — Regulatory complexity, defer
- **Home Assistant integration** — Power user feature, small audience
- **Keep `/dashboard` as a hidden page** — No. Kill it completely.

---

## Navigation Fix Checklist

| Location | Current Link | New Link |
|----------|-------------|----------|
| LoggedInHero quick actions | `/dashboard` | `/rigs` |
| BuildQuickLinks (LoggedInHomeBody) | `/dashboard` | `/rigs` |
| CompanionStrip | `/dashboard` | `/rigs` |
| StageAwareHomeBody CTA | `/dashboard` | `/rigs` |
| ActiveBuilderHomeBody CTA | `/dashboard` | `/rigs` |
| Navbar (if any) | `/dashboard` | `/` |
| ActivityCompanion "View all" | `/dashboard` | `/` |

---

## The Revised 11/10 Moment (Home Page)

> **"Good morning, Mike. Your Sprinter is at 78% SOC. Solar forecast today is 6.2kWh — fully charged by 2pm. Your AGM battery is 18 months old today — consider a capacity test this weekend. Your planned trip to Karijini has 94% solar coverage in summer mode, but drops to 71% in winter — want to see winter recommendations? Also, 3 builders with 24V Sprinters are camping near you this weekend. Want to connect?"**

This is the home page. One glance. Everything that matters today.

---

## The Revised Rig Hub Moment

> **"Your Sprinter build is at 82% readiness. 2 critical issues: your inverter is undersized for peak load (2,400W peak vs 2,000W inverter), and you haven't added a location for solar forecasting. Fix these and you'll be trip-ready. Your next best action: add your camping locations in the Context tab."**

This is the rig hub. Deep. Specific. Actionable.

---

*Document version: 2026-04-27*
*Status: Ready for implementation*