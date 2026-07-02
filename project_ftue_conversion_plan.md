# DIY Off-Grid Advisor — FTUE & Conversion Plan
> The path from "first visit" to "holy shit, this is slick"
> Written: 2026-04-23 | Slots into project_build_plan_final.md as Phase 0A
> This is the single source of truth for FTUE, AhaWizard, guest experience, and free/paid conversion

---

## The "AHA — This Is Slick" Moment

The goal is not just onboarding. It's a sequence of escalating "wow" moments:

| Moment | What Triggers It | When |
|--------|-----------------|------|
| **Wow #1 — Instant** | They pick their build type and the whole UI shifts to match — language, loads, colours | AhaWizard Step 1 |
| **Wow #2 — Personal** | They see their actual battery Ah and solar W calculated in real time as they select loads | AhaWizard Step 3 |
| **Wow #3 — Credible** | Numbers animate up from zero. No confetti. Just clean, confident engineering numbers | AhaWizard Result |
| **Wow #4 — Depth** | Guest dashboard shows their preview + locked teasers. They can see what they're missing | Guest Dashboard |
| **Wow #5 — Invested** | They sign up, choose to convert their preview, and the wizard pre-fills from their AhaWizard data | Post-Signup |
| **Wow #6 — Complete** | Full Build Wizard gives them a real, detailed system profile. They feel like an expert | Build Wizard |

---

## Phase 0A: AhaWizard Rebuild

### What We're Fixing

| # | Issue | Fix |
|---|-------|-----|
| 1 | Build type not asked first | Add Step 0: Build Type picker before everything |
| 2 | "Rig" language everywhere | Replace with "build" — dynamic per type |
| 3 | Hardcoded orange (#f97316) | Replace with `var(--color-build)` CSS vars |
| 4 | Australian-centric region list | Global-first list, location detection, AU not default |
| 5 | Loads same for all build types | Dynamic load sets per build type |
| 6 | Confetti on completion | Replace with number count-up animation |
| 7 | Signup wall after completion | Redirect to guest dashboard, not /signup |
| 8 | "Somewhere else" → equator | Prompt for manual location or use browser locale |
| 9 | Default fallback is Sydney AU | Use browser locale or neutral global default |
| 10 | Suggestion chips are van-only | Dynamic chips per build type |

---

### Sprint A1 — AhaWizard Step 0: Build Type First

**Goal:** Build type is the very first question. Everything downstream adapts.

**New step order:**
1. **Build Type** (NEW) — Van / Camper / Cabin / Boat / Shed / Ute
2. **Name your [build type]** — dynamic label + suggestion chips
3. **Where do you travel / live?** — global-first region list
4. **Power [3 things]** — dynamic loads per build type
5. **Your [build type] system** — result screen with count-up animation

**Build type cards:**
```
Van          → icon: ri-car-line         → colour: var(--color-build)
Camper/RV    → icon: ri-bus-line         → colour: var(--color-build)
Cabin        → icon: ri-home-3-line      → colour: var(--color-learn)
Boat         → icon: ri-ship-line        → colour: var(--color-travel)
Shed/Workshop→ icon: ri-tools-line       → colour: var(--color-community)
Ute/Tray     → icon: ri-truck-line       → colour: var(--color-build)
```

**Dynamic suggestion chips by build type:**
```
Van:     "My Van", "Weekend Warrior", "The Adventure", "Full-Time Build"
Camper:  "My Camper", "The Rig", "Road Home", "Weekend Escape"
Cabin:   "My Cabin", "The Retreat", "Off-Grid Haven", "Bush Shack"
Boat:    "My Boat", "The Vessel", "Sea Escape", "Liveaboard"
Shed:    "My Shed", "The Workshop", "Power Shed", "Off-Grid Studio"
Ute:     "My Ute", "Work Rig", "The Tray", "Touring Setup"
```

**Dynamic loads by build type:**
```
Van/Camper:  Fridge, Lights, Laptop, Phone, Water Pump, Fan, TV, Diesel Heater, Inverter
Cabin:       Fridge, Washing Machine, Lights, Hot Water System, Water Pump, TV, Router, Power Tools, Air Con
Boat:        Fridge, Navigation Electronics, Anchor Windlass, Lights, Watermaker, VHF Radio, Autopilot, Bilge Pump
Shed:        Angle Grinder, Compressor, Lights, Battery Charger, Welder, Drill Press, Radio, Security Camera
Ute:         Fridge, Lights, Air Compressor, Winch, Laptop, Phone, UHF Radio, Inverter
```

**Deliverables:**
- [ ] New Step 0 build type picker in `AhaWizard.tsx`
- [ ] Dynamic `QUICK_LOADS` array based on selected build type
- [ ] Dynamic suggestion chips based on selected build type
- [ ] Dynamic step labels ("Name your cabin", "Power your boat")
- [ ] Build type stored in wizard state and passed to result

**Size:** M | **Estimated:** 1 session

---

### Sprint A2 — AhaWizard Language + Colours + Region

**Goal:** No more "rig", no more hardcoded orange, no more Australia-first.

**Language fixes:**
- "Name your rig" → "Name your [buildType]"
- "What do you call your van / campervan?" → "What do you call your [buildType]?"
- "Full-Time Rig" chip → "Full-Time Build"
- "Power 3 things" → stays (it's good)
- "The Aha!" result → "Your [buildType] System"

**Colour fixes:**
- Progress bar: `style={{ backgroundColor: 'var(--color-build)' }}`
- Active buttons: `style={{ borderColor: 'var(--color-build)', color: 'var(--color-build)' }}`
- CTA button: `style={{ backgroundColor: 'var(--color-build)' }}`
- Remove ALL hardcoded hex values from `AhaWizard.tsx`

**Region list — new global-first order:**
```
1.  Detect My Location (auto-detect via browser geolocation)
2.  --- Popular Regions ---
3.  UK & Ireland          (lat: 51.5, lon: -0.12, sunHours: 3.2)
4.  Western Europe        (lat: 48.8, lon: 2.35, sunHours: 4.1)
5.  US East Coast         (lat: 40.7, lon: -74.0, sunHours: 4.5)
6.  US West Coast         (lat: 34.0, lon: -118.2, sunHours: 5.8)
7.  Pacific Northwest     (lat: 47.6, lon: -122.3, sunHours: 3.8)
8.  --- Australia ---
9.  East Coast Australia  (lat: -33.87, lon: 151.21, sunHours: 5.2)
10. Victoria / TAS        (lat: -37.8, lon: 144.96, sunHours: 4.8)  ← ADDED
11. Western Australia     (lat: -31.95, lon: 115.86, sunHours: 6.1)
12. Northern Australia    (lat: -12.46, lon: 130.84, sunHours: 6.8)
13. South Australia       (lat: -34.93, lon: 138.6, sunHours: 5.5)
14. --- Other ---
15. New Zealand           (lat: -36.86, lon: 174.76, sunHours: 4.6)
16. Southern Europe       (lat: 40.4, lon: -3.7, sunHours: 5.5)
17. Somewhere else        → triggers manual location search
```

**"Somewhere else" fix:**
- Opens a simple text search input (reuse `GeoLocator` component)
- Falls back to browser locale if they dismiss
- Does NOT default to Sydney / equator

**Deliverables:**
- [ ] All "rig" language replaced with dynamic build type language
- [ ] All hardcoded hex colours replaced with CSS vars
- [ ] New global-first region list with Victoria added
- [ ] "Detect My Location" option using `navigator.geolocation`
- [ ] "Somewhere else" → location search, not equator fallback

**Size:** S | **Estimated:** 0.5 session

---

### Sprint A3 — AhaWizard Result: Count-Up Animation

**Goal:** Replace confetti with a satisfying, professional number animation.

**New result screen:**
```
┌─────────────────────────────────────────────────────┐
│  ✓  Your [Build Type] System                        │
│                                                     │
│  ┌──────────────────┐  ┌──────────────────┐        │
│  │   Battery Bank   │  │   Solar Array    │        │
│  │                  │  │                  │        │
│  │   [000 → 200]    │  │   [000 → 320]    │        │
│  │      Ah          │  │       W          │        │
│  └──────────────────┘  └──────────────────┘        │
│                                                     │
│  Based on: [3 load chips]  ·  [Region]             │
│                                                     │
│  [  Explore Your Preview Dashboard  ]  ← primary   │
│  [  Sign up to build your real system  ]  ← secondary│
└─────────────────────────────────────────────────────┘
```

**Animation spec:**
- Numbers count up from 0 to final value over 1.2 seconds
- Easing: ease-out (fast start, slow finish)
- Battery Ah and Solar W animate simultaneously
- On completion: subtle green checkmark pulse (not confetti)
- Result cards slide up from below (translateY animation)

**No confetti. No party streamers. Just clean, confident numbers.**

**Deliverables:**
- [ ] Remove `CelebrationConfetti` from `AhaWizard.tsx`
- [ ] Add count-up animation hook (`useCountUp`)
- [ ] New result screen layout with two metric cards
- [ ] Slide-up entrance animation for result cards
- [ ] Subtle checkmark pulse on completion
- [ ] Primary CTA: "Explore Your Preview Dashboard" → guest dashboard
- [ ] Secondary CTA: "Sign up to build your real system" → `/signup?intent=new-build`

**Size:** S | **Estimated:** 0.5 session

---

### Sprint A4 — AhaWizard: Redirect to Guest Dashboard

**Goal:** No more signup wall. Guest sees their preview dashboard first.

**New flow:**
```
AhaWizard complete
  → Save to localStorage as 'guest_preview_system' (NOT 'offgrid_system')
  → Redirect to /dashboard?guest=true
  → Guest dashboard shows preview
  → Soft nudge: "Sign up to build your real system"
```

**localStorage namespacing:**
- Guest preview: `guest_preview_system` (cleared on signup)
- Real system: `offgrid_system` (existing key, unchanged)
- Guest region: `guest_region` (separate from `offgrid_region`)

**Deliverables:**
- [ ] Change `handleCreateBuild` to save as `guest_preview_system`
- [ ] Change redirect from `/signup` to `/dashboard?guest=true`
- [ ] Guest dashboard reads from `guest_preview_system` when `?guest=true`
- [ ] Clear `guest_preview_system` on successful signup

**Size:** S | **Estimated:** 0.5 session

---

## Phase 0B: Guest Dashboard

### Sprint B1 — Guest Dashboard Preview

**Goal:** A real, beautiful preview of what the platform offers. Not a placeholder.

**Layout:**
```
┌─────────────────────────────────────────────────────────────────┐
│  PREVIEW BANNER: "This is a preview of your [build type] system │
│  Sign up to build your real system and unlock all features"     │
│  [Start My Build — Free]                    [Maybe Later ×]     │
└─────────────────────────────────────────────────────────────────┘

┌──────────────────────────────────┐  ┌──────────────────────────┐
│  Your Preview System             │  │  What You're Missing      │
│  [Build Type] · [Name]           │  │                          │
│                                  │  │  🔒 Live Monitoring       │
│  Battery: 200 Ah                 │  │  🔒 Trip Planner          │
│  Solar:   320 W                  │  │  🔒 Upgrade Planner       │
│  Loads:   [chip] [chip] [chip]   │  │  🔒 Health Score History  │
│                                  │  │  🔒 Community Q&A         │
│  [Complete Your Real Build →]    │  │                          │
└──────────────────────────────────┘  │  [Unlock Free →]         │
                                      └──────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│  Explore While You're Here                                      │
│  [Learn the Basics]  [Browse Community]  [Try the Calculators] │
└─────────────────────────────────────────────────────────────────┘
```

**Key design decisions:**
- "PREVIEW" badge on the system card — clear it's not their real build
- Locked feature teasers create desire without being aggressive
- Public features (Learn, Community, Calculators) are fully accessible
- Primary CTA is "Complete Your Real Build" not "Sign Up" — outcome-focused
- "Maybe Later" dismisses the banner for 7 days (stored in localStorage)

**Deliverables:**
- [ ] Guest dashboard route: `/dashboard?guest=true`
- [ ] `GuestDashboard.tsx` component (or conditional render in `dashboard/page.tsx`)
- [ ] Preview system card reading from `guest_preview_system`
- [ ] Locked feature teasers (5 items)
- [ ] "Explore While You're Here" strip with public links
- [ ] Persistent banner with 7-day dismiss
- [ ] Reuse `DemoModeBanner` styling for the preview banner

**Size:** M | **Estimated:** 1 session

---

### Sprint B2 — Post-Signup: Convert or Start Fresh

**Goal:** After signup, give them agency over their preview data.

**Flow:**
```
Signup complete
  → Check if 'guest_preview_system' exists in localStorage
  → If YES: show ConvertPreviewModal
  → If NO: redirect straight to /wizard
```

**ConvertPreviewModal:**
```
┌─────────────────────────────────────────────────────┐
│  Welcome aboard!                                    │
│                                                     │
│  You have a preview build from your tour.           │
│  What would you like to do?                         │
│                                                     │
│  ┌─────────────────────┐  ┌─────────────────────┐  │
│  │  Use My Preview     │  │  Start Fresh        │  │
│  │                     │  │                     │  │
│  │  We'll carry over   │  │  Clean slate —      │  │
│  │  your build type,   │  │  start the full     │  │
│  │  name, location     │  │  wizard from        │  │
│  │  and loads          │  │  scratch             │  │
│  │                     │  │                     │  │
│  │  [Use My Preview]   │  │  [Start Fresh]      │  │
│  └─────────────────────┘  └─────────────────────┘  │
└─────────────────────────────────────────────────────┘
```

**Pre-fill logic (if "Use My Preview"):**
- Build type → pre-selects in wizard Step 1
- Name → pre-fills name field
- Region → pre-selects location
- Loads → pre-checks matching loads in the loads step
- Banner in wizard: "We've carried over your preview details. Review and add more."

**Deliverables:**
- [ ] `ConvertPreviewModal.tsx` component
- [ ] Check for `guest_preview_system` on signup success
- [ ] Pre-fill wizard state from guest data if "Use My Preview"
- [ ] Clear `guest_preview_system` after choice is made
- [ ] Wizard pre-fill banner

**Size:** M | **Estimated:** 1 session

---

## Phase 0C: Homepage CTA — Dynamic Messaging

### Sprint C1 — Dynamic Homepage CTA

**Goal:** Right message for the right user at the right moment.

**CTA states:**

| User State | Hero CTA | Sub-CTA |
|------------|----------|---------|
| Guest (no auth, no preview) | "Size Your System — 60 Seconds" | "No account needed to start" |
| Guest (has preview in localStorage) | "Continue Your Preview" | "Pick up where you left off" |
| Logged in, no build | "Complete Your Build" | "Finish setting up your system" |
| Logged in, has build | "View My Dashboard" | "See your system health" |

**AhaWizard trigger:**
- "Size Your System" CTA → opens AhaWizard (modal or inline)
- Does NOT auto-fire on page load
- "Continue Your Preview" → goes to `/dashboard?guest=true`
- "Complete Your Build" → goes to `/wizard`
- "View My Dashboard" → goes to `/dashboard`

**Deliverables:**
- [ ] Dynamic CTA logic in `HeroBanner.tsx` or `FourPillarHero.tsx`
- [ ] Check `guest_preview_system` in localStorage for "Continue" state
- [ ] AhaWizard triggered by CTA click, not page load
- [ ] Correct routing per user state

**Size:** S | **Estimated:** 0.5 session

---

## Phase 0D: Free Tier Definition

### Sprint D1 — Free Tier Feature Gates

**Goal:** Define exactly what free users can and can't do. Implement the gates.

**Free Tier (Scout):**

| Feature | Free | Paid (Builder+) |
|---------|------|-----------------|
| AhaWizard (FTUE) | ✅ Full access | ✅ Full access |
| Build Wizard | ✅ Full access | ✅ Full access |
| Edit loads | ✅ Full access | ✅ Full access |
| Edit location | ✅ Full access | ✅ Full access |
| Edit build setup | ✅ Full access | ✅ Full access |
| Number of builds | 1 only | Unlimited |
| View auto-suggested components | ✅ View only | ✅ Full access |
| Swap/customise components | 🔒 Locked | ✅ Full access |
| Component wizard | 🔒 Locked | ✅ Full access |
| Upgrade planner | 🔒 Locked | ✅ Full access |
| Wiring diagram | 🔒 Basic | ✅ Full |
| Health score (current) | ✅ | ✅ |
| Health score history | 🔒 Locked | ✅ |
| Live monitoring | 🔒 Locked | ✅ Traveller+ |
| Trip planner | 🔒 Locked | ✅ Traveller+ |
| "Will I Make It?" | 🔒 Locked | ✅ Traveller+ |
| Community read | ✅ | ✅ |
| Community post/reply | 🔒 Locked | ✅ Builder+ |
| Morning briefing | 🔒 Locked | ✅ Builder+ |
| Ask My System (AI) | 🔒 Locked | ✅ Builder+ |
| PDF export | 🔒 Locked | ✅ Builder+ |

**Component restriction UX:**
```
Component section on free dashboard:
┌─────────────────────────────────────────────────────┐
│  Your System Components  [Auto-selected]            │
│                                                     │
│  Battery:   200Ah AGM (suggested)                   │
│  Solar:     320W panels (suggested)                 │
│  Inverter:  2000W pure sine (suggested)             │
│                                                     │
│  These are sensible defaults based on your loads.   │
│  Upgrade to choose your own brands and specs.       │
│                                                     │
│  [🔒 Customise Components — Upgrade to Builder]     │
└─────────────────────────────────────────────────────┘
```

**Deliverables:**
- [ ] Update `useFeatureAccess.ts` with component customisation gate
- [ ] Component section in dashboard shows auto-suggestions for free users
- [ ] Lock icon + upgrade CTA on component wizard entry for free users
- [ ] "1 build only" gate — if free user tries to create second build, show upgrade prompt
- [ ] Update `UpgradePrompt.tsx` with component-specific messaging

**Size:** M | **Estimated:** 1 session

---

## Full Sprint Summary

### Phase 0A — AhaWizard Rebuild

| Sprint | What | Size | Session |
|--------|------|------|---------|
| A1 | Build type as Step 0, dynamic loads, dynamic chips | M | 1 |
| A2 | Language fixes, CSS vars, global region list | S | 0.5 |
| A3 | Count-up animation, remove confetti, new result screen | S | 0.5 |
| A4 | Redirect to guest dashboard, localStorage namespacing | S | 0.5 |

**Phase 0A total: ~2.5 sessions**

---

### Phase 0B — Guest Dashboard

| Sprint | What | Size | Session |
|--------|------|------|---------|
| B1 | Guest dashboard preview with locked teasers | M | 1 |
| B2 | Post-signup convert-or-start-fresh modal + pre-fill | M | 1 |

**Phase 0B total: ~2 sessions**

---

### Phase 0C — Homepage CTA

| Sprint | What | Size | Session |
|--------|------|------|---------|
| C1 | Dynamic CTA per user state, AhaWizard on click | S | 0.5 |

**Phase 0C total: ~0.5 sessions**

---

### Phase 0D — Free Tier Gates

| Sprint | What | Size | Session |
|--------|------|------|---------|
| D1 | Component view-only, 1-build limit, upgrade CTAs | M | 1 |

**Phase 0D total: ~1 session**

---

## Total: ~6 sessions to full FTUE + conversion flow

---

## The "AHA Moment" Sequence — Final Design

```
VISIT 1 — The Hook (60 seconds)
─────────────────────────────────────────────────────
Homepage hero → "Size Your System — 60 Seconds"
  ↓
AhaWizard Step 0: Pick your build type
  → UI shifts: language, loads, colours all adapt
  → "Wow #1: This knows what I'm building"

AhaWizard Step 1: Name your [build type]
  → Suggestion chips match their type
  → "Wow #2: It speaks my language"

AhaWizard Step 2: Where do you travel/live?
  → Global-first list, their region is there
  → "Wow #3: It's not just for Australians"

AhaWizard Step 3: Power [3 things]
  → Loads match their build type
  → "Wow #4: These are actually my appliances"

AhaWizard Result: Your [Build Type] System
  → Numbers count up from 0 to result
  → Clean, confident, no gimmicks
  → "Wow #5: It just sized my system in 60 seconds"

Guest Dashboard
  → Their preview system card
  → Locked feature teasers (desire creation)
  → "Wow #6: There's so much more here"

─────────────────────────────────────────────────────
VISIT 2 — The Commitment (20 minutes)
─────────────────────────────────────────────────────
"Continue Your Preview" CTA on homepage
  ↓
Guest dashboard → "Sign up to build your real system"
  ↓
Signup → ConvertPreviewModal
  → "Use My Preview" → wizard pre-filled
  → "Wow #7: It remembered everything"

Full Build Wizard
  → Real solar data, real loads, real components
  → "Wow #8: This is a proper engineering tool"

Dashboard
  → Health score, energy balance, morning briefing
  → "Wow #9: I need to tell everyone about this"
```

---

## How This Slots Into the Existing Build Plan

This plan is **Phase 0A** in `project_build_plan_final.md` — it runs BEFORE the existing Phase 0 (Critical Fixes) or in parallel with it.

**Updated priority order:**
1. **Phase 0A** (this plan) — FTUE + AhaWizard rebuild ← START HERE
2. **Phase 0** (existing) — Critical bug fixes (monitoring save, smart defaults)
3. **Phase 1** (existing) — Monitoring integration polish
4. **Phase 5** (existing) — Stripe 5-tier wiring
5. **Phase 4** (existing) — Launch checklist
6. **LAUNCH**
7. **Phase 6** (existing) — Best-in-class campsite + trip
8. **Phase 7** (existing) — Community conversation layer

---

## Success Metrics

| Metric | Target | How to Measure |
|--------|--------|----------------|
| AhaWizard completion rate | >70% | `aha_wizard_completed` event |
| Guest dashboard → signup rate | >25% | `signup_from_guest_dashboard` event |
| "Use My Preview" rate (post-signup) | >60% | `preview_converted` event |
| Build Wizard completion rate | >50% | `wizard_completed` event |
| Free → paid conversion (30 days) | >8% | Stripe subscription events |
| Time to first "wow" moment | <90 seconds | AhaWizard result screen reached |

---

*This document is the single source of truth for FTUE and conversion flow.*
*Slot into project_build_plan_final.md as Phase 0A.*
*Previous discussions: AhaWizard review session, 2026-04-23*

---

## Appendix C: Hero Typewriter Localization — Full Recommendation & Sprint Plan
> Reviewed: 2026-05-01 by UI/UX Lead + Head of Software
> Status: Partially implemented (message bank + interactivity live)

---

### The Problem (UI/UX Expert Diagnosis)

The typewriter cycling "Plan a 2-week Queensland trip around my solar" and "Find campsites with good sun in the Pacific Northwest" has **three critical failures**:

**1. Geographic Mismatch (The "I'm Not in Queensland" Problem)**
A visitor from California sees Queensland. A visitor from the UK sees Pacific Northwest. This doesn't just feel impersonal — it feels **wrong**. The platform claims to be context-aware, but the very first interactive element proves it isn't.

**2. Stage Mismatch (The "I Don't Even Have a Van Yet" Problem)**
The messages assume the visitor already has a system, is already traveling, is already living the lifestyle. But the largest addressable audience is **people who haven't started building yet**. They don't need campsite recommendations. They need to know if their battery idea is stupid.

**3. Narrow Focus (The "Travel Planner" Problem)**
Trip planning is one of 12 product pillars. But every typewriter message is trip-related. This creates a false first impression: "Oh, this is a travel app." We lose the builder, the troubleshooter, the upgrade-seeker before they scroll.

**The Nielsen Norman Group research on first impressions:** users form a gut judgment in 50 milliseconds. Our typewriter has ~5 seconds of screen time. If 80% of those 5 seconds is about trips the user isn't planning, we've communicated the wrong product identity.

---

### The Fix (Already Partially Implemented)

**What just shipped:**
1. `src/lib/heroTypewriterMessages.ts` — a 70+ message bank organized by:
   - Region (subRegion-aware: cold climates get winter messages, AU gets local references)
   - Stage (first_visit → new_user → early_builder → active_builder → upgrade_path → living → power_user)
   - Setup type (van/cabin/boat/ute questions differ)
   - Guest vs logged-in context

2. `WattHeroContent.tsx` now consumes `useRegion()` + `useUserStage()` + `getMessagesForContext()`

3. The typewriter is now **interactive** — clicking the cycling question opens Watt pre-filled with that exact question

4. `WattInput.tsx` listens for `watt:prefill` events and auto-fills the textarea

**What this means in practice:**
- A brand-new visitor from Victoria, AU with no rig sees: *"What size battery do I need for a van in Victoria?"* → *"LiFePO4 vs AGM — is lithium worth the extra cost?"* → *"How much does a complete off-grid system cost?"*
- A logged-in user with a built van in Colorado sees: *"Will my panels keep up in a Colorado winter?"* → *"How many days off-grid can my 200Ah battery last without sun?"* → *"Is my system healthy enough for a 5-day off-grid stay?"*
- A user planning a build in Texas sees: *"What components should I buy first for my van?"* → *"Do I need a DC-DC charger if I only drive on weekends?"* → *"What's the cheapest way to get 200Ah of usable capacity?"*

---

### Full Recommendation List (Prioritized)

| # | Recommendation | Priority | Effort | Status |
|---|----------------|----------|--------|--------|
| **R1** | **Regional typewriter messages** — no more Queensland for Canadians | P0 | Done | ✅ Live |
| **R2** | **Stage-aware messages** — new builders see build questions, not trip questions | P0 | Done | ✅ Live |
| **R3** | **Interactive typewriter** — click to ask Watt the cycling question | P0 | Done | ✅ Live |
| **R4** | **Setup-type inference** — use localStorage onboarding data or browser signals to guess van vs cabin vs boat | P1 | Small | ⏳ Pending |
| **R5** | **Watt pre-fill from hero** — clicking the typewriter opens Watt with the question ready to send | P1 | Done | ✅ Live |
| **R6** | **Message diversity audit** — ensure no two consecutive messages are from the same category (build/learn/trip/community) | P2 | Small | ⏳ Pending |
| **R7** | **A/B test message categories** — track which type of message (build vs trip vs troubleshoot) drives more Watt opens | P2 | Medium | ⏳ Pending |
| **R8** | **Seasonal message rotation** — winter visitors see winter-relevant messages, summer visitors see summer ones | P2 | Small | ⏳ Pending |
| **R9** | **Message personalization with real rig data** — if user has 200Ah battery, message says "My 200Ah battery..." | P2 | Small | ⏳ Pending |
| **R10** | **Community message injection** — cycle "Show me real van builds from [region]" to drive community discovery | P3 | Small | ⏳ Pending |

---

### Sprint Plan: Hero Typewriter v2

**Sprint HT1: Foundation (COMPLETE — 2026-05-01)**
- ✅ Create `heroTypewriterMessages.ts` with 70+ messages across 7 stages + guest mode
- ✅ Wire `useRegion()` + `useUserStage()` into `WattHeroContent`
- ✅ Make typewriter clickable — dispatches `watt:prefill` event
- ✅ `WattInput` listens for prefill and auto-fills textarea
- ✅ Add "Click the question to ask Watt" micro-copy below typewriter

**Sprint HT2: Inference & Polish (Target: 2026-05-08)**
- ⏳ Read `setupType` from onboarding localStorage (`offgrid_setup_type` or similar key)
- ⏳ Read `existingComponents` from `saved_systems` to personalize battery/panel references
- ⏳ Add message category diversity constraint — no two consecutive messages from same bucket
- ⏳ Add winter/summer seasonal detection from hemisphere + month
- ⏳ Track `hero_typewriter_click` event in `usage_logs` for analytics

**Sprint HT3: A/B & Optimization (Target: 2026-05-15)**
- ⏳ A/B test: build-focused messages vs trip-focused messages vs mixed messages
- ⏳ Measure: hero click-through rate → Watt open rate → question sent rate
- ⏳ Winner becomes default, loser retired
- ⏳ Add "Show me real [setupType] builds from [region]" community-driving message variant

---

### How This Fits the FTUE Master Plan

This is **Phase 0A.1** — the very first touchpoint in the guest journey. Before the AhaWizard, before the guest dashboard, before anything else, the hero typewriter is selling the product identity.

**The sequence:**
```
Visitor lands
  → Hero typewriter shows THEIR context (region, stage, setup type)
  → They click a question → Watt opens pre-filled → They get an answer
  → "Oh, this thing actually knows about MY build"
  → They explore more → AhaWizard → Guest Dashboard → Signup
```

The typewriter isn't decoration. It's the **first conversation**. And now it's a conversation that starts with the right question.

---

### Metrics to Watch

| Metric | Before | Target | How to Track |
|--------|--------|--------|-------------|
| Typewriter click rate | Unknown | >15% | `hero_typewriter_click` event |
| Watt open from hero | Unknown | >25% of typewriter clicks | `watt_open_from_hero` event |
| Question completion rate | Unknown | >60% of pre-fills send | `watt_prefill_sent` event |
| Time to first Watt question | Unknown | <30 seconds | Timestamp from page load |
| Hero bounce rate | Unknown | <40% | Exit before scroll |

---

*Implemented 2026-05-01. Remaining items: HT2 (inference + polish), HT3 (A/B + optimization).*