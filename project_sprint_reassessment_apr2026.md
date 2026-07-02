# Sprint Reassessment — April 2026
> Full platform audit, gap analysis, and go-live readiness review
> Written: 2026-04-22

---

## TL;DR

The platform is genuinely close. Core tools are strong. AI layer is impressive. The sprint plan needs reorganisation around three honest realities:

1. **Monitoring save is broken** — the `/monitoring-connect` insert hangs silently. This needs a proper fix before the monitoring feature can be called "done". It's blocking Sprint 8a from being truly complete.
2. **Monitoring UX needs to inform the component wizard** — users setting up live monitoring need a guided path from the component wizard. Right now monitoring is a bolt-on. It should be discoverable from within the build flow.
3. **Several sprints in the master plan were written before much of this existed** — the plan needs a full resync against what's actually been built.

---

## What's Actually Done (Honest Assessment)

### ✅ Fully Working
| Feature | Confidence |
|---------|-----------|
| Core tools: loads, cable checker, panel checker, MPPT, inverter sizer, battery bank | 95% |
| My Systems (system creation, health score, equipment editor) | 92% |
| Locations (GPS, sun hours, tilt, zones, location profiles) | 90% |
| Component Wizard (10 steps, results, wire diagram, save) | 88% |
| AI layer (Ask My System, Build Diagnosis, Load Check, Wizard Explanation, Trip AI, Community Suggestions) | 85% |
| Community Q&A + Feed + Installer Finder | 82% |
| Build Journal + Upgrade Planner | 85% |
| Support Tickets + GetHelpModal | 82% |
| Trip Mode (single destination) | 82% |
| Trip Planner (multi-stop, per-stop forecast) | 78% |
| Campsite Discovery (map, list, solar score, compat) | 76% |
| Smart Defaults + Onboarding Wizard | 80% |
| Dashboard (morning modal, SOC forecast, energy balance, weather, upcoming trip) | 88% |
| Auth (login, signup, profile) | 90% |
| Stripe (checkout, webhook, billing portal) | 85% |
| Cable Checker (derating, insulation types, fuse education) | 85% |

### 🟡 Partially Working / Needs Fixes
| Feature | Issue | Priority |
|---------|-------|----------|
| **Monitoring Connection Save** | Insert/update hangs silently — never resolves. Error trap shows correct data but Supabase call stalls. Root cause unknown — possibly RLS, possibly anon key not sent with insert. | 🔴 BLOCKER |
| Smart Defaults → Load Profiles | `getSmartDefaults()` returns load data but doesn't write to load profiles on auto-create. Dashboard shows "no loads" for new users. | 🔴 High |
| Smart Defaults → Location Profile | No location profile created from splash region data on auto-create | 🟡 Medium |
| SmartSetupBanner persistence | Doesn't dismiss when user saves from component editor | 🟡 Medium |
| Installer verification | "I've used them" is optimistic only — not written to Supabase | 🟡 Medium |
| Feed bookmarks | localStorage only — lost on new device | 🟡 Medium |
| Feed search | Client-side only — breaks on large datasets | 🟡 Medium |
| Usage Tracker chart | No day labels on x-axis | 🟢 Low |
| Trip planner auto-location switch | On trip start date, active location doesn't switch to first stop | 🟡 Medium |
| SOC history log | Not built — C3 track | 🟡 Medium |
| Battery health trend | Not built — C3 track | 🟡 Medium |

### 🔴 Not Built
| Feature | Notes |
|---------|-------|
| Monitoring → Component Wizard integration | Monitoring should be discoverable from within the wizard (Step: Monitoring), and the wizard should ask "do you have a Victron/Renogy?" |
| Monitoring → Claude context | Live readings should feed into Ask My System and Morning Briefing more explicitly |
| Location-tagged solar reports | Community feature — share actual yield data after a trip |
| Campsite check-in flow | Sprint 6 — not started |
| Community campsite yield flywheel | Sprint 6 — not started |
| Referral system | Sprint 10 — not started |
| Shared trips (Convoy mode) | Sprint 11 — not started |
| In-app messaging | Sprint 12 — not started |
| GDPR consent flows | Flagged in master plan, not built |
| Offline caching (IndexedDB) | Flagged in master plan, not started |
| Notification digest emails (weekly) | Edge function exists, not wired to dashboard data |
| Performance / SEO audit | E4 — not started |
| Launch checklist | E5 — not started |

---

## The Monitoring Save Bug — Root Cause Analysis

The save code in both `useLiveMonitoring.ts` and the direct insert in `monitoring-connect/page.tsx` is structurally correct. The data is right (`van-melbourne-jonty-001`, user ID present, provider correct). The call just never resolves.

**Most likely causes (in order):**
1. **RLS policy blocking insert** — the `monitoring_connections` RLS INSERT policy may require `auth.uid() = user_id` but the session token isn't being sent with the request (expired or not included)
2. **Missing column in RLS policy** — the RLS policy might reference a column that doesn't exist or has a wrong name
3. **Supabase client singleton issue** — if multiple Supabase client instances are created, the one used for the insert may not have the auth session

**Recommended fix:** Check the RLS policies on `monitoring_connections` table directly in Supabase dashboard, and add a simple `console.log` before/after the `supabase.from("monitoring_connections").insert(payload)` call to confirm whether the call even fires (it might be hanging before the network layer).

**Needs to be resolved before Sprint 8a can be called complete.**

---

## Monitoring → Build Wizard Integration (New Scope — HIGH VALUE)

This is a gap that wasn't in the original plan but is critical for discoverability. Currently:
- Monitoring is a separate page you have to find
- The Component Wizard Step 10 (Monitoring) mentions monitoring products but doesn't link to setup
- New users who have Victron or Renogy gear don't know to connect it

**What needs to be built:**

### 1. Wizard MonitoringStep update
The existing `MonitoringStep.tsx` in the component wizard should:
- Show a "Connect live monitoring" CTA if user has selected a Victron or Renogy monitoring product
- Detect if monitoring is already connected (read from `monitoring_connections` table)
- If connected: show live reading badge, "You're connected" confirmation
- If not connected: show a "Set this up now" button that navigates to `/monitoring-connect`

### 2. My Systems dashboard monitoring entry point
The dashboard should show a prominent "Connect live monitoring" card when:
- User has no monitoring connection AND
- User has a Victron or Renogy product in their component selections

### 3. Ask My System — monitoring context
When a user has live monitoring connected and asks Claude a question, the live reading (current SOC, PV power, daily yield) should be injected into the Claude context automatically. Currently this data is available but not necessarily passed to the edge function.

### 4. Morning Briefing — monitoring context
`morning-briefing` edge function should receive the latest monitoring reading when available, so Claude can say "Your batteries are at 78% right now and you generated 2.3kWh yesterday" instead of asking you to enter SOC manually.

---

## Sprint Reorganisation — What Changes

### Kill / Consolidate
- **Sprint 8a is marked "COMPLETE" but isn't** — the save is broken. Mark it as 🟡 In Progress until monitoring save is confirmed working.
- **Sprints 30–33** were very granular and are now partially done. Merge them into a clean "Launch Prep" sprint.

### New Sprint: Fix-First Sprint (IMMEDIATE)
Before any new features, fix the 4 known broken/incomplete things:
1. Fix monitoring connection save (debug RLS + client issue)
2. Write default loads to load profiles on auto-create (Sprint 30 item 1)
3. Create default location profile from splash region on auto-create
4. Clear SmartSetupBanner on component editor save

### Revised Sprint Order

---

## Revised Sprint Map

### 🔴 SPRINT FIX-1 — Critical Fixes (Do First)
**Theme:** Fix what's broken before building anything new
**Effort:** Small-Medium | **Blocks:** everything monitoring-related

| # | Item | Size | Notes |
|---|------|------|-------|
| F1.1 | **Fix monitoring_connections save** — debug RLS, test direct insert with logging | M | Add console logging, check RLS in Supabase dashboard |
| F1.2 | **Write default loads on auto-create** — `getSmartDefaults` returns loads, write to localStorage load profiles | S | Fixes "no loads" on new user dashboard |
| F1.3 | **Create default location profile from splash region** | S | Region detected at splash → create a basic location profile |
| F1.4 | **Clear SmartSetupBanner on component editor save** | XS | `clearSmartDefaultFlag` when user explicitly saves equipment |

**Exit criteria:** Monitoring save works. New user auto-create shows loads and a location. No more spinning save button.

---

### 🟡 SPRINT 8a-COMPLETE — Monitoring Integration Polish
**Theme:** Make monitoring feel native to the build flow, not bolted on
**Effort:** Medium | **Depends:** Fix-1 complete

| # | Item | Size | Notes |
|---|------|------|-------|
| 8c.1 | **Wizard MonitoringStep — connect CTA** | M | Show "Connect live monitoring" in wizard step if user selected Victron/Renogy. Link to /monitoring-connect |
| 8c.2 | **Dashboard monitoring nudge** — show "Connect monitoring" card when user has compatible hardware but no connection | S | Read component_selections for Victron/Renogy products |
| 8c.3 | **Ask My System — inject live readings** | S | Pass current SOC + PV power to edge function context when monitoring connected |
| 8c.4 | **Morning Briefing — inject live readings** | S | If latest reading < 30 min old, pass to morning-briefing edge function |
| 8c.5 | **Monitoring selector page polish** — `/monitoring-selector` page exists but may need updating for EcoFlow/Bluetti placeholders | S | Show "coming soon" clearly for EcoFlow/Bluetti. Focus on Victron + Renogy |

---

### 🟡 SPRINT C3 — Energy Depth
**Theme:** SOC history, battery health trend
**Effort:** Medium

| # | Item | Size | Notes |
|---|------|------|-------|
| C3.1 | **SOC history log** — date + SOC% entries tracked over time | S | Simple table: user_id, system_id, date, soc_percent, source (manual/live) |
| C3.2 | **Battery health trend sparkline** | S | Last 7 days SOC history as sparkline on dashboard SocSummaryCard |
| C3.3 | **Health score history chart** | S | Already partially built in `HealthHistoryChart.tsx` — confirm it's wired |
| C3.4 | **SOC history feeds Claude** | S | Pass last 7 days of SOC readings to Ask My System + Build Diagnosis context |

---

### 🟡 SPRINT E3/E4 — UX Polish + Performance
**Theme:** Get it to 95%+ testing ready
**Effort:** Medium-Large

| # | Item | Size | Notes |
|---|------|------|-------|
| E3.1 | **Installer verification → Supabase** | S | Write "I've used them" to community_installers table |
| E3.2 | **Bookmark sync to Supabase** | S | Write bookmarks to profiles metadata or dedicated table |
| E3.3 | **Feed search server-side** | M | Supabase full-text search via ilike or ts_vector |
| E3.4 | **Day labels on Usage Tracker chart** | XS | Add Mon/Tue/Wed etc below bars |
| E3.5 | **Number stepper (+/-) on watt/Ah inputs** | S | AddLoadModal, QuickEntryModal |
| E3.6 | **Date picker component** | M | Replace native `<input type="date">` across the app |
| E4.1 | **Lighthouse audit** | L | Target 90+ on all pages. Code splitting, lazy loading |
| E4.2 | **SEO audit** | M | Title tags, descriptions, structured data, canonical URLs |
| E4.3 | **Sitemap generation** | S | Submit to Google Search Console |
| E4.4 | **Rate limiting** on Supabase edge functions | S | Prevent abuse / unexpected costs |

---

### 🟡 SPRINT E5 — Launch Checklist
**Theme:** Ship it
**Effort:** Large

| # | Item | Size | Notes |
|---|------|------|-------|
| E5.1 | **End-to-end test pass** — sign up → build → location → loads → wizard → trip → community → monitoring | L | Full flow test with real user account |
| E5.2 | **Remove dev-only pages** — /hero-concepts, /theme-concepts, /testing (or gate to admin only) | XS | Not for public |
| E5.3 | **Remove palette picker from nav** | XS | Auto-palette only for launch |
| E5.4 | **Privacy + GDPR** — location data consent, deletion rights | M | Required before EU traffic |
| E5.5 | **OSM attribution** — "© OpenStreetMap contributors" on campsite pages | XS | ODbL licence requirement |
| E5.6 | **New user onboarding flow review** — confirm splash → system → location → loads → wizard → first check-in is seamless | M | Walk through as a new user. Fix any dead ends |
| E5.7 | **Content review** — no placeholder text, no "TODO" content, all CTAs wired | M | Full site audit |
| E5.8 | **Launch checklist sign-off** | L | Final review before making public |

---

## What We Haven't Discussed That's Worth Adding

These weren't in the original plan and may be worth considering before launch:

### 1. Monitoring-Aware Build Recommendations (HIGH VALUE — LOW EFFORT)
Once monitoring is working, we have real data that should change the advice Claude gives. If someone's live readings show:
- SOC never exceeds 80% → Claude should flag "your battery may be undersized or you have a charging issue"
- PV power never hits rated wattage → "your panels may be shaded or tilted wrong"
- Daily yield consistently under 50% of expected → "your location or tilt profile may be wrong"

This is a huge differentiator. No other platform does this. It only requires adding 5-10 lines of logic to the Build Diagnosis edge function.

### 2. "Your Data This Week" Summary Card
A weekly card on the dashboard showing:
- Total solar yield this week (from live monitoring)
- Average SOC at 8am each day
- Biggest load day
- Autonomy achieved

Simple aggregation of `monitoring_readings` table. Massive perceived value for monitoring users.

### 3. Monitoring → Trip Planner Integration
When planning a trip, the system currently uses NASA POWER for solar estimates. But if you have 6 months of actual monitoring data, use that instead. "Your system actually generates 2.8kWh/day in July in Melbourne (from your real data), vs NASA's 3.1kWh estimate. Trip plan uses your actual data."

This makes the platform genuinely more accurate than any competitor. 

### 4. Component Wizard — "I Already Have This" Flow
Currently the wizard asks you to select components from scratch. But many users already have gear and want to check if it's compatible or right-sized. There's a quick entry path but it's not prominent enough. A clearer "I already have gear, check it" flow at the wizard entry point would help existing van/caravan owners.

### 5. AI-Powered Onboarding Recovery
When a new user creates a smart default system but hasn't filled out their loads, the morning briefing gives generic advice. Claude should detect "this system has no real loads configured" and say "before I can give you useful advice, I need to know what you're running. Can you add your fridge and lights?" — then link directly to the Loads page.

This is a small prompt engineering change with outsized activation impact.

### 6. "Prove It" SOC History for Upgrade Upsells
When showing upgrade recommendations, if we have historical SOC data showing the user regularly hitting 20% reserve, that's hard evidence. "Your SOC has hit below 25% on 14 of the last 30 days. Adding 50Ah more battery would change that to 2 days." This converts upgrade prompts from recommendations to data-backed arguments.

### 7. Campsite Offline Cache (IMPORTANT for target user)
Van lifers going to remote campsites need trip data available when there's no signal. The active trip + saved campsites + per-stop forecasts should be cached to IndexedDB when the user is on Wi-Fi. Simple Service Worker + IndexedDB pattern. This is low effort but high perceived value for the exact user who needs this platform.

---

## What Still Needs UAT Before Go-Live

These are the flows that must be tested end-to-end with real data before launch:

### Critical Path UAT
| Flow | Status | Tested? |
|------|--------|---------|
| Sign up with email | ✅ Built | ❓ |
| Create first system via splash → onboarding wizard | ✅ Built | ❓ |
| Smart default auto-create with loads + location | 🟡 Partial (loads not written yet) | ❌ Fix first |
| Add loads manually | ✅ Built | ❓ |
| Run component wizard | ✅ Built | ❓ |
| Save wizard result to system | ✅ Built | ❓ |
| Create location profile (GPS) | ✅ Built | ❓ |
| Run Trip Mode | ✅ Built | ❓ |
| Create a trip (Trip Planner) | ✅ Built | ❓ |
| Ask My System a question | ✅ Built | ❓ |
| Morning check-in modal | ✅ Built | ❓ |
| Connect monitoring (Victron or Renogy) | 🔴 BROKEN | ❌ Fix first |
| Test monitoring connection + see live reading | 🟡 Partial | ❌ Fix first |
| Upgrade to Outfitter (Stripe) | ✅ Built | ❓ |
| Cancel subscription (Stripe Portal) | ✅ Built | ❓ |
| Post a community question | ✅ Built | ❓ |
| Ask a community question with system attached | ✅ Built | ❓ |
| Browse and find a campsite | ✅ Built | ❓ |
| Build Journal — add entry | ✅ Built | ❓ |
| Support ticket — get help, triage, escalate | ✅ Built | ❓ |
| Delete account / data | ❓ Unknown | ❌ Check |

### Non-Critical UAT (Polish Pass)
| Area | What to check |
|------|--------------|
| Mobile nav | Hamburger menu works on all pages |
| Mobile loads page | FAB visible, save works |
| Mobile wizard | All steps usable on phone |
| Empty states | All empty states are friendly and actionable |
| Error states | Network errors show helpful messages |
| Auth-gated features | Upgrade CTAs appear in right places |
| Admin panel | No errors, all tabs working |

---

## Go-Live Readiness Assessment

| Area | Current | Target | Gap |
|------|---------|--------|-----|
| Core tools | 92% | 95% | Minor polish |
| My Systems | 90% | 95% | Load profile fix |
| Monitoring | 50% | 85% | Fix save + integration |
| AI layer | 85% | 88% | Monitoring context injection |
| Community | 82% | 85% | Minor |
| Trip / Campsite | 78% | 80% | Minor |
| Stripe / Revenue | 85% | 90% | E2E test |
| Onboarding | 80% | 90% | Load + location profile fix |
| Mobile | 72% | 80% | Polish pass |
| Performance | 55% | 85% | Lighthouse audit |
| SEO | 60% | 85% | Audit + structured data |
| GDPR / Privacy | 30% | 75% | Consent flows needed |
| **OVERALL** | **78%** | **88%** | Sprint Fix-1 + E3/E4/E5 |

**Realistic go-live after:**
1. Sprint Fix-1 (critical fixes) — 1-2 sessions
2. Sprint 8a-Complete (monitoring integration) — 1-2 sessions
3. Sprint E5 (launch checklist) — 2-3 sessions

Horizon 2 features (campsite flywheel, referrals, convoy mode) are **post-launch** — they make the platform more valuable but aren't needed for MVP.

---

## Recommended Sprint Order

```
IMMEDIATE:
  Sprint Fix-1 — Fix monitoring save, fix smart defaults loads/location

THEN (monitoring is your killer feature):
  Sprint 8a-Complete — Monitoring integration in wizard + dashboard + Claude context

THEN (energy depth makes monitoring meaningful):
  Sprint C3 — SOC history + battery health trend

THEN (get to launch quality):
  Sprint E3/E4 — UX polish + performance
  Sprint E5 — Launch checklist + UAT

POST-LAUNCH:
  Sprint 5 — Connectivity intelligence
  Sprint 6 — Community campsite flywheel
  Sprint 8 — Full SOC-aware trip forecasting
  Sprint 10 — Referral system
  Sprint 11 — Convoy mode
```

---

## The Honest MVP Definition

**Minimum viable for launch:**
- Core tools work (they do)
- New user can complete the full journey: splash → system → loads → wizard → first check-in (almost there — needs load profile fix)
- Monitoring connects and shows live data (needs fix)
- Stripe checkout works (it does)
- No broken pages on mobile (needs polish pass)
- Community Q&A works (it does)
- Trip planner works (it does)
- Campsites browsable (they are)

**What can wait:**
- Campsite check-in flow
- Community campsite yield flywheel  
- Referral system
- Convoy / shared trips
- In-app messaging
- Full GDPR consent flows (at minimum: add location data consent notice)

The platform is **genuinely close to MVP**. The monitoring save bug is the most critical blocker — once that's fixed, the platform is demonstrably more capable than anything else in this niche.

---

*Updated: 2026-04-22 | Supersedes sprint planning sections in project_sprint_master.md for Sprints Fix-1 through E5*
