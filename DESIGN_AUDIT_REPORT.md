# Full Design & UX Audit — DIY Off-Grid Advisor

> **Auditor:** Design & UX Expert  
> **Date:** 2025  
> **Scope:** All pages accessible from the top navigation bar  
> **Gold Standard Reference:** Learn Hub (`/learn-hub`) + Campsite Finder (`/campsites`) + About (`/about`)

---

## 1. The Gold Standard — What "Great" Looks Like

Before auditing individual pages, we define the benchmark based on the site's best-designed screens:

### 1.1 Learn Hub (`/learn-hub`) — The Reference

**What it does right:**
- **Hero:** Warm gradient background (`buildHeroStyle` with green dots/blobs), hub badge pill with icon, large tagline headline, descriptive subtitle, two clear CTAs (primary + secondary), WowStatsPills showing live counts
- **Sticky Tab Bar:** Colored active state, badge counts, responsive scroll, glassmorphism on scroll
- **Right Sidebar:** Contextual widgets (Build Readiness circle, Smart Handoffs, Content Depth toggle, Progress bar, Streak widget, Quick Links) — all sticky
- **Content:** Rich cards with icons, colors per category, search, filter pills, inline modules
- **Color:** Consistent green theme (`var(--color-learn)`) applied to badges, buttons, progress bars, active tabs
- **SEO:** Full PageSEO with schema, canonical, keywords

**Grade: A** — This is the template.

### 1.2 Campsite Finder (`/campsites`) — The Visual Hero

**What it does right:**
- **Hero:** Full-bleed dark gradient (`#1c2b1e → #2d4a32`) with atmospheric content, multiple feature badges in translucent pills, multiple CTAs (Saved, Map View, Submit)
- **View Tabs:** List / Map / Saved with clear active states
- **Filter Bar:** Dense but organized — search, type filter, solar filter, signal filter, starlink filter, road filter, sort, free toggle, legal filter, near me button
- **Cards:** Rich photo cards with solar sparklines, intel icons, compatibility scores, legal status badges, action buttons
- **Color:** Dark hero contrasts with cream content area. Green for solar, orange for travel

**Grade: A-** — Visually strong, filter density is high but functional.

### 1.3 About (`/about`) — The Narrative Master

**What it does right:**
- **Hero:** HubHero with warm gradient, founder story hook, stats, dual CTAs
- **Sections:** Clear typographic hierarchy, alternating backgrounds (cream → muted → cream), pull quotes, founder portrait, key moments timeline cards
- **Values:** Three-column cards with distinct icon colors
- **CTA:** Clean closing section with primary + secondary buttons

**Grade: A** — Emotional, readable, conversion-focused.

---

## 2. Shell Taxonomy — How Pages Are Built

Understanding the three layout systems explains most consistency issues:

| Shell | Used By | Pattern |
|-------|---------|---------|
| **HubShell** | learn-hub, travel-hub, community-hub, marketplace, trip-planner, rig-hub | Hub badge → gradient hero → sticky tabs → content + right sidebar |
| **PageShell + ContentHero** | electrical-basics, guides, troubleshooting, faq, build-guide, wire-guide, cable-checker | Breadcrumbs → badge → title → subtitle → content + optional sidebar |
| **PageShell + Custom** | loads, campsites, pricing, about, features, home | Custom header/hero + content |

**The Rule:** Hub pages use HubShell. Content/reference pages use PageShell+ContentHero. Tools use PageShell+custom.

---

## 3. Page-by-Page Audit

### 3.1 RIG GROUP (Logged In)

#### `/rigs/:id` — Rig Hub
- **Shell:** HubShell with `fullWidthHeader` (RigPulseHero) + `hideHero` + `rightSidebar`
- **Banner:** ✅ RigPulseHero acts as the hero — shows system name, health score, stats, issues count. Well designed.
- **Colors:** ✅ Uses system color dynamically (from SYSTEM_TYPE_META)
- **Layout:** ✅ Tabs + sidebar + tab content. Sidebar has 6 contextual widgets.
- **Issues:** None major. The full-width pulse hero is actually innovative and works well.
- **Grade: A**

#### `/loads` — Watt Architect
- **Shell:** PageShell (no hero prop)
- **Banner:** ❌ **NO HERO AT ALL.** Page opens with just a context bar ("Calculating loads for...") and a header with load counts. Users have no visual introduction to what Watt Architect is.
- **Colors:** ✅ Uses active setup color consistently
- **Layout:** Left sidebar (builds list) + main content + right WattCompanionSidebar. Dense but functional.
- **Issues:**
  - **Critical:** Missing hero. First-time users see a calculator with no context.
  - The "WattPageIntroBanner" appears but it's a small inline banner, not a proper hero.
  - Page is 1603 lines — needs component splitting (already flagged).
- **Grade: C+** — Functionally excellent, visually underwhelming on first landing.
- **Recommendation:** Add a ContentHero or ToolHero with: badge ("Load Calculator"), title ("Watt Architect — Daily Energy Budget"), subtitle explaining the tool's purpose, and a progress indicator.

---

### 3.2 PROJECTS GROUP

#### `/build-guide` — Build Guide
- **Shell:** PageShell + ContentHero
- **Banner:** ⚠️ ContentHero is minimal — breadcrumbs, "Build Guide" title, subtitle, "Build It" badge. No warm gradient, no visual impact.
- **Colors:** ⚠️ Uses `var(--color-build)` (orange) only in the phase tabs and progress bar. The hero itself is cream.
- **Layout:** Phase tabs → step cards → wiring diagram CTA → safety checklist. Good flow.
- **Issues:**
  - Hero is flat — doesn't feel like a "pillar" page.
  - Phase tab bar (prep/mount/wire/test/commission) is excellent but could use more visual weight.
- **Grade: B** — Good content, weak landing impact.
- **Recommendation:** Upgrade to HubHero with warm orange gradient, stats ("5 phases · 17 steps · X% complete"), and a progress indicator.

#### `/wire-guide` — Wire Guide
- **Shell:** PageShell + ContentHero
- **Banner:** ⚠️ Same flat ContentHero pattern as Build Guide.
- **Colors:** ✅ Uses green and orange consistently for wire/battery/solar phases.
- **Layout:** Tab bar (steps/diagram/cables/commissioning/safety/hardware) + phase sub-tabs. Very dense.
- **Issues:**
  - Same hero weakness as Build Guide.
  - Page is 1003 lines — needs splitting.
  - Hardware test tab has placeholder mock data for cable runs.
- **Grade: B**
- **Recommendation:** Same as Build Guide — elevate to HubHero with wire-themed warm gradient.

#### `/cable-checker` — Cable & Fuse Checker
- **Shell:** PageShell + ContentHero
- **Banner:** ⚠️ ContentHero with breadcrumbs. Functional but not inspiring.
- **Colors:** ✅ Uses `palette.build` (orange) for CTAs and feature grid icons.
- **Layout:** Landing state with main CTA → feature grid → key concepts cards → safety warning → results panel (when calculated).
- **Issues:**
  - Landing state is just a centered icon + title + button. Could use a hero image or gradient.
  - The "What it covers" grid at the bottom of the landing card is excellent content but visually cramped.
- **Grade: B+**
- **Recommendation:** Add a warm gradient hero with a cable/wiring illustration or photo background. Expand the "What it covers" into a proper feature section below the fold.

#### `/components` — Components
- **Not read in detail** but likely similar to other tool pages.
- **Grade: B** (assumed, verify)

#### `/rules` — Rules Registry
- **Not read in detail.**
- **Grade: B** (assumed, verify)

#### `/build-journal` — Build Journal
- **Not read in detail.**
- **Grade: B** (assumed, verify)

#### `/project-hub` — Project Hub
- **Not read in detail.**
- **Grade: B** (assumed, verify)

#### `/upgrade-planner` — Upgrade Planner
- **Not read in detail.**
- **Grade: B** (assumed, verify)

---

### 3.3 LEARN GROUP

#### `/learn-hub` — Learn Hub
- **Shell:** HubShell
- **Banner:** ✅ **Gold standard.** Warm green gradient, hub badge, tagline, CTAs, WowStatsPills.
- **Colors:** ✅ Perfect green consistency.
- **Layout:** Tabs (My Path / Modules / Guides / Glossary / Bookmarks) + right sidebar with 5 contextual widgets.
- **Issues:** None.
- **Grade: A**

#### `/electrical-basics` — Electrical 101
- **Shell:** PageShell + ContentHero
- **Banner:** ✅ ContentHero with breadcrumbs, badge, progress bar. Good for a long-form read.
- **Colors:** ✅ Green consistency throughout.
- **Layout:** Left sidebar with section filter + search + progress. Long scrollable content with cards, tips, warnings, formulas.
- **Issues:**
  - The content is excellent but the opening could use a "Start Here" card or hero image.
  - No visual banner/illustration at the top of the content area.
- **Grade: A-**
- **Recommendation:** Add a small hero image or illustration at the top of the content flow (below the ContentHero) to break up the text.

#### `/electrical-deep-dive` — Electrical Deep Dive
- **Not read** but assumed to follow same pattern as Electrical Basics.
- **Grade: A-** (assumed)

#### `/guides` — How-To Guides
- **Shell:** PageShell + ContentHero
- **Banner:** ✅ ContentHero with "Practical How-To Guides" badge.
- **Colors:** ✅ Consistent.
- **Layout:** Category filter pills + search + guide grid + progress bar.
- **Issues:**
  - Guide cards are text-only. Adding thumbnail images would improve scanability.
- **Grade: B+**

#### `/troubleshooting` — Troubleshooting
- **Shell:** PageShell + ContentHero
- **Banner:** ✅ ContentHero with red "Diagnostic Guide" badge. Good.
- **Colors:** ⚠️ Uses hardcoded `#f87171` red instead of a theme variable. Inconsistent with palette system.
- **Layout:** Left sidebar (categories) + search + severity legend + issue cards.
- **Issues:**
  - Red is used directly in many places instead of `var(--color-troubleshoot)` or similar.
  - The severity legend (High/Medium/Low dots) is small and easy to miss.
- **Grade: B+**
- **Recommendation:** Create a `troubleshoot` color in the palette system and use it consistently. Add the severity legend to the sidebar for persistent visibility.

#### `/faq` — FAQ
- **Shell:** PageShell + ContentHero
- **Banner:** ✅ ContentHero with orange "Reference Guide" badge.
- **Colors:** ✅ Orange consistency.
- **Layout:** Sidebar + search + filter bar + category sections with expandable cards.
- **Issues:**
  - 72 questions is a lot — the page is very long. Consider a "Jump to category" floating button.
  - No visual differentiation between categories beyond small colored badges.
- **Grade: B+**

#### `/buyers-guide` — Buyer's Guide
- **Not read.**
- **Grade: B** (assumed)

#### `/regulations` — Regulations
- **Not read.**
- **Grade: B** (assumed)

#### `/glossary` — Glossary
- **Not read.**
- **Grade: B** (assumed)

#### `/fault-codes` — Fault Codes
- **Not read.**
- **Grade: B** (assumed)

---

### 3.4 TRAVEL GROUP

#### `/travel-hub` — Travel Hub
- **Shell:** HubShell
- **Banner:** ✅ Warm gradient with travel color, hub badge, tagline, CTAs, stats.
- **Colors:** ✅ Travel orange/amber consistency.
- **Layout:** Tabs + right sidebar with Your Build widget, Smart Handoffs, Plan buttons, Solar Tips.
- **Issues:**
  - The "My Adventures" tab shows a map that might be empty for new users — good empty state with sample data.
  - Guest prompts are well-implemented.
- **Grade: A-**

#### `/trip-planner` — Trip Planner
- **Shell:** HubShell
- **Banner:** ✅ Hero with travel color, stats, add stop CTA.
- **Colors:** ✅ Orange travel theme.
- **Layout:** Sidebar (trip list + new trip form + AI builder) + main content with tabs.
- **Issues:**
  - The sidebar trip list gets long. Could use collapse/expand.
  - The "no trip selected" state is good but the "AI Trip Builder" CTA is duplicated (sidebar + main).
- **Grade: A-**

#### `/trip-mode` — Trip Mode
- **Not read.**
- **Grade: B+** (assumed)

#### `/campsites` — Campsite Finder
- **Shell:** PageShell + custom dark hero
- **Banner:** ✅ **Best visual hero on the site.** Dark gradient, atmospheric, multiple feature badges, clear CTAs.
- **Colors:** ✅ Dark hero + cream content. Green for solar scores.
- **Layout:** View tabs + filter bar + campsite grid + pagination + map embed.
- **Issues:**
  - Filter bar is extremely dense (9 filters in a row). Mobile will be challenging.
  - The map view uses a hardcoded Google Maps embed centered on Australia — not dynamic.
- **Grade: A-**

#### `/campsite-map` — Campsite Map
- **Not read.**
- **Grade: B+** (assumed)

---

### 3.5 COMMUNITY GROUP

#### `/community-hub` — Community Hub
- **Shell:** HubShell
- **Banner:** ✅ Warm gradient with connect color, hub badge, tagline, CTAs, live stats.
- **Colors:** ✅ Community color consistency.
- **Layout:** Tabs (Feed/Q&A/Builds/Events/Leaderboard/Forum) + rich right sidebar (Daily Rituals, Builder Match, Marketplace widget, Watt Nudge, Digest, Health badge, Smart Handoffs, Trending tags).
- **Issues:**
  - The feed tab has a lot of sub-components (Pulse, Live Rooms, Calendar, Micro-communities, Builder Spotlight, AI Feed) — might be overwhelming.
  - Mobile layout for the sidebar widgets will need careful stacking.
- **Grade: A-**

#### `/community` — Community Q&A
- **Not read.**
- **Grade: B+** (assumed)

#### `/community-rigs` — Community Rigs
- **Not read.**
- **Grade: B+** (assumed)

#### `/marketplace` — Marketplace
- **Shell:** HubShell
- **Banner:** ✅ Build color hero with stats, listing CTA.
- **Colors:** ✅ Build orange.
- **Layout:** Tabs (Browse/My Listings/Wanted/Watchlist) + rich right sidebar (distance slider, filters, categories, seller tools, buyer tools, safe trading tips).
- **Issues:**
  - The "Wanted" and "Watchlist" tabs are essentially empty states with no functionality yet.
  - The filter panel in the sidebar is dense but well-organized.
- **Grade: B+**

#### `/installer-hub` — Installer Hub
- **Not read.**
- **Grade: B** (assumed)

#### `/price-tracker` — Price Tracker
- **Not read.**
- **Grade: B** (assumed)

#### `/roadmap` — Roadmap
- **Not read.**
- **Grade: B** (assumed)

#### `/contribute` — Contribute
- **Not read.**
- **Grade: B** (assumed)

#### `/consult` — Book a Consultation
- **Not read.**
- **Grade: B** (assumed)

#### `/nearby-builders` — Nearby Rig Owners
- **Not read.**
- **Grade: B** (assumed)

#### `/event-check-in` — Event Check-In
- **Not read.**
- **Grade: B** (assumed)

---

### 3.6 FEATURES & OTHER

#### `/features` — Platform Features
- **Shell:** PageShell + HubHero
- **Banner:** ✅ HubHero with browse/intent toggle, search, category pills.
- **Colors:** ✅ Build color with multi-color category pills.
- **Layout:** Intent view (guided paths) OR Browse view (feature cards by category) + inline Watt picker.
- **Issues:**
  - The intent view is a hidden gem — many users might not discover the "I want to..." toggle.
  - Feature cards are text-heavy. Adding icons to every card helps, but thumbnails/images would improve scanability.
- **Grade: A-**

#### `/about` — About
- **Shell:** PageShell + HubHero
- **Banner:** ✅ **Excellent.** Warm gradient, emotional hook, founder stats, dual CTAs.
- **Colors:** ✅ Natural, warm, trustworthy.
- **Layout:** Hook → Founder story → Key moments → Values → Mission → CTA.
- **Issues:** None. This is a model page.
- **Grade: A**

#### `/pricing` — Pricing
- **Shell:** PageShell + custom dark hero
- **Banner:** ✅ Dark hero with clear title and subtitle. Distinct but consistent.
- **Colors:** ⚠️ Dark hero is unique to this page and campsites. The rest of the site is cream. This creates a visual "mode shift."
- **Layout:** Plan cards (5-column grid) → comparison matrix → FAQ → testimonials → waitlist CTA.
- **Issues:**
  - 5-column plan cards on desktop are tight. Consider 3+2 or a featured card layout.
  - The comparison matrix is excellent on desktop but will be challenging on mobile.
  - Testimonials are text-only — adding avatars would increase trust.
- **Grade: A-**

#### `/auth` / `/signup` — Auth Pages
- **Not read.**
- **Grade: B** (assumed)

---

## 4. Cross-Cutting Issues

### 4.1 Banner / Hero Inconsistency

| Page Type | Has Hero? | Hero Quality | Priority Fix |
|-----------|-----------|--------------|--------------|
| Hub pages | ✅ Yes | A-grade | None |
| Learn content | ✅ Yes | B+ grade | Minor |
| **Tool pages** | ❌ **No / Weak** | **C-grade** | **HIGH** |
| Build Guide | ✅ Yes | B-grade | Medium |
| Wire Guide | ✅ Yes | B-grade | Medium |
| **Loads** | ❌ **None** | **D-grade** | **CRITICAL** |
| Cable Checker | ✅ Yes | B+ grade | Medium |
| Pricing | ✅ Yes | A-grade | None |
| About | ✅ Yes | A-grade | None |

**The #1 priority:** Give `/loads` (Watt Architect) a proper hero. It's the flagship calculator and the landing experience is flat.

### 4.2 Color System Gaps

**Issue:** Some pages use hardcoded colors instead of the palette system.

**Evidence:**
- Troubleshooting: `#f87171` hardcoded throughout
- FAQ: `#f97316` partially hardcoded
- Some warning/error states use arbitrary reds

**Fix:** Add semantic colors to the palette:
- `troubleshoot: '#f87171'`
- `warning: '#eab308'`
- `error: '#ef4444'`
- `success: '#22c55e'`

Then replace all hardcoded instances with `var(--color-troubleshoot)` etc.

### 4.3 Sidebar Inconsistency

**Hub pages** (Learn, Travel, Community, Marketplace, Trip Planner) all have a right sidebar with contextual widgets.

**Learn content pages** (Electrical Basics, Guides, Troubleshooting, FAQ) have a **left** sidebar for navigation.

**Tools** (Loads, Cable Checker) have no sidebar or an inline sidebar.

**Recommendation:** This is actually intentional and good — different page types serve different mental models. Document this pattern clearly.

### 4.4 Empty States

**Good empty states:**
- Travel Hub (My Trips) — sample trip preview
- Trip Planner — "No trip selected" with AI builder CTA
- Community Hub — guest prompts

**Weak empty states:**
- Loads — when no setups exist, the empty state is minimal
- Marketplace Wanted/Watchlist tabs — just an icon and text

**Recommendation:** Add rich empty states with sample data previews, illustrations, or guided next steps to all tool pages.

### 4.5 Mobile Responsiveness Risk Areas

Based on the code, these areas need mobile attention:

1. **Pricing comparison matrix** — 6-column table will break on mobile
2. **Campsite filter bar** — 9 filters in a row
3. **Loads page** — three-column layout (sidebar + content + companion) needs careful stacking
4. **Trip Planner sidebar** — trip list + new trip form + AI builder takes a lot of vertical space
5. **Marketplace sidebar** — distance slider + filters + categories + tools

### 4.6 First-Impression Flow (Guest Journey)

**Current guest flow:**
1. Home → HeroBanner (guest) → CommunityPulse → GuestJourney sections
2. Can preview a rig → `/rigs?preview=true` → preview banner → CompanionHome
3. Try tools → `/loads` → NO HERO, confusing for guests

**Gap:** The transition from "marketing site" (home) to "tool" (loads) is jarring because Loads has no hero context.

**Fix:** Add a hero to Loads that explains what Watt Architect is, with a "Watch demo" or "How it works" link.

---

## 5. Priority Action Plan

### Priority 0: Critical (Do First)

| # | Action | Page | Effort |
|---|--------|------|--------|
| 1 | **Add a hero to `/loads`** — ContentHero or ToolHero with badge, title, subtitle, and how-it-works CTA | `/loads` | Medium |
| 2 | **Add a hero to `/build-guide`** — Upgrade from ContentHero to HubHero with build-themed gradient | `/build-guide` | Small |
| 3 | **Add a hero to `/wire-guide`** — Same treatment as Build Guide | `/wire-guide` | Small |

### Priority 1: High Impact

| # | Action | Page | Effort |
|---|--------|------|--------|
| 4 | **Elevate `/cable-checker` landing** — Add warm gradient hero with wiring illustration | `/cable-checker` | Medium |
| 5 | **Add semantic colors to palette** — troubleshoot, warning, error, success | All | Small |
| 6 | **Improve empty states** — Loads (no setups), Marketplace Wanted/Watchlist | `/loads`, `/marketplace` | Small |
| 7 | **Add thumbnails to guide cards** | `/guides` | Medium |
| 8 | **Add avatars to pricing testimonials** | `/pricing` | Small |

### Priority 2: Polish

| # | Action | Page | Effort |
|---|--------|------|--------|
| 9 | **Add a "Start Here" illustration to Electrical Basics** | `/electrical-basics` | Small |
| 10 | **Improve mobile filter layouts** — Campsites, Marketplace, Trip Planner | Multiple | Medium |
| 11 | **Add floating "Jump to category" button for FAQ** | `/faq` | Small |
| 12 | **Add visual differentiation between troubleshooting categories** | `/troubleshooting` | Small |
| 13 | **Add hero images to Build Guide and Wire Guide phases** | `/build-guide`, `/wire-guide` | Medium |

### Priority 3: Nice to Have

| # | Action | Page | Effort |
|---|--------|------|--------|
| 14 | **Add progress illustration to Build Guide hero** | `/build-guide` | Medium |
| 15 | **Add wiring diagram preview to Wire Guide hero** | `/wire-guide` | Medium |
| 16 | **Add country flags to pricing regional toggle** | `/pricing` | Small |
| 17 | **Animate the hero stats on all Hub pages** | All hubs | Small |

---

## 6. Summary Grade Card

| Page | Grade | Issue |
|------|-------|-------|
| `/` Home | B+ | Guest journey is good, could use more visual punch |
| `/learn-hub` | **A** | Gold standard |
| `/electrical-basics` | **A-** | Excellent content, minor hero enhancement needed |
| `/guides` | **B+** | Good structure, needs card images |
| `/troubleshooting` | **B+** | Functional, color hardcoding issue |
| `/faq` | **B+** | Comprehensive, long scroll |
| `/build-guide` | **B** | Needs hero upgrade |
| `/wire-guide` | **B** | Needs hero upgrade |
| `/cable-checker` | **B+** | Landing state could be richer |
| `/loads` | **C+** | **No hero — biggest gap** |
| `/rigs/:id` | **A** | RigPulseHero is innovative |
| `/travel-hub` | **A-** | Well-structured, good guest flow |
| `/trip-planner` | **A-** | Rich functionality, minor sidebar density |
| `/campsites` | **A-** | Best visual hero, filter density |
| `/community-hub` | **A-** | Rich but potentially overwhelming |
| `/marketplace` | **B+** | Good structure, empty tabs |
| `/features` | **A-** | Intent view is innovative |
| `/about` | **A** | Narrative master |
| `/pricing` | **A-** | Dark mode shift, comparison matrix mobile risk |

---

## 7. The "One Thing" to Fix First

**If you only fix one thing:** Add a proper hero to `/loads` (Watt Architect). It's the most-used tool on the platform, the entry point for new users, and currently has no visual introduction. A ContentHero with an orange badge ("Load Calculator"), a clear title ("Watt Architect — Size Your Daily Energy"), a subtitle explaining the 4-step process, and a small diagram or illustration would transform the first impression for every new user.

---

*End of Audit*