# New-Rig Exit Flow & Highlighted Location Sprint Plan

**Goal:** Transform the wizard from a dead-end into a doorway. Land existing users on `/` with contextual sidebar wayfinding. Route new users directly to their intent-matching tool. Fix step-count accuracy.

**Sprint ID:** `SPRINT-W-EXIT-2026-05-25`  
**Estimated Duration:** 3–4 days  
**Files Touched:** ~8 components, 1 hook utility, 1 sprint doc  

---

## 1. Entry Flow Branching (`src/pages/new-rig/page.tsx`)

### Problem
Every user — guest, first-timer, or veteran with 3 rigs — hits the same 4-stage funnel: Have → Goal → Bridge → Wizard. For a veteran adding rig #4, the GoalSelector is redundant education.

### Change
- Detect existing rigs via `useActiveRig().allRigs`.
- **Existing user (≥1 rig):** `HaveSelector → BridgePage → Wizard` (skip GoalSelector).
- **New/guest (0 rigs):** Full funnel `HaveSelector → GoalSelector → BridgePage → Wizard`.
- GoalSelector remains available as a **contextual education layer** for new users.
- BridgePage for existing users gets a **minimal functional variant** — no verbose "Honest handoff" copy about trip-planning happening later.

### Acceptance Criteria
- [ ] Existing user with 1+ rigs never sees GoalSelector when adding a new rig.
- [ ] Guest user still sees GoalSelector.
- [ ] BridgePage step counts are accurate for both user types.
- [ ] Draft resume works for both flows.

---

## 2. Smart Completion Routing (`src/pages/new-rig/page.tsx`)

### Problem
`handleComplete` blindly does `navigate("/rigs")` for everyone. A new user who clicked "Plan a trip" lands in the rig hub confused.

### Change
| User State | Intent | Destination |
|---|---|---|
| **Existing user** | Any | `/` (dashboard) with `?intentBanner={intent}&rigId={newRigId}` |
| **New/guest** | `plan_from_scratch`, `build_new_rig` | `/rigs` (rig hub) |
| **New/guest** | `already_have_gear`, `upgrade_existing`, `prebuilt_kit` | `/rigs` (rig hub) |
| **New/guest** | `plan_trip` | `/trip-planner` |
| **New/guest** | `get_help` | `/diagnose` |
| **New/guest** | `log_monitor` (future) | `/monitoring-selector` |

### Acceptance Criteria
- [ ] Existing users land on `/` with their new rig pre-selected.
- [ ] New users with intent 9 (plan_trip) land directly in Trip Planner.
- [ ] New users with intent 10 (troubleshoot) land directly in Diagnose.
- [ ] New users with intents 1–8 land in Rig Hub with celebratory moment.
- [ ] URL params carry intent context for banner/highlight consumption.

---

## 3. Dashboard Intent Banner (`src/pages/home/components/IntentBanner.tsx`)

### Problem
User finishes wizard, lands on `/`, and has no idea where to go next.

### Solution
A dismissible, non-blocking banner at the top of the dashboard:
- **"Jayco Swan saved. Ready to plan a trip with it?"** → primary CTA to Trip Planner
- **"Your rig is logged. Want to ask Watt why your battery drains?"** → CTA to Watt/Diagnose
- **"Your rig is ready. Connect live monitoring?"** → CTA to Monitoring Selector

### Behavior
- Reads `?intentBanner=` from URL on mount.
- Once dismissed or CTA clicked → mark as acknowledged in `localStorage` (`offgrid_intent_ack_{rigId}`).
- If acknowledged, banner never shows again for that rig.
- Auto-dismisses after 24 hours via timestamp check.
- Dismissible with ✕.

### Acceptance Criteria
- [ ] Banner appears only when arriving from wizard with intent param.
- [ ] Banner shows correct copy and CTA for each intent.
- [ ] Dismissal persists per rig in localStorage.
- [ ] No banner on subsequent dashboard visits.
- [ ] Mobile: banner stacks cleanly, no overflow.

---

## 4. Sidebar Intent Highlight (`src/pages/home/components/DashboardSidebar.tsx`)

### Problem
The platform remembers the user's intent but doesn't surface it in the UI.

### Solution
Subtle, temporary guide-rails in the left sidebar:
- **Trip intent:** Trip Planner item gets soft amber pulse + "Suggested" micro-pill. Auto-expands "On the Road" group.
- **Troubleshoot intent:** Watt AI item gets soft pulse. Auto-expands "Tools & Help" group.
- **Monitor intent:** Tools → Monitoring Selector gets pulse. Auto-expands "Tools & Help" group.

### Behavior
- Reads intent from URL param on mount.
- Active for **1 session** (until page refresh/navigate away) or until user clicks the highlighted item.
- Uses CSS keyframe pulse (not red, not flashing) — a warm amber glow that feels welcoming.
- Groups auto-expand to reveal the highlighted sub-item.

### Acceptance Criteria
- [ ] Sidebar item pulses subtly for the intent-matching destination.
- [ ] Parent group auto-expands so the item is visible.
- [ ] Pulse stops after user clicks the item.
- [ ] Pulse stops on next navigation.
- [ ] Does not interfere with existing active indicator.

---

## 5. BridgePage Step Count Fixes (`src/pages/new-rig/components/BridgePage.tsx`)

### Problem
- Prebuilt path promises 8 steps but actually has 8 preview items + a hidden "saving" step = 9 total.
- Non-prebuilt paths promise 6 steps but also have a hidden "saving" step = 7 total.
- This undermines trust before the user even starts.

### Change
- Include "Saving your rig" as an explicit step in the preview timeline.
- Update `stepCount` in `getIntentHeadline` to reflect actual count:
  - Prebuilt: 9
  - All others: 7
- Or: remove "saving" from the count and keep it hidden, but ensure the promise matches reality. **Decision:** Add "saving" as a visible step 9 (prebuilt) / step 7 (others) so users know exactly what's coming.

### Acceptance Criteria
- [ ] BridgePage step count matches actual wizard steps.
- [ ] "Saving" is either shown as a step or excluded from the count consistently.
- [ ] No intent has a mismatched count.

---

## 6. Exit Path Analytics (`src/lib/wizardAnalytics.ts`)

### Problem
We don't know where users actually end up after the wizard.

### Change
- Track `wizard_exit_path` event with properties: `intent`, `user_type` (new/existing), `destination`, `rig_count_at_start`.
- Track `intent_banner_shown`, `intent_banner_dismissed`, `intent_banner_cta_clicked`.
- Track `sidebar_intent_highlight_clicked`.

### Acceptance Criteria
- [ ] Analytics events fire for every exit path.
- [ ] Analytics events fire for banner interactions.
- [ ] Analytics events fire for sidebar highlight clicks.

---

## Execution Order

| Day | Task | Files |
|-----|------|-------|
| 1 | Entry flow branching + smart routing | `src/pages/new-rig/page.tsx` |
| 1 | BridgePage step count fix | `src/pages/new-rig/components/BridgePage.tsx` |
| 2 | IntentBanner component + home integration | `src/pages/home/components/IntentBanner.tsx`, `src/pages/home/page.tsx` |
| 2 | Sidebar highlight system | `src/pages/home/components/DashboardSidebar.tsx` |
| 3 | Analytics wiring | `src/lib/wizardAnalytics.ts`, touched components |
| 3 | Mobile responsive pass + dismiss persistence |
| 4 | QA: all exit paths, all intents, existing vs new user flows |

---

## Success Metrics

| Metric | Baseline | Target |
|--------|----------|--------|
| Wizard → relevant tool conversion (new users) | ~15% blind /rigs landing | 60% land in intent-matching tool |
| Existing user rig hub discovery | Unknown | 80% find their new rig within 10s |
| Intent banner CTA click-through | N/A | >25% |
| Sidebar highlight click-through | N/A | >15% |
| Step-count trust complaints | Occasional | Zero |

---

*Created 2026-05-25. Part of Phase W2 Exit Flow work.*