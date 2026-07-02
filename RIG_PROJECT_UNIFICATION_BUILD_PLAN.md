# RIG + PROJECT Unification — Build Plan
## Option C: Hybrid Approach | Zero Redirects | Full Review

**Date:** 2026-04-30
**Decision:** Option C — Hybrid Unification
**Status:** PLANNING — No code changes yet

---

## The Four Terms — Final Definitions (CONFIRMED)

| Term | Definition | User-Facing? | Example |
|------|-----------|--------------|---------|
| **RIG** | The physical vehicle/unit and everything about it (identity, context, loads, components) | YES | "My van", "Your rig needs a battery" |
| **SYSTEM** | The electrical system INSIDE the rig | YES (technical only) | "Your 12V system", "system health" |
| **BUILD** | The physical act/process of constructing or installing | YES — **KEEP for these pages ONLY** | "Build Guide", "Build Journal", "Build Progress" |
| **PROJECT** | GTD-style task/decision management hub | YES — `/project-hub` stays as-is | "My Projects", "project tasks" |
| **SETUP** | Wizard/configuration state | NO (internal only) | `useActiveSetup` hook |

**The Golden Rule:** A user **has** a **rig**. The rig **contains** a **system**. The user **builds** the system. The user **manages** their **project**.

---

## Executive Summary

This plan unifies ALL noun uses of "build" to "Rig" across the entire platform while **preserving** the verb meaning on the three build-process pages (`/build-guide`, `/build-journal`, `/build-guide-progress`). Zero redirects — old URLs break and users must re-navigate.

**Scope:** ~80 files, ~120 individual changes, 6 waves of implementation.
**Breaking URLs:** `/build-compare`, `/nearby-builders`, `/builds/:id`, `/my-builds/:id`
**Estimated Duration:** 10-14 days across 3 waves (Frontend → Database → Cleanup)

---

## Wave 1: Frontend Unification (Days 1-5)

### Phase 1.1: Hooks & Foundation (Day 1)

**1.1.1 — Merge `useActiveBuild.ts` into `useActiveRig.ts`**
- `useActiveBuild.ts` is already deprecated (re-exports from `useActiveRig.ts`)
- **Action:** Delete the file, update all 15+ imports to use `useActiveRig` directly
- **Comment:** This was already handled in a previous cleanup — just confirming it stays deleted.

**1.1.2 — Rename remaining hooks (6 files)**

| Current File | New File | Used By | Why "Rig" |
|-------------|----------|---------|-----------|
| `useBuildContext.ts` | `useRigContext.ts` | 10+ files | Provides rig context for AI/content |
| `useBuildLog.ts` | `useRigLog.ts` | `build-journal/page.tsx` | Log of rig activities |
| `useBuildMilestones.ts` | `useRigMilestones.ts` | `BuildJourneyTimeline` | Milestones for the rig journey |
| `useBuildPhotos.ts` | `useRigPhotos.ts` | `BuildPhotoGallery` | Photos of the rig/build |
| `useBuildReadiness.ts` | `useRigReadiness.ts` | `LoggedInHero`, `Learn` | Readiness score for the rig |
| `useNearbyBuilders.ts` | `useNearbyRigOwners.ts` | `nearby-builders/page.tsx` | Finding nearby rig owners |

**Comment:** All of these hooks query or manage data about the **entity** (the rig), not the build process. The build journal page uses `useRigLog` but the entries themselves are still "build journal entries" — the hook is about the rig that owns the journal.

**1.1.3 — Update localStorage keys (6 keys + migration)**

| Current Key | New Key | Migration Strategy |
|------------|---------|-------------------|
| `offgrid_systems_v2` | `offgrid_rigs_v2` | Read old on boot, write new, delete old |
| `offgrid_active_system_id` | `offgrid_active_rig_id` | Read old on boot, write new, delete old |
| `offgrid_active_setup` | `offgrid_active_rig` | Read old on boot, write new, delete old |
| `offgrid_guest_build_id` | `offgrid_guest_rig_id` | Read old on boot, write new, delete old |
| `offgrid_build_mode_{id}` | `offgrid_rig_mode_{id}` | Read old on boot, write new, delete old |
| `offgrid_build_guide_progress_{id}` | `offgrid_rig_guide_progress_{id}` | Read old on boot, write new, delete old |

**Comment:** The `offgrid_build_guide_progress` key is tricky — it tracks progress through the **build guide** (verb), but it's keyed by **rig ID** (noun). The key name should reflect the entity it's keyed by, so `rig_guide_progress` is correct. The content is still build-guide progress.

**1.1.4 — Rename event names (3 events)**

| Current Event | New Event | Why |
|--------------|-----------|-----|
| `offgrid:active-build-changed` | `offgrid:active-rig-changed` | The active entity is the rig |
| `offgrid:setup-saved` | `offgrid:rig-saved` | What's saved is the rig, not the setup wizard state |
| `offgrid:open-create-build` | `offgrid:open-create-rig` | Opening the rig creation flow |

**Comment:** These events dispatch when the **rig entity** changes. The `setup-saved` event is misleading — it fires when a user finishes the wizard and creates a rig. The setup is just the mechanism; the result is a rig.

---

### Phase 1.2: Feature Components (Days 1-2)

**1.2.1 — Rename 12 feature components**

| Current File | New File | Used By | Why "Rig" |
|-------------|----------|---------|-----------|
| `BuildContextBar.tsx` | `RigContextBar.tsx` | 8+ files | Shows active rig context |
| `BuildSelectorModal.tsx` | `RigSelectorModal.tsx` | `CompactBuildBar`, `CableChecker`, `TripPlanner` | Selects which rig |
| `CompactBuildBar.tsx` | `CompactRigBar.tsx` | Many pages | Compact rig selector bar |
| `BuildJourneyTimeline.tsx` | `RigJourneyTimeline.tsx` | `rig-hub/page.tsx` | Emotional milestones for the rig |
| `BuildEvolutionTimeline.tsx` | `RigEvolutionTimeline.tsx` | Unknown | Evolution of the rig over time |
| `BuildersLikeYou.tsx` | `RigBuildersLikeYou.tsx` | `rig-hub/page.tsx` | Finds similar rigs |
| `BuildersLikeYouLoads.tsx` | `RigBuildersLikeYouLoads.tsx` | Unknown | Loads for similar rigs |
| `BuildForFriend.tsx` | `RigForFriend.tsx` | `rig-hub/page.tsx` | Clone/share a rig with friend |
| `SampleBuildBanner.tsx` | `SampleRigBanner.tsx` | `App.tsx` | Banner for sample rig data |
| `GuestBuildCompare.tsx` | `GuestRigCompare.tsx` | Unknown | Compare guest rigs |
| `GuestBuildGallery.tsx` | `GuestRigGallery.tsx` | Unknown | Gallery of guest rigs |
| `ShareableBuildCard.tsx` | `ShareableRigCard.tsx` | `RigOverviewTab.tsx` | Shareable card for a rig |

**Comment:** `BuildJourneyTimeline` tracks the user's journey with their **rig** — Dream → Plan → Design → Procure → Install → Test → Live. These are phases of the rig's lifecycle, not the build process itself. The build process is just one phase (Install). Rename is correct.

**Comment:** `BuildersLikeYou` is a subtle case — "builders" refers to people, not the entity. But the component's purpose is finding **rigs** similar to yours. "RigBuildersLikeYou" keeps "builders" as the persona while clarifying it's about rigs. The old name could be misread as "builders who are like you as a person."

**1.2.2 — Update all imports across the codebase**
- Every file that imports any of the above 12 components needs its import path updated
- Estimated 40+ import statements to change

---

### Phase 1.3: Page Components Within Rig-Hub (Day 2)

**1.3.1 — Rename rig-hub components**

| Current File | New File | Why |
|-------------|----------|-----|
| `BuildCategoryCard.tsx` | `RigCategoryCard.tsx` | Category card for rig components |
| `BuildModeToggle.tsx` | `RigModeToggle.tsx` | Toggle between assessment/planning modes for a rig |

**1.3.2 — KEEP `BuildTab.tsx` as-is**
- **Comment:** This is the intentional exception. `BuildTab.tsx` lives inside the rig hub but represents the **build process** tab — it shows "Build Progress", links to `/build-guide` and `/build-journal`, and is fundamentally about the physical construction phase. Renaming it to `RigBuildTab` would be technically correct but semantically confusing. **Verdict: Keep as `BuildTab.tsx`.** However, rename internal props like `buildName` → `rigName` since that refers to the rig entity.

**1.3.3 — Rename `BuildListPage.tsx`**
- `src/pages/rig-hub/BuildListPage.tsx` → `src/pages/rig-hub/RigListPage.tsx`
- **Comment:** This file is already inside the `rig-hub/` folder but still uses "Build" in its name. It's the page that lists all rigs. Rename is straightforward.

---

### Phase 1.4: Mock Data & Types (Day 2)

**1.4.1 — Rename mock files (11 items)**

| Current | New |
|---------|-----|
| `src/mocks/buildHub.ts` | `src/mocks/rigHub.ts` |
| `src/mocks/guestBuilds/` (folder) | `src/mocks/guestRigs/` |
| `src/mocks/guestBuilds/index.ts` | `src/mocks/guestRigs/index.ts` |
| `src/mocks/guestBuilds/au.ts` | `src/mocks/guestRigs/au.ts` |
| `src/mocks/guestBuilds/eu.ts` | `src/mocks/guestRigs/eu.ts` |
| `src/mocks/guestBuilds/uk.ts` | `src/mocks/guestRigs/uk.ts` |
| `src/mocks/guestBuilds/us.ts` | `src/mocks/guestRigs/us.ts` |
| `src/mocks/guestBuilds/za.ts` | `src/mocks/guestRigs/za.ts` |
| `src/mocks/guestBuilds/personalityQuiz.ts` | `src/mocks/guestRigs/personalityQuiz.ts` |
| `src/mocks/guestBuilds/upgradeStories.ts` | `src/mocks/guestRigs/upgradeStories.ts` |
| `src/mocks/guestBuilds/types.ts` | `src/mocks/guestRigs/types.ts` |

**1.4.2 — Update type names**
- `type BuildHubData` → `type RigHubData`
- `type BuildCategory` → `type RigCategory`
- `type BuildDevice` → `type RigDevice`
- `type BuildMode` → `type RigMode`
- `type GuestBuild` → `type GuestRig`

**Comment:** These types describe the **rig entity** data structures. The mock data is for the rig hub, not the build process.

---

### Phase 1.5: Lib Files (Day 3)

**1.5.1 — Rename lib files and functions**

| Current | New | File |
|---------|-----|------|
| `src/lib/buildPhotos.ts` | `src/lib/rigPhotos.ts` | File rename |
| `loadAllSystemsAsync()` | `loadAllRigsAsync()` | `systemData.ts` |
| `setActiveSystemId()` | `setActiveRigId()` | `systemData.ts` |
| `getActiveSystemId()` | `getActiveRigId()` | `systemData.ts` |
| `seedCommunityLoads(systemId, buildType)` | `seedCommunityLoads(rigId, rigType)` | `communityLoadSeeder.ts` |
| `getBuildsForRegion()` | `getRigsForRegion()` | `guestBuilds/index.ts` |
| `getFeaturedBuild()` | `getFeaturedRig()` | `guestBuilds/index.ts` |
| `buildComparisonData()` | `rigComparisonData()` | `build-compare/page.tsx` |

**1.5.2 — Update `OffGridSystem` type aliases**
- `OffGridSystem` already has `type OffGridRig = OffGridSystem` alias in `systemData.ts`
- **Comment:** The `systemData.ts` file already created `OffGridRig` as an alias. We should **promote `OffGridRig` to the primary type name** and make `OffGridSystem` the alias (or deprecate it). This is the single most important type in the codebase.

**1.5.3 — Update `SYSTEMS_KEY` and related constants**
- `SYSTEMS_KEY` → `RIGS_KEY`
- `SYSTEM_TYPE_META` → `RIG_TYPE_META`
- `SYSTEM_TYPES` → `RIG_TYPES`
- **Comment:** These are the foundational type definitions. Changing them touches almost every file. Do this early in the wave so downstream changes have the correct names.

---

### Phase 1.6: Routes & Pages (Day 3-4)

**1.6.1 — Rename page files (zero redirects)**

| Current File | New File | Old Route | New Route |
|-------------|----------|-----------|-----------|
| `src/pages/build-compare/page.tsx` | `src/pages/rig-compare/page.tsx` | `/build-compare` | `/rig-compare` |
| `src/pages/nearby-builders/page.tsx` | `src/pages/nearby-rig-owners/page.tsx` | `/nearby-builders` | `/nearby-rig-owners` |

**1.6.2 — Update router config**
- Remove `/build-compare` route entirely
- Add `/rig-compare` route
- Remove `/nearby-builders` route entirely
- Add `/nearby-rig-owners` route
- Remove `/builds/:id` redirect entirely
- Remove `/my-builds/:id` redirect entirely
- **Comment:** Zero redirects means these old routes return 404. This is intentional — it forces the terminology shift to stick.

**1.6.3 — KEEP these routes as-is (verb meaning)**

| Route | File | Why Keep |
|-------|------|----------|
| `/build-guide` | `src/pages/build-guide/page.tsx` | Step-by-step construction guide |
| `/build-journal` | `src/pages/build-journal/page.tsx` | Journal of the physical build |
| `/build-guide-progress` | `src/pages/build-guide-progress/page.tsx` | Progress through the build guide |

**1.6.4 — Update `useRecentTools.ts` and `featureRegistry.ts`**
- `/build-compare` → `/rig-compare` in recent tools mapping
- `/nearby-builders` → `/nearby-rig-owners` in feature registry
- Update all preview images, descriptions, and related feature IDs

---

### Phase 1.7: Navigation & User-Facing Copy (Day 4)

**1.7.1 — Update `navData.ts`**

| Current | New | Why |
|---------|-----|-----|
| `"Step-by-step build instructions"` | `"Step-by-step installation instructions"` | "Build instructions" sounds like the entity |
| `"Find the right monitor for your build"` | `"Find the right monitor for your rig"` | Monitor is for the rig |
| `"Tasks, decisions & build progress"` | `"Tasks, decisions & project progress"` | Project hub tracks project progress |
| `"Community Builds"` | `"Community Rigs"` | Browsing rigs, not build processes |
| `"Browse real builds as templates"` | `"Browse real rigs as templates"` | Templates are rigs |
| `"Nearby Builders"` | `"Nearby Rig Owners"` | Finding rig owners, not builders actively building |
| `"Find builders near you"` | `"Find rig owners near you"` | Same reason |

**1.7.2 — KEEP in navData.ts**

| Current | Why Keep |
|---------|----------|
| `"Build Guide"` | The guide IS about the build process |
| `"Build Journal"` | The journal IS about the build process |
| `projects: ["/build-guide", ...]` | The array contains build-process pages |

**1.7.3 — Update `Breadcrumb.tsx`**
- `"build-wizard": "Build Wizard"` → `"rig-wizard": "Rig Wizard"`
- `"community-builds": "Community Rigs"` — already correct
- `"build-journal": "Build Journal"` — **KEEP**

**1.7.4 — Update `CommandPalette.tsx`**

| Current | New | Why |
|---------|-----|-----|
| `"Browse builds and ask questions"` | `"Browse rigs and ask questions"` | Community rigs |
| `"Find campsites scored for your build"` | `"Find campsites scored for your rig"` | Scored for the rig |
| `"Social feed, builds, events"` | `"Social feed, rigs, events"` | Community rigs |
| `keywords: ["builds"]` | `keywords: ["rigs"]` | Search for rigs |
| `"Personalised learning path for your build"` | `"Personalised learning path for your rig"` | Rig-aware learning |
| `"Side-by-side comparison of your builds"` | `"Side-by-side comparison of your rigs"` | Compare rigs |
| `"offgrid:open-create-build"` | `"offgrid:open-create-rig"` | Create a rig |
| `"Try searching for a tool name or build"` | `"Try searching for a tool name or rig"` | Search for rigs |

**1.7.5 — Update button labels across all components**

| Current | New | Found In |
|---------|-----|----------|
| `"Create Build"` / `"New Build"` | `"Create Rig"` / `"New Rig"` | `BuildContextBar`, `BuildSelectorModal` |
| `"My Builds"` | `"My Rigs"` | Multiple places |
| `"Build Completeness"` | `"Rig Completeness"` | `ProjectHub` |
| `"Build Progress"` | `"Rig Progress"` | `ProjectHub` stats |
| `"Switch Build"` | `"Switch Rig"` | `BuildContextBar` |
| `"Add Build"` | `"Add Rig"` | `BuildContextBar` |
| `"Share your build"` | `"Share your rig"` | `CommunityBuildsShowcase` |
| `"Every build shared helps someone"` | `"Every rig shared helps someone"` | `CommunityBuildsShowcase` |

---

### Phase 1.8: Admin Pages (Day 4)

**1.8.1 — Rename `VerifiedBuildsTab.tsx`**
- File: `VerifiedBuildsTab.tsx` → `VerifiedRigsTab.tsx`
- Labels: `"Verified Builds"` → `"Verified Rigs"`
- Variables: `builds` → `rigs`

**1.8.2 — Update `ContributorDrawer.tsx`**
- `builds` property → `rigs` property
- `"Builds (${contributor.builds})"` → `"Rigs (${contributor.rigs})"`
- `"No builds shared yet"` → `"No rigs shared yet"`

**1.8.3 — Update `UnifiedRecommendationList.tsx`**
- Update related file references: `BuildListPage.tsx` → `RigListPage.tsx`

---

### Phase 1.9: Achievements & Gamification (Day 5)

**1.9.1 — Update `achievements.ts`**

| Current | New | Why |
|---------|-----|-----|
| `id: "first_build"` | `id: "first_rig"` | Creating first rig |
| `"Reach 100% build progress"` | `"Reach 100% rig completeness"` | Completeness of the rig entity |
| `id: "build_publisher"` | `id: "rig_publisher"` | Publishing a rig to community |
| `conditionType: "build_progress"` | `conditionType: "rig_completeness"` | Metric is about the rig |
| `conditionType: "builds_published"` | `conditionType: "rigs_published"` | Count of published rigs |

**1.9.2 — KEEP in achievements.ts**
- `category: "builder"` — "Builder" is a **persona**, not a build entity. This stays.

---

### Phase 1.10: Project-Hub Page Copy (Day 5)

**1.10.1 — Update SEO and labels**

| Current | New | Context |
|---------|-----|---------|
| `"Your personal off-grid build project centre"` | `"Your personal off-grid rig project centre"` | SEO description |
| `"off-grid build project"` | `"off-grid rig project"` | SEO keywords |
| `"van build electrical"` | `"van conversion electrical"` | SEO keywords |
| `"Track your build"` | `"Track your rig"` | Page content |
| `"Your build is looking great"` | `"Your rig is looking great"` | Feedback text |
| `"where you are in your build"` | `"where you are with your rig"` | Context |

**1.10.2 — KEEP in project-hub**
- `"Build Journal"` link — the journal IS about the build process
- `"Build Guide"` link — the guide IS about the build process
- `"Build log entries"` — these ARE build log entries
- `"Open journal"` — opening the build journal
- `"build log — notes, milestones, photos"` — correct
- `"Document your build progress"` — correct
- `"Add your first note above to start your build log"` — correct

**Comment:** The project hub references the build process via links to the build journal and build guide. These references stay as "build" because they're about the process. The project hub itself tracks the overall **rig project** (the entity + its tasks).

---

## Wave 2: Database Schema Migration (Days 6-9)

### Phase 2.1: Add New Columns (Day 6)

**Strategy:** Add `rig_*` columns alongside existing `system_*` columns. Do NOT drop old columns yet. This allows Wave 1 frontend to continue working while we migrate.

**2.1.1 — Table: `saved_systems` → `saved_rigs`**

| Current Column | New Column | Type | Notes |
|---------------|------------|------|-------|
| `system_type` | `rig_type` | text | Same values (van, cabin, etc.) |
| `system_label` | `rig_label` | text | User-defined label |
| `system_color` | `rig_color` | text | Theme color |

**2.1.2 — Table: `profiles`**

| Current Column | New Column | Type |
|---------------|------------|------|
| `active_system_id` | `active_rig_id` | uuid (FK to saved_systems) |
| `wizard_completed_systems` | `wizard_completed_rigs` | jsonb |

**2.1.3 — All `system_id` FK columns → add `rig_id` alongside**

Affected tables: `ai_interactions`, `campsite_reports`, `community_posts`, `health_score_history`, `load_profiles`, `location_profiles`, `monitoring_connections`, `monitoring_readings`, `pending_upgrades`, `push_subscriptions`, `saved_quotes`, `soc_history`, `support_questions`, `support_tickets`, `trips`, `usage_logs`, `system_devices`, `system_loads`, `build_devices`, `build_journal_entries`, `build_photos`

**Comment:** Adding columns alongside existing ones is the safe migration pattern. The old `system_id` columns stay populated until Wave 3. New writes go to both columns. Reads prefer `rig_id`.

### Phase 2.2: Backfill Data (Day 7)

**2.2.1 — SQL backfill script**
```sql
-- Copy system_type to rig_type for all rows
UPDATE saved_systems SET rig_type = system_type WHERE rig_type IS NULL;
-- Copy system_id to rig_id for all affected tables
UPDATE ai_interactions SET rig_id = system_id WHERE rig_id IS NULL;
-- etc. for all tables
```

**2.2.2 — Edge function updates**
- Update all edge functions that read/write `system_*` columns to also handle `rig_*`
- Functions to update: `ask-my-system`, `diagnose-build`, `express-build-intake`, `fetch-monitoring-data`, `morning-briefing`, `validate-load`, `analyse-trip-result`, `generate-cheat-sheet`

### Phase 2.3: Table Renames (Day 8)

**2.3.1 — Rename tables**
- `saved_systems` → `saved_rigs`
- `sample_systems` → `sample_rigs`
- `community_builds` → `community_rigs` (already exists — merge strategy needed)

**2.3.2 — RLS policy updates**
- All RLS policies on renamed tables must be recreated
- `supabase/migrations/` — add migration SQL files

### Phase 2.4: Edge Function Renames (Day 9)

**2.4.1 — Rename edge function files**

| Current | New |
|---------|-----|
| `ask-my-system` | `ask-my-rig` |
| `diagnose-build` | `diagnose-rig` |
| `express-build-intake` | `express-rig-intake` |

**2.4.2 — Update internal references**
- Function names, logging, error messages
- Redeploy all three functions

---

## Wave 3: Cleanup & Verification (Days 10-14)

### Phase 3.1: Drop Old Columns (Day 10)

**3.1.1 — After confirming Wave 1 frontend reads from `rig_*` only**
- Drop `system_type`, `system_label`, `system_color` from `saved_rigs`
- Drop `system_id` from all tables that now have `rig_id`
- Drop `active_system_id`, `wizard_completed_systems` from `profiles`

**3.1.2 — Remove migration logic**
- Remove localStorage key migration code (30-day grace period expired)
- Remove event name listeners for old events

### Phase 3.2: Remove Deprecated Aliases (Day 11)

**3.2.1 — Remove from `systemData.ts`**
- Remove `OffGridSystem` alias (keep `OffGridRig` as primary)
- Remove `loadAllSystemsAsync` alias
- Remove `SYSTEMS_KEY` alias

**3.2.2 — Remove from components**
- Any remaining `systemId` props → `rigId`
- Any remaining `buildName` props → `rigName`

### Phase 3.3: Final Verification (Days 12-14)

**3.3.1 — Run verification greps**

```bash
# Should return ZERO results (all "build" nouns gone):
grep -r "BuildListPage" src/
grep -r "useActiveBuild" src/
grep -r "BuildSelectorModal" src/
grep -r "CompactBuildBar" src/
grep -r "BuildContextBar" src/
grep -r "BuildJourneyTimeline" src/
grep -r "BuildEvolutionTimeline" src/
grep -r "BuildersLikeYou[^L]" src/  # Exclude BuildersLikeYouLoads
grep -r "BuildForFriend" src/
grep -r "SampleBuildBanner" src/
grep -r "GuestBuildCompare" src/
grep -r "GuestBuildGallery" src/
grep -r "ShareableBuildCard" src/
grep -r "useBuildContext" src/
grep -r "useBuildLog" src/
grep -r "useBuildMilestones" src/
grep -r "useBuildPhotos" src/
grep -r "useBuildReadiness" src/
grep -r "offgrid_systems_v2" src/
grep -r "offgrid_active_system_id" src/
grep -r "offgrid_guest_build_id" src/
grep -r "offgrid_build_mode_" src/
grep -r "offgrid:active-build-changed" src/
grep -r "offgrid:open-create-build" src/

# Should ONLY show build-process references:
grep -r "BuildGuide" src/       # /build-guide page
grep -r "BuildJournal" src/     # /build-journal page
grep -r "BuildPhotoGallery" src/ # Photos of the build process
grep -r "BuildChecklist" src/   # Build checklist
grep -r "BuildCostEstimator" src/ # Cost estimator for the build

# Should show NO results (database columns migrated):
grep -r "system_type" src/      # Should be rig_type
grep -r "system_id" src/        # Should be rig_id
grep -r "active_system_id" src/ # Should be active_rig_id
```

**3.3.2 — Build verification**
- Run full TypeScript build
- Run lint checks
- Verify no broken imports
- Test all renamed routes manually

---

## Breaking Changes Summary

### URLs That Will 404 (Zero Redirects)

| Old URL | New URL | Impact |
|---------|---------|--------|
| `/build-compare` | `/rig-compare` | Anyone who bookmarked build comparison |
| `/nearby-builders` | `/nearby-rig-owners` | Anyone who bookmarked nearby builders |
| `/builds/:id` | **GONE** | Anyone with old shared links using `/builds/` |
| `/my-builds/:id` | **GONE** | Anyone with old shared links |

### localStorage Data Loss

Users will lose:
- Active rig selection (needs re-selection)
- Build mode preferences (resets to default)
- Build guide progress (resets to 0%)
- Guest rig ID (guest mode resets)

**Mitigation:** 30-day migration window where old keys are read and copied to new keys.

### Event Listener Breakage

Custom integrations or browser extensions listening for:
- `offgrid:active-build-changed` → must update to `offgrid:active-rig-changed`
- `offgrid:setup-saved` → must update to `offgrid:rig-saved`
- `offgrid:open-create-build` → must update to `offgrid:open-create-rig`

---

## What Stays as "Build" (The Exception List)

These are **intentionally kept** as "build" because they refer to the physical construction process:

### Pages (3)
- `/build-guide` — Step-by-step construction guide
- `/build-journal` — Journal of the physical build
- `/build-guide-progress` — Progress through the build guide

### Components (4)
- `BuildChecklist.tsx` — Checklist for physical build steps
- `BuildCostEstimator.tsx` — Cost of the physical build
- `BuildPhotoGallery.tsx` — Photos of the physical build process
- `BuildTab.tsx` — The "Build" tab inside rig hub (about the build process)

### Database Tables (4)
- `build_journal_entries` — Journal of the build process
- `build_photos` — Photos of the build process
- `build_guide_progress` — Progress through the build guide
- `build_devices` — Devices logged during the build process

### Hooks (0)
- None — all hooks were about the entity, not the process

### User-Facing Copy (instances within build-process context)
- "Build Guide" nav label
- "Build Journal" nav label
- "Build log entries" in project hub
- "Document your build progress" in project hub
- "Add your first note above to start your build log" in project hub

---

## Comments on Tricky Decisions

### Why NOT rename `/build-guide` to `/project-guide`?

The user initially considered Option A (everything "project"). I recommended Option C instead. Here's why:

1. **"Build Guide" is a well-understood concept** — Users know what a "build guide" is. "Project Guide" is ambiguous (could be about project management, not construction).
2. **The build process is a distinct phase** — Not all users are "building" right now. Some are planning, some are living in their rig. The build guide serves the active construction phase specifically.
3. **SEO and external links** — "Van build guide" is a high-volume search term. "Van project guide" is not.
4. **Internal consistency with "Build Journal"** — The journal pairs naturally with the guide. "Project Journal" sounds like a project management tool, not a construction log.

### Why is `BuildTab.tsx` kept but `BuildModeToggle.tsx` renamed?

- **BuildTab.tsx** — This tab inside the rig hub shows "Build Progress", links to `/build-guide` and `/build-journal`, and is fundamentally about the physical construction phase of a rig. It's a tab **about** the build process. Keep as `BuildTab`.
- **BuildModeToggle.tsx** — This toggle switches between "assessment" and "planning" modes for viewing a rig. The modes are about how you **view the rig entity**, not about the build process. Rename to `RigModeToggle`.

### Why is `system_devices` kept but `saved_systems` renamed?

- **`saved_systems` → `saved_rigs`** — This is the core entity table. It stores the rig identity (name, type, label, color). Rename is essential.
- **`system_devices` — KEEP** — Devices (battery, panels, MPPT, etc.) are components of the **electical system** inside the rig. The system is a sub-entity of the rig. "System devices" is semantically correct — it's about the electrical system, not the rig as a whole.
- **`system_loads` — KEEP** — Same reasoning — loads are part of the electrical system.

### Why is `community_builds` renamed but `builders` persona kept?

- **`community_builds` → `community_rigs`** — The table stores rigs that users have shared. "Builds" here is used as a noun for the entity. Rename to "rigs" for clarity.
- **`category: "builder"` — KEEP** — "Builder" refers to the **persona** of the user. A builder is someone who builds things. This is not using "build" as a noun for the entity. It's a role label.

### What about `build_status` field?

The `build_status` field on `saved_systems` stores values like "planning", "building", "built". This tracks which **phase of the build process** the rig is in. It's about the rig's lifecycle state.

**Options considered:**
1. Rename to `rig_status` — Too vague (could mean anything)
2. Rename to `rig_phase` — Better, but loses the build-process connection
3. **Keep as `build_status` — RECOMMENDED** — The field is specifically about the build process phase. "Build status = building" means "currently in the physical construction phase." This is the one database column that legitimately uses "build" as a verb/process reference.

**Verdict:** Keep `build_status` as-is. It's the correct semantic usage.

### What about `build_mode` (planning vs assessment)?

The `build_mode` field stores whether the user is in "planning" or "assessment" mode when viewing their rig.

**Options considered:**
1. Rename to `rig_mode` — The mode is about how you view the rig
2. Keep as `build_mode` — The modes are "planning" (before you build) vs "assessment" (after you build)

**Verdict:** Rename to `rig_mode`. The mode is about the rig's viewing context, not the build process itself. "Planning mode" and "assessment mode" are ways of interacting with the rig entity.

---

## Implementation Order (Recommended)

### Week 1: Frontend (Waves 1.1-1.10)
- Day 1: Hooks, localStorage, events
- Day 2: Feature components + rig-hub components
- Day 3: Lib files + routes/pages
- Day 4: Navigation copy + admin pages
- Day 5: Achievements + project-hub + final frontend pass

### Week 2: Database (Waves 2.1-2.4)
- Day 6: Add new columns alongside old
- Day 7: Backfill data + update edge functions
- Day 8: Rename tables + RLS policies
- Day 9: Rename edge function files + redeploy

### Week 3: Cleanup (Waves 3.1-3.3)
- Day 10: Drop old columns
- Day 11: Remove deprecated aliases
- Days 12-14: Verification greps + build checks + manual testing

---

## Success Criteria

- [ ] Zero instances of "BuildContextBar", "BuildSelectorModal", "CompactBuildBar" in codebase
- [ ] Zero instances of "useBuildContext", "useBuildLog", "useBuildMilestones", "useBuildPhotos", "useBuildReadiness" in codebase
- [ ] Zero instances of "offgrid_systems_v2", "offgrid_active_system_id" in codebase
- [ ] Zero instances of "offgrid:active-build-changed", "offgrid:open-create-build" in codebase
- [ ] `/build-compare` returns 404, `/rig-compare` works
- [ ] `/nearby-builders` returns 404, `/nearby-rig-owners` works
- [ ] `/build-guide`, `/build-journal`, `/build-guide-progress` still work unchanged
- [ ] All 40+ "build" as noun references in user-facing copy converted to "rig"
- [ ] Database reads from `rig_*` columns exclusively
- [ ] Edge functions `ask-my-rig`, `diagnose-rig`, `express-rig-intake` deployed
- [ ] Build passes clean with zero errors
- [ ] Manual spot-check of 10+ pages confirms correct terminology

---

## Risk Assessment

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| Missed instances of "build" noun | High | Medium | Verification grep checklist (Section 21 of audit) |
| Import path breakage | Medium | High | TypeScript build catches these immediately |
| Database migration data loss | Low | Critical | Add columns alongside, don't drop until verified |
| Edge function downtime | Medium | Medium | Deploy new functions before deleting old |
| User confusion from broken bookmarks | Medium | Medium | In-app announcement banner on first visit post-migration |
| localStorage migration fails | Low | Medium | 30-day dual-read window |
| SEO impact from URL changes | Medium | Medium | Update sitemap.xml, request re-indexing |

---

## Post-Migration Announcement (Suggested)

**In-app banner (first visit after migration):**
> "We've unified our terminology — your vehicles and units are now called 'rigs' everywhere. Some old bookmarks may need updating. Your Build Guide and Build Journal haven't changed."

**Update `sitemap.xml`:**
- Remove `/build-compare`, `/nearby-builders`
- Add `/rig-compare`, `/nearby-rig-owners`

**Update `public/_redirects`:**
- Delete all `/builds/*` and `/my-builds/*` redirects

---

*This plan is a living document. Updated 2026-04-30.*