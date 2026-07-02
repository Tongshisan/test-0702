# Home Power Dashboard — Critical Fix Sprint Plan

## Sprint Goal
Fix the home dashboard power/energy widgets so they show accurate, real-time data for rigs with live monitoring. Build a unified power data layer that feeds Solar Today, SOC Trajectory, and Energy Flow from a single source of truth.

**Date:** May 31, 2026
**Target Duration:** 3 sprints (Sprint A: 3 days, Sprint B: 5 days, Sprint C: 3 days)
**Status:** Not started
**Owner:** AI Build Partner
**Scope:** `src/pages/home/components/*`, `src/hooks/useRigSolarForecast.ts`, `src/hooks/useLiveMonitoring.ts`, `src/hooks/useRigBriefing.ts`, `src/lib/solarPhysics.ts`

---

## The Problem Statement (User Reported)

At 9:40am on a sunny day, with panels producing 95W:
- **Solar Today shows 0Wh** — should show ~95W (or Wh accumulated so far)
- **SOC Trajectory shows only downward** — should climb during solar hours, then fall
- **Energy Flow diagram shows simplified topology** — one aggregated solar node, one battery, one loads node. Should show: multiple charging sources (600W array, Rover), AC/DC split on output side
- **Two batteries appear in layout** — need to clarify what the user is seeing (likely the Battery node + the Battery SOC metric card, or two physical banks)

---

## Root Cause Analysis

### Bug 1: Timezone Mismatch in `calcSunPosition()`
**File:** `src/hooks/useRigSolarForecast.ts`, line ~102
**Current code:**
```ts
const solarNoonHour = 12 - (lon / 15) - eot / 60;
```
This computes **UTC solar noon**. But `hour` from Open-Meteo (with `timezone=auto`) is in **local time**.

**For Melbourne (lon ≈ 145°E, UTC+10):**
- `solarNoonHour = 12 - 9.67 = 2.33` UTC
- At 9:40am local: `hourAngle = 15 * (9.67 - 2.33) = 110°`
- `sin(elevation) = -0.37` → `sunUp = false`
- **Result:** Every hour gets skipped. `dayTotalWh = 0`.

**Fix:** `solarNoonHour = 12 - eot / 60` (remove the `lon / 15` term since hour is already local time).

### Bug 2: `currentHourSolar` Falls Through to 0
**File:** `src/pages/home/components/EnergyFlowDiagram.tsx`
When `liveReading?.pv_power_w` is null (no live monitoring), `pvPower` falls back to `currentHourSolar` from `useRigSolarForecast`. Since Bug 1 makes `currentHourSolar = 0`, the solar node always shows 0W.

### Bug 3: Energy Flow Diagram Collapses Topology
**File:** `src/pages/home/components/EnergyFlowDiagram.tsx`
- Input side: One "Solar" node aggregating all arrays. Data model knows about per-array configs but diagram ignores them.
- Output side: One "Loads" node. The data model knows `ac_load_w` and `dc_load_w` from live monitoring, but sums them into `totalLoad`.
- Missing: Alternator, shore, DCDC charger as input nodes.

### Bug 4: No Unified Power Engine
**Current state:** Three separate systems that don't share a consistent model:
1. `useRigSolarForecast.ts` — Future solar forecast only (broken by Bug 1)
2. `useLiveMonitoring.ts` — Raw sensor display (no physics)
3. `EnergyFlowDiagram.tsx` — Visualization layer (doesn't model anything)

There is no module that computes: `net battery charge = solar input + alternator + shore - inverter losses - DC loads - AC loads - self-discharge`.

---

## Sprint A: The One-Liner Fix + Immediate Data Validation (Days 1–3)

### Goal
Fix the timezone bug, verify Solar Today and SOC Trajectory immediately work, and validate the data pipeline end-to-end.

| Task | File(s) | Details | Effort |
|------|---------|---------|--------|
| **A.1** Fix `calcSunPosition()` timezone | `src/hooks/useRigSolarForecast.ts` | Change `solarNoonHour = 12 - (lon / 15) - eot / 60` to `solarNoonHour = 12 - eot / 60`. Add comment explaining why lon/15 is removed (Open-Meteo returns local time). | 1 line |
| **A.2** Add debug logging to `useRigSolarForecast` | `src/hooks/useRigSolarForecast.ts` | Add `console.debug` for: `solarNoonHour`, `hourAngle`, `elevation`, `sunUp`, `hourlyPowerW`, `dayTotalWh`. Wrap in `if (process.env.NODE_ENV === 'development')` or use a debug flag. | ~15 lines |
| **A.3** Verify Solar Today widget | `src/pages/home/components/SolarForecastWidget.tsx` | Confirm it uses `solarToday.totalWh` from `useRigBriefing`. Add a "Refreshing..." state when forecast is loading. If `totalWh === 0` and `sunIsUp`, show a micro-warning "Solar forecast may be loading" instead of "Shortfall". | ~20 lines |
| **A.4** Verify SOC Trajectory chart | `src/pages/home/components/SocTrajectoryChart.tsx` | Confirm `hourlySlots` has non-zero `clippedPowerW` values after the fix. If `drainOnly` is true but `hasSolar` is true, add a debug log: "drainOnly=true but solar configured — check forecast". | ~10 lines |
| **A.5** Validate live monitoring fallback | `src/pages/home/components/EnergyFlowDiagram.tsx` | When `liveReading` is present, use `pv_power_w` directly (not `currentHourSolar`). Ensure this path works correctly. Add a "Live" badge when real data is being used. | ~15 lines |
| **A.6** End-to-end test: Melbourne, 9:40am, sunny | Manual | Build project. Load `/`. Verify Solar Today shows >0Wh. Verify SOC Trajectory has an upward slope until solar noon. Verify Energy Flow solar node shows `pv_power_w` from live monitoring. | Manual |

**Sprint A Exit Criteria:**
- [ ] `calcSunPosition` at Melbourne, 9:40am, June 1: `sunUp = true`, `elevation > 0`
- [ ] Solar Today shows `totalWh > 0` for a sunny day at 9:40am
- [ ] SOC Trajectory shows SOC climbing during morning hours, peaking near solar noon
- [ ] Energy Flow solar node shows `95W` (from live monitoring) when live data is connected
- [ ] No console errors in production build

---

## Sprint B: Unified Power Data Layer (Days 4–8)

### Goal
Build a single `useUnifiedPowerModel()` hook that all three widgets consume. This hook reconciles live monitoring + solar forecast + rig hardware into a coherent power model.

### B.1: New Hook — `useUnifiedPowerModel()`
**File:** `src/hooks/useUnifiedPowerModel.ts`

**Inputs:**
- `rigId` (from `useActiveRig()`)
- `liveReading` (from `useLiveMonitoring()`)
- `solarForecast` (from `useRigSolarForecast()`)
- `rigHardware` (from `useRigHardware()`)
- `loadProfile` (from saved load profile)

**Outputs (one unified object):**
```ts
interface UnifiedPowerModel {
  // Real-time inputs
  inputs: {
    solar: {
      totalW: number;
      arrays: Array<{
        id: string;
        label: string;
        watts: number;
        controller: string;
        isActive: boolean;
      }>;
    };
    alternator: { watts: number; isActive: boolean };
    shore: { watts: number; isActive: boolean };
    generator: { watts: number; isActive: boolean };
  };

  // Battery state
  battery: {
    socPercent: number;
    voltage: number;
    currentA: number;
    netChargeW: number; // positive = charging, negative = discharging
    capacityWh: number;
    remainingWh: number;
  };

  // Outputs
  outputs: {
    acLoads: { watts: number; label: string };
    dcLoads: { watts: number; label: string };
    totalLoadW: number;
  };

  // Derived
  netBalanceW: number; // total inputs - total outputs (positive = surplus)
  autonomyHours: number;
  status: 'charging' | 'discharging' | 'balanced' | 'surplus';

  // Forecast
  solarTodayWh: number;
  solarRemainingWh: number;
  hourlyForecast: Array<{ hour: number; solarW: number; loadW: number; netW: number; socPercent: number }>;
}
```

**Logic:**
1. **Solar input:** If `liveReading.pv_power_w` exists, use it as `totalW`. If not, use `solarForecast.currentHourSolar`. Break down per-array using `rigHardware.solarArrays` — if only one array active, 100% to that array. If multiple, split proportionally by array wattage rating.
2. **Alternator:** If `liveReading.alternator_w` exists, use it. If not, use `hasAltCharging` from rig hardware but set `isActive = false` (we don't know if engine is running without live data).
3. **Shore:** If `liveReading.shore_w` exists, use it. If not, use `hasShore` from rig hardware but set `isActive = false`.
4. **Battery:** `socPercent` from `liveReading.soc_percent` or `useSocHistory`. `netChargeW = totalSolarW + alternatorW + shoreW - totalLoadW`.
5. **AC/DC split:** `acLoads.watts = liveReading.ac_load_w ?? 0`. `dcLoads.watts = liveReading.dc_load_w ?? Math.round(dailyLoadWh / 24)`. If only `totalLoadW` is available, show `acLoads = 0, dcLoads = totalLoadW` and add a "DC only estimate" note.
6. **Status:** `netBalanceW > 50` → `surplus`. `netBalanceW > -50 && netBalanceW < 50` → `balanced`. `netBalanceW < -50` → `discharging`. `netBalanceW > 0 && battery.socPercent < 100` → `charging`.

### B.2: Refactor `EnergyFlowDiagram` to use `useUnifiedPowerModel`
**File:** `src/pages/home/components/EnergyFlowDiagram.tsx`

**Changes:**
- Replace `liveReading` + `briefing` props with a single `powerModel` prop
- Input nodes: Show one node per active solar array. If `arrays.length > 1`, render each with its wattage. If `arrays.length === 1`, render "Solar" node.
- Controller nodes: Show one node per active controller. If only one controller, render "MPPT" node.
- Battery node: Show one battery node. If user has multiple banks in parallel, still show ONE node (they're electrically one bank). Add a "multi-bank" micro-label if `batteryBank.length > 1`.
- Output nodes: TWO nodes — `AC Loads` and `DC Loads`. Each with its wattage. If `acLoads.watts === 0`, show as dimmed with "None" label.
- Charging source badges: If `alternator.isActive`, show "Alternator" badge with wattage. If `shore.isActive`, show "Shore" badge.
- Layout: Hub-and-spoke. Battery at center. Inputs on left. Outputs on right. Charging sources on top or bottom.

**Wire topology (what the diagram should visually represent):**
```
        [Alternator] ─┐
        [Shore] ──────┤
[Array 1] ──→ [Ctrl 1] ─┼──→ [Battery] ──→ [DC Loads]
[Array 2] ──→ [Ctrl 2] ─┘              │
                                         └──→ [Inverter] ──→ [AC Loads]
```

### B.3: Refactor `SocTrajectoryChart` to use `useUnifiedPowerModel`
**File:** `src/pages/home/components/SocTrajectoryChart.tsx`

**Changes:**
- Receive `hourlyForecast` from `useUnifiedPowerModel` instead of computing internally
- If `liveReading` is present, start the trajectory from actual SOC instead of last manual check-in
- Use `netW` from the unified model (which includes live monitoring data) instead of `clippedPowerW - loadW` from the forecast-only model

### B.4: Refactor `SolarForecastWidget` to use `useUnifiedPowerModel`
**File:** `src/pages/home/components/SolarForecastWidget.tsx`

**Changes:**
- If `liveReading` is present and `pv_power_w > 0`, show "Live: XW" prominently alongside the forecasted Wh
- If `liveReading` is present but `pv_power_w === 0`, show "Solar idle" (not "Shortfall")
- Show `solarRemainingWh` (how much solar is left today) instead of just `totalWh`

### B.5: Refactor `useRigBriefing` to consume `useUnifiedPowerModel`
**File:** `src/hooks/useRigBriefing.ts`

**Changes:**
- Instead of computing `solarByHour` inline from `useRigSolarForecast`, delegate to `useUnifiedPowerModel`
- This reduces duplicated logic between `useRigBriefing` and the dashboard widgets

**Sprint B Exit Criteria:**
- [ ] `useUnifiedPowerModel` returns a coherent `UnifiedPowerModel` with all fields populated
- [ ] Energy Flow diagram shows AC and DC loads as separate nodes
- [ ] Energy Flow diagram shows per-array solar inputs when multiple arrays are active
- [ ] Energy Flow diagram shows one battery node (not two)
- [ ] SOC Trajectory uses live SOC as starting point when monitoring is connected
- [ ] Solar Forecast widget shows "Live: XW" badge when live monitoring is active
- [ ] All three widgets consume the same data source

---

## Sprint C: Edge Cases, Polish, and Validation (Days 9–11)

### Goal
Handle every edge case we can think of. Ensure the dashboard is robust for rigs with incomplete data, no solar, no monitoring, etc.

| Task | File(s) | Details |
|------|---------|---------|
| **C.1** No solar configured | `EnergyFlowDiagram`, `SolarForecastWidget` | If `hasSolar === false`, solar node shows "No solar" in dimmed style. Solar Today shows "—". Trajectory enters `drainOnly` mode with a note "No solar configured — add panels to see forecast." |
| **C.2** No live monitoring | All widgets | If `liveReading` is null, use forecast data only. Add a "Forecast only" micro-badge. If no forecast available (location missing), show "Set your location to see solar forecast." |
| **C.3** No loads configured | `EnergyFlowDiagram`, `SocTrajectoryChart` | If `dailyLoadWh === 0`, AC and DC loads show "0W". Trajectory is flat (battery doesn't change). Show "No loads configured — add appliances to see power usage." |
| **C.4** No battery configured | `EnergyFlowDiagram`, `SocTrajectoryChart` | Battery node shows "None". SOC card shows "—". Trajectory doesn't render. |
| **C.5** Pre-sunrise / post-sunset | `SolarForecastWidget`, `EnergyFlowDiagram` | Solar node shows "0W" with "Sun not up" label. Solar Today shows accumulated Wh so far (not 0). Trajectory shows remaining solar hours. |
| **C.6** Inverter efficiency | `useUnifiedPowerModel` | When computing `netBalanceW`, apply 90% inverter efficiency to AC loads: `dcEquivalent = dcLoads + (acLoads / 0.9)`. This is the real battery drain. |
| **C.7** Battery charging efficiency | `useUnifiedPowerModel` | Apply 95% charging efficiency for LiFePO4, 85% for lead-acid. `actualChargeW = netBalanceW * chargeEfficiency`. This affects SOC trajectory. |
| **C.8** DCDC charger logic | `useUnifiedPowerModel` | If rig has a DCDC charger (e.g., DCC50S), model it as a separate input source. When engine is running, show alternator input through DCDC. |
| **C.9** Build verification | `build_project_check` | Full build passes. No TypeScript errors. No console warnings. Test on Chrome, Safari, Firefox. Test on iPhone SE viewport. |
| **C.10** Smoke test scenarios | Manual | Test 10 scenarios: (1) Full rig with live monitoring, (2) Rig with no live monitoring, (3) Rig with no solar, (4) Rig with no loads, (5) Guest user, (6) Pre-sunrise, (7) Post-sunset, (8) Multiple arrays, (9) DCDC charger, (10) 48V system. |

**Sprint C Exit Criteria:**
- [ ] All 10 smoke test scenarios pass without crashes
- [ ] No console errors in production build
- [ ] Energy Flow diagram never shows two battery nodes
- [ ] SOC Trajectory handles all edge cases gracefully
- [ ] Solar Today widget shows accurate data or helpful empty state

---

## The "Two Batteries" Issue — Clarification and Fix

**What the user is seeing:** The current `EnergyFlowDiagram` renders a single battery node. The `DashboardGrid` also renders a `Battery SOC` metric card. If the user sees two battery icons, they are:
1. The Battery node in the flow diagram (center of the hub)
2. The Battery SOC metric card in the dashboard grid above it

**However, if the user actually has two physical battery banks** (e.g., house + starter, or two separate LiFePO4 banks), the code currently collapses them into one via `systemTotalBatteryAh()`. The diagram shows ONE battery node. The `Battery SOC` card shows ONE SOC percentage.

**What we should do:**
- If `batteryBank.length === 1`: Show one battery node. One SOC card.
- If `batteryBank.length > 1`: Show one battery node with a "Multi-bank" micro-label. The SOC card shows the primary bank's SOC (usually the house battery). If we have SOC for multiple banks, show a mini-bar chart.

**The fix is already in Sprint B** — the `useUnifiedPowerModel` hook will read `batteryBank.length` and the `EnergyFlowDiagram` will render accordingly. The `DashboardGrid` should also be updated to show multi-bank SOC if available.

---

## Files to Modify (Complete List)

| File | Sprint | Change Type |
|------|--------|-------------|
| `src/hooks/useRigSolarForecast.ts` | A | Bug fix (1 line) + debug logging |
| `src/hooks/useUnifiedPowerModel.ts` | B | **New file** — unified power engine |
| `src/pages/home/components/EnergyFlowDiagram.tsx` | B | Refactor to use unified model + hub-and-spoke layout |
| `src/pages/home/components/SocTrajectoryChart.tsx` | B | Refactor to use unified model |
| `src/pages/home/components/SolarForecastWidget.tsx` | B | Refactor to use unified model |
| `src/hooks/useRigBriefing.ts` | B | Delegate to unified model |
| `src/pages/home/components/DashboardGrid.tsx` | B | Update to pass unified model to child widgets |
| `src/pages/home/components/DashboardMetricCard.tsx` | C | Handle multi-bank SOC |
| `src/pages/home/components/CompanionHome.tsx` | B | Pass unified model through |
| `src/lib/solarPhysics.ts` | C | Add inverter/charging efficiency helpers |
| `src/lib/derating.ts` | C | Add battery efficiency derating (LiFePO4 vs lead-acid) |

---

## Risk Register

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| Unified model hook becomes a bottleneck (re-renders frequently) | Medium | High | Use `useMemo` aggressively inside the hook. Only recompute when `liveReading` or `solarForecast` changes. |
| Per-array solar split is inaccurate (we only have total `pv_power_w`) | High | Medium | When `liveReading` only gives total, split proportionally by array rating. Document this as "estimated per-array split" in the UI. |
| Inverter efficiency assumption (90%) is wrong for some users | Medium | Low | Make it configurable in rig settings. Default to 90%. Show a tooltip "Assumes 90% inverter efficiency — change in Settings." |
| Battery chemistry detection fails | Medium | Medium | If chemistry is unknown, default to LiFePO4 (95% efficiency). Add a rig setting for chemistry. |
| DCDC charger logic (DCC50S) is complex | Medium | High | Reuse the `src/lib/dcc50sLogic.ts` engine already built. Don't reinvent. |
| Build breaks due to TypeScript strictness | Low | High | Run `build_project_check` after every sprint. Fix type errors immediately. |

---

## Dependencies

| Dependency | Status | Sprint |
|------------|--------|--------|
| `useLiveMonitoring.ts` | ✅ Live | A |
| `useRigSolarForecast.ts` | ✅ Built (buggy) | A |
| `useRigHardware.ts` | ✅ Live | B |
| `useSocHistory.ts` | ✅ Live | B |
| `src/lib/dcc50sLogic.ts` | ✅ Built | B |
| `src/lib/derating.ts` | ✅ Built | B |
| `src/lib/solarPhysics.ts` | ✅ Built | C |

---

## Success Metrics

| Metric | Baseline | Target |
|--------|----------|--------|
| Solar Today shows >0Wh at 9:40am sunny | 0Wh | >0Wh (matches actual) |
| SOC Trajectory shows upward slope before solar noon | Always down | Climbs then falls |
| Energy Flow shows AC/DC split | Single "Loads" node | Two nodes |
| Energy Flow shows per-array inputs | One "Solar" node | One per active array |
| Energy Flow shows one battery node | One node | One node (with multi-bank label if applicable) |
| Dashboard load time (to first paint) | Current | No regression |
| Console errors on `/` | Current | Zero |

---

## Out of Scope (Post-MVP)

- **Per-minute resolution** — Current forecast is hourly. Live monitoring is 5-minute polls. Per-minute physics is a future enhancement.
- **Shade modeling per-array** — Real-time shade tracking requires sensors. Not feasible without hardware.
- **Battery temperature compensation** — Would require BMS temperature sensor. Use static chemistry-based efficiency for now.
- **PDF export of power report** — Nice to have, not critical.
- **Historical power tracking** — Would require a new `power_history` table. Future feature.
- **Generator input modeling** — Rarely used. Can be added later as a generic "aux input" source.

---

## Decision Log

| Date | Decision | Rationale |
|------|----------|-----------|
| 2026-05-31 | Remove `lon / 15` from `solarNoonHour` | Open-Meteo returns local time with `timezone=auto`; the longitude correction is for UTC-based hour calculations |
| 2026-05-31 | Build `useUnifiedPowerModel` instead of patching each widget | Three widgets currently duplicate logic. A unified hook is cleaner, testable, and prevents future drift. |
| 2026-05-31 | Show one battery node even with multi-bank rigs | Parallel battery banks function as one electrical unit. The SOC is the bank's SOC. Multi-bank label is sufficient detail. |
| 2026-05-31 | Split AC/DC loads on output side | User explicitly requested this. Live monitoring already provides `ac_load_w` and `dc_load_w`. |
| 2026-05-31 | Show per-array inputs on input side | Data model supports it. User has multiple arrays (600W + Rover). |
| 2026-05-31 | Apply 90% inverter efficiency and 95% LiFePO4 charging efficiency | Industry standard values. Make configurable in settings later. |
| 2026-05-31 | Use existing `dcc50sLogic.ts` for DCDC modeling | Already built and tested. Don't duplicate. |

---

## Rollout Plan

| Phase | When | What |
|-------|------|------|
| Sprint A | Days 1–3 | Fix timezone bug. Verify Solar Today + SOC Trajectory. |
| Sprint B | Days 4–8 | Build unified model. Refactor all three widgets. |
| Sprint C | Days 9–11 | Edge cases. Polish. Smoke tests. |
| Internal testing | Day 11–12 | Test with Jonty's rig (NEw Van, Melbourne, 12V, 3×200W + 400W blanket). |
| Soft launch | Day 13 | Deploy to 10% of users. Monitor error rates. |
| Full launch | Day 14+ | Deploy to all users if no issues. |

---

*Plan version: 1.0*
*Created: 2026-05-31*
*Next review: After Sprint A completion*