# Solar Derating Accuracy — Complete Build Plan

**Date:** 2026-06-04
**Scope:** Rig Hub → Overview tab (SeasonalEnergyBalance, SolarRealityCard, LoadCompositionCard, TripReadinessCard) + derating engine (`src/lib/derating.ts`)

---

## Part 0: Three-Point Review

### 0.1 Bypass Diodes (Renogy ShadowFlux)
**Verdict: Confirmed missing.** The shade model in `computeArrayDerating` applies a flat percentage loss regardless of panel type. Real-world behavior: a half-cut panel with 6 bypass diodes loses only ~16% per shade line; a standard panel with 3 diodes loses ~33%. The `marineRules.ts` module already documents this distinction (lines 166-174), but `derating.ts` ignores it entirely. The product database (`solarProducts.ts`) has no `bypassDiodeCount` field either. This needs to be added.

### 0.2 Battery Charge Acceptance Rate (Lithium)
**Verdict: Bug confirmed.** `computeArrayDerating` hardcodes `batteryChargeLossPct = 5` with the note "LiFePO4 round-trip." But the project's own `solarPhysics.ts` defines LiFePO4 charge efficiency as 99% (1% loss). The `derating.ts` wizard path also correctly uses 99% Coulombic efficiency. The array-level derating has a stale 5% value that contradicts the rest of the codebase. This is a straightforward number fix: 5% → 1% for LiFePO4.

### 0.3 Module Mismatch in Parallel Strings
**Verdict: User is correct, remove from edge cases.** The `SolarArrayConfigPanel` already lets users configure series/parallel counts. The `computeArrayDerating` function accepts `seriesCount`/`parallelCount`/`voc`/`vmp`/`isc`/`imp` per array. The `solarPhysics.ts` engine has a `mismatchLoss` parameter that defaults to 0 for the daily yield path. Module mismatch was listed in my previous analysis as a "missing edge case" — it's actually already handled structurally by the panel config. The "Fixed uncertainty 4%" line item labeled "Mismatch, degradation buffer" double-counts this.

---

## Part 1: Derating Chain Corrections (src/lib/derating.ts)

### Fix 1: Battery charge loss — LiFePO4 → 1%
**File:** `src/lib/derating.ts`, line ~1056
**Change:** `const batteryChargeLossPct = 5` → `const batteryChargeLossPct = 1`
**Reason:** LiFePO4 Coulombic efficiency is 99%. The 5% was a legacy value for lead-acid round-trip (charge + discharge). For solar capture into lithium, only charging matters, and that's ~1%.

### Fix 2: Remove inverter from panel derating chain
**File:** `src/lib/derating.ts`, `computeArrayDerating`
**Change:** Split the loss breakdown into two distinct chains:
- **Panel capture chain** (DC side): tilt, azimuth, shade, temp, soiling, age, fixed floor, MPPT, cable — this determines how much DC power reaches the battery
- **Consumption chain** (AC side): inverter efficiency — this applies when AC loads draw from battery, NOT when panels charge the battery

**Impact on UI:** The "Realistic kWh" shown in SolarRealityCard should be the *DC capture* value (what reaches the battery). The inverter loss should be shown as a separate note: "If running AC loads, subtract another X% for inverter."

### Fix 3: Fixed uncertainty — reduce and relabel
**File:** `src/lib/derating.ts`, `FIXED_FLOOR_BUFFER_PERCENT`
**Change:** 4% → 2%
**New label:** "Minor losses (connectors, terminals, aging margin)"
**Remove from label:** "Mismatch, degradation buffer" — mismatch is handled by config, degradation is handled by panel age
**Reason:** The 4% line item currently covers three things:
- MPPT conversion losses (~2%) — already a separate line item at 2%
- Wiring resistance (~1%) — already a separate line item via cableLoss
- Panel degradation buffer — already handled by panelAge

With MPPT and cable already separate, the remaining 4% buffer has no justification. A 2% buffer for connector resistance, terminal oxidation, and unspecified micro-losses is defensible.

### Fix 4: Bypass diode-aware shade model
**File:** `src/lib/derating.ts` + `src/mocks/solarProducts.ts`
**New field:** `bypassDiodes` (number) on the array config and product data
**Logic:** When `bypassDiodes >= 6` (half-cut), shade loss multiplier = 0.5 (half the shade penalty because bypass diodes isolate only half the affected area)
**Implementation:**
```
const bypassMultiplier = (array.bypassDiodes ?? 3) >= 6 ? 0.5 : 1.0;
const effectiveShadeLoss = Math.round(shadeLoss * bypassMultiplier);
```
**Product data:** Add `bypassDiodes: 6` to Renogy ShadowFlux and other half-cut panels in `src/mocks/solarProducts.ts`.

### Fix 5: Seasonally-aware derating output
**File:** `src/lib/derating.ts`, `computeArrayDerating`
**Change:** Instead of computing a single `instantPeakW` and `realisticKwh` for the "year-round" scenario, compute them per season (summer/winter/year-round) and expose all three. The current code already computes `seasonalRealisticKwh` but returns `realisticKwh` as a single value. The SolarRealityCard should show the value for the currently selected season.

---

## Part 2: SeasonalOverview Fixes

### Fix 6: SeasonalEnergyBalance — use season-specific demand
**File:** `src/pages/rig-hub/components/dashboard/SeasonalEnergyBalance.tsx`
**Current behavior:** DEMAND number is frozen — shows the same Wh regardless of which season tab is selected.
**Change:** Read the per-season demand from the loads data. The Loads page has per-season totals. Pass them into the card and switch the displayed value when the user changes the season selector.

### Fix 7: LoadCompositionCard — use season-specific load profile
**File:** `src/pages/rig-hub/components/dashboard/LoadCompositionCard.tsx`
**Current behavior:** Shows the default ("Year-round") load composition regardless of season.
**Change:** Accept a `season` prop and filter/display loads active in that season. If a load is only active in winter (e.g., diesel heater), it should appear in winter but not summer.

### Fix 8: SolarRealityCard — show array name in tab
**File:** `src/pages/rig-hub/components/dashboard/SolarRealityCard.tsx`
**Change:** If an array has a custom name (e.g., "Roof Fixed"), use that as the tab label. Fall back to the product model name if no custom name exists.

---

## Part 3: Product Database Enrichment

### Fix 9: Add bypass diode count to solar products
**File:** `src/mocks/solarProducts.ts`
**Add field:** `bypassDiodes?: number`
**Data:** Populate for all solar panels:
- Renogy ShadowFlux 200W: `bypassDiodes: 6` (half-cut)
- Renogy 100W standard: `bypassDiodes: 3`
- Other panels: fill in based on product specs

### Fix 10: Add bypass diode field to array config schema
**File:** `src/pages/rig-hub/components/RigComponentsTab.tsx` (types)
**Add:** `bypassDiodes?: number` to the solar array type
**Pass-through:** SolarArrayConfigPanel → computeArrayDerating

---

## Part 4: Corrected Loss Chain Reference

After all fixes, the derating cascade looks like this:

```
NAME PLATE (1000W)
│
├── Tilt deviation        → depends on angle vs optimal for latitude + season
├── Azimuth               → 0% for mobile/flat; penalty for fixed non-optimal
├── Shade                 → scaled by bypass diode count (6+ diodes = half penalty)
├── Temperature           → tech-specific coefficient, seasonal heat rise
├── Soiling               → profile-based (clean/average/dusty/coastal)
├── Panel age             → 0-15%
├── Fixed margin          → 2% (connectors, terminals, unspecified)
│
= DC PANEL OUTPUT (capture chain)
│
├── MPPT conversion       → 2%
├── Cable voltage drop    → calculated from actual cable run
├── Battery charge eff.   → 1% for LiFePO4
│
= DC TO BATTERY (what actually charges)
│
└── Inverter overhead     → 5-10% — ONLY applied when computing AC load draw
   └── NOT part of solar capture — this is consumption-side
```

**Summer realistic expectation for 600W system in Australia:**
- Tilt: 3-8% loss (flat roof vs 35° optimal)
- Temp: ~5% loss (panel ~50°C with TOPCon, 0.31%/°C)
- Dust: 6% (average)
- MPPT + cable + battery: 3-4%
- **Expected retention: ~78-83%** → ~470-500W from 600W nameplate

This matches real-world experience — 445W was too pessimistic.

---

## Part 5: Implementation Order (Phases)

### Phase A: Core Number Fixes (10 min)
1. Fix batteryChargeLossPct: 5% → 1%
2. Reduce FIXED_FLOOR_BUFFER_PERCENT: 4% → 2%
3. Update breakdown labels to match

### Phase B: Inverter Separation (15 min)
4. Separate inverter loss from panel capture chain
5. Show inverter loss as consumption-side note in SolarRealityCard
6. Update breakdown array to reflect two separate chains

### Phase C: Bypass Diode Model (20 min)
7. Add `bypassDiodes` to product mocks
8. Add shade multiplier based on diode count in `computeArrayDerating`
9. Expose `bypassDiodes` in SolarArrayConfigPanel

### Phase D: Seasonal Demand Wiring (20 min)
10. Pass per-season demand into SeasonalEnergyBalance
11. Wire LoadCompositionCard to seasonal load data
12. Show array names in SolarRealityCard tabs

### Phase E: Validation (10 min)
13. Smoke test: verify summer 600W → ~480W (not 445W)
14. Verify winter numbers still look reasonable
15. Verify seasonal switching updates demand + composition
16. Verify array names appear in tabs

---

## Files Touched

| File | Changes |
|------|---------|
| `src/lib/derating.ts` | F1-F5: Battery charge %, fixed floor, bypass diode model, inverter separation, per-season output |
| `src/mocks/solarProducts.ts` | F9: Add `bypassDiodes` field |
| `src/pages/rig-hub/components/dashboard/SeasonalEnergyBalance.tsx` | F6: Season-specific demand |
| `src/pages/rig-hub/components/dashboard/LoadCompositionCard.tsx` | F7: Season-specific loads |
| `src/pages/rig-hub/components/dashboard/SolarRealityCard.tsx` | F8: Array names in tabs |
| `src/pages/rig-hub/components/RigComponentsTab.tsx` | F10: Type updates for bypassDiodes |
| `src/components/feature/wizard/wiring/SolarArrayConfigPanel.tsx` | F8: Pass array name to card |
| `src/pages/rig-hub/components/dashboard/SolarRealityCard.tsx` | F1-F5: Update breakdown display |

---

## Rollback Safety
All changes are in the `src/lib/derating.ts` function `computeArrayDerating` and dashboard card components. No database schema changes. No Supabase edge functions affected. Safe to roll back by reverting file changes.