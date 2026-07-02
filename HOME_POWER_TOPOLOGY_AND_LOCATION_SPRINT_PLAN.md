# Home Power Dashboard — Topology & Location Sync Sprint Plan

## Sprint Goal
Fix the two critical user-reported issues: (1) location changes in SOC check-in don't propagate to the dashboard, and (2) the Energy Flow diagram shows an inaccurate simplified topology that merges controllers and misrepresents the user's actual wiring (dual-path DCC50S, per-array controller mapping, alternator as source, inverter/charger as charging source).

**Date:** June 2026
**Target Duration:** 4 sprints (Sprint A: 3 days, Sprint B: 5 days, Sprint C: 4 days, Sprint D: 3 days)
**Status:** In Planning
**Owner:** AI Build Partner
**Scope:** `src/pages/home/components/*`, `src/components/feature/*`, `src/lib/powerModel.ts`, `src/hooks/*`, `src/lib/atomicComponents.ts`

---

## The Problem Statement

### Issue 1: Location Sync — "Still showing Victoria"

**User scenario:** User picks "Highett, Victoria, Australia" in the SOC Check-In modal. The `UnifiedLocationPicker` correctly returns the suburb. But the dashboard still shows "Victoria" everywhere.

**Root cause:** The `SocCheckInModal` saves the location to the `soc_history` table (the check-in record). The `DashboardGrid`, `WeatherWidget`, `MorningBriefingInline`, and `HeroWeatherStrip` all read from `location_profiles` table (the saved rig location). These are two separate data sources. The dashboard never gets the memo.

**The `LocationDrawer` shows the same problem:** When you open it, the "Current Location" section reads `locationProfile.locationName` from the saved profile. Since the saved profile was never updated, it still says "Victoria, Australia".

**The error in the screenshot:** "Location access denied. Search manually instead." — The GPS button in the `UnifiedLocationPicker` tried to get the browser's current position and was blocked. This is a separate UI issue but compounds the frustration.

### Issue 2: Energy Flow Topology — Wrong Wiring Representation

**User's actual setup (from description):**
- 200W ShadowLux panel → Rover MPPT → Battery
- 400W Blanket → DCC50S (dual-path: MPPT + DCDC) → Battery
- DCC50S also receives alternator input → Battery
- Inverter/charger can charge battery from shore power (when plugged in)
- Vehicle is NOT driving → alternator should be grayed out
- Inverter/charger is NOT plugged in → shore charging should be grayed out

**What the diagram currently shows:**
- Both arrays merged into one "2+ 50A MPPT" node — wrong, DCC50S is not an MPPT
- "Alternator + Battery" badge at the bottom — makes it look like alternator is directly wired to battery
- No alternator input shown on the DCC50S node
- No shore power / inverter-charger source shown
- Battery label says "Charging BATTERY" — confusing, battery is the hub
- "AC load draws 33W from battery (30W inverter efficiency)" — confusing wording
- Alternator is NOT grayed out — vehicle is not driving

**What the user expects:**
- Two distinct controller nodes: Rover MPPT and DCC50S
- Each array mapped to its correct controller
- Alternator as a source node on the left (like solar), with arrow to DCC50S
- DCC50S shown as a node with TWO inputs (solar from blanket + alternator from vehicle)
- Inverter/charger as a source when plugged in (shore power charging)
- Battery shown as "Battery" not "Charging"
- All inactive sources grayed out
- Clear inverter efficiency note: "AC load draws 33W AC → 37W DC equivalent"

---

## Root Cause Analysis

### Location Sync

| Layer | Source | Destination | Sync? |
|-------|--------|-------------|-------|
| SOC Check-In | `UnifiedLocationPicker` | `soc_history.location_name` | ✅ Yes |
| Dashboard | `location_profiles.locationName` | Display everywhere | ✅ Reads from profile |
| Location Drawer | `location_profiles.locationName` | Display + edit | ✅ Reads from profile |
| **The gap** | `soc_history` → `location_profiles` | **❌ Never synced** |

**The `split(",")[0]` display logic works correctly** — IF the stored string starts with the suburb. "Highett, Victoria, Australia" → "Highett". "Victoria, Australia" → "Victoria". The display isn't broken — the stored data in `location_profiles` is stale.

### Energy Flow Topology

| Problem | Current Code | What It Should Be |
|---------|-------------|-------------------|
| Controller classification | `chargeControllers` treated as all "MPPTs" | Need `controllerType` enum: `mppt`, `dcdc`, `dual_mppt_dcdc` |
| Array-to-controller mapping | Not tracked | `AtomicSolarArray.controllerId` should link to `AtomicChargeController.id` |
| DCC50S dual-path | Not modeled | DCC50S has solar input (MPPT) + alternator input (DCDC) |
| Alternator source | Shown as bottom badge "Alternator + Battery" | Should be a source node on the left, arrow to DCDC charger |
| Shore power / inverter-charger | Not shown | Should be a source node when `shore.isActive` |
| Battery label | "Charging BATTERY" | "Battery" or "12V System" |
| Inverter efficiency note | "30W inverter efficiency" | "33W AC → 37W DC equivalent (90% inverter efficiency)" |
| Engine running detection | Not implemented | Manual toggle + live monitoring heuristic |
| Per-array live split | `pv_power_w` is total only | Proportional split by array rating, labeled "estimated" |

---

## Sprint A: Location Sync Pipeline (Days 1–3)

### Goal
When a user picks a location in ANY picker across the app, the dashboard should reflect the most recent location. Fix the GPS error handling in the `UnifiedLocationPicker`.

| Task | File(s) | Details | Effort |
|------|---------|---------|--------|
| **A.1** Create `useCurrentLocation` hook | `src/hooks/useCurrentLocation.ts` | Returns the most recent location from ANY source: (1) live trip location if on trip, (2) last SOC check-in location if < 24h old, (3) saved `location_profiles` location. Priority: trip > recent check-in > saved profile. | ~80 lines |
| **A.2** Add `updateLocationProfile` to `SocCheckInModal` | `src/components/feature/SocCheckInModal.tsx` | After saving SOC check-in, if location changed, also call `updateLocationProfile` to update `location_profiles` table with new `locationName`, `lat`, `lon`. Show "Location updated" micro-toast. | ~25 lines |
| **A.3** Update `DashboardGrid` to use `useCurrentLocation` | `src/pages/home/components/DashboardGrid.tsx` | Replace `locationProfile?.locationName` reads with `currentLocation?.locationName` from the new hook. This means: if user just checked in from Highett, dashboard shows "Highett" even if saved profile is still "Victoria". | ~10 lines |
| **A.4** Update `WeatherWidget` to use `useCurrentLocation` | `src/pages/home/components/WeatherWidget.tsx` | Same pattern — read from `useCurrentLocation` instead of `locationProfile` directly. | ~10 lines |
| **A.5** Update `MorningBriefingInline` to use `useCurrentLocation` | `src/pages/home/components/MorningBriefingInline.tsx` | Same pattern — read from `useCurrentLocation`. | ~10 lines |
| **A.6** Update `HeroWeatherStrip` to use `useCurrentLocation` | `src/pages/home/components/HeroWeatherStrip.tsx` | Same pattern — read from `useCurrentLocation`. | ~10 lines |
| **A.7** Fix GPS error handling in `UnifiedLocationPicker` | `src/components/feature/UnifiedLocationPicker.tsx` | When GPS is denied, show friendly inline message: "GPS access denied — search below instead" (not red error banner). Remove the jarring error state. Add "Try again" button that re-requests permission. | ~30 lines |
| **A.8** Update `LocationDrawer` to show most recent location | `src/components/feature/LocationDrawer.tsx` | The "Current Location" section should show `useCurrentLocation` result, not just `locationProfile`. If the most recent location is from a check-in, show "Last check-in: Highett" with a "Set as home base" button to persist it. | ~30 lines |
| **A.9** Build verification | `build_project_check` | Full build passes. | Manual |

**Sprint A Exit Criteria:**
- [ ] After picking "Highett" in SOC check-in, the dashboard shows "Highett" immediately (no refresh needed)
- [ ] The `WeatherWidget` shows Highett's weather, not Melbourne CBD's
- [ ] The `MorningBriefingInline` uses Highett's solar forecast
- [ ] The `LocationDrawer` shows "Last check-in: Highett" with a "Set as home base" button
- [ ] GPS denied shows a friendly inline message, not a red error banner
- [ ] No console errors in production build

---

## Sprint B: Controller Topology Engine (Days 4–8)

### Goal
Build the data model and physics engine that understands the user's actual wiring topology. The `powerModel.ts` needs to understand controller types, array-to-controller mappings, and all charging sources.

| Task | File(s) | Details | Effort |
|------|---------|---------|--------|
| **B.1** Extend `AtomicChargeController` type | `src/lib/atomicComponents.ts` | Add `controllerType: 'mppt' | 'dcdc' | 'dual_mppt_dcdc' | 'mppt_dcdc_charger'`. Add `sourceAlternator: boolean` (true for DCDC chargers that accept alternator input). Add `sourceSolar: boolean` (true for controllers that accept solar input). Add `linkedArrayIds: string[]` (which arrays feed this controller). | ~15 lines |
| **B.2** Extend `AtomicSolarArray` type | `src/lib/atomicComponents.ts` | Add `controllerId: string | null` (which controller this array feeds into). Add `sourceType: 'solar' | 'alternator' | 'shore' | 'generator'` (default 'solar'). | ~10 lines |
| **B.3** Update `getEffectiveComponents` to classify controllers | `src/lib/componentsBridge.ts` | When reading from `existingComponents`, detect DCDC chargers (e.g., DCC50S, BCDC, Orion) and set `controllerType` accordingly. If `dcdc` is present in `existingComponents`, create an `AtomicChargeController` entry with `controllerType: 'dual_mppt_dcdc'`. | ~30 lines |
| **B.4** Update `powerModel.ts` — `PowerModelInput` | `src/lib/powerModel.ts` | Expand `alternator` to include `sourceControllerId: string | null` (which DCDC charger it feeds into). Add `inverterCharger: { watts: number; isActive: boolean; sourceType: 'shore' | 'generator' | 'none' }` for inverter/charger combo units. Add `generator: { watts: number; isActive: boolean }` for extensibility. | ~30 lines |
| **B.5** Update `powerModel.ts` — `PowerModelController` | `src/lib/powerModel.ts` | Add `controllerType` and `sourceType` fields. Add `alternatorInputW: number` and `solarInputW: number` for dual-path controllers. | ~15 lines |
| **B.6** Update `computeUnifiedPowerModel` — controller detection | `src/lib/powerModel.ts` | Classify each active controller by `controllerType`. If `dual_mppt_dcdc` or `mppt_dcdc_charger`, compute `solarInputW` from linked arrays and `alternatorInputW` from live data or heuristic. If `mppt`, only compute `solarInputW`. If `dcdc`, only compute `alternatorInputW`. | ~60 lines |
| **B.7** Update `computeUnifiedPowerModel` — alternator detection | `src/lib/powerModel.ts` | `alternator.isActive` = true only if: (a) `liveReading.alternator_w > 0`, or (b) `liveReading.battery_power_w > liveReading.pv_power_w` and DCDC is present. Default to `false` (engine assumed off). Add `sourceControllerId` pointing to the DCDC charger that receives alternator input. | ~40 lines |
| **B.8** Update `computeUnifiedPowerModel` — inverter/charger detection | `src/lib/powerModel.ts` | Detect if rig has an inverter/charger combo (e.g., Victron MultiPlus). If `liveReading.shore_w > 0` or `liveReading.ac_input_w > 0`, set `inverterCharger.isActive = true` and `inverterCharger.watts = shore_w`. This is a charging source, not a load. | ~30 lines |
| **B.9** Update `computeUnifiedPowerModel` — array-to-controller split | `src/lib/powerModel.ts` | For each array, check `array.controllerId`. If set, assign the array's estimated watts to that controller's `solarInputW`. If not set, fall back to proportional split by array rating. Label split live data as "estimated" in the UI. | ~40 lines |
| **B.10** Update `computeUnifiedPowerModel` — battery node label | `src/lib/powerModel.ts` | Battery label: if `bankCount > 1`, show "Multi-bank" (not "Charging"). If `bankCount === 1`, show "Battery". Never show "Charging" as the label. | ~5 lines |
| **B.11** Update `computeUnifiedPowerModel` — inverter efficiency note | `src/lib/powerModel.ts` | Change the AC load note from "AC load draws XW from battery (Y% inverter efficiency)" to "AC load draws XW AC → ZW DC equivalent (Y% inverter efficiency)". | ~5 lines |
| **B.12** Update `useUnifiedPowerModel` hook | `src/hooks/useUnifiedPowerModel.ts` | Pass the new controller types and mappings through. Ensure dependency array includes the new fields. | ~10 lines |
| **B.13** Build verification | `build_project_check` | Full build passes. | Manual |

**Sprint B Exit Criteria:**
- [ ] `powerModel.inputs` contains `alternator.sourceControllerId` pointing to the DCDC charger
- [ ] `powerModel.inputs` contains `inverterCharger` with shore power watts
- [ ] `powerModel.inputs.solar.arrays` each have a `controllerId` linking to their controller
- [ ] `powerModel.inputs.solar.controllers` contains DCC50S with both `solarInputW` and `alternatorInputW`
- [ ] Battery label is "Battery" or "Multi-bank", never "Charging"
- [ ] Inverter efficiency note reads "33W AC → 37W DC equivalent (90% inverter efficiency)"
- [ ] No TypeScript errors

---

## Sprint C: Energy Flow Diagram Refactor (Days 9–12)

### Goal
Rewrite the `EnergyFlowDiagram` component to render the correct topology. Arrays on the left, controllers in the middle, battery as the hub, loads on the right, all sources visible and grayed when inactive.

| Task | File(s) | Details | Effort |
|------|---------|---------|--------|
| **C.1** Add `controllerType` icons and colors | `src/pages/home/components/EnergyFlowDiagram.tsx` | `mppt` → `ri-cpu-line` (cool blue). `dcdc` → `ri-car-line` (cool blue). `dual_mppt_dcdc` → `ri-cpu-line` + `ri-car-line` (cool blue). `inverterCharger` → `ri-plug-line` (accent color). | ~20 lines |
| **C.2** Build per-array input nodes | `src/pages/home/components/EnergyFlowDiagram.tsx` | For each array in `powerModel.inputs.solar.arrays`, render a node showing: array name, wattage (estimated or live), and arrow to its controller. If array is inactive, dim it. If array has no controller mapping, show warning micro-label "Unmapped". | ~50 lines |
| **C.3** Build controller nodes | `src/pages/home/components/EnergyFlowDiagram.tsx` | For each controller in `powerModel.inputs.solar.controllers`, render a node showing: controller label, type badge (MPPT / DCDC / DUAL), and input arrows. If `dual_mppt_dcdc`, show TWO input arrows: one from solar array(s), one from alternator. The node shows total output watts to battery. | ~60 lines |
| **C.4** Build alternator source node | `src/pages/home/components/EnergyFlowDiagram.tsx` | Render "Alternator" node on the left side (same row as solar arrays). Icon: `ri-car-line`. Arrow to the DCDC charger (not directly to battery). If `alternator.isActive === false`, dim it and show "Engine off". If `alternator.isActive === true`, show watts. | ~40 lines |
| **C.5** Build inverter/charger source node | `src/pages/home/components/EnergyFlowDiagram.tsx` | Render "Shore Power" node on the left side (same row as solar arrays). Icon: `ri-plug-line`. Arrow to the battery (or through inverter/charger node). If `inverterCharger.isActive === false`, dim it and show "Not plugged in". If active, show watts. | ~40 lines |
| **C.6** Battery hub node | `src/pages/home/components/EnergyFlowDiagram.tsx` | Single battery node at center. Label: "Battery" or "Multi-bank". Icon: `ri-battery-2-charge-line`. SOC badge. Charging status badge. Never show "Charging" as the label. | ~20 lines |
| **C.7** Output nodes — AC + DC loads | `src/pages/home/components/EnergyFlowDiagram.tsx` | Two nodes on the right: "AC Loads" and "DC Loads". Each with wattage. AC loads show "→ ZW DC equiv." sub-label. If no AC loads, dim and show "None". If no DC loads, dim and show "None". | ~30 lines |
| **C.8** Layout — desktop hub-and-spoke | `src/pages/home/components/EnergyFlowDiagram.tsx` | CSS grid or flex layout: Left column (sources: solar arrays + alternator + shore), center column (controllers + battery), right column (loads). Arrows between columns. Use `gap` and `align-items: center`. | ~60 lines |
| **C.9** Layout — mobile stacked | `src/pages/home/components/EnergyFlowDiagram.tsx` | Mobile: sources stacked vertically, controllers stacked, battery centered, loads stacked. Arrows vertical. Use `flex-col` on mobile. | ~30 lines |
| **C.10** Remove old "Alternator + Battery" badge | `src/pages/home/components/EnergyFlowDiagram.tsx` | Delete the bottom badge that showed "Alternator + Battery". The alternator is now a proper node in the flow. | ~15 lines |
| **C.11** Update `DashboardGrid` to pass new props | `src/pages/home/components/DashboardGrid.tsx` | Ensure `powerModel` is passed to `EnergyFlowDiagram` with the new topology data. | ~5 lines |
| **C.12** Build verification | `build_project_check` | Full build passes. | Manual |

**Sprint C Exit Criteria:**
- [ ] ShadowLux array node shows "200W" with arrow to "Rover MPPT" node
- [ ] Blanket array node shows "400W" with arrow to "DCC50S" node
- [ ] DCC50S node shows TWO input arrows: one from blanket, one from alternator
- [ ] Alternator node is grayed out with "Engine off" label
- [ ] Shore Power node is grayed out with "Not plugged in" label
- [ ] Battery node shows "Battery" with SOC badge
- [ ] AC Loads node shows "33W" with "→ 37W DC equiv." sub-label
- [ ] DC Loads node shows "10W"
- [ ] Mobile layout stacks vertically without overflow
- [ ] No old "Alternator + Battery" badge at bottom

---

## Sprint D: Edge Cases, Validation & Smoke Tests (Days 13–15)

### Goal
Handle every edge case. Test 10 scenarios. Ensure the dashboard is robust for rigs with incomplete data, no solar, no monitoring, different controller types, etc.

| Task | File(s) | Details | Effort |
|------|---------|---------|--------|
| **D.1** Edge case: No atomic inventory | `EnergyFlowDiagram` | Fall back to simplified view: one "Solar" node, one "MPPT" node, one "Battery" node, one "Loads" node. Show "Add components for detailed view" nudge. | ~20 lines |
| **D.2** Edge case: No DCDC charger | `EnergyFlowDiagram` | Don't show alternator node. Don't show DCDC controller node. Only show MPPT nodes. | ~10 lines |
| **D.3** Edge case: Pure alternator charging (no solar) | `EnergyFlowDiagram` | Show alternator node → DCDC node → Battery. No solar arrays. | ~10 lines |
| **D.4** Edge case: Multiple MPPTs (no DCDC) | `EnergyFlowDiagram` | Show each MPPT as a separate node. Each array mapped to its MPPT. All arrows to battery. | ~10 lines |
| **D.5** Edge case: Engine running toggle | `EnergyFlowDiagram`, `powerModel.ts` | Add `engineRunning` manual toggle in the diagram header. When toggled on, `alternator.isActive = true` and alternator node shows active. When toggled off, grayed. Store preference in `localStorage` per rig. | ~40 lines |
| **D.6** Edge case: Shore power toggle | `EnergyFlowDiagram`, `powerModel.ts` | Add `shoreConnected` manual toggle. When toggled on, `inverterCharger.isActive = true`. Store preference in `localStorage` per rig. | ~30 lines |
| **D.7** Edge case: Portable blanket packed away | `EnergyFlowDiagram` | If array `isActive === false`, show as grayed in the inactive strip. If the array was the ONLY solar input, the DCC50S still shows but only the alternator input is active. | ~15 lines |
| **D.8** Edge case: Inverter standby draw | `powerModel.ts` | Add inverter standby draw (typically 5-15W) to DC loads when inverter is present. Show as "Inverter standby: XW" in DC loads sub-label. | ~15 lines |
| **D.9** Edge case: 48V system | `EnergyFlowDiagram` | Battery node shows "48V Battery" label. No other changes needed. | ~5 lines |
| **D.10** Smoke test scenarios | Manual | Test 10 scenarios: (1) Full rig with live monitoring, (2) Rig with no live monitoring, (3) Rig with no solar, (4) Rig with no loads, (5) Guest user, (6) Pre-sunrise, (7) Post-sunset, (8) Multiple arrays + DCDC, (9) Engine running toggle, (10) Shore power toggle. | Manual |
| **D.11** Build verification | `build_project_check` | Full build passes. No TypeScript errors. | Manual |

**Sprint D Exit Criteria:**
- [ ] All 10 smoke test scenarios pass without crashes
- [ ] No console errors in production build
- [ ] Engine running toggle works and persists
- [ ] Shore power toggle works and persists
- [ ] Portable blanket packed away shows correctly
- [ ] 48V system shows "48V Battery" label
- [ ] Guest user sees simplified view with nudge
- [ ] No visual regressions on mobile

---

## Risk Register

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| `atomicComponents` type changes break existing components | Medium | High | Search all usages of `AtomicChargeController` and `AtomicSolarArray` before changing. Add optional fields with defaults. |
| `powerModel.ts` refactor breaks existing widgets | Medium | High | Keep `UnifiedPowerModel` interface backward-compatible. Add new fields as optional. Test `SocTrajectoryChart` and `SolarForecastWidget` after each change. |
| Per-array live split is inaccurate (only total `pv_power_w` available) | High | Medium | Label split as "estimated" in UI. Don't claim it's live per-array data. |
| Engine running toggle confuses users | Medium | Medium | Add tooltip explaining "We can't detect if your engine is running — toggle manually". Default to off. |
| `location_profiles` update from SOC check-in triggers unnecessary re-renders | Low | Medium | Debounce the update. Only update if location changed significantly (>1km). |
| Mobile diagram layout breaks with many nodes | Medium | Medium | Cap visible nodes at 4 on mobile. Use scrollable container. |
| DCC50S logic in `componentsBridge.ts` is wrong (type string mismatch) | Medium | High | Verify actual `controllerType` strings in database. Test with DCC50S data. |
| Build breaks due to TypeScript strictness | Low | High | Run `build_project_check` after every sprint. |

---

## Dependencies

| Dependency | Status | Sprint |
|------------|--------|--------|
| `UnifiedLocationPicker` | ✅ Built | A |
| `useUnifiedPowerModel` | ✅ Built | B |
| `powerModel.ts` | ✅ Built | B |
| `atomicComponents.ts` | ✅ Built | B |
| `componentsBridge.ts` | ✅ Built | B |
| `useLiveMonitoring.ts` | ✅ Live | B |
| `useRigSolarForecast.ts` | ✅ Built (bug fixed) | B |
| `useRigHardware.ts` | ✅ Live | B |
| `useSocHistory.ts` | ✅ Live | B |
| `dcc50sLogic.ts` | ✅ Built | B |
| `derating.ts` | ✅ Built | B |
| `inverterEfficiency.ts` | ✅ Built | B |

---

## Success Metrics

| Metric | Baseline | Target |
|--------|----------|--------|
| Location shows suburb after SOC check-in | "Victoria" | "Highett" (or selected suburb) |
| Dashboard location accuracy | City-level | Suburb-level |
| Energy Flow shows per-array split | 1 solar node | 2+ array nodes (when multiple arrays) |
| Energy Flow shows AC/DC split | 1 loads node | 2 load nodes (AC + DC) |
| Energy Flow shows alternator as source | Bottom badge | Left-side source node |
| Energy Flow shows DCC50S dual-path | Not shown | Node with 2 input arrows |
| Energy Flow shows shore power source | Not shown | Left-side source node (when active) |
| Battery label accuracy | "Charging" | "Battery" or "Multi-bank" |
| Inverter efficiency note clarity | Confusing | Clear: "XW AC → YW DC equiv." |
| Engine running toggle | Not present | Present and functional |
| Shore power toggle | Not present | Present and functional |
| Dashboard load time (to first paint) | Current | No regression |
| Console errors on `/` | Current | Zero |

---

## Out of Scope (Post-MVP)

- **3D interactive wiring diagram** — Animated current flow through actual components. Future enhancement.
- **Per-minute resolution** — Current forecast is hourly. Live monitoring is 5-minute polls. Per-minute physics is a future enhancement.
- **Shade modeling per-array** — Real-time shade tracking requires sensors. Not feasible without hardware.
- **Battery temperature compensation** — Would require BMS temperature sensor. Use static chemistry-based efficiency for now.
- **Historical power tracking** — Would require a new `power_history` table. Future feature.
- **Generator input modeling** — Rarely used. Can be added later as a generic "aux input" source.
- **Auto-detect engine running from live data** — RPM data not available. Manual toggle is the pragmatic solution.
- **Auto-detect shore power from live data** — Requires inverter/charger that reports AC input. Manual toggle for now.

---

## Decision Log

| Date | Decision | Rationale |
|------|----------|-----------|
| 2026-06-01 | `useCurrentLocation` hook reads from 3 sources (trip > check-in > profile) | The most recent location is what matters for the dashboard. Trip location overrides everything. |
| 2026-06-01 | `SocCheckInModal` updates `location_profiles` when location changes | Prevents the "Victoria" stale data problem. Location is part of the check-in flow. |
| 2026-06-01 | `controllerType` enum: `mppt`, `dcdc`, `dual_mppt_dcdc`, `mppt_dcdc_charger` | DCC50S is `dual_mppt_dcdc` (MPPT + DCDC). BCDC is `dcdc` (DCDC only). Rover is `mppt` (MPPT only). |
| 2026-06-01 | Alternator is a source node on the left, not a bottom badge | User explicitly said: "alternator would be a source, just like a solar panel". |
| 2026-06-01 | DCC50S shown as one node with TWO input arrows | The DCC50S is one physical device. It has two inputs. One node with two arrows is accurate. |
| 2026-06-01 | Engine running toggle — manual, not auto-detected | We can't reliably detect engine state from hardware. Manual toggle is honest and user-controlled. |
| 2026-06-01 | Shore power toggle — manual, not auto-detected | We can't reliably detect shore power from generic hardware. Manual toggle for now. |
| 2026-06-01 | Battery label: "Battery" or "Multi-bank", never "Charging" | The battery is the hub. Charging is a status. "Charging BATTERY" was confusing. |
| 2026-06-01 | Inverter efficiency note: "XW AC → YW DC equivalent (Z% efficiency)" | Clear, unambiguous. Shows the DC burden on the battery. |
| 2026-06-01 | Per-array live split is proportional estimate, labeled as such | We only have `pv_power_w` total from live monitoring. True per-array split requires per-controller monitoring. |
| 2026-06-01 | Mobile layout: cap at 4 visible nodes, scrollable | Prevents overflow on small screens. User can scroll to see more. |

---

## Rollout Plan

| Phase | When | What |
|-------|------|------|
| Sprint A | Days 1–3 | Location sync pipeline. Dashboard shows suburb immediately. |
| Sprint B | Days 4–8 | Controller topology engine. Data model understands DCC50S, alternator, shore power. |
| Sprint C | Days 9–12 | Diagram refactor. Visual topology matches actual wiring. |
| Sprint D | Days 13–15 | Edge cases, toggles, smoke tests. |
| Internal testing | Day 16 | Test with Jonty's rig (NEw Van, Melbourne, 12V, 200W ShadowLux + 400W blanket, DCC50S, Rover). |
| Soft launch | Day 17 | Deploy to 10% of users. Monitor error rates. |
| Full launch | Day 18+ | Deploy to all users if no issues. |

---

*Plan version: 1.0*
*Created: 2026-06-01*
*Next review: After Sprint A completion*