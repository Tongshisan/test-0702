# A-Team Audit: /Rigs Page — Rig Hub Experience

## Executive Summary
The /rigs page is the **core of the platform** — where users manage their off-grid systems. The list view (/rigs) is well-designed, but the individual rig hub (/rigs/:id) lacks the "private jet" polish of the Learn Hub. There are 7 inconsistent modal systems, demo notifications leak into logged-in sessions, and new users lack a guided journey.

## Severity Legend
- 🔴 **Critical** — Blocks user trust, causes confusion, or leaks demo state into real accounts
- 🟠 **Important** — Significant UX friction, hurts conversion or retention
- 🟡 **Polish** — Visual inconsistency, missing delight moments
- 🟢 **Future** — Nice-to-have, can be deferred

---

## 🔴 Critical Issues

### 1. Demo Notifications Persist After Login
**File:** `src/components/feature/DemoModeBanner.tsx`, `src/components/feature/SampleRigBanner.tsx`
**Problem:** Demo banners check `sessionStorage.getItem("offgrid_demo_mode")` and `localStorage` for sample data. They do NOT check if the user is logged in. A user who tried the demo before signing up will still see "You're exploring a sample build" banners in their logged-in session.
**Impact:** Users question whether their data is real. Erodes trust immediately.
**Fix:** Gate ALL demo banners behind `!user`. When `useAuth().user` exists, never render demo UI. Clear demo sessionStorage on successful login.

### 2. No Demo Flag on Systems
**File:** `src/lib/systemData.ts` (implied), `src/components/feature/DemoSampleModal.tsx`
**Problem:** Demo systems created via `DemoSampleModal` are stored in localStorage with names like "Sprinter Van Rig (Demo)" but have no `isDemo` boolean flag. The system can't distinguish demo data from real user data.
**Impact:** Makes it impossible to cleanly filter demo data for logged-in users.
**Fix:** Add `isDemo?: boolean` to `OffGridSystem` type. Set it to `true` when creating via `DemoSampleModal`. Filter `isDemo === true` systems from logged-in views.

---

## 🟠 Important Issues

### 3. Seven Modals, Zero Visual Consistency
**Files:** `NewSystemModal.tsx` (dark), `EditSystemModal.tsx` (light), `DeleteSystemModal.tsx` (dark), `RigSelectorModal.tsx` (light), `ProductIntakeDrawer.tsx` (drawer!), `SystemDiagramEditor.tsx` (modal), `DemoSampleModal.tsx` (fullscreen)
**Problem:** Every modal uses a different background color, border style, shadow, and entrance animation. The most jarring is `NewSystemModal` (pure black `#141414`) vs `EditSystemModal` (warm white `#ffffff`).
**Impact:** Users feel like they're using 3 different apps. The cognitive load of context-switching between dark/light/drawer/modal patterns is real.
**Fix:** Create a single `RigModalShell` component. All rig operations use it. Light theme only (matches the rest of the app). Consistent border radius, backdrop blur, entrance animation.

### 4. ProductIntakeDrawer Uses Wrong Pattern
**File:** `src/pages/rig-hub/components/ProductIntakeDrawer.tsx` (implied from usage)
**Problem:** Component logging opens as a right-side drawer. But rig creation, editing, and deletion all use centered modals. Two different interaction patterns for the same conceptual operation (modifying rig data).
**Impact:** Users develop no muscle memory for "how do I change my rig?"
**Fix:** Convert `ProductIntakeDrawer` to use the unified `RigModalShell`. OR, if drawer is preferred for logging, make ALL rig modifications use drawers. Pick one, enforce it.

### 5. Overview Tab is a Dumping Ground
**File:** `src/pages/rig-hub/components/RigOverviewTab.tsx`
**Problem:** 11 sections compete for attention: Identity, Score Ring, 4 Lens Bars, Gap Status, Rules Validation, Quick Stats, System Snapshot, Ask Watt Grid, Audit Card, Shareable Card. No visual hierarchy. For a new rig with 0 components, most sections show empty/dashed states.
**Impact:** New users feel overwhelmed. They don't know what to do first.
**Fix:** Collapse sections based on rig state. Empty rig → show ONLY the guided journey (Step 1-4) + Ask Watt. Hide score ring, lens bars, snapshot until there's actual data.

### 6. No Guided Journey for New/Empty Rigs
**File:** `src/pages/rig-hub/components/RigOverviewTab.tsx`
**Problem:** When a rig has 0 components, the page shows a small empty state card in the Components tab. But the Overview tab still renders a health score of 0, zeroed stats, and Watt prompts about "fixing issues" that don't exist yet.
**Impact:** Users don't know the correct order of operations. Do I add loads first? Battery? Location?
**Fix:** Add a "Rig Journey" progress strip — 4 steps: 1) Name rig ✓, 2) Add battery →, 3) Add solar →, 4) Add loads →, 5) Check readiness →. Highlight the current step. Each step is a clickable CTA.

---

## 🟡 Polish Issues

### 7. Mobile Tab Bar is Cramped
**File:** `src/pages/rig-hub/page.tsx`
**Problem:** 10 tabs (Overview, Context, Loads, Components, Readiness, Tasks, Maintenance, Journal, Photos, Hardware) in a horizontal scroll. Active indicator is a 2px bottom border in the rig's accent color — nearly invisible on some colors.
**Impact:** Mobile users can't tell which tab they're on. Overflow is confusing.
**Fix:** Group into 4 tabs on mobile: Overview | Build (Components+Readiness) | Power (Loads+Hardware) | Life (Tasks+Maint+Journal+Photos). Keep desktop at 10 tabs.

### 8. Missing Floating Action Button
**File:** `src/pages/rig-hub/page.tsx`
**Problem:** The most common action on a rig page is "Add a component." There's no persistent, accessible button for this. User must navigate to Components tab, then find the right category.
**Impact:** Extra taps for the core workflow.
**Fix:** Add a floating "+ Add Component" button (bottom-right on mobile, sticky in header on desktop) that opens a quick-add menu.

### 9. No Entrance Animations
**File:** All rig modals, tab content
**Problem:** Modals appear instantly. Tab content switches instantly. No fade, no slide, no scale.
**Impact:** Feels cheap compared to modern apps.
**Fix:** Add CSS transitions: modal fade-in + scale(0.97→1), tab content fade + translateY(4px→0).

### 10. Health Score Ring is Too Small
**File:** `src/pages/rig-hub/components/RigOverviewTab.tsx`
**Problem:** The 96px score ring in Overview is the visual anchor, but it's competing with 10 other sections. On mobile it's even smaller.
**Impact:** The most important metric ("how ready is my rig?") gets lost.
**Fix:** Make the score ring the hero of the Overview tab. Give it more whitespace. Add a subtle pulse animation when critical issues exist.

---

## 🟢 Future Improvements

### 11. Split Oversized Components
**File:** `EditSystemModal.tsx` (1206 lines), `RigHubPage.tsx` (1061 lines)
**Problem:** Both files exceed 500 lines. Hard to maintain, test, and review.
**Fix:** Split `EditSystemModal` into `EditIdentityTab`, `EditVehicleTab`, `EditAlternatorTab`, `EditUsageTab`. Split `RigHubPage` into tab-specific wrappers.

### 12. Add Cross-Tab Live Updates
**Problem:** Editing rig name in the header doesn't animate — it just snaps. Adding a component in Components tab doesn't update the health score in Overview without a reload.
**Fix:** Use React context or state lifting for rig data so all tabs share a single source of truth.

---

## Recommendations Summary (Prioritized)

| # | Issue | Priority | Effort | Impact |
|---|-------|----------|--------|--------|
| 1 | Demo notifications after login | 🔴 P0 | Low | Trust |
| 2 | No demo flag on systems | 🔴 P0 | Low | Data integrity |
| 3 | Modal visual inconsistency | 🟠 P1 | Medium | Perceived quality |
| 4 | Drawer vs modal mismatch | 🟠 P1 | Medium | UX coherence |
| 5 | Overview tab dumping ground | 🟠 P1 | Medium | Onboarding |
| 6 | No guided journey | 🟠 P1 | Medium | Conversion |
| 7 | Mobile tab bar cramped | 🟡 P2 | Low | Mobile UX |
| 8 | Missing FAB | 🟡 P2 | Low | Efficiency |
| 9 | No animations | 🟡 P2 | Low | Delight |
| 10 | Health ring too small | 🟡 P2 | Low | Clarity |

---

## Files to Modify

1. `src/components/feature/DemoModeBanner.tsx` — Add `!user` gate
2. `src/components/feature/SampleRigBanner.tsx` — Add `!user` gate
3. `src/components/feature/NewSystemModal.tsx` — Convert to light theme
4. `src/components/feature/DeleteSystemModal.tsx` — Convert to light theme
5. `src/components/feature/RigSelectorModal.tsx` — Minor polish
6. `src/pages/rig-hub/components/RigOverviewTab.tsx` — Add journey strip, collapse empty states
7. `src/pages/rig-hub/components/RigIdentityHeader.tsx` — Add completeness progress
8. `src/pages/rig-hub/page.tsx` — Add FAB, improve mobile tabs
9. `src/lib/systemData.ts` — Add `isDemo` flag (type only)

## New Files to Create

1. `src/components/feature/RigModalShell.tsx` — Unified modal shell
2. `src/pages/rig-hub/components/RigJourneyStrip.tsx` — Guided onboarding