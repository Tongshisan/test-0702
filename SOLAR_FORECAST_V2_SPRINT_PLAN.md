# Solar Reality Check v2 — Sprint Plan

**Goal:** Transform `/solar-forecast` from a basic 7-day weather viewer into a rig-aware, product-database-backed, real-time solar output predictor that works for guests and logged-in users alike.

**Status:** In Planning  
**Target Start:** Sprint 1 — Immediate  
**Estimated Duration:** 2–2.5 weeks  
**Owner:** AI Build Partner  
**Stakeholders:** Users (guests + rig owners), Rig Hub integration

---

## Background & Context

### What Exists Today
- `/solar-forecast` page renders a 7-day forecast using Open-Meteo API + basic solar math
- `solarApi.ts` has monthly GTI (ERA5) + 14-day forecast APIs
- `useRigSolarForecast.ts` has a full hourly production engine (POA, NOCT temp, MPPT clipping)
- `derating.ts` has physics-based loss stack (tilt, azimuth, shade, soiling, temp)
- `products` table has `solar_panel` and `mppt_charger` categories with full specs
- Rig identity already stores panel tilt, azimuth, mount type, shade risk

### What's Missing
- No connection to the `products` database — panels are just a wattage number
- No "right now" calculation — only historical monthly averages + daily forecast summaries
- No guest mode — page breaks without a rig
- No MPPT compatibility suggestion for users without a rig
- No location auto-detection
- No hourly generation curve for *today*
- No current-temperature derating (uses monthly averages)
- No voltage restriction

---

## User Requirements (Locked)

| # | Requirement | Priority | Acceptance Criteria |
|---|-------------|----------|---------------------|
| 1 | **Current location + real-time data** — Use browser geolocation, fetch current irradiance/weather, show "what would I get RIGHT NOW" | P0 | Auto-detects location on load; shows current GHI, cloud cover, temp; calculates instant expected output |
| 2 | **Pick from whole product database** — Query the actual `products` table for solar panels, not a hardcoded list | P0 | Searchable panel picker populated from `category='solar_panel'`; shows brand, model, wattage, Voc, Vmp, efficiency, dimensions; "My panel isn't listed" custom entry fallback |
| 3 | **Rig-aware auto-population** — If logged in with a rig, pull battery, voltage, existing panels, MPPT, tilt, azimuth, shade | P0 | Auto-fills all rig fields on load; user can override any field; adding a new panel is the only required manual step if rig already has one |
| 4 | **No 48V** — Restrict system voltage to 12V and 24V only | P0 | UI only shows 12V/24V toggles; guest defaults to 12V; if rig is 48V, show migration warning + cap at 24V for this tool |
| 5 | **Results: "what to expect right now"** — Primary output is current-conditions production, not monthly averages | P0 | Hero result card shows "Right now: X Wh/hour" with current GHI + temp; hourly curve for rest of today; 7-day forecast secondary |
| 6 | **No rig = suggest MPPT** — For guests or users without a rig, suggest a compatible MPPT from the product DB | P0 | After panel selection, tool suggests 1-3 MPPT chargers from `category='mppt_charger'` that match panel Voc × series count and system voltage |

---

## Architecture Decisions

### Data Sources
- **Current weather:** Open-Meteo Forecast API (free, no key, includes hourly shortwave radiation + temp + cloud cover up to 16 days)
- **Panel data:** Supabase `products` table, filtered `category='solar_panel'`
- **MPPT data:** Supabase `products` table, filtered `category='mppt_charger'`
- **Rig data:** `saved_systems` → `existingComponents` (panels, battery, MPPT); `location_profiles` (lat/lon, tilt, azimuth)

### Calculation Engine
- Reuse `useRigSolarForecast.ts` hourly production engine where possible
- Add a "current hour" fast-path: given current GHI + temp + cloud, compute instant output without full 14-day fetch
- Full 7-day forecast still fetched asynchronously for secondary display
- Temperature derating uses **real current temperature** from Open-Meteo, not monthly averages
- Cloud cover applies a real-time reduction factor to GHI

### Guest Mode Defaults
- Battery: 200Ah LiFePO4 (most common vanlife default)
- Voltage: 12V
- Tilt: 5° (flat roof)
- Azimuth: optimal for detected hemisphere (0° for SH = north-facing, 180° for NH = south-facing)
- Shade risk: low
- No existing MPPT → triggers suggestion flow

### MPPT Matching Logic
```
Inputs: panel Voc, panel Vmp, panel wattage, panel qty, series strings, system voltage (12/24)
Constraints:
  - MPPT.max_pv_voltage_v > panel Voc × panels_per_string × 1.15 (cold temp rise buffer)
  - MPPT.battery_voltage_range includes system voltage
  - MPPT.max_pv_input_watts >= panel wattage × panel qty
  - MPPT.mppt_charge_current_a >= (panel wattage × qty × 0.8) / system voltage
Sort: by price_aud ascending, then by mppt_charge_current_a descending
Return: top 3 matches with compatibility badges
```

### Voltage Restriction (No 48V)
- UI: radio group or toggle with only 12V / 24V options
- If rig has `voltage=48`: show warning banner "Solar Reality Check sizes for 12V/24V systems. Your 48V rig will need a different MPPT range." Cap tool at 24V for calculation purposes.
- Edge case: if user manually enters 48V in custom mode, reject and show message.

---

## Sprint Breakdown

### Sprint 1: Data Layer & API Foundation (Days 1–3)
**Goal:** All data fetching hooks exist and return real data. Location auto-detection works.

| Task | File(s) | Details |
|------|---------|---------|
| **1.1** Build `useSolarPanels` hook | `src/hooks/useSolarPanels.ts` | Query Supabase `products` where `category='solar_panel'`; return brand, model, watt_peak_wp, voc_v, vmp_v, isc_a, imp_a, panel_type, panel_efficiency_percent, dimensions_mm, image_url; sort by brand + wattage; cache in memory |
| **1.2** Build `useMpptControllers` hook | `src/hooks/useMpptControllers.ts` | Query Supabase `products` where `category='mppt_charger'`; return brand, model, max_pv_voltage_v, max_pv_input_watts, mppt_charge_current_a, battery_voltage_range, price_aud; sort by price; cache in memory |
| **1.3** Build `useCurrentLocation` hook | `src/hooks/useCurrentLocation.ts` | Browser geolocation API with permission handling; fallback to IP geolocation (free service); returns lat, lon, locationName, timezone, permission status; loading + error states |
| **1.4** Build `fetchCurrentSolarConditions` | `src/lib/solarApi.ts` | New function: calls Open-Meteo `forecast` API for current hour only (hourly=shortwave_radiation,direct_radiation,diffuse_radiation,temperature_2m,cloud_cover); returns current GHI (W/m²), DNI, DHI, temp (°C), cloud (%), time; fast, lightweight |
| **1.5** Build MPPT matching engine | `src/lib/mpptMatcher.ts` | Pure function: inputs panel specs + qty + series config + system voltage; returns compatible MPPTs from product DB with safety margin checks; test with 5 real panel/MPPT combos from DB |
| **1.6** Rig data auto-populate helper | `src/lib/solarForecastRig.ts` | Given active `saved_systems` record, extract: panel specs (from `existingComponents.panels`), battery (Ah, chemistry, voltage), MPPT (if any), tilt/azimuth/shade from system or location profile; return as `RigSolarContext` object; handle missing fields gracefully |

**Sprint 1 Exit Criteria:**
- [ ] `useSolarPanels` returns >0 real panels from DB in a test render
- [ ] `useMpptControllers` returns >0 real MPPTs from DB
- [ ] `useCurrentLocation` successfully detects Melbourne (or wherever you are) in browser
- [ ] `fetchCurrentSolarConditions` returns current GHI + temp in a test call
- [ ] MPPT matcher correctly suggests compatible MPPT for a 200W Renogy panel on 12V
- [ ] Rig helper extracts panel + battery + voltage from a test saved system

---

### Sprint 2: Calculator Engine — "Right Now" (Days 4–6)
**Goal:** The core physics engine can calculate instant solar output from current conditions + panel specs + system config.

| Task | File(s) | Details |
|------|---------|---------|
| **2.1** Build `calculateInstantYield` | `src/lib/solarInstantCalc.ts` | Inputs: current GHI (W/m²), ambient temp (°C), cloud cover (%), panel specs (watt_peak_wp, voc_v, vmp_v, panel_efficiency_percent, panel_type), system config (qty, series/parallel, tilt, azimuth, shade, soiling, voltage); outputs: instant panel power (W), instant system power (W after losses), derating factor breakdown, estimated hourly Wh if conditions held steady; reuse NOCT model from `useRigSolarForecast.ts` |
| **2.2** Build `calculateTodayHourlyCurve` | `src/lib/solarTodayCurve.ts` | Fetch remaining hours of today from Open-Meteo (hourly API); for each hour, call `calculateInstantYield` with that hour's predicted GHI/temp/cloud; returns array of `{hour, powerW, energyWh, sunUp}`; handles sunrise/sunset detection |
| **2.3** Integrate with existing forecast | `src/lib/solarApi.ts`, `src/hooks/useRigSolarForecast.ts` | Ensure the 7-day forecast engine can accept a specific panel from product DB (not just raw watts); pass real panel temp coefficient based on `panel_type` (mono-Si = -0.45%/°C, etc.); use `fetchCurrentSolarConditions` for the "right now" hour instead of monthly averages |
| **2.4** Add guest-mode calculation path | `src/lib/solarInstantCalc.ts` | When no rig exists, use guest defaults (200Ah LiFePO4, 12V, flat roof, low shade); still perform full physics calculation; flag that results are "based on typical vanlife defaults" |
| **2.5** MPPT voltage safety check | `src/lib/mpptMatcher.ts` | Add cold-weather Voc rise calculation: `voc_cold = voc_stc × (1 + temp_coeff × (min_temp - 25))` where min_temp comes from Open-Meteo daily min or historical coldest; warn if `voc_cold × series_count > mppt_max_pv_voltage` |
| **2.6** Write unit tests for calculator | `src/lib/__tests__/solarInstantCalc.test.ts` | Test 5 scenarios: perfect conditions (1000W/m², 25°C, 0% cloud), hot day (1000W/m², 40°C), cloudy day (400W/m², 20°C, 80% cloud), flat roof vs tilted, morning vs noon sun angle |

**Sprint 2 Exit Criteria:**
- [ ] `calculateInstantYield` returns believable numbers: ~200W from a 200W panel at noon on a clear 25°C day
- [ ] Hot day (40°C) shows ~10-15% loss from temperature derating
- [ ] Cloudy day shows ~50-60% reduction
- [ ] Hourly curve for today has plausible sunrise → peak → sunset shape
- [ ] MPPT cold Voc check correctly flags a series string that exceeds controller max on freezing mornings
- [ ] Guest mode defaults produce sensible output for a typical van setup

---

### Sprint 3: UI/UX — Step Flow & Results (Days 7–10)
**Goal:** A beautiful, step-by-step interface that works for guests and rig owners. Results page makes "right now" the hero.

| Task | File(s) | Details |
|------|---------|---------|
| **3.1** Redesign `/solar-forecast` page structure | `src/pages/solar-forecast/page.tsx` | Convert from flat form into a 4-step flow: Location → Panel → System → Results; each step is a full-width card with clear heading + context; progress indicator at top; responsive (stacked on mobile, side-by-side on desktop) |
| **3.2** Step 1: Location | `src/pages/solar-forecast/components/LocationStep.tsx` | Auto-detect current location on load (with permission prompt); show map pin + location name; editable text field for manual override; "Use my current location" button; show lat/lon micro-copy; pre-populate if rig has location profile |
| **3.3** Step 2: Panel Picker | `src/pages/solar-forecast/components/PanelPickerStep.tsx` | Searchable list from `useSolarPanels`; brand filter chips (Renogy, Victron, Eco-Worthy, etc.); each card shows: image, brand, model, wattage, efficiency, dimensions; "My panel isn't listed" → custom entry form (wattage, Voc, Vmp, efficiency, dimensions); intensity badge (compact / standard / large); if rig has panels, pre-select existing model |
| **3.4** Step 3: System Config | `src/pages/solar-forecast/components/SystemConfigStep.tsx` | Quantity slider (1–6 panels); series/parallel config (auto-suggest based on voltage); voltage toggle (12V / 24V ONLY, no 48V); if rig exists: auto-populate battery Ah, chemistry, existing MPPT; editable overrides; if NO rig: show guest defaults with "typical vanlife setup" label; MPPT suggestion card appears here if no existing MPPT (from MPPT matcher) |
| **3.5** Step 4: Mount & Conditions | `src/pages/solar-forecast/components/ConditionsStep.tsx` | Tilt slider (0–90°) with "optimal for my latitude" shortcut; azimuth compass dial with N/E/S/W presets; mount type picker (flat roof / tilt bracket / portable / ground); shade risk (low/medium/high); if rig has these values, pre-populate; skip button "Use defaults" |
| **3.6** Results: "Right Now" Hero | `src/pages/solar-forecast/components/RightNowResult.tsx` | Large hero card: "Right now in [Location]: [X]W" with live weather badge (temp, cloud, wind); animated sun icon; derating breakdown mini-chart (temp loss, cloud loss, tilt loss, shade loss); "If these conditions held for an hour: [Y] Wh" |
| **3.7** Results: Today's Hourly Curve | `src/pages/solar-forecast/components/TodayCurve.tsx` | Area chart showing predicted power (W) from now until sunset; x-axis: hours; y-axis: watts; vertical "now" line; hover tooltip with exact W and Wh; sunrise/sunset markers; gradient fill under curve (yellow → orange → transparent) |
| **3.8** Results: 7-Day Forecast | `src/pages/solar-forecast/components/ForecastStrip.tsx` | Compact horizontal strip below the fold; 7 day cards with: day name, weather icon, predicted total Wh, coverage badge (green/amber/red); expandable for detail |
| **3.9** Results: Rig Translation | `src/pages/solar-forecast/components/RigTranslationResult.tsx` | "This would power your fridge for [N] hours" / "Charge your 200Ah battery from 20% to 100% in [M] hours" / "Run your diesel heater for [P] nights"; uses actual rig loads if available, else uses typical vanlife load estimates |
| **3.10** Results: MPPT Suggestion (guests) | `src/pages/solar-forecast/components/MpptSuggestionCard.tsx` | If no rig or no MPPT: "You'll need a charge controller for this setup" → show top 3 MPPT matches from DB with: brand, model, max PV voltage, max PV watts, price badge; "View full MPPT sizer" link |
| **3.11** Results: Save / Share | `src/pages/solar-forecast/components/ShareResultCard.tsx` | "Save to my rig" button (logged in) → stores panel+location+config to `saved_systems`; "Copy link" button → shareable URL with query params (lat, lng, panelId, qty, voltage, tilt, azimuth) |

**Sprint 3 Exit Criteria:**
- [ ] Guest can complete full flow in <60 seconds with auto-detected location
- [ ] Logged-in user with rig sees 90% of fields pre-populated
- [ ] "Right Now" hero card is the most prominent element on the results page
- [ ] Hourly curve shows a plausible bell curve peaking around solar noon
- [ ] 7-day strip is present but visually secondary
- [ ] MPPT suggestion appears for guests and is dismissible
- [ ] Rig translation shows fridge/battery/heater estimates that feel realistic
- [ ] Share link works and restores the full config when opened

---

### Sprint 4: Integration, Polish, & Rollout (Days 11–14)
**Goal:** The tool is discoverable from the rest of the app, mobile-optimized, and feels finished.

| Task | File(s) | Details |
|------|---------|---------|
| **4.1** Rig Hub integration | `src/pages/rig-hub/page.tsx`, `src/pages/rig-hub/components/SolarEdgeCasesCard.tsx` | Add "Solar Forecast" quick-action card to Rig Hub overview tab; pre-fill with rig's location + panels + config; one-tap "Run forecast" opens `/solar-forecast?rigId=xxx` |
| **4.2** Homepage tool link | `src/pages/home/components/QuickActionDock.tsx` or `RecentToolsStrip.tsx` | Add "Solar Reality Check" to logged-in homepage quick actions; for guests, add to "Tools" section on marketing homepage |
| **4.3** Mobile optimization | `src/pages/solar-forecast/page.tsx`, all step components | Touch-optimized sliders (tilt, quantity); bottom sheet for panel picker on mobile; swipe between steps; hamburger/compact step indicator; test on 375px viewport |
| **4.4** Loading & error states | All components | Skeleton loaders for product DB fetch; shimmer for weather fetch; graceful fallback if Open-Meteo fails (show "Unable to fetch current weather — using typical conditions for [location]"); offline banner |
| **4.5** Empty / no-permission states | `src/pages/solar-forecast/components/LocationStep.tsx` | If user denies geolocation: show friendly message "No worries — type your location below" with search field; if no panels in DB: show "Panel database loading..." skeleton |
| **4.6** URL state persistence | `src/pages/solar-forecast/page.tsx` | All selections sync to URL query params (lat, lng, panelId, qty, voltage, tilt, azimuth, shade); page restores from URL on load; enables shareability + back-button support |
| **4.7** Analytics instrumentation | `src/hooks/useWizardAnalytics.ts` (or new) | Track: step completion rates, panel selection method (DB pick vs custom), auto-detect usage, MPPT suggestion click-through, save-to-rig rate, share rate |
| **4.8** Build verification & smoke test | `build_project_check` | Full build passes; no TypeScript errors; no console warnings; test on Chrome, Safari, Firefox; test on iPhone SE viewport |

**Sprint 4 Exit Criteria:**
- [ ] Rig Hub has a visible "Solar Forecast" action that pre-fills the tool
- [ ] Homepage links to the tool for both logged-in and guest users
- [ ] Mobile flow is comfortable to complete one-handed
- [ ] URL share links restore the exact config
- [ ] Open-Meteo failure shows graceful fallback, not a crash
- [ ] Build passes clean
- [ ] Analytics events fire correctly in a test session

---

## Database Queries Needed

### Panel Query
```sql
SELECT id, brand, model_name, watt_peak_wp, voc_v, vmp_v, isc_a, imp_a,
       panel_type, panel_efficiency_percent, dimensions_mm, image_url, price_aud
FROM products
WHERE category = 'solar_panel'
  AND status = 'active'
ORDER BY brand, watt_peak_wp;
```

### MPPT Query
```sql
SELECT id, brand, model_name, max_pv_voltage_v, max_pv_input_watts,
       mppt_charge_current_a, battery_voltage_range, price_aud
FROM products
WHERE category = 'mppt_charger'
  AND status = 'active'
ORDER BY price_aud;
```

### Rig Context Query
```sql
SELECT existing_components, voltage, panel_mount_type, shade_risk,
       active_location_profile_id, location_profiles(lat, lon, tilt, roof_direction)
FROM saved_systems
LEFT JOIN location_profiles ON saved_systems.active_location_profile_id = location_profiles.id
WHERE saved_systems.id = :activeSystemId;
```

---

## Risk Register

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| Open-Meteo API rate limit or outage | Low | High | Cache last successful fetch for 1 hour; show fallback message with cached data |
| Product DB has incomplete panel specs (missing Voc/Vmp) | Medium | Medium | Show panels with missing specs but flag "Limited data — custom entry recommended"; custom entry always available |
| Browser geolocation permission denied | Medium | Low | Graceful fallback to manual location entry; no hard block |
| Rig has 48V system | Low | Medium | Warn but don't block; cap tool at 24V for calculation; suggest voltage-specific MPPTs |
| Mobile viewport too cramped for 4-step flow | Medium | Medium | Use bottom sheets for pickers; condense step indicator; swipe navigation |
| Panel picker DB query slow | Low | Low | Client-side caching; pagination (load 20 at a time); search debounce |

---

## Success Metrics

| Metric | Baseline | Target |
|--------|----------|--------|
| Guest completion rate (location → results) | N/A | >40% |
| Logged-in user auto-populate usage | N/A | >70% use pre-filled rig data |
| Time to first result (guest) | N/A | <45 seconds |
| MPPT suggestion click-through (guests) | N/A | >25% |
| Save-to-rig rate (logged in) | N/A | >30% |
| Share link usage | N/A | >10/week |
| Mobile completion rate | N/A | >35% |

---

## Dependencies

| Dependency | Status | Sprint |
|------------|--------|--------|
| Open-Meteo API | ✅ Available | 1 |
| Supabase products table | ✅ Live with solar_panel + mppt_charger categories | 1 |
| Saved systems / existingComponents | ✅ Live | 1 |
| Location profiles (lat/lon/tilt/azimuth) | ✅ Live | 1 |
| `useRigSolarForecast.ts` hourly engine | ✅ Built | 2 |
| `derating.ts` loss stack | ✅ Built | 2 |
| Browser geolocation API | ✅ Standard | 1 |

---

## Out of Scope (Post-MVP)

- Historical performance tracking ("How did my panels perform last month?")
- Multiple panel type comparison side-by-side
- Portable panel deployment mode vs fixed roof mode toggle with different derating
- Shadow/terrain analysis (mountain shading, building shadows)
- Battery state-of-charge integration with live monitoring
- PDF export of forecast results
- Trip mode: "I'm going to [location] next week, will my solar keep up?" (exists in `/trip-mode` already)
- Solar panel degradation tracking over years

---

## Decision Log

| Date | Decision | Rationale |
|------|----------|-----------|
| 2026-05-24 | Use Open-Meteo for current conditions (not NASA POWER) | Open-Meteo has hourly forecast including current hour, no API key needed, already integrated |
| 2026-05-24 | Guest defaults: 200Ah LiFePO4, 12V, flat roof | Most common vanlife setup; 12V is safer default than 24V for beginners |
| 2026-05-24 | MPPT matcher uses 1.15× cold Voc safety margin | Industry standard: temperature coefficient × (min_temp - 25) can raise Voc 10-20% in freezing conditions |
| 2026-05-24 | No 48V in UI, but don't block 48V rigs entirely | Warn and cap at 24V for calculation; 48V vanlife is <5% of user base |
| 2026-05-24 | 4-step flow instead of single-page form | Steps reduce cognitive load; Location → Panel → System → Conditions is natural decision sequence |
| 2026-05-24 | "Right now" as primary result, 7-day as secondary | User requirement #5: they want to know what they'd get today, not averages |

---

## Rollout Plan

| Phase | Audience | When |
|-------|----------|------|
| Internal testing | Dev team | After Sprint 2 |
| Soft launch | 10% of logged-in users | After Sprint 3 |
| Full launch | All users | After Sprint 4 + 2-day stability hold |
| Homepage promotion | All visitors | Sprint 4 + 1 week |

---

*Plan version: 1.0*  
*Created: 2026-05-24*  
*Next review: After Sprint 1 completion*