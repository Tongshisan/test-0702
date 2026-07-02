# DIY Off-Grid Advisor — Sprint 11 Audit & Roadmap

---

## ✅ COMPLETED — Sprint 11 (This Session)

| # | Item | Status |
|---|------|--------|
| S1 | **Support Ticket Log (`/support-tickets`)** — Full ticket history page. Filters by status (open/in-progress/resolved/escalated) and by system. Ticket detail modal with timeline, triage results, resolution note, and "Mark as Resolved" action. Tickets saved to localStorage. | ✅ Done |
| S2 | **Community Resolution Layer in GetHelpModal** — "Similar builds fixed this by..." cards surface real-world fixes from builders with matching system type/voltage/chemistry. Badges show the matching system descriptor. | ✅ Done |
| S3 | **Knowledge Graph in GetHelpModal** — Each category now maps to specific Learn content (Deep Dive sections, Guides, Calculators). Triage results include a "Learn: [topic]" card linking directly to the relevant knowledge base section. | ✅ Done |
| S4 | **Ticket creation on triage** — Every GetHelpModal triage automatically creates a ticket in the user's log. "View ticket log →" link appears in the triage header. | ✅ Done |
| S5 | **My Tickets link in SystemDetail quick links** — Replaces "Share Build" in the quick links grid. Build Journal link now passes `?systemId=` correctly. | ✅ Done |
| S6 | **My Tickets tab in Profile** — Added as a navigation tab in the profile page tabs bar, linking to `/support-tickets`. | ✅ Done |

---

## 🔬 UX / UI AUDIT — Sprint 11 (Fresh Eyes)

### Layout & Flow

#### 1. Support Ticket Log — no cloud sync
**Problem:** Tickets are stored in localStorage only. If the user clears their browser, logs in on a different device, or uses incognito, their ticket history is gone. This is a significant trust issue for a "support" feature.
**Fix:** When user is logged in, sync tickets to a `support_tickets` Supabase table. localStorage remains the fallback for unauthenticated users.
**Severity:** High — this is the biggest gap in the new feature.

#### 2. GetHelpModal — "Similar builds" data is static
**Problem:** The similar builds fixes are hardcoded mock data. As the platform grows, these should be dynamically sourced from resolved community questions with matching system tags.
**Fix:** Query `community_questions` where `is_solved = true` and tags match the category + system voltage/chemistry. Surface the best-answer body as the "fix". This is the knowledge graph becoming real.
**Severity:** Medium — mock data is fine for now, but needs a real data path.

#### 3. Troubleshooting page — still not system-aware
**Problem:** (Carried from Sprint 10 audit — still not fixed.) The troubleshooting page shows all 38+ issues regardless of the user's system. This was flagged as the highest UX gap in the support flow.
**Fix:** If the user has an active system, auto-apply a soft filter: show issues relevant to their component categories first, with a "Show all issues" toggle.
**Severity:** High — this is the most impactful unfixed UX gap.

#### 4. My Systems quick links — "My Tickets" replaces "Share Build"
**Problem:** The quick links grid now shows "My Tickets" instead of "Share Build". But "Share Build" was a useful action — especially for complete builds. The grid is now 4 items: Loads, Upgrade Plan, Build Journal, My Tickets. "Share Build" is only accessible via the hero card button.
**Fix:** On complete builds, consider a 5th quick link or swap "Upgrade Plan" for "Share Build" since the hero card already has "Upgrade Plan" as the primary CTA.
**Severity:** Low — the hero card still has Share, so it's not lost.

#### 5. Profile page — "My Tickets" tab badge shows bestAnswers count
**Problem:** The "My Tickets" tab in the profile page incorrectly shows the `communityStats.bestAnswers` count as a badge. This is a copy-paste error from the Reputation tab.
**Fix:** Load the actual open ticket count from localStorage and show that as the badge instead.
**Severity:** Medium — confusing UX, wrong data.

#### 6. Cable Checker — product list max-h still too short
**Problem:** (Carried from Sprint 10 audit — still not fixed.) The product list in Cable Checker is capped at `max-h-52` (~208px), showing only ~5 products before scrolling. No visual indicator that more items exist below.
**Fix:** Increase to `max-h-72` (288px). Add a subtle gradient fade at the bottom. Add item count.
**Severity:** Medium

#### 7. Community sidebar — active filter count not shown on mobile
**Problem:** (Carried from Sprint 10 audit — still not fixed.) On mobile, the "Filters" button shows a green dot when filters are active, but doesn't show which or how many filters are active.
**Fix:** Show active filter count: "Filters (3)". Add "Clear all" button in the mobile drawer.
**Severity:** Medium

#### 8. Loads page — "Save Profile" button not visible on mobile
**Problem:** (Carried from Sprint 9 audit — still not fixed.) On mobile, the sticky context bar collapses and the "Save Profile" button is hidden.
**Fix:** Add a floating "Save" FAB on mobile that appears when `hasUnsavedChanges` is true.
**Severity:** Medium

#### 9. Component Wizard — no "Skip this step" for optional steps
**Problem:** (Carried from Sprint 9 audit — still not fixed.) Optional steps (Generator, DC-DC, Monitoring, AC Charging) show a full product list with no obvious "I don't need this" path.
**Fix:** Add a prominent "Skip — not applicable to my build" button at the top of optional steps.
**Severity:** Medium

#### 10. GetHelpModal — no photo upload
**Problem:** The support ticket flow asks users to describe their issue but doesn't allow photo uploads. For electrical issues, a photo of the wiring or monitoring screen is often the fastest path to diagnosis.
**Fix:** Add a photo upload step between "describe" and "triage". Photos save to the ticket record. If the user has build journal photos, offer to pull those in.
**Severity:** Medium — this was in the original vision and is still missing.

---

### What Others Are Doing (Competitive UX Observations)

#### A. Linear-style ticket status transitions
Linear's issue tracker uses smooth status transitions with keyboard shortcuts. Our ticket status change is a single "Mark as Resolved" button. Consider: Open → In Progress → Resolved as a step-through, with the ability to reopen.

#### B. Intercom-style "suggested articles" before ticket creation
Intercom shows 3 suggested help articles before letting you submit a ticket. We do this in the triage step — but we could surface it even earlier, at the category selection step. "Before you continue — 847 people with charging issues fixed it by checking cable sizing."

#### C. Notion-style resolution templates
When marking a ticket as resolved, Notion-style resolution templates could prompt: "What fixed it?" with quick-tap options ("Cable sizing", "Firmware update", "BMS reset", "Rewired connection", "Other"). This makes resolution data more structured and searchable.

#### D. GitHub-style "related issues" in ticket detail
GitHub shows related issues in the sidebar. Our ticket detail could show: "2 other tickets from your systems with similar issues" — linking them together. This is especially useful for recurring problems.

#### E. Duolingo-style streak for resolved tickets
Duolingo's streak mechanic is addictive. A "resolved streak" — "You've resolved 3 issues this month" — could encourage users to close out tickets rather than leaving them open forever.

#### F. Figma-style comment threads on tickets
Figma's comment threads allow back-and-forth on a specific point. Our ticket detail is one-directional (user describes, system triages). Adding a simple comment thread would allow the user to update the ticket as they try fixes.

---

## 📊 READINESS TABLE

| Dimension | Testing Ready | MVP Ready | Change vs Sprint 10 |
|-----------|:---:|:---:|:---:|
| **Core Tools** (Cable, Panel, Impact, Battery Bank, Solar Wiring) | 85% | 75% | 0% / 0% |
| **Component Wizard** (10-step, results, save) | 80% | 70% | 0% / 0% |
| **My Systems** (create, edit, health score, equipment) | 90% | 82% | 0% / +2% |
| **Loads Calculator** (DC/AC, profiles, save) | 85% | 75% | 0% / 0% |
| **Locations** (GPS, sun hours, tilt, shade) | 85% | 75% | 0% / 0% |
| **Community Q&A** (ask, answer, vote, subscribe) | 80% | 65% | 0% / 0% |
| **Build Journal** (entries, photos, milestones) | 75% | 60% | 0% / 0% |
| **Support / Get Help** (triage, community escalation, ticket log) | 75% | 58% | +15% / +18% |
| **System-Aware Tools** (context banner, pre-fill) | 70% | 55% | 0% / 0% |
| **Auth & Profiles** (login, signup, profile, roles) | 87% | 77% | +2% / +2% |
| **Knowledge Base** (Learn, Troubleshooting, FAQ, Guides) | 90% | 85% | 0% / 0% |
| **Pricing / Payments** (Stripe, subscription) | 5% | 10% | 0% / 0% |
| **SEO & Performance** | 70% | 65% | 0% / 0% |
| **Mobile Responsiveness** | 70% | 60% | 0% / 0% |
| **Overall Platform** | **78%** | **67%** | **+2% / +2%** |

> **Testing Ready** = feature works end-to-end, no critical bugs, usable by a real user  
> **MVP Ready** = polished enough for public launch, no embarrassing gaps

---

## 📋 WHAT'S BEEN DONE (Cumulative)

### Phase 1–6 (Pre-Sprint 9)
- ✅ Homepage, hero, slideshow, signup form
- ✅ Full knowledge base (Electrical 101, Deep Dive, Guides, Troubleshooting, FAQ, Buyer's Guide, Regulations, Glossary, Resource Hub)
- ✅ All quick calculators (Cable, Panel, Solar Wiring, Battery Bank, Voltage Upgrade, Lithium Upgrade, Compare, Impact, Inverter Load Plan)
- ✅ My Systems (create, edit, health score, equipment, cable runs, activity feed)
- ✅ Locations (GPS, sun hours, tilt, shade, mount, zones)
- ✅ Loads Calculator (DC/AC, profiles, save, print)
- ✅ Component Wizard (10 steps, results, save, wire diagram)
- ✅ Community Q&A (ask, answer, vote, subscribe, notifications, moderation)
- ✅ Price Tracker, Build Journal, Community Builds, Trip Mode, Usage Tracker, Upgrade Planner, Saved Quotes
- ✅ Auth (Supabase email/password), Profile, Admin panel
- ✅ Role architecture (Scout/Outfitter/Convoy/Installer/Admin)
- ✅ Feature access gates with UpgradePrompt

### Sprint 9
- ✅ completedStepIds persistence (scoped to system ID)
- ✅ Empty state for zero products (InverterStep, BatteryStep)
- ✅ "Back to Wizard" banner on Loads page
- ✅ Save Build discoverability (sticky sub-header)
- ✅ Health Score "Fix this →" links
- ✅ Step label tooltips on mobile
- ✅ Loading skeleton on wizard product steps
- ✅ "Start fresh or continue?" prompt
- ✅ Wire showSaveToast to actual save event
- ✅ Exit buttons use handleExitAttempt
- ✅ Undo for "Clear all" on Loads page
- ✅ Live Wh/day total in Loads sticky context bar
- ✅ Skeleton + EmptyProductState for all product steps

### Sprint 10
- ✅ SystemContextBanner — reusable system-aware pre-fill banner
- ✅ Cable Checker — system-aware (voltage + chemistry pre-fill)
- ✅ Panel Checker — system-aware (voltage + panel pre-fill)
- ✅ Impact Calculator — system-aware (active system pre-fill)
- ✅ GetHelpModal — 3-step support triage from My Systems

### Sprint 11 (This Session)
- ✅ Support Ticket Log (`/support-tickets`) — full ticket history, filters, detail modal, resolve action
- ✅ Community Resolution Layer — "Similar builds fixed this by..." in GetHelpModal triage
- ✅ Knowledge Graph — category → learn content mapping in GetHelpModal triage
- ✅ Ticket auto-creation on triage — every GetHelpModal triage saves a ticket
- ✅ My Tickets quick link in SystemDetail
- ✅ My Tickets tab in Profile page
- ✅ Build Journal link now passes `?systemId=` correctly

---

## 🔴 WHAT STILL NEEDS TO BE DONE

### 🚨 BIGGEST BLOCKER FOR MVP: Stripe / Payments
The platform has no payment infrastructure. All paid tiers (Outfitter, Convoy) show "Coming Soon". Without payments, there's no revenue, no conversion funnel, and no reason to launch publicly. This is the single biggest blocker.

---

### Sprint 12 — Recommended Next Sprint

#### High Priority
| # | Item | Why |
|---|------|-----|
| P1 | **Stripe integration** — Outfitter ($7/mo) and Convoy ($15/mo) subscription checkout | **MVP blocker** — no revenue without this |
| P2 | **Troubleshooting page — system-aware filtering** — Auto-filter issues to user's component categories | Highest UX gap in support flow (carried 2 sprints) |
| P3 | **Support tickets — Supabase sync** — Sync tickets to DB when user is logged in | Trust issue — localStorage-only tickets get lost |
| P4 | **Profile "My Tickets" badge fix** — Show open ticket count, not bestAnswers count | Wrong data in badge |

#### Medium Priority
| # | Item | Why |
|---|------|-----|
| M1 | **GetHelpModal — photo upload** — Allow users to attach photos to their help request | Completes the support ticket concept |
| M2 | **Mobile FAB for Loads "Save Profile"** — Floating action button on mobile | Carried from Sprint 9, still broken on mobile |
| M3 | **Wizard "Skip this step" for optional steps** — Generator, DC-DC, Monitoring, AC Charging | Carried from Sprint 9, causes user confusion |
| M4 | **Community sidebar — show active filter count on mobile** | UX clarity |
| M5 | **Cable Checker product list — increase max-h** — Show more products without scrolling | UX friction |
| M6 | **Similar builds — dynamic data** — Source from resolved community questions | Makes knowledge graph real |

#### Tech Debt
| # | Item | Size |
|---|------|------|
| T1 | **SystemDetail.tsx ~800 lines** — Split into sub-components | Large |
| T2 | **loads/page.tsx ~1467 lines** — Split into sub-components | Large |
| T3 | **ResultsStep.tsx ~1290 lines** — Extract sub-components | Large |
| T4 | **cable-checker/page.tsx ~1121 lines** — Split into sub-components | Medium |
| T5 | **panel-checker/page.tsx ~1200 lines** — Split into sub-components | Medium |

#### Lower Priority
| # | Item | Why |
|---|------|-----|
| L1 | **Palette picker removal from nav** — Replace with auto-palette from location | Pre-launch cleanup |
| L2 | **Hero lifecycle stage system** — 6 stages with distinct caption sets | Personalisation |
| L3 | **SOC-aware charging strategy** — Trip mode / usage tracker with current SOC input | Advanced feature |
| L4 | **Keyboard shortcuts discoverability** — Persistent `?` hint on tool pages | Power user UX |
| L5 | **Undo for system delete / cable run delete** — 5-second undo toast | Safety net |
| L6 | **Ticket resolution templates** — Quick-tap "what fixed it" options | Structured resolution data |
| L7 | **Ticket comment threads** — Allow user to update ticket as they try fixes | Richer support flow |

---

## 🗺️ SPRINT PRIORITY ORDER

```
Sprint 12: Stripe payments (P1) + Troubleshooting system-aware (P2) + Ticket Supabase sync (P3) + Profile badge fix (P4)
Sprint 13: GetHelp photo upload (M1) + Mobile Loads FAB (M2) + Wizard Skip (M3) + Community filter count (M4)
Sprint 14: Tech debt split (T1-T5) + Pre-launch cleanup (L1, L2)
Sprint 15: Launch prep — SEO audit, performance, final QA
```

---

## 🚨 MVP CRITICAL PATH

The platform is **67% MVP-ready**. The critical path to launch:

1. **Stripe payments** — Without this, there's no business model. Everything else is secondary.
2. **Troubleshooting system-aware** — The support flow is the platform's biggest differentiator. It needs to feel smart.
3. **Support tickets Supabase sync** — Tickets stored only in localStorage will be lost. This is a trust issue.
4. **Mobile responsiveness** — Several pages have layout issues on mobile that would embarrass a public launch.
5. **Remove dev-only features** — Palette picker, hero concepts page, theme concepts page should be hidden or removed before launch.
6. **Final SEO audit** — Title tags, structured data, canonical URLs need a pass before indexing.
