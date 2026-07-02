# Hardcoded Color Audit & Unification Sprint Plan
**Date:** 2026-05-13  
**Scope:** Full `src/` codebase — pages, components, modals, CSS, hooks, lib, mocks  
**Theme System Status:** 7-color theme (c1-c7 + semantic aliases) recently wired  
**Goal:** Eliminate all hardcoded colors that break theme consistency, while preserving functional safety signals

---

## 1. Executive Summary

| Metric | Count |
|---|---|
| Files with hardcoded hex colors | ~520+ |
| Files with RGB/RGBA colors | ~300+ |
| Files with inline style color objects | ~500+ |
| Files with Tailwind arbitrary color values (`bg-[#...]`) | ~200+ |
| Files with named Tailwind color classes (`bg-green-500`, `text-red-500`, etc.) | ~100+ |
| **Total estimated hardcoded color occurrences** | **~4,000–6,000** |
| Theme system files (legitimate hex) | 2 (`palette.ts`, `themePalettes.ts`) |
| CSS foundation file (`index.css`) | 84+ hex, 40+ rgba, 2,376 lines |

**Key Insight:** The theme system (7 colors + semantic aliases) is architecturally sound, but the *application layer* is riddled with hardcoded colors that completely bypass it. Switching from "earthy" to "outback" theme will still show neon greens, purples, teals, and blues across dozens of components.

---

## 2. Audit Methodology

1. **Hex scan:** `#[0-9a-fA-F]{3,8}` across all `.ts`, `.tsx`, `.css`
2. **RGB/RGBA scan:** `rgb(|rgba(` across all files
3. **Tailwind arbitrary scan:** `bg-[#`, `text-[#`, `border-[#`, `from-[#`, `to-[#`
4. **Named color class scan:** `bg-green`, `text-red`, `bg-blue`, `bg-purple`, `bg-teal`, `bg-cyan`, `bg-orange`, `bg-pink`, `bg-yellow`, `bg-indigo`
5. **Inline style scan:** `backgroundColor:`, `color:`, `borderColor:`, `fill:`, `stroke:`
6. **Style attribute scan:** `style=.*#` and `style=.*rgb`
7. **File sampling:** Deep-read of high-impact files (`index.css`, `Navbar.tsx`, `BridgePage.tsx`, modals)

---

## 3. Findings by Category

### Category A: CSS Foundation (`src/index.css`) — CRITICAL
**Impact:** Every page. All components inherit from here.  
**Count:** ~150+ hardcoded color references  
**Severity:** CRITICAL

| Violation | Location | Current Value | Should Be |
|---|---|---|---|
| Body background | `@layer base` → `body` | `#f8f6f1` | `var(--color-surface)` |
| Dashboard card bg | `:root` | `#ffffff` | `var(--color-card)` |
| Dashboard border | `:root` | `rgba(0,0,0,0.08)` | Theme-aware |
| Dashboard text | `:root` | `#1c2b1e` | `var(--color-ink)` |
| Dashboard muted | `:root` | `#6b7c6e` | `var(--color-ink-muted)` |
| Danger | `:root` | `#ef4444` | Keep hardcoded (functional safety) OR map to c7 variant |
| Warning | `:root` | `#f97316` | Keep hardcoded (functional safety) OR map to warm tone |
| Travel | `:root` | `#0d9488` | `var(--color-c3)` or `var(--color-cool)` |
| Community | `:root` | `#7c3aed` | `var(--color-c3)` or theme accent |
| Help | `:root` | `#ea580c` | `var(--color-c2)` or `var(--color-warm)` |
| Build-20 alpha | `:root` | `rgba(200,134,10,0.20)` | `var(--color-build-20)` |
| Watt bg | `:root` | `#ffffff` | `var(--color-card)` |
| Watt surface | `:root` | `#f8f7f4` | `var(--color-surface)` |
| Watt border | `:root` | `#e8e5df` | `var(--color-border)` |
| Watt muted | `:root` | `#9e9e9e` | `var(--color-ink-faint)` |
| Status warning | `.status-warning` | `#f97316` | `var(--color-warning)` |
| Status error | `.status-error` | `#ef4444` | `var(--color-danger)` |
| Status info | `.status-info` | `#0891b2` | `var(--color-c6)` or new `--color-info` token |
| Status bg warning | `.status-bg-warning` | `rgba(249,115,22,0.08)` | `var(--color-warning-10)` |
| Status bg error | `.status-bg-error` | `rgba(239,68,68,0.08)` | `var(--color-danger-10)` |
| Status bg info | `.status-bg-info` | `rgba(8,145,178,0.08)` | `var(--color-info-10)` |
| Skeleton shimmer | `.skeleton-shimmer` | `#f0ece4`, `#e8e3da` | `var(--color-surface-muted)`, `var(--color-surface-alt)` |
| SOC slider track | `input[type="range"].soc-slider` | `#f0ece4` | `var(--color-surface-muted)` |
| SOC slider thumb | `input[type="range"].soc-slider` | `var(--soc-color, #2d6a4f)` | Keep fallback, but `#2d6a4f` should be `var(--color-learn)` |
| Card-one-mind bg | `.card-one-mind` | `#fff` | `var(--color-card)` |
| Search-one-mind focus | `.search-one-mind:focus-within` | `#fff` | `var(--color-card)` |
| Pagination active | `.pagination-one-mind button.active` | `color: #fff` | `color: var(--color-card)` |
| Toggle thumb | `.toggle-one-mind .thumb` | `#fff` | `var(--color-card)` |
| Tooltip bg | `.tooltip-target-one-mind::before` | `var(--color-ink); color: #fff` | `var(--color-ink); color: var(--color-card)` |
| Glass one-mind | `.glass-one-mind` | `rgba(255,255,255,0.72)` | Theme-aware surface |
| Dark glass | `[data-theme="dark"] .glass-one-mind` | `rgba(26,43,28,0.72)` | `var(--color-surface)` |
| Dark glass fallback | `@supports not` | `rgba(255,255,255,0.92)` | `var(--color-card)` |
| Feature card | `.feature-card-one-mind` | `#fff` | `var(--color-card)` |
| Stat card | `.stat-card-one-mind` | `#fff` | `var(--color-card)` |
| Hero overlay | `.hero-one-mind .overlay` | `rgba(28,43,30,0.3)` | Theme-aware dark mix |
| Power surge anim | `@keyframes powerSurge` | `rgba(200,134,10,0.5)` | `var(--color-build-50)` |
| Selection flash | `@keyframes selectionFlash` | `rgba(200,134,10,0.6)` | `var(--color-build-60)` |
| Health pulse orange | `@keyframes healthPulseOrange` | `rgba(249,115,22,0.25)` | `var(--color-warning-25)` |
| Dark mode body bg | `[data-theme="dark"] body` | `#0f1a10` | `var(--color-surface)` |
| Dark mode card override | `[data-theme="dark"] .bg-white` | `#1a2b1c` | `var(--color-card)` |
| Dark mode rgba overrides | Multiple | `rgba(0,0,0,0.02)` etc. | Theme-aware |
| Dark mode color overrides | Multiple | `#1c2b1e`, `#6b7c6e`, `#a0b0a4` | Semantic tokens |
| Print styles | `@media print` | `#fff`, `#111`, `#f8f8f8`, `#ddd`, etc. | Acceptable (print is static) |
| **Total in this category** | **~60+** | | |

### Category B: Named Tailwind Color Classes — HIGH
**Impact:** Components using `bg-green-500`, `text-red-500`, `bg-blue-500`, `bg-purple-500`, `bg-teal-500`, etc.  
**Count:** ~100+ files  
**Severity:** HIGH

These are the most visually jarring violations. A user on "earthy" theme seeing `bg-purple-600` on a community badge or `bg-teal-500` on a travel element completely breaks the palette.

**Top offending colors:**
- `bg-emerald-500`, `text-emerald-500`, `bg-green-500`, `text-green-500` — ~40+ files
- `bg-red-500`, `text-red-500`, `bg-rose-500`, `text-rose-500` — ~30+ files
- `bg-blue-500`, `text-blue-500`, `bg-sky-500` — ~20+ files
- `bg-purple-500`, `text-purple-500`, `bg-violet-500` — ~15+ files
- `bg-teal-500`, `text-teal-500`, `bg-cyan-500` — ~10+ files
- `bg-orange-500`, `text-orange-500`, `bg-amber-500` — ~10+ files

**Notable files:**
- `src/pages/admin/**/*.tsx` — Admin panels are FULL of `bg-blue-50`, `text-blue-600`, `bg-green-50`, `text-green-600` for status badges
- `src/components/feature/DebugPanel.tsx` — Heavy use of `bg-green`, `bg-red`, `bg-blue` for debug states
- `src/components/feature/CompatBadge.tsx` — Likely uses green/red for yes/no
- `src/components/feature/HealthScore*.tsx` — Color-coded health bands
- `src/pages/rig-hub/**/*.tsx` — Component status colors
- `src/components/feature/TierBadge.tsx` — Role tier colors
- `src/components/feature/SafetyModeToggle.tsx` — Safety states

### Category C: Inline Style Objects (`style={{ backgroundColor: ..., color: ... }}`) — HIGH
**Impact:** Every component using inline styles with raw hex/rgb  
**Count:** ~500+ files, thousands of occurrences  
**Severity:** HIGH

This is the biggest category by volume. Every time a developer wrote `style={{ color: "#16a34a" }}` or `style={{ background: "#dbeafe" }}` instead of using a CSS variable, they created a theme leak.

**Common patterns:**
1. `style={{ color: "#16a34a" }}` — emerald green for "good" states
2. `style={{ color: "#dc2626" }}` — red for "bad" states
3. `style={{ background: "#dbeafe" }}` — blue tint backgrounds
4. `style={{ background: "#dcfce7" }}` — green tint backgrounds
5. `style={{ background: "#fef3c7" }}` — amber tint backgrounds
6. `style={{ background: "#f3e8ff" }}` — purple tint backgrounds
7. `style={{ color: "#0891b2" }}` — cyan for info
8. `style={{ background: "rgba(34,197,94,0.12)" }}` — emerald translucent
9. `style={{ background: "#f8f7f4" }}` — surface color hardcoded
10. `style={{ borderColor: "rgba(0,0,0,0.08)" }}` — hardcoded neutrals

**Heavy-hitters by file:**
| File | Estimated Inline Color Occurrences |
|---|---|
| `src/pages/project-hub/page.tsx` | ~200+ |
| `src/pages/admin/page.tsx` | ~60+ |
| `src/pages/moderation/page.tsx` | ~30+ |
| `src/components/feature/EditSystemModal.tsx` | ~120+ |
| `src/components/feature/CommandPalette.tsx` | ~75+ |
| `src/components/feature/GTDCaptureInbox.tsx` | ~95+ |
| `src/components/feature/LocationWizardModal.tsx` | ~140+ |
| `src/pages/rig-hub/components/*.tsx` | ~50+ each |
| `src/pages/profile/components/*.tsx` | ~30+ each |
| `src/pages/loads/components/*.tsx` | ~25+ each |
| `src/pages/trip-planner/components/*.tsx` | ~30+ each |

### Category D: Tailwind Arbitrary Values (`bg-[#...]`, `text-[#...]`) — MEDIUM-HIGH
**Impact:** Quick-and-dirty color choices that bypass the theme system  
**Count:** ~200+ files  
**Severity:** MEDIUM-HIGH

Examples found:
- `bg-[#111]`, `bg-[#1a1a1a]`, `bg-[#141414]` — dark backgrounds
- `text-[#f97316]` — orange text
- `bg-[#f0ece4]`, `bg-[#e8e3da]` — surface tones
- `border-[#e0dbd0]` — border colors
- `from-[#...]`, `to-[#...]` — gradient stops

**Notable files:**
- `src/pages/home/components/SlideShow.tsx` — 132 occurrences (!)
- `src/pages/compare/page.tsx` — 144 occurrences
- `src/pages/monitoring-connect/page.tsx` — 71+ occurrences
- `src/pages/solar-forecast/page.tsx` — 58+ occurrences
- `src/pages/admin/**/*.tsx` — 20-50 each
- `src/pages/campsites/page.tsx` — 142 occurrences

### Category E: Tier / Badge / Role Colors — MEDIUM
**Impact:** User-facing role/tier badges that should feel thematic  
**Count:** ~15 files  
**Severity:** MEDIUM

The `TIER_BADGE` object in `Navbar.tsx` is the poster child:
```ts
const TIER_BADGE = {
  scout:     { bg: "#f0ece4", color: "#7a8a7c", label: "Scout" },
  builder:   { bg: "#dbeafe", color: "#2563eb", label: "Builder" },
  traveller: { bg: "#dcfce7", color: "#16a34a", label: "Traveller" },
  vanlifer:  { bg: "#fef3c7", color: "#d97706", label: "Vanlifer" },
  fleet:     { bg: "#f3e8ff", color: "#9333ea", label: "Fleet" },
  admin:     { bg: "#dcfce7", color: "#059669", label: "Admin" },
  free:      { bg: "#f0ece4", color: "#7a8a7c", label: "Scout" },
};
```

This is used for user role badges across the navbar, profile, and community. **Purple (`#9333ea`) for Fleet and blue (`#2563eb`) for Builder** will look completely out of place in the Outback or Coastal NSW theme.

**Other badge color systems:**
- `src/components/feature/CompatBadge.tsx` — compatibility yes/no
- `src/components/feature/VerificationBadge.tsx` — verified status
- `src/components/feature/SkillLevelBadge.tsx` — beginner/intermediate/advanced
- `src/components/feature/TierBadge.tsx` — tier display
- `src/components/feature/ExpertBadge.tsx` — expert indicator
- `src/components/feature/ContributorTierBadge.tsx` — contributor levels
- `src/pages/admin/components/users/UserBadges.tsx` — admin user badges

### Category F: Animation Keyframes with Hardcoded Colors — MEDIUM
**Impact:** Animations that use colors not in the theme system  
**Count:** ~20+ keyframes in `index.css`  
**Severity:** MEDIUM

| Animation | Hardcoded Color |
|---|---|
| `powerSurge` | `rgba(200,134,10,0.5)` |
| `selectionFlash` | `rgba(200,134,10,0.6)` |
| `healthPulseOrange` | `rgba(249,115,22,0.25)` |
| `cardEnter` | None (safe) |
| `revealFadeUp` | None (safe) |
| `confettiExplode` | None (safe, uses transforms only) |

### Category G: Mock Data with Colors — LOW (Acceptable)
**Impact:** Demo data, fake UI previews  
**Count:** ~50 files  
**Severity:** LOW

Mock data files in `src/mocks/` often include realistic-looking color values to make demos look good. These don't need to be theme-aware because they're static data. However, if mock data is being used in production (which some is), it creates inconsistent visuals.

**Files:**
- `src/mocks/guestBuilds/*.ts` — Guest build mock colors
- `src/mocks/buildHub.ts` — Build hub demo data
- `src/mocks/achievements.ts` — Achievement badge colors
- `src/mocks/searchIndex.ts` — Search result colors
- `src/mocks/platformForum.ts` — Forum demo data
- `src/mocks/learnDashboard.ts` — Dashboard demo colors
- `src/mocks/marketplace.ts` — Listing mock data
- `src/mocks/rulesRegistry.ts` — Rule category colors

### Category H: Dark Mode Overrides — MEDIUM
**Impact:** Dark mode has its own set of hardcoded colors  
**Count:** ~30 overrides in `index.css`  
**Severity:** MEDIUM

The `[data-theme="dark"]` section in `index.css` hardcodes many dark equivalents:
- `#1a2b1c` for card backgrounds
- `#0f1a10` for body background
- `#e8f0e9` for text
- `#9ab09d` for muted text
- `#6b8070` for subtle text
- `#2a3d2c` for SOC slider
- `#243528` for skeleton shimmer

These should ideally be driven by dark variants of the semantic tokens, not hardcoded hex values.

### Category I: Print Styles — LOW (Acceptable)
**Impact:** Print media overrides  
**Count:** ~20 in `index.css`  
**Severity:** LOW

Print styles deliberately override colors for ink savings. This is standard practice and acceptable. The hardcoded values here are intentional.

---

## 4. Severity Matrix

| Severity | Definition | Count | Sprint Priority |
|---|---|---|---|
| **CRITICAL** | Foundation layer (`index.css` root vars, base tokens) — affects every page | ~60 | Sprint 1 |
| **HIGH** | Named Tailwind classes (`bg-green-500`, `text-red-500`) — visually jarring, widespread | ~200+ | Sprint 1-2 |
| **HIGH** | Inline style objects with hex/rgb in shared components — breaks theme on many pages | ~2000+ | Sprint 2-4 |
| **MEDIUM-HIGH** | Tailwind arbitrary values (`bg-[#...]`) — bypasses theme | ~400+ | Sprint 3-5 |
| **MEDIUM** | Tier/badge colors, animation keyframes, dark mode overrides | ~100+ | Sprint 4-6 |
| **LOW** | Mock data, print styles, one-off page illustrations | ~100+ | Sprint 6+ (optional) |

---

## 5. What Should Stay Hardcoded

Not every hardcoded color is a bug. These are legitimate:

| Color | Reason |
|---|---|
| `--color-danger` (`#ef4444`) | Functional safety signal. "Danger" should be red across ALL themes for universal recognition. |
| `--color-warning` (`#f97316`) | Functional caution signal. Orange/amber traffic-light meaning is universal. |
| Print styles | Print output needs static, ink-efficient colors. |
| Pure black/white for contrast | `color: #fff` on dark buttons, `color: #000` on light overlays — when used for accessibility contrast. |
| `rgba(0,0,0,0.08)` borders | Subtle borders that are truly neutral (though could be `var(--color-ink-faint)` at 8% opacity). |
| Mock/demo data | Static content that needs to look realistic but isn't user-customizable. |

**Recommendation:** Create a `--color-info` token (currently missing) and keep `--color-danger` and `--color-warning` as functional hardcoded colors, but document them clearly as "intentionally outside the theme system."

---

## 6. Recommended New CSS Tokens

Based on the audit, the theme system is missing some tokens that would cover most violations:

```css
/* Functional status (intentionally outside theme) */
--color-danger: #ef4444;
--color-danger-10: rgba(239, 68, 68, 0.08);
--color-danger-20: rgba(239, 68, 68, 0.20);
--color-warning: #f97316;
--color-warning-10: rgba(249, 115, 22, 0.08);
--color-warning-20: rgba(249, 115, 22, 0.20);

/* NEW — Info token */
--color-info: var(--color-c6);        /* cool/accent */
--color-info-10: var(--color-c6-10);
--color-info-20: var(--color-c6-20);

/* NEW — Semantic badge backgrounds */
--color-badge-bg: color-mix(in srgb, var(--color-c1) 10%, var(--color-surface));
--color-badge-text: var(--color-c1);

/* NEW — Dark mode as semantic variants */
--color-surface-dark: #0f1a10;        /* or derived */
--color-card-dark: #1a2b1c;
--color-ink-dark: #e8f0e9;
--color-ink-muted-dark: #9ab09d;
```

---

## 7. Sprint Plan

### Sprint 1: CSS Foundation Fix (Days 1–3)
**Goal:** Fix `index.css` so the entire site has a clean foundation.

| Task | Files | Effort |
|---|---|---|
| Replace body background with token | `index.css` | 5 min |
| Replace all `#fff` / `white` in utility classes with `var(--color-card)` | `index.css` | 30 min |
| Replace dashboard tokens with semantic tokens | `index.css` | 15 min |
| Wire `--color-travel`, `--color-community`, `--color-help` to theme | `index.css` | 15 min |
| Add `--color-info` and alpha variants | `index.css` | 15 min |
| Replace animation keyframe hardcoded colors with tokens | `index.css` | 30 min |
| Replace skeleton shimmer colors with tokens | `index.css` | 10 min |
| Fix SOC slider fallback color | `index.css` | 5 min |
| Add status-bg-info using new token | `index.css` | 5 min |
| Dark mode: replace hardcoded hex with semantic dark variants | `index.css` | 45 min |
| Build check & visual regression | Full site | 30 min |

**Deliverable:** `index.css` is 100% theme-aware (except functional danger/warning + print styles).

---

### Sprint 2: High-Impact Shared Components (Days 4–7)
**Goal:** Fix the components that appear on almost every page.

| Task | Files | Effort |
|---|---|---|
| Fix `Navbar.tsx` — ExpertsOnlineDot, TIER_BADGE, offload badge, sign out colors | `Navbar.tsx` | 2 hrs |
| Fix `TierBadge.tsx` — role colors | `TierBadge.tsx` | 30 min |
| Fix `CompatBadge.tsx` — yes/no colors | `CompatBadge.tsx` | 20 min |
| Fix `VerificationBadge.tsx` | `VerificationBadge.tsx` | 20 min |
| Fix `SkillLevelBadge.tsx` | `SkillLevelBadge.tsx` | 20 min |
| Fix `HealthScoreCard.tsx` + `HealthScoreCelebration.tsx` | `HealthScore*.tsx` | 1 hr |
| Fix `SystemStatusOrb.tsx` | `SystemStatusOrb.tsx` | 15 min |
| Fix `StatusBarBand.tsx` | `StatusBarBand.tsx` | 15 min |
| Fix `DebugPanel.tsx` — heavy debug colors | `DebugPanel.tsx` | 45 min |
| Fix `BannerAlert.tsx` | `BannerAlert.tsx` | 20 min |
| Fix `Badge.tsx` | `Badge.tsx` | 20 min |
| Fix `Pill.tsx` | `Pill.tsx` | 15 min |
| Fix `Button.tsx` | `Button.tsx` | 15 min |
| Fix `Card.tsx` | `Card.tsx` | 15 min |
| Fix `ModalShell.tsx` | `ModalShell.tsx` | 15 min |
| Fix `EmptyState.tsx` | `EmptyState.tsx` | 15 min |
| Fix `PageSkeleton.tsx` | `PageSkeleton.tsx` | 15 min |
| Fix `ToastContext.tsx` / `UnifiedToast.tsx` | Toast files | 30 min |
| Fix `SocGauge.tsx` | `SocGauge.tsx` | 20 min |
| Fix `ProgressRing.tsx` | `ProgressRing.tsx` | 15 min |
| Fix `Sparkline.tsx` | `Sparkline.tsx` | 15 min |
| Fix `LiveIndicator.tsx` | `LiveIndicator.tsx` | 15 min |
| Build check | Full site | 30 min |

**Deliverable:** All shared base/feature components use theme tokens.

---

### Sprint 3: Admin & Moderation Panels (Days 8–10)
**Goal:** Fix the admin and moderation UIs which are the worst Tailwind named-color offenders.

| Task | Files | Effort |
|---|---|---|
| Fix all admin tab components | `src/pages/admin/components/*.tsx` | 6 hrs |
| Fix admin page shell | `src/pages/admin/page.tsx` | 30 min |
| Fix moderation tab components | `src/pages/moderation/components/*.tsx` | 4 hrs |
| Fix moderation page | `src/pages/moderation/page.tsx` | 30 min |
| Fix tester toolbar | `TesterToolbar.tsx` | 30 min |
| Build check | Admin/Mod pages | 30 min |

**Deliverable:** Admin and moderation UIs respect the active theme.

---

### Sprint 4: High-Traffic User Pages (Days 11–14)
**Goal:** Fix the pages users spend the most time on.

| Task | Files | Effort |
|---|---|---|
| Fix Home page + all sub-components | `src/pages/home/**/*.tsx` | 4 hrs |
| Fix Rig Hub + all tabs/components | `src/pages/rig-hub/**/*.tsx` | 5 hrs |
| Fix Profile page + all tabs | `src/pages/profile/**/*.tsx` | 3 hrs |
| Fix Loads page + all components | `src/pages/loads/**/*.tsx` | 3 hrs |
| Fix Trip Planner + components | `src/pages/trip-planner/**/*.tsx` | 3 hrs |
| Fix Community Hub + components | `src/pages/community-hub/**/*.tsx` | 2 hrs |
| Fix Learn Hub + components | `src/pages/learn-hub/**/*.tsx` | 2 hrs |
| Fix Travel Hub + components | `src/pages/travel-hub/**/*.tsx` | 2 hrs |
| Build check | All user pages | 1 hr |

**Deliverable:** All primary user-facing pages are theme-aware.

---

### Sprint 5: Tools, Calculators & Wizard (Days 15–18)
**Goal:** Fix the tool pages and wizard flow.

| Task | Files | Effort |
|---|---|---|
| Fix wizard shell + all step components | `src/components/feature/wizard/**/*.tsx` | 4 hrs |
| Fix Cable Checker | `src/pages/cable-checker/**/*.tsx` | 1 hr |
| Fix Panel Checker | `src/pages/panel-checker/page.tsx` | 45 min |
| Fix Inverter Sizer | `src/pages/inverter-sizer/page.tsx` | 45 min |
| Fix MPPT Sizer | `src/pages/mppt-sizer/page.tsx` | 45 min |
| Fix DC-DC Sizer | `src/pages/dcdc-sizer/page.tsx` | 45 min |
| Fix Monitoring Selector | `src/pages/monitoring-selector/page.tsx` | 45 min |
| Fix Wire Guide | `src/pages/wire-guide/**/*.tsx` | 2 hrs |
| Fix Setup page + components | `src/pages/setup/**/*.tsx` | 2 hrs |
| Fix Component Wizard | `src/pages/component-wizard/**/*.tsx` | 1 hr |
| Fix new-rig flow (BridgePage, GoalSelector, etc.) | `src/pages/new-rig/**/*.tsx` | 1 hr |
| Build check | Tool pages | 1 hr |

**Deliverable:** All calculator and tool pages are theme-aware.

---

### Sprint 6: Remaining Pages & Polish (Days 19–22)
**Goal:** Clean up everything else.

| Task | Files | Effort |
|---|---|---|
| Fix Campsites page | `src/pages/campsites/**/*.tsx` | 1.5 hrs |
| Fix Marketplace | `src/pages/marketplace/**/*.tsx` | 1.5 hrs |
| Fix Community pages (Q&A, feed, digest) | `src/pages/community/**/*.tsx` | 2 hrs |
| Fix Pricing + success | `src/pages/pricing/**/*.tsx` | 45 min |
| Fix Features page | `src/pages/features/**/*.tsx` | 1 hr |
| Fix Auth/Signup pages | `src/pages/auth/page.tsx`, `signup/page.tsx` | 45 min |
| Fix About, FAQ, Terms, Privacy | Static pages | 1 hr |
| Fix Changelog | `src/pages/changelog/**/*.tsx` | 30 min |
| Fix Support/Consult | Support pages | 30 min |
| Fix Search Experiment | `src/pages/search-experiment/page.tsx` | 30 min |
| Fix remaining hooks/lib files | `src/hooks/*.ts`, `src/lib/*.ts` | 1 hr |
| Build check | Full site | 1 hr |

**Deliverable:** Entire codebase is theme-aware.

---

### Sprint 7: Automation & Enforcement (Days 23–25)
**Goal:** Prevent regression.

| Task | Deliverable | Effort |
|---|---|---|
| Create ESLint rule to ban hardcoded colors in TSX | `eslint-rules/no-hardcoded-colors.js` | 2 hrs |
| Add rule to `eslint.config.ts` | Config update | 15 min |
| Create allowed-list for legitimate cases (danger, warning, print) | Allowlist config | 30 min |
| Run lint across entire `src/` | Lint report | 30 min |
| Fix any remaining lint violations | Cleanup | 2 hrs |
| Add CI check for color violations | Build pipeline | 30 min |
| Document the color system for future devs | `docs/COLOR_SYSTEM.md` | 1 hr |
| Build check | Full site | 30 min |

**Deliverable:** Hardcoded colors are blocked by ESLint. Only theme tokens and functional colors are allowed.

---

## 8. Total Effort Estimate

| Sprint | Duration | Effort (hrs) |
|---|---|---|
| Sprint 1: CSS Foundation | 3 days | ~4 hrs |
| Sprint 2: Shared Components | 4 days | ~8 hrs |
| Sprint 3: Admin/Mod | 3 days | ~12 hrs |
| Sprint 4: User Pages | 4 days | ~24 hrs |
| Sprint 5: Tools/Wizard | 4 days | ~14 hrs |
| Sprint 6: Remaining Pages | 4 days | ~10 hrs |
| Sprint 7: Automation | 3 days | ~6 hrs |
| **TOTAL** | **25 days** | **~78 hrs** |

**Risk-adjusted estimate:** ~90–100 hours (accounting for unexpected coupling, test fixes, and visual regression).

---

## 9. Quick Wins (Can Do Immediately)

These are low-effort, high-impact fixes that can be done in ~2 hours total:

1. **Fix `index.css` root tokens** — Body bg, card-one-mind bg, pagination active color, toggle thumb, tooltip colors
2. **Fix `Navbar.tsx` TIER_BADGE** — Map role colors to theme tokens instead of hardcoded hex
3. **Fix `Navbar.tsx` offload badge** — `#ef4444` → `var(--color-danger)`
4. **Fix `Navbar.tsx` ExpertsOnlineDot** — `#16a34a` → `var(--color-success)`
5. **Fix `BridgePage.tsx` CTA** — Already mostly good, just verify no stray hardcoded colors
6. **Fix `DebugPanel.tsx`** — Replace `bg-green`, `bg-red`, `bg-blue` with theme tokens
7. **Add `--color-info` token** — Map to `var(--color-c6)` and replace all `#0891b2` usage

---

## 10. Files That Are Actually Fine

These files already use the theme system correctly and don't need changes:

- `src/lib/palette.ts` — Theme definition (supposed to have hex values)
- `src/lib/themePalettes.ts` — Palette data (supposed to have hex values)
- `src/pages/new-rig/components/BridgePage.tsx` — Uses `var(--color-*)` throughout
- `src/hooks/usePalette.ts` — Correctly consumes theme
- Most files using `usePalette()` + `palette.primary`, `palette.learn`, etc.

---

## 11. Conclusion

The theme system architecture is **sound** — the `c1-c7` slot system + semantic aliases (`--color-learn`, `--color-build`, etc.) is the right approach. The problem is purely in **application-layer discipline**. Hundreds of components use inline styles and Tailwind named classes that bypass the theme entirely.

**The fix is mechanical, not architectural.** No redesign of the theme system is needed. What IS needed is:
1. A comprehensive sweep replacing hardcoded colors with theme tokens
2. An ESLint rule to prevent regression
3. Clear documentation on what colors MUST stay hardcoded (danger, warning) vs what MUST use the theme

**Recommendation:** Start with Sprint 1 (CSS foundation) + the Quick Wins immediately. That alone will fix ~30% of the visual inconsistency. Then proceed through Sprints 2–7 systematically.

---

*End of audit report.*