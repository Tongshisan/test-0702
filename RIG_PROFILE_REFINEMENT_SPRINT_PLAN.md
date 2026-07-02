# Rig Profile Tab Refinement — Sprint Plan

**Sprint ID:** `SPRINT-30-RIG-PROFILE-REFINEMENT`  
**Date:** 2026-06-01  
**Status:** Planning  
**Priority:** High — directly reduces dashboard crashes and improves UX clarity

---

## 1. Problem Statement

The Rig tab (`/rigs/:id?tab=rig`) has become a cluttered dashboard of cards that duplicate information already shown in the Overview tab, the page header, and the sidebar. It contains:

- **3 cards** (Rig Profile, Vehicle & Identity, Charging Sources) with completion rings and progress bars
- **2 full-screen modals** (VehicleIdentityModal, ChargingSourcesModal) that repeat the same data
- **Hardcoded hex colors** scattered across card components, bypassing the CSS variable system
- **A sidebar** that duplicates the rig name, type, and voltage already shown in the header and Overview tab

The user has also identified that the alternator is a **vehicle-native property** (calculated from make/model/trim) and belongs in the Rig Profile, not the Components tab.

---

## 2. Goals

1. **Transform the Rig tab into a clean "Rig Profile" inline form** — no cards, no modals, no completion rings
2. **Eliminate all information duplication** between the sidebar, Overview tab, and Rig tab
3. **Remove or repurpose the sidebar** so it doesn't duplicate header info
4. **Fix all hardcoded colors** in the identity card components to use the `P` CSS variable system
5. **Keep alternator in Rig Profile** as a vehicle-native property with auto-populated defaults
6. **Move solar array configuration** exclusively to the Components tab (remove from Rig tab)
7. **Delete the ChargingSourcesModal and VehicleIdentityModal** — everything becomes inline

---

## 3. New Information Architecture

### 3.1 Tab Responsibilities

| Tab | Purpose | What It Shows |
|-----|---------|---------------|
| **Overview** | Command center | Metric dials, issues, energy flow, maintenance, setup progress, Ask Watt |
| **Rig Profile** | "What is this vehicle?" | Photo, name, type, voltage, make/model/year/trim, factory profile, usage context, alternator/shore toggles |
| **Components** | "What did I add?" | Battery, solar panels, MPPT, inverter, DC-DC, shore, distribution, monitoring, safety |
| **Loads** | "What do I run?" | Load profile, daily breakdown, hourly planner |
| **Location** | "Where do I camp?" | Locations, solar forecast, seasonal data |
| **Live Data** | "What's happening now?" | Monitoring, SOC, tanks, temperatures |
| **Maintenance** | "When do I service?" | Schedule, reminders, costs, warranties |
| **Photos** | "What does it look like?" | Build photo gallery |

### 3.2 Rig Profile Form Layout

```
┌─────────────────────────────────────────────────────────────┐
│  [Photo]  Rig Name                    Type: Van ▼           │
│  "The Desert Fox"                 Voltage: 12V ▼          │
│                                                             │
│  ── Vehicle Identity ───────────────────────────────────────│
│  Make:     [Toyota    ]  Model: [HiLux    ]  Year: [2021]   │
│  Trim:     [SR5 4x4 LWB ▼]                                 │
│  ┌─────────────────────────────────────────────────────────┐│
│  │ Factory profile: 5.3m long · 2.0m high · 2.0m wide       ││
│  │ 130A alternator (smart) · 8.2m² roof · 3210kg payload    ││
│  └─────────────────────────────────────────────────────────┘│
│                                                             │
│  ── Usage Context ──────────────────────────────────────────│
│  Build status:  [Planning] [Building] [Built ●]            │
│  Primary use:  [Weekend] [Full-time] [Touring] [Work]     │
│  Autonomy target:  [2] days                                  │
│                                                             │
│  ── Charging Sources (vehicle-native) ─────────────────────│
│  [✓] Alternator   130A smart   [Override ▼]              │
│  [ ] Shore power   —           [Configure ▼]             │
│  [i] Solar arrays are managed in the Components tab →      │
│                                                             │
│  [ Save changes ]                                          │
└─────────────────────────────────────────────────────────────┘
```

**Key interaction principles:**
- All fields are inline-editable. No "Edit" buttons, no modals.
- Make/Model/Year cascade clears downstream fields (existing behavior, preserved).
- Trim selection triggers factory profile auto-population (dimensions, alternator, weight).
- Alternator is pre-filled from vehicle database but user can override amps and type.
- Shore power is a simple toggle + amp selector.
- Solar arrays are explicitly **not editable here** — a link chip takes the user to Components tab.

### 3.3 Sidebar Redesign

**Current sidebar (broken):**
- Health score (duplicate of Overview tab)
- Rig context box (name + type + voltage — duplicates header)
- Quick actions (generic, not contextual)

**New sidebar (per tab):**

| Tab | Sidebar Content |
|-----|-----------------|
| **Overview** | Health score sparkline + 3 quick actions (Share, Watt Architect, All Rigs) |
| **Rig Profile** | **No sidebar** — the form is the entire focus. Extra width improves the form. |
| **Components** | Quick-add shortcuts by category ("Add battery", "Add solar", etc.) |
| **Loads** | Load summary (total Wh, device count) + quick add button |
| **Location** | Saved locations mini-list + "Add location" button |
| **Live Data** | Monitoring connection status + last reading timestamp |
| **Maintenance** | Upcoming items (next 3) + "Add reminder" button |
| **Photos** | Upload button + photo count |

---

## 4. Component Cleanup Plan

### 4.1 Components to Delete

| Component | Reason |
|-----------|--------|
| `VehicleIdentityModal` | Everything becomes inline in the form |
| `ChargingSourcesModal` | Solar → Components tab; alternator/shore → inline toggles |
| `ProfileCard` | Photo + dimensions merge into form; rig code → share section |
| `PowerCoreCard` | Voltage/battery/inverter already in Components tab and Overview |
| `SolarCard` | Panels are Components tab; tilt/direction are Location tab |
| `RigIdentityCard` | No cards needed — just a form |
| `RigPreviewHero` | Redundant with RigPulseHero on Overview tab |
| `RigIdentityHeader` | Redundant with page header |

### 4.2 Components to Keep (Simplified)

| Component | New Role |
|-----------|----------|
| `VehicleIdentityCard` | Inline form fields (make, model, year, trim, build status, primary use) — merge into `RigProfileForm` |
| `ChargingCard` | Inline alternator toggle + shore toggle only — merge into `RigProfileForm` |
| `RigIdentityPhotoUploader` | Hero photo element at top of form |
| `RigIdentityTab` | Becomes the single form container `RigProfileForm` |
| `InlineInput` | Reused for all text fields in the form |
| `PillSelector` | Reused for build status, primary use |
| `RigHubSidebar` | Rebuilt to be tab-contextual |

### 4.3 Components to Modify

| Component | Changes |
|-----------|---------|
| `RigHubSidebar` | Remove "Rig Context" box. Make content switch based on active tab. |
| `RigIdentityTab` | Complete rewrite — single inline form, no cards, no modals. |
| `ChargingCard` | Remove solar array configuration. Keep alternator + shore only. |
| `RigPulseHero` | Remove duplicated rig name/type badges (already in header). |

---

## 5. Color System Fix

### 5.1 Hardcoded Colors to Replace

The `P` object in `constants.ts` is correct. The following hardcoded values in card components must be replaced:

| File | Hardcoded Value | Replace With |
|------|-----------------|--------------|
| `ChargingCard.tsx` | `rgba(245,158,11,0.10)` | `P.aLight` or `P.aSoft` |
| `ChargingCard.tsx` | `#f59e0b` | `P.a` or `var(--color-build)` |
| `ChargingCard.tsx` | `#22c55e` | `P.ok` or `var(--color-success)` |
| `ChargingCard.tsx` | `#dc2626` | `P.critical` or `var(--color-danger)` |
| `ChargingCard.tsx` | `#d97706` | `P.a` or `var(--color-warning)` |
| `ChargingCard.tsx` | `#15803d` | `P.ok` or `var(--color-success)` |
| `ChargingCard.tsx` | `#a0b0a4` | `P.inkFaint` or `var(--color-ink-faint)` |
| `SolarCard.tsx` | `rgba(245,158,11,0.10)` | `P.aLight` |
| `SolarCard.tsx` | `#f59e0b` | `P.a` |
| `RigIdentityTab.tsx` | `rgba(245,158,11,0.10)` | `P.aLight` |
| `RigIdentityTab.tsx` | `#f59e0b` | `P.a` |
| `RigIdentityTab.tsx` | `#dc2626` | `P.critical` |
| `RigIdentityTab.tsx` | `#d97706` | `P.a` |

### 5.2 Rule Going Forward

All identity components must use the `P` palette object. No raw hex. No raw rgba. The `P` object should be extended if new semantic colors are needed.

---

## 6. Sidebar Right-Panel Rebuild

### 6.1 Overview Tab Sidebar

```
┌─────────────────────────┐
│  Health:  87 · A        │
│  [mini sparkline]       │
├─────────────────────────┤
│  Quick Actions          │
│  → Share rig            │
│  → Watt Architect       │
│  → Back to all rigs     │
└─────────────────────────┘
```

### 6.2 Rig Profile Tab Sidebar

**Option A (recommended): Remove entirely.**

The form gets the full width. No competing signals. The user is here to edit their profile — give them the space.

**Option B (if sidebar must stay):**

```
┌─────────────────────────┐
│  Share your rig         │
│  [RigCode component]    │
├─────────────────────────┤
│  → Back to Overview     │
└─────────────────────────┘
```

### 6.3 Other Tabs

See section 3.3 for per-tab sidebar content.

---

## 7. File Structure After Changes

```
src/pages/rig-hub/
├── page.tsx                          # (unchanged — tab router)
├── components/
│   ├── RigHubSidebar.tsx             # (rewritten — tab-contextual)
│   ├── RigDashboardTab.tsx           # (unchanged)
│   ├── RigProfileForm.tsx            # (new — replaces RigIdentityTab + all cards)
│   ├── RigProfileForm/
│   │   ├── VehicleSection.tsx        # (new — make/model/year/trim/factory-profile)
│   │   ├── UsageSection.tsx          # (new — build status, primary use, autonomy)
│   │   ├── ChargingSection.tsx       # (new — alternator + shore toggles)
│   │   └── PhotoHero.tsx             # (new — extracted from RigIdentityPhotoUploader)
│   ├── RigIdentityTab.tsx            # (delete — replaced by RigProfileForm)
│   └── ...
├── identity/                         # (delete entire directory)
│   ├── RigIdentityCard.tsx           # (delete)
│   ├── cards/
│   │   ├── ProfileCard.tsx           # (delete)
│   │   ├── VehicleIdentityCard.tsx   # (delete — logic merged into RigProfileForm)
│   │   ├── ChargingCard.tsx          # (delete — logic merged into RigProfileForm)
│   │   ├── PowerCoreCard.tsx         # (delete)
│   │   └── SolarCard.tsx             # (delete)
│   ├── modals/
│   │   ├── VehicleIdentityModal.tsx  # (delete)
│   │   └── ChargingSourcesModal.tsx  # (delete)
│   └── primitives/
│       ├── InlineInput.tsx           # (keep — move to RigProfileForm/)
│       ├── PillSelector.tsx          # (keep — move to RigProfileForm/)
│       ├── TiltSelector.tsx          # (delete — unused in new form)
│       ├── DirectionPicker.tsx       # (delete — unused in new form)
│       └── CompassDial.tsx           # (delete — unused)
```

---

## 8. Acceptance Criteria

- [ ] Rig Profile tab shows a single inline form with no cards, no completion rings, no modals
- [ ] Photo uploader is the hero element at the top of the form
- [ ] Vehicle identity section (make/model/year/trim) is inline-editable with cascade clearing
- [ ] Factory profile panel auto-populates when trim is selected and shows dimensions + alternator
- [ ] Alternator is shown as a vehicle-native toggle with editable amps/type
- [ ] Shore power is a simple toggle with amp selector
- [ ] Solar arrays are explicitly referenced but link to Components tab (not editable here)
- [ ] No hardcoded hex colors remain in any identity component
- [ ] Sidebar "Rig Context" box is removed
- [ ] Sidebar on Rig Profile tab is either removed or reduced to sharing only
- [ ] Sidebar on Overview tab shows only health + 3 quick actions
- [ ] VehicleIdentityModal and ChargingSourcesModal are deleted
- [ ] Build passes with zero errors
- [ ] No regression on Overview tab, Components tab, or other tabs

---

## 9. Risks & Mitigations

| Risk | Mitigation |
|------|------------|
| Users accustomed to card/modal pattern | Add a brief tooltip on first visit: "Edit your profile directly — no more modals" |
| Deleting SolarCard removes tilt/direction from Rig tab | These are in Location tab already — verify they're accessible there |
| Deleting PowerCoreCard removes voltage selector from Rig tab | Voltage selector is in Components tab and wizard — sufficient coverage |
| Sidebar removal on Rig Profile tab feels empty | The form width increases from ~640px to ~900px — more comfortable for forms |

---

## 10. Sequence of Work

1. **Phase 1: Color cleanup** (1 hour) — Replace all hardcoded hex in identity cards with `P` vars
2. **Phase 2: Sidebar removal** (2 hours) — Remove Rig Context box, make sidebar tab-contextual
3. **Phase 3: Build `RigProfileForm`** (6 hours) — Create new form component with all sections
4. **Phase 4: Delete old components** (2 hours) — Remove cards, modals, and old tab
5. **Phase 5: Wire up** (2 hours) — Replace `RigIdentityTab` with `RigProfileForm` in `page.tsx`
6. **Phase 6: Test** (2 hours) — Verify all tabs, no regressions, build clean

**Estimated total:** 15 hours

---

## 11. Related Work

- The `hasMppt` crash fix (completed in previous session) should be verified still works after component deletion
- The `RigDashboardTab` Overview tab should remain untouched — it already works well
- The `Components` tab (`RigComponentsTab`) will receive the solar array config that used to be in the Rig tab

---

*Plan written by: UX review session*  
*Date: 2026-06-01*