# Solar Calculation Accuracy Battle Plan
## Target: Most Accurate Off-Grid Solar Calculator On The Market — No Monitoring Hardware Required

**Date:** 2026-06-05
**Scope:** Every physics bug, data model gap, edge case, and improvement identified since version 2971
**Rig Reference:** sys-1779938408339-2hp5r (Melbourne Van, 900Ah LiFePO4, 600W roof + 400W blanket)

---

## EXECUTIVE SUMMARY

We've identified **15 distinct issues** across 5 categories. Fixing these transforms the calculator from "good estimate" to "trusted alternative to a Victron shunt." The rig in question has 900Ah of LiFePO4 and 1000W of solar — it should never drain in any season. The current code overstates demand by 35-40% and misapplies system losses, making it look tighter than reality.

---

## CATEGORY 1: PHYSICS BUGS (Code Is Wrong)

### BUG 1.1 — Inverter Efficiency Applied To DC Solar Path
**Severity:** HIGH — Affects every solar calculation  
**File:** `src/lib/derating.ts`, function `computeArrayDerating()`, line ~1040

**What's wrong:**
```typescript
const systemEfficiency = invEff * (1 - mpptLossPct/100) * (1 - cableLossPct/100) * (1 - batteryChargeLossPct/100);
const realisticKwh = panelOutputKwh * systemEfficiency;
```

The inverter efficiency (95%) multiplies ALL solar kWh reaching the battery. But the inverter sits BETWEEN battery and AC loads — it has zero business in the solar-to-battery path. Solar → MPPT → Battery is pure DC.

**Real physics:**
| Path | Correct Efficiency Chain | Current (Wrong) |
|---|---|---|
| Solar → MPPT → Battery (DC path) | 97% × 99% × 99% = 95.1% | 95% × 97% × 99% × 99% = 90.3% |
| Battery → Inverter → AC Load | ÷ 92% (separate calc) | Already in solar path (wrong) |

**Impact on this rig:** ~5% haircut on every watt-hour that reaches the battery. With 81% of loads being DC (fridge, lights, fan, heater, pump, router, phone, water heater ignition), this is wrong for over 80% of the energy flow.

**Fix:**
1. Remove `invEff` from `systemEfficiency` in `computeArrayDerating()`
2. Rename `realisticKwh` to clarify it's DC energy arriving at battery
3. Apply inverter loss ONLY when calculating AC load battery draw (which already happens in `solarPhysics.ts` `computeNetBatteryEnergy()`)
4. The breakdown label already says "Inverter (AC only) — DC loads unaffected" — the label is right, the math is wrong

**Edge case — dual inverter-charger:** The Renogy Pro 3000W is an inverter-charger. When on shore power in charger mode, the inverter loss doesn't apply at all for shore charging. Current code can't distinguish inverter mode from charger mode.

---

### BUG 1.2 — Heat Rise Doesn't Account For Tilt Angle
**Severity:** MEDIUM — Affects panel temperature derating  
**File:** `src/lib/derating.ts`, function `seasonalHeatRise()`

**What's wrong:**
```typescript
function seasonalHeatRise(gapMm: number, irradianceFraction: number): number {
  // Only two inputs: gap and irradiance. Tilt is completely ignored.
}
```

**Real physics:** Panel tilt dramatically affects natural convection:
| Tilt | Convection | Why |
|---|---|---|
| 0° (flat) | Worst | Hot air pools on top of panel surface — no chimney effect |
| 30-45° | Moderate | Some natural upward airflow along panel face |
| 90° (vertical) | Best | Maximum chimney effect — hot air rises along full panel length |

**Impact on this rig:**
- Roof panels at 0° tilt: code gives 30mm gap → ~33°C summer heat rise. But flat orientation means WORSE convection than 30mm gap alone suggests. Actual heat rise closer to 38°C.
- Blanket at 90° on van wall: code gives 0mm gap (portable-ground maps differently but blanket is flush) → 45°C base heat rise. But 90° vertical orientation gives BEST convection, partially offsetting zero gap. Actual heat rise closer to 32-35°C.

**Fix:**
1. Add tilt-dependent convection multiplier to `seasonalHeatRise()`:
   - 0° tilt: 1.15× multiplier (worse cooling)
   - 45° tilt: 1.0× (baseline)
   - 90° tilt: 0.80× multiplier (better cooling)
2. Or add a `tiltAngle` parameter and scale linearly between these points

**Edge cases:**
- Wind completely changes this. A 20 km/h wind at 0° tilt cools better than still air at 45°.
- The `solarPhysics.ts` engine already has `calcWindCoolingFactor()` — but `derating.ts` doesn't use it.
- Panel frames with lips/troughs can trap hot air even at moderate tilt angles.

---

### BUG 1.3 — `avg_sun_hours` Fallback Poisons Calculations
**Severity:** HIGH — Breaks fallback paths  
**File:** Database field `saved_systems.avg_sun_hours`

**What's wrong:**
This rig has `avg_sun_hours: null` in `saved_systems` (correct — seasonal PSH is in `seasonal_psh` jsonb: 5.5/4.8/4.2/3.5). But the location profile (`loc-1780471341368-grgvf`) has `avg_sun_hours: 2.2` — for Manchester, England. This isn't even the active location for Melbourne calculations.

If any code path falls back to `avg_sun_hours` without checking `seasonal_psh` first, it gets 2.2 instead of Melbourne's 4.5 average — nearly 50% error.

**Impact:** Any fallback code path using `avg_sun_hours` directly produces garbage for this rig.

**Fix:**
1. Audit every consumer of `avg_sun_hours` in the codebase
2. Ensure `seasonal_psh` is always checked first
3. Add a `preferred_psh` computed field or helper that resolves: seasonal_psh[season] > seasonal_psh avg > avg_sun_hours > latitude-based estimate
4. Clean up the Manchester location profile (it's for a different location entirely)

---

## CATEGORY 2: DATA MODEL ERRORS (Database Is Wrong)

### DATA 2.1 — Water Heater At 1200W DC (Should Be ~10W)
**Severity:** CRITICAL — Adds 595 Wh/day phantom load  
**Table:** `load_profiles.dc_loads`

**What's wrong:**
The "Water Heater" load has `watts: 1200, hoursPerDay: 0.5` = 600 Wh/day. The notes say: "Only ~10W DC for ignition board and exhaust fan. Heat comes from LPG — not your battery."

The 1200W is the gas heating element rating, not the DC electrical draw. The actual DC draw is ~10W for the ignition/spark board and a small exhaust fan.

**Impact:** 595 Wh/day phantom load — about 30% of the rig's total demand is imaginary.

**Fix:**
1. Change `watts: 1200` → `watts: 10` in this load entry
2. Add a `fuel_type` field to loads: `"electric" | "gas" | "diesel"` so the system knows which loads draw from battery vs alternative fuel
3. Rename label to "Water Heater (gas ignition only)" to avoid confusion
4. If someone selects an electric water heater, that's a DIFFERENT preset entirely

**Edge case — electric water heaters:** An electric 12V water heater (like a 300W element) is a real product some van builders use. It would have `fuel_type: "electric"` and actually draw 300W. The preset system needs to distinguish gas vs electric variants.

---

### DATA 2.2 — Blanket `panelTechnology: "perc"` (Should Be HJT/Flexible)
**Severity:** MEDIUM — Wrong temp coefficient  
**Table:** `saved_systems.atomic_inventory.solarArrays[1]`

**What's wrong:**
The Renogy 400W Solar Blanket uses flexible ETFE-laminated cells. Temperature coefficient for flexible panels is ~0.45%/°C (the `flexible` type in our lookup), not 0.38%/°C (PERC). However, the blanket dbSnapshot has `cellType: null` so the system can't auto-detect.

**Impact:** At 66°C panel temp in summer, temp loss should be (66-25)×0.45 = 18.5%, not (66-25)×0.38 = 15.6%. That's a 3% difference.

**Fix:**
1. Set `panelTechnology: "flexible"` for the blanket in atomic_inventory
2. Add ETFE/flexible auto-detection from product specs when available

**Edge case:** Some premium blankets use SunPower cells (0.35%/°C), others use generic cells (0.45%/°C). We need the actual cell type.

---

### DATA 2.3 — ShadowFlux Panel `panelTechnology: "perc"` (Should Be HJT)
**Severity:** MEDIUM — Wrong temp coefficient  
**Table:** `saved_systems.atomic_inventory.solarArrays[0]`

**What's wrong:**
Renogy 200W N-Type ShadowFlux panels are HJT (heterojunction) technology — 0.26%/°C temperature coefficient. The dbSnapshot correctly says `cellType: "mono-hjt"` but the array has `panelTechnology: "perc"`. PERC = 0.38%/°C.

**Impact:** At 61°C panel temp in summer, temp loss should be (61-25)×0.26 = 9.4%, not (61-25)×0.38 = 13.7%. Overstated by 4.3%.

**Fix:**
1. Set `panelTechnology: "hjt"` for the ShadowFlux array
2. Wire up auto-detection: if `cellType === "mono-hjt"` → `panelTechnology = "hjt"`
3. The dbSnapshot has the data, the array config just isn't using it

---

### DATA 2.4 — Blanket Mount Type Wrong (Side-Of-Van, Not Portable-Ground)
**Severity:** MEDIUM — Wrong heat rise and gap model  
**Table:** `saved_systems.atomic_inventory.solarArrays[1]`

**What's wrong:**
The blanket has:
- `mounting: "roof_fixed"` — objectively wrong, it's on the van wall
- `mountType: "portable-ground"` — wrong physics: gives 150mm air gap when blanket is against van wall (~0mm)
- `tiltAngle: 90` — CORRECT for side mounting, but triggers all the wrong mount physics

The `portable-ground` mount type maps to 150mm gap + 10°C base heat rise in `solarDerating.ts`. A blanket on the side of a van with S-hooks has near-zero gap and the van wall radiates heat back. The physics should be closer to "wall-mounted" or a new "flexible-vertical" type.

**Fix:**
1. Add a new mount type `"wall-mounted"` or `"side-van"` with 0mm gap but credit for 90° convection
2. Set `tiltAngle` to actual angle (90° is correct for vertical)
3. Or create `"flexible-portable"` type with 0mm default gap since blankets have no frame/standoff

**Edge case — repositioning:** The whole point of a blanket is you CAN move it. If it's on the ground at 30° tilt in the morning and on the van wall at 90° in the afternoon, we need a way to model "mixed use" or just use the user's intended primary position.

---

### DATA 2.5 — Seasonal Overrides Empty For ALL Loads
**Severity:** CRITICAL — Same demand in summer and winter  
**Table:** `load_profiles.seasonal_overrides`

**What's wrong:**
```json
"seasonal_overrides": {}
```

Every season runs the exact same loads despite the notes literally describing seasonal variation:
- **Heater:** 14h year-round (should be 0h summer, 8h autumn, 10h winter, 0h spring)
- **Fan:** 11h year-round (should be 11h summer, 1.5h all other seasons)
- **Lights:** 4.5h year-round (should be 3h summer, 5h autumn/spring, 6.3h winter)
- **Water Heater:** 1200W (should be 10W — see DATA 2.1)

**Impact:** Winter demand overstated by ~52%, summer demand overstated by ~62%. This makes autonomy look worse than reality in every season.

**Fix (immediate — this rig):**
```json
{
  "summer": {
    "heater-wiz-1779938409875-f26": { "hoursPerDay": 0 },
    "lights-wiz-1779938409875-xuu": { "hoursPerDay": 3 }
  },
  "autumn": {
    "heater-wiz-1779938409875-f26": { "hoursPerDay": 8 },
    "fan-wiz-1779938409875-ck4": { "hoursPerDay": 1.5 },
    "lights-wiz-1779938409875-xuu": { "hoursPerDay": 5 }
  },
  "winter": {
    "heater-wiz-1779938409875-f26": { "hoursPerDay": 10 },
    "fan-wiz-1779938409875-ck4": { "hoursPerDay": 1.5 },
    "lights-wiz-1779938409875-xuu": { "hoursPerDay": 6.3 }
  },
  "spring": {
    "heater-wiz-1779938409875-f26": { "hoursPerDay": 0 },
    "fan-wiz-1779938409875-ck4": { "hoursPerDay": 1.5 },
    "lights-wiz-1779938409875-xuu": { "hoursPerDay": 5 }
  }
}
```

**Fix (systemic — new rig creation):**
When a new rig is saved, auto-populate `seasonal_overrides` based on:
1. Region/latitude (daylight hours per season → light runtime)
2. Rig type (van always has fan; whether heater is needed)
3. Wizard lifestyle selections (user said "I use heater in winter")
4. Load preset defaults (each preset knows its seasonal pattern)

---

### DATA 2.6 — No `seasonal_profiles` Records Exist For This Rig
**Severity:** LOW — Missing but not currently used heavily  
**Table:** `seasonal_profiles`

**What's wrong:**
The `seasonal_profiles` table has ZERO records for `system_id = 'sys-1779938408339-2hp5r'`. This table has `load_multiplier`, `solar_multiplier`, and `temp_adjustment` — all null/empty.

**Fix:**
Create seasonal profiles when the rig is saved, populated with defaults:
- `load_multiplier`: 1.0 baseline, ± adjustments
- `solar_multiplier`: derived from `seasonal_psh`
- `temp_adjustment`: from ERA5 data or latitude estimation

---

## CATEGORY 3: MISSING PHYSICS (What We Don't Model At All)

### PHYS 3.1 — Inverter Idle/Standby Consumption
**Severity:** MEDIUM — 24-48 Wh/day silently ignored

**What's missing:**
The Renogy Pro 3000W inverter-charger draws 2-4A (~24-48W) just being ON, even with zero AC loads. This is the power to run the control board, display, and keep the MOSFETs biased. Over 24 hours: 48-96 Wh/day.

**Impact:** If the inverter is left on overnight, 50-100 Wh vanishes from the battery. For a rig with 1,700 Wh daily demand, that's 3-6% unaccounted drain.

**Fix:**
1. Add `idle_consumption_w` to inverter specs (product database)
2. Add an "inverter left on" toggle to load profiles
3. Calculate: `inverterIdleWh = idleWatts × hoursWithoutAcLoad`
4. Or: if inverter is ON and AC loads are 0, assume it's off (most people switch it off)

**Edge case — inverter with eco/power-save mode:** Some inverters pulse-check for loads (drawing 4W instead of 25W) and only go full-power when they detect a load. We should model this if the product supports it.

---

### PHYS 3.2 — BMS Parasitic Draw
**Severity:** LOW — 5-15 Wh/day

**What's missing:**
Every LiFePO4 battery's BMS draws ~0.5-2W continuously for cell monitoring, balancing, and Bluetooth (if equipped). With 3 batteries in parallel, that's 1.5-6W continuous → 36-144 Wh/day.

**Impact:** Small but real. For a 900Ah bank it's negligible. For a single 100Ah battery it's 1-3% of usable capacity per day.

**Fix:**
1. Add `bms_consumption_w` to battery specs
2. Deduct from daily net energy balance
3. Scale by number of parallel batteries

---

### PHYS 3.3 — MPPT Self-Consumption
**Severity:** LOW — 2-5 Wh/day per controller

**What's missing:**
MPPT controllers draw power for their own microcontroller, display, and tracking logic. Rover 40A: ~2W. DCC50S: ~3W. Two controllers = ~5W continuous = 120 Wh/day.

**Fix:**
1. Add `self_consumption_w` to controller specs
2. Sum across active controllers
3. Deduct from daily solar yield

---

### PHYS 3.4 — Battery Self-Discharge
**Severity:** VERY LOW — LiFePO4 self-discharge is tiny

**What's missing:**
LiFePO4 self-discharges at ~2-3% per MONTH, not per day. For a 900Ah bank: ~270 Wh/month = 9 Wh/day. Negligible for daily calculations, relevant for storage scenarios.

**Fix (nice-to-have):**
Only model this in "storage mode" or trips longer than 30 days. Not needed for daily autonomy.

---

### PHYS 3.5 — Inverter Efficiency Curve (Not Flat 92%)
**Severity:** LOW-MEDIUM — But important for small AC loads

**What's missing:**
We model inverter efficiency as a flat 92%. Real inverter efficiency is a curve:
| Load % | Efficiency |
|---|---|
| 10% (300W) | ~85% |
| 30% (900W) | ~92% |
| 50% (1500W) | ~93% |
| 80% (2400W) | ~90% |

The coffee machine at 1,000W = 33% load → ~92% efficiency. But the kettle at 1,200W alone... wait, both together is 2,200W at 73% → ~91%. The worst case is running just one small AC device at 10% load → 85% efficiency.

**Impact:** For this rig's AC loads (coffee 170Wh, microwave 104Wh, kettle 192Wh = 466Wh total), the efficiency-weighted draw is:
- Current: 466 / 0.92 = 507 Wh
- With curve: 466 / 0.905 = 515 Wh (only 8 Wh difference)

**Fix (lower priority):**
1. Add efficiency curve data to inverter specs: `[{loadPct: 10, effPct: 85}, {loadPct: 30, effPct: 92}, ...]`
2. Interpolate based on actual AC load vs inverter rating
3. For now, the flat 92% is close enough for this rig

---

### PHYS 3.6 — MPPT Low-Light Tracking Inefficiency
**Severity:** LOW — Affects dawn/dusk production

**What's missing:**
MPPT tracking algorithms are less accurate below 50 W/m² irradiance. The I-V curve is flat and the MPP is harder to find. Real-world: 2-5% additional loss in the first and last hour of daylight.

**Fix:**
Apply a `lowLightFactor` to MPPT efficiency: below 200 W/m² POA, scale MPPT efficiency from 97% → 92%.

---

### PHYS 3.7 — AC Load Power Factor
**Severity:** LOW — Affects inverter sizing more than energy

**What's missing:**
Inductive loads (microwave transformer, coffee machine pump) draw more VA than watts. A 1300W microwave might draw 1700VA (PF = 0.76). The inverter must be sized for VA, not W. But the energy consumed from battery is still based on watts.

**Impact:** Inverter sizing, not energy calculation. The Renogy 3000W handles this easily.

**Fix:** Add `power_factor` to AC load presets. Use for inverter sizing recommendations, not energy math.

---

### PHYS 3.8 — Panel Degradation Not Time-Aware
**Severity:** LOW — Panels degrade 0.5-0.8%/year

**What's missing:**
We have `panelAge` categories (new/seasoned/aged/very_old) but these don't account for time progression. A panel installed in 2026 will be "seasoned" in 2028, "aged" in 2030. The calculator should project this.

**Fix:**
1. Store `install_date` on arrays (already have it in `system_devices`)
2. Calculate years since install
3. Apply: `degradation = min(20, 0.5 + years × 0.5)` — first year 0.5% (LID), then 0.5%/year

---

### PHYS 3.9 — Multiple Arrays On Same MPPT Interaction
**Severity:** N/A for this rig — but important for others

**What's missing:**
When two different arrays (different tilt, orientation, or panel type) share one MPPT, the MPPT tracks a compromise voltage. The weaker array pulls down the stronger one. The Rover 40A has one MPPT input serving the 600W roof array (3P) — this is fine because all 3 panels are identical.

The DCC50S has a separate solar input for the blanket. So this rig has no shared-MPPT issue.

**For rigs that DO share MPPTs:** Need to model current mismatch. If one string has 2 panels at 0° tilt and another has 2 panels at 45° tilt on the same MPPT, the 0° panels will limit the current of the tilted panels.

---

## CATEGORY 4: SYSTEMIC ARCHITECTURE ISSUES

### ARCH 4.1 — Two Competing Physics Engines
**Severity:** HIGH — Different results from different code paths

The codebase has TWO independent solar physics engines:
1. **`derating.ts` `computeArrayDerating()`** — Used by SolarArrayConfigPanel, wizard results
2. **`solarPhysics.ts` `calculateDailyYield()`** — Used by live dashboard, solar forecast

And a THIRD simplified path:
3. **`solarRuntime.ts` `calculateSimplifiedDailyYield()`** — Used by trip viability, planner

And a FOURTH in the older code:
4. **`solarDerating.ts` `getRealWorldDerating()`** — Still used by SolarRealityCard

These produce DIFFERENT results for the same inputs because they model different things:
| Feature | derating.ts | solarPhysics.ts | solarRuntime.ts | solarDerating.ts |
|---|---|---|---|---|
| Tilt loss | Cosine model | Not modeled | Not modeled | Cosine model |
| Azimuth loss | Wrap-aware | Not modeled | Not modeled | Not modeled |
| Temp coefficient | Tech-specific | Hardcoded 0.004 | Hardcoded 0.0045 | Hardcoded 0.38 |
| Heat rise | Seasonal gap model | Full NOCT + mount + wind | Not modeled | Simplified map |
| IAM reflection | Not modeled | ASHRAE model | Not modeled | Not modeled |
| Low-light nonlinearity | Not modeled | Below 200 W/m² | Not modeled | Not modeled |
| Wind cooling | Not modeled | Continuous model | Not modeled | Not modeled |
| Albedo | Not modeled | Surface-type based | Not modeled | Not modeled |
| Inverter in solar path | YES (bug) | Correctly separate | N/A | N/A |

**Fix:** Pick ONE engine as canonical. `solarPhysics.ts` has the most complete physics but doesn't model tilt/azimuth. `derating.ts` has the best tilt/azimuth but applies inverter wrong and doesn't model wind/IAM/low-light/albedo.

**Recommendation:** Merge into a single `solarEngine.ts` that takes ALL inputs and produces ONE result used everywhere. This is a significant refactor but eliminates the drift between screens.

**Minimum viable fix:** At least ensure the four engines agree on:
1. Temperature coefficient (all use same tech-specific value)
2. Whether inverter is in solar path (NONE of them should include it)
3. Tilt model (use the same cosine formula)

---

### ARCH 4.2 — No Cable Run Data In Any Calculation
**Severity:** MEDIUM — We guess 1% for every array

**What's wrong:**
The code defaults to `cableLossPct = 1` for all arrays. Real cable losses depend on:
- Cable length (roof panels: ~3m, blanket: 5-10m extension cord)
- Cable gauge
- Current (different for each array)
- Voltage (12V systems have 4× the loss of 48V)

For the blanket with a 10m extension cord at 11.8A (Imp) on 12V:
- 10m of 4mm² cable at 11.8A → ~0.35V drop = 2.9% loss
- vs the roof panels with 3m of 6mm² at 19.1A (3×6.38A parallel) → ~0.25V drop = 2.1% loss

**Impact:** The blanket should have ~3% cable loss, not 1%. That's 20 Wh/day difference.

**Fix:**
1. Store cable runs in database per array (length, gauge)
2. Calculate voltage drop: `Vdrop = I × (ρ × L / A)` where ρ = 0.0172 for copper
3. Loss% = Vdrop / Vmp × 100
4. Until cable data exists, use sensible defaults by mount type:
   - Roof panels: 3m, 6mm² → calc
   - Portable/blanket: 10m, 4mm² → calc
   - Ground deploy: 20m, 6mm² → calc

---

### ARCH 4.3 — New Rig Creation Doesn't Populate Seasonal Data
**Severity:** HIGH — Every new rig starts with empty seasonal overrides

**What should happen when a rig is saved:**
1. Region is known (Melbourne = -37.94°)
2. Latitude determines daylight hours per season
3. Daytime length → light runtime (less in summer, more in winter)
4. Temperature → heater hours (none in summer, lots in winter)
5. Temperature → fan hours (lots in summer, minimal in winter)
6. Load presets have `seasonal_pattern` metadata (e.g., heater = "winter_only", fan = "summer_heavy")
7. Auto-populate `seasonal_overrides` from these rules
8. User can override in loads page

**Fix:**
1. Add `seasonal_pattern` field to load presets: `"constant" | "winter_only" | "summer_heavy" | "daylight_linked" | "custom"`
2. On rig save, compute defaults based on region + pattern + latitude
3. Store in `seasonal_overrides`
4. Show the populated overrides in loads page with "auto-filled from your location" badge

---

## CATEGORY 5: EDGE CASES NOT DISCUSSED

### EDGE 5.1 — Battery At High SOC Reduces Charge Acceptance
LiFePO4 charge current tapers above ~95% SOC. The last 5% takes disproportionately long. If the battery reaches 95% by 11am, the remaining 4 hours of sun only add ~3% SOC. The calculator should model this taper.

### EDGE 5.2 — Battery Temperature Vs Ambient Temperature
The battery temperature inside a van is NOT the same as outside ambient. In summer, a closed van parked in sun reaches 50°C+ inside. The BMS may throttle charging above 45°C. In winter, the van interior (with heater running) stays above 10°C while outside is 8°C. The `batteryColding()` function uses ambient, not battery temp.

### EDGE 5.3 — Snow/Frost On Panels (Even In Melbourne)
Winter morning frost: panels produce zero until frost melts (~9-10am). This effectively reduces winter PSH by ~0.5-1h on frost days. Not huge in Melbourne (few frost days/year), but significant in Canberra/Hobart/alpine regions.

### EDGE 5.4 — Horizon Obstructions Not In PSH Data
PSH data (from ERA5/solar archives) assumes flat horizon. A van parked in a valley, next to a building, or under trees gets less. We have `shade_risk` but that's an average loss percentage — doesn't capture "sun blocked until 10am by eastern ridge."

### EDGE 5.5 — Alternator + Solar Simultaneous Charging
When driving AND solar is producing, both feed the battery. The DCC50S handles this (it's a dual-input controller). But if total charge current exceeds battery max charge rate (150A for the Renogy batteries × 3 = 450A — not an issue here), the BMS limits it. For smaller banks, this matters.

### EDGE 5.6 — Shore Power Through Inverter-Charger
In charger mode, the Renogy Pro 3000W charges at up to 120A. Shore → charger → battery is nearly 100% efficient (well, ~93% for the charger). But the code doesn't model charger mode separately from inverter mode — it applies the 92% inverter loss to everything.

### EDGE 5.7 — Cloud Edge Effect (Transient Over-Irradiance)
When clouds pass near the sun, edge reflection can briefly boost irradiance ABOVE 1000 W/m² — sometimes 1200-1400 W/m² for minutes. Panel output spikes above nameplate. MPPT clips this. Our model assumes max = nameplate, which is correct for steady-state but understates occasional spikes.

### EDGE 5.8 — Bifacial Gain (If Panels Are Elevated)
Not applicable to this rig (roof-mounted and wall-mounted), but for ground-deploy or elevated arrays with reflective surfaces underneath, bifacial panels can gain 5-20% from rear-side irradiance. We don't model bifacial at all.

### EDGE 5.9 — Voltage Sag Under High Load
When the inverter pulls 200+A for a microwave, battery voltage sags from 13.2V to ~12.0V. At lower voltage, the same wattage draws MORE amps → MORE voltage drop → slight efficiency death spiral. Not huge for LiFePO4 (flat discharge curve) but real for lead-acid.

### EDGE 5.10 — State Of Charge Drift Without Coulomb Counter
Without a shunt/monitor, SOC is estimated, not measured. After 30 days of estimated solar-in vs load-out, SOC estimate drifts 5-15% from reality. The calculator should show confidence bands that widen over time.

---

## PRIORITIZED FIX ORDER

### PHASE 1 — Immediate (This Sprint, Highest Impact)
| # | Issue | Effort | Impact |
|---|---|---|---|
| 1 | **BUG 1.1** — Remove inverter from solar path | 1 line | All solar calcs +5% accurate |
| 2 | **DATA 2.1** — Fix water heater watts (1200→10) | DB update | 595 Wh/day phantom load gone |
| 3 | **DATA 2.5** — Populate seasonal overrides for this rig | DB update | Seasonal demand accuracy |
| 4 | **DATA 2.3** — Fix ShadowFlux panel tech (perc→hjt) | DB update | Temp loss 4.3% more accurate |
| 5 | **DATA 2.4** — Fix blanket mount type | DB update + new mount type | Heat rise model correct |

### PHASE 2 — Next Sprint (Physics Improvements)
| # | Issue | Effort | Impact |
|---|---|---|---|
| 6 | **BUG 1.2** — Tilt-dependent convection in heat rise | ~20 lines | Panel temp 5-10°C more accurate |
| 7 | **PHYS 3.1** — Inverter idle consumption | ~30 lines + DB field | 50-100 Wh/day accounted |
| 8 | **DATA 2.2** — Fix blanket panel technology | DB update | Temp coefficient correct |
| 9 | **ARCH 4.2** — Cable-aware loss defaults | ~50 lines | Cable loss per array accurate |
| 10 | **ARCH 4.3** — Auto-populate seasonal overrides on rig save | ~100 lines + logic | Every new rig gets smart defaults |

### PHASE 3 — Architecture (Unify The Engines)
| # | Issue | Effort | Impact |
|---|---|---|---|
| 11 | **ARCH 4.1** — Audit and align all four physics engines | Analysis first | Consistent results everywhere |
| 12 | **PHYS 3.2** — BMS parasitic draw | DB field + calc | Small but complete |
| 13 | **PHYS 3.3** — MPPT self-consumption | DB field + calc | Same as above |
| 14 | **BUG 1.3** — Fix avg_sun_hours fallback paths | Code audit | Fallbacks don't poison results |

### PHASE 4 — Edge Cases & Polish
| # | Issue | Effort | Impact |
|---|---|---|---|
| 15 | **EDGE 5.1** — High SOC charge taper | ~30 lines | Accurate top-off modeling |
| 16 | **EDGE 5.2** — Battery vs ambient temp | ~20 lines | Cold derating more accurate |
| 17 | **EDGE 5.6** — Shore charger mode separate from inverter | ~40 lines | Correct shore power modeling |
| 18 | **PHYS 3.5** — Inverter efficiency curve | Product data + calc | 1-2% more accurate AC math |
| 19 | **PHYS 3.8** — Time-aware degradation | Install date + calc | Long-term accuracy |
| 20 | **EDGE 5.3-5.10** — Other edge cases | Various | Completeness |

---

## VERIFICATION TARGETS

After Phase 1+2, the Melbourne rig should show:
| Metric | Before (Buggy) | After (Fixed) |
|---|---|---|
| Summer daily solar | ~3,238 Wh | ~3,480 Wh |
| Winter daily solar | ~2,053 Wh | ~2,210 Wh |
| Summer demand | 2,696 Wh | 1,659 Wh |
| Winter demand | 2,696 Wh | 1,772 Wh |
| Summer coverage | 120% | 210% |
| Winter coverage | 76% | 125% |
| Winter autonomy (zero sun) | 4.1 days | 6.2 days |

The fixed numbers show a system that NEVER drains — which matches reality for a 900Ah bank with 1000W of solar running ~1,700 Wh/day.

---

## APPENDIX: Peak Sun Hours Reference
| Melbourne (-37.9°) | Summer | Autumn | Winter | Spring | Annual Avg |
|---|---|---|---|---|---|
| PSH (from DB) | 5.5 | 4.2 | 3.5 | 4.8 | 4.5 |
| Optimal tilt | 14.5° | 38° | 61.5° | 38° | 38° |
| Sun at noon elev | 75.5° | 52° | 28.5° | 52° | — |