# Sprint Plan: Rig Health Completeness + Wizard Alignment

**Date:** 2026-06-24
**Scope:** Trip Readiness scoring, Season-to-Trip-Mode linking, themePaletteId DB persistence, Wizard ↔ Rig Hub alignment
**Source:** Deep review of 4 interconnected systems

---

## Executive Summary

This sprint plan covers 4 workstreams discovered during a deep code audit:

| # | Workstream | Current State | Impact |
|---|-----------|--------------|--------|
| 1 | **Trip Readiness Scoring** | Not implemented — no lens, no per-season breakdown in health check | High — missing core feature |
| 2 | **Season Autonomy → Trip Mode** | Data pipeline works (seasonalAutonomy persisted), UI never built | High — data exists but unusable |
| 3 | **themePaletteId DB Persistence** | Half-implemented — code writes but can't persist (missing from interface, schema, DB mapper) | High — silently broken, theme resets |
| 4 | **Wizard ↔ Rig Hub Alignment** | Two parallel codebases, no shared assistants, zero Watt AI in wizard | Medium — confusing UX, duplicated logic |

---

## Sprint 0 — Critical Bug Fix (1-2 hours)

### Ticket 0.1: Fix themePaletteId DB persistence

**Problem:** `LocationCopilotModal` writes `themePaletteId` to the location profile via spread operator:
```typescript
...(makeActive && switchTheme && themeSuggestion ? { themePaletteId: themeSuggestion.paletteId } : {})
```
...but the value is silently dropped because it's missing from 4 places:

1. `LocationProfile` TypeScript interface in `src/lib/systemData.ts`
2. `LocationProfileSchema` Zod schema in `src/lib/systemSchema.ts`
3. `locationProfileToRow` DB row mapper in `src/lib/systemData.ts`
4. `normalizeLocationProfile` row reader in `src/lib/systemSchema.ts`

There's also a type-assertion hack:
```typescript
const savedProfilePaletteId = (editingProfile as Record<string, unknown> | null)?.themePaletteId as string | undefined;
```

**Files to modify (4):**

| File | Change |
|------|--------|
| `src/lib/systemData.ts` — `LocationProfile` interface | Add `themePaletteId?: string \| null` field |
| `src/lib/systemData.ts` — `locationProfileToRow` | Add `theme_palette_id: profile.themePaletteId ?? null` mapping |
| `src/lib/systemSchema.ts` — `LocationProfileSchema` | Add `themePaletteId: z.string().nullable().optional()` |
| `src/lib/systemSchema.ts` — `normalizeLocationProfile` | Add `themePaletteId: loose?.themePaletteId ?? loose?.theme_palette_id ?? null` |
| `src/pages/rig-hub/components/LocationCopilotModal.tsx` | Remove type assertion hack, use typed `editingProfile?.themePaletteId` |

**Dependencies:** None — standalone fix
**Effort:** Small (1-2 hrs)
**Risk:** Low — additive field, no breaking changes

---

## Sprint 1 — Trip Readiness Foundation (3-5 hours)

### Ticket 1.1: Add tripReadinessScore to useRigReadiness

**What:** Compute a new `tripReadinessScore` in `calculateRigHubReadiness()` that evaluates per-season trip viability.

**Algorithm:**
```
For each season in locationProfile.selectedSeasons:
  1. Get trip duration from locationProfile.seasonalAutonomy[season] (fallback: autonomyDays)
  2. Get PSH from locationProfile.seasonalPsh[season] (fallback: avgSunHours / 4 evenly)
  3. Calculate daily solar yield = panelWatts × psh × 0.80 (system efficiency)
  4. Calculate daily load (from load profile, seasonalDemandMap if available)
  5. Calculate battery autonomy days = usableWh / dailyLoad
  6. Check two conditions:
     - Solar coverage: dailyYield / dailyLoad >= 0.85
     - Battery autonomy: batteryAutonomyDays >= tripDuration
  7. Season passes if BOTH conditions pass

Scoring:
  - All active seasons pass → 100
  - 3/4 → 75
  - 2/4 → 50
  - 1/4 → 25
  - 0 → 0
  - No location profile → 0
  - No loads → 0
  - No battery → 0
```

**Files to modify:**

| File | Change |
|------|--------|
| `src/hooks/useRigReadiness.ts` — `RigHubReadinessResult` | Add `tripReadinessScore: LensScore` field |
| `src/hooks/useRigReadiness.ts` — `calculateRigHubReadiness` | Add trip readiness computation after season score |
| `src/hooks/useRigReadiness.ts` — return object | Include `tripReadinessScore` |

**Edge cases to handle:**
- No `seasonalAutonomy` → fall back to `autonomyDays` for all seasons
- No `seasonalPsh` → fall back to `avgSunHours` split across seasons
- No solar panels → coverage = 0%, but autonomy might still pass
- No load profile → score = 0, show "Add loads to check trip readiness"
- Moving rig (van/truck/rv) with shade risk "None" → auto-pass light shade penalty

**Effort:** Medium (2-3 hrs)
**Dependencies:** None

### Ticket 1.2: Add Trip Readiness lens to RigHealthcheckTab

**What:** Add a 5th primary lens (Trip Readiness) to the health check UI with a season-by-season breakdown.

**UI Design:**
```
┌─────────────────────────────────────────────────┐
│ Trip Readiness                         [score]/100 │
│ ├─ Summer · Week trip   ✅ Self-sufficient       │
│ ├─ Autumn · Weekend     ✅ Self-sufficient       │
│ ├─ Winter · Weekend     ❌ Needs 300W more solar │
│ └─ Spring · Week trip   ✅ Self-sufficient       │
│                                     [3/4 seasons] │
└─────────────────────────────────────────────────┘
```

**Files to modify:**

| File | Change |
|------|--------|
| `src/pages/rig-hub/components/RigHealthcheckTab.tsx` | Add Trip Readiness as 5th primary lens (actually keep 4 primary for total but add Trip Readiness as prominent supplementary) |
| `src/pages/rig-hub/components/RigHealthcheckTab.tsx` | Add per-season viability breakdown component below the score |
| `src/hooks/useRigReadiness.ts` | Add `tripSeasonBreakdown[]` to result for detailed per-season data |

**Note:** Trip Readiness should remain supplementary (not counted in the headline score) because it depends on loads + location + components all being set — it's a "higher order" lens. But it should be PROMINENTLY displayed, not hidden in a collapsible section.

**Effort:** Medium (2-3 hrs)
**Dependencies:** Ticket 1.1

---

## Sprint 2 — Trip Mode Season Linking (3-4 hours)

### Ticket 2.1: Load active location profile in Trip Mode

**What:** Trip Mode page currently has no access to location profiles. Add location profile loading.

**Files to modify:**

| File | Change |
|------|--------|
| `src/pages/trip-mode/page.tsx` | Load `loadLocationProfilesAsync(selectedSystemId)` alongside system loading |
| `src/pages/trip-mode/page.tsx` | Extract `activeLocationProfile` from loaded profiles |
| `src/pages/trip-mode/page.tsx` | Read `seasonalAutonomy` and `selectedSeasons` from active profile |

**Effort:** Small (1 hr)
**Dependencies:** None

### Ticket 2.2: Add Season Selector UI to Trip Mode

**What:** Add a "Season Overview" card row that shows Summer/Autumn/Winter/Spring with their configured autonomy durations. Clicking a season auto-sets trip duration and representative month.

**UI Design:**
```
┌──────────────────────────────────────────────────┐
│ Season Overview                                    │
│ ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐│
│ │ ☀️ Summer │ │ 🍂 Autumn │ │ ❄️ Winter │ │ 🌸 Spring ││
│ │  Week    │ │  Weekend │ │  Weekend │ │  Week    ││
│ │  7 days  │ │  2 days  │ │  2 days  │ │  7 days  ││
│ │ [Selected]│ │          │ │          │ │          ││
│ └──────────┘ └──────────┘ └──────────┘ └──────────┘│
└──────────────────────────────────────────────────┘
```

**Behavior:**
- Clicking Summer → sets `tripDays = 7`, `month = 1` (Jan for SH, Jul for NH)
- Clicking Autumn → sets `tripDays = 2`, `month = 4` (Apr for SH, Oct for NH)
- Clicking Winter → sets `tripDays = 2`, `month = 7` (Jul for SH, Jan for NH)
- Clicking Spring → sets `tripDays = 7`, `month = 10` (Oct for SH, Apr for NH)
- Seasons not in `selectedSeasons` appear greyed out with "Not selected"
- User can still manually adjust the duration slider after clicking a season
- Hemisphere detection: SH if country = AU/NZ/ZA, else NH

**Files to modify/create:**

| File | Change |
|------|--------|
| `src/pages/trip-mode/components/SeasonSelector.tsx` | NEW — season card row component |
| `src/pages/trip-mode/page.tsx` | Import and render SeasonSelector above the month picker |

**Effort:** Medium (2-3 hrs)
**Dependencies:** Ticket 2.1

### Ticket 2.3: Auto-calculate on season click

**What:** When a season card is clicked, auto-trigger the trip calculation with the newly set duration and month.

**Files to modify:**

| File | Change |
|------|--------|
| `src/pages/trip-mode/page.tsx` | After season click sets tripDays + month, auto-call `handleCalculate()` |

**Effort:** Small (0.5 hr)
**Dependencies:** Ticket 2.2

---

## Sprint 3 — Wizard Alignment (Part 1: Quick Wins) (4-6 hours)

### Ticket 3.1: Add Watt AI button to WizardShell

**What:** The `WizardShell` already has a `WizardHelpTab`. Add an "Ask Watt" companion button next to it with contextual prefill for each step.

**Current state:** Zero Watt integration in any wizard component. `grep` for `useWatt|openWatt|askWatt` in `src/components/feature/wizard/` returns nothing.

**Files to modify:**

| File | Change |
|------|--------|
| `src/components/feature/wizard/WizardShell.tsx` | Import `useWatt`, add floating "Ask Watt" button |
| `src/components/feature/wizard/WizardLocationStep.tsx` | Add contextual prefill: "I'm choosing [region]. What battery size works here?" |
| `src/components/feature/wizard/WizardComponentStep.tsx` | Add contextual prefill: "I have [inventory summary]. Am I missing anything?" |
| `src/components/feature/wizard/WhatsPluggedInLoadsStep.tsx` | Add contextual prefill: "Here are my loads [summary]. Are they realistic for [region]?" |

**Contextual prefill per step:**

| Step | Prefill |
|------|---------|
| Location | "I'm setting up for [region name]. What battery and solar size typically works here?" |
| Components | "My rig has [X Ah battery, Y W solar]. Are there any compatibility issues I should know about?" |
| Loads | "Here's my daily load plan: [summary]. Is this realistic for [region] in [season]?" |
| Outcome | "What should I prioritise upgrading first?" |

**Effort:** Medium (2-3 hrs)
**Dependencies:** None

### Ticket 3.2: Add SmartDefaults integration to wizard loads step

**What:** `SmartDefaults` is used in Rig Hub's load planner but not in the wizard. The wizard's `WhatsPluggedInLoadsStep` builds its own local defaults. Switch to the shared SmartDefaults.

**Files to modify:**

| File | Change |
|------|--------|
| `src/components/feature/wizard/WhatsPluggedInLoadsStep.tsx` | Import and use `SmartDefaults` component instead of local defaults |
| `src/components/feature/wizard/WhatsPluggedInLoadsStep.tsx` | Remove local appliance presets that duplicate SmartDefaults |

**Effort:** Medium (2-3 hrs)
**Dependencies:** None

---

## Sprint 4 — Wizard Alignment (Part 2: Unification) (8-12 hours)

### Ticket 4.1: Unify location setup — share logic between WizardLocationStep and LocationCopilotModal

**What:** These two components do essentially the same thing (set up a location with seasons, sun hours, shade risk) but with completely different UIs and separate code paths.

**Current state:**
- `WizardLocationStep` — region-picker grid with climate zone cards, embedded in wizard flow
- `LocationCopilotModal` — multi-step modal wizard (seasons → solar context → theme), used in rig hub
- No code shared between them

**Strategy (non-breaking):**
1. Extract shared location profile creation logic into a hook: `useLocationProfileBuilder`
2. Keep both UIs intact (different contexts need different UX)
3. Share: validation, defaults, save logic, theme suggestion logic

**Files to create/modify:**

| File | Change |
|------|--------|
| `src/hooks/useLocationProfileBuilder.ts` | NEW — shared location profile creation + save logic |
| `src/components/feature/wizard/WizardLocationStep.tsx` | Use `useLocationProfileBuilder` for save logic |
| `src/pages/rig-hub/components/LocationCopilotModal.tsx` | Use `useLocationProfileBuilder` for save logic |
| `src/pages/rig-hub/components/SeasonCopilotModal.tsx` | Use `useLocationProfileBuilder` for seasonalAutonomy persistence |

**Effort:** Large (4-6 hrs)
**Dependencies:** Sprint 3

### Ticket 4.2: Add Health Check Preview to wizard outcome step

**What:** Show a mini health score card in the wizard's outcome step using the same `useRigReadiness` hook that the Rig Hub Health Check tab uses.

**UI Design:**
```
┌─────────────────────────────────────────┐
│ 🔬 Rig Health Preview                    │
│                                          │
│  [score ring]  78/100  Nearly Ready     │
│                                          │
│  Rig 85 · Components 72 · Location 90   │
│                                          │
│  ┌──────────────────────────────────┐   │
│  │ ⚠️ No DC-DC charger configured    │   │
│  │ ⚠️ Panel tilt still at default    │   │
│  └──────────────────────────────────┘   │
│                                          │
│  Save your rig to get detailed fix      │
│  recommendations in Rig Hub.            │
└─────────────────────────────────────────┘
```

**Files to modify:**

| File | Change |
|------|--------|
| `src/components/feature/wizard/WizardOutcomeStep.tsx` | Import `useRigReadiness`, render mini health score card |
| `src/hooks/useRigReadiness.ts` | (no changes — already supports the needed overload) |

**Effort:** Medium (3-4 hrs)
**Dependencies:** Sprint 3 (needs Watt button for "Ask Watt how to fix")

### Ticket 4.3: Add SmartFixPanel to wizard outcome

**What:** When the health check preview finds issues, offer a `SmartFixPanel` showing contextual fix suggestions — same component used in Rig Hub.

**Files to modify:**

| File | Change |
|------|--------|
| `src/components/feature/wizard/WizardOutcomeStep.tsx` | Render `SmartFixPanel` with gaps from readiness result |

**Effort:** Small (1-2 hrs)
**Dependencies:** Ticket 4.2

---

## Dependency Graph

```
Sprint 0 (Critical Fix)
  └─ Ticket 0.1: themePaletteId DB persistence
       │
       ▼
Sprint 1 (Trip Readiness)
  ├─ Ticket 1.1: tripReadinessScore (no deps)
  └─ Ticket 1.2: Trip Readiness lens (depends on 1.1)
       │
       ▼
Sprint 2 (Trip Mode Linking)
  ├─ Ticket 2.1: Load location profile (no deps)
  ├─ Ticket 2.2: Season selector UI (depends on 2.1)
  └─ Ticket 2.3: Auto-calculate (depends on 2.2)

Sprint 3 (Wizard Quick Wins) — can run parallel to Sprint 1+2
  ├─ Ticket 3.1: Watt AI button (no deps)
  └─ Ticket 3.2: SmartDefaults (no deps)

Sprint 4 (Wizard Unification) — depends on Sprint 3
  ├─ Ticket 4.1: Unify location setup (depends on Sprint 3)
  ├─ Ticket 4.2: Health check preview (depends on Sprint 3 + Ticket 1.1)
  └─ Ticket 4.3: SmartFixPanel in wizard (depends on 4.2)
```

---

## Risk Assessment

| Risk | Severity | Mitigation |
|------|----------|-----------|
| Trip readiness scoring may surface alarming scores for incomplete rigs | Medium | Show as "supplementary" lens, not in headline score |
| Season selector in Trip Mode adds complexity to already-busy page | Low | Keep it compact — a 4-card row above the month picker |
| Wizard unification (Ticket 4.1) touches core wizard logic | High | Extract shared logic into a hook FIRST, then refactor callers |
| Watt button may feel redundant next to existing Help tab | Low | Differentiate: Help = static docs, Watt = contextual AI |
| DB migration for theme_palette_id column | Low | Location profiles use JSONB — no schema migration needed, just code changes |

---

## Total Effort Estimate

| Sprint | Hours | Can Run Parallel With |
|--------|-------|----------------------|
| Sprint 0 | 1-2 | Everything (standalone) |
| Sprint 1 | 4-6 | Sprint 3 |
| Sprint 2 | 3-4 | Sprint 3 |
| Sprint 3 | 4-6 | Sprint 1 + 2 |
| Sprint 4 | 8-12 | Nothing (depends on 1+3) |
| **Total** | **20-30 hours** | |

---

## Recommended Order of Execution

1. **Sprint 0 first** — The theme bug is a user-facing regression. Fix it immediately.
2. **Sprint 1 + Sprint 3 in parallel** — Trip Readiness and Wizard quick wins are independent
3. **Sprint 2** — Builds on Sprint 1's trip readiness data
4. **Sprint 4** — The big unification; schedule when you have a clear block of time

---

*End of sprint plan.*