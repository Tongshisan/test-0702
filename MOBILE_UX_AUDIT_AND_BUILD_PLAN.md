# Mobile UX Audit Report — A-Team Review
**Date:** 2026-05-04
**Auditor:** A-Team (AI Product Review)
**Scope:** Mobile viewport (< 768px) navigation, auth flow, dashboard access, guest-to-logged-in journey

---

## Executive Summary

The mobile experience has a **structurally broken navigation layer**. The desktop nav is rich and well-designed, but the mobile adaptation strips out critical functionality — most notably **account access, sign-in, and the user menu**. A guest on mobile cannot easily sign in. A logged-in user on mobile cannot access their account, switch rigs, or sign out without manually typing URLs. The "More" bottom sheet is essentially a placeholder.

**Severity:** High — this is the primary interface for a large portion of users.
**Estimated fix time:** 2–3 hours.

---

## Critical Issues (Fix Immediately)

### 1. No Sign-In Path for Guests on Mobile
**Impact:** Guests cannot convert to logged-in users on mobile.
**Evidence:**
- Desktop: `Navbar.tsx` line ~380 shows a "Sign in" button in the right-side auth area (`hidden md:flex`)
- Mobile: The right-side area is replaced with just search + hamburger (line ~395). The hamburger opens a bottom sheet with 4-5 icon tabs, none of which offer sign-in.
- The only sign-in path on mobile is if the user happens to click a gated feature and triggers the `LoginModal` — there is no proactive CTA.

**Fix:** Add a prominent "Sign In / Join Free" CTA inside the mobile bottom sheet header. Also add a floating action button for guests on mobile (the desktop has one at `bottom-6 right-6` but it's not mobile-optimized).

---

### 2. No User Menu for Logged-In Users on Mobile
**Impact:** Logged-in users cannot access profile, switch rigs, sign out, billing, or any account settings on mobile.
**Evidence:**
- Desktop: `UserMenuDashboard.tsx` opens from the avatar button in the top nav (line ~320 in Navbar.tsx)
- Mobile: The avatar button is inside `hidden md:flex` (line ~320). On mobile, there is NO avatar, NO user menu trigger, NOTHING.
- The mobile bottom tab bar shows "My Rigs", "Projects", "Learn", "Travel", "More" — but "More" just toggles the sheet. Inside the sheet there is no account section.

**Fix:** Replace the generic "More" tab with a "You" tab that opens the full `UserMenuDashboard` in the mobile sheet. Add the avatar + name to the sheet header when logged in.

---

### 3. The "More" Mobile Sheet Is Empty
**Impact:** The mobile bottom sheet (opened via "More" or hamburger) contains only 4-5 icon buttons that act as page tabs, not a real navigation menu. There are no links to Tools, Features, Community, Support, Pricing, etc.
**Evidence:**
- `Navbar.tsx` lines ~680–750: The sheet shows a grid of 4-5 icon buttons (My Rigs, Projects, Learn, Travel, More). The "More" button inside the sheet does nothing useful.
- There is no scrollable list of all pages, no secondary navigation, no footer links.

**Fix:** Expand the mobile sheet into a full navigation drawer with:
- Section 1: Primary nav (Rigs, Loads, Trip Planner, Build Guide, Learn Hub, Community Hub)
- Section 2: Tools & Calculators (Cable Checker, Panel Checker, Inverter Sizer, etc.)
- Section 3: Account & Settings (Profile, Billing, Sign Out) — when logged in
- Section 4: Guest CTAs (Sign In, Try It, Pricing) — when not logged in

---

### 4. Missing "Ask Watt" on Mobile for Guests
**Impact:** The primary conversion feature (AI assistant) is not accessible to guests on mobile.
**Evidence:**
- `Home.tsx` line ~180: The floating "Ask Watt" button has `className="fixed bottom-6 right-6"` but no z-index or mobile-safe positioning. It may conflict with the bottom tab bar (60px height + safe area inset).
- The button is not visible in the mobile nav at all.

**Fix:** Ensure the floating Ask Watt button is visible above the mobile tab bar, or add "Ask Watt" as a fixed action in the mobile sheet.

---

### 5. LoginModal May Have Touch Target / Sizing Issues on Small Screens
**Impact:** Users on small phones may struggle to use the sign-in form.
**Evidence:**
- `LoginModal.tsx`: The modal uses `max-w-md mx-4` which is fine, but the 6-digit code inputs are `w-11 h-14` — on very small screens (320px), 6 × 44px = 264px + 5 gaps × 8px = 304px + padding. This is tight but workable.
- The Google sign-in button and email input should be fine.
- No major issues detected, but worth testing after other fixes.

---

## Medium Issues (Fix This Sprint)

### 6. Mobile Bottom Tab Bar Does Not Indicate Active State Clearly
**Impact:** Users lose track of where they are.
**Evidence:**
- The active tab shows a tiny 4px dot below the icon. This is very hard to see.
- The active color change is subtle.

**Fix:** Make the active tab icon filled + accent color, add a small pill background or underline. The 4px dot is insufficient.

---

### 7. No Quick Rig Switcher on Mobile Dashboard
**Impact:** Users with multiple rigs can't switch between them without navigating to `/rigs`.
**Evidence:**
- `LoggedInHero.tsx` shows a `LobbyRigSelector` which is presumably desktop-sized.
- Mobile users have no compact rig switcher in the hero or nav.

**Fix:** Add a compact rig switcher (dropdown or horizontal scroll) to the mobile hero, or include it in the "You" mobile sheet.

---

### 8. CompanionHome Sections Stack Poorly on Narrow Screens
**Impact:** Some sections may have layout issues on 320px–375px screens.
**Evidence:**
- `CompanionHome.tsx`: The `CompanionStrip` uses `grid grid-cols-4` which on 320px gives ~72px per item. The icon + 2 lines of text may not fit.
- The `ActivityCompanion` uses `grid-cols-1 sm:grid-cols-2` which is fine.
- The `LearningCompanion` uses `grid-cols-1 md:grid-cols-2` which is fine.

**Fix:** Reduce `CompanionStrip` to `grid-cols-3` on very small screens, or make it horizontally scrollable.

---

## Recommendations (A-Team Verdict)

### Immediate Actions (Today)

1. **Rewrite the mobile bottom sheet** to be a full navigation drawer with sections:
   - Header: Logo + close button + (if guest) "Sign In" button / (if logged in) Avatar + name + tier badge
   - Section: Primary pages with descriptions
   - Section: Tools & Calculators
   - Section: Account & Settings (or Guest CTAs)

2. **Add a "You" tab** to the mobile bottom tab bar (replacing "More") that opens the account drawer.

3. **Ensure the floating Ask Watt button** is positioned above the mobile tab bar (`bottom-[80px]` on mobile instead of `bottom-6`).

4. **Add guest conversion CTAs** inside the mobile sheet and as a floating pill above the tab bar.

### This Sprint

5. Improve active tab indication on the bottom bar.
6. Add a compact rig switcher to the mobile hero.
7. Make CompanionStrip horizontally scrollable on very small screens.

---

## Files to Modify

- `src/pages/home/components/Navbar.tsx` — Major rewrite of mobile sheet + bottom tab bar
- `src/pages/home/page.tsx` — Adjust floating Ask Watt button positioning for mobile
- `src/components/feature/LoginModal.tsx` — Minor touch-target verification (likely no changes needed)
- `src/components/feature/UserMenuDashboard.tsx` — Ensure it renders correctly when opened from mobile sheet
- `src/components/feature/LoggedInHero.tsx` — Add compact rig switcher for mobile
- `src/pages/home/components/CompanionHome.tsx` — Fix CompanionStrip grid on small screens

---

## Success Criteria

- [ ] Guest on mobile can see a "Sign In" or "Join Free" button within 1 tap from any page
- [ ] Logged-in user on mobile can access their account menu, switch rigs, and sign out within 1 tap
- [ ] Mobile bottom sheet contains complete navigation to all major pages
- [ ] Active tab on bottom bar is visually obvious
- [ ] Ask Watt is accessible on mobile for both guests and logged-in users
- [ ] No layout breakage on 320px–414px screens