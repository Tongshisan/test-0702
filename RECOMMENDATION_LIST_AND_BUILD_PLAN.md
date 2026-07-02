# DIY Off-Grid Advisor — Recommendation List & Build Plan
> Updated: 2026-04-27
> Based on: User lifecycle analysis + current app state audit

---

## The User Lifecycle — 7 Stages, 7 Mindsets

| Stage | Mindset | Current State | Gap |
|-------|---------|---------------|-----|
| **1. Discovery** | "I have no idea what I need" | Component Wizard exists, but no conversational onboarding | No guided "first 5 minutes" experience |
| **2. Planning** | "I know what I need, let me plan it" | Rig Hub + Loads tab + tools | No "Audit Existing Rig" for pre-built vans |
| **3. Build** | "I'm buying parts / building it out" | Build Guide + Journal + Spec Review | No auto-generated shopping list from rig spec |
| **4. Validation** | "It's built, now does it work?" | Trip Mode + Pre-Trip Checklist | No "First Power" commissioning ceremony |
| **5. Ownership** | "I'm living in it / using it regularly" | Monitoring + Live Dashboard + Health Score | No seasonal profile switching |
| **6. Optimization** | "Something's not right / I want to improve" | Upgrade Planner + Troubleshooting | No maintenance reminders / component ageing |
| **7. Community** | "I'm experienced, I want to share" | Community Rigs + Public Rig Page | No "Clone & Share for a Friend" flow |

---

## Priority 0: Wizard FTUE — Duplicate Info & Flow Cleanup (ACTIVE — May 2026)

> **Context:** Both `/try-it` (guest FTUE) and `/new-rig` (member rig creation) share the same underlying wizard components: `WizardShell`, `WizardHeader`, `WizardLocationStep`, `WizardSeasonStep`, `WizardLoadsStep`. The wrappers (`AhaWizard` vs `NewRigWizard`) are responsible for context, but the shared components currently render the same marketing/educational chrome regardless of audience. This creates the duplication seen in the screenshot.

### Audience & Purpose Map

| Flow | Audience | Purpose | Tone |
|------|----------|---------|------|
| `/try-it` | First-time guests, curious visitors | Convert → show value → get them to sign up | Educational, reassuring, conversion-oriented |
| `/new-rig` | Logged-in members | Efficiently create a rig and save it | Clean, fast, respectful of their time |

**The rule:** Shared step components should feel identical in *interaction* (same cards, same animations, same patterns), but the *chrome around them* must adapt to the audience. Guests need explanation. Members need speed.

### What the Screenshot Shows

The green boxes reveal **three layers** saying the same thing on the `/new-rig` season step:

1. **WizardHeader title**: "When do you travel?" + "Select every season you travel in. We size for the worst one..."
2. **WizardSeasonStep heading**: "When do you travel?" + "Solar yield changes dramatically by season. We size your system for the worst month."
3. **"Why seasons drive every number" info card**: A full paragraph explaining what both #1 and #2 already said.

Then below all that, a **fourth** "Why this matters" card repeats the concept again.

### Root Cause

`WizardShell` defines `currentStepTitle` and `currentStepSub` for every step and passes them to `WizardHeader`, which renders them. Then each step component (`WizardSeasonStep`, `WizardLocationStep`, etc.) defines and renders its **own** title and subtitle. The same text lives in two places, and on the season step they're nearly identical. Add two educational info cards and the user reads the same message four times before tapping a single season card.

---

### Recommendations

| # | Recommendation | Impact | Rationale |
|---|---------------|--------|-----------|
| **1** | **Consolidate step title/subtitle ownership into step components only — remove from WizardShell/WizardHeader** | **9/10** | The root cause of the duplication. WizardHeader should only show the step progress trail (dots + labels). Step components should own their own headings. This eliminates the duplicate green-box text on *every* step, not just season. Architectural fix that prevents future drift. |
| **2** | **Make WizardSeasonStep context-aware — hide both educational cards for member flows** | **8/10** | Two info cards on the season step ("Why seasons drive every number" + "Why this matters") explain what the step heading already covers. For `/new-rig` members this is patronizing noise — they already committed to creating a rig. Add a `showContextCard` prop (pattern already established on `WizardLocationStep`) and pass `false` from `NewRigWizard`. Hide both cards. |
| **3** | **Remove guest marketing copy from WizardHeader when rendered inside `/new-rig`** | **7/10** | "Tell us about your Rig" and "60-second sizer" are FTUE conversion language for guests. Members see this on every step of `/new-rig`. It cheapens the experience and adds vertical bloat. The header should accept an `isGuestFlow` prop (or derive from context) and suppress marketing copy for member flows. |
| **4** | **Reorder `/try-it` season step: interactive cards first, education second** | **6/10** | For guests on `/try-it`, the educational card is valuable — but it currently sits *above* the season photo cards, burying the action. Guests convert by *doing*, not reading. Move the "Why seasons drive every number" card *below* the photo grid, or make it a compact collapsible tip that expands on hover. |
| **5** | **Fix step numbering mental model on both flows** | **5/10** | On `/new-rig`, triad is step 1 but the header is a ghost spacer. Location shows "Step 1 of 9" even though the user just completed triad. On `/try-it`, mode is step 0 and hidden, so location shows "Step 1 of 7". The count doesn't match the user's mental model. Either show the first step as a minimal dot in the progress trail, or renumber so the first *visible* step is "Step 1". |

### What NOT To Recommend (Low/No Impact)

| Idea | Why Skipped |
|------|-------------|
| Unify back button text to always say "Back" in `/new-rig` | "Change location" actually provides orientation — the user knows *where* back goes. Impact too low (4/10). |
| Remove the hero banner from `/try-it` mode step | The hero is the conversion engine for guests. It belongs there. Not a duplicate — it's the *purpose* of the page. |
| Remove progress dots entirely from `/new-rig` | Members still benefit from knowing how many steps remain. Progress dots are functional, not marketing. |
| Rename "Why seasons drive every number" card heading | The card itself is the problem in member flows, not its heading. Renaming doesn't solve the redundancy. |

### Cross-Flow Principle

> **"The same parts feel the same, but the chrome respects the audience."**
>
> A member creating their third rig and a guest sizing for the first time both tap the same season photo cards, see the same sun-hours badges, and get the same animations. But the guest sees "Why seasons drive every number" because they need education. The member doesn't, because they already trust the platform enough to log in. The *interaction* is shared. The *context* is not.

### Files to Touch

- `src/components/feature/wizard/WizardShell.tsx` — remove `currentStepTitle`/`currentStepSub` definitions; stop passing them to `WizardHeader`
- `src/components/feature/wizard/WizardHeader.tsx` — remove title/subtitle rendering; keep only progress dots and step labels
- `src/components/feature/wizard/WizardSeasonStep.tsx` — add `showContextCard?: boolean` prop; conditionally render both info cards
- `src/components/feature/NewRigWizard.tsx` — pass `showContextCard={false}` to `WizardSeasonStep`
- `src/components/feature/AhaWizard.tsx` — pass `showContextCard={true}` (or default) to `WizardSeasonStep`; consider reordering card below photo grid
- `src/components/feature/wizard/WizardLocationStep.tsx` — already has `showContextCard` pattern; verify consistency

---

## Priority 1: The "First 5 Minutes" Experience (P0 — Do This Week)

### 1.1 Smart Empty State → Next Best Action Widget
**Problem:** When a user lands on `/rigs/:id` with a blank rig, they see "Your rig is a blank canvas" with two buttons. That's it. No guidance on WHICH button to click first.

**Solution:** Replace the static empty state with a dynamic "Next Best Action" widget that reads the rig's state and surfaces a single, clear CTA:

| Rig State | Next Best Action | CTA |
|-----------|------------------|-----|
| No loads, no components, no location | "Start by telling us what you want to power" | "Add Your First Load →" |
| Loads added, no components | "Now let's size your battery and solar" | "Run Component Wizard →" |
| Components added, no location | "Add where you camp for solar forecasts" | "Set Your Location →" |
| Location added, no monitoring | "Connect monitoring to track real-time stats" | "Connect Monitoring →" |
| Everything looks good | "Plan your first trip" | "Plan a Trip →" |

**Implementation:**
- New component: `NextBestActionCard` in `src/components/feature/`
- Logic in `src/hooks/useNextBestAction.ts` — reads rig state, returns `{ action, cta, icon, path, reason }`
- Wire into Rig Hub Overview tab (replaces static empty state)
- Wire into `/rigs` list page (show next action per rig card)

**Effort:** 1 day | **Impact:** HIGH

### 1.2 Guest Experience — "Try Before You Build"
**Problem:** The guest dashboard (`GuestDashboard.tsx`) exists but is a static marketing view. A visitor can't actually USE the tools without creating an account.

**Solution:** Let guests create a "phantom rig" in localStorage, use all tools, and only prompt for signup when they try to save.

**Implementation:**
- `GuestRigContext` — stores rig in localStorage, mirrors `useActiveRig` API
- Tool pages check for guest rig first, then logged-in rig
- "Save Your Rig" prompt appears at natural breakpoints (after 3 tool uses, or when adding a 2nd component)
- Guest rig auto-migrates to real rig on signup

**Effort:** 2-3 days | **Impact:** HIGH

---

## Priority 2: Planning Phase Gaps (P1 — Do This Month)

### 2.1 "Audit Existing Rig" Flow
**Problem:** Someone buys a van with solar already installed. They don't know what's in it. The app has no way to reverse-engineer a system from photos.

**Solution:** A dedicated flow: upload photos of existing components → AI identifies them → auto-populates rig.

**Flow:**
1. User selects "I bought a van with solar already" during onboarding
2. Photo upload: battery, panels, charge controller, inverter, distribution panel
3. Claude Vision (`analyze-product-submission` edge function) identifies each component
4. Fuzzy-match against `products` database
5. Auto-populate rig with identified components + confidence scores
6. User reviews + confirms each component
7. Rig health score calculated from audited components

**Implementation:**
- New page: `/audit-rig` or modal flow within `/wizard`
- Reuse `ProductIntakeDrawer` photo upload + `analyze-product-submission` edge function
- New component: `RigAuditFlow` — stepper with photo → identify → review → confirm
- Store audit source in `saved_systems.audit_source = "photo" | "manual" | "wizard"`

**Effort:** 3-4 days | **Impact:** HIGH (huge segment of buyers)

### 2.2 Auto-Generated Shopping List / BOM
**Problem:** User plans a rig in the Component Wizard. They have a complete spec. But there's no way to turn that into a purchase list.

**Solution:** "Generate Shopping List" button in the Component Wizard results page. Creates a structured BOM with:
- Component name, specs, estimated price range
- "Buy" links to affiliate partners (Jaycar, Renogy, etc.)
- Price comparison across retailers
- Group buy detection ("10 builders want this — bulk discount available?")
- Export as PDF / CSV

**Implementation:**
- New component: `ShoppingListGenerator` in Component Wizard results
- New table: `shopping_lists` (user_id, rig_id, items[], created_at)
- Reuse `product_pricing` table for price data
- Affiliate link generation (stored in `products.affiliate_url`)
- PDF export via existing `pdfExport.ts` lib

**Effort:** 2-3 days | **Impact:** MEDIUM-HIGH (monetization path)

### 2.3 Seasonal Profile Switching
**Problem:** Winter vs summer completely changes the math. A rig that scores A in summer might score C in winter. Users need to see both.

**Solution:** Seasonal toggle in the Rig Hub Context tab. Two location profiles: "Summer Camping" and "Winter Camping". Health score, trip viability, and solar forecasts adapt to the active season.

**Implementation:**
- Add `season` column to `location_profiles` ("summer" | "winter" | "all_year")
- Rig Hub Context tab shows season selector (pill toggle)
- `useRigReadiness` accepts `season` parameter
- Health score re-calculates for selected season
- Trip Mode defaults to season-matched location profile
- Visual indicator: snowflake icon for winter, sun for summer

**Effort:** 2 days | **Impact:** MEDIUM (safety-critical for winter campers)

---

## Priority 3: Build Phase Gaps (P1 — Do This Month)

### 3.1 "First Power" Commissioning Ceremony
**Problem:** User finishes wiring. They flip the switch for the first time. The app has no celebration, no validation, no "you did it" moment.

**Solution:** A dedicated "Commissioning" flow in the Build Guide. When user marks "First Power On" as complete:
1. Celebration burst + confetti
2. System Birth Certificate generated (date, components, builder name)
3. Health score calculated from first live data
4. Option to share "My rig is alive!" to community
5. First monitoring check-in prompted

**Implementation:**
- Add "commissioning" phase to `BuildTab.tsx` phases
- New component: `SystemBirthCertificate` (already exists! wire it in)
- Trigger `CelebrationConfetti` on first power milestone
- Auto-prompt: "Connect monitoring to see your system come alive in real-time"
- Store `first_powered_at` in `saved_systems`

**Effort:** 1-2 days | **Impact:** HIGH (emotional moment, retention driver)

### 3.2 Build Phase Task Templates
**Problem:** `RigHubTasks` pulls from `taskTemplates.ts` but the tasks are generic. A van build has different tasks than a cabin build.

**Solution:** Rig-type-specific task templates. Van tasks: "Install roof rails", "Run cables through conduit". Cabin tasks: "Ground rod installation", "Permit inspection". Boat tasks: "ABYC compliance check", "Bilge pump wiring".

**Implementation:**
- Expand `taskTemplates.ts` with rig-type-specific templates
- `getTaskTemplatesForRig(rigType, voltage, components)` returns filtered list
- Tasks show rig-type icon (van, cabin, boat)
- Auto-complete tasks based on logged components

**Effort:** 1-2 days | **Impact:** MEDIUM

---

## Priority 4: Ownership Phase Gaps (P2 — Next Month)

### 4.1 Maintenance Reminders & Component Ageing
**Problem:** Batteries age. Panels degrade. Fuses corrode. The app knows when components were installed but never reminds users to check them.

**Solution:** Maintenance tab in Rig Hub. Auto-generated reminders based on install date + component type:
- AGM battery: "18 months old — capacity may be down 20%. Consider testing."
- LiFePO4: "2 years old — check BMS firmware and cell balance."
- Solar panels: "3 years old — clean panels, check MC4 connectors."
- Inverter: "Annual inspection due — check torques, fans, filters."

**Implementation:**
- New tab in Rig Hub: "Maintenance" (between Tasks and Journal)
- New component: `RigMaintenanceTab`
- New hook: `useMaintenanceSchedule(rigId)` — queries `system_devices` install dates
- Maintenance rules in `src/lib/maintenanceRules.ts` (componentType → interval → message)
- Store maintenance log in `build_journal_entries` with `phase = "maintenance"`
- Push notification support for upcoming maintenance

**Effort:** 2-3 days | **Impact:** HIGH (safety + retention)

### 4.2 Predictive Alerts (Watt 2.0)
**Problem:** `usePredictiveAlerts` exists but isn't wired into the daily experience. Users only see alerts if they open the dashboard.

**Solution:** Proactive Watt nudges. Push notifications + morning briefing integration:
- "Your battery drained 15% faster than usual last night — check for new loads"
- "Solar forecast is 40% below average this week — consider reducing loads"
- "Your AGM battery is 18 months old — time for a capacity test"
- "No charging detected for 6 hours — possible panel shading or MPPT issue"

**Implementation:**
- Wire `usePredictiveAlerts` into `MorningBriefing` component
- Add alert severity levels (info → warning → critical)
- Push notification integration (already have `send-push-notification` edge function)
- Alert history page: `/alerts` or tab in dashboard
- "Mark as resolved" flow with journal entry auto-created

**Effort:** 2-3 days | **Impact:** HIGH (proactive value)

---

## Priority 5: Community & Sharing Gaps (P2 — Next Month)

### 5.1 "Clone & Share for a Friend" Flow
**Problem:** Public rig page exists (`/public-rig/:code`). But there's no way for an experienced user to duplicate their rig, tweak it for a friend's vehicle, and send a shareable link.

**Solution:** "Build for a Friend" feature:
1. User clicks "Build for a Friend" on their rig
2. Clone rig with "(for [friend name])" suffix
3. Friend gets link → opens guest experience with pre-filled rig
4. Friend can edit loads, change vehicle type, adjust components
5. Friend saves → becomes their rig, original builder gets "Referral" credit

**Implementation:**
- New button in Rig Hub: "Build for a Friend" (in dropdown menu)
- New component: `ShareForFriendModal` — name input + link generation
- Guest rig auto-populates from shared rig data (URL params or localStorage)
- Referral tracking in `saved_systems.referred_by`
- Community points: 25 pts for "Build Mentor"

**Effort:** 2 days | **Impact:** MEDIUM (word-of-mouth driver)

### 5.2 Community Rig "Import to My Rigs"
**Problem:** Community Rigs page (`/community-rigs`) shows builds but no one-click save.

**Solution:** "Save to My Rigs" button on every community rig card. Clones the build into user's fleet with "(inspired by [builder])" attribution.

**Implementation:**
- Add "Save to My Rigs" button to `RigDetailModal` and community rig cards
- Clone flow: copy `saved_systems` row, reset `user_id`, clear `monitoring_connection_id`
- Attribution stored in `saved_systems.inspired_by_rig_id`
- Toast: "[Rig name] added to your fleet — go customise it!"

**Effort:** 1 day | **Impact:** MEDIUM

---

## Priority 6: Data Fidelity & Polish (P2 — Ongoing)

### 6.1 What's New → Real Data
**Problem:** `WhatsNewStrip` in Learn Dashboard uses mock data. Needs to read from `content_changelog` table.

**Solution:** Wire `WhatsNewStrip` to real Supabase data. Show actual recent content updates, feature releases, and community highlights.

**Effort:** 0.5 day | **Impact:** LOW (polish)

### 6.2 Build Guide Progress → Real Data
**Problem:** `BuildTab.tsx` reads from `build_journal_entries` but the Build Guide (`/build-guide`) stores progress in localStorage only. No sync across devices.

**Solution:** Sync build guide progress to Supabase. New table: `build_guide_progress` (user_id, rig_id, phase, completed_steps[], updated_at).

**Effort:** 1-2 days | **Impact:** MEDIUM

### 6.3 Component Shelf Links → Real Filtered Content
**Problem:** Learn Dashboard "Component Shelf" shows generic cards. Should link to real guides filtered by user's actual components.

**Solution:** Query `product_learn_links` table (already exists) for guides tagged with user's components. Show "Guide for your Victron MPPT 100/50" instead of generic "MPPT Guide".

**Effort:** 1 day | **Impact:** MEDIUM

---

## The Build Plan — Execution Order

### Week 1: First 5 Minutes + Commissioning
| Day | Task | Deliverable |
|-----|------|-------------|
| 1 | `useNextBestAction` hook + `NextBestActionCard` component | Dynamic empty state in Rig Hub |
| 2 | Wire Next Best Action into `/rigs` list cards | Per-rig next action visible at a glance |
| 3 | Wire `SystemBirthCertificate` into Build Guide commissioning phase | First Power celebration |
| 4 | Guest experience polish — phantom rig localStorage | Guests can use tools before signup |
| 5 | Build check + bug fixes | Clean build |

### Week 2: Audit Existing Rig + Shopping List
| Day | Task | Deliverable |
|-----|------|-------------|
| 1 | `RigAuditFlow` component skeleton | Photo upload stepper UI |
| 2 | Wire Claude Vision (`analyze-product-submission`) for multi-photo audit | AI component identification |
| 3 | Review + confirm flow for audited components | User validates AI guesses |
| 4 | `ShoppingListGenerator` component | BOM from Component Wizard results |
| 5 | PDF export + affiliate link wiring | Downloadable shopping list |

### Week 3: Seasonal Profiles + Maintenance
| Day | Task | Deliverable |
|-----|------|-------------|
| 1 | Add `season` to `location_profiles` + UI toggle | Summer/winter switch |
| 2 | `useRigReadiness` seasonal parameter | Health score adapts to season |
| 3 | `RigMaintenanceTab` component + `useMaintenanceSchedule` hook | Maintenance reminders UI |
| 4 | `maintenanceRules.ts` — component ageing rules | Auto-generated reminders |
| 5 | Push notification wiring for maintenance alerts | Proactive reminders |

### Week 4: Watt 2.0 + Community Sharing
| Day | Task | Deliverable |
|-----|------|-------------|
| 1 | Wire `usePredictiveAlerts` into `MorningBriefing` | Daily proactive insights |
| 2 | Alert history page + severity levels | Alert management UI |
| 3 | "Build for a Friend" modal + clone flow | Shareable rig for friends |
| 4 | "Save to My Rigs" on community rigs | One-click community rig import |
| 5 | Data fidelity pass (What's New, Build Guide sync, Component Shelf) | Real data everywhere |

---

## Success Metrics

| Feature | Metric | Target |
|---------|--------|--------|
| Next Best Action | % of blank rigs that add a load within 24h | >40% |
| Audit Existing Rig | % of pre-built van buyers who complete audit | >60% |
| Shopping List | % of Component Wizard users who generate BOM | >30% |
| First Power | % of builders who mark commissioning complete | >50% |
| Seasonal Profiles | % of users with 2+ location profiles | >25% |
| Maintenance | % of users who act on a maintenance reminder | >20% |
| Build for Friend | Friend rigs created per month | >20 |
| Predictive Alerts | Alert open rate | >60% |

---

## What NOT To Build (Yet)

These are on the roadmap but lower priority than the above:

- **Native mobile app** — PWA is sufficient for now
- **Marine/cabin verticals** — Vanlife is 80% of users, nail it first
- **Installer marketplace** — Need more builder density first
- **Insurance integration** — Regulatory complexity, defer to Phase 8
- **Home Assistant integration** — Power user feature, small audience

---

## The 11/10 Moment (Revised)

The 11/10 moment is when a builder opens the app and sees:

> **"Good morning, Mike. Your Sprinter is at 78% SOC. Solar forecast today is 6.2kWh — you'll be fully charged by 2pm. Your AGM battery is 18 months old today — consider a capacity test this weekend. Your planned trip to Karijini has 94% solar coverage in summer mode, but drops to 71% in winter — want to see winter recommendations? Also, 3 builders with 24V Sprinters are camping near you this weekend. Want to connect?"**

That's not a calculator. That's a co-pilot that knows your build, your season, your maintenance schedule, and your community.

---

*This is a living document. Update as features ship and new gaps emerge.*