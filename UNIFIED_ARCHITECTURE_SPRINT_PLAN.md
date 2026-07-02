# Unified Architecture Sprint Plan
## Trip Planner + Component Logic + Solar Data Model

**Date:** May 30, 2026
**Based on:** Full codebase review of Trip Planner, Solar Physics, DCC50S Logic, and Atomic Component Model
**Scope:** Foundation → Component Logic → Solar Unification → Trip Planner → Full Migration

---

## Executive Summary

This plan consolidates three major architectural streams:

1. **Trip Planner Fixes** — The page hangs due to uncontrolled async calls, has CSS bugs, redundant context bars, and stale data
2. **Universal Component Logic Model** — Replace DCC50S special-case with a generic product behavior model that applies to every component (MPPT startup, inverter idle, BMS temp cutoff, etc.)
3. **Common Solar Data Model** — One `useSolarRuntime` hook that all pages consume, instead of 5 independent solar engines with hardcoded `0.80` efficiency

**Critical Principle:** Build the foundation first. Don't migrate trip viability to a new solar model until the component logic model exists. Don't build the component logic model until the database schema is ready.

---

## Phase 1: Foundation (Sprints 1-3)

### Sprint 1: Database Schema — Product Logic + Component Settings

**Goal:** Create the data model that everything else depends on.

| # | Task | Effort | Details |
|---|------|--------|---------|
| 1.1 | Create `product_logic` table | 0.5 day | `id`, `product_id`, `logic_type`, `param_key`, `param_value`, `param_text`, `is_factory_default`, `firmware_version`, `source`, `confidence` |
| 1.2 | Create `component_settings` table | 0.5 day | `id`, `system_id`, `component_id`, `component_category`, `param_key`, `param_value`, `param_text`, `overridden_at`, `reason` |
| 1.3 | Add `userSettings` to `AtomicChargeController` | 0.5 day | `absorptionVoltageV`, `floatVoltageV`, `maxChargeCurrentA`, `lowSolarShutdownA`, `mpptMode` |
| 1.4 | Add `userSettings` to `AtomicInverter` | 0.5 day | `idleDrawW`, `sleepModeThresholdW`, `powerSaveMode` |
| 1.5 | Add `bmsLogic` to `AtomicBattery` | 0.5 day | `minChargeTempC`, `maxChargeTempC`, `minDischargeTempC`, `balanceVoltageV` |
| 1.6 | Seed `product_logic` for top 10 products | 1 day | DCC50S, DCC30S, IP67, Victron 100/50, Victron 75/15, Renogy Rover 40A, Renogy Rover 60A, Redarc BCDC1250D, Redarc BCDC1225D, Generic MPPT |
| 1.7 | RLS policies for new tables | 0.5 day | Standard owner-based policies |
| 1.8 | Build check | 0.5 day | Verify no build errors |

**Exit Criteria:**
- `product_logic` table has 10+ rows with real DCC50S, DCC30S, IP67 data
- `component_settings` table has RLS policies
- `AtomicChargeController` has `userSettings` in the schema
- `AtomicInverter` has `userSettings` in the schema
- `AtomicBattery` has `bmsLogic` in the schema

**Data Model:**

```sql
-- Product Logic (factory behavior rules)
CREATE TABLE product_logic (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID REFERENCES products(id),
  logic_type TEXT NOT NULL, -- "mppt_startup", "dual_path_threshold", "inverter_idle", "bms_low_temp_cutoff"
  param_key TEXT NOT NULL,  -- "min_pv_voltage_v", "mppt_only_threshold_a", "idle_draw_w", "cutoff_temp_c"
  param_value NUMERIC,
  param_text TEXT,
  is_factory_default BOOLEAN DEFAULT true,
  firmware_version TEXT,
  source TEXT, -- "datasheet", "user_manual", "manufacturer_support"
  confidence TEXT, -- "verified", "inferred", "community_reported"
  created_at TIMESTAMP DEFAULT now()
);

-- Component Settings (per-instance user overrides)
CREATE TABLE component_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  system_id UUID REFERENCES saved_systems(id),
  component_id TEXT NOT NULL,
  component_category TEXT NOT NULL,
  param_key TEXT NOT NULL,
  param_value NUMERIC,
  param_text TEXT,
  overridden_at TIMESTAMP DEFAULT now(),
  reason TEXT, -- "factory_default", "user_changed", "auto_detected"
  created_at TIMESTAMP DEFAULT now()
);
```

---

### Sprint 2: Generic Component Logic Engine

**Goal:** Replace `dcc50sLogic.ts` with a universal engine that handles ALL component types.

| # | Task | Effort | Details |
|---|------|--------|---------|
| 2.1 | Create `ChargeControllerBehavior` interface | 0.5 day | MPPT basics + dual-path logic + output limits |
| 2.2 | Create `calculateControllerOutput()` function | 1 day | Generic dual-path logic, replaces `calculateDcc50sOutput()` |
| 2.3 | Create `InverterBehavior` interface | 0.5 day | Idle draw, sleep mode, efficiency curve |
| 2.4 | Create `calculateInverterLoad()` function | 0.5 day | Adds idle draw to load profile |
| 2.5 | Create `BatteryBmsBehavior` interface | 0.5 day | Temp cutoff, charge limits |
| 2.6 | Create `applyBmsLimits()` function | 0.5 day | Zeroes charge when temp < cutoff |
| 2.7 | Create `loadComponentBehavior()` function | 0.5 day | Queries `product_logic` + `component_settings`, returns merged behavior |
| 2.8 | Delete `dcc50sLogic.ts` | 0.5 day | All callers migrated to generic engine |
| 2.9 | Build check | 0.5 day | |

**Exit Criteria:**
- `calculateControllerOutput()` handles DCC50S, DCC30S, IP67, and regular MPPTs
- `calculateInverterLoad()` adds idle draw to daily load
- `applyBmsLimits()` respects temperature cutoffs
- `loadComponentBehavior()` reads from `product_logic` + `component_settings`
- `dcc50sLogic.ts` deleted
- All existing tests pass

**Key Interfaces:**

```typescript
interface ChargeControllerBehavior {
  mpptStartupVoltageV: number;
  minPvVoltageV: number;
  trackingEfficiency: number;
  dualPath?: {
    alternatorPathMaxA: number;
    mpptOnlyThresholdA: number;
    lowSolarShutdownA: number;
    combinedMode: "parallel" | "priority" | "auto";
  };
  maxChargeCurrentA: number;
  maxChargeVoltageV: number;
  chargeCurve: "bulk_absorption_float" | "mppt_only";
}

interface InverterBehavior {
  idleDrawW: number;
  sleepModeThresholdW: number;
  peakEfficiency: number;
  efficiencyCurve: Array<{ loadPct: number; efficiency: number }>;
}

interface BatteryBmsBehavior {
  minChargeTempC: number;
  maxChargeTempC: number;
  minDischargeTempC: number;
  balanceVoltageV: number;
  maxChargeCurrentA: number;
}
```

---

### Sprint 3: Trip Planner Emergency Fixes

**Goal:** Stop the hang. Fix CSS. Remove redundant bars.

| # | Task | Effort | Details |
|---|------|--------|---------|
| 3.1 | Fix `color-mix` invalid CSS in `TripWeatherAlerts` | 0.5 day | `style={{ background: "color-mix(in srgb, #0000.05)" }}` → proper syntax or remove |
| 3.2 | Fix `classi` typo in `TripViabilityPanel` | 0.5 day | `classi` → `className` |
| 3.3 | Fix `color-mix` in `DashboardSidebar` | 0.5 day | Same invalid syntax |
| 3.4 | Add `AbortController` to campsite query | 0.5 day | Limit to 100 rows, add abort on unmount |
| 3.5 | Deduplicate `loadAllSystemsAsync()` calls | 0.5 day | Cache result, don't call twice |
| 3.6 | Remove bottom `RigContextBar` from TripPlannerPage | 0.5 day | Already in sidebar, it's redundant |
| 3.7 | Fix `HubShell` context bar for active rig | 0.5 day | Pass `contextBarBuild` so "No active build selected" disappears |
| 3.8 | Wrap TripPlannerPage in `TripErrorBoundary` | 0.5 day | Currently unwrapped |
| 3.9 | Debounce `recalculateViability()` | 0.5 day | Don't fire on every stop update |
| 3.10 | Fix `startingSoc` fallback | 0.5 day | Pull from monitoring reading, not hardcoded 100 |
| 3.11 | Fix GPX share URL | 0.5 day | Use `shareToken` not `id` |
| 3.12 | Fix collaborator invite | 0.5 day | Look up user by email, don't insert email as UUID |
| 3.13 | Fix `TripTemplatesInline` navigate | 0.5 day | Don't navigate to `/trip-planner` when already there |
| 3.14 | Add `isActive` filtering to trip viability | 0.5 day | Ignore inactive arrays |
| 3.15 | Build check | 0.5 day | |

**Exit Criteria:**
- Trip planner page loads without hanging
- No invalid CSS syntax anywhere
- No redundant rig context bars
- Error boundary wraps the page
- Campsite query is limited and cancellable
- `startingSoc` uses real data
- Share URL uses token
- Collaborator invite works

---

## Phase 2: Component Logic Depth (Sprints 4-5)

### Sprint 4: Component Settings UI

**Goal:** Let users configure their component settings in the Rig Hub.

| # | Task | Effort | Details |
|---|------|--------|---------|
| 4.1 | Create `ComponentSettingsPanel` | 1 day | Generic settings panel for any component type |
| 4.2 | DCC50S-specific settings card | 0.5 day | `lowSolarShutdownA` slider (0-10A), max charge current override |
| 4.3 | Victron MPPT settings card | 0.5 day | Absorption voltage, float voltage, tail current |
| 4.4 | Inverter idle draw settings | 0.5 day | Show detected vs configured idle draw |
| 4.5 | Battery BMS settings | 0.5 day | Min charge temp, max charge current |
| 4.6 | Save to `component_settings` table | 0.5 day | On change, write to Supabase |
| 4.7 | Wire into `RigComponentsTab` | 0.5 day | "Configure" button on each component card |
| 4.8 | Build check | 0.5 day | |

**Exit Criteria:**
- User can click "Configure" on any component in Rig Hub
- DCC50S users can set `lowSolarShutdownA` from 0-10A
- Settings persist to `component_settings` table
- Physics engine reads user overrides

---

### Sprint 5: Troubleshooting Integration

**Goal:** Use component logic for Watt troubleshooting answers.

| # | Task | Effort | Details |
|---|------|--------|---------|
| 5.1 | Add component behavior context to `ask-my-system` | 1 day | Pass `ChargeControllerBehavior`, `InverterBehavior`, `BatteryBmsBehavior` |
| 5.2 | Update Watt personality prompt | 0.5 day | "Reference the user's component settings, not generic defaults" |
| 5.3 | Add `confidence` handling | 0.5 day | If `confidence === "inferred"`, Watt says "verify with your manual" |
| 5.4 | Add firmware version tracking | 0.5 day | Ask user for firmware version, store in `component_settings` |
| 5.5 | Build check | 0.5 day | |

**Exit Criteria:**
- Watt knows the user's DCC50S shutdown threshold
- Watt can say "Your Victron 100/50 needs 5V above battery to start tracking"
- Inferred settings trigger a "verify with manual" disclaimer
- Firmware version is tracked per component

---

## Phase 3: Solar Unification (Sprints 6-9)

### Sprint 6: Unified Weather Service

**Goal:** One weather fetch, shared cache, all consumers.

| # | Task | Effort | Details |
|---|------|--------|---------|
| 6.1 | Create `src/lib/weatherService.ts` | 1 day | Single service, fetches Open-Meteo once per (lat, lon) per hour |
| 6.2 | Create shared forecast cache | 0.5 day | In-memory Map keyed by `lat,lon` — not per-page |
| 6.3 | Add cache invalidation | 0.5 day | Invalidates when rig location changes |
| 6.4 | Merge `trip_weather_cache` table into unified cache | 0.5 day | Trip planner reads from shared cache, not separate table |
| 6.5 | Delete `solarApi.ts` forecast cache | 0.5 day | `forecastCache` in `solarApi.ts` is now redundant |
| 6.6 | Build check | 0.5 day | |

**Exit Criteria:**
- One weather fetch per location per hour
- Dashboard and trip planner share the same forecast data
- Cache invalidates when location changes
- No duplicate API calls

---

### Sprint 7: Unified Load Profile

**Goal:** One canonical load profile per rig, not guesses.

| # | Task | Effort | Details |
|---|------|--------|---------|
| 7.1 | Create `src/lib/loadProfile.ts` | 1 day | Single canonical load profile per rig |
| 7.2 | Read from Loads page saved profiles | 0.5 day | Use `load_profiles` table if user has saved profiles |
| 7.3 | Smart fallback from enabled appliances | 0.5 day | If no saved profile, estimate from enabled loads |
| 7.4 | Add inverter idle draw to load profile | 0.5 day | `calculateInverterLoad()` from Sprint 2 |
| 7.5 | Add battery BMS heater to load profile | 0.5 day | If `requiresBatteryHeater` is true |
| 7.6 | Return `hourlyLoadW[]` not just `dailyLoadWh` | 0.5 day | Loads aren't flat across the day |
| 7.7 | Build check | 0.5 day | |

**Exit Criteria:**
- `loadProfile.ts` returns `hourlyLoadW[]` for any rig
- Inverter idle draw is included
- Battery BMS heater is included if applicable
- Falls back to smart estimate if no saved profile
- All consumers use the same load profile

---

### Sprint 8: Unified Solar Runtime (`useSolarRuntime`)

**Goal:** One hook that computes solar data once, consumed everywhere.

| # | Task | Effort | Details |
|---|------|--------|---------|
| 8.1 | Create `SolarRuntime` interface | 0.5 day | `hourlySlots`, `dailySummaries`, `arrayResults`, `controllerResults`, `dailyLoadWh`, `forecast` |
| 8.2 | Create `src/lib/solarRuntime.ts` | 1.5 days | Compute function using `solarPhysics.ts` as the ONLY physics engine |
| 8.3 | Create `useSolarRuntime` hook | 1 day | Wraps weather fetch + load profile + physics engine |
| 8.4 | Respect `isActive` flags | 0.5 day | Filter out inactive arrays and controllers |
| 8.5 | Run DCC50S logic per controller | 0.5 day | Use `calculateControllerOutput()` from Sprint 2 |
| 8.6 | Return `adjustedLoadWh` | 0.5 day | Include component-level parasitic draws |
| 8.7 | Build check | 0.5 day | |

**Exit Criteria:**
- `useSolarRuntime(activeRig)` returns full `SolarRuntime` object
- Uses `solarPhysics.ts` as the only physics engine
- Respects `isActive` flags
- Runs per-controller logic (DCC50S, regular MPPT, etc.)
- Includes adjusted load profile
- Caches result, doesn't recompute on every render

**Interface:**

```typescript
interface SolarRuntime {
  hourlySlots: HourlySolarSlot[];
  dailySummaries: DailySolarSummary[];
  arrayResults: Array<{
    arrayId: string;
    hourly: Array<{ hour: number; poa: number; cellTemp: number; powerW: number; clippedW: number }>;
    dailyTotalWh: number;
  }>;
  controllerResults: Array<{
    controllerId: string;
    mode: "mppt_only" | "dcdc_only" | "combined";
    outputA: number;
    outputW: number;
  }>;
  dailyLoadWh: number;
  hourlyLoadW: number[];
  forecast: SolarForecastResult;
  forecastFetchedAt: number;
  forecastLocation: { lat: number; lon: number };
}
```

---

### Sprint 9: Solar Physics Engine Refactor

**Goal:** `solarPhysics.ts` takes controller behavior instead of static params.

| # | Task | Effort | Details |
|---|------|--------|---------|
| 9.1 | Refactor `calculateDailyYield()` | 1.5 days | Take array of `{ array: AtomicSolarArray; controller: ChargeControllerBehavior }` |
| 9.2 | Refactor `computeArrayHour()` | 1 day | Use per-controller `trackingEfficiency`, `mpptStartupVoltageV` |
| 9.3 | Add `combineControllerOutputs()` | 0.5 day | Merge outputs for systems with multiple controllers |
| 9.4 | Update `useRigSolarForecast.ts` | 0.5 day | Use new `calculateDailyYield()` signature |
| 9.5 | Delete `SYSTEM_EFFICIENCY = 0.80` everywhere | 0.5 day | `tripViability.ts`, `trip-mode/page.tsx`, `SolarForecastWidget.tsx`, `solarCalc.ts` |
| 9.6 | Build check | 0.5 day | |

**Exit Criteria:**
- `calculateDailyYield()` takes controller behavior array
- `computeArrayHour()` uses per-controller startup voltage and tracking efficiency
- `combineControllerOutputs()` merges multi-controller systems
- `useRigSolarForecast.ts` updated
- `SYSTEM_EFFICIENCY = 0.80` is gone from ALL files
- Physics engine is the only source of truth

---

## Phase 4: Trip Planner Migration (Sprints 10-11)

### Sprint 10: Trip Viability Migration

**Goal:** Trip viability uses `useSolarRuntime` instead of `SYSTEM_EFFICIENCY = 0.80`.

| # | Task | Effort | Details |
|---|------|--------|---------|
| 10.1 | Migrate `tripViability.ts` to use `SolarRuntime` | 1.5 days | Replace `SYSTEM_EFFICIENCY = 0.80` with actual hourly production |
| 10.2 | Use `SolarRuntime.dailyLoadWh` instead of `batteryWh * 0.30` | 0.5 day | |
| 10.3 | Use `SolarRuntime.dailySummaries[date].totalWh` for yield | 0.5 day | |
| 10.4 | Add hemisphere detection to solar tilt | 0.5 day | Northern = south-facing (180°), Southern = north-facing (0°) |
| 10.5 | Fix `getDailyLoadWh()` to use actual load profile | 0.5 day | |
| 10.6 | Add `isActive` filtering to trip viability | 0.5 day | |
| 10.7 | Build check | 0.5 day | |

**Exit Criteria:**
- Trip viability uses `useSolarRuntime` for production estimates
- No `SYSTEM_EFFICIENCY = 0.80` anywhere in trip viability
- `getDailyLoadWh()` uses actual load profile
- Hemisphere detection for solar tilt
- Inactive arrays are filtered out

---

### Sprint 11: Trip Mode + Solar Forecast Widget Migration

**Goal:** All remaining pages use `useSolarRuntime`.

| # | Task | Effort | Details |
|---|------|--------|---------|
| 11.1 | Migrate `trip-mode/page.tsx` to use `useSolarRuntime` | 1 day | Stop hardcoding `15° tilt, 180° azimuth` |
| 11.2 | Migrate `SolarForecastWidget.tsx` to use `useSolarRuntime` | 1 day | Use per-array yield instead of `totalWp * 0.80` |
| 11.3 | Migrate `solarCalc.ts` (Rig Hub planner) to use `useSolarRuntime` | 1 day | Delete simplified `calcTiltFactor` / `calcAzimuthFactor` |
| 11.4 | Auto-populate Solar Forecast page from rig data | 0.5 day | Pre-fill panel specs, tilt, azimuth, mount type from `atomicInventory` |
| 11.5 | Add `isActive` filtering to all engines | 0.5 day | |
| 11.6 | Build check | 0.5 day | |

**Exit Criteria:**
- Trip mode uses actual array tilt/azimuth from `atomicInventory`
- Solar forecast widget calculates per-zone, not aggregate
- Rig Hub planner uses physics engine, not simplified factors
- Solar forecast page auto-populates from rig data
- All engines respect `isActive`

---

## Phase 5: Full Migration (Sprints 12-13)

### Sprint 12: What-If Simulator + SOC Trajectory

**Goal:** What-if scenarios modify `SolarRuntime` input params and recompute.

| # | Task | Effort | Details |
|---|------|--------|---------|
| 12.1 | Migrate `WhatIfSimulator` to use `useSolarRuntime` | 1 day | Modify `SolarRuntime` params and recompute |
| 12.2 | Fix `startingSoc` in WhatIfSimulator | 0.5 day | Use actual current SOC, not 100 |
| 12.3 | Migrate `SocTrajectoryChart.tsx` to use hourly slots | 0.5 day | Use `hourlyLoadW[]` instead of `dailyLoadWh / 24` |
| 12.4 | Migrate `EnergyFlowDiagram.tsx` to use `SolarRuntime` | 0.5 day | Show real per-controller, per-array output |
| 12.5 | Migrate `SmartEquipmentRecommendations` to use `SolarRuntime` | 0.5 day | |
| 12.6 | Build check | 0.5 day | |

**Exit Criteria:**
- What-if simulator modifies `SolarRuntime` and recomputes via physics engine
- `startingSoc` uses actual current SOC
- SOC trajectory uses real hourly load slots
- Energy flow diagram shows real per-controller output
- All recommendations use unified solar data

---

### Sprint 13: Cleanup + Delete Legacy

**Goal:** Remove all legacy code that the new model replaces.

| # | Task | Effort | Details |
|---|------|--------|---------|
| 13.1 | Delete `componentsBridge.ts` (if no longer used) | 0.5 day | `atomicInventory` is now the canonical source |
| 13.2 | Delete `derating.ts` (replaced by physics engine) | 0.5 day | |
| 13.3 | Delete `solarCapacity.ts` (replaced by physics engine) | 0.5 day | |
| 13.4 | Update `existingComponents` usage audit | 0.5 day | Find all pages still reading `existingComponents` |
| 13.5 | Migrate remaining `existingComponents` readers to `atomicInventory` | 1 day | |
| 13.6 | Delete mock solar data files | 0.5 day | If real data is working everywhere |
| 13.7 | Build check | 0.5 day | |

**Exit Criteria:**
- `componentsBridge.ts` deleted or clearly marked deprecated
- `derating.ts` deleted or marked deprecated
- `solarCapacity.ts` deleted or marked deprecated
- All pages read `atomicInventory` instead of `existingComponents`
- No orphaned mock files
- Build passes

---

## Phase 6: Edge Cases + Polish (Sprints 14-15)

### Sprint 14: Edge Cases

**Goal:** Handle all the edge cases identified in the review.

| # | Task | Effort | Details |
|---|------|--------|---------|
| 14.1 | Deduplicate weather fetches | 0.5 day | Dashboard and trip planner share one fetch |
| 14.2 | Fix stop ordering mismatch in `TripAwareBriefing` | 0.5 day | Use `stopId` not `stopIndex` for matching |
| 14.3 | Fix DST bug in `AddStopModal` | 0.5 day | Use date library, not `+ nights * 86400000` |
| 14.4 | Add generic fallback for unknown components | 0.5 day | Conservative defaults with "unverified" badge |
| 14.5 | Add monitoring "auto-detect settings" stub | 0.5 day | Data model supports `source: "monitoring"` |
| 14.6 | Add battery health degradation to physics | 0.5 day | `panelAge` affects output |
| 14.7 | Add soiling level to physics | 0.5 day | `soilingLevel` affects output |
| 14.8 | Build check | 0.5 day | |

**Exit Criteria:**
- Weather is fetched once per location
- Stop ordering in briefing matches viability
- DST changes handled correctly
- Unknown components get conservative fallback
- Battery health degradation affects calculations
- Soiling level affects calculations

---

### Sprint 15: Testing + Documentation

**Goal:** Verify everything works, document the new architecture.

| # | Task | Effort | Details |
|---|------|--------|---------|
| 15.1 | Write test cases for `calculateControllerOutput()` | 1 day | All 5 DCC50S cases + regular MPPT |
| 15.2 | Write test cases for `useSolarRuntime` | 1 day | Mock data, verify caching |
| 15.3 | Write test cases for `loadComponentBehavior()` | 0.5 day | Factory default vs user override |
| 15.4 | Smoke test Trip Planner | 0.5 day | Create trip, add stops, verify viability |
| 15.5 | Smoke test Trip Mode | 0.5 day | Verify solar forecast matches dashboard |
| 15.6 | Smoke test Solar Forecast Widget | 0.5 day | Verify numbers match physics engine |
| 15.7 | Write architecture document | 0.5 day | `docs/SOLAR_ARCHITECTURE.md` |
| 15.8 | Build check | 0.5 day | |

**Exit Criteria:**
- All test cases pass
- Trip planner smoke test passes
- Trip mode smoke test passes
- Solar forecast widget smoke test passes
- Architecture document exists
- Build passes

---

## Appendix A: The 5 Independent Solar Engines (Before)

| Engine | Location | Physics Fidelity | Uses Rig Data? |
|---|---|---|---|
| A. Rig Solar Forecast | `useRigSolarForecast.ts` | Very High | Yes |
| B. Trip Viability | `tripViability.ts` | Low | No |
| C. Trip Mode | `trip-mode/page.tsx` | Low | No |
| D. Solar Forecast Widget | `SolarForecastWidget.tsx` | Medium | Partial |
| E. Rig Hub Planner | `solarCalc.ts` | Low-Medium | No |

## Appendix B: The 1 Unified Engine (After)

| Engine | Location | Physics Fidelity | Uses Rig Data? |
|---|---|---|---|
| Unified Solar Runtime | `useSolarRuntime` → `solarRuntime.ts` | Very High | Yes |

All pages consume `useSolarRuntime(activeRig)` which returns a `SolarRuntime` object computed once by the physics engine.

## Appendix C: The 5 Categories of Component Logic (After)

| Category | Examples | Status After Plan |
|---|---|---|
| A. Dual-path charge logic | DCC50S, DCC30S, IP67, BCDC | `calculateControllerOutput()` handles all |
| B. MPPT tracking logic | Any standalone MPPT | `ChargeControllerBehavior.mpptStartupVoltageV` |
| C. Inverter idle/standby | Any inverter | `InverterBehavior.idleDrawW` |
| D. Battery BMS charge logic | Any LiFePO4 with BMS | `BatteryBmsBehavior.minChargeTempC` |
| E. DC-DC standalone logic | Redarc BCDC, Sterling | `ChargeControllerBehavior.dualPath` |

## Appendix D: Questions to Resolve Before Sprint 1

| # | Question | Recommendation |
|---|---|---|
| 1 | How to populate `product_logic`? | Start with manual curation for top 10 products (Option A). Fastest path to accuracy. |
| 2 | Firmware version tracking? | Yes, add `firmware_version` column. Ask user in settings UI. |
| 3 | Settings scope? | Start with **Minimal** (dual-path thresholds) + standard (absorption/float voltage). Don't build full settings UI yet. |
| 4 | Inverter idle draw in load profile? | Yes, add in Sprint 7 as part of load profile unification. |
| 5 | Generic fallback for unknown components? | Option A: Conservative fallback with "unverified" badge. |
| 6 | Monitoring auto-detect? | Data model supports it (Sprint 1). UI is Sprint 15+. |

---

## Total Effort Estimate

| Phase | Sprints | Effort |
|-------|---------|--------|
| Foundation (1-3) | 3 sprints | ~12 days |
| Component Logic (4-5) | 2 sprints | ~8 days |
| Solar Unification (6-9) | 4 sprints | ~16 days |
| Trip Planner Migration (10-11) | 2 sprints | ~8 days |
| Full Migration (12-13) | 2 sprints | ~8 days |
| Edge Cases + Polish (14-15) | 2 sprints | ~8 days |
| **Total** | **15 sprints** | **~60 days** |

At 1 sprint per week (realistic for a single dev with this scope): **15 weeks**.
At 2 sprints per week (aggressive, with focused effort): **8 weeks**.

---

## Recommended Start Order

**Sprint 1 (Day 1):** Database schema for `product_logic` + `component_settings`
**Sprint 2 (Day 2-3):** Generic component logic engine
**Sprint 3 (Day 4-5):** Trip Planner emergency fixes (stop the hang)

This gives you:
- Day 1: Foundation data model
- Day 2-3: Foundation logic engine
- Day 4-5: Trip Planner is usable again

Then continue with the full plan.

---

*This is a living document. Updated 2026-05-30.*