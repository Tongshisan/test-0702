# Trip Planner + 9 Core Pages — Continuity Sprint Plan
## Full-Site Design & Structural Unification

**Status:** Planning Complete | **Scope:** 10 Pages | **Est. Duration:** 6 weeks (parallelizable to 4 with 2 devs)
**Supersedes:** THEME_UNIFICATION_BUILD_PLAN.md (scoped subset) | **Written:** 2026-05-30

---

## Executive Summary

The deep review identified **two root problems** that make the site feel like "different products stitched together":

1. **Color anarchy** — Sky blue (`#0ea5e9`, `#38bdf8`) appears on 6 pages and has zero relation to the earthy ochre-green palette. Campsites uses a dark green hero found nowhere else. Hardcoded greys (`#f0ece4`, `#e8e3da`, `#9a9a8a`) bypass the theme system entirely.

2. **Structural balkanization** — Hub pages (Rig Hub, Travel Hub, Community Hub) use `HubShell` with hero + sticky tabs + sidebar. Tool pages (Campsites, Loads, Build Guide, Community Rigs) use `PageShell` with no sidebar, no hero, and custom filter bars. A user clicking from Travel Hub to Campsites experiences **product identity whiplash**.

**This plan fixes both.** The Rig Hub is the gold standard — everything else gets pulled into that family.

---

## The 10 Pages in Scope

| # | Page | Current Grade | Target Grade | Primary Problem |
|---|------|:-------------:|:------------:|-----------------|
| 1 | **Campsites** | C | A | Dark green hero, sky blue, no sidebar, filter wall |
| 2 | **Loads** (Watt Architect) | C+ | A- | No sidebar, no hero, pill tabs, grey bar |
| 3 | **Trip Planner** | B | A- | Info density, sidebar confusion, AI card too loud |
| 4 | **Build Guide** | B+ | A- | Phase colors hardcoded, no sticky tabs, no sidebar |
| 5 | **Travel Hub** | B+ | A- | 6 tabs too many, sidebar always shows "New Trip" |
| 6 | **Community Rigs** | B+ | A- | Filter bar = hero, amber compare toggle |
| 7 | **Features** | B+ | A- | Minor: intent button colors, fine otherwise |
| 8 | **Home** | A- | A | Logged-in vs logged-out split personality |
| 9 | **Rig Hub** | A | A | Already gold standard — minor smart tips fix |
| 10 | **Trip Mode** | B+ | A- | Needs audit after planner fixes |

---

## Phase 1: Color Continuity (Week 1)
**Goal:** Remove every visual element that breaks the palette. The user should not be able to find a single sky blue hex or dark green gradient on any of these 10 pages.

### Sprint 1.1: Kill the Sky Blue (2 days)
**Target:** All instances of `#0ea5e9`, `#38bdf8`, `rgba(56,189,248,...)`, `#0891b2`

**Files & Changes:**

| File | Current | Replacement | Notes |
|------|---------|-------------|-------|
| `src/pages/campsites/page.tsx` | `"Near Me"` button bg `#0ea5e9` | `var(--color-info)` or `var(--color-travel)` | Button should use theme |
| `src/pages/campsites/page.tsx` | Map view badge `#38bdf8` | `var(--color-info)` | Badge color |
| `src/pages/campsites/page.tsx` | Submit dump point button `#0ea5e9` | `var(--color-travel)` | CTA consistency |
| `src/pages/campsites/page.tsx` | Water badges `#38bdf8` | `var(--color-cool)` or `var(--color-info)` | Water = cool tone |
| `src/pages/campsites/page.tsx` | Legal drawer text `#38bdf8` | `var(--color-info)` | Drawer link color |
| `src/pages/campsites/components/LegalStatusBadge.tsx` | Badge bg `#0ea5e9` | `var(--color-info)` | Status badge |
| `src/pages/loads/page.tsx` | Help content `#38bdf8` in `LOADS_HELP` | `var(--color-info)` | Inline help color |
| `src/pages/features/page.tsx` | "Learn the basics" intent button `#0ea5e9` | `var(--color-learn)` | Learn = learn theme |
| `src/pages/build-guide/page.tsx` | Marine tip `rgba(56,189,248,0.12)` | `var(--color-info-10)` | Info tint |
| `src/pages/build-guide/page.tsx` | Marine tip `#0891b2` | `var(--color-info)` | Close cousin of sky blue |
| `src/pages/trip-planner/page.tsx` | Weather refresh banner `rgba(56,189,248,0.06)` | `var(--color-info-10)` | Weather banner |
| `src/pages/trip-planner/page.tsx` | "Show Map" toggle active `#0ea5e9` | `var(--color-travel)` | Map toggle |
| `src/pages/trip-planner/components/TripAwareBriefing.tsx` | Rain badge `rgba(56,189,248,0.08)` | `var(--color-info-10)` | Rain indicator |
| `src/pages/trip-planner/components/TripWeatherAlerts.tsx` | Rain icon `#38bdf8` | `var(--color-info)` | Weather icon |

**Definition of Done:**
- `grep -r "#0ea5e9\|#38bdf8\|#0891b2\|rgba(56,189,248" src/pages/campsites src/pages/loads src/pages/features src/pages/build-guide src/pages/trip-planner` returns ZERO results
- All replacements use `var(--color-info)` or `var(--color-travel)` or `var(--color-cool)`
- No visual regression on any of the 5 pages

---

### Sprint 1.2: Fix Hardcoded Tailwind Colors (2 days)
**Target:** All `#22c55e`, `#f97316`, `#eab308`, `#f43f5e`, `#16a34a`, `#d97706`, `#ef4444`, `#c2410c` used as UI surface/accent colors

**Files & Changes:**

| File | Current | Replacement |
|------|---------|-------------|
| `src/pages/campsites/page.tsx` | `TYPE_META` colors `#22c55e`, `#f97316`, `#16a34a`, `#eab308`, `#94a3b8` | `var(--color-success)`, `var(--color-build)`, `var(--color-success)`, `var(--color-warning)`, `var(--color-ink-faint)` |
| `src/pages/campsites/components/SolarSparkline.tsx` | Solar score `#22c55e` | `var(--color-success)` |
| `src/pages/campsites/page.tsx` | "Add to Trip" button `#f97316` + `rgba(249,115,22,0.08)` | `var(--color-travel)` + `var(--color-travel-10)` |
| `src/pages/campsites/page.tsx` | Detail drawer bg `#faf8f4`, border `#e8e3da`, text `#9a9a8a`, `#c0c8c2`, `#7a8a7c` | `var(--color-surface)`, `var(--color-border)`, `var(--color-ink-faint)`, `var(--color-ink-muted)`, `var(--color-ink-muted)` |
| `src/pages/build-guide/page.tsx` | Phase tabs `#6b7c6e`, `#c2410c`, `#d97706`, `#16a34a`, `#0891b2` | Phase colors should use theme: Prep→`var(--color-ink-muted)`, Mount→`var(--color-build)`, Wire→`var(--color-warning)`, Test→`var(--color-success)`, Commission→`var(--color-info)` |
| `src/pages/build-guide/page.tsx` | Progress bar bg `#f0ece4` | `var(--color-surface-muted)` |
| `src/pages/build-guide/page.tsx` | Wiring diagram section `#ffffff`, `#e0dbd0`, `#1c2b1e`, `#a0a89e` | `var(--color-card)`, `var(--color-border)`, `var(--color-ink)`, `var(--color-ink-muted)` |
| `src/pages/build-guide/page.tsx` | Pre-energization checklist `#faf8f4`, `#d0c9bc` | `var(--color-surface)`, `var(--color-border)` |
| `src/pages/community-rigs/page.tsx` | Compare toggle `#fbbf24`, `#92400e`, `#fef3c7` (amber) | `var(--color-warning)` + `var(--color-warning-10)` |
| `src/pages/community-rigs/page.tsx` | Preview badge `bg-amber-100 text-amber-800` | `var(--color-warning-10)` + `var(--color-warning)` |
| `src/pages/community-rigs/page.tsx` | `meta.color` from `SYSTEM_TYPE_META` | Already uses theme colors — VERIFY no hardcoded overrides |
| `src/pages/features/page.tsx` | Intent buttons `#f97316`, `#e8a020`, `#1a5a3a`, `#ef4444` | `var(--color-build)`, `var(--color-warning)`, `var(--color-success)`, `var(--color-danger)` |
| `src/pages/loads/page.tsx` | `color` default `#5a7a5a` | `var(--color-build)` or `var(--color-ink-muted)` |
| `src/pages/loads/page.tsx` | Tab bar bg `#faf8f4`, border `#e8e3da` | `var(--color-surface)`, `var(--color-border)` |
| `src/pages/loads/page.tsx` | Secondary text `#f0ece4`, `#e0dbd0`, `#1c2b1e`, `#6b7c6e`, `#a0b0a4` | `var(--color-surface-muted)`, `var(--color-border)`, `var(--color-ink)`, `var(--color-ink-muted)`, `var(--color-ink-muted)` |
| `src/pages/trip-planner/page.tsx` | Empty state borders `#e8e3da` | `var(--color-border-light)` |
| `src/pages/trip-planner/page.tsx` | Empty state text `#9a9a8a`, `#c0c8c2` | `var(--color-ink-faint)`, `var(--color-ink-muted)` |
| `src/pages/trip-planner/page.tsx` | `color-mix(..., white)` | `color-mix(..., var(--color-card))` |
| `src/pages/travel-hub/page.tsx` | `coverageColor` function | Already uses `var(--color-success/connect/warning/danger)` — VERIFY no overrides |

**Definition of Done:**
- `grep -r "#22c55e\|#f97316\|#eab308\|#f43f5e\|#16a34a\|#d97706\|#ef4444\|#c2410c" src/pages/campsites src/pages/build-guide src/pages/community-rigs src/pages/features src/pages/loads src/pages/trip-planner` returns only legitimate state-color usage (emerald for success, etc.) in non-UI-surface contexts
- All UI surfaces use CSS vars
- No visual regression

---

### Sprint 1.3: Campsites Hero — The Big One (1 day)
**Target:** Remove the dark green gradient and replace with HubShell pattern

**Current:** `linear-gradient(135deg, #1c2b1e, #2d4a32)` — the only dark gradient hero on the entire site.

**Change:**
1. Wrap `CampsitesPage` in `HubShell` with `hubColor="var(--color-travel)"` or `hubColor="var(--color-connect)"`
2. Add a hero with stats: campsite count, regions covered, average solar score
3. Move the 8-filter wall into the sidebar or collapse into a "Filters" button
4. Remove the dark green gradient entirely

**Files:** `src/pages/campsites/page.tsx`

**Definition of Done:**
- Campsites page renders inside `HubShell`
- Hero uses `var(--color-travel)` or `var(--color-connect)` gradient
- No dark green gradient anywhere
- `hideFooter` on `HubShell` since the page is dense

---

## Phase 2: Structural Unification (Week 2)
**Goal:** Every tool page gets the same hero + tab bar + sidebar architecture as the hub pages. The `PageShell` vs `HubShell` divide is eliminated.

### Sprint 2.1: Create `ToolShell` Component (1 day)
**Target:** A standardized wrapper for dense tool pages that gives them the HubShell architecture without the full footer.

**New file:** `src/components/feature/ToolShell.tsx`

**Props:**
```typescript
interface ToolShellProps {
  hubColor: string;           // "var(--color-build)" etc
  hubTheme: string;           // "build" | "travel" | "connect"
  title: string;
  subtitle: string;
  badge?: string;
  stats: { icon: string; value: string; label: string }[];
  tabs: { id: string; label: string; icon?: string }[];
  activeTab: string;
  onTabChange: (tab: string) => void;
  sidebar?: React.ReactNode;
  children: React.ReactNode;
  hideHero?: boolean;
  fullWidthHeader?: React.ReactNode;
}
```

**Behavior:**
- Uses `HubShell` internally but with `hideFooter={true}` and `hideContextBar={true}`
- Hero generated from `hubColor` via `heroStyle.ts`
- Sticky underline tab bar (same as HubShell)
- Right sidebar slot (optional)
- No `IntentBreadcrumb` — too noisy for tool pages

**Definition of Done:**
- Component created and exported
- Used in at least one page as proof of concept
- Build passes

---

### Sprint 2.2: Campsites → ToolShell (2 days)
**Target:** Migrate Campsites to `ToolShell` with full sidebar

**Files:** `src/pages/campsites/page.tsx`, `src/pages/campsites/components/*`

**Changes:**
1. Wrap `CampsitesPage` in `ToolShell`:
   - `hubColor="var(--color-travel)"`
   - `hubTheme="travel"`
   - Title: "Campsites" → Subtitle: "Find, score, and save campsites with solar data"
   - Stats: total campsites, regions, average PSH, saved by community
   - Tabs: "List" / "Map" / "Saved" (sticky underline style)
2. Add sidebar:
   - `BuildContextWidget` (active rig context)
   - `QuickActionsWidget` (Plan Trip, Quick Check, Share)
   - `InfoTipsWidget` (2-3 tips about campsite scoring)
3. Filter bar: Move from 8 dropdowns to 4 + search + "More filters" button
   - Primary: Type, Location, Solar Score, Amenities
   - Secondary: Access, Water, Signal, Seasonal
4. Move "Saved" view from a tab to a sidebar panel

**Definition of Done:**
- Campsites renders in `ToolShell`
- Sidebar visible with rig context + quick actions
- Filter bar is 4 primary filters + expandable secondary
- Tabs: List/Map/Saved with sticky underline style
- Build passes
- No visual regression on mobile

---

### Sprint 2.3: Loads → ToolShell (2 days)
**Target:** Migrate Loads (Watt Architect) to `ToolShell` with sidebar

**Files:** `src/pages/loads/page.tsx`, `src/pages/loads/components/LoadsContextBar.tsx`, `src/pages/loads/components/LoadsSidebar.tsx`

**Changes:**
1. Wrap `LoadsPage` in `ToolShell`:
   - `hubColor="var(--color-build)"`
   - `hubTheme="build"`
   - Title: "Watt Architect" → Subtitle: "Size your daily energy needs"
   - Stats: total loads, daily Wh, peak draw, autonomy estimate
   - Tabs: "Library" / "Seasonal" / "Day View" / "What-If" / "History" / "Share"
2. Add sidebar:
   - `BuildContextWidget` (rig context)
   - Load summary (DC total, AC total, peak, daily)
   - Quick actions: Save, Export, Share, Print
   - `SmartTipsPanel` (if relevant)
3. Replace pill tab bar with underline sticky tab bar
4. Remove the `#faf8f4` bar with `#e8e3da` border — use `ToolShell` tab bar
5. Remove `AdvancedTabDropdown` — all tabs visible in sticky bar, or consolidate to 5 max

**Definition of Done:**
- Loads renders in `ToolShell`
- Sidebar visible with load summary + quick actions
- Sticky underline tab bar replaces pill bar
- All tabs visible (no "..." dropdown)
- Build passes
- Mobile: hamburger for tabs, sidebar becomes bottom sheet

---

### Sprint 2.4: Build Guide → ToolShell (2 days)
**Target:** Migrate Build Guide to `ToolShell` with sticky phase tabs

**Files:** `src/pages/build-guide/page.tsx`

**Changes:**
1. Wrap `BuildGuidePage` in `ToolShell`:
   - `hubColor="var(--color-build)"`
   - `hubTheme="build"`
   - Title: "Build Guide" → Subtitle: "Step-by-step installation for your rig"
   - Stats: progress %, steps completed, time invested, safety checks done
   - Tabs: "Prep" / "Mount" / "Wire" / "Test" / "Commission" (sticky underline)
2. Add sidebar:
   - Progress ring (current phase %)
   - Rig context
   - Related tools: Wire Guide, Cable Checker, Component Wizard
   - `InfoTipsWidget` (safety reminders)
3. Replace custom phase pill bar with sticky underline tabs
4. Phase colors: Use theme tokens instead of hardcoded hexes
5. Pre-energization checklist: Collapsible sidebar widget instead of inline block

**Definition of Done:**
- Build Guide renders in `ToolShell`
- Sticky phase tabs with underline style
- Sidebar with progress + rig context + related tools
- Phase colors use theme tokens
- Build passes

---

### Sprint 2.5: Community Rigs → ToolShell (1 day)
**Target:** Light migration — mostly just add a sidebar and calm the filter bar

**Files:** `src/pages/community-rigs/page.tsx`

**Changes:**
1. Wrap in `ToolShell`:
   - `hubColor="var(--color-build)"`
   - `hubTheme="build"`
   - Title: "Community Rigs" → Subtitle: "Browse real rigs as templates"
   - Stats: total rigs, types, average battery, average solar
   - Tabs: "Browse" / "Featured" / "Compare" / "My Viewed"
2. Add sidebar:
   - `BuildContextWidget`
   - `TrendingTagsWidget`
   - `QuickActionsWidget` (Share My Rig, Ask Watt)
3. Filter bar: Reduce from 7 controls to 4 + "More" button
   - Primary: Type, Voltage, Battery, Sort
   - Secondary: Solar, Inverter, Compare toggle
4. Compare toggle: Replace amber with `var(--color-warning)` or `var(--color-build)`

**Definition of Done:**
- Community Rigs renders in `ToolShell`
- Sidebar visible
- Filter bar reduced to 4 primary + expandable secondary
- Compare toggle uses theme color
- Build passes

---

### Sprint 2.6: Features → ToolShell (1 day)
**Target:** Light migration — mostly sidebar addition

**Files:** `src/pages/features/page.tsx`

**Changes:**
1. Wrap in `ToolShell`:
   - `hubColor="var(--color-learn)"`
   - `hubTheme="learn"`
   - Title: "Features" → Subtitle: "Explore the platform"
   - Stats: total features, categories, new this month, most used
   - Tabs: "All" / "New" / "Popular" / "For Me"
2. Add sidebar:
   - `BuildContextWidget`
   - `QuickActionsWidget`
   - `InfoTipsWidget` (feature tips)
3. Intent buttons: Fix hardcoded colors to theme tokens
4. Sticky filter bar already exists — keep it

**Definition of Done:**
- Features renders in `ToolShell`
- Sidebar visible
- Intent buttons use theme tokens
- Build passes

---

## Phase 3: Trip Planner & Travel Hub Fixes (Week 3)
**Goal:** Fix the specific layout and density issues identified in the deep review.

### Sprint 3.1: Trip Planner — Restructure Sidebar (2 days)
**Target:** Fix the sidebar confusion and reduce information density

**Files:** `src/pages/trip-planner/page.tsx`, `src/pages/trip-planner/components/AITripBuilder.tsx`

**Changes:**
1. **Hide "New Trip" form when a trip is active**
   - When `activeTrip` exists, show a compact "New Trip" button instead of the full form
   - Form only appears when `trips.length === 0` or user clicks "New Trip"
2. **Demote AI Trip Builder card**
   - Replace the dark green gradient card with a simple button or link
   - Move it below "Your Trips" list, not above
   - Use `var(--color-travel)` or `var(--color-build)` for the button, not dark green
3. **Add sidebar scroll independence**
   - Sidebar should scroll independently from main content
   - Use `sticky top-0 h-screen overflow-y-auto` on the sidebar container
4. **Fix `hubColor`**
   - Change `hubColor="#f97316"` to `hubColor="var(--color-build)"` or `hubColor="var(--color-travel)"`
   - The page should feel like it's part of the travel theme

**Definition of Done:**
- "New Trip" form hidden when trip active
- AI Trip Builder is a button, not a prominent card
- Sidebar scrolls independently
- `hubColor` uses CSS var
- Build passes

---

### Sprint 3.2: Trip Planner — Reduce Information Density (2 days)
**Target:** The Planner tab should show the stops list first, everything else secondary

**Files:** `src/pages/trip-planner/page.tsx`, `src/pages/trip-planner/components/TripAwareBriefing.tsx`, `src/pages/trip-planner/components/TripSummaryCard.tsx`, `src/pages/trip-planner/components/TripRouteMap.tsx`

**Changes:**
1. **Collapse `TripAwareBriefing` into a compact banner**
   - Default state: Single row with greeting + battery status + weather pills
   - Expand on click: Full briefing panel
   - Reduce height from ~400px to ~80px when collapsed
2. **Move `TripSummaryCard` to sidebar or trip header**
   - Integrate summary stats into the trip header bar (distance, duration, solar coverage)
   - Or move to sidebar as a compact widget
3. **Make `TripRouteMap` collapsed by default**
   - Already has `showMap` state, but the toggle is buried in a button row
   - Add a dedicated "Map" tab alongside "Planner" / "Journal" / "What-If" / "Export"
   - Map lives in its own tab, not above the stops list
4. **Consolidate action bar**
   - Trip header: Keep Share, Export, Add Stop
   - Move Refresh, Map toggle, AI Builder into a "..." menu or reduce visual weight
   - Use icon-only buttons for secondary actions

**Definition of Done:**
- `TripAwareBriefing` is collapsible (~80px default)
- `TripSummaryCard` integrated into header or sidebar
- Map has its own tab, not inline above stops
- Action bar consolidated
- Build passes
- Stops list is the primary visible content on the Planner tab

---

### Sprint 3.3: Travel Hub — Clean Up Tabs & Sidebar (1 day)
**Target:** Reduce tab count and fix sidebar redundancy

**Files:** `src/pages/travel-hub/page.tsx`

**Changes:**
1. **Reduce tabs from 6 to 4**
   - "Planner" tab should be REMOVED — it's just a gateway to `/trip-planner`. Replace with a CTA button in the sidebar: "Open Trip Planner →"
   - Merge "My Adventures" and "Community" map tabs into a single "Map" tab with toggle
   - New tabs: "Overview" / "My Trips" / "Map" / "Photos" / "Community"
   - Actually 5 is still a lot. Better: "Overview" / "My Trips" / "Explore" / "Photos"
   - "Explore" = map + community + nearby combined
2. **Hide "New Trip" form in sidebar when trips exist**
   - Same pattern as Trip Planner
3. **Demote AI Trip Builder card**
   - Same pattern as Trip Planner

**Definition of Done:**
- Tabs reduced to 4 or fewer
- "Planner" tab removed, replaced with sidebar CTA
- Sidebar hides "New Trip" form when trips exist
- AI card demoted
- Build passes

---

## Phase 4: Sidebar Standardization (Week 4)
**Goal:** Every page in scope has a contextual sidebar with consistent widgets.

### Sprint 4.1: Sidebar Widget Audit & Fixes (2 days)
**Target:** Ensure all sidebar widgets use theme tokens and are consistent

**Files:** `src/components/feature/sidebar-widgets/BuildContextWidget.tsx`, `src/components/feature/sidebar-widgets/QuickActionsWidget.tsx`, `src/components/feature/sidebar-widgets/InfoTipsWidget.tsx`, `src/components/feature/sidebar-widgets/SmartHandoffWidget.tsx`, `src/components/feature/sidebar-widgets/TrendingTagsWidget.tsx`

**Changes:**
1. **Fix `SmartHandoffWidget` colors**
   - Uses `var(--color-ink-muted)` which is fine, but verify no hardcoded colors
2. **Fix `QuickActionsWidget` button colors**
   - All buttons should use `var(--color-primary)` or `var(--color-secondary)`
   - No hardcoded hexes
3. **Fix `InfoTipsWidget` accent**
   - Uses `var(--color-ink-faint)` for text, verify no hardcoded borders
4. **Create `BuildContextWidget` variant for tool pages**
   - Compact mode: Just rig name + type + voltage (no full stats)
   - Full mode: Rig name + stats + quick actions
   - Tool pages use compact mode

**Definition of Done:**
- All sidebar widgets use CSS vars
- Compact variant exists for tool pages
- Build passes

---

### Sprint 4.2: Add Sidebars to All Tool Pages (2 days)
**Target:** Campsites, Loads, Build Guide, Community Rigs, Features all have sidebars

**Already done in Phase 2** — this sprint is just wiring the sidebar widgets:

| Page | Sidebar Content |
|------|-----------------|
| Campsites | `BuildContextWidget` (compact) + `QuickActionsWidget` (Plan Trip, Quick Check) + `InfoTipsWidget` (campsite tips) |
| Loads | `BuildContextWidget` (compact) + load summary + `QuickActionsWidget` (Save, Export, Share) + `SmartTipsPanel` |
| Build Guide | `BuildContextWidget` (compact) + progress ring + `QuickActionsWidget` (Wire Guide, Cable Checker) + `InfoTipsWidget` |
| Community Rigs | `BuildContextWidget` (compact) + `TrendingTagsWidget` + `QuickActionsWidget` (Share My Rig) |
| Features | `BuildContextWidget` (compact) + `QuickActionsWidget` + `InfoTipsWidget` |

**Definition of Done:**
- All 5 tool pages have sidebars with consistent widgets
- Sidebars scroll independently
- Mobile: sidebars become bottom sheets or accordion sections
- Build passes

---

## Phase 5: Home Page Continuity (Week 4)
**Goal:** Fix the logged-in vs logged-out split personality.

### Sprint 5.1: Home Page — Unify the Two Modes (2 days)
**Target:** The logged-in and logged-out experiences should feel like the same page, not two different products.

**Files:** `src/pages/home/page.tsx`, `src/pages/home/components/LoggedInHero.tsx`, `src/pages/home/components/CompanionHome.tsx`

**Changes:**
1. **Reduce logged-out page length**
   - Current: 8+ sections before CTA. Target: 5 sections max.
   - Remove or merge: `PlatformStats`, `UseCaseCarousel`, `GuestJourney` can be combined
   - Keep: Hero, Value Prop, Tools Preview, Community Pulse, CTA
2. **Logged-in hero should match the HubShell aesthetic**
   - `LoggedInHero` currently uses its own styling
   - It should use the same hero gradient pattern as HubShell pages
   - Use `var(--color-build)` or `var(--color-connect)` for the gradient
3. **Unified greeting style**
   - Logged out: "Build your off-grid system" (marketing)
   - Logged in: "Good morning, [name]. Your rig is at 87% SOC." (dashboard)
   - Both should use the same hero background pattern and typography scale
4. **Remove `HeroMoment` from `CompanionHome`**
   - Already identified in review — `LoggedInHero` should be the single source of truth

**Definition of Done:**
- Logged-out page is 5 sections max
- Logged-in hero uses HubShell-style gradient
- No duplicate hero sections
- Both modes feel like the same product family
- Build passes

---

## Phase 6: Rig Hub — Minor Polish (Week 5)
**Goal:** Fix the one issue identified in the gold standard page.

### Sprint 6.1: Rig Hub Smart Tips Fix (1 day)
**Target:** The `SmartTipsPanel` trigger uses `var(--color-warning)` which is a loud orange that competes with the primary CTA.

**Files:** `src/pages/rig-hub/components/RigSmartTipsPanel.tsx`

**Changes:**
1. Change trigger button from `var(--color-warning)` to `var(--color-ink-muted)` or `var(--color-primary)` with subtle styling
2. The trigger should be a quiet icon button, not a prominent colored button
3. Keep the panel content unchanged — just the trigger appearance

**Definition of Done:**
- Smart tips trigger is subtle, not competing with primary CTA
- Build passes

---

## Phase 7: Tab Bar Standardization (Week 5)
**Goal:** All multi-tab pages use the same sticky underline tab bar.

### Sprint 7.1: Replace All Custom Tab Bars (2 days)
**Target:** Loads, Build Guide, and any other page with custom tab bars should use the standard HubShell underline style.

**Files:**
- `src/pages/loads/page.tsx` — pill tab bar → underline
- `src/pages/build-guide/page.tsx` — phase pill bar → underline
- `src/pages/trip-planner/page.tsx` — tab bar already uses underline, verify it's sticky

**Changes:**
1. **Loads**: Replace pill bar with `TabBar` component from `HubShell`
2. **Build Guide**: Replace phase pills with `TabBar`
3. **Trip Planner**: Verify tabs are sticky, add `Map` tab
4. **All pages**: Tab bar should be `sticky top-0 z-10` with `bg-surface/80 backdrop-blur`

**Definition of Done:**
- All 10 pages have consistent tab bar styling
- Tab bar is sticky on all pages
- Active tab uses underline accent, not pill background
- Build passes

---

## Phase 8: Final Polish & QA (Week 6)
**Goal:** Cross-browser consistency, mobile responsiveness, and dark mode check.

### Sprint 8.1: Mobile Responsive Audit (2 days)
**Target:** All 10 pages must work cleanly on mobile.

**Checklist per page:**
- [ ] Hero height is not excessive on mobile (max 50vh)
- [ ] Sidebar becomes bottom sheet or accordion on mobile
- [ ] Filter bar collapses into a single "Filters" button on mobile
- [ ] Tab bar scrolls horizontally on mobile (no wrapping)
- [ ] Action buttons don't overflow (use icon-only or "..." menu)
- [ ] No horizontal scroll on any page
- [ ] Text doesn't overflow containers

**Pages to check:** All 10 pages in scope.

**Definition of Done:**
- All 10 pages pass mobile checklist
- No horizontal scroll
- No overflowed text
- Build passes

---

### Sprint 8.2: Dark Mode Audit (1 day)
**Target:** All new CSS var usage works correctly in dark mode.

**Checklist:**
- [ ] `var(--color-surface)` renders correctly in dark mode
- [ ] `var(--color-card)` renders correctly in dark mode
- [ ] `var(--color-ink)` is readable on all backgrounds
- [ ] `var(--color-info)` is visible in dark mode
- [ ] `var(--color-travel)` is visible in dark mode
- [ ] No new hardcoded `#ffffff` or `#000000` introduced

**Definition of Done:**
- All 10 pages checked in dark mode
- No unreadable text
- No invisible elements
- Build passes

---

### Sprint 8.3: Cross-Page Navigation Flow (1 day)
**Target:** Clicking from any page to any other page should feel continuous.

**Test paths:**
1. Home → Rig Hub → Loads → Build Guide → Wire Guide
2. Home → Travel Hub → Trip Planner → Campsites
3. Rig Hub → Community Rigs → Features → Learn
4. Any page → Home → back to any page

**Checklist:**
- [ ] Navbar active state updates correctly on every page
- [ ] No page reload flash (SPA navigation)
- [ ] Scroll position resets on page change
- [ ] No layout shift during navigation
- [ ] Footer (where present) is consistent

**Definition of Done:**
- All 4 test paths feel continuous
- No jarring layout shifts
- Navbar state correct
- Build passes

---

## Summary Timeline

| Week | Phase | Sprints | Deliverables |
|------|-------|---------|--------------|
| **Week 1** | Color Continuity | 1.1, 1.2, 1.3 | Zero sky blue, zero hardcoded Tailwind, Campsites hero fixed |
| **Week 2** | Structural Unification | 2.1, 2.2, 2.3, 2.4, 2.5, 2.6 | `ToolShell` created, 5 tool pages migrated |
| **Week 3** | Trip Planner & Travel Hub | 3.1, 3.2, 3.3 | Sidebar fixed, density reduced, tabs cleaned |
| **Week 4** | Sidebar + Home | 4.1, 4.2, 5.1 | All sidebars standardized, Home unified |
| **Week 5** | Rig Hub + Tabs | 6.1, 7.1 | Rig Hub polished, all tab bars consistent |
| **Week 6** | QA & Polish | 8.1, 8.2, 8.3 | Mobile, dark mode, cross-page flow verified |

**Total: 6 weeks** (can parallelize to 4 weeks with 2 developers)

---

## Risk Assessment

| Risk | Likelihood | Impact | Mitigation |
|------|:----------:|:------:|------------|
| `ToolShell` migration breaks existing page layouts | Medium | High | Migrate one page at a time, test after each |
| Sidebar widgets cause mobile overflow | Medium | Medium | Mobile audit in Sprint 8.1 catches this |
| Campsites HubShell migration loses filter functionality | Low | High | Keep all existing filter logic, just move the UI |
| Dark mode edge cases with new colors | Medium | Medium | Sprint 8.2 dedicated to dark mode |
| Cross-page navigation lag | Low | Medium | Lazy loading already in place, verify |
| 6-week timeline slips | Medium | Medium | Phases 2-3 can run in parallel |

---

## Success Metrics

| Metric | Before | After |
|--------|--------|-------|
| Sky blue instances on 10 pages | 14+ | 0 |
| Hardcoded Tailwind color instances | 50+ | <10 (only legitimate state colors) |
| Pages with no sidebar | 4 (Campsites, Loads, Build Guide, Features) | 0 |
| Pages with custom tab bars | 3 (Loads, Build Guide, Trip Planner) | 0 |
| Pages with HubShell/ToolShell | 3 (Rig Hub, Travel Hub, Community Hub) | 10 |
| Campsites hero theme compliance | 0% (dark green) | 100% (travel theme) |
| Mobile horizontal scroll issues | Unknown | 0 |
| Dark mode unreadable elements | Unknown | 0 |
| Cross-page navigation continuity score | 6/10 | 9/10 |

---

## Verification Checklist (Post-Implementation)

Run these commands to verify the sprint plan is complete:

```bash
# 1. No sky blue anywhere in scoped pages
grep -r "#0ea5e9\|#38bdf8\|#0891b2\|rgba(56,189,248" src/pages/campsites src/pages/loads src/pages/features src/pages/build-guide src/pages/trip-planner src/pages/travel-hub src/pages/community-rigs src/pages/rig-hub src/pages/home

# 2. No hardcoded UI greys in scoped pages
grep -r "#f0ece4\|#e8e3da\|#faf8f4\|#e0dbd0\|#9a9a8a\|#c0c8c2\|#7a8a7c\|#a0b0a4\|#a0a89e" src/pages/campsites src/pages/loads src/pages/build-guide src/pages/trip-planner src/pages/travel-hub

# 3. All 10 pages use HubShell or ToolShell
grep -l "HubShell\|ToolShell" src/pages/*/page.tsx
# Should return all 10 page files

# 4. No custom tab bars (only HubShell/ToolShell tab bars)
grep -r "pill.*tab\|tab.*pill\|rounded-full.*tab" src/pages/loads src/pages/build-guide
# Should return 0 results

# 5. Sidebar present on all tool pages
grep -l "sidebar\|Sidebar" src/pages/campsites/page.tsx src/pages/loads/page.tsx src/pages/build-guide/page.tsx src/pages/community-rigs/page.tsx src/pages/features/page.tsx
# Should return all 5 files

# 6. Build passes
npm run build
# Should exit 0
```

---

## Post-Implementation Review Score (Target)

| Dimension | Target Score |
|-----------|:------------:|
| **UI/UX Polish** | 95/100 |
| **Color Consistency** | 95/100 |
| **Layout Continuity** | 92/100 |
| **Mobile Responsiveness** | 90/100 |
| **Dark Mode Completeness** | 88/100 |
| **Cross-Page Flow** | 90/100 |
| **Overall** | **92/100** |

This moves the entire site from "feels like different products" to "feels like one cohesive platform."

---

*This plan is a living document. Updated 2026-05-30.*