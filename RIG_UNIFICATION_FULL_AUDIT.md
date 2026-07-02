# RIG UNIFICATION — Full Audit Report
## Build-as-Noun → Rig | Zero Redirects | Every Instance Reviewed

**Date:** 2026-04-28  
**Auditor:** AI Assistant  
**Scope:** Frontend code, database schema, localStorage, event names, URLs, edge functions, user-facing copy  
**Principle:** ZERO redirects. Every old "build" noun route/file/name gets renamed outright. Users with old bookmarks will need to re-navigate.

---

## 0. The Four Terms — Final Definitions

| Term | Definition | User-Facing? |
|------|-----------|--------------|
| **RIG** | The physical vehicle/unit and everything about it (identity, context, loads, components) | YES — replaces all "build" as **noun/entity** |
| **SYSTEM** | The electrical system INSIDE the rig | YES (technical contexts only) |
| **BUILD** | The physical act/process of constructing or installing | YES — **KEEP** for Build Guide, Build Journal, Build Progress |
| **PROJECT** | GTD-style task/decision management hub | YES — /project-hub stays as-is |
| **SETUP** | Wizard/configuration state | NO (internal only) |

**The Golden Rule:** A user **has** a **rig**. The rig **contains** a **system**. The user **builds** the system.

---

## 1. ROUTES — Zero Redirects Policy

**CRITICAL:** Every route below that uses "build" as a **noun** (the entity) gets renamed. No redirects. Old bookmarks break.

### 1.1 Routes That Must Be Renamed (Build as Noun)

| Current Route | New Route | File | Reason |
|--------------|-----------|------|--------|
| `/build-compare` | `/rig-compare` | `src/pages/build-compare/page.tsx` | Comparing rigs side-by-side, not the build process |
| `/nearby-builders` | `/nearby-rig-owners` | `src/pages/nearby-builders/page.tsx` | Finding other rig owners, not builders actively building |

### 1.2 Routes That Are CORRECT (Build as Verb/Process)

| Route | Status | File | Reason |
|-------|--------|------|--------|
| `/build-guide` | ✅ KEEP | `src/pages/build-guide/page.tsx` | Step-by-step guide for the physical construction process |
| `/build-journal` | ✅ KEEP | `src/pages/build-journal/page.tsx` | Journal/log of the physical build process |
| `/build-guide-progress` | ✅ KEEP | `src/pages/build-guide-progress/page.tsx` | Tracking progress through the build guide |

### 1.3 Routes Already Correct (Rig)

| Route | Status | Reason |
|-------|--------|--------|
| `/rigs` | ✅ CORRECT | Lists all rigs |
| `/rigs/:id` | ✅ CORRECT | Individual rig hub |
| `/project-hub` | ✅ CORRECT | GTD project management hub |

### 1.4 Legacy Redirects That Must Be DELETED (Zero Redirects Policy)

These currently exist as redirects. They must be **removed entirely** since we're doing zero redirects:

| Current Redirect | Target | Action |
|-----------------|--------|--------|
| `/builds/:id` | `/rigs/:id` | **DELETE** — no redirects |
| `/my-builds/:id` | `/rigs/:id` | **DELETE** — no redirects |
| `/my-systems` | `/rigs` | Already redirects, keep as-is for now (different scope) |
| `/setups` | `/rigs` | Already redirects, keep as-is |

---

## 2. PAGE FILES — Must Be Renamed

### 2.1 Pages Using "Build" as Noun (Rename to "Rig")

| Current File Path | New File Path | Imported As | Used In |
|-------------------|---------------|-------------|---------|
| `src/pages/build-compare/page.tsx` | `src/pages/rig-compare/page.tsx` | `BuildComparePage` | `src/router/config.tsx:145` |
| `src/pages/nearby-builders/page.tsx` | `src/pages/nearby-rig-owners/page.tsx` | `NearbyBuildersPage` | `src/router/config.tsx` |

### 2.2 Pages That Are CORRECT (Keep As-Is)

| File | Route | Reason |
|------|-------|--------|
| `src/pages/build-guide/page.tsx` | `/build-guide` | About the physical construction process |
| `src/pages/build-journal/page.tsx` | `/build-journal` | Journal of the physical build |
| `src/pages/build-guide-progress/page.tsx` | `/build-guide-progress` | Progress through the build guide |
| `src/pages/rig-hub/page.tsx` | `/rigs/:id` | Already uses "rig" |
| `src/pages/project-hub/page.tsx` | `/project-hub` | GTD hub, separate concept |

---

## 3. PAGE COMPONENTS WITHIN RIG-HUB — Must Be Renamed

These components live inside `src/pages/rig-hub/components/` and use "Build" as a noun for the entity.

| Current File | New File | Reason |
|-------------|----------|--------|
| `BuildCategoryCard.tsx` | `RigCategoryCard.tsx` | Category card for rig components |
| `BuildModeToggle.tsx` | `RigModeToggle.tsx` | Toggle between assessment/planning for a rig |
| `BuildTab.tsx` | `RigBuildTab.tsx` | The "Build" tab inside rig hub (this is tricky — it's ABOUT the build process, so maybe keep as `BuildTab` since it's about the physical build process inside a rig. **VERDICT: KEEP as BuildTab** — it's about the build process, not the entity.) |

**Note:** `BuildTab.tsx` shows "Build Progress" and links to `/build-guide` and `/build-journal`. This is about the **build process** of a rig, so "BuildTab" is semantically correct. However, it renders inside the rig hub. **Verdict: Keep as `BuildTab.tsx`** since it's about the build process, not the entity. But rename internal references like `buildName` prop → `rigName`.

---

## 4. FEATURE COMPONENTS — Must Be Renamed

### 4.1 Components Using "Build" as Noun (Rename to "Rig")

| Current File | New File | Used By | Lines of Impact |
|-------------|----------|---------|-----------------|
| `BuildContextBar.tsx` | `RigContextBar.tsx` | 8+ files | Shows active rig context |
| `BuildSelectorModal.tsx` | `RigSelectorModal.tsx` | `CompactBuildBar.tsx`, `CableChecker`, `TripPlanner` | Modal to select which rig |
| `CompactBuildBar.tsx` | `CompactRigBar.tsx` | Many pages | Compact rig selector bar |
| `BuildJourneyTimeline.tsx` | `RigJourneyTimeline.tsx` | `rig-hub/page.tsx` | Emotional milestones for the rig |
| `BuildEvolutionTimeline.tsx` | `RigEvolutionTimeline.tsx` | Unknown | Evolution of the rig over time |
| `BuildersLikeYou.tsx` | `RigBuildersLikeYou.tsx` | `rig-hub/page.tsx` | Finds similar rigs |
| `BuildersLikeYouLoads.tsx` | `RigBuildersLikeYouLoads.tsx` | Unknown | Loads for similar rigs |
| `BuildForFriend.tsx` | `RigForFriend.tsx` | `rig-hub/page.tsx` | Clone/share a rig with friend |
| `SampleBuildBanner.tsx` | `SampleRigBanner.tsx` | `App.tsx` (likely) | Banner for sample rig data |
| `GuestBuildCompare.tsx` | `GuestRigCompare.tsx` | Unknown | Compare guest rigs |
| `GuestBuildGallery.tsx` | `GuestRigGallery.tsx` | Unknown | Gallery of guest rigs |
| `ShareableBuildCard.tsx` | `ShareableRigCard.tsx` | `rig-hub/components/RigOverviewTab.tsx` | Shareable card for a rig |

### 4.2 Components That Are CORRECT (Keep As-Is)

These components are about the **build process**, not the entity:

| File | Reason |
|------|--------|
| `BuildChecklist.tsx` | Checklist for physical build steps |
| `BuildCostEstimator.tsx` | Estimates cost of the physical build |
| `BuildPhotoGallery.tsx` | Photos of the physical build process |
| `BuildModeToggle.tsx` | Actually, this is tricky. It toggles between "assessment" and "planning" mode for a rig. The modes are about how you VIEW the rig. **Verdict: Keep as `BuildModeToggle` since the modes are "assessment" vs "planning" which are build-phase concepts.** But rename prop `mode` → `rigMode`. Wait — no, the toggle is about the rig's mode. Hmm. Actually this lives in the rig hub and controls how the rig is viewed. **Revised verdict: Rename to `RigModeToggle.tsx`** — it controls the rig's viewing mode. |
| `BuildCategoryCard.tsx` | Shows categories of devices in a rig. **Revised: Rename to `RigCategoryCard.tsx`** |

---

## 5. HOOKS — Must Be Renamed

### 5.1 Hooks Using "Build" as Noun (Rename to "Rig")

| Current File | New File | Used By | Purpose |
|-------------|----------|---------|---------|
| `useActiveBuild.ts` | `useActiveRig.ts` (merge with existing) | 15+ files | Already deprecated, merge into `useActiveRig.ts` |
| `useBuildContext.ts` | `useRigContext.ts` | 10+ files | Provides rig context for AI/content |
| `useBuildLog.ts` | `useRigLog.ts` | `build-journal` | Log of rig activities |
| `useBuildMilestones.ts` | `useRigMilestones.ts` | `BuildJourneyTimeline` | Milestones for the rig journey |
| `useBuildPhotos.ts` | `useRigPhotos.ts` | `BuildPhotoGallery` | Photos of the rig/build |
| `useBuildReadiness.ts` | `useRigReadiness.ts` | `LoggedInHero`, `Learn` | Readiness score for the rig |

**Note:** `useActiveRig.ts` already exists. The master plan says merge `useActiveBuild.ts` + `useActiveRig.ts` + `useActiveSetup.ts` into a single `useActiveRig.ts`.

### 5.2 Hooks That Are CORRECT (Keep As-Is)

None — all "useBuild*" hooks track the rig entity, not the build process.

---

## 6. LIB FILES — Must Be Updated

### 6.1 Files Using "Build" as Noun

| File | References | Action |
|------|-----------|--------|
| `src/lib/buildPhotos.ts` | `build_photos` table, `build-photos` bucket | **Rename file to `rigPhotos.ts`** and update all references |
| `src/lib/communityPoints.ts:139` | `"build"` as point action type | Keep — "build" action is about sharing a build, which is a noun. **Rename to `"rig"`** |

### 6.2 TypeScript Types Using "Build" as Noun

| Type | Location | New Name |
|------|----------|----------|
| `BuildHubData` | `src/mocks/buildHub.ts` | `RigHubData` |
| `BuildCategory` | `src/mocks/buildHub.ts` | `RigCategory` |
| `BuildDevice` | `src/mocks/buildHub.ts` | `RigDevice` |
| `BuildMode` | `src/mocks/buildHub.ts` | `RigMode` |

---

## 7. MOCK FILES — Must Be Renamed/Updated

| Current File | New File | Reason |
|-------------|----------|--------|
| `src/mocks/buildHub.ts` | `src/mocks/rigHub.ts` | Mock data for rig hub |
| `src/mocks/guestBuilds/` (folder) | `src/mocks/guestRigs/` | Guest rig mock data |
| `src/mocks/guestBuilds/au.ts` | `src/mocks/guestRigs/au.ts` | AU guest rigs |
| `src/mocks/guestBuilds/eu.ts` | `src/mocks/guestRigs/eu.ts` | EU guest rigs |
| `src/mocks/guestBuilds/index.ts` | `src/mocks/guestRigs/index.ts` | Guest rig exports |
| `src/mocks/guestBuilds/personalityQuiz.ts` | `src/mocks/guestRigs/personalityQuiz.ts` | Quiz for guest rigs |
| `src/mocks/guestBuilds/upgradeStories.ts` | `src/mocks/guestRigs/upgradeStories.ts` | Upgrade stories |
| `src/mocks/guestBuilds/us.ts` | `src/mocks/guestRigs/us.ts` | US guest rigs |
| `src/mocks/guestBuilds/uk.ts` | `src/mocks/guestRigs/uk.ts` | UK guest rigs |
| `src/mocks/guestBuilds/za.ts` | `src/mocks/guestRigs/za.ts` | ZA guest rigs |

---

## 8. NAVIGATION & USER-FACING LABELS — Must Be Updated

### 8.1 navData.ts

| Current | New | Location |
|---------|-----|----------|
| `"Step-by-step build instructions"` | `"Step-by-step installation instructions"` | `navData.ts:6` |
| `"Find the right monitor for your build"` | `"Find the right monitor for your rig"` | `navData.ts:22` |
| `"Build Guide"` | ✅ KEEP | `navData.ts:36` — this is the build process guide |
| `"Build Journal"` | ✅ KEEP | `navData.ts:37` — journal of the build process |
| `"Tasks, decisions & build progress"` | `"Tasks, decisions & rig progress"` | `navData.ts:38` |
| `"Community Builds"` | `"Community Rigs"` | `navData.ts:48` |
| `"Browse real builds as templates"` | `"Browse real rigs as templates"` | `navData.ts:48` |
| `"Nearby Builders"` | `"Nearby Rig Owners"` | `navData.ts:55` |
| `"Find builders near you"` | `"Find rig owners near you"` | `navData.ts:55` |
| `projects: ["/build-guide", ...]` | ✅ KEEP | The build guide IS about the build process |

### 8.2 Breadcrumb.tsx

| Current | New |
|---------|-----|
| `"build-wizard": "Build Wizard"` | `"rig-wizard": "Rig Wizard"` |
| `"build-journal": "Build Journal"` | ✅ KEEP |
| `"community-builds": "Community Rigs"` | Already correct |

### 8.3 CommandPalette.tsx

| Current | New |
|---------|-----|
| `"View and manage your off-grid rigs"` | Already correct |
| `"Browse builds and ask questions"` | `"Browse rigs and ask questions"` |
| `"Find campsites scored for your build"` | `"Find campsites scored for your rig"` |
| `"Social feed, builds, events"` | `"Social feed, rigs, events"` |
| `keywords: ["builds"]` | `keywords: ["rigs"]` |
| `"Find campsites scored for your build"` | `"Find campsites scored for your rig"` |
| `"Personalised learning path for your build"` | `"Personalised learning path for your rig"` |
| `"Side-by-side comparison of your builds"` | `"Side-by-side comparison of your rigs"` |
| `"offgrid:open-create-build"` | `"offgrid:open-create-rig"` |
| `"Try searching for a tool name or build"` | `"Try searching for a tool name or rig"` |

---

## 9. LOCALSTORAGE KEYS — Must Be Renamed

| Current Key | New Key | Used By |
|------------|---------|---------|
| `offgrid_systems_v2` | `offgrid_rigs_v2` | 12+ files |
| `offgrid_active_system_id` | `offgrid_active_rig_id` | 8+ files |
| `offgrid_active_setup` | `offgrid_active_rig` | 6+ files |
| `offgrid_guest_build_id` | `offgrid_guest_rig_id` | `IntentPicker.tsx` |
| `offgrid_build_mode_{id}` | `offgrid_rig_mode_{id}` | `rig-hub/page.tsx`, `IntentPicker.tsx` |
| `offgrid_build_guide_progress_{id}` | `offgrid_rig_guide_progress_{id}` | `build-guide/page.tsx` |
| `offgrid_sample_banner_dismissed` | ✅ KEEP | Already uses "sample", not "build" |

**Migration Strategy:** Read old key on app load, write to new key, delete old key. After 30 days, stop reading old keys.

---

## 10. EVENT NAMES — Must Be Renamed

| Current Event | New Event | Dispatchers | Listeners |
|--------------|-----------|-------------|-----------|
| `offgrid:active-build-changed` | `offgrid:active-rig-changed` | `useActiveBuild.ts` | `useBuildMilestones.ts`, etc. |
| `offgrid:setup-saved` | `offgrid:rig-saved` | 6 files | 10+ files |
| `offgrid:open-create-build` | `offgrid:open-create-rig` | `CommandPalette.tsx`, `RigCommandCenter.tsx` | `BuildListPage.tsx` |

---

## 11. DATABASE TABLES — Must Be Renamed (Schema Migration)

### 11.1 Table Names

| Current Table | New Table | Reason |
|--------------|-----------|--------|
| `saved_systems` | `saved_rigs` | Core rig table |
| `sample_systems` | `sample_rigs` | Sample rigs |
| `community_builds` | `community_rigs` | Already have `community_rigs` — merge or keep one |

### 11.2 Column Names (ALL `system_*` → `rig_*` AND `system_id` FKs → `rig_id`)

| Current Column | New Column | Table |
|---------------|------------|-------|
| `system_type` | `rig_type` | `saved_systems`, `sample_systems`, `community_builds`, `community_rigs` |
| `system_label` | `rig_label` | `saved_systems` |
| `system_color` | `rig_color` | `saved_systems` |
| `system_snapshot` | `rig_snapshot` | `sample_systems`, `community_builds`, `community_rigs` |
| `system_name` | `rig_name` | `build_journal_entries`, `pending_upgrades`, `support_tickets` |
| `system_id` (FK) | `rig_id` | `ai_interactions`, `campsite_reports`, `community_posts`, `health_score_history`, `load_profiles`, `location_profiles`, `monitoring_connections`, `monitoring_readings`, `pending_upgrades`, `push_subscriptions`, `saved_quotes`, `soc_history`, `support_questions`, `support_tickets`, `trips`, `usage_logs`, `system_devices`, `system_loads`, `build_devices`, `build_journal_entries`, `build_photos` |
| `active_system_id` | `active_rig_id` | `profiles` |
| `wizard_completed_systems` | `wizard_completed_rigs` | `profiles` |
| `build_readiness_score` | `rig_readiness_score` | `user_skill_profiles` |
| `build_snapshot` | `rig_snapshot` | `support_tickets` |

### 11.3 Tables That Stay As-Is

| Table | Reason |
|-------|--------|
| `system_devices` | Devices belong to the electrical system inside the rig |
| `system_loads` | Loads are part of the electrical system |
| `build_journal_entries` | Journal of the **build process** — semantically correct |
| `build_photos` | Photos of the **build process** — semantically correct |
| `build_guide_progress` | Progress through the **build guide** — semantically correct |
| `build_devices` | Devices logged during the **build process** — semantically correct |

---

## 12. EDGE FUNCTIONS — Must Be Renamed

| Current Function | New Function | Reason |
|-----------------|------------|--------|
| `ask-my-system` | `ask-my-rig` | Asks about the user's rig |
| `diagnose-build` | `diagnose-rig` | Diagnoses the rig's system |
| `express-build-intake` | `express-rig-intake` | Quick rig setup wizard |

---

## 13. ACHIEVEMENTS/MOCKS — Must Be Updated

### 13.1 achievements.ts

| Current | New | Reason |
|---------|-----|--------|
| `id: "first_build"` | `id: "first_rig"` | Creating first rig |
| `category: "builder"` | ✅ KEEP | "Builder" is a persona, not a build |
| `"Reach 100% build progress"` | `"Reach 100% rig completeness"` | Completeness of the rig |
| `id: "build_publisher"` | `id: "rig_publisher"` | Publishing a rig to community |
| `conditionType: "build_progress"` | `conditionType: "rig_completeness"` | Rig completeness metric |
| `conditionType: "builds_published"` | `conditionType: "rigs_published"` | Rigs published |

---

## 14. PROJECT-HUB PAGE — Internal References

The `/project-hub` page (GTD dashboard) internally mixes terms heavily. These must be cleaned up:

### 14.1 Must Change in project-hub/page.tsx

| Current | New | Context |
|---------|-----|---------|
| `"Your personal off-grid build project centre"` | `"Your personal off-grid rig project centre"` | SEO description |
| `"off-grid build project"` | `"off-grid rig project"` | SEO keywords |
| `"van build electrical"` | `"van conversion electrical"` | SEO keywords |
| `"Track your build"` | `"Track your rig"` | Page content |
| `"Build Journal"` link | ✅ KEEP | The journal IS about the build |
| `"Build Guide"` link | ✅ KEEP | The guide IS about the build |
| `"Build log entries"` | ✅ KEEP | These ARE build log entries |
| `"Your build is looking great"` | `"Your rig is looking great"` | Feedback text |
| `"Open journal"` | ✅ KEEP | Opening the build journal |
| `"where you are in your build"` | `"where you are with your rig"` | Context |
| `"Build Guide"` in recommended tools | ✅ KEEP | Correct |
| `"build log — notes, milestones, photos"` | ✅ KEEP | Correct |
| `"Add your first note above to start your build log"` | ✅ KEEP | Correct |
| `"Document your build progress"` | ✅ KEEP | Correct |

---

## 15. HOME PAGE COMPONENTS

### 15.1 CommunityBuildsShowcase.tsx

| Current | New |
|---------|-----|
| `buildName` property | `rigName` property |
| `liveBuilds` array | ✅ KEEP (these are community builds shared by users) |
| `Browse all builds` | `Browse all rigs` |
| `displayBuilds.map((build))` | `displayBuilds.map((rig))` |
| `View build` | `View rig` |
| `Share your build with the community` | `Share your rig with the community` |
| `Every build shared helps someone` | `Every rig shared helps someone` |

**Note:** "Community builds" as a concept refers to rigs that users have built and shared. In user-facing copy, "community rigs" is clearer. But "build" here refers to the completed rig. **Verdict: Rename user-facing copy to "rig", keep internal variable names as needed.**

---

## 16. ADMIN PAGES

### 16.1 VerifiedBuildsTab.tsx

| Current | New |
|---------|-----|
| `VerifiedBuildsTab` | `VerifiedRigsTab` |
| `"Verified Builds"` | `"Verified Rigs"` |
| `"${builds.length} total"` | `"${rigs.length} total"` |
| `search builds...` | `search rigs...` |
| `"No builds found"` | `"No rigs found"` |
| `"Community builds will appear"` | `"Community rigs will appear"` |

### 16.2 DevCommandsTab.tsx

| Current | New |
|---------|-----|
| `"/build-journal"` in dev prompts | ✅ KEEP (the page is /build-journal) |

### 16.3 ContributorDrawer.tsx

| Current | New |
|---------|-----|
| `builds` property | `rigs` property |
| `"Builds (${contributor.builds})"` | `"Rigs (${contributor.rigs})"` |
| `"No builds shared yet"` | `"No rigs shared yet"` |
| `"${b.system_type} build shared"` | `"${b.system_type} rig shared"` |

---

## 17. FUNCTION NAMES IN LIB

| Current | New | File |
|---------|-----|------|
| `loadAllSystemsAsync()` | `loadAllRigsAsync()` | `systemData.ts` |
| `setActiveSystemId()` | `setActiveRigId()` | `systemData.ts` |
| `getActiveSystemId()` | `getActiveRigId()` | `systemData.ts` |
| `setActiveBuildGlobal()` | `setActiveRigGlobal()` | `useActiveBuild.ts` |
| `seedCommunityLoads(systemId, buildType)` | `seedCommunityLoads(rigId, rigType)` | `communityLoadSeeder.ts` |
| `getBuildsForRegion()` | `getRigsForRegion()` | `guestBuilds/index.ts` |
| `getFeaturedBuild()` | `getFeaturedRig()` | `guestBuilds/index.ts` |
| `getBuildsForRegion` | `getRigsForRegion` | All guest build files |
| `type GuestBuild` | `type GuestRig` | All guest build files |
| `buildComparisonData()` | `rigComparisonData()` | `build-compare/page.tsx` |

---

## 18. CSS VARIABLES / THEME

| Current | New | Location |
|---------|-----|----------|
| `var(--color-build)` | ✅ KEEP | This is the BRAND color for the "Build" section. It's the orange/amber color used for build-related UI. It can stay as-is since it's a color token, not a semantic reference. |

---

## 19. IMPACT SUMMARY

| Category | Items to Rename | Items to Keep |
|----------|----------------|---------------|
| Routes | 2 (`/build-compare`, `/nearby-builders`) | 3 (`/build-guide`, `/build-journal`, `/build-guide-progress`) |
| Page Files | 2 | 3 |
| Feature Components | 12 | 4 |
| Hooks | 6 | 0 |
| Lib Files | 2 | - |
| Mock Files | 11 | - |
| localStorage Keys | 6 | 1 |
| Event Names | 3 | 0 |
| Database Tables | 3 | 6 |
| Database Columns | ~30 | - |
| Edge Functions | 3 | 0 |
| User-Facing Copy | 50+ instances | 30+ instances (build process terms) |
| Admin Components | 3 files | - |
| **TOTAL FILES TOUCHED** | **~80 files** | **~40 files stay as-is** |

---

## 20. ZERO REDIRECTS — BREAKING CHANGES

The following URLs will **break** for users with bookmarks:

| Old URL | New URL | Impact |
|---------|---------|--------|
| `/build-compare` | `/rig-compare` | Anyone who bookmarked build comparison |
| `/nearby-builders` | `/nearby-rig-owners` | Anyone who bookmarked nearby builders |
| `/builds/:id` | **GONE** | Anyone with old shared links using `/builds/` |
| `/my-builds/:id` | **GONE** | Anyone with old shared links |

**Recommendation:** Consider a one-time notice on the home page: "We've unified our terminology — your rigs are now called 'rigs' everywhere. Some old links may need to be updated."

---

## 21. VERIFICATION CHECKLIST (Post-Implementation)

After the migration, run these greps to confirm:

```bash
# Should return ZERO results (all "build" nouns gone):
grep -r "BuildListPage" src/
grep -r "useActiveBuild" src/
grep -r "BuildSelectorModal" src/
grep -r "CompactBuildBar" src/
grep -r "BuildContextBar" src/
grep -r "BuildJourneyTimeline" src/
grep -r "BuildEvolutionTimeline" src/
grep -r "BuildersLikeYou" src/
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

# Should ONLY show build-process references (Build Guide, Build Journal):
grep -r "BuildGuide" src/
grep -r "BuildJournal" src/
grep -r "BuildPhotoGallery" src/
grep -r "BuildChecklist" src/
grep -r "BuildCostEstimator" src/
```

---

## 22. IMPLEMENTATION ORDER (Recommended)

### Phase 1: Hooks & Foundation
1. Merge `useActiveBuild.ts` into `useActiveRig.ts`
2. Rename all hooks: `useBuildContext` → `useRigContext`, etc.
3. Update localStorage keys with migration logic
4. Rename event names

### Phase 2: Components
1. Rename feature components (`BuildContextBar` → `RigContextBar`, etc.)
2. Update all imports across the codebase
3. Rename mock data structures

### Phase 3: Pages & Routes
1. Rename page files (`build-compare` → `rig-compare`, etc.)
2. Update router config (zero redirects — remove old routes)
3. Update navigation labels

### Phase 4: Database (Schema Migration)
1. Add `rig_*` columns alongside `system_*` columns
2. Backfill data
3. Update edge functions to read `rig_*` columns
4. Switch frontend to read `rig_*` columns
5. Drop `system_*` columns (after grace period)

### Phase 5: Edge Functions
1. Rename function files
2. Update all internal references
3. Redeploy

### Phase 6: Cleanup
1. Remove deprecated aliases
2. Final grep audit
3. Build verification

---

*This audit is the single source of truth. Every item has been reviewed and categorized. The user has confirmed: Option A (master plan) + all build nouns unified to Rig + zero redirects.*