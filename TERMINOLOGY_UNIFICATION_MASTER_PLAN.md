# Terminology Unification Master Plan
# Platform-Wide "Rig / System / Build / Setup" Cleanup

**Date:** 2026-04-27
**Status:** Audit Complete — Ready for Implementation
**Scope:** Frontend code, database schema, localStorage, event names, URLs, edge functions, user-facing copy

---

## 1. The Four Terms — Defined Once and For All

| Term | Definition | User-Facing? | Example |
|------|-----------|--------------|---------|
| **RIG** | The physical vehicle/unit and everything about it (identity, context, loads, components) | YES | "My van", "The cabin", "Weekend Warrior" |
| **SYSTEM** | The electrical/solar system INSIDE the rig (battery, solar, MPPT, inverter, cables) | YES (in technical contexts) | "Your 12V system", "system voltage", "system health" |
| **BUILD** | The physical act/process of constructing or installing the system | YES | "Build status: planning", "Build Guide", "Build Journal" |
| **SETUP** | The wizard/configuration state (internal developer term) | NO — never user-facing | `useActiveSetup` hook, `SetupContextStrip` component |

### The Golden Rule
> A user **has** a **rig**. The rig **contains** a **system**. The user **builds** the system. The wizard tracks the **setup** state.

---

## 2. Current State — The Damage Report

### 2.1 Database Schema Contradictions

**Table: `saved_systems`** (THE core table — stores rigs)
- `system_type` → should be `rig_type`
- `system_label` → should be `rig_label`
- `system_color` → should be `rig_color`
- `build_status` → CORRECT (physical build state)
- `build_mode` → CORRECT (assessment vs planning)
- No `rig_*` columns exist

**Table: `profiles`**
- `active_system_id` → should be `active_rig_id`
- `rig_count` → CORRECT
- `show_rig_in_profile` → CORRECT
- `wizard_completed_systems` → should be `wizard_completed_rigs`

**Table: `system_devices`** (devices inside a rig)
- `setup_id` → should be `rig_id`
- Table name itself is OK (devices belong to the system)

**Table: `system_loads`**
- `system_id` → should be `rig_id`
- Table name: OK (loads are part of the system)

**Table: `build_devices`**
- `setup_id` → should be `rig_id`
- Table name: ambiguous — stores devices logged during the build process

**Table: `build_journal_entries`**
- `system_id` → should be `rig_id`
- `system_name` → should be `rig_name`
- Table name: CORRECT (journal of the build process)

**Table: `build_photos`**
- `system_id` → should be `rig_id`
- Table name: CORRECT (photos of the build process)

**Table: `sample_systems`**
- `system_type` → should be `rig_type`
- `system_snapshot` → should be `rig_snapshot`
- Table name: should be `sample_rigs`

**Table: `community_builds`**
- `system_snapshot` → should be `rig_snapshot`
- `system_type` → should be `rig_type`
- Table name: should be `community_rigs` (already have `community_rigs` table!)

**Table: `community_rigs`**
- `system_snapshot` → should be `rig_snapshot`
- `system_type` → should be `rig_type`
- This table already uses "rig" in the name — good

**Other tables with `system_id` columns** (all should become `rig_id`):
- `ai_interactions.system_id`
- `campsite_reports.system_id`
- `community_posts.system_id`
- `community_questions.system_type`
- `health_score_history.system_id`
- `load_profiles.system_id`
- `location_profiles.system_id`
- `monitoring_connections.system_id`
- `monitoring_readings.system_id`
- `pending_upgrades.system_id`
- `pending_upgrades.system_name`
- `push_subscriptions.system_id`
- `saved_quotes.system_id`
- `soc_history.system_id`
- `support_questions.system_id`
- `support_tickets.system_id`
- `support_tickets.system_name`
- `support_tickets.system_type`
- `support_tickets.system_voltage`
- `support_tickets.build_snapshot` → should be `rig_snapshot`
- `trips.system_id`
- `usage_logs.system_id`
- `user_skill_profiles.build_readiness_score` → should be `rig_readiness_score`

### 2.2 Frontend File Names — The Confusion Grid

**Files that should be renamed (Build as noun → Rig):**

| Current File | Should Be | Reason |
|-------------|-----------|--------|
| `src/pages/rig-hub/BuildListPage.tsx` | `RigListPage.tsx` | At `/rigs`, lists rigs |
| `src/hooks/useActiveBuild.ts` | `useActiveRig.ts` | Already have `useActiveRig.ts` — merge them |
| `src/components/feature/BuildSelectorModal.tsx` | `RigSelectorModal.tsx` | Selects a rig |
| `src/components/feature/CompactBuildBar.tsx` | `CompactRigBar.tsx` | Shows active rig |
| `src/components/feature/BuildContextBar.tsx` | `RigContextBar.tsx` | Shows rig context |
| `src/components/feature/BuildJourneyTimeline.tsx` | `RigJourneyTimeline.tsx` | Shows rig journey |
| `src/components/feature/BuildEvolutionTimeline.tsx` | `RigEvolutionTimeline.tsx` | Shows rig evolution |
| `src/components/feature/BuildersLikeYou.tsx` | `RigBuildersLikeYou.tsx` | Finds similar rigs |
| `src/components/feature/BuildersLikeYouLoads.tsx` | `RigBuildersLikeYouLoads.tsx` | Loads for similar rigs |
| `src/pages/dashboard/components/BuildItTab.tsx` | `RigItTab.tsx` | Dashboard tab for rigs |
| `src/pages/dashboard/components/BuildMode.tsx` | `RigMode.tsx` | Dashboard rig mode |
| `src/pages/dashboard/components/BuildTypeMap.tsx` | `RigTypeMap.tsx` | Map of rig types |
| `src/pages/learn/components/BuildContextHero.tsx` | `RigContextHero.tsx` | Hero for rig context |
| `src/pages/learn/components/BuildReadinessCard.tsx` | `RigReadinessCard.tsx` | Readiness for rig |
| `src/pages/learn-hub/components/BuildLearningPath.tsx` | `RigLearningPath.tsx` | Learning path for rigs |
| `src/pages/my-systems/components/BuildCompleteCard.tsx` | `RigCompleteCard.tsx` | Rig completion card |
| `src/pages/my-systems/components/BuildDiagnosisCard.tsx` | `RigDiagnosisCard.tsx` | Rig diagnosis card |
| `src/pages/my-systems/components/BuildSpecPrivacyToggle.tsx` | `RigSpecPrivacyToggle.tsx` | Rig privacy toggle |
| `src/pages/my-systems/components/dashboard/BuildJournalCard.tsx` | `RigJournalCard.tsx` | Rig journal card |

**Files that should be renamed (System → Rig when referring to the entity):**

| Current File | Should Be | Reason |
|-------------|-----------|--------|
| `src/pages/my-systems/components/SystemDashboard.tsx` | `RigDashboard.tsx` | Dashboard for a rig |
| `src/pages/my-systems/components/SystemDetail.tsx` | `RigDetail.tsx` | Detail view of a rig |
| `src/pages/my-systems/components/SystemHealthScore.tsx` | `RigHealthScore.tsx` | Health of a rig |
| `src/pages/my-systems/components/SystemNotes.tsx` | `RigNotes.tsx` | Notes on a rig |
| `src/pages/my-systems/components/SystemExport.tsx` | `RigExport.tsx` | Export rig data |
| `src/pages/my-systems/components/SystemImport.tsx` | `RigImport.tsx` | Import rig data |
| `src/pages/my-systems/components/SystemCompareModal.tsx` | `RigCompareModal.tsx` | Compare rigs |
| `src/pages/my-systems/components/SystemCharts.tsx` | `RigCharts.tsx` | Charts for rig |
| `src/pages/my-systems/components/SystemBirthCertificate.tsx` | `RigBirthCertificate.tsx` | Rig birth certificate |
| `src/pages/my-systems/components/dashboard/SystemReadinessRing.tsx` | `RigReadinessRing.tsx` | Rig readiness |
| `src/pages/my-systems/components/dashboard/SystemDashboardWidgets.tsx` | `RigDashboardWidgets.tsx` | Rig dashboard widgets |
| `src/pages/profile/components/SystemPreferences.tsx` | `RigPreferences.tsx` | Rig preferences |
| `src/components/feature/SystemContextBanner.tsx` | `RigContextBanner.tsx` | Rig context banner |
| `src/components/feature/SystemBirthCertificate.tsx` | `RigBirthCertificate.tsx` | Rig birth certificate |
| `src/components/feature/SystemCharts.tsx` | `RigCharts.tsx` | Rig charts |
| `src/components/feature/SystemDiagram.tsx` | `RigDiagram.tsx` | Rig system diagram |
| `src/components/feature/SmartSystemPicker.tsx` | `SmartRigPicker.tsx` | Pick a rig |
| `src/pages/home/components/SystemHealthHomeCard.tsx` | `RigHealthHomeCard.tsx` | Home card for rig health |

**Files that should be renamed (Setup → internal only, not user-facing):**

| Current File | Should Be | Reason |
|-------------|-----------|--------|
| `src/pages/setup/components/SetupEntryModal.tsx` | `RigWizardEntryModal.tsx` | Entry modal for rig wizard |
| `src/pages/setup/components/SetupPrintView.tsx` | `RigPrintView.tsx` | Print view of rig |
| `src/pages/loads/components/SetupProfileManager.tsx` | `RigProfileManager.tsx` | Manages rig profiles |
| `src/pages/component-wizard/components/SetupContextStrip.tsx` | `RigContextStrip.tsx` | Context strip for rig |
| `src/pages/build-wizard/sections/SetupSectionOverlay.tsx` | `RigSectionOverlay.tsx` | Overlay for rig section |
| `src/components/feature/SetupOnboardingWizard.tsx` | `RigOnboardingWizard.tsx` | Onboarding for rigs |
| `src/pages/my-systems/components/SetupChecklist.tsx` | `RigChecklist.tsx` | Checklist for rig |
| `src/pages/my-systems/components/dashboard/SetupProgressCard.tsx` | `RigProgressCard.tsx` | Progress card for rig |
| `src/pages/my-systems/components/dashboard/SetupProgressStrip.tsx` | `RigProgressStrip.tsx` | Progress strip for rig |

**Files that are CORRECT (keep as-is):**

| File | Why It's Correct |
|------|-----------------|
| `BuildTab.tsx` | About the physical build process |
| `BuildGuideWidget.tsx` | Widget linking to build guide |
| `BuildPhotoGallery.tsx` | Photos of the physical build |
| `BuildChecklist.tsx` | Checklist for physical build steps |
| `BuildCostEstimator.tsx` | Estimates cost of the build |
| `BuildModeToggle.tsx` | Toggles assessment vs planning mode |
| `SystemStatusOrb.tsx` | Status orb for the electrical system |
| `SystemDiagramPreview.tsx` | Preview of the electrical system diagram |
| `SourceControllerPair.tsx` | Pairing sources and controllers (system-level) |
| `InstallGuidePanel.tsx` | Installation guide (system-level) |
| `CableRunsSection.tsx` | Cable runs (system-level) |
| `EquipmentDrawer.tsx` | Equipment drawer (system-level) |
| `EquipmentEditor.tsx` | Equipment editor (system-level) |
| `EquipmentSummary.tsx` | Equipment summary (system-level) |

### 2.3 Hooks — Three Hooks Doing The Same Thing

| Hook | Tracks | Stores To | Used By |
|------|--------|-----------|---------|
| `useActiveBuild` | "active build" | localStorage `offgrid_active_system_id` + Supabase `user_preferences.active_build_id` | 15+ files |
| `useActiveRig` | "active rig" | Supabase `profiles.active_system_id` | 3 files |
| `useActiveSetup` | "active setup" | localStorage `offgrid_active_setup` | 8 files |

**All three track the same `saved_systems` row.** They just use different names and storage mechanisms.

**Recommendation:** Merge into a single `useActiveRig` hook that:
- Reads from localStorage first (fast)
- Syncs to Supabase `profiles.active_rig_id` (persistent)
- Broadcasts `offgrid:active-rig-changed` event
- Provides `activeRig`, `allRigs`, `setActiveRig()`, `refreshRigs()`

### 2.4 localStorage Keys — The Graveyard

| Current Key | Should Be | Used By |
|------------|-----------|---------|
| `offgrid_systems_v2` | `offgrid_rigs_v2` | 12 files |
| `offgrid_active_system_id` | `offgrid_active_rig_id` | 8 files |
| `offgrid_active_setup` | `offgrid_active_rig` | 6 files |
| `offgrid_build_mode_{id}` | `offgrid_rig_mode_{id}` | 2 files |
| `offgrid_guest_build_id` | `offgrid_guest_rig_id` | 1 file |
| `offgrid_build_guide_progress_{id}` | `offgrid_rig_guide_progress_{id}` | 1 file |
| `offgrid_rig_bar_collapsed` | CORRECT | 1 file |

### 2.5 Event Names — The Broadcast Chaos

| Current Event | Should Be | Dispatchers | Listeners |
|--------------|-----------|-------------|-----------|
| `offgrid:active-build-changed` | `offgrid:active-rig-changed` | `useActiveBuild.ts` | `useBuildMilestones.ts` |
| `offgrid:setup-saved` | `offgrid:rig-saved` | 6 files | 10+ files |
| `offgrid:open-create-build` | `offgrid:open-create-rig` | 2 files | 1 file |
| `offgrid:setup-saved` (duplicate) | `offgrid:rig-saved` | `useActiveSetup.ts` | `useActiveBuild.ts`, `usePalette.ts`, etc. |

### 2.6 URLs and Routes

| Current Route | Status | Action |
|--------------|--------|--------|
| `/rigs` | CORRECT | Keep |
| `/rigs/:id` | CORRECT | Keep |
| `/builds/:id` | Redirects to `/rigs/:id` | Keep redirect, add comment |
| `/my-systems` | Redirects to `/rigs` | Keep redirect |
| `/setups` | Redirects to `/rigs` | Keep redirect |
| `/locations` | Redirects to `/rigs` | Keep redirect |
| `/build-wizard` | Redirects to `/rigs` | Keep redirect |
| `/component-wizard` | Redirects to `/rigs` | Keep redirect |
| `/project-hub` | Redirects to `/rigs` | Keep redirect |
| `/build-guide` | CORRECT | Keep (about the build process) |
| `/build-journal` | CORRECT | Keep (journal of the build) |
| `/build-log` | CORRECT | Keep (log of build steps) |

### 2.7 Edge Functions — The Backend Leak

| Function | Uses "build" | Uses "system" | Uses "rig" | Action |
|----------|-------------|--------------|-----------|--------|
| `ask-my-system` | No | Yes (name) | No | Rename to `ask-my-rig` |
| `diagnose-build` | Yes (name) | No | No | Rename to `diagnose-rig` |
| `express-build-intake` | Yes (name) | No | No | Rename to `express-rig-intake` |
| `generate-hero-image` | No | No | No | No action |
| `location-smart-defaults` | No | No | No | No action |
| `morning-briefing` | No | No | No | No action |
| `fetch-monitoring-data` | No | Yes (param) | No | Update param name |
| `ai-trip-builder` | No | No | No | No action |

### 2.8 User-Facing Copy — The Worst Offenders

**Pages with "My Systems" (should be "My Rigs"):**
- `Breadcrumb.tsx`: `"my-systems": "My Systems"` → `"my-rigs": "My Rigs"`
- `BuildChecklist.tsx`: `"Define your system: van / boat / cabin / portable"` → `"Define your rig: van / boat / cabin / portable"`
- `CommandPalette.tsx`: `"View and manage your off-grid systems"` → `"View and manage your off-grid rigs"`
- `LearnRequestModal.tsx`: `"my-systems": "My Systems"` → `"my-rigs": "My Rigs"`
- `LobbyRigSelector.tsx`: `to="/my-systems"` → `to="/rigs"`
- `OnboardingModal.tsx`: `route: "/my-systems"` → `route: "/rigs"`
- `PageGate.tsx`: `"My Systems"` → `"My Rigs"`

**Pages with "Build" as noun (should be "Rig"):**
- `IntentPicker.tsx`: `localStorage.getItem("offgrid_guest_build_id")` → `offgrid_guest_rig_id`
- `BuildContextBar.tsx`: `navigate(/builds/${buildId})` → `navigate(/rigs/${rigId})`
- `DemoSampleModal.tsx`: `localStorage.setItem("offgrid_active_system_id", systemId)` — already uses system_id
- `CelebrationMoments.tsx`: `celebration_build_${firstSetup.id}` → `celebration_rig_${firstRig.id}`

**Admin pages:**
- `VerifiedBuildsTab.tsx` → `VerifiedRigsTab.tsx`
- `DevCommandsTab.tsx`: references to `/builds/` → `/rigs/`

---

## 3. Implementation Phases

### Phase 1: Foundation (Week 1)
**Goal: Establish the single source of truth**

1. **Merge hooks** — Create unified `useActiveRig` hook
   - Merge `useActiveBuild.ts` + `useActiveRig.ts` + `useActiveSetup.ts`
   - Single localStorage key: `offgrid_active_rig_id`
   - Single Supabase field: `profiles.active_rig_id`
   - Single event: `offgrid:active-rig-changed`
   - Single event: `offgrid:rig-saved`
   - Update all 25+ consumers

2. **Rename core data functions** (add aliases, don't break)
   - `loadAllSystemsAsync()` → add alias `loadAllRigsAsync()`
   - `setActiveSystemId()` → add alias `setActiveRigId()`
   - `getActiveSystemId()` → add alias `getActiveRigId()`
   - `OffGridSystem` type → add alias `OffGridRig`
   - Update `systemData.ts` to export both names
   - Migrate consumers over 2 sprints

3. **Update localStorage keys** (with migration)
   - On app load: read old keys, write to new keys, delete old keys
   - `offgrid_systems_v2` → `offgrid_rigs_v2`
   - `offgrid_active_system_id` → `offgrid_active_rig_id`
   - `offgrid_active_setup` → `offgrid_active_rig`
   - `offgrid_guest_build_id` → `offgrid_guest_rig_id`

### Phase 2: Frontend Files (Week 2-3)
**Goal: Rename files and update imports**

1. **Page renames** (update router config)
   - `BuildListPage.tsx` → `RigListPage.tsx`
   - `my-systems/page.tsx` → already redirects, no change needed
   - Update all imports in `router/config.tsx`

2. **Component renames** (batch by folder)
   - `src/components/feature/Build*.tsx` → `Rig*.tsx` (where appropriate)
   - `src/components/feature/System*.tsx` → `Rig*.tsx` (where referring to entity)
   - `src/components/feature/Setup*.tsx` → `Rig*.tsx` (where user-facing)
   - `src/pages/my-systems/components/System*.tsx` → `Rig*.tsx`
   - `src/pages/my-systems/components/Build*.tsx` → `Rig*.tsx`
   - `src/pages/my-systems/components/Setup*.tsx` → `Rig*.tsx`
   - `src/pages/dashboard/components/Build*.tsx` → `Rig*.tsx`
   - `src/pages/learn/components/Build*.tsx` → `Rig*.tsx`

3. **Update all imports** across the codebase
   - Use find-and-replace for import paths
   - Build after each batch to catch errors

### Phase 3: User-Facing Copy (Week 3-4)
**Goal: Fix every piece of text the user sees**

1. **Page titles and meta descriptions**
   - All SEO `<title>` tags with "build" as noun → "rig"
   - All `<meta name="description">` with "build" → "rig"
   - All `<meta name="keywords">` with "build" → "rig"

2. **Button labels and CTAs**
   - "Create Build" → "Create Rig"
   - "My Builds" → "My Rigs"
   - "Add Build" → "Add Rig"
   - "Build Completeness" → "Rig Completeness"
   - "Build Assistant" → "Rig Assistant"

3. **Navigation and breadcrumbs**
   - "My Systems" → "My Rigs" everywhere
   - "System Dashboard" → "Rig Dashboard"
   - "System Health" → "Rig Health"

4. **Modal titles and descriptions**
   - "Create New Build" → "Create New Rig"
   - "Build Type" → "Rig Type"
   - "Build Name" → "Rig Name"

5. **Toast messages and notifications**
   - "Build created" → "Rig created"
   - "Build updated" → "Rig updated"
   - "Build deleted" → "Rig deleted"
   - "Active build changed" → "Active rig changed"

6. **Empty states and prompts**
   - "No builds yet" → "No rigs yet"
   - "Create your first build" → "Create your first rig"

### Phase 4: Database Migration (Week 4-5)
**Goal: Align schema with terminology**

1. **Column renames** (non-breaking with views)
   - `saved_systems.system_type` → `rig_type`
   - `saved_systems.system_label` → `rig_label`
   - `saved_systems.system_color` → `rig_color`
   - `profiles.active_system_id` → `active_rig_id`
   - `profiles.wizard_completed_systems` → `wizard_completed_rigs`
   - All `system_id` FKs → `rig_id`
   - All `system_name` → `rig_name`
   - All `system_type` → `rig_type`
   - All `system_snapshot` → `rig_snapshot`

2. **Table renames** (with backwards compatibility)
   - `saved_systems` → `saved_rigs`
   - `sample_systems` → `sample_rigs`
   - `community_builds` → merge into `community_rigs` or rename
   - `system_devices` → keep as-is (devices belong to system)
   - `system_loads` → keep as-is (loads are part of system)

3. **Update edge functions**
   - `ask-my-system` → `ask-my-rig`
   - `diagnose-build` → `diagnose-rig`
   - `express-build-intake` → `express-rig-intake`
   - Update all SQL queries to use new column names

4. **Update RLS policies**
   - All policies referencing `system_id` → `rig_id`
   - All policies on `saved_systems` → `saved_rigs`

### Phase 5: Edge Functions & API (Week 5)
**Goal: Clean up backend terminology**

1. **Rename edge function files**
   - `supabase/functions/ask-my-system/` → `ask-my-rig/`
   - `supabase/functions/diagnose-build/` → `diagnose-rig/`
   - `supabase/functions/express-build-intake/` → `express-rig-intake/`

2. **Update function code**
   - All references to `system_id` → `rig_id`
   - All references to `saved_systems` → `saved_rigs`
   - All user-facing messages with "build" → "rig"

3. **Update function manifests**
   - Update `supabase/config.toml` if applicable
   - Update any deployment scripts

### Phase 6: Cleanup & Verification (Week 6)
**Goal: Remove aliases and old code**

1. **Remove deprecated aliases**
   - Remove `loadAllSystemsAsync` alias (keep `loadAllRigsAsync`)
   - Remove `setActiveSystemId` alias (keep `setActiveRigId`)
   - Remove `OffGridSystem` alias (keep `OffGridRig`)

2. **Remove old localStorage keys**
   - After 30-day migration period, stop reading old keys
   - Delete old keys on app load

3. **Remove old event names**
   - Stop listening for `offgrid:active-build-changed`
   - Stop listening for `offgrid:setup-saved`

4. **Final grep audit**
   - `grep -r "build" src/pages/rig-hub` — should only show BuildTab, BuildGuide references
   - `grep -r "my-systems" src/` — should only show redirect definitions
   - `grep -r "OffGridSystem" src/` — should be zero

---

## 4. What NOT To Change

These are CORRECT and should stay as-is:

| Term | Usage | Example |
|------|-------|---------|
| **Build** (as verb/process) | Physical construction | `build_status`, `build_mode`, `BuildTab`, `BuildGuide`, `BuildJournal`, `BuildPhotoGallery`, `BuildChecklist`, `BuildCostEstimator` |
| **System** (electrical) | The electrical system inside the rig | `system_voltage`, `system_health`, `SystemDiagram`, `SystemStatusOrb`, `system_devices` (table), `system_loads` (table) |
| **Setup** (internal) | Wizard state | `useActiveSetup` (internal hook), `SetupContextStrip` (internal component), `offgrid:setup-saved` (internal event) |
| **Component** | Individual device | `ComponentWizard`, `component_selections` (table), `ProductIntakeDrawer` |

---

## 5. The Simple Rules for Future Code

### For Developers
1. **Never use "build" as a noun for the entity** — it's always "rig"
2. **Never use "system" for the entity** — "system" is the electrical system inside the rig
3. **Never use "setup" in user-facing copy** — "setup" is internal wizard jargon
4. **Always use "rig" for the physical vehicle/unit and everything about it**
5. **Use "system" only when talking about the electrical components**
6. **Use "build" only when talking about the physical construction process**

### For Designers/Copywriters
1. The user **has** a **rig**
2. The rig **contains** a **system**
3. The user **builds** the system
4. The wizard helps them **set up** the configuration

### For Database
1. The core table is `saved_rigs` (not `saved_systems`)
2. The FK column is `rig_id` (not `system_id`)
3. The type column is `rig_type` (not `system_type`)
4. The profile field is `active_rig_id` (not `active_system_id`)

---

## 6. Quick Reference: Rename Map

### File Names
```
BuildListPage.tsx → RigListPage.tsx
useActiveBuild.ts → useActiveRig.ts (merge with existing)
BuildSelectorModal.tsx → RigSelectorModal.tsx
CompactBuildBar.tsx → CompactRigBar.tsx
BuildContextBar.tsx → RigContextBar.tsx
BuildJourneyTimeline.tsx → RigJourneyTimeline.tsx
BuildEvolutionTimeline.tsx → RigEvolutionTimeline.tsx
BuildersLikeYou.tsx → RigBuildersLikeYou.tsx
SystemDashboard.tsx → RigDashboard.tsx
SystemDetail.tsx → RigDetail.tsx
SystemHealthScore.tsx → RigHealthScore.tsx
SystemNotes.tsx → RigNotes.tsx
SystemBirthCertificate.tsx → RigBirthCertificate.tsx
SmartSystemPicker.tsx → SmartRigPicker.tsx
SetupEntryModal.tsx → RigWizardEntryModal.tsx
SetupProfileManager.tsx → RigProfileManager.tsx
VerifiedBuildsTab.tsx → VerifiedRigsTab.tsx
```

### Function Names
```
loadAllSystemsAsync() → loadAllRigsAsync()
setActiveSystemId() → setActiveRigId()
getActiveSystemId() → getActiveRigId()
setActiveBuildGlobal() → setActiveRigGlobal()
```

### Type Names
```
OffGridSystem → OffGridRig
BuildHubData → RigHubData (maybe — this is the data model for the hub)
BuildCategory → RigCategory (maybe)
BuildDevice → RigDevice (maybe)
```

### localStorage Keys
```
offgrid_systems_v2 → offgrid_rigs_v2
offgrid_active_system_id → offgrid_active_rig_id
offgrid_active_setup → offgrid_active_rig
offgrid_guest_build_id → offgrid_guest_rig_id
offgrid_build_mode_{id} → offgrid_rig_mode_{id}
```

### Event Names
```
offgrid:active-build-changed → offgrid:active-rig-changed
offgrid:setup-saved → offgrid:rig-saved
offgrid:open-create-build → offgrid:open-create-rig
```

### Database Columns
```
saved_systems.system_type → saved_rigs.rig_type
saved_systems.system_label → saved_rigs.rig_label
saved_systems.system_color → saved_rigs.rig_color
profiles.active_system_id → profiles.active_rig_id
profiles.wizard_completed_systems → profiles.wizard_completed_rigs
All system_id FKs → rig_id
All system_name → rig_name
All system_snapshot → rig_snapshot
```

### Edge Functions
```
ask-my-system → ask-my-rig
diagnose-build → diagnose-rig
express-build-intake → express-rig-intake
```

---

## 7. Migration Strategy

### Non-Breaking Approach
1. **Add aliases first** — export both old and new names
2. **Update consumers gradually** — file by file, page by page
3. **Add database views** — create views with old column names for backwards compatibility
4. **Keep redirects** — `/my-systems` → `/rigs`, `/builds/:id` → `/rigs/:id`
5. **30-day grace period** — read old localStorage keys, write new keys
6. **Remove aliases after 60 days** — once all consumers migrated

### Breaking Changes (coordinate with users)
1. **Database table renames** — `saved_systems` → `saved_rigs`
2. **Edge function renames** — update all function URLs
3. **localStorage key removal** — after grace period

---

## 8. Verification Checklist

After each phase, verify:

- [ ] `grep -r "build" src/pages/rig-hub/` only shows BuildTab, BuildGuide, BuildJournal
- [ ] `grep -r "my-systems" src/` only shows redirect definitions
- [ ] `grep -r "OffGridSystem" src/` returns zero results
- [ ] `grep -r "loadAllSystemsAsync" src/` returns zero results
- [ ] `grep -r "setActiveSystemId" src/` returns zero results
- [ ] `grep -r "offgrid_systems" src/` returns zero results
- [ ] `grep -r "offgrid_active_system" src/` returns zero results
- [ ] `grep -r "offgrid_guest_build" src/` returns zero results
- [ ] `grep -r "offgrid:active-build-changed" src/` returns zero results
- [ ] `grep -r "offgrid:setup-saved" src/` returns zero results
- [ ] All user-facing pages say "Rig" not "Build" (as noun) or "System" (as entity)
- [ ] All tests pass
- [ ] Build succeeds
- [ ] No console errors

---

## 9. Estimated Effort

| Phase | Files Touched | Lines Changed | Estimated Time |
|-------|--------------|---------------|----------------|
| Phase 1: Hooks & Foundation | 25 | ~500 | 2 days |
| Phase 2: File Renames | 40 | ~800 | 3 days |
| Phase 3: User-Facing Copy | 60 | ~1200 | 3 days |
| Phase 4: Database Migration | 15 tables | ~50 columns | 4 days |
| Phase 5: Edge Functions | 3 functions | ~200 | 2 days |
| Phase 6: Cleanup | All | ~500 | 2 days |
| **Total** | **~150 files** | **~3200 lines** | **~16 days** |

---

## 10. Files Already Fixed (As of 2026-04-27)

- `src/pages/rig-hub/BuildListPage.tsx` — "Build" → "Rig" in user-facing text
- `src/pages/rig-hub/page.tsx` — "Build" → "Rig" in user-facing text
- `src/pages/rig-hub/components/RigHubPhotos.tsx` — "Build Photos" → "Rig Photos"
- `src/pages/rig-hub/components/RigHubTasks.tsx` — "Build Tasks" → "Rig Tasks"
- `src/pages/rig-hub/components/RigHubDashboard.tsx` — "Build" → "Rig" in labels/messages

---

*This document is the single source of truth for terminology across the entire platform. Any new code, component, page, or database change must follow these definitions.*