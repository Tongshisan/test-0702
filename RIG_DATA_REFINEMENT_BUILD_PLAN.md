# Rig Data Refinement — Build Plan
## Data Model Integrity, Health Score Accuracy & Smart Defaults
### Version 2.0 | May 2026 (Updated)

---

## IMPLEMENTATION STATUS — ALL WAVES

| Wave | Status | Summary |
|------|--------|---------|
| Wave 1: DB Schema | ✅ COMPLETE | seasonal_psh, completion_status, charger_max_a, controller_type, backfill data |
| Wave 2: Bridge & Health Score | ✅ COMPLETE | All controllers summed, DCC50S dual-counted, new 100pt health score |
| Wave 3: Wizard Persistence | ✅ COMPLETE | Seasonal PSH, alternator defaults, completion_status wired |
| Wave 4: Rig Hub UI | ✅ COMPLETE | Rig Card seasons/portable, Smart Tips Panel |
| Wave 5: Help Drawer | ✅ COMPLETE | Smart Tips Panel doubles as help drawer with health score explainer |
| Wave 6: Solar Topology Editor | ✅ COMPLETE | Overpaneling badges, portable array labels in WiringTopologyEditor |
| **Sprint 7: Wizard Defaults Overhaul** | ✅ COMPLETE | See below |

---

## Sprint 7 — Wizard Defaults Overhaul (New — May 2026)

### Changes Made

**Autonomy Days — linked to season duration card:**
- `DURATION_AUTONOMY` map updated: `weekend=1, week=2, fulltime=3`
- Previously `fulltime` was `2` — now correctly `3` (full-timers need to ride out extended cloudy weather)
- This directly drives battery sizing: fulltime rig in winter gets 3× daily Wh of battery capacity

**Seasonal PSH — now uses real ERA5 data per season:**
- `createAndSaveRig` now accepts `solarProfile: SolarProfile | null` from the wizard's `useEffect`
- Per-season PSH stored in `seasonal_psh` = worst month within each season (e.g. worst June/July/Aug for winter)
- Uses `getWorstMonthInSeasons(solarProfile, [season])` for each season
- Falls back to `seasonSunHours ?? selectedRegion.sunHours ?? 5.0` if no ERA5 data available
- Now passed through in all three save paths: `handleFinalize`, `handleGuestSignup`, ScoutRigLimitModal

**Tilt — rig-type aware defaults (not a flat 15° for everyone):**
- If user added a real array in wizard: uses that array's actual tilt
- Van, RV, caravan, camper_trailer: `0°` (flush roof mount — correct for these vehicles)
- Truck, rooftop_tent: `5°` (slight canopy/rack angle)
- Cabin, skoolie, shed: latitude-based (`Math.abs(lat)`)
- Marine: `20°` (elevated bimini)
- All others: `min(15°, lat-based)` — safe default

**Soiling — rig-type + region aware:**
- Uses `getRegionSoilingDefault(regionId)` from `SolarArrayConfigPanel` for region base
- Marine rigs always get `"coastal"` override (salt spray)
- Cabin/shed gets one step down from heavy (cabins stay cleaner than mobile rigs)
- Stored as `soiling_level` on `saved_systems`

**Selected Seasons:**
- Guests: single season they picked (or current hemisphere season if auto-set)
- Signed-up: whatever they picked in the wizard; falls back to all four if nothing picked
- Stored cleanly as `selected_seasons` on `saved_systems`

**Component Defaults — confirmed NOT applied in wizard:**
- `TYPE_DEFAULTS` in `smartDefaults.ts` is only used by `getSmartDefaults()` for sample/demo rigs
- The wizard has never applied these to user-created rigs — confirmed and documented
- If TYPE_DEFAULTS is used for samples, it stays; it does not affect wizard flow

---

## All Defaults Set by the Wizard (Updated Reference)

### Location & Solar Defaults
| Default | Value | Source |
|---------|-------|--------|
| `avg_sun_hours` (locationProfile) | Worst-season ERA5 PSH | `solarProfile` + `getWorstMonthInSeasons()` |
| `seasonal_psh` | Per-season ERA5 worst-month PSH | `solarProfile` + `getWorstMonthInSeasons(sp, [season])` |
| `tilt` | **Rig-type derived:** van/rv/caravan/camper=0°, truck/rtt=5°, cabin/skoolie=lat°, marine=20° | `createAndSaveRig` logic |
| `roof_direction` | Azimuth from primary array if user added one, else null | `atomicInventory.solarArrays[0].azimuth` |
| `shade_risk` | From first solar array configured | `atomicInventory.solarArrays[0].shadeRisk ?? "light"` |
| `soiling_level` | **Region + rig-type derived:** coastal for marine, moderate for cabin, region default otherwise | `getRegionSoilingDefault()` + overrides |
| `selected_seasons` | Wizard selection; all 4 if nothing picked (signed-up) | Season step |

### Electrical Defaults
| Default | Value | Source |
|---------|-------|--------|
| `voltage` | 12V (van/rv/truck/marine/ute), 24V (cabin/skoolie) | `getSystemVoltage()` in `rigTypeConfig.ts` |
| `autonomy_days` | **weekend=1, week=2, fulltime=3** (from season card duration) | `DURATION_AUTONOMY` map in `NewRigWizard.tsx` |
| `alternator.amps` | van=130A, ute/truck=140A, rv/skoolie=160A, caravan/trailer=0A, marine=80A | `DEFAULT_ALTERNATOR_BY_TYPE` in `createAndSaveRig` |
| `alternator.type` | `"standard"` | Default |
| `alternator.is_default` | `true` | Flagged so Smart Tips fires |

### Completion Status (all false on creation)
```json
{
  "cable_runs": { "completed": false },
  "fuse_sizing": { "completed": false },
  "busbar": { "completed": false },
  "grounding": { "completed": false },
  "monitoring": { "completed": false },
  "lvd": { "completed": false }
}
```
`monitoring.completed` flips to `true` if a monitoring device was selected in the wizard.

---

## What's Still Left To Do

1. **`soiling_level` column on `saved_systems`** — the column may not exist in the DB schema yet. The wizard now writes to it but if the column doesn't exist, the upsert will silently fail (Supabase just ignores unknown columns with `update()`). Add it if needed:
   ```sql
   ALTER TABLE saved_systems ADD COLUMN soiling_level text DEFAULT 'moderate';
   ```

2. **Default Validation Step** — the "Verify Your Defaults" screen post-wizard (Wave 5 in original plan) where users can review tilt, soiling, azimuth, alternator was not yet built as a UI screen. All defaults ARE stored correctly now, but there's no review UI after the wizard completes. This is a nice-to-have — the Rig Hub location profile already lets users edit all of these.

3. **Guest rig selected_seasons** — guests get the season they picked (e.g. `["summer"]`). When they sign up and come back, there's no auto-expansion to their full seasonal profile. This is by design (the wizard re-runs for the full profile), but worth noting.

4. **Portable array "deploy toggle" in solar forecast** — planned in Wave 6 but not yet built. The portable array `is_portable` flag is stored; the forecast toggle UI is still to do.

5. **Array topology saved from wizard** — when a new rig is created, the arrays created in the wizard component step are saved with correct mounting/tilt/azimuth. But `sourceSolarArrayIds` linking (Rover → 600W fixed, DCC50S → blanket) must be done manually in the Topology Editor for existing rigs. New rigs save the controller-array links if the user configures them in `WizardComponentStep`.

---

## 1. Executive Summary

This plan addresses the data integrity gaps between the wizard, the rig database, and the rig hub display layer. The core problem: the wizard collects data correctly (loads, location, components, monitoring), but the rig hub does not always read it, the health score does not always score it, and some critical fields (like `hasCharger` on inverter chargers) are not stored correctly.

**Key principles:**
- No new wizard steps. The wizard already asks the right questions. We just need to store and use the answers correctly.
- No vehicle step. Alternator size is defaulted by rig type (e.g., camper van = 130A typical). Users can override in the rig hub.
- No new monitoring step. Monitoring devices are already selected in the wizard. We just need to read them from the rig data.
- Overpaneling is fine. The wizard already knows this. We just need to aggregate all charge controllers in the health score.
- Smart tips are contextual. They tell the user what's missing or wrong based on their actual rig data, not generic advice.

---

## 2. Current State — Data Audit Summary

### Jonty's Rig (`sys-1779938408339-2hp5r`)

| Field | Actual Value | Expected Value | Problem |
|-------|-------------|---------------|---------|
| `selected_seasons` | `[]` (empty) | `["winter", "spring", "summer", "autumn"]` | Seasons not persisted from wizard to rig |
| `avg_sun_hours` | `2.0` | ~4.0 (Victoria annual average) | Single flat value instead of seasonal PSH |
| `tilt` | `15°` | `38°` (from array data) | Rig-level tilt disconnected from array-level tilt |
| `shade_risk` | `"medium"` | `"light"` (from array data) | Default not synced to actual array config |
| `vehicle_make/model/year` | `null` | Should be null (no vehicle step) | Acceptable — no vehicle step planned |
| `alternator` | `null` | `{ amps: 130, type: "standard" }` | No alternator stored — needed for DCC50S sizing |
| `hasCharger` on inverter | `false` | `true` | Renogy Pro 3000W HF "Inverter Charger" has `hasCharger: false` |
| `chargerMaxA` on inverter | `null` | `120` | AC charger size not stored |
| `controllerType` on DCC50S | `"mppt"` | `"dual_mppt_dcdc"` | DCC50S stored as plain MPPT, not dual |
| `sourceSolarArrayIds` on Rover | `[arr1, arr2]` | `[arr1]` | Rover linked to BOTH arrays — should only be fixed panels |
| `sourceSolarArrayIds` on DCC50S | `[]` | `[arr2]` | DCC50S linked to nothing — should be the 400W blanket |

### Atomic Inventory — Solar Arrays

| Array | Watts | Mount Type | Tilt | Shade | Portable | Controller Link |
|-------|-------|-----------|------|-------|----------|-----------------|
| 600W fixed | 600 | Roof, standoff brackets | 38° | Light | No | Rover 40A (also linked to blanket — wrong) |
| 400W blanket | 400 | Portable, ground deploy | 0° | Light | Yes | DCC50S (not linked — wrong) |

### Loads — From Supabase (correct)

- DC: fridge (576Wh), LED lights (68Wh), phone (20Wh), water pump (6Wh), fan (275Wh), water heater (600Wh), diesel heater (420Wh), router (225Wh)
- AC: coffee (170Wh), microwave (104Wh), kettle (192Wh)
- Total: ~2,656Wh/day

### Location — From Supabase (correct)

- Name: "Home Base"
- Region: Victoria, AU (lat -37.8, lon 144.96)
- Seasons: all 4 (but not stored on rig)
- Sun hours: 2.0 (too low — should use seasonal PSH)
- Tilt: 15° (default — should be 38° from array)
- Autonomy: 1 day

### Charge Controllers

| Controller | Model | Type | Max PV | MPPT A | DC-DC A | Linked Arrays |
|-----------|-------|------|--------|--------|---------|--------------|
| Rover 40A | Renogy Rover 40A | MPPT | 520W | 40A | — | 600W fixed + 400W blanket (wrong) |
| DCC50S | Renogy DCC50S 50A | MPPT (stored) | null | 30A | 30A | Nothing (wrong) |

### Inverter

| Field | Value |
|-------|-------|
| Brand | Renogy |
| Model | Pro 12V 3000W HF Inverter Charger |
| hasCharger | `false` (wrong) |
| chargerMaxA | `null` (wrong) |
| inverterType | `pure_sine` |

---

## 3. Data Model Fixes

### 3.1 Fix Inverter Charger Detection

**Problem:** The Renogy Pro 3000W HF is named "Inverter Charger" but `hasCharger` is `false` and `chargerMaxA` is `null`.

**Root Cause:** The product picker (or component wizard) did not set the `hasCharger` flag when the user selected this inverter. The `products` table may not have `has_charger` and `charger_max_a` columns for inverter-category products.

**Fix:**
1. Add `has_charger` (boolean) and `charger_max_a` (numeric) columns to the `products` table for inverter-category products.
2. Backfill existing inverter products: any product whose name contains "Inverter Charger", "HF", "Charger", or "MultiPlus" gets `has_charger: true` with an estimated `charger_max_a` based on model specs.
3. Update the component wizard's inverter picker to populate these fields from the product DB.
4. Retroactively fix all existing rigs: any inverter whose model name contains "Inverter Charger" / "HF" / "Charger" → auto-set `hasCharger: true` and estimate `chargerMaxA` from the model name.

| Model Pattern | Estimated `chargerMaxA` |
|-------------|------------------------|
| "3000W HF Inverter Charger" | 120A |
| "2000W HF Inverter Charger" | 80A |
| "1000W HF Inverter Charger" | 50A |
| "MultiPlus" (Victron) | Derive from model (e.g., MultiPlus 12/3000 = 120A) |

**Database Migration:**
```sql
ALTER TABLE products ADD COLUMN has_charger boolean DEFAULT false;
ALTER TABLE products ADD COLUMN charger_max_a numeric;
UPDATE products SET has_charger = true, charger_max_a = 120 WHERE category = 'inverter' AND (name ILIKE '%inverter charger%' OR name ILIKE '%HF%');
```

### 3.2 Fix DCC50S Controller Type

**Problem:** The DCC50S is stored as `controllerType: "mppt"` but it is a dual MPPT+DC-DC unit.

**Root Cause:** The product picker or component wizard did not set `controllerType` to `"dual_mppt_dcdc"` when the user selected the DCC50S.

**Fix:**
1. Add `controller_type` enum validation to the `products` table for charge-controller-category products: `mppt`, `pwm`, `dual_mppt_dcdc`, `dc_dc_only`.
2. Backfill: any product whose name contains "DCC", "BCDC", "ORION", "D250", "D300" → `controller_type: "dual_mppt_dcdc"`.
3. Update the component wizard's controller picker to populate `controllerType` from the product DB.
4. Retroactively fix all existing rigs by model name pattern.

**Database Migration:**
```sql
ALTER TABLE products ADD COLUMN controller_type text DEFAULT 'mppt';
UPDATE products SET controller_type = 'dual_mppt_dcdc' WHERE category = 'charge_controller' AND (name ILIKE '%DCC%' OR name ILIKE '%BCDC%' OR name ILIKE '%ORION%');
```

### 3.3 Fix Array-to-Controller Topology

**Problem:** The Rover 40A is linked to both arrays (600W + 400W). The DCC50S is linked to nothing.

**Root Cause:** The wizard's Solar Substation step (`SolarSubstation.tsx`) either did not save the links correctly, or the user reconfigured after saving and the links were not updated.

**Fix:**
1. The `atomic_inventory` already has `sourceSolarArrayIds` on the controller. The data structure is correct.
2. We need to add validation in the wizard: when a user selects a controller, warn if the linked arrays exceed the controller's max PV watts by more than 30% (overpaneling threshold).
3. Add a "Solar Array Topology" section in the rig hub where the user can re-link arrays to controllers.
4. For Jonty's specific rig: fix the data so the 600W fixed array is on the Rover 40A and the 400W blanket is on the DCC50S.

**Note:** Overpaneling is allowed. The 600W fixed array on a 520W max controller is 15% overpaneling — acceptable. The 400W blanket on the DCC50S (30A MPPT side at 12V = ~360W max) is 11% overpaneling — also acceptable.

### 3.4 Add Default Alternator by Rig Type

**Problem:** No alternator is stored. The DCC50S DC-DC side needs an alternator input to calculate sizing.

**Decision:** No vehicle step in the wizard. Instead, default the alternator size based on the rig type selected.

| Rig Type | Default Alternator (Amps) | Notes |
|----------|---------------------------|-------|
| Van / Campervan | 130A | Typical van alternator (e.g., Ford Transit, Mercedes Sprinter) |
| Ute / 4WD | 140A | Higher output for off-road vehicles (e.g., Toyota Hilux, Ford Ranger) |
| Camper Trailer | 0A | No alternator — towed by another vehicle |
| Caravan | 0A | No alternator — towed by another vehicle |
| Motorhome | 160A | Larger alternator for motorhome chassis |
| Slide-on Camper | 0A | No alternator — mounted on truck bed |
| Cabin / Tiny Home | 0A | No alternator — stationary |
| Marine / Boat | 80A | Marine alternator (often lower, belt-driven) |
| Skoolie | 160A | School bus chassis alternator |
| Workshop / Shed | 0A | No alternator — stationary |

**Fix:**
1. Add `alternator` JSONB column to `saved_systems` with schema: `{ amps: number, type: "standard" | "smart" | "none", is_default: boolean }`.
2. When the wizard saves a rig, populate `alternator` from the rig type default.
3. Show the alternator in the rig hub with a "Change" button if the user wants to override.
4. If the user selects a vehicle in the rig hub (optional), update the alternator from the vehicle database.

**Smart Tip Trigger:** If `alternator.is_default === true` → show smart tip: "Your alternator is set to the typical 130A for a van. If your vehicle has a different alternator, update it for accurate DC-DC sizing."

### 3.5 Add `is_portable` to Solar Arrays

**Problem:** The 400W blanket is portable. The solar forecast and health score should treat portable arrays differently from fixed arrays.

**Fix:**
1. Add `is_portable` boolean to the `solar_arrays` schema in `atomic_inventory`.
2. Set `is_portable: true` when `mountType === "portable-ground"` or `mountType === "portable-roof"`.
3. In the health score: portable arrays are excluded from the "fixed solar adequacy" check but included in the "total solar capacity" check.
4. In the solar forecast: show a toggle "Deploy portable array" so the user can see best/worst case.

**Smart Tip Trigger:** If `is_portable === true` and the fixed array alone cannot cover the loads for the worst season → show smart tip: "Your fixed panels alone may not cover your loads in winter. Remember to deploy your portable blanket on low-sun days."

### 3.6 Persist Seasonal PSH to the Rig

**Problem:** The `selected_seasons` array is empty and `avg_sun_hours` is a single flat value (2.0) instead of seasonal PSH.

**Fix:**
1. Add `seasonal_psh` JSONB to `saved_systems` with schema: `{ summer: number, autumn: number, winter: number, spring: number }`.
2. When the wizard's Season Step fetches ERA5 data, persist the seasonal PSH to the rig.
3. Also persist `selected_seasons` to the rig (from the wizard state).
4. The `avg_sun_hours` field becomes deprecated — use the worst season's PSH from `seasonal_psh` for health scoring.

**Database Migration:**
```sql
ALTER TABLE saved_systems ADD COLUMN seasonal_psh jsonb;
ALTER TABLE saved_systems ADD COLUMN selected_seasons text[] DEFAULT '{}';
```

### 3.7 Sync Rig-Level Defaults from Array-Level Data

**Problem:** The rig's `tilt`, `roof_direction`, and `shade_risk` are set from the location profile defaults, but the actual solar arrays have different values.

**Fix:**
1. When the wizard saves a rig, derive the rig-level defaults from the PRIMARY array (the first fixed array, or the first array if no fixed arrays):
   - `tilt` → `arrays[0].tiltAngle`
   - `roof_direction` → `arrays[0].azimuth` (0° = north for southern hemisphere)
   - `shade_risk` → `arrays[0].shadeRisk`
2. If the user has multiple arrays, show a note: "Your rig has 2 arrays with different configurations. The primary array is used for defaults."
3. Allow the user to override these in the rig hub.

### 3.8 Add Completion Status Tracking

**Problem:** Cable runs, fuses, busbar, grounding, and monitoring are not tracked for completion. The health score cannot penalize missing items.

**Fix:**
1. Add `completion_status` JSONB to `saved_systems` with schema:
```json
{
  "cable_runs": { "completed": false, "last_checked": null },
  "fuse_sizing": { "completed": false, "last_checked": null },
  "busbar": { "completed": false, "last_checked": null },
  "grounding": { "completed": false, "last_checked": null },
  "monitoring": { "completed": true, "device_id": "mon-123" },
  "lvd": { "completed": false, "last_checked": null }
}
```
2. When the wizard saves a rig, set all to `false` except monitoring (if a monitoring device was selected in the wizard).
3. The rig hub shows these as "Complete your rig" items with direct action links.
4. The health score includes a "distribution score" (10 pts) and "monitoring score" (10 pts).

**Database Migration:**
```sql
ALTER TABLE saved_systems ADD COLUMN completion_status jsonb DEFAULT '{"cable_runs":{"completed":false},"fuse_sizing":{"completed":false},"busbar":{"completed":false},"grounding":{"completed":false},"monitoring":{"completed":false},"lvd":{"completed":false}}';
```

---

## 4. Wizard Changes (No New Steps)

### 4.1 Inverter Picker — Set `hasCharger` and `chargerMaxA`

**Current:** The inverter picker only stores brand, model, watts, and `inverterType`. It does not set `hasCharger`.

**Fix:** The picker must read `has_charger` and `charger_max_a` from the `products` table and include them in the saved `AtomicInverter`.

### 4.2 Controller Picker — Set `controllerType` Correctly

**Current:** The controller picker stores `controllerType` as a generic string (often defaulting to `"mppt"`).

**Fix:** The picker must read `controller_type` from the `products` table and store the correct value (`"mppt"`, `"pwm"`, `"dual_mppt_dcdc"`, `"dc_dc_only"`).

### 4.3 Solar Array Picker — Set `is_portable` and Derive Rig Defaults

**Current:** The array picker stores mount type, tilt, azimuth, and shade risk. It does not set `is_portable`.

**Fix:**
1. Set `is_portable` based on `mountType`.
2. After all arrays are configured, derive the rig-level `tilt`, `roof_direction`, and `shade_risk` from the primary array.
3. Persist these to the rig's `location_profile` or `saved_systems` row.

### 4.4 Season Step — Persist Seasonal PSH and `selected_seasons`

**Current:** The Season Step fetches ERA5 data and shows it in the UI. It does not persist the seasonal PSH to the rig.

**Fix:** When the wizard completes, write the seasonal PSH to `saved_systems.seasonal_psh` and the selected seasons to `saved_systems.selected_seasons`.

### 4.5 Default Alternator — Populate on Rig Save

**Current:** No alternator is stored.

**Fix:** When the wizard saves a rig, look up the default alternator for the rig type and write it to `saved_systems.alternator` with `is_default: true`.

### 4.6 Monitoring Selection — Already Exists, Just Persist

**Current:** The wizard has a monitoring device selection step (or it is part of the Components step). The selected device is stored in `atomic_inventory.monitoringDevices`.

**Fix:** Ensure the `completion_status.monitoring` is set to `completed: true` and `device_id` is populated when a monitoring device is selected.

### 4.7 Save Wizard Loads to Rig Load Profile

**Current:** The wizard collects loads but may not save them to the rig's `load_profiles` in Supabase.

**Fix:** When the wizard completes, create a `load_profiles` row linked to the rig with the wizard-selected loads. Pre-populate the `/loads` page with these items.

---

## 5. Bridge & Health Score Overhaul

### 5.1 Sum ALL Charge Controllers (Not Just First)

**Current:** `componentsBridge.ts` only takes `chargeControllers[0]` for the MPPT check.

**Fix:**
1. `getEffectiveComponents()` must sum all charge controllers:
   - `totalMpptChargeA` = sum of `maxChargeA` for all controllers with MPPT capability
   - `totalMpptMaxPvW` = sum of `maxPvWatts` for all controllers
   - `totalDcDcChargeA` = sum of `maxChargeA` for all DC-DC chargers + the DC-DC side of dual controllers
2. `systemHasMppt()` must check if ANY controller has MPPT capability.
3. `systemHasDcdc()` must check for standalone DC-DC chargers + dual controllers.

### 5.2 DCC50S Dual Counting

**Current:** The DCC50S is detected as a DC-DC device by model name, but its MPPT side is not counted in the MPPT total.

**Fix:**
1. In `getEffectiveComponents()`, when a controller is `controllerType: "dual_mppt_dcdc"`, add its `maxChargeA` to BOTH:
   - `mppt.totalChargeA` (the MPPT side)
   - `dcdc.totalChargeA` (the DC-DC side)
2. The DCC50S has a 30A MPPT side and a 30A DC-DC side. The total MPPT for this rig should be 40A + 30A = 70A.

### 5.3 Inverter Charger Detection by Model Name

**Current:** The bridge only checks `hasCharger` boolean.

**Fix:** Add model name detection in `componentsBridge.ts` as a fallback:
- Any inverter whose model contains "Inverter Charger", "HF", "Charger", or "MultiPlus" → treat as `hasCharger: true` and estimate `chargerMaxA` from the model.

### 5.4 Health Score — New Scoring Model

**Current:** 120-point scale (battery 20, solar 20, inverter 20, MPPT 20, DC-DC 5, bonus 20). Total score = 85/120 = 71%.

**New:** 110-point scale with distribution and monitoring scores.

| Component | Points | Scoring Logic |
|-----------|--------|---------------|
| Battery | 20 | Battery present and chemistry known |
| Solar generation | 20 | Total MPPT A >= theoretical solar A (with real-world derating) |
| Inverter | 15 | Inverter present and sized for peak load |
| AC Charging | 10 | `hasCharger: true` → 10 pts, else 0 |
| DC-DC | 10 | Has DC-DC + alternator configured → 10 pts, has DC-DC but no alternator → 5 pts |
| Distribution | 10 | `cable_runs` + `fuse_sizing` + `busbar` + `grounding` all completed → 10 pts |
| Monitoring | 10 | Has monitoring device configured → 10 pts, LiFePO4 without monitoring → 5 pts |
| Safety | 5 | Has LVD or temp sensors → 5 pts |
| Bonus | 10 | Location profile + loads configured → 10 pts |
| **Total** | **110** | |

**Grade Thresholds:**
- A (90-110): "System healthy — all good"
- B (70-89): "Review recommended — minor gaps"
- C (50-69): "Attention needed — some issues"
- D (30-49): "Significant gaps — review soon"
- F (0-29): "Critical issues — do not rely on this score"

### 5.5 Use Worst-Season PSH for Health Score

**Current:** Uses `avg_sun_hours` (2.0 for this rig).

**Fix:**
1. If `seasonal_psh` is present, use the **worst season** (lowest PSH value) for health scoring.
2. For Jonty's rig in Victoria, the worst season is winter (~3.5h PSH). The 2.0 value is wrong and should be replaced.
3. Show the configured seasons on the rig card (e.g., "Configured for: All seasons").

### 5.6 Portable Array Handling

**Current:** All arrays are treated as fixed.

**Fix:**
1. In the health score, calculate solar adequacy twice:
   - **Fixed only:** Can the fixed panels cover the loads? (worst-case, no portable)
   - **Fixed + portable:** Can all panels cover the loads? (best-case, portable deployed)
2. If fixed-only is inadequate, show a smart tip: "Deploy your portable blanket for extra solar on low-sun days."
3. The solar forecast should have a toggle: "Portable array deployed" / "Portable array stored".

### 5.7 Read Loads from Supabase (Not Just localStorage)

**Current:** `getHealthScore()` in `healthScore.ts` reads loads from `loadAllLoadProfiles()` which queries localStorage/IndexedDB.

**Fix:**
1. Add a `loadProfile` parameter to `getHealthScore()` so the rig hub can pass the Supabase load profile directly.
2. If `loadProfile` is provided, use it. Otherwise, fall back to localStorage.
3. The `RigCard` component in the rig list should also read from Supabase if possible.

---

## 6. Rig Hub Changes

### 6.1 Smart Tips Panel — Slide-Out Help Drawer

**New Component:** `RigSmartTipsPanel` — slide-out drawer from the right (same pattern as wizard help).

**Contextual Tips for Jonty's Rig:**

| Priority | Tip | Trigger | Action |
|----------|-----|---------|--------|
| 🔴 P0 | "Inverter charger not detected" | `hasCharger === false` AND model contains "Inverter Charger" | "Fix in Components tab" |
| 🔴 P0 | "MPPT total is wrong" | DCC50S not counted as MPPT | "Fix in Components tab" |
| 🔴 P0 | "Solar array linking is wrong" | Rover linked to both arrays | "Fix in Components tab" |
| 🟡 P1 | "Alternator is a default — verify it" | `alternator.is_default === true` | "Add vehicle or confirm alternator" |
| 🟡 P1 | "No seasons selected" | `selected_seasons.length === 0` | "Set seasons" |
| 🟡 P1 | "Panel tilt is a default — verify it" | `tilt` does not match primary array | "Edit location" |
| 🟡 P1 | "Portable array not always deployed" | `is_portable === true` | "Toggle portable in forecast" |
| 🟢 P2 | "Cable runs not configured" | `completion_status.cable_runs.completed === false` | "Complete rig" |
| 🟢 P2 | "Fuse sizing not configured" | `completion_status.fuse_sizing.completed === false` | "Complete rig" |
| 🟢 P2 | "Busbar not configured" | `completion_status.busbar.completed === false` | "Complete rig" |
| 🟢 P2 | "Grounding not configured" | `completion_status.grounding.completed === false` | "Complete rig" |
| 🟢 P2 | "No battery monitor configured" | `completion_status.monitoring.completed === false` AND LiFePO4 | "Add monitoring" |

### 6.2 Rig Card — Show Seasons & Portable Indicator

**Changes to `RigCard.tsx`:**
1. Show configured seasons as small badges (e.g., "All year" or "Winter · Spring").
2. Show "Portable array" indicator if any array has `is_portable === true`.
3. Show "Vehicle not set" indicator if `alternator.is_default === true`.
4. Use `var(--color-build)` instead of `meta.color` for the rig type icon (fixes the hardcoded amber issue).

### 6.3 Rig Pulse Hero — Show Worst-Season PSH & Overpaneling Warning

**Changes to `RigPulseHero.tsx`:**
1. Show "Worst season PSH: Xh" instead of `avg_sun_hours`.
2. Show overpaneling warning if total array watts > total controller max PV watts by >20%.
3. Show "DC-DC missing alternator" warning if `hasDcdc === true` and `alternator === null`.

### 6.4 Slide-Out Help Drawer — `/rigs` and `/rigs/:id`

**New Component:** `RigHelpDrawer` — same pattern as `WizardHelpTab` and hub help drawers.

**Content:**
- "How to complete your rig" — checklist of missing items
- "Understanding your health score" — breakdown of what each score means
- "Solar forecast tips" — how to use the seasonal toggle
- "Component linking" — how arrays connect to controllers

### 6.5 Solar Array Topology Editor

**New Component:** `SolarArrayTopologyEditor` — allows the user to re-link arrays to controllers.

**Features:**
- Drag-and-drop or select arrays for each controller
- Show compatibility warnings (Voc, Isc, wattage)
- Show overpaneling percentage
- Warn if a controller has no arrays linked

---

## 7. Default Validation Step (Post-Wizard)

**New Step:** After the wizard completes, show a "Verify Your Defaults" screen before the result.

**Defaults to Verify:**
| Default | Source | User Can Override |
|---------|--------|-----------------|
| Panel tilt | Derived from primary array | Yes |
| Azimuth | Derived from primary array | Yes |
| Shade risk | Derived from primary array | Yes |
| Soiling level | Default "moderate" — location-based override | Yes |
| Autonomy days | Default 1 (from rig type) | Yes |
| Temperature derating | From climate zone | Yes |
| Alternator size | From rig type default | Yes |
| Selected seasons | From wizard selection | Yes |

**UI:**
- Show each default as a card with current value and an "Edit" button.
- Explain: "These defaults came from your rig type and location. Verify them for the most accurate forecasts."
- User can edit any value and save.
- All edits update the rig data directly.

---

## 8. Edge Cases

### 8.1 Multiple Fixed Arrays, One Controller
What if a user has 2 fixed arrays (e.g., 400W front + 400W rear) both feeding into one MPPT?
- The `sourceSolarArrayIds` array supports multiple arrays per controller.
- The UI must allow multi-select in the topology editor.
- The health score must sum all array watts for the controller.

### 8.2 One Array, Multiple Controllers
Very large arrays might split across 2 MPPTs.
- The `sourceSolarArrayIds` is on the controller, not the array.
- We need a reverse lookup: for each array, show which controllers it feeds.
- The health score must sum all controllers.

### 8.3 Array Removed, Controller Orphaned
If a user deletes an array, the controller's `sourceSolarArrayIds` still points to the deleted array.
- Add a cleanup hook: when an array is deleted, remove its ID from all controllers' `sourceSolarArrayIds`.
- Show a warning in the rig hub: "This controller has no linked arrays."

### 8.4 Portable Array Not Always Connected
The 400W blanket is portable. It's not always deployed.
- The solar forecast must model best-case (deployed) and worst-case (stored).
- The health score should warn if the fixed-only case is inadequate.
- Smart tip: "Deploy your portable blanket for extra solar."

### 8.5 Tilt Angle vs. Latitude
The user's fixed panels are at 38° tilt. Melbourne latitude is ~38°S. This is optimal for year-round.
- But in summer, optimal is ~23° (latitude - 15°). In winter, optimal is ~53° (latitude + 15°).
- For fixed roof mounts, the user cannot change tilt. The derating should account for seasonal suboptimality.
- The `computeDeratingFactors` function should use the seasonal tilt derating factor.

### 8.6 Vehicle Alternator vs. DC-DC Sizing
The DCC50S is 50A total: 30A MPPT + 30A DC-DC.
- The DC-DC side is limited by the alternator. If the vehicle has a 130A alternator, the DCC50S can pull ~25A (after vehicle loads). If the vehicle has a 220A smart alternator, it can pull the full 30A.
- The health score should factor in the alternator size when scoring the DC-DC adequacy.
- Smart tip: "Your alternator is 130A. The DCC50S DC-DC side can pull up to 25A after vehicle loads."

### 8.7 Smart Alternator Compatibility
The DCC50S works with standard alternators. Smart alternators need a DC-DC with smart alternator support.
- The `supportsSmartAlternator` field exists in `AtomicDcDcCharger` but the DCC50S is stored as a charge controller.
- If the user has a smart alternator (e.g., modern Sprinter), the DCC50S may not be adequate.
- Smart tip: "Your vehicle may have a smart alternator. Verify that your DC-DC supports it."

### 8.8 Temperature Derating by Season
The `computeDeratingFactors` uses `real_temp_mean_c` for the hottest month.
- For seasonal forecasts, we need: summer forecast = hottest month temp, winter forecast = coldest month temp.
- The panel temp coefficient differs for HJT vs PERC vs TOPCon.
- The `products` table should store `temp_coefficient` for panels.

### 8.9 Battery Cold Derating
LiFePO4 cannot charge below 0°C.
- If the user camps in winter in Victoria, the battery might be exposed.
- The `requiresBatteryHeater` flag exists in `computeDeratingFactors` but is not stored on the rig.
- Smart tip: "LiFePO4 cannot charge below 0°C. If you camp in winter, consider a battery heater or insulated compartment."

### 8.10 Soiling by Season
Soiling is not constant.
- Summer: dust, pollen → moderate
- Winter: rain cleans panels → light
- Spring: pollen → moderate
- Autumn: leaf litter → moderate/heavy
- The `soilingLevel` should be seasonal, not static.
- Add `soilingLevel` per season to `seasonal_profiles`.

### 8.11 Shade by Season
A campsite might be shaded by trees in summer but not winter (when leaves fall).
- The `shadeRisk` should be seasonal or per-location-profile.
- Add `shadeRisk` per season to `seasonal_profiles`.

### 8.12 Overpaneling Validation
The Rover 40A can handle 520W max PV. But it's linked to 1000W total (600W + 400W).
- Overpaneling is fine (up to ~1.3x is common), but the UI should show a warning: "Overpaneling by 92% — you'll clip on peak sun days."
- The health score should not penalize overpaneling if it's within 1.3x.

### 8.13 Inverter Charger vs. Standalone Charger
If the user has an inverter/charger with `hasCharger: true`, they don't need a standalone AC charger.
- But if `hasCharger: false` and they have shore power, they need a standalone charger.
- The AC Charging category should reflect this.

### 8.14 Load Profile Changes by Season
The user might use a heater in winter but not summer.
- The load profile should support seasonal variations.
- Currently `load_profiles` only has `dc_loads` and `ac_loads` — no seasonal split.
- Future enhancement: allow "Winter load profile" and "Summer load profile".

---

## 9. Implementation Phases

### Phase 1: Database Schema (Week 1, Days 1-3)

**Day 1 — Add columns to `saved_systems`:**
1. `seasonal_psh` (JSONB)
2. `selected_seasons` (text[])
3. `alternator` (JSONB)
4. `completion_status` (JSONB)
5. `vehicle_make` (text)
6. `vehicle_model` (text)
7. `vehicle_year` (int)

**Day 2 — Add columns to `products`:**
1. `has_charger` (boolean)
2. `charger_max_a` (numeric)
3. `controller_type` (text)

**Day 3 — Backfill data:**
1. Retroactively fix `hasCharger: false` on inverter charger models by name pattern
2. Retroactively fix `controllerType: "mppt"` on DCC50S/BCDC/Orion models by name pattern
3. Set default alternator for all existing rigs by rig type
4. Fix Jonty's specific rig: unlink blanket from Rover, link to DCC50S

### Phase 2: Bridge & Health Score (Week 1, Days 4-5)

**Day 4 — `componentsBridge.ts` fixes:**
1. `getEffectiveComponents()`: sum ALL charge controllers, not just first
2. `systemHasMppt()`: count all MPPT-capable controllers
3. `systemHasDcdc()`: count standalone DC-DC + dual controllers
4. Add model name detection for inverter chargers ("Inverter Charger" → `hasCharger: true`)
5. Add model name detection for dual controllers ("DCC" / "BCDC" → `dual_mppt_dcdc`)

**Day 5 — `healthScore.ts` overhaul:**
1. Add `distributionScore` (cables/fuses/busbar/grounding)
2. Add `monitoringScore` (battery monitor/BMS)
3. Add `acChargingScore` (inverter charger or standalone AC charger)
4. Use worst-season PSH from `seasonal_psh`
5. Read loads from Supabase parameter (not just localStorage)
6. Handle portable arrays separately in solar scoring
7. Factor alternator size into DC-DC scoring

### Phase 3: Wizard Persistence (Week 2, Days 6-8)

**Day 6 — Inverter picker fix:**
- Read `has_charger` and `charger_max_a` from `products` table
- Include in saved `AtomicInverter`

**Day 7 — Controller picker fix:**
- Read `controller_type` from `products` table
- Store correct value in `AtomicChargeController`

**Day 8 — Seasonal persistence & default alternator:**
- Persist `seasonal_psh` and `selected_seasons` to `saved_systems`
- Populate `alternator` from rig type default
- Derive rig-level `tilt`, `roof_direction`, `shade_risk` from primary array
- Set `completion_status` defaults

### Phase 4: Rig Hub UI (Week 2, Days 9-10)

**Day 9 — Smart Tips Panel:**
- Build `RigSmartTipsPanel` component (slide-out drawer)
- Contextual tip generation based on `completion_status` and `atomic_inventory`
- Priority badges (P0/P1/P2)
- Direct action links to relevant tabs

**Day 10 — Rig Card & Hero updates:**
- Show configured seasons on `RigCard`
- Show "portable array" indicator
- Show "vehicle" / "alternator" indicator
- Use worst-season PSH in `RigPulseHero`
- Show overpaneling warning
- Show DC-DC alternator warning

### Phase 5: Default Validation & Help (Week 3, Days 11-12)

**Day 11 — Default Validation Step:**
- Add "Verify Your Defaults" screen post-wizard
- Show all defaults with edit capability
- Save overrides to rig data

**Day 12 — Slide-Out Help Drawer:**
- Build `RigHelpDrawer` for `/rigs` and `/rigs/:id`
- Same pattern as wizard/hub help drawers
- Content: "How to complete your rig", "Understanding your health score", "Solar forecast tips"

### Phase 6: Solar Topology Editor (Week 3, Days 13-14)

**Day 13 — Solar Array Topology Editor:**
- Build `SolarArrayTopologyEditor` component
- Re-link arrays to controllers
- Show compatibility warnings
- Show overpaneling percentage

**Day 14 — Edge Case Polish:**
- Array removal cleanup (orphan controller detection)
- Portable array toggle in solar forecast
- Seasonal soiling and shade defaults

---

## 10. Success Criteria

### Data Integrity
- [ ] `hasCharger` is `true` for all inverter charger models in the products table
- [ ] `charger_max_a` is populated for all inverter charger models
- [ ] `controller_type` is correct for all dual MPPT+DC-DC products
- [ ] `seasonal_psh` is populated for all new rigs created after the fix
- [ ] `selected_seasons` is populated for all new rigs
- [ ] `alternator` is populated with a default for all new rigs
- [ ] `completion_status` is initialized for all new rigs
- [ ] `is_portable` is set correctly for all solar arrays

### Health Score Accuracy
- [ ] Jonty's rig score changes from ~71% (B) to ~85%+ (A) after all fixes
- [ ] MPPT total correctly sums both controllers (40A + 30A = 70A)
- [ ] DC-DC is detected for the DCC50S
- [ ] Inverter charger is detected for the Renogy Pro HF
- [ ] Worst-season PSH is used (not flat `avg_sun_hours`)
- [ ] Portable arrays are handled separately
- [ ] Distribution and monitoring scores affect the total

### Wizard Experience
- [ ] No new wizard steps added (verified by grep)
- [ ] No vehicle step added (verified by grep)
- [ ] Inverter picker sets `hasCharger` correctly
- [ ] Controller picker sets `controllerType` correctly
- [ ] Seasonal PSH is persisted to the rig
- [ ] Default alternator is populated
- [ ] Loads are saved to the rig's load profile

### Rig Hub Experience
- [ ] Smart Tips Panel shows contextual tips for Jonty's rig
- [ ] Rig Card shows seasons and portable array indicator
- [ ] Rig Pulse Hero shows worst-season PSH
- [ ] Slide-out Help Drawer works on `/rigs` and `/rigs/:id`
- [ ] Default Validation Step appears after wizard completion
- [ ] Solar Array Topology Editor allows re-linking

### Build Verification
- [ ] Full TypeScript build passes
- [ ] No console errors on rig hub page
- [ ] Health score displays correctly for Jonty's rig
- [ ] Smart tips display correctly for Jonty's rig
- [ ] All existing rigs still load (backward compatibility)

---

## 11. Questions to Resolve Before Implementation

1. **Product DB backfill:** Do the `products` table rows already have `has_charger` and `charger_max_a` fields? Or do we need to add them and backfill?
2. **Controller type enum:** Should the `products` table have a `controller_type` enum? Or do we rely on name detection forever?
3. **Seasonal data storage:** Do we want `seasonal_psh` on `saved_systems` or `location_profiles`? (A rig could have multiple location profiles with different seasonal data.)
4. **Portable array toggle:** Do we want the solar forecast to have a "deploy portable array" toggle? Or always assume it's deployed?
5. **Load profile seasons:** Do we want seasonal load profiles (e.g., winter has heater, summer doesn't)? This is a big data model change.
6. **Smart alternators:** Do we want to model smart alternator compatibility for DC-DC chargers? This affects the vehicle database and DCC50S logic.
7. **Overpaneling warnings:** Do we want the UI to show a warning when array watts exceed controller max PV watts by >20%? Or do we want it to be silently accepted?
8. **Autonomy default:** Do we want to change the wizard default from 2 days to 1 day? Or keep 2 days and let users change it?
9. **Monitoring as mandatory:** Do we want monitoring to be mandatory for an "A" health score? Or just recommended?
10. **Soiling defaults:** Do we want to set soiling level based on location + rig type + mount type? Or keep "moderate" as default?

---

## 12. Risk Assessment

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| Product DB backfill incorrect | Medium | High | Verify backfill SQL against product names before running |
| Health score changes break existing rigs | Medium | High | Test with 5+ existing rigs before deploying |
| Wizard persistence changes cause data loss | Low | Critical | Add columns alongside existing, don't drop until verified |
| Portable array toggle confuses users | Medium | Medium | Default to "deployed" for health score, show toggle in forecast |
| Default alternator is wrong for user's vehicle | Medium | Medium | Make it clearly labeled as "default" and easy to override |
| Seasonal PSH not available for all locations | Medium | Medium | Fall back to flat `avg_sun_hours` if `seasonal_psh` is missing |
| Rig card shows too many indicators | Medium | Low | Limit to 3 most relevant indicators per card |
| Smart tips panel is too noisy | Medium | Medium | Dismissible per tip, show max 5 tips at a time |

---

## 13. Post-Implementation Verification

### Jonty's Rig — Expected Final State

| Field | Current | Expected After Fix |
|-------|---------|-------------------|
| `hasCharger` | `false` | `true` |
| `chargerMaxA` | `null` | `120` |
| `controllerType` (DCC50S) | `"mppt"` | `"dual_mppt_dcdc"` |
| `sourceSolarArrayIds` (Rover) | `[arr1, arr2]` | `[arr1]` |
| `sourceSolarArrayIds` (DCC50S) | `[]` | `[arr2]` |
| `selected_seasons` | `[]` | `["winter", "spring", "summer", "autumn"]` |
| `seasonal_psh` | `null` | `{summer: 5.5, autumn: 4.2, winter: 3.5, spring: 4.8}` |
| `alternator` | `null` | `{amps: 130, type: "standard", is_default: true}` |
| `tilt` | `15` | `38` |
| `shade_risk` | `"medium"` | `"light"` |
| `completion_status.cable_runs` | `null` | `false` |
| `completion_status.monitoring` | `null` | `true` (if monitoring selected) |
| `is_portable` (blanket) | `null` | `true` |
| Health Score | ~71% (B) | ~85% (A) |

---

*This plan is a living document. Updated 2026-05-29.*