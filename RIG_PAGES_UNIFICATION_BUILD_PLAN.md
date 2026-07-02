# Project Pages Unification — Build Plan

**Date:** 2026-06-17
**Status:** Draft — Ready for Review
**Context:** Full audit of all project/build-related pages revealed 6 pages doing overlapping work with inconsistent colors, wrong data sources, and dead code.

---

## The Problem (TL;DR)

Six pages all trying to be "the project page," none agreeing on colors or data:

| Page | Route | What It Actually Does | Verdict |
|------|-------|----------------------|---------|
| **Rig Hub** | `/rigs/:id` | Full rig dashboard — 13 tabs covering build, components, loads, journal, photos, maintenance, analysis | The ONE true project page |
| **Project Hub** | `/project-hub` | GTD task manager with journal, photos, build progress — but reads from **wrong data sources** | Merge into Rig Hub Tasks tab |
| **Build Guide** | `/build-guide` | Static reference guide (Prep → Mount → Wire → Test → Commission) | Merge into Rig Hub Build tab as "Guide" sub-section |
| **Build Journal** | `/build-journal` | Standalone journal entries | Kill — Rig Hub already has RigJournalTab |
| **Components** | `/components` | Launchpad for Component Wizard — no unique value | Kill — Rig Hub has RigComponentsTab with wizard CTA |
| **Upgrade Planner** | `/upgrade-planner` | Staged upgrade roadmaps — **unique value** | Merge into Rig Hub as "Upgrades" tab |

---

## Phase 1 — Fix Data Accuracy Bugs (Critical)

### 1.1 Project Hub Reads From Wrong Data Sources

**Bug:** Project Hub checks `system.existingComponents` (legacy format) for batteries/panels, but actual data lives in `atomicInventory` (new format). Result: shows "No battery / No panels" when they exist.

**Bug:** Load profiles read from `loadAllLoadProfiles()` (localStorage) instead of `loadAllLoadProfilesAsync()` (Supabase). SetupId mismatch means loads show as empty.

**Bug:** Health score uses stale localStorage data — shows Grade D / 50% for complete rigs.

**Fix:**
- Route Project Hub data fetching through the same hooks & utilities Rig Hub uses
- Check `atomicInventory` for components (not just `existingComponents`)
- Use Supabase-backed load profile functions
- Recalculate health score from real data

**Files affected:**
- `src/pages/project-hub/page.tsx` — replace data sources
- `src/lib/systemData.ts` — ensure `getHealthScore` uses correct data path

### 1.2 GTD Items Table vs Supabase

**Context:** GTD items have a `gtd_items` table in Supabase. The Project Hub's GTD panel should either use that table or be removed. Currently the GTD workflow is orphaned — it doesn't integrate with actual rig data.

**Decision needed:** Keep GTD workflow and wire to Supabase, or kill it and replace with simpler task tracking inside Rig Hub?

---

## Phase 2 — Standardize Colors (Important)

### 2.1 Primary Accent Color

Every project/build page must use `var(--color-build)` (orange). Currently:

| Page | Current Color | Should Be |
|------|-------------|-----------|
| Project Hub | `var(--color-learn)` — green | `var(--color-build)` |
| Build Guide | `var(--color-build)` — orange | ✅ Correct |
| Build Journal | `var(--color-learn)` — green | `var(--color-build)` |
| Components | `var(--color-warning)` — orange | `var(--color-build)` |
| Upgrade Planner | `var(--color-learn)` — green | `var(--color-build)` |
| Rig Hub | `var(--color-build)` — orange | ✅ Correct |

### 2.2 Hardcoded Hex Colors → CSS Variables

Stop using hardcoded values. Every page should go through the design system in `src/index.css`:

| Replace This | With This |
|-------------|----------|
| `#f0ece4` | `var(--color-surface-muted)` |
| `#e8e3da` | `var(--color-surface-border)` |
| `#1c2b1e` | `var(--color-ink)` |
| `#6b7c6e` | `var(--color-ink-muted)` |
| `#a0b0a4` | `var(--color-ink-faint)` |
| `#9a9a8a` | `var(--color-ink-secondary)` |

**Worst offender:** `src/pages/components/page.tsx` — uses dark theme (`text-white`, `bg-white/4`, `border-white/10`) mixed with light theme, completely inconsistent.

**Fix approach:**
1. Update each page's color references one at a time
2. Remove hardcoded hex values from all project pages
3. Verify visual consistency after each page

### 2.3 Templates vs Reality

Templates exist (`HubPageTemplate`, `ContentPageTemplate`, `ToolPageTemplate`) but the real pages don't use them. Either:
- Make pages actually use the templates, OR
- Delete the templates

**Recommendation:** Delete unused templates. The pages have diverged too far for templates to be useful now.

---

## Phase 3 — Kill Redundant Pages

### 3.1 Delete Build Journal (`/build-journal`)

**Why:** Rig Hub already has `RigJournalTab` with full journal functionality. The standalone page does exactly the same thing but disconnected from rig context.

**Action:**
- Remove route from `src/router/config.tsx`
- Delete `src/pages/build-journal/` directory
- Add redirect from `/build-journal` to `rig-hub/:activeRigId?tab=journal`
- Remove from sidebar navigation

### 3.2 Delete Components (`/components`)

**Why:** Just a launchpad for the Component Wizard. Rig Hub's `RigComponentsTab` shows actual components AND has a "Launch Wizard" button. The standalone page is a middleman with zero unique value.

**Action:**
- Remove route from `src/router/config.tsx`
- Delete `src/pages/components/` directory
- Add redirect from `/components` to `rig-hub/:activeRigId?tab=components`
- Remove from sidebar navigation

### 3.3 Redirect Project Hub (`/project-hub`)

**Why:** After Phase 1 fixes make it functional, its features (tasks, photos, journal, build progress) all exist in Rig Hub tabs. Keep the route for now but redirect to Rig Hub.

**Action:**
- After Phase 1 fixes are done, add redirect to `rig-hub/:activeRigId`
- Remove from sidebar navigation
- DO NOT delete until Phase 4 merge is complete

---

## Phase 4 — Merge Remaining Pages Into Rig Hub

### 4.1 Build Guide → Rig Hub Build Tab

Merge the static guide content (phases: Prep, Mount, Wire, Test, Commission) into the Rig Hub's Build tab as a collapsible "Reference Guide" section.

**Action:**
- Move guide data into Rig Hub context
- Add "Build Guide" sub-section to `RigBuildDashboard.tsx`
- Redirect `/build-guide` to `rig-hub/:activeRigId?tab=build`
- Remove standalone route

### 4.2 Upgrade Planner → Rig Hub Tab

This has unique value (generates staged upgrade roadmaps). Move it into Rig Hub as a dedicated tab.

**Action:**
- Create new `RigUpgradePlannerTab` component in `src/pages/rig-hub/components/`
- Port upgrade planner logic into it
- Add tab to Rig Hub's tab system
- Redirect `/upgrade-planner` to `rig-hub/:activeRigId?tab=upgrades`
- Remove standalone route

### 4.3 Project Hub Tasks → Rig Hub Tasks Tab

Move GTD task management into Rig Hub's existing `RigHubTasks` component.

**Action:**
- Enhance `RigHubTasks.tsx` with GTD workflow if keeping it
- Or replace with simpler task tracking
- Remove standalone `/project-hub` route

---

## Phase 5 — Sidebar Consolidation

### Current Sidebar (7 items under Projects)

```
PROJECTS
├── Build Guide
├── Wire Guide (separate bucket)
├── Rules
├── Build Journal
├── Project Hub
├── Components
├── Upgrade Planner
```

### Target Sidebar (2-3 items max)

```
MY RIG
├── Dashboard
├── Build (merged: guide + dashboard + wizard)
├── Components (merged: components + wizard)
├── Loads
├── Upgrade Planner
├── Location
├── Trips
├── Journal
├── Photos
└── Maintenance
```

**That's 10 tabs under ONE rig context** — no separate nav items.

**Action:**
- Update sidebar configuration to remove redundant items
- Remove old route references
- Ensure active state works correctly for the new tab names

---

## Execution Order

| Phase | Sprint | Effort | Dependencies |
|-------|--------|--------|-------------|
| 1 — Fix Data Bugs | Sprint 1 (immediate) | Medium | None |
| 2 — Standardize Colors | Sprint 1 (immediate) | Medium | Phase 1 (same pages) |
| 3 — Kill Redundant Pages | Sprint 2 | Small | Phase 1 + 2 |
| 4 — Merge Into Rig Hub | Sprint 3 | Large | Phase 3 |
| 5 — Sidebar Consolidation | Sprint 3 | Medium | Phase 4 |

### Why This Order

1. **Phase 1 first** — can't kill pages that contain your only working data. Fix the bugs so Project Hub is actually useful before deciding its fate.
2. **Phase 2 alongside Phase 1** — may as well fix colors while touching those files anyway.
3. **Phase 3 after** — now that data is correct, safely delete or redirect redundant pages.
4. **Phase 4 last** — major refactor to merge content into Rig Hub. Heavy lifting.
5. **Phase 5 alongside Phase 4** — update navigation as pages move.

---

## Risk Notes

- **Phase 1** touches data fetching — test thoroughly that `atomicInventory` and Supabase load profiles return correctly
- **Phase 3** deleting pages — keep redirects active for at least 2 sprints in case users have bookmarked old URLs
- **Phase 4** is the biggest change — the Upgrade Planner has complex logic, porting it needs careful attention
- **Build Guide** has rich static content — don't lose the SEO value when merging into Rig Hub

---

## Open Questions

1. **Keep GTD workflow or replace?** The GTD system (Next Actions, Horizons, Settings panel) is cool but orphaned. Do you want it inside Rig Hub, or simpler task tracking?
2. **Templates — keep or kill?** `HubPageTemplate`, `ContentPageTemplate`, `ToolPageTemplate` exist but no real pages use them. Delete?
3. **Build Guide as public page?** Currently it's a public reference. If merged into Rig Hub, does it lose its standalone/public value?