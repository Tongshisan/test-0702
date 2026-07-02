# DIY Off-Grid Advisor — Parallel Project Tracks & Sprint Map

> Last updated: 2025-07  
> This document tracks all parallel workstreams and their next sprints.

---

## Overview — 5 Parallel Tracks

| # | Track | Focus | Status |
|---|-------|-------|--------|
| A | **AI Intelligence** | Claude integrations across the platform | 🟡 Starting |
| B | **Revenue / Stripe** | Paid plans, checkout, subscription management | 🔴 Blocked (needs Stripe connection) |
| C | **Energy Intelligence** | SOC-aware forecasting, real-world energy modelling | 🟡 Planned |
| D | **Community Depth** | @mentions, reactions, installer verification, feed polish | 🟡 Planned |
| E | **Mobile & Launch Prep** | Mobile audit, performance, end-to-end testing, launch checklist | 🟡 Planned |

---

## Track A — AI Intelligence (Claude Integrations)

### What's already built
- Smart Search (`/smart-search`) — global search, user guide assistant, product validation, manual Q&A. Streaming SSE.
- Task Rewriter (`/task-rewriter`) — admin only
- Hero Brief Rewriter (`/hero-brief-rewriter`) — admin only
- Generate Hero Image (`/generate-hero-image`) — admin only
- Product Manual Q&A — user-facing on product manual page

### Planned integrations (priority order)

| Priority | Feature | Where | Effort |
|----------|---------|-------|--------|
| 🔥🔥🔥 | **"Ask About My System" chat** | My Systems dashboard | High |
| 🔥🔥🔥 | **Build Diagnosis** | My Systems dashboard | Medium |
| 🔥🔥 | **Load Sanity Check** | Loads page (AddLoadModal) | Low |
| 🔥🔥 | **Component Wizard Results Explanation** | Wizard results step | Medium |
| 🔥 | **Journal Entry Auto-Tagging** | Build Journal | Low |
| 🔥 | **Upgrade Recommendation Narrative** | Upgrade Planner | Medium |
| — | **Community Answer Quality Check** | Community Q&A | Low |

---

### Sprint A1 — "Ask About My System" + Build Diagnosis
**Goal:** Two Claude features on the My Systems dashboard that make it feel alive.

#### A1.1 — "Ask About My System" contextual chat
- New edge function: `ask-my-system`
  - Accepts: full system snapshot (battery, panels, loads, location, health score, compat flags) + conversation history
  - Returns: streaming Claude response with system-aware context
  - Claude model: `claude-haiku-4-5-20251001`
- New dashboard card: `AskMySystemCard`
  - Chat input at bottom, message thread above
  - System context injected silently (user doesn't see the prompt)
  - Suggested starter questions: "Will I make it through winter?", "What should I upgrade first?", "Is my battery sized right?"
  - Conversation persists in component state (not saved to DB — session only)
  - Feature-gated: Scout gets 3 questions/day, Outfitter+ unlimited
- Placement: Full-width card at bottom of dashboard grid (Row 5)

#### A1.2 — Build Diagnosis
- New edge function: `diagnose-build`
  - Accepts: full system snapshot + health score + compat flags
  - Returns: plain-English diagnosis with 3 sections: What's working, What needs attention, Recommended next steps
  - One-shot (not streaming) — response cached for 24h per system
- New dashboard card: `BuildDiagnosisCard`
  - "Run Diagnosis" button → loading state → formatted result
  - Result shows: green/amber/red sections, specific component callouts, links to relevant tools
  - "Last diagnosed X ago" timestamp
  - Feature-gated: Outfitter+ only (Scout sees teaser)
- Placement: Replaces or sits alongside Health Score card

---

### Sprint A2 — Load Sanity Check + Wizard Explanation
**Goal:** Claude makes the two most-used tools smarter.

#### A2.1 — Load Sanity Check
- Triggered when user adds a load with watts outside expected range for that category
- Edge function: `validate-load` — accepts category + watts + description, returns flag + explanation
- Inline warning in AddLoadModal: "That seems high for a [category] — did you mean X watts?"
- Non-blocking — user can dismiss and proceed
- No feature gate — available to all users (low cost, high value for new users)

#### A2.2 — Component Wizard Results Explanation
- After wizard generates recommendations, "Explain this" button appears
- Edge function: `explain-wizard-results` — accepts all wizard inputs + recommendations
- Returns: plain-English rationale for each recommendation (why this battery size, why this MPPT, etc.)
- Displayed in an expandable panel below the results table
- Feature-gated: Outfitter+ only

---

### Sprint A3 — Journal Auto-Tagging + Upgrade Narrative
**Goal:** Claude adds intelligence to the tracking and planning tools.

#### A3.1 — Journal Entry Auto-Tagging
- When user saves a journal entry, Claude suggests tags (category, mood, components mentioned)
- Edge function: `tag-journal-entry` — accepts entry text, returns suggested tags
- Non-blocking — suggestions appear as clickable pills, user accepts or ignores
- Available to all users with journal access (Outfitter+)

#### A3.2 — Upgrade Recommendation Narrative
- In Upgrade Planner, each stage gets a "Why this order?" explanation
- Edge function: `explain-upgrade-stage` — accepts current system + stage details
- Returns: 2-3 sentence rationale for why this upgrade comes before others
- Displayed as a subtle info block in each stage card
- Feature-gated: Outfitter+

---

## Track B — Revenue / Stripe

> **BLOCKED** — requires Stripe connection in Readdy platform.  
> All code is ready to write once connected.

### Sprint B1 — Stripe Core (CRITICAL)
- Connect Stripe in Readdy
- Edge function: `create-checkout-session` — Outfitter + Convoy plans
- Edge function: `stripe-webhook` — update `profiles.role` on payment success
- Pricing page CTAs → Stripe checkout (replace "Coming Soon")
- Post-payment redirect → welcome screen with role confirmation

### Sprint B2 — Subscription Management
- Subscription management page (`/billing`)
- Upgrade / downgrade / cancel flow
- Billing portal link (Stripe Customer Portal)
- Role downgrade handling (graceful feature removal)

---

## Track C — Energy Intelligence

### Sprint C1 — SOC-Aware Energy Forecast
**Goal:** Answer "will MY battery, at MY current SOC, with MY forecast, running MY loads, be enough?"

- SOC input widget on My Systems dashboard (slider + manual entry)
- SOC-aware energy forecast: current SOC + forecast solar + daily loads + charge sources
- "Will I make it?" answer: days until battery hits 20% SOC at current consumption
- Charging strategy recommendation based on SOC + forecast (not just avg sun hours)
- Alternator charge contribution to daily energy budget (hours driving × DC-DC output)
- Wired into Trip Mode and Usage Tracker as well

### Sprint C2 — Real-World Calibration
- "Actual vs planned" comparison on Usage Tracker
- System health trend over time (health score history chart)
- Notification digest: weekly email summary of system status

---

## Track D — Community Depth

### Sprint D1 — Feed Polish + @Mentions
- @mentions in comment threads (autocomplete from community members)
- Reaction summary tooltip (who reacted — hover)
- Pinned/primary system selector (mark one system as default)
- Community Feed mobile filter — horizontal scroll more obvious

### Sprint D2 — Installer Verification
- Installer verification flow — "I've used this installer" button on directory listing
- Verified badge on installer cards
- Installer response to reviews
- Location-tagged Solar Reports — share real yield data from Trip Mode

---

## Track E — Mobile & Launch Prep

### Sprint E1 — Mobile Audit
- Mobile nav audit — all pages
- Sticky save/action bar on Loads page (mobile)
- Community Feed mobile filter
- Skeleton loading on key pages (My Systems, Community Feed)

### Sprint E2 — Performance & SEO
- Lighthouse audit — target 90+ on all pages
- Sitemap generation
- Rate limiting on Supabase edge functions
- Privacy policy + Terms of service — content review

### Sprint E3 — Launch Checklist
- End-to-end testing pass (all critical flows)
- Remove any remaining dev-only UI
- Launch checklist sign-off

---

## Recommended Sprint Order

Given current state (Stripe blocked, AI is the highest-impact unblocked work):

```
NOW:     Sprint A1 — Ask My System + Build Diagnosis
NEXT:    Sprint A2 — Load Sanity Check + Wizard Explanation
THEN:    Sprint C1 — SOC-Aware Energy Forecast
THEN:    Sprint A3 — Journal Auto-Tagging + Upgrade Narrative
THEN:    Sprint D1 — Community Depth
THEN:    Sprint E1 — Mobile Audit
WHEN STRIPE CONNECTS: Sprint B1 immediately
```

---

## Readiness Estimates (post-dashboard-redesign)

| Feature / Area | Testing Ready | MVP Ready |
|----------------|:-------------:|:---------:|
| My Systems Dashboard | 90% | 85% |
| AI Intelligence | 15% | 10% |
| Revenue / Stripe | 0% | 0% |
| Energy Intelligence | 40% | 30% |
| Community Depth | 80% | 65% |
| Mobile | 60% | 50% |
| **OVERALL** | **84%** | **76%** |