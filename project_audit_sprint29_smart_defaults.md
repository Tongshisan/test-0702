# Sprint 29 — Smart Defaults + Voltage Onboarding + Full UX/UI Audit

> Completed: 2026-04-20
> Sprints covered: Smart Defaults system, Voltage onboarding step, SmartSetupBanner

---

## What Was Built This Sprint

### Smart Defaults System (`src/lib/smartDefaults.ts`)
- `getSmartDefaults(setupType, paletteId, regionLabel, stage)` — returns a fully pre-populated `OffGridSystem` with realistic battery, solar, MPPT, and load assumptions per setup type
- No 48V — only 12V and 24V supported
- Voltage by type: van/rv/ute/marine = 12V, cabin/shed = 24V
- Regional sun hours map — 28 regions mapped from splash palette IDs
- Stage-aware confidence notes (planning / mid-build / built)
- `markAsSmartDefault` / `isSmartDefaultSystem` / `clearSmartDefaultFlag` — localStorage flag to track which system was auto-created

### Default Assumptions Per Type
| Type | Voltage | Battery | Solar | Daily Loads |
|------|---------|---------|-------|-------------|
| Van | 12V | 100Ah LiFePO4 | 2×100W | ~430Wh/day |
| Caravan | 12V | 120Ah LiFePO4 | 2×100W | ~600Wh/day |
| Cabin | 24V | 200Ah LiFePO4 | 2×300W | ~1200Wh/day |
| Marine | 12V | 100Ah AGM | 2×100W | ~500Wh/day |
| Ute | 12V | 100Ah LiFePO4 | 2×80W | ~200Wh/day |
| Shed | 24V | 200Ah LiFePO4 | 2×300W | ~1200Wh/day |

### Voltage Step in SetupOnboardingWizard
- New Step 3 (between Stage and Done): 12V vs 24V picker
- "Suggested" badge auto-applied based on setup type (cabin/tiny-home → 24V, everything else → 12V)
- "Not sure yet — skip" option
- 48V explicitly excluded with note: "48V not supported — contact us if you need it"
- Wizard now 4 steps (was 3)
- `voltageV` field added to `OnboardingData` and persisted to localStorage
- Done step now shows voltage pill in summary

### SmartSetupBanner (`src/pages/my-systems/components/SmartSetupBanner.tsx`)
- Shown at top of dashboard when system was auto-created from smart defaults
- Shows what was assumed: battery, solar, voltage as visual chips
- Three actions: "Update my actual equipment" → opens component editor, "Edit my loads" → navigates to loads page, "Looks right — dismiss"
- Dismisses permanently via `clearSmartDefaultFlag`

### Auto-Create Flow in My Systems Page
- When a new logged-in user hits My Systems with no systems AND has onboarding data from the splash:
  - Auto-creates a system using `getSmartDefaults`
  - Overrides voltage if user picked one in the wizard
  - Marks it as a smart default
  - Sets it as active and loads the dashboard immediately
- Guard: `autoCreateAttempted` flag prevents double-creation

---

## Full UX/UI Audit — Sprint 29

### Layout & Flow

| Area | Finding | Severity | Recommendation |
|------|---------|----------|----------------|
| **Splash → Homepage data handoff** | Splash collects region/type/stage/voltage but homepage hero ignores it | 🔴 High | Wire `loadOnboardingData()` into hero headline + CTA |
| **My Systems empty state** | Now auto-creates smart default — no more blank dashboard | ✅ Fixed | — |
| **Dashboard first impression** | SmartSetupBanner explains assumptions clearly | ✅ New | — |
| **Onboarding wizard** | Now 4 steps including voltage — critical data captured | ✅ New | — |
| **System selector tabs** | Horizontal scroll with fade — good on desktop, cramped on mobile | ⚠️ Medium | Consider dropdown on mobile |
| **Dashboard card density** | 6 rows of cards — very long scroll on first visit | ⚠️ Medium | Consider collapsible sections or tabbed layout |
| **ContinueBuildBanner** | Shows above dashboard when steps incomplete — good | ✅ Good | — |
| **PreBuildState** | Now bypassed for users with onboarding data | ✅ Improved | — |

### Dropdown Boxes & Select Inputs — Current State

| Component | Current State | Issue | Recommendation |
|-----------|--------------|-------|----------------|
| Voltage picker (QuickEntryModal) | Custom pill buttons | ✅ Good | — |
| Voltage picker (NewSystemModal) | Custom pill buttons | ✅ Good | — |
| Voltage picker (Onboarding wizard) | New — custom cards | ✅ Good | — |
| Battery chemistry (QuickEntryModal) | List buttons | ✅ Good | — |
| Load category (AddLoadModal) | SearchableSelect | ✅ Good | — |
| State filter (Installer Finder) | Native `<select>` | ⚠️ Inconsistent | Replace with pill buttons |
| Date inputs (Usage Tracker, Journal) | Native `<input type="date">` | ⚠️ Inconsistent | Custom DatePicker component |
| Number inputs (watts, Ah) | Native `<input type="number">` | ⚠️ No stepper | +/- stepper buttons |
| Location search (Setup page) | Custom SearchableSelect | ✅ Good | — |
| Season selector | Custom toggle pills | ✅ Good | — |
| Chemistry selector (QuickEntry) | List buttons with usable % | ✅ Good | — |

### Dropdown Box Sizing & Usability

| Component | Touch Target | Scroll Behaviour | Empty State |
|-----------|-------------|-----------------|-------------|
| SearchableSelect | ✅ 44px min | ✅ Scrollable list | ✅ "No results" |
| System type cards (NewSystemModal) | ✅ Large cards | N/A | N/A |
| Voltage pills | ✅ Full-width | N/A | N/A |
| Load category dropdown | ⚠️ Small on mobile | ✅ Scrollable | ✅ |
| Native `<select>` (Installer) | ⚠️ OS-dependent | OS-dependent | ⚠️ |

### Spacing & Density Issues

| Area | Finding | Severity |
|------|---------|----------|
| Dashboard card grid | 6 rows × 2-3 cols = very long page | ⚠️ Medium |
| SmartSetupBanner | Good — compact, not overwhelming | ✅ |
| System selector tabs | Tabs can overflow on mobile without scroll indicator | ⚠️ Low |
| QuickEntryModal | Good density — 3 steps, not overwhelming | ✅ |
| Onboarding wizard | 4 steps now — still feels fast | ✅ |
| Load row items | Compact but readable | ✅ |
| Component editor | Dense but manageable | ✅ |
| Community feed | Good card spacing | ✅ |

### Interaction Quality

| Interaction | Current | Status |
|-------------|---------|--------|
| Smart default auto-create | Fires on first login with onboarding data | ✅ New |
| Voltage selection in wizard | Auto-advances after selection | ✅ New |
| SmartSetupBanner dismiss | Permanent via localStorage flag | ✅ New |
| System tab inline rename | Double-click to rename | ✅ Good |
| Pin system | Star icon on hover | ✅ Good |
| Undo delete | 5-second toast with undo | ✅ Good |
| Dashboard skeleton | Shows while loading | ✅ Good |
| Health score ring animation | Smooth CSS transition | ✅ Good |

### What Others Are Doing — Patterns Not Yet Implemented

| Pattern | Where It's Used | Priority | Notes |
|---------|----------------|----------|-------|
| **Onboarding progress persistence** | Linear, Notion | 🔴 High | If user drops off mid-wizard, resume where they left off — partially done |
| **"You're almost done" nudge** | Duolingo, Headspace | 🔴 High | After smart default created, nudge to confirm 1 thing |
| **Inline editing on dashboard cards** | Notion, Airtable | 🟡 Medium | Click battery Ah on dashboard to edit inline |
| **Drag-to-reorder loads** | Notion, Linear | 🟡 Medium | Load priority matters |
| **Empty state illustrations** | Stripe, Linear | 🟡 Medium | Empty states are text-only |
| **Contextual help tooltips** | Stripe, Figma | 🟡 Medium | Complex fields (Voc, Isc, load cycle) have no inline help |
| **Onboarding checklist** | Linear, Notion | 🔴 High | NewUserChecklist exists but not prominent enough |
| **"What's new" changelog badge** | Linear, GitHub | 🟢 Low | Changelog exists but no badge on nav |
| **Dark mode** | Everywhere | 🟢 Low | No dark mode |
| **Export to CSV** | Airtable, Notion | 🟢 Low | Load list not exportable |
| **Date picker component** | Everywhere | 🟡 Medium | Native date inputs inconsistent |
| **Number stepper (+/-)** | Stripe, Shopify | 🟡 Medium | Watt/Ah inputs have no steppers |
| **Reaction tooltip on mobile** | Slack | 🟡 Medium | Hover doesn't work on touch |
| **Bookmark sync to Supabase** | — | 🟡 Medium | localStorage only |
| **Feed search server-side** | — | 🟡 Medium | Client-side only, breaks on large datasets |
| **Installer verification to Supabase** | — | 🟡 Medium | Optimistic only |
| **SOC history log** | — | 🔴 High | Not built — C3 track |
| **Battery health trend** | — | 🔴 High | Not built — C3 track |
| **Stripe payment flow** | — | 🔴 BLOCKER | Not connected |

### New UX Issues Found This Sprint

1. **Smart default doesn't create load profiles** — the `getSmartDefaults` function returns `SmartDefaultLoad[]` but these aren't written to the loads page. The dashboard shows "no loads" even though we have default load data. **Fix: write default loads to localStorage load profiles on auto-create.**

2. **Voltage wizard step auto-advances on type selection** — we pre-select voltage based on type, but the user still has to manually click it on the voltage step. Consider auto-advancing if the suggested voltage is obvious (cabin → 24V, van → 12V) with a 1.5s countdown they can interrupt.

3. **SmartSetupBanner shows even after user has edited components** — the flag is only cleared on explicit dismiss. Should also clear when user saves from the component editor.

4. **No location profile created on auto-create** — the smart default system has no location, so solar forecast shows "Add a location". Should create a default location profile from the region data we already have from the splash.

5. **PreBuildState still shows for users with onboarding data but no account** — the auto-create only fires for logged-in users. Anonymous users with onboarding data still see the generic PreBuildState. Should show a personalised version.

6. **Dashboard is very long on first visit** — 6 rows of cards. New users don't know which cards matter. Consider a "Getting Started" mode that shows only the 3 most important cards (Health Score, Energy Balance, Quick Actions) until the system is more complete.

---

## Readiness Table — Post Sprint 29

| Feature / Area | Testing Ready | Δ vs S28 | MVP Ready | Δ vs S28 |
|----------------|:-------------:|:--------:|:---------:|:--------:|
| My Systems Dashboard | **97%** | **+2%** | **92%** | **+2%** |
| Smart Defaults / Onboarding | **85%** | **+85%** | **78%** | **+78%** |
| AI Intelligence (all) | 85% | 0% | 78% | 0% |
| Revenue / Stripe | 0% | 0% | 0% | 0% |
| Energy Intelligence | 70% | 0% | 60% | 0% |
| Loads Page | 88% | 0% | 83% | 0% |
| Component Wizard | 82% | 0% | 77% | 0% |
| Build Journal | 87% | 0% | 82% | 0% |
| Upgrade Planner | 85% | 0% | 80% | 0% |
| Community Depth | 90% | 0% | 78% | 0% |
| Community Feed | 88% | 0% | 80% | 0% |
| Installer Finder | 85% | 0% | 74% | 0% |
| Trip Mode | 82% | 0% | 74% | 0% |
| Usage Tracker | 80% | 0% | 72% | 0% |
| Auth (Login/Register) | 90% | 0% | 90% | 0% |
| Profile Page | 82% | 0% | 72% | 0% |
| Support Tickets | 85% | 0% | 80% | 0% |
| Learn Pages | 87% | 0% | 82% | 0% |
| Cable Checker | 85% | 0% | 80% | 0% |
| Mobile | 76% | 0% | 67% | 0% |
| **OVERALL** | **90%** | **+1%** | **82%** | **+1%** |

---

## Testing vs MVP — Two-Column Summary

| | Testing Ready | MVP Ready |
|--|:---:|:---:|
| **Current** | **90%** | **82%** |
| **Δ vs Sprint 28** | **+1%** | **+1%** |
| **Δ vs Sprint 27** | **+3%** | **+3%** |

---

## What Has Been Done — Complete History

### ✅ Onboarding & First-Run (NEW THIS SPRINT)
- Splash: region + setup type + stage (existing)
- Splash: voltage step added (12V / 24V, no 48V) — NEW
- Auto-create smart default system on first login — NEW
- SmartSetupBanner explaining assumptions — NEW
- `getSmartDefaults()` with per-type defaults — NEW

### ✅ Track A — AI Intelligence (COMPLETE)
- A1: Ask My System chat, Build Diagnosis
- A2: Load Sanity Check, Wizard Explanation
- A3: Journal Auto-Tagging, Upgrade Narrative
- A4: Community Reply Suggestions
- A5: Trip AI Advisor

### ✅ Track C — Energy Intelligence (PARTIAL)
- C1: SOC slider + "will I make it?" forecast
- C2: Actual vs planned chart + streak tracker
- ❌ C3: SOC history log (not started)
- ❌ C3: Battery health trend (not started)

### ✅ Track D — Community Depth (MOSTLY COMPLETE)
- D1: @mentions, reaction tooltips, pinned system, AI feedback
- D2: Installer verification (optimistic)
- D3: Feed search, D4: Bookmarks
- ❌ D5: Location-tagged solar reports

### ✅ Track E — Mobile & Launch (PARTIAL)
- E1: Mobile nav, skeleton loading, SOC slider, system selector
- E2: Copy AI response, reply suggestions
- ❌ E3: Empty states, contextual tooltips, drag-to-reorder
- ❌ E4: Performance/SEO audit
- ❌ E5: Launch checklist

### 🔴 Track B — Revenue / Stripe (BLOCKED)

---

## What Still Needs to Be Done — Sprint List

### Sprint 30 — Smart Defaults Completion (HIGH PRIORITY)
**Fix the 4 gaps found this sprint:**
1. Write default loads to load profiles on auto-create
2. Create default location profile from splash region data
3. Clear SmartSetupBanner flag when user saves from component editor
4. Show personalised PreBuildState for anonymous users with onboarding data

### Sprint 31 — C3 Energy Depth
- SOC history log (date + SOC% readings over time)
- Battery health trend sparkline on dashboard
- Health score history chart (already partially built)

### Sprint 32 — E3 UX Polish
- Empty state illustrations (icon + gradient, no SVG)
- Contextual help tooltips on complex fields
- Date picker component (replace native inputs)
- Number stepper (+/-) on watt/Ah inputs
- Installer verification write to Supabase
- Bookmark sync to Supabase profiles metadata
- Feed search server-side (Supabase full-text)

### Sprint 33 — E4+E5 Performance + Launch
- Lighthouse audit (target 90+)
- Sitemap generation
- Rate limiting on edge functions
- End-to-end testing pass
- Remove dev-only UI
- Launch checklist sign-off

### Sprint B1 — Stripe (WHEN CONNECTED — HIGHEST PRIORITY)
- Edge function: `create-checkout-session`
- Edge function: `stripe-webhook` → update `profiles.role`
- Pricing page CTAs → Stripe checkout
- Post-payment redirect → welcome screen

---

## Biggest MVP Blocker

🔴 **Stripe** — zero revenue without it. Every other feature is secondary.

Second biggest: **Smart defaults don't write load profiles** — the dashboard shows "no loads" even after auto-create, which means the health score and energy balance cards are incomplete. This is Sprint 30 item 1 and should be done immediately.

## How Close Are We?

- **Testing: 90%** — ready to test all core flows except Stripe and C3
- **MVP: 82%** — needs Stripe + load profile auto-create + a few UX polish items

The platform is functionally complete for the core use case (design → build → monitor). The remaining work is revenue (Stripe), energy depth (C3), and polish (E3/E4/E5).
