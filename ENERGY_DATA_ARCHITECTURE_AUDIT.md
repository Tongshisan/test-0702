# Energy Data Architecture Audit
## Single Source of Truth — Gap Analysis & Unification Plan

**Date:** June 2026  
**Status:** UNIFIED — 10 June 2026 sprint applied  
**Goal:** Every part of the app (Loads page, Rig Hub, Watt, Wizard) must read the same numbers from the same source.

---

## ✅ Fixes Applied — 10 June 2026

### Fix 1: RigLoadsTab now uses resolveLoadHoursForSeason (loadEngine.ts)
**File:** `src/pages/rig-hub/components/RigLoadsTab.tsx`
- When converting `LoadItem[]` → `QuickLoad[]`, `seasonalHours` on every QuickLoad is now computed using `resolveLoadHoursForSeason()` — the SAME engine as the Overview tab.
- Previously: `seasonalHours` came from raw `seasonalDefaults` (times_per_day × hours_per_use), missing the full precedence chain (overrides → defaults → hints → base).
- Now: The Loads tab and Overview tab produce mathematically identical per-season Wh numbers.

### Fix 2: calcEngine.ts delegates to loadEngine.ts when DB overrides are available
**File:** `src/components/feature/wizard/loads/calcEngine.ts`
- `computeLoadDailyWhForSeason()` now accepts an optional `dbOverrides?: SeasonalOverridesMap` parameter.
- When provided, it calls `resolveLoadHoursForSeason()` directly — the same engine as the dashboard.
- `computeWorstCaseSeasonWh()` passes `dbOverrides` through.
- This is a safety net: even if QuickLoad.seasonalHours aren't pre-resolved, the calc engine falls back to the ground-truth engine.

### Fix 3: SeasonOverview solar gen now uses realisticKwh (full system efficiency)
**File:** `src/pages/rig-hub/components/RigDashboardTab.tsx`
- `computeWeightedRetention()` now also returns `realisticWh` — the sum of all arrays' `realisticKwh * 1000` from `computeArrayDerating()`.
- Previously: `gen = totalSolarW × psh × retentionPct / 100` (panel-level only, missing MPPT/cable/battery charge losses — ~3-5% overestimate).
- Now: `gen = realisticWh` which includes ALL losses through the full physics chain.

### Fix 4: Watt verified as already correct
**Files:** `src/components/feature/watt/WattPanel.tsx`, `supabase/functions/ask-my-system/index.ts`
- Watt's `getLoadSnapshot()` builds `seasonalDemandMap` using `resolveLoadHoursForSeason()` ✅.
- Watt's `computeSeasonalSolarMap()` uses `computeArrayDerating()` ✅.
- Edge function injects pre-computed maps into system prompt and instructs Claude to use exact numbers ✅.
- No changes needed — Watt was already correct.

---

## 1. The Two Problems You're Experiencing

### Problem 1: Loads look identical across all seasons
The "Why your size is driven by Summer" card shows Fridge at 548Wh in ALL seasons. That's because this card lives inside the **New Rig Wizard** and reads a wizard-internal data model — it does NOT know about your saved seasonal overrides in the database.

### Problem 2: Watt gives different numbers than the Rig Hub dashboard
Even after the sync fix, Watt reconstructs numbers using an approximation. The Rig Hub uses the real physics engine. They can only be truly identical if Watt reads pre-computed results from the database, not re-derives them.

---

## 2. The Data Flow Map — What Reads From Where

### 2a. Your Loads (How Many Wh Per Season)

| Feature | What It Reads | Uses Seasonal Overrides? | Accurate? |
|---------|--------------|--------------------------|-----------|
| **Rig Hub — Seasonal Energy Balance** | `load_profiles.seasonal_overrides` (Supabase) via `resolveLoadHoursForSeason()` from `loadEngine.ts` | ✅ YES | ✅ YES — ground truth |
| **Rig Hub — Trip Readiness Card** | Same as above | ✅ YES | ✅ YES |
| **Rig Hub — Season Overview tabs** | Same as above | ✅ YES | ✅ YES |
| **Watt AI assistant** | Pre-computed map built in `WattPanel.tsx` using `resolveLoadHoursForSeason()` — same engine | ✅ YES | ✅ YES — after last fix |
| **/loads page — Library tab summary bar** | `calcDailyWh()` from `concurrentWarnings.ts` — naive `watts × hours × qty`, no seasons | ❌ NO | ❌ NO — ignores seasonal variation |
| **/loads page — Seasonal tab** | `SeasonalLoadPlan.tsx` — reads `seasonal_overrides` from SavedLoadProfile | ✅ YES | ✅ YES |
| **Wizard — "Why sized for Summer" card** | `computeWorstCaseSeasonWh()` from `calcEngine.ts` + `QuickLoad.seasonalHours[]` static table | ✅ YES (wizard model) | ⚠️ PARTIAL — wizard uses its own internal overrides, not your saved Supabase data |
| **Solar Forecast page** | `computeArrayDerating()` from `solarEngine.ts` | n/a | ✅ YES |
| **Trip Planner page** | Direct calculation on demand | ✅ partially | ⚠️ PARTIAL |

### 2b. Solar Generation (How Many Wh Per Season)

| Feature | What It Reads | Applies Physics Derating? | Accurate? |
|---------|--------------|---------------------------|-----------|
| **Rig Hub — Seasonal Energy Balance** | `computeArrayDerating()` from `solarEngine.ts` — reads atomic inventory (panels, mount, tilt, shade, soiling, age, temp) | ✅ FULL physics | ✅ YES — ground truth |
| **Rig Hub — Solar Reality Card** | Same | ✅ FULL | ✅ YES |
| **Watt AI assistant** | Pre-computed map built in `WattPanel.tsx` using `computeArrayDerating()` | ✅ FULL | ✅ YES — after last fix |
| **Wizard result step** | `computeDeratingFactors()` (compat wrapper) — uses placeholder 100W panel, not your real panels | ⚠️ APPROXIMATION | ❌ NO — uses dummy data |
| **/loads page summary bar** | `totalSolarW × avgSunHours × 0.80` — flat 80% efficiency | ❌ NONE | ❌ NO |
| **Trip Planner page** | `totalSolarW × psh × retentionPct` — simplified | ⚠️ PARTIAL | ⚠️ PARTIAL |

### 2c. Battery Capacity

| Feature | What It Reads | Uses Correct Voltage? | Accurate? |
|---------|--------------|----------------------|-----------|
| **Rig Hub** | Reads chemistry from atomic inventory → uses 12.8V for LiFePO4 and correct DoD% | ✅ YES | ✅ YES |
| **Watt** | Reads from rig_snapshots snapshot in edge function | ✅ YES (after voltage fix) | ✅ YES |
| **/loads page** | `totalAh × voltage × 0.95` — uses system voltage not chemistry-adjusted | ⚠️ PARTIAL | ⚠️ PARTIAL |
| **Wizard** | Uses `batteryDodPct` passed from `computeDeratingFactors()` | ⚠️ PARTIAL | ⚠️ PARTIAL |

---

## 3. The Core Architectural Problem

### Two Competing Data Models

```
MODEL A: Wizard QuickLoad
─────────────────────────
Source: src/lib/rigTypeConfig.ts (static JS file)
Shape:  { id, label, watts, hours, seasonalHours: { summer: 3, winter: 7 } }
Lives:  In memory during wizard session only
Used:   New Rig Wizard → calcEngine.ts → SeasonalLoadBreakdown
Saved:  Gets converted to LoadItem and written to load_profiles on wizard completion

MODEL B: SavedLoadProfile + LoadItem  
──────────────────────────────────────
Source: load_profiles table in Supabase
Shape:  { dcLoads: LoadItem[], acLoads: LoadItem[], seasonal_overrides: { "loadId-season": { hoursPerDay } } }
Lives:  Supabase database + localStorage cache
Used:   /loads page, Rig Hub Dashboard, Watt, Trip Readiness
THIS IS THE GROUND TRUTH
```

The wizard generates Model A, then converts to Model B on save. But the wizard's own UI (SeasonalLoadBreakdown) never shows Model B — so during wizard use, the numbers look different from the saved dashboard.

### The Engine Fragmentation

There are at minimum **6 different "calculate load Wh" implementations** in the codebase:

1. `loadEngine.ts → resolveLoadHoursForSeason()` — **CORRECT** (reads seasonal_overrides)
2. `calcEngine.ts → computeLoadDailyWhForSeason()` — wizard only, reads wizard model
3. `concurrentWarnings.ts → calcDailyWh()` — naive, no seasons
4. `useLoadItemCalculations()` in `useLoadCalculations.ts` — loads page bridge, no seasons
5. `SeasonalLoadPlan.tsx → calcSeasonalDailyWh()` — local function, reads overrides correctly but only used in the seasonal tab
6. `loads/page.tsx → simpleDcWh/simpleAcWh` — naive sum for Watt context

Similarly there are multiple solar calculation paths.

---

## 4. What "Single Source of Truth" Actually Means

The target architecture:

```
DATABASE (Supabase)
├── load_profiles
│   ├── dc_loads[]           ← LoadItem array
│   ├── ac_loads[]           ← LoadItem array
│   └── seasonal_overrides   ← { "loadId-summer": { enabled, hoursPerDay } }
│
├── saved_systems (rig setup)
│   └── atomicInventory      ← panels, batteries, controllers, inverters
│
└── location_profiles
    ├── avgSunHours          ← ERA5 peak sun hours
    ├── selectedSeasons[]
    └── realTempMeanC        ← for temperature derating

ONE ENGINE (already exists — needs to be used everywhere)
├── loadEngine.ts → resolveLoadHoursForSeason()   ← load hours per season
└── solarEngine.ts → computeArrayDerating()        ← solar Wh per season

DOWNSTREAM CONSUMERS (all should read the same pre-computed numbers)
├── Rig Hub Dashboard    ✅ already correct
├── Trip Readiness Card  ✅ already correct  
├── Watt AI             ✅ correct after May fix
├── /loads page library  ❌ needs fix (naive sum, no seasons)
├── Wizard breakdown     ⚠️ reads wizard model (acceptable during wizard session)
└── Trip Planner        ⚠️ needs verification
```

---

## 5. Gap List — Ordered by Impact

### Gap 1: HIGH — `/loads` page library tab shows wrong per-season totals
**What's wrong:** The summary bar (`LoadSummaryBar`) and `useLoadItemCalculations` hook use naive `watts × hours × qty` without looking at `seasonal_overrides`. So if you set lights to 3h in summer and 7h in winter, the loads page summary always shows the base `hoursPerDay` value, ignoring your seasonal settings.

**Fix:** The `useLoadItemCalculations` hook needs to accept the active season and call `resolveLoadHoursForSeason()` for each load.

**Files affected:**
- `src/components/feature/wizard/loads/useLoadCalculations.ts` (the `useLoadItemCalculations` function)
- `src/pages/loads/components/LoadSummaryBar.tsx`
- `src/pages/loads/components/LoadDailyBreakdown.tsx`
- `src/pages/loads/page.tsx` (the `simpleDcWh`/`simpleAcWh` for Watt context)

### Gap 2: HIGH — Season Overview card in Rig Hub uses `simulateTrip()` for battery fill but computes solar with `retentionPct` instead of per-array derating
**What's wrong:** The battery fill % in each Season Overview column runs `simulateTrip(usableWh, demand, gen, driveWh, days)` where `gen = totalSolarW × psh × retentionPct / 100`. The `retentionPct` is computed correctly from `computeWeightedRetention()`. So this IS using the physics engine indirectly. But the path goes: `computeWeightedRetention → panelRetainedPct × 100` which only returns the panel-level retention (tilt, shade, temp, soiling) not the system-level efficiency (MPPT, cable, battery charge). This causes a ~3-5% overestimate of solar generation.

**Fix:** The `gen` calculation in `SeasonOverview` should use `realisticKwh × 1000` from `computeArrayDerating()` directly, not `totalSolarW × psh × retentionPct`.

**Files affected:**
- `src/pages/rig-hub/components/RigDashboardTab.tsx` (SeasonOverview component)

### Gap 3: MEDIUM — Wizard `SeasonalLoadBreakdown` reads wizard model, not saved profile
**What's wrong:** During the wizard, the "Why your size is driven by Summer" card reads from the wizard's in-memory `QuickLoad[]` + `loadEdits{}` state. After the wizard saves, the Rig Hub shows correct numbers from `load_profiles`. So during the wizard itself, the numbers will always be wizard-model numbers. This is acceptable IF the user understands they're in a planning view, not a live dashboard.

**Fix option 1 (simple):** Add a note in the card footer: "Numbers based on defaults — visit the Seasonal tab in your Loads to set exact values."  
**Fix option 2 (full):** After wizard completion, the `SeasonalLoadBreakdown` should re-render using the just-saved `SavedLoadProfile`.

**Files affected:**
- `src/components/feature/wizard/loads/SeasonalLoadBreakdown.tsx`

### Gap 4: MEDIUM — Trip Planner uses simplified solar estimate
**What's wrong:** `/trip-planner` calculates solar as `totalSolarW × psh × 0.85` (flat efficiency). It should call `computeArrayDerating()` with the seasonal scenario.

**Files affected:**
- `src/pages/trip-mode/components/SocProjectionChart.tsx`
- `src/pages/trip-mode/page.tsx`

### Gap 5: LOW — `/loads` page sends naive Wh to Watt context
**What's wrong:** `WattCompanion` context on the loads page sends `simpleDcWh + simpleAcWh` (naive sum). Watt's proper payload now uses the `seasonalDemandMap` from `WattPanel.tsx` which IS correct. But if Watt is already open and someone navigates to the loads page, the page context updates with the naive number. This is low priority since the Watt payload takes precedence.

---

## 6. The Unification Sprint Plan

### Sprint A: Fix the Loads Page (Highest User-Visible Impact)
**Goal:** The `/loads` page library tab shows the same seasonal Wh as the Rig Hub dashboard.

Tasks:
1. `useLoadItemCalculations` hook — add `activeSeason` parameter, call `resolveLoadHoursForSeason()` for each load
2. `LoadSummaryBar` — show active season Wh, not naive total
3. `LoadDailyBreakdown` — show seasonal breakdown using `resolveLoadHoursForSeason()`
4. `/loads page.tsx` — pass active season from location profile to all calculation hooks

Estimated complexity: Medium — touches 4 files, no new data sources needed.

### Sprint B: Fix the Season Overview Solar Calculation
**Goal:** The battery fill % in Season Overview uses full system-level solar efficiency, not panel-level only.

Tasks:
1. Replace `gen = totalSolarW × psh × retentionPct / 100` with `realisticKwh × 1000` from `computeArrayDerating()`
2. Ensure `computeArrayDerating()` is called once per season per array (not per render)

Estimated complexity: Low — touches 1 file, function already exists.

### Sprint C: Canonical Pre-Computed Seasonal Map in Database
**Goal:** Compute and store `seasonal_load_demand` and `seasonal_solar_generation` directly in `load_profiles` or `rig_snapshots` so all consumers read from DB, not re-derive.

Tasks:
1. Add `seasonal_demand_map` JSONB column to `load_profiles` table
2. Compute on every save using `resolveLoadHoursForSeason()`
3. Add `seasonal_solar_map` JSONB to `rig_snapshots`
4. Compute on every snapshot rebuild using `computeArrayDerating()`
5. All consumers (Watt, Trip Planner, Wizard) read from these columns

Estimated complexity: High — schema change + migration + update all write paths.

### Sprint D: Wizard Alignment
**Goal:** The wizard's "Why sized for Summer" card shows numbers consistent with what the Rig Hub will show after saving.

Tasks:
1. On wizard completion, save the profile and re-render `SeasonalLoadBreakdown` using `SavedLoadProfile`
2. OR add a clear disclaimer that numbers update after saving

Estimated complexity: Medium.

---

## 7. Recommended Order

Do these in order:

1. **Sprint A** — Fix the loads page (you see this every day, most frustrating)
2. **Sprint B** — Fix Season Overview solar calc (small, high accuracy gain)
3. **Sprint C** — Store computed values in DB (architectural foundation)
4. **Sprint D** — Wizard alignment (lowest priority, happens during planning not daily use)

---

## 8. The One Function That Should Be Used Everywhere

This is the canonical load hours function. Everything should call this:

```typescript
// src/lib/loadEngine.ts
resolveLoadHoursForSeason(load, season, seasonalOverrides)
```

This is the single source of truth for "how many hours does this load run in season X?"

Precedence chain:
1. `seasonal_overrides["loadId-season"].hoursPerDay` — user's explicit setting (wins)
2. `load.seasonalDefaults[season]` — database-stored appliance defaults
3. `matchSeasonalHint(presetId, label)` — app-level heuristics (lights more in winter, AC off in winter)
4. `load.hoursPerDay` — base setting (no seasonal variation)

**If any code in the app isn't calling this function for season-aware calculations, it's wrong.**

Similarly for solar:

```typescript
// src/lib/solarEngine.ts  
computeArrayDerating(array, context) → { realisticKwh }
```

This is the canonical solar generation function. `realisticKwh` includes panel physics + MPPT + cable + battery charge losses.

**If any code is using `totalSolarW × psh × 0.8` instead of this, it will be wrong.**

---

## 9. Files That Need To Be Updated Per Sprint

### Sprint A — Loads Page Fix
| File | Change |
|------|--------|
| `src/components/feature/wizard/loads/useLoadCalculations.ts` | Add `activeSeason` to `useLoadItemCalculations`, call `resolveLoadHoursForSeason` |
| `src/pages/loads/components/LoadSummaryBar.tsx` | Show season-adjusted Wh |
| `src/pages/loads/components/LoadDailyBreakdown.tsx` | Use `resolveLoadHoursForSeason` for per-season display |
| `src/pages/loads/page.tsx` | Pass `activeSeason` derived from location profile |

### Sprint B — Season Overview Solar
| File | Change |
|------|--------|
| `src/pages/rig-hub/components/RigDashboardTab.tsx` | Replace `gen` calculation in `SeasonOverview` with `realisticKwh × 1000` |

### Sprint C — Database Storage
| File | Change |
|------|--------|
| Supabase migration | Add `seasonal_demand_map` JSONB to `load_profiles` |
| Supabase migration | Add `seasonal_solar_map` JSONB to `rig_snapshots` |
| `src/pages/loads/data.ts → upsertLoadProfileAsync()` | Compute + store `seasonal_demand_map` on save |
| `src/lib/wattSnapshot.ts → refreshSnapshot()` | Compute + store `seasonal_solar_map` on rebuild |
| `src/components/feature/watt/WattPanel.tsx` | Read from DB instead of re-computing |
| `src/pages/trip-mode/page.tsx` | Read from `rig_snapshots.seasonal_solar_map` |

### Sprint D — Wizard Alignment
| File | Change |
|------|--------|
| `src/components/feature/wizard/loads/SeasonalLoadBreakdown.tsx` | Add note OR switch to SavedLoadProfile data post-save |
| `src/components/feature/wizard/WizardOutcomeStep.tsx` | Read from saved profile after completion |

---

*This document is the planning foundation. Do not modify the codebase until you've decided which sprint to execute first.*