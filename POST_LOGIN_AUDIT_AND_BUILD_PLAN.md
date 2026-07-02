# Post-Login Landing Page (/)
## Full Audit Report + Recommendations + Build Plan

**Date:** 2026-05-03  
**Audited by:** A-Team (AI Engineering Partner)  
**Status:** CRITICAL — Main user landing page serving incorrect experience

---

## 1. EXECUTIVE SUMMARY

The post-login homepage (`/`) is currently showing **demo/preview data to real logged-in users**, creating a confusing experience where users see fake system health scores, fake build progress, and a "Preview Mode" banner even though they have a real account. Additionally, the primary CTA "Start My Build" sends users to the load calculator (`/loads`) instead of the actual rig creation flow. There is no distinct experience for first-time users vs. returning users with no rig vs. returning users with an active rig.

**Impact:** High. This is the page every returning user sees first. It currently undermines trust by showing fake data and sends users to the wrong starting point.

---

## 2. BUGS & ISSUES DISCOVERED

### Issue A: Demo Notifications Injected for All Free Users
**File:** `src/App.tsx` (lines ~640 and ~670)  
**Code:**
```tsx
function DemoNotificationSeeder() {
  const { user, profile, authReady } = useAuth();
  useEffect(() => {
    if (!authReady) return;
    const role = profile?.role ?? (user ? "free" : "unauthenticated");
    const isPaid = ["builder", "traveller", ...].includes(role);
    if (!isPaid) { seedDemoNotifications(); }  // ← BUG
  }, [authReady, user, profile]);
  return null;
}
```
**Problem:** Any logged-in user on the free "Scout" tier gets fake demo notifications seeded into their notification bell every session. This makes the notification system feel like a toy.

### Issue B: Demo Data Timestamp Refresher Runs for Everyone
**File:** `src/App.tsx` (lines ~670)  
**Code:** `DemoDataRefresher` calls `refresh_demo_timestamp` RPC on demo rows every session.  
**Problem:** This is a background process that exists solely to keep demo data looking fresh. It should not run for logged-in users at all.

### Issue C: Preview Mode Banner Shows for Logged-In Users
**File:** `src/pages/home/page.tsx` (lines ~181–280)  
**Problem:** If `sessionStorage` contains `watt_preview_active` or `watt_preview_data`, the homepage injects a preview system into localStorage, sets `isPreviewMode=true`, and shows a sticky green "Preview: [System Name]" banner — **even when the user is logged in and has real systems**. The banner says "This is sample data" which is embarrassing for a returning user.

### Issue D: New User Hero Sends to /loads Instead of Rig Creation
**File:** `src/components/feature/LoggedInHero.tsx` (~line 375)  
**Code:**
```tsx
action: "Start My Build — Free",
onAction: () => navigate("/loads"),
```
**Problem:** The "Start My Build" CTA navigates to `/loads` (the load calculator), not the wizard or rig hub. Users who haven't created a rig yet should be sent to `/rigs` or the wizard flow to actually create their build profile first. `/loads` is a tool *within* a rig, not the starting point.

### Issue E: CompanionHome Uses Fake Preview Data
**File:** `src/pages/home/components/CompanionHome.tsx` (~line 860)  
**Code:**
```tsx
setContext({
  stage: isPreview ? "active_builder" : (loaded.length > 0 ? "active_builder" : "new_user"),
  buildProgress: isPreview ? 35 : buildProgress,
  healthScore: isPreview ? 65 : null,
  ...
});
```
**Problem:** When `isPreview=true`, `CompanionHome` literally hardcodes `buildProgress: 35` and `healthScore: 65` — fake numbers that appear in the UI as if they're real. The `HeroMoment` then renders a "Building momentum — 35% complete" card with a progress bar.

### Issue F: No Distinct First-Time vs Returning-No-Rig Experience
**File:** `src/components/feature/LoggedInHero.tsx` (~line 680)  
**Code:**
```tsx
if (data.stage === "first_visit" || data.stage === "new_user" || isPreview) {
  return <NewUserHero ... />;
}
```
**Problem:** `first_visit` and `new_user` are collapsed into the same generic hero. A user who just signed up 10 minutes ago sees the same thing as someone who signed up 2 days ago and hasn't started a build. There's no "Welcome, here's your first step" onboarding moment.

### Issue G: "Create My Rig" in SampleRigBanner Points to /loads
**File:** `src/components/feature/SampleRigBanner.tsx` (~line 95)  
**Code:** `<Link to="/loads">Create My Rig</Link>`  
**Problem:** Same as Issue D — the sample banner also sends users to the load calculator instead of rig creation.

### Issue H: LoggedInHero and CompanionHome Overlap
**Problem:** `LoggedInHero` already shows: greeting, rig selector, operational dashboard, quick actions grid. Then `CompanionHome` immediately below shows: HeroMoment (another greeting + CTA), CompanionStrip (another quick actions grid), EnergyDeepDive, etc. This creates two "dashboards" stacked on top of each other with duplicated concepts.

---

## 3. RECOMMENDATIONS

### Rec 1: Gate ALL Demo Data to Logged-Out Users Only
- `DemoNotificationSeeder` should only run when `!user` (guests)
- `DemoDataRefresher` should only run when `!user`
- If a demo system exists in localStorage for a guest, that's fine. Once they log in, it should be migrated or discarded — never displayed as "preview" on top of their real account.

### Rec 2: Remove Preview Mode from Logged-In Homepage
- In `Home.tsx`, the `isPreviewMode` check should be gated: `if (!user && isPreview)` — only guests should see the Watt preview injection.
- If a logged-in user somehow has preview data in sessionStorage, clear it on login and do NOT inject it into their system data.

### Rec 3: Create Three Distinct Post-Login Experiences

| State | Condition | Hero Content | CTA |
|-------|-----------|------------|-----|
| **First-time** (< 2h since signup, 0 systems) | `daysSinceJoin < 0.1 && systems.length === 0` | "Welcome! Let's build your first off-grid system" | "Start My Build →" → `/rigs` |
| **Returning, no rig** (> 2h, 0 systems) | `systems.length === 0` | "You haven't started a build yet" | "Create My Rig →" → `/rigs` |
| **Returning with rig** (1+ systems) | `systems.length > 0` | "Good morning, [name] — [Rig Name] is ready" | Contextual (continue build, plan trip, etc.) |

### Rec 4: Fix All "Start My Build" CTAs to Point to /rigs
- `LoggedInHero.tsx` — change `navigate("/loads")` to `navigate("/rigs")`
- `SampleRigBanner.tsx` — change `to="/loads"` to `to="/rigs"`
- `CompanionHome.tsx` `HeroMoment` — change `navigate("/loads")` to `navigate("/rigs")`

### Rec 5: Unify the Dashboard — Single Source of Truth
- `LoggedInHero` should be the ONLY hero/dashboard for users with rigs. It already has: greeting, operational dashboard, quick actions.
- `CompanionHome` should be a **supplement** below it, not a second dashboard. Remove the `HeroMoment` from `CompanionHome` (it's duplicative). Keep: EnergyDeepDive, CommunityCompanion, LearningCompanion, ActivityCompanion.
- Remove the `isPreview` prop from `CompanionHome` entirely. If a logged-in user has 0 systems, they should not see `CompanionHome` at all — they should see the "No rig yet" state from `LoggedInHero`.

### Rec 6: Remove Hardcoded Fake Data
- In `CompanionHome`, remove the `buildProgress: isPreview ? 35 : buildProgress` and `healthScore: isPreview ? 65 : null` hardcoding. If there's no real data, show a null state or don't show those sections.

---

## 4. BUILD PLAN

### Phase 1: Stop the Bleeding (Immediate — 1 session)
1. **Gate demo seeders to guests only** — edit `App.tsx` to wrap `DemoNotificationSeeder` and `DemoDataRefresher` behind `!user`
2. **Remove preview injection for logged-in users** — edit `Home.tsx` to skip `isPreviewMode` when `user` exists
3. **Remove preview banner from logged-in view** — same as above
4. **Build check** — verify no demo banners/notifications appear on login

### Phase 2: Fix Navigation (1 session)
1. **Change all "Start My Build" CTAs** from `/loads` to `/rigs`
2. **Fix SampleRigBanner** CTA from `/loads` to `/rigs`
3. **Fix HeroMoment in CompanionHome** CTA from `/loads` to `/rigs`
4. **Build check** — verify CTAs navigate correctly

### Phase 3: Three-State Homepage (2 sessions)
1. **Rewrite `LoggedInHero` branching logic** to distinguish:
   - `first_visit` (< 2h since signup, 0 systems) → celebratory welcome + wizard CTA
   - `new_user` (> 2h, 0 systems) → "You haven't started a build" + clear CTA
   - `has_rigs` → existing operational dashboard
2. **Remove `NewUserHero` from `isPreview` path** — preview is guest-only now
3. **Update `Home.tsx` conditional rendering** — only render `CompanionHome` when `user && systems.length > 0 && !isPreviewMode`
4. **Build check** — verify all three states render correctly

### Phase 4: Remove Duplication (1 session)
1. **Remove `HeroMoment` from `CompanionHome`** — LoggedInHero already handles the hero greeting
2. **Remove `CompanionStrip` duplication** — LoggedInHero already has QuickActionsGrid
3. **Clean up `isPreview` prop** from `CompanionHome` — no longer needed
4. **Build check** — verify layout looks clean

### Phase 5: Polish & Test (1 session)
1. **Test with fresh account** (0 systems) → should see welcome + "Create My Rig"
2. **Test with account < 2h old** → should see first-time celebration
3. **Test with account + 1 system** → should see real rig data, no preview banner, no demo notifications
4. **Test hard refresh** → verify no stale preview sessionStorage leaks in
5. **Final build check**

---

## 5. FILES TO TOUCH

| File | Changes |
|------|---------|
| `src/App.tsx` | Gate `DemoNotificationSeeder` and `DemoDataRefresher` to `!user` |
| `src/pages/home/page.tsx` | Gate `isPreviewMode` to `!user`; conditionally render `CompanionHome` |
| `src/components/feature/LoggedInHero.tsx` | Fix CTAs to `/rigs`; add three-state branching; remove `isPreview` from new-user path |
| `src/pages/home/components/CompanionHome.tsx` | Remove `HeroMoment`; remove `isPreview` prop; remove fake data; fix CTA |
| `src/components/feature/SampleRigBanner.tsx` | Fix CTA from `/loads` to `/rigs` |
| `src/components/feature/CelebrationMoments.tsx` | Already fixed in previous session — verify no regression |

---

## 6. SUCCESS CRITERIA

- [ ] A user with 0 systems and account < 2h old sees a celebratory "Welcome!" with a clear "Start My Build" button that goes to `/rigs`
- [ ] A user with 0 systems and account > 2h old sees "You haven't started a build yet" with "Create My Rig" button that goes to `/rigs`
- [ ] A user with 1+ systems sees their real rig name, real (or null) health score, real operational dashboard — **no preview banner, no demo data**
- [ ] The notification bell shows 0 notifications for a brand-new user (no demo seeding)
- [ ] No green "Preview Mode" banner appears for any logged-in user
- [ ] "Start My Build" / "Create My Rig" never navigates to `/loads`

---

## 7. A-Team NOTES

> "This is the most important page in the entire product. Every user sees it on every return visit. Right now it's treating logged-in users like they're still guests — showing them fake progress bars and sample data. That's not just a UX issue, it's a trust issue. When someone logs in and sees 'Preview: My Van Build' with a fake 35% progress, they immediately question whether their real data is safe. The fix is straightforward: gate demo to guests, create three clear post-login states, and send everyone to `/rigs` to actually create their build. Let's get Phase 1 done immediately."