# DIY Off-Grid Advisor — Sprint 9 Audit & Roadmap

## ✅ COMPLETED — Sprint 9 (This Session)

### High Priority
| # | Item | Status |
|---|------|--------|
| H1 | **completedStepIds persistence** — Step dots now survive page refresh. Persisted to `localStorage` under `offgrid_wizard_completed_steps`, loaded on mount, synced on every change. | ✅ Done |
| H2 | **Empty state for zero products** — New `EmptyProductState` component with region-switch buttons, voltage explanation, and "update in My Systems" link. Wired into InverterStep and BatteryStep. | ✅ Done |
| H3 | **"Back to Wizard" banner on Loads page** — Sticky dismissible banner appears when arriving via `?from=wizard` or `?systemId=...`. LoadsMissingBanner link now appends `&from=wizard`. | ✅ Done |
| H4 | **Save Build discoverability** — Sticky orange sub-header bar appears on the Results step whenever the user has selections. "Save Build ↓" button scrolls to the save section. | ✅ Done |

### Medium Priority
| # | Item | Status |
|---|------|--------|
| M1 | **Health Score "Fix this →" links** — Each warn/poor dimension in the expanded health card now has a "Fix this →" button that jumps to the relevant wizard step. | ✅ Done |
| M2 | **Step label tooltips on mobile** — Step bar dots now show a dark tooltip on hover/focus/tap with the step name, optional badge, and "complete prior steps first" warning. | ✅ Done |
| M3 | **Loading skeleton on wizard product steps** — New `ProductLoadingSkeleton` component replaces the plain spinner in InverterStep and BatteryStep with animated skeleton cards. | ✅ Done |
| M4 | **"Start fresh or continue?" prompt** — "Re-run" button in wizard header (visible when draft exists). Clicking shows a modal: "Continue from draft" vs "Start fresh — clear all selections". | ✅ Done |

---

## ✅ COMPLETED — Sprint 10 (This Session)

| # | Item | Status |
|---|------|--------|
| H5 | **Wire `showSaveToast` to actual save event** | ✅ Done — `onSaveSuccess` callback prop added to ResultsStep, called after successful save, triggers toast in wizard page. |
| H6 | **Exit buttons use `<Link>` not `handleExitAttempt`** | ✅ Done — Both "My Systems" and "×" close buttons converted to `<button onClick={() => handleExitAttempt(path)}>`. |
| H7 | **`validationTimerRef` cleanup** | ✅ Done — Dead code removed. |
| #18 | **`completedStepIds` not scoped to system ID** | ✅ Done — Key now `offgrid_wizard_completed_steps_${systemId}`. Legacy key migration included. |
| #9 | **Validate draft system ID on wizard mount** | ✅ Done — On mount, checks if `selectedSetupId` still exists in localStorage setups. Clears stale draft if not. |
| M7/M8 | **Skeleton + EmptyProductState for remaining steps** | ✅ Done — PanelStep, ChargerStep, DcDcStep, AcChargingStep all upgraded to `ProductLoadingSkeleton`. DcDcStep also gets `ProductRequestInline` empty state. |
| #3 | **Undo for "Clear all" on Loads page** | ✅ Done — 5-second undo toast appears after Clear All with restore button. |
| #4 | **Live Wh/day total in Loads sticky context bar** | ✅ Done — Live `{totalDcWh + totalAcWh}Wh/day` pill shown in context bar, updates as loads change. |

---

## 🔴 STILL TO DO — High Priority

All high-priority items resolved in Sprint 10.

---

## 🟡 STILL TO DO — Medium Priority

| # | Item | Why it matters |
|---|------|----------------|
| M5 | **Wizard region change warning** | Changing region mid-wizard doesn't re-filter already-selected products. If a user selects a Victron inverter (AU) then switches to US, the selection stays but the product may not be available. Warn user on region change when selections exist. |
| M6 | **Health Score "Fix this" for completeness dimension** | The completeness dimension currently maps to "results" step (no-op). It should instead show a list of missing components with individual jump links. |
| M7 | **Skeleton for PanelStep, ChargerStep, DcDcStep, MonitoringStep** | Only InverterStep and BatteryStep got the skeleton treatment. The other product steps still use plain spinners. |
| M8 | **EmptyProductState for PanelStep, ChargerStep, DcDcStep, MonitoringStep** | Same as above — only Inverter and Battery got the improved empty state. |

---

## 🔵 STILL TO DO — Tech Debt

| # | Item | Size |
|---|------|------|
| N | **`SystemDetail.tsx` ~780 lines** — Split into: `SystemHeroCard`, `SystemChecklist`, `SystemEquipment`, `SystemActivityFeed` | Large |
| O | **`loads/page.tsx` ~1467 lines** — Split into sub-components: `LoadsContextBar`, `LoadsTabPanel`, `LoadsEmptyState` | Large |
| P | **`ResultsStep.tsx` ~1290 lines** — Extract `FreeResultsGate`, `SystemHealthCard` (already self-contained), save/install section into `SaveBuildPanel` | Large |
| Q | **`component-wizard/page.tsx` ~1018 lines** — Extract `WizardIntroCard` (done), `LoadsMissingBanner` (done), `WizardHeader`, `WizardStepBar` | Medium |

---

## 🔬 NEW — Technical & UX Audit (Fresh Eyes)

### Critical UX Gaps

#### 1. No "What's next?" guidance after completing each wizard step
**Problem:** After clicking "Next Step", the user lands on the next step with no context about what they just completed or what's coming. There's no progress summary strip.
**Fix:** Add a small "Step X complete — you selected [Product Name]" confirmation at the top of each new step for 3 seconds before fading.

#### 2. Wizard has no "Skip this step" affordance for optional steps
**Problem:** Optional steps (Generator, DC-DC, Monitoring, AC Charging) show a full product list with no obvious "I don't need this" path. Users may feel stuck.
**Fix:** Add a prominent "Skip this step — not applicable to my build" button at the top of optional steps, styled differently from "Next Step".

#### 3. No undo for "Clear all" on Loads page
**Problem:** "Clear all" on the Loads page immediately deletes all loads with no confirmation and no undo. This is a destructive action with no recovery.
**Fix:** Add a 5-second undo toast after "Clear all", or require a confirmation click.

#### 4. Loads page has no "total" summary in the sticky context bar
**Problem:** The sticky context bar shows the setup name and voltage but not the current total Wh/day. Users have to scroll down to the summary bar to see their total.
**Fix:** Add `{totalDcWh + totalAcWh}Wh/day` to the sticky context bar, updating live as loads change.

#### 5. Wizard "Save Build" button is disabled when user is not logged in — but the error only appears after clicking
**Problem:** The Save Build button is disabled when `!user`, but the amber "Sign in to save" notice only appears in the save section. Users on the Results step don't know they need to sign in until they scroll all the way down.
**Fix:** Show a sign-in prompt in the sticky "Save Build" sub-header bar when `!user`.

#### 6. No keyboard navigation between wizard steps
**Problem:** The step bar is not keyboard-navigable. Arrow keys don't move between steps. Tab order goes through all step buttons sequentially, which is fine, but there's no shortcut.
**Fix:** Add `ArrowLeft`/`ArrowRight` keyboard shortcuts to navigate between steps when focus is in the step bar.

#### 7. My Systems "Build Complete" card badge count is wrong when wizard is done but loads are empty
**Problem:** The badge computes `doneSteps / totalSteps` but if loads are empty, `hasLoads` is false and the count is off. The badge can show "3/4" even when the wizard is complete.
**Fix:** Verify the badge logic in `BuildCompleteCard` — `wizardDone` should be the primary signal, not `hasLoads`.

#### 8. No error boundary on the Loads page
**Problem:** `loads/page.tsx` has no error boundary. If `loadSavedSetupsAsync()` throws an unhandled error, the entire page crashes with a blank screen.
**Fix:** Wrap the main content in a try/catch with a friendly error state, or add a React error boundary component.

#### 9. Wizard draft is tied to `offgrid_wizard_data` in localStorage but the system ID is not validated on restore
**Problem:** If a user deletes a system and then opens the wizard, the draft restores with a `selectedSetupId` that no longer exists. The wizard shows `NoSetupGuard` but the draft data is still in localStorage, causing confusion on next visit.
**Fix:** On wizard mount, validate that `data.selectedSetupId` still exists in the user's systems. If not, clear the draft automatically.

#### 10. Loads page "Save Profile" button is in the sticky context bar but not visible on mobile
**Problem:** On mobile, the sticky context bar collapses and the "Save Profile" button is hidden. Users on mobile have no obvious way to save their loads.
**Fix:** Add a floating "Save" FAB (Floating Action Button) on mobile that appears when `hasUnsavedChanges` is true.

---

### Performance Issues

#### 11. `allProducts` is fetched on every wizard step mount
**Problem:** `useWizard()` fetches all products once, but the `allProducts` array is passed through context and re-filtered on every step render. With 1000+ products, this is fine now but will degrade.
**Fix:** Memoize per-category product lists in WizardContext: `const inverterProducts = useMemo(() => allProducts.filter(p => p.category === 'inverter'), [allProducts])`.

#### 12. Geocoding in SystemDetail fires on every render if cache key changes
**Problem:** The geocoding cache rounds to 2 decimal places (~1km). If the user's location has more than 2 decimal places of precision, the cache key changes on every render if the lat/lon values are not stable references.
**Fix:** Memoize the rounded lat/lon values before using them as cache keys.

---

### Accessibility Issues

#### 13. Wizard step bar buttons have no `aria-label`
**Problem:** Step bar buttons only show a number on mobile. Screen readers read "button, 1" with no context.
**Fix:** Add `aria-label={`Step ${index + 1}: ${step.label}${isCompleted ? ' (completed)' : ''}`}` to each step button.

#### 14. Modal dialogs don't trap focus
**Problem:** The exit confirm dialog and fresh-start prompt don't trap keyboard focus. Tab can escape the modal and interact with the page behind it.
**Fix:** Add a focus trap (using `inert` attribute on the background or a focus-trap library) to all modal dialogs.

#### 15. Color-only status indicators in health score
**Problem:** The health score dimension bars use color (green/amber/red) as the only status indicator. Users with color blindness can't distinguish them.
**Fix:** Add icons (✓ / ⚠ / ✗) alongside the color bars in the mini bar view.

---

### Data & Logic Issues

#### 16. `BuildCompleteCard` prop requirements not verified at all call sites
**Problem:** Sprint 8 added `locationProfiles`, `hasLoads`, `wizardDone` props to `BuildCompleteCard`. SystemDetail was updated, but if `BuildCompleteCard` is used anywhere else, it will crash with missing props.
**Fix:** Search all usages of `BuildCompleteCard` and verify all call sites pass the required props.

#### 17. Load profile "active" state can get out of sync with Supabase
**Problem:** `getActiveLoadProfileId()` reads from localStorage. If the user logs in on a different device, the active profile ID in localStorage won't match what's in Supabase.
**Fix:** On load, compare the localStorage active ID against the Supabase profiles. If the ID doesn't exist in Supabase, fall back to the first profile.

#### 18. Wizard `completedStepIds` not cleared when system changes
**Problem:** `completedStepIds` is now persisted to localStorage, but it's not scoped to a system ID. If the user switches systems, the completed steps from the previous system carry over.
**Fix:** Key the localStorage entry by system ID: `offgrid_wizard_completed_steps_${systemId}`.

---

## 📋 MASTER BACKLOG — Priority Order

### Immediate (Fix before next user-facing release)
1. H5 — Wire `showSaveToast` to actual save event
2. H6 — Convert exit `<Link>` to `handleExitAttempt` buttons
3. #18 — Scope `completedStepIds` to system ID
4. #9 — Validate draft system ID on wizard mount
5. #3 — Undo for "Clear all" on Loads page

### Short-term (Next sprint)
6. M5 — Region change warning when selections exist
7. M7/M8 — Skeleton + EmptyProductState for PanelStep, ChargerStep, DcDcStep, MonitoringStep
8. #2 — "Skip this step" affordance for optional wizard steps
9. #4 — Live Wh/day total in Loads sticky context bar
10. #5 — Sign-in prompt in sticky Save Build bar
11. #10 — Mobile floating "Save" FAB on Loads page

### Medium-term (Sprint after next)
12. N — Split SystemDetail.tsx
13. O — Split loads/page.tsx
14. P — Split ResultsStep.tsx
15. Q — Split component-wizard/page.tsx
16. #13 — aria-label on wizard step buttons
17. #14 — Focus trap in modal dialogs
18. #15 — Icon + color status in health score bars
19. #11 — Memoize per-category product lists in WizardContext
20. #6 — Keyboard navigation between wizard steps

### Lower priority
21. H7 — Remove unused `validationTimerRef`
22. M6 — Health Score completeness dimension fix-links
23. #8 — Error boundary on Loads page
24. #12 — Stable geocoding cache keys
25. #16 — Verify BuildCompleteCard call sites
26. #17 — Active load profile sync across devices
