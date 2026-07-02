# DIY Off-Grid Advisor — Sprint 10 Audit & Roadmap

---

## ✅ COMPLETED — Sprint 10 (This Session)

| # | Item | Status |
|---|------|--------|
| S1 | **SystemContextBanner component** — Reusable banner that reads the active system and offers to pre-fill tool inputs. Shows voltage, chemistry, battery Ah, panel watts, loads Wh/day, sun hours. Applied/dismissed state. | ✅ Done |
| S2 | **Cable Checker — system-aware** — Banner pre-fills system voltage and battery chemistry (LiFePO4 / AGM). Clears on "Start fresh". | ✅ Done |
| S3 | **Panel Checker — system-aware** — Banner pre-fills system voltage and attempts to match Panel A from saved panel specs. | ✅ Done |
| S4 | **Impact Calculator — system-aware** — Banner pre-fills active system ID, switching the calculator context to the user's saved system. | ✅ Done |
| S5 | **GetHelpModal — Support ticket entry point** — "Get Help" button on every system hero card. 3-step flow: category → describe → triage. Triage is system-aware (knows your voltage, chemistry, components, monitoring). Escalates to community with build pre-attached. | ✅ Done |

---

## 🔬 UX / UI AUDIT — Sprint 10 (Fresh Eyes)

### Layout & Flow

#### 1. Dropdown boxes — selection area too small on mobile
**Problem:** The system voltage selector (12V / 24V toggle) and chemistry selector in Cable Checker use small pill buttons. On mobile, the tap target is ~32px — below the 44px minimum recommended by Apple HCI guidelines. Users frequently mis-tap.
**Fix:** Increase button height to `py-2.5` minimum on mobile. Add `min-h-[44px]` to all toggle buttons.
**Severity:** Medium

#### 2. Product list in Cable Checker — max-h-52 is too short
**Problem:** The product list in Cable Checker is capped at `max-h-52` (~208px), showing only ~5 products before scrolling. With 50+ products, users have to scroll extensively to find their device. The scroll area has no visual indicator that more items exist below.
**Fix:** Increase to `max-h-72` (288px). Add a subtle gradient fade at the bottom to indicate scrollability. Add item count: "Showing 12 of 47 products".
**Severity:** Medium

#### 3. Panel Checker — no "clear" button on panel selection
**Problem:** Once a panel is selected in Panel Checker, there's no obvious way to clear it and start over. The only option is to select a different panel from the dropdown. If the user wants to go back to "no panel selected", they have to reload the page.
**Fix:** Add a small "✕ Clear" button next to the selected panel name in the spec preview area.
**Severity:** Low

#### 4. Community Q&A — sidebar filter state not visible on mobile
**Problem:** On mobile, the sidebar is hidden behind a "Filters" button. When filters are active (tag, status, brand), the button shows a green dot — but there's no indication of *which* filters are active. Users don't know what's filtering their results.
**Fix:** Show active filter count in the button: "Filters (3)". On the mobile drawer, show a "Clear all" button at the top when any filter is active.
**Severity:** Medium

#### 5. My Systems — "Get Help" button placement
**Problem:** The "Get Help" button is now in the hero card action row alongside "Share" and the next-step CTA. On narrow screens (1024px), all three buttons can overflow or wrap awkwardly.
**Fix:** On mobile, collapse "Share" and "Get Help" into an overflow menu (⋯) and keep only the primary CTA visible. On desktop, the current layout is fine.
**Severity:** Low

#### 6. Troubleshooting page — no system-aware filtering
**Problem:** The troubleshooting page shows all 38+ issues regardless of the user's system. A user with a Victron MPPT sees AGM sulfation issues. A cabin user sees van-specific issues. The category filter helps but requires manual selection.
**Fix:** If the user has an active system, auto-apply a soft filter: show issues relevant to their component categories first, with a "Show all issues" toggle. This is the next logical step after the GetHelpModal triage.
**Severity:** High — this is the biggest UX gap in the support flow.

#### 7. Impact Calculator — system selector panel is redundant when SystemContextBanner is present
**Problem:** The Impact Calculator now has both a SystemContextBanner (new) AND a manual system selector panel on the left. These do the same thing. The banner is cleaner but the panel has more context (shows current state values).
**Fix:** When the banner is applied, collapse the system selector panel to just show the active system name + a "Switch system" link. Keep the "Current State" values visible — they're genuinely useful.
**Severity:** Low

#### 8. Build Journal — no link from My Systems quick links
**Problem:** The quick links grid on My Systems includes "Build Journal" but it navigates to `/build-journal` without passing `?systemId=`. The Build Journal page then shows all entries across all systems, not filtered to the current one.
**Fix:** Pass `?systemId=${system.id}` in the Build Journal quick link. The Build Journal page should filter by systemId when present.
**Severity:** Medium

#### 9. Loads page — "Save Profile" button not visible on mobile
**Problem:** (Carried from Sprint 9 audit — still not fixed.) On mobile, the sticky context bar collapses and the "Save Profile" button is hidden. Users on mobile have no obvious way to save their loads.
**Fix:** Add a floating "Save" FAB on mobile that appears when `hasUnsavedChanges` is true.
**Severity:** Medium

#### 10. Component Wizard — no "Skip this step" for optional steps
**Problem:** (Carried from Sprint 9 audit — still not fixed.) Optional steps (Generator, DC-DC, Monitoring, AC Charging) show a full product list with no obvious "I don't need this" path.
**Fix:** Add a prominent "Skip — not applicable to my build" button at the top of optional steps.
**Severity:** Medium

---

### What Others Are Doing (Competitive UX Observations)

#### A. Notion-style inline help tooltips
Most modern SaaS tools (Notion, Linear, Figma) use inline `?` tooltips that expand on hover with a short explanation + a "Learn more" link. The platform has `FieldTooltip` but it's only used in a few places. Expanding this to every technical field (Voc, Vmp, DoD, MPPT, etc.) would significantly reduce confusion for beginners.

#### B. Guided empty states (Loom / Intercom style)
When a user has no system, no loads, or no location — the empty state should be a guided prompt, not just "No data yet". Loom does this well: empty states are mini-tutorials. "You haven't added any loads yet — here's how loads work and why they matter."

#### C. Progress rings instead of step bars (Duolingo / Headspace)
The 4-step setup checklist uses a linear bar. A circular progress ring (like Duolingo's streak ring) is more emotionally engaging and works better on mobile. Consider for the System Health Score display.

#### D. Contextual "people like you" social proof (Airbnb / Strava)
When a user is sizing a 24V LiFePO4 van system, showing "847 builders with a similar setup used 200Ah batteries" is more persuasive than a generic recommendation. The community data exists — it just needs to be surfaced at the right moment.

#### E. Keyboard shortcuts for power users (Linear / GitHub)
Linear's `?` shortcut opens a keyboard shortcuts modal. The platform has `KeyboardShortcutsModal` but it's not discoverable. Add a persistent `?` hint in the bottom-right corner of tool pages.

#### F. Undo / redo for destructive actions (Figma / Notion)
Figma's undo is instant and obvious. The platform has undo for "Clear all" on Loads (added in Sprint 9) but not for: deleting a system, removing a cable run, clearing equipment. These should all have 5-second undo toasts.

---

## 📊 READINESS TABLE

| Dimension | Testing Ready | MVP Ready | Change vs Sprint 9 |
|-----------|:---:|:---:|:---:|
| **Core Tools** (Cable, Panel, Impact, Battery Bank, Solar Wiring) | 85% | 75% | +5% / +5% |
| **Component Wizard** (10-step, results, save) | 80% | 70% | +10% / +10% |
| **My Systems** (create, edit, health score, equipment) | 90% | 80% | +5% / +5% |
| **Loads Calculator** (DC/AC, profiles, save) | 85% | 75% | 0% / 0% |
| **Locations** (GPS, sun hours, tilt, shade) | 85% | 75% | 0% / 0% |
| **Community Q&A** (ask, answer, vote, subscribe) | 80% | 65% | 0% / 0% |
| **Build Journal** (entries, photos, milestones) | 75% | 60% | 0% / 0% |
| **Support / Get Help** (triage, community escalation) | 60% | 40% | +60% / +40% (new) |
| **System-Aware Tools** (context banner, pre-fill) | 70% | 55% | +70% / +55% (new) |
| **Auth & Profiles** (login, signup, profile, roles) | 85% | 75% | 0% / 0% |
| **Knowledge Base** (Learn, Troubleshooting, FAQ, Guides) | 90% | 85% | 0% / 0% |
| **Pricing / Payments** (Stripe, subscription) | 5% | 10% | 0% / 0% |
| **SEO & Performance** | 70% | 65% | 0% / 0% |
| **Mobile Responsiveness** | 70% | 60% | 0% / 0% |
| **Overall Platform** | **76%** | **65%** | **+3% / +4%** |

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

### Sprint 10 (This Session)
- ✅ SystemContextBanner — reusable system-aware pre-fill banner
- ✅ Cable Checker — system-aware (voltage + chemistry pre-fill)
- ✅ Panel Checker — system-aware (voltage + panel pre-fill)
- ✅ Impact Calculator — system-aware (active system pre-fill)
- ✅ GetHelpModal — 3-step support triage from My Systems

---

## 🔴 WHAT STILL NEEDS TO BE DONE

### 🚨 BIGGEST BLOCKER FOR MVP: Stripe / Payments
The platform has no payment infrastructure. All paid tiers (Outfitter, Convoy) show "Coming Soon". Without payments, there's no revenue, no conversion funnel, and no reason to launch publicly. This is the single biggest blocker.

---

### Sprint 11 — Recommended Next Sprint

#### High Priority
| # | Item | Why |
|---|------|-----|
| P1 | **Stripe integration** — Outfitter ($7/mo) and Convoy ($15/mo) subscription checkout | **MVP blocker** — no revenue without this |
| P2 | **Troubleshooting page — system-aware filtering** — Auto-filter issues to user's component categories | Highest UX gap in support flow |
| P3 | **Mobile FAB for Loads "Save Profile"** — Floating action button on mobile | Carried from Sprint 9, still broken on mobile |
| P4 | **Wizard "Skip this step" for optional steps** — Generator, DC-DC, Monitoring, AC Charging | Carried from Sprint 9, causes user confusion |

#### Medium Priority
| # | Item | Why |
|---|------|-----|
| M1 | **Community — system-aware question matching** — When posting, surface questions from users with matching system type + voltage | Core differentiator vs Reddit |
| M2 | **GetHelpModal — photo upload** — Allow users to attach photos to their help request | Completes the support ticket concept |
| M3 | **Build Journal — filter by systemId** — Pass systemId from My Systems quick link | Data integrity issue |
| M4 | **Cable Checker product list — increase max-h** — Show more products without scrolling | UX friction |
| M5 | **Community sidebar — show active filter count on mobile** | UX clarity |
| M6 | **Wizard region change warning** — Warn when region changes with existing selections | Carried from Sprint 9 |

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
| L6 | **Health Score completeness dimension fix-links** — Show missing components with jump links | UX completeness |

---

## 🗺️ SPRINT PRIORITY ORDER

```
Sprint 11: Stripe payments (P1) + Troubleshooting system-aware (P2) + Mobile Loads FAB (P3) + Wizard Skip (P4)
Sprint 12: Community system-aware matching (M1) + GetHelp photo upload (M2) + Build Journal systemId (M3)
Sprint 13: Tech debt split (T1-T5) + Pre-launch cleanup (L1, L2)
Sprint 14: Launch prep — SEO audit, performance, final QA
```

---

## 🚨 MVP CRITICAL PATH

The platform is **65% MVP-ready**. The critical path to launch:

1. **Stripe payments** — Without this, there's no business model. Everything else is secondary.
2. **Mobile responsiveness** — Several pages have layout issues on mobile that would embarrass a public launch.
3. **Troubleshooting system-aware** — The support flow is the platform's biggest differentiator. It needs to feel smart.
4. **Final SEO audit** — Title tags, structured data, canonical URLs need a pass before indexing.
5. **Remove dev-only features** — Palette picker, hero concepts page, theme concepts page should be hidden or removed before launch.
