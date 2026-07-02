# Solar Production Accuracy Sprint Plan
## Physics Engine v3 + DCC50S Dual-Input Logic

**Date:** May 30, 2026  
**Context:** Based on deep audit of Jonty's NEw Van rig (sys-1779938408339-2hp5r)  
**Triggered by:** User questions about real-time solar amps vs theoretical, DCC50S charge path rules, and tilt correction.

---

## What Was Fixed In This Sprint

### ✅ DB Fixes (immediate)
1. **Array 1 tilt corrected: 38° → 0°** — Roof panels on a campervan are FLAT. 38° was wrong. Fixed in `atomic_inventory.solarArrays[0].tiltAngle`.
2. **DCC50S maxChargeA corrected: 30A → 50A** — Was loading wrong spec from DB snapshot. The DCC50S is a 50A device. Fixed in `atomic_inventory.chargeControllers[1].maxChargeA`.

### ✅ New: DCC50S Dual-Path Charge Logic Engine (`src/lib/dcc50sLogic.ts`)
The DCC50S (and compatible IP67, DCC30S) is NOT a simple MPPT. It has context-dependent switching logic:

| Condition | Mode | Output |
|---|---|---|
| No PV, alternator active | DC-DC only | up to 50A from alternator |
| PV active, no alternator | MPPT only | min(50A, pvAmps) from solar |
| Both active, PV ≥ 25A | MPPT-only (DC-DC disabled) | min(50A, pvAmps) solar |
| Both active, PV < 25A, PV ≥ shutdownThreshold | Combined | 25A DC + pvAmps solar |
| Both active, PV < shutdownThreshold | DC-DC only | 25A from alternator |
| Shutdown threshold = 0 | Combined always | 25A DC + pvAmps (no solar cutoff) |

- `lowSolarShutdownA`: user-configurable 1–10A, factory default 7A, 0 = disabled
- IP67 variant behaves identically

### ✅ AtomicChargeController: new `lowSolarShutdownA` field
Added to `src/lib/atomicComponents.ts`. Stores the user's configured DCC50S shutdown threshold.

### ✅ Solar Forecast Hook: DCC50S awareness (`src/hooks/useRigSolarForecast.ts`)
- `extractArrayConfigs()` now detects DCC50S-type controllers (by `controllerType` or model name containing "DCC")
- DCC50S arrays use `computeArrayHour()` with full dual-path logic, not simple MPPT clipping
- Standard MPPT arrays unchanged

### ✅ Watt Edge Function: DCC50S current mode analysis
- `ask-my-system` now fetches real-time GHI from Open-Meteo `current` endpoint
- Calculates actual pvAmps from live irradiance + panel specs
- Shows RIGHT NOW mode: "DCC50S MODE RIGHT NOW: Combined (25A DC + 8.3A MPPT = 33.3A)"
- `WATT_PERSONALITY_PROMPT` updated to v2.8 with full DCC50S decision tree
- `classifyIntent()` now also triggers on "amps", "charging", "dcc50s", "alternator"

### ✅ RigDefaultsChecklist: DCC50S shutdown threshold item
- Automatically shows for rigs with DCC50S-type controllers
- Shows current `lowSolarShutdownA` value and lets user verify/accept
- Stored in `verified_defaults.dcc50s_shutdown`

---

## Remaining Recommendations (Next Sprint)

### HIGH PRIORITY

#### 1. Fix Home Widget (SolarForecastWidget) — PSH × 0.80 → Real Physics
**File:** `src/pages/home/components/SolarForecastWidget.tsx`  
**Problem:** Uses `estimatedPsh × totalWp × 0.80` flat factor — completely bypasses the physics engine.  
**Fix:** Import `useSolarForecastData` (already used on `/solar-forecast` page) and `calculateInstantYield()`, use current conditions for real-time power.  
**Impact:** Home dashboard would show accurate watts instead of rough estimate.

#### 2. Auto-PSH from ERA5 on Location Save
**File:** `src/lib/solarApi.ts` → `fetchSolarProfile()`  
**Problem:** Users type in their avg_sun_hours manually. Jonty's value is `"2"` (far too low for Melbourne).  
**Fix:** When a location profile is saved (lat/lon known), call `fetchSolarProfile()` and auto-populate `avg_sun_hours` with the ERA5 monthly average for current/worst-case season.  
**Impact:** Sizing calculations become accurate. Watt's historical context becomes reliable.

#### 3. bidirectional Array↔MPPT Link Fix
**File:** `src/lib/atomicComponents.ts`, wizard save handlers  
**Problem:** `AtomicSolarArray.linkedMpptId` is always `null`. Links only exist on the controller side (`sourceSolarArrayIds`). Bidirectional graph traversal breaks when querying from the array side.  
**Fix:** When saving a controller with `sourceSolarArrayIds`, mirror-update each linked array's `linkedMpptId`.  
**Location:** Wizard save in `NewRigWizard.tsx` and `UnifiedPickerModal.tsx` array-picker completion.

#### 4. Real-Time "Right Now" Card on Rig Hub Dashboard
**Files:** `src/pages/rig-hub/components/RigDashboardTab.tsx` (or new component)  
**Problem:** The dashboard shows static specs, not live solar amps.  
**Fix:** New `RigLiveSolarCard` component — fetches current conditions from Open-Meteo, runs `calculateInstantYield()` per array (with DCC50S logic), shows:  
- "Right now: ~285W from 3× 200W array → 23.8A into battery"
- DCC50S mode chip (MPPT-only / Combined / DC-only)
- Cell temperature, POA irradiance, derating factors

#### 5. Rover 40A / 600W Oversize Warning
**File:** `src/lib/topologyValidation.ts` or `src/lib/atomicComponents.ts` → `validateInventory()`  
**Problem:** 3× 200W panels = 600W at 12V = 50A theoretical. Rover 40A max = 480W ceiling. This is clipping 120W at peak but is never flagged.  
**Fix:** Add specific check: if array theoretical amps > controller maxChargeA × 1.25 (industry standard oversizing), surface as "Info: your 600W array is optimally oversized for the 40A Rover — good for cloudy conditions but clips at peak sun (480W max output)."

### MEDIUM PRIORITY

#### 6. DCC50S Configuration UI in Rig Hub
**File:** New component in `src/pages/rig-hub/components/`  
**Need:** A simple card showing:
- Current DCC50S mode (live, from current irradiance)
- Low-solar shutdown threshold slider (0–10A)
- "Engine running" toggle for accurate combined mode display  
**Note:** `lowSolarShutdownA` field is now in the schema, just needs a UI.

#### 7. Per-Array Tilt and Azimuth Display in Component Tab
**File:** `src/pages/rig-hub/components/RigComponentsTab.tsx`  
**Problem:** When viewing solar arrays, tilt/azimuth aren't shown, only watts and count.  
**Fix:** Show tilt/azimuth as compact chips on each array card. Warn if flat array (`tilt=0`) for fixed installs.

#### 8. planner/solarCalc.ts: Replace Flat 80% with Physics
**File:** `src/pages/rig-hub/planner/lib/solarCalc.ts`  
**Problem:** `SYSTEM_EFFICIENCY = 0.80` — no physics, no per-array derating.  
**Fix:** Use `calculateDailyYield()` with location + per-array configs.

---

## Your Rig Right Now (Corrected Data)

**System:** NEw Van, 12V LiFePO4  
**Battery:** 3× Renogy Core Mini 300Ah = 900Ah total  

**Array 1 — Renogy 3× 200W N-Type ShadowFlux (Roof fixed)**
- Tilt: **0° (CORRECTED from 38° — flat on van roof)** ✅
- Azimuth: 0° (north-facing)
- Mount: standoff-brackets
- Controller: Rover 40A MPPT (max 480W at 12V — slight clipping at peak sun)

**Array 2 — Renogy 400W Solar Blanket (Portable)**
- Tilt: 0° (flat)
- Azimuth: 0°
- Mount: portable-ground
- Controller: DCC50S 50A (CORRECTED from 30A) ✅

**Melbourne winter (June, ~-37.8°, 11am):**
- Sun elevation: ~29–32°
- Flat roof panels (0°) catch less than optimal (~38° would be ideal)
- With 0° tilt, POA ≈ GHI × sin(elevation) ≈ 50–60% of what you'd get at optimal tilt
- Expected Array 1: ~120–150W (flat, winter sun)
- Expected Array 2: depends on how you angle it — if flat also ~150–200W
- DCC50S in solar-only mode (parked, not driving): pvAmps ≈ 150/12 = 12.5A → below 25A → Combined mode if engine running, or pure MPPT if parked

**Bottom line at 11:06am Melbourne, winter, parked:**
- Array 1 via Rover: ~120–150W → ~10–12A
- Array 2 via DCC50S (parked, MPPT-only): ~150–200W → ~12–17A  
- **Total: ~270–350W → ~23–29A** (much less than the 450-500W I estimated before tilt correction)
- The flat roof panels on a van in Melbourne winter are significantly sub-optimal vs a tilted setup

---

## Previous Recommendations Status

From the earlier review, here's what's done vs outstanding:

| Item | Status | Notes |
|---|---|---|
| Array 1 tilt correction (38°→0°) | ✅ DONE | Fixed in DB |
| DCC50S maxChargeA fix (30→50) | ✅ DONE | Fixed in DB |
| DCC50S dual-path logic engine | ✅ DONE | `src/lib/dcc50sLogic.ts` |
| DCC50S in solar physics forecast | ✅ DONE | `useRigSolarForecast.ts` |
| DCC50S in Watt edge function | ✅ DONE | `ask-my-system` redeployed |
| Home widget using PSH×0.80 | ⏳ NEXT | High impact, medium effort |
| Auto-PSH from ERA5 on location save | ⏳ NEXT | Fixes Jonty's avgSunHours=2 |
| bidirectional Array↔MPPT links | ⏳ NEXT | linkedMpptId always null |
| Real-time power card on dashboard | ⏳ LATER | Needs above fixes first |
| Rover 40A oversize flagging | ⏳ LATER | Low priority (expected behavior) |
| Location default (Victoria) in checklist | ✅ PARTIALLY DONE | lat/lon in DB, checklist shows it |