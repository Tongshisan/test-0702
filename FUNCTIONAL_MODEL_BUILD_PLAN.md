# Functional Model Migration — 5-Category Wizard Build Plan

## Edge Case Ranking: "Will Definitely Happen in First 100 Uses"

### Tier 1: Will Happen (High Probability — Address in Phase 1)
| Rank | Edge Case | Why It Happens | Mitigation |
|------|-----------|----------------|------------|
| 1 | **The "Two Of The Same" Problem** | User has two identical MPPTs (roof + portable) or two identical batteries | Distinguish by **instance** with user labels, not just product model. Allow same model multiple times with names like "Roof MPPT" vs "Portable MPPT". |
| 2 | **Solar Panels With Built-In Controllers** | Portable solar blankets/kits have integrated MPPT or PWM | Add a **sub-flag** on solar array entry: *"This solar source has integrated charging control"*. If true, suppress orphan-panel warning. |
| 3 | **Multiple Inverters Serving Different Loads** | MultiPlus for general AC + small PSW for CPAP/medical | Add **inverter-to-load mapping** in load planning. Show which inverter powers which loads in the wiring diagram. |
| 4 | **The "What If I Say No?" Problem** | User adds MultiPlus in Charging, later declines to include it in Inverting | Show **soft warning** in outcome: *"You have AC loads but no inverter configured"*. Allow them to fix it without blocking. |
| 5 | **DC-Only Rig** | 12V fridge, lights, USB — no AC loads at all | **Hide or ghost the Inverting node** in diagram. Show *"No AC loads configured — DC-only system"* as a badge of honour, not a gap. |
| 6 | **All-In-One With External Expansion** | EcoFlow Delta + extra rigid panels on roof feeding external MPPT | Treat as **hybrid topology**: all-in-one is the central battery hub, external Solar + Charging feed into it. Diagram shows EcoFlow as a node with external inputs. |
| 7 | **The Missing Monitoring Category** | SmartShunt, BMV, Cerbo GX — users expect to find these | Keep **Monitoring** as 6th category (already exists). Make it clear these are "watchers, not doers". |
| 8 | **Future Upgrade Paths** | User starts with EcoFlow, later adds MultiPlus + external lithium | Allow **graceful transition**: convert all-in-one from "central node" to "one of several components". Preserve history. |

### Tier 2: Will Happen Eventually (Medium Probability — Address in Phase 2)
| Rank | Edge Case | Why It Happens | Mitigation |
|------|-----------|----------------|------------|
| 9 | **Solar Charge Controllers With Load Terminals** | Cheap PWMs power DC loads directly via load output | Add **side branch** in diagram: Controller → DC Loads. Track load terminals as a separate output path. |
| 10 | **Battery vs. BMS as Separate Devices** | External BMS units (REC, Orion) bought separately from battery | Add **BMS** as a sub-type under Monitoring, or allow battery entry to reference external BMS. |
| 11 | **The "I Don't Know What I Have" Problem** | Factory-installed systems, user doesn't know MPPT model | Already handled by prebuilt flow. Add **"Factory fitted — I don't know specifics"** path that creates generic placeholders. |
| 12 | **Generator as Charging Source** | Honda eu2200i or similar feeding AC charger | Add **Generator** as a conceptual charging source in Charging category. User thinks *"I have a generator"*, not *"I have a charger"*. |
| 13 | **Shore Power as a Conceptual Source** | User plugs into 240V at campground | Already partially handled by shorePower. Make shore power a **first-class Charging source**, not just an inlet. |
| 14 | **Alternator/VSR as a Charging Source** | VSR or battery isolator charges from starter battery | Add **"Vehicle charging"** as a soft sub-filter in Charging. User thinks *"my car charges my house battery"*. |

### Tier 3: Rare or Out of Scope (Low Probability — Document, Don't Build Yet)
| Rank | Edge Case | Rarity | Decision |
|------|-----------|--------|----------|
| 15 | **DC-DC Converters That Aren't Chargers** | 24V→12V step-down for legacy devices | Niche. Treat as invisible infrastructure for now. |
| 16 | **Wind Turbines** | Small wind turbines on vans exist | Very rare. Lump into Charging with a note if ever requested. |
| 17 | **Vehicle-to-Load (V2L)** | BYD Dolphin, Ford F-150 powering external devices | Out of van electrical scope. Document but don't build. |
| 18 | **Battery-Less Solar Systems** | Solar water pump direct from panel | Agricultural/off-grid, not van builds. Out of scope. |
| 19 | **Transfer Switches and Bus Infrastructure** | ATS, bus bars, fuse blocks | Infrastructure, not functional components. Wiring diagram can add later. |
| 20 | **Smart Defaults Getting Too Smart** | MultiPlus bought purely as charger, not using inverter | Add **override toggle**: *"This device can invert, but I'm not using that feature"*. Low priority. |

---

## The 5-Category Functional Model

### Category Definitions

| Category | What Lives Here | Current Code Mapping | Notes |
|---|---|---|---|
| **Solar** | All solar panels, blankets, portable kits, flex panels | `solarArrays` | Clean. No controllers mixed in. |
| **Battery** | Lithium, AGM, lead-acid, cells, battery boxes | `batteries` | Clean separation. Storage is its own thing. |
| **Charging** | MPPT controllers, DC-DC chargers, AC battery chargers, alternator chargers, **inverter-chargers** (charger half) | `chargeControllers` + `dcdcChargers` + inverter/charger charging capability | This is the *"what puts power in?"* bucket. |
| **Inverting** | Pure sine inverters, modified sine, **inverter-chargers** (inverter half) | `inverters` | The *"what takes power out?"* bucket. |
| **All-in-one** | EcoFlow, Bluetti, Goal Zero, Victron EasySolar | `integratedSystems` | One purchase, one box. Self-contained. |
| **Monitoring** | SmartShunt, BMV, Cerbo GX, Simarine | `monitoringDevices` | 6th category — watchers, not doers. |

### Cross-Category Device Rules

| Device | Appears In | Behaviour |
|---|---|---|
| **Victron MultiPlus** | Charging + Inverting | Added in Charging during wizard. In Inverting, shows as *"Your MultiPlus (added in Charging) also handles AC output — include it here too?"* |
| **Renogy DCC50S** (MPPT + DC-DC) | Charging only | User finds under Charging. No confusion about MPPT vs DC-DC chips. |
| **EcoFlow Delta 2** | All-in-one only | Never appears in Charging or Inverting. Lives only under All-in-one. |
| **Inverter with built-in MPPT** | Inverting + Charging (if MPPT used) | If user connects solar to inverter's MPPT, it also appears in Charging. |

### What Changes From Current Model

| Layer | Before | After |
|---|---|---|
| **DC-DC chargers** | Separate section in wizard | Merged into **Charging** category |
| **Inverter-chargers** | Only in Inverter section | Appear in **both** Charging and Inverting |
| **Charging category label** | "Charging" = mostly MPPTs | "Charging" = ALL sources that feed the battery |
| **Chip count** | 6+ scattered categories | 5 clean functional categories + Monitoring |
| **Device identity** | One category per device | One device, multiple function tags |
| **Diagram topology** | Flat category nodes | Directional flow: solar → charge → battery → invert → loads |

---

## Data Model Changes

No new Supabase tables needed. The capability system in `productCapabilities.ts` already supports this.

### What We Use (Already Exists)
```
ProductCapability:
  - mppt_charging     (for MPPT controllers)
  - dc_dc_charging    (for DC-DC chargers)
  - ac_charging       (for AC chargers, inverter/charger charger half)
  - ac_inversion      (for inverters, inverter/charger inverter half)
  - battery_storage   (for batteries)
  - solar_generation  (for solar panels)
  - portable_power_station / integrated_system (for all-in-one)
```

### What We Add (Frontend Only)
- `deviceFunctionTags: Record<deviceId, ProductCapability[]>` — derived from existing atomic inventory + capability mapping
- Cross-category reference tracking (which inverter-chargers are "active" in Charging)

### No Backend Migration Needed
The existing `products` table `category` field stays as-is (mppt_charger, dcdc_charger, inverter, etc.). We map these to functional categories at query time using `PRIMARY_CATEGORY_MAP`.

---

## Implementation Phases

### Phase 1: Foundation — Charging Category Merge + Cross-Linking
**Goal:** Restructure the wizard sections so DC-DC lives inside Charging, and inverter-chargers can appear in both Charging and Inverting.

**Files to modify:**
- `src/components/feature/wizard/AtomicInventoryStep.tsx`
  - Merge `dcdcChargers` section into `chargeControllers` section (Charging)
  - Add cross-link logic: inverters with `hasCharger` show in Charging section too
  - Update `SECTIONS` array to reflect 5+1 model
  - Update `addBlankItem` to route DC-DC adds into Charging
  - Update `removeItem` to handle cross-category cleanup
  - Update `computeSectionIntel` for merged Charging section

- `src/lib/atomicComponents.ts`
  - Add helper: `getDeviceFunctions(device)` → returns array of `ProductCapability`
  - Add helper: `isChargingDevice(inverter)` → checks `hasCharger` or `hasMppt`
  - Update `validateInventory` to account for merged categories

**Deliverable:** Wizard sections show: Solar, Battery, Charging (with MPPTs + DC-DCs + inverter-charger charging), Inverter, All-in-one, Monitoring.

**Estimated effort:** 1 session.

---

### Phase 2: Component Picker — Functional Category Filtering
**Goal:** The picker (both `ComponentPickerModal` and `UnifiedPickerModal`) filters by **function**, not just **product category**.

**Files to modify:**
- `src/components/feature/ComponentPickerModal.tsx`
  - Update `QUICK_PICKS` to group by function
  - Update `fetchDbProducts` to accept a `functionFilter` (capability-based)
  - Update category-to-DB-category mapping for Charging (queries both mppt_charger + dcdc_charger + inverter with hasCharger)

- `src/components/feature/UnifiedPickerModal.tsx`
  - Ensure capability filtering already works (it should — verify)
  - Update capability-to-section mapping for merged Charging

**Deliverable:** Opening the Charging picker shows MPPTs, DC-DC chargers, and inverter-chargers. Opening the Inverting picker shows inverters and inverter-chargers.

**Estimated effort:** 1 session.

---

### Phase 3: Wiring Diagram — Multi-Function Device Rendering
**Goal:** The wiring diagram renders multi-function devices (inverter-chargers) as one box with two functional arrows.

**Files to modify:**
- `src/components/feature/wizard/wiring/diagramData.ts`
  - Update `buildDiagramData` to detect inverter-chargers
  - Render inverter-charger as single box with: charging arrow → battery, inverter arrow → AC loads
  - Show "All-in-one" devices as distinct shape with internal mini-topology

- `src/components/feature/wizard/WizardWiringStep.tsx`
  - Update quick category filters to match 5-category model
  - Remove separate "dcdc" chip, add Charging chip that routes to Charging picker

**Deliverable:** Wiring diagram shows directional flow. MultiPlus renders as one node with two arrows. EcoFlow renders as a single integrated node.

**Estimated effort:** 1–2 sessions.

---

### Phase 4: Edge Case Handling — Tier 1
**Goal:** Handle the 8 Tier 1 edge cases.

**Files to modify:**
- `src/components/feature/wizard/AtomicInventoryStep.tsx`
  - Add instance labels ("Roof MPPT" vs "Portable MPPT")
  - Add integrated-controller flag on solar arrays
  - Add "No AC loads — DC-only system" badge
  - Add hybrid topology for all-in-one + external expansion
  - Add upgrade path detection (EcoFlow → full build transition)

- `src/components/feature/wizard/WizardWiringStep.tsx`
  - Handle DC-only rigs (hide/ghost Inverting node)
  - Handle all-in-one with external panels

- `src/components/feature/wizard/WizardOutcomeStep.tsx`
  - Add soft warnings for missing inverters when AC loads exist

**Deliverable:** Tier 1 edge cases handled gracefully without breaking the core flow.

**Estimated effort:** 2 sessions.

---

### Phase 5: Polish — Tier 2 + Validation
**Goal:** Handle Tier 2 edge cases and finalize validation logic.

**Files to modify:**
- `src/lib/atomicComponents.ts`
  - Add generator as conceptual charging source
  - Add vehicle charging sub-filter
  - Add controller load-terminal side branch logic

- `src/components/feature/wizard/wiring/validation.ts`
  - Update validation for merged Charging category
  - Validate cross-functional device consistency

- `src/pages/new-rig/components/BridgePage.tsx`
  - Update intent copy to reference new 5-category model

**Deliverable:** Full validation, all Tier 1-2 edge cases handled, wizard copy updated.

**Estimated effort:** 1–2 sessions.

---

## Success Criteria

1. A user with a DCC50S never has to choose between "MPPT" and "DC-DC" — they find it under **Charging**
2. A user with a MultiPlus naturally discovers it serves both **Charging** and **Inverting**
3. A user with an EcoFlow never thinks about topology — it just lives under **All-in-one**
4. The wiring diagram renders as: Solar → Charging → Battery → Inverting → Loads
5. DC-only rigs show a clean DC-only badge, not an empty Inverting hole
6. Two identical devices can be added with distinct labels
7. No regression: existing rigs load correctly, existing saved systems work

---

## Risk Assessment

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| Existing saved rigs break | Low | High | Keep backward-compatible data model. `atomicInventory` structure unchanged — only UI grouping changes. |
| Users confused by merged DC-DC into Charging | Medium | Medium | Clear desc copy: *"MPPT solar, DC-DC alternator, dual chargers, AC chargers, inverter-chargers — everything that puts power in"* |
| Inverter-charger double-counting in calculations | Medium | High | Charge current from inverter/charger is already counted in `inventoryTotalAcChargeA`. Ensure no duplication in validation. |
| Performance: Charging picker queries 3 categories | Low | Low | Use single edge function with capability filter, not 3 separate queries. |

---

## Recommended Next Step

**Start with Phase 1** — it's the highest impact, lowest risk change. The data model doesn't change; only the UI grouping does. We can validate the concept immediately without touching the database or wiring diagram.

Once Phase 1 feels right in the wizard, we proceed to Phase 2 (picker filtering), then Phase 3 (diagram), then Phase 4 (edge cases).