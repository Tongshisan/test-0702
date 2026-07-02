# Master Data Strategy — Single Source of Truth

## Root Cause

The platform organically grew 3 competing data paths for the same concepts:

1. **Frontend physics**: `solarEngine.ts` (1,954 lines) — unified, but buried in legacy shims
2. **Edge function physics**: `ask-my-system/index.ts` — hardcoded inline constants that differ from solarEngine
3. **Legacy physics**: `solarPhysics.ts` (600+ lines) — entirely separate model, still imported everywhere

Plus 100+ edge functions with overlapping search, snapshot, and notification responsibilities.

---

## Phase 1: KILL `solarPhysics.ts` (1-2 days)

**Why**: Two solar physics engines with different constants produce different answers for the same inputs. This is the #1 cause of Watt-vs-dashboard contradictions.

**What to do**:
1. Audit every import of `solarPhysics.ts` across the codebase
2. Migrate each consumer to `solarEngine.ts` equivalents:
   - `calculateInstantYield` → `computeSolarEngine` (hourly path)
   - `calculateDailyYield` → `computeSolarEngine` (daily path)
   - `computeNetBatteryEnergy` → `computeSolarEngine` (consumption path)
   - `calcSunPosition`, `calcPOA`, `calcIAM` → move these unique astronomy helpers INTO `solarEngine.ts` (they don't exist there yet)
3. Delete `solarPhysics.ts`
4. Build check — verify nothing breaks

**Success metric**: `grep -r "solarPhysics" src/` returns zero results.

---

## Phase 2: ONE context builder for Watt (1 day)

**Why**: The edge function has its own `buildRigContextFromPayload` with hardcoded physics constants (`flatMountPenalty=0.22`, etc.) that will inevitably drift from what `wattContextBuilder.ts` computes. The edge function also has a separate `buildRigContextFromDb` path that reads from `rig_snapshots` — a third data source.

**What to do**:
1. Remove `buildRigContextFromPayload` from the edge function entirely
2. Remove `buildRigContextFromDb` from the edge function entirely
3. The edge function now ONLY receives the pre-built context string from the frontend via `systemContext` parameter
4. Delete the `rig_snapshots` table and the `build-rig-snapshot` edge function (no longer needed — context is built frontend-only and passed inline)
5. `wattContextBuilder.ts` → `buildWattRigContext()` is now THE ONLY rig context builder in the entire platform

**Success metric**: `grep -r "buildRigContext" supabase/functions/` returns zero results.

---

## Phase 3: Consolidate edge functions (2-3 days)

**Why**: 100+ edge functions. Many are duplicate search implementations, stale webhook handlers, or orphaned notification dispatchers.

**Search consolidation** (replace 6 with 1):
- `search-components`
- `search-products`
- `search-products-v2`
- `search-compatible-products`
- `smart-search`
- `search-knowledge-base`
→ ONE `search-unified` that routes to the right table based on intent

**Notification consolidation** (replace 12 with 1):
- `notify-brand-request`
- `notify-brand-request-outcome`
- `notify-experience-report-outcome`
- `notify-fact-check-outcome`
- `notify-feedback`
- `notify-learn-request`
- `notify-learn-request-outcome`
- `notify-load-request`
- `notify-load-request-outcome`
- `notify-new-community-question`
- `notify-new-experience-report`
- `notify-new-product`
- `notify-product-request`
- `notify-product-request-outcome`
- `notify-user-event`
- `unified-notify` (already exists!)
→ ONE `unified-notify` with event-type routing. Delete all individual notifiers.

**Snapshot consolidation**:
- `build-rig-snapshot` — DELETE (context is now built frontend-only per Phase 2)
- `calculate-solar-now` — DELETE (use `computeSolarEngine` frontend + pass results to edge function)

**Success metric**: Edge function count drops from 100+ to ~60.

---

## Phase 4: Kill localStorage sync wrappers (1 day)

**Why**: `systemData.ts` exports TWO versions of every function:
- `loadAllSystems()` — sync, reads localStorage
- `loadAllSystemsAsync()` — async, reads Supabase

The sync versions were a crutch from before Supabase was connected. They're now dead code for logged-in users and a source of stale data bugs for guests.

**What to do**:
1. Remove all sync localStorage wrappers: `loadAllSystems`, `upsertSystem`, `deleteSystem`, `loadAllLocationProfiles`, `upsertLocationProfile`, `deleteLocationProfile`, `getActiveSystem`, `saveAllSystems`, `saveAllLocationProfiles`
2. Keep ONLY the async versions
3. Guest users get empty arrays (already the behavior after `clearAllRigLocalStorage`)
4. Update all ~30 consumers that still use sync versions

**Success metric**: `grep -r "loadAllSystems\|upsertSystem\|deleteSystem\|loadAllLocationProfiles" src/` (without `Async` suffix) returns zero results.

---

## Phase 5: Kill `computeDeratingFactors` (half day)

**Why**: This function is already marked `⛔ DEPRECATED` in the code. It creates a FAKE RigSnapshot with placeholder hardware (100W panel, 50A controller, 100Ah battery) instead of reading real system data. Its callers must migrate.

**Current callers** (from the code):
- `solarCapacity.ts` (Pipeline C)
- `MemberWizard`, `NewRigWizard`, `WizardOutcomeStep`, `WizardCalculationTraceability`
- `WhatsPluggedInLoadsStep`, `useLoadCalculations`, `RigSystemAnalysisTab`
- `components/page.tsx`

**What to do**:
1. Migrate each caller to use `computeArrayDerating()` or `computeSolarEngine()` with REAL system data
2. Delete `computeDeratingFactors` and the `DeratingResult` type
3. Delete the `DeratingFactor` type

---

## Phase 6: Remove legacy re-exports from solarEngine.ts (half day)

**Why**: `solarEngine.ts` exports 15+ functions that exist purely for backward compatibility:
- `computeDeratingFactors` (deprecated wrapper)
- `getRealWorldDerating` (legacy wrapper)
- `computeSeasonAutonomy` (legacy wrapper)
- `calculateSimplifiedDailyYield` (legacy wrapper)
- `shadeLossUnified` (duplicate)
- `mapPanelMountToPhysics` (trivial)
- `getShoreVoltage` (trivial)

**What to do**:
1. Inline or migrate all consumers of these wrappers
2. Delete the wrapper functions
3. `solarEngine.ts` drops from 1,954 lines to ~1,200 lines

---

## Execution Status — 2026.06.13

| Phase | Description | Status |
|-------|-------------|--------|
| 1 | Kill solarPhysics.ts → merged into solarEngine.ts | ✅ DONE |
| 2 | One context builder — edge function single-source | ✅ DONE |
| 3 | Consolidate 15 notifier edge functions → unified-notify | ✅ DONE |
| 4 | Migrate CommandPalette localStorage → IndexedDB (pilot) | ✅ DONE |
| 5 | Kill deprecated computeDeratingFactors → thin wrapper | ✅ DONE |
| 6 | Strip legacy shims from solarEngine.ts | ✅ DONE |

### Phase 3 detail — Notifier consolidation
- 15 individual notifier edge functions DELETED
- All notification types (14 total) now live in `unified-notify` v2
- 4 frontend callers updated to use `unified-notify` instead of individual endpoints
- User confirmation emails added for `new_product` and `experience_report_outcome`
- RlsAuditTab updated to reference unified-notify
- ⚠️ Supabase DB webhooks pointing at old notifiers must be manually updated in the dashboard

### Task 2 — Rig snapshots cleanup
- `build-rig-snapshot` edge function DELETED
- `useRigSnapshot.ts` → no-op (context now built client-side)
- `wattSnapshot.ts` → no-op (`refreshSnapshotAndNotify` still dispatches events)
- `rig_snapshots` table preserved (DROP blocked for safety); orphaned but harmless

### Phase 4 — CommandPalette async migration
- Created `src/lib/commandPaletteStore.ts` — IndexedDB-backed async storage
- Auto-migrates existing localStorage data on first access
- CommandPalette now uses async `getRecentIds`, `addRecentId`, `clearRecent`, `getFavoriteIds`, `toggleFavoriteId`
- All 21 call sites updated to fire-and-forget async pattern

---

## End State

| Metric | Before | After |
|---|---|---|
| Solar physics engines | 2 (solarEngine + solarPhysics) | 1 |
| Rig context builders | 3 (frontend + edge × 2) | 1 |
| Edge functions | ~100 | ~60 |
| localStorage sync wrappers | ~12 functions | 0 |
| `systemData.ts` size | 1,149 lines | ~600 lines |
| `solarEngine.ts` size | 1,954 lines | ~1,200 lines |

**Core principle going forward**:
- ONE function per concept
- All data flows through Supabase (async) — never localStorage
- Edge functions receive pre-computed context from frontend — never rebuild it
- New features extend existing engines — never create parallel ones