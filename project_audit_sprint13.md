# Sprint 13 — Full UX/UI Audit, Readiness Table & Sprint Backlog

---

## What Was Done in Sprint 13

### 1. UX / UI Feedback Tab (Testing Hub)
- New `UxFeedbackTab.tsx` added to Testing Hub sidebar under "Overview"
- 7 structured task flows covering: System Create + Wizard, Get Help, Community Feed, Installer Finder, Troubleshooting, Build Journal Share, Upgrade Reveal Share
- Each flow has: step-by-step instructions, 5 UX-specific questions (rating 1–5, yes/no/partially, free text)
- Feedback submits to Supabase `feedback` table with full JSON payload
- Progress bar tracks how many flows a tester has completed
- Category filter (Core Tools, Community, Support, Onboarding)
- "Open Page" button navigates directly to the page being tested

### 2. Troubleshooting Page — System-Aware
- Reads active system from `getActiveSystem()` (localStorage)
- Derives relevant categories from system components (battery → battery + BMS, panels/MPPT → solar + MPPT, etc.)
- Shows a dismissable system-aware banner: "Showing issues relevant to [System Name]"
- Sorts relevant categories to the top of the issue list
- Category order reflows so user's system components appear first
- Filter count shows "sorted for [System Name]" label
- Dismiss button returns to full unfiltered view

### 3. Community Feed — Comment Threads
- New `PostComments.tsx` component — collapsible per-post comment thread
- Fetches comments from `community_post_comments` Supabase table
- Lazy loads on first open (not on page load — performance)
- Submit comment with Enter key or send button
- Updates `comment_count` on the post after submit
- Auth-gated: shows "Sign in to comment" for logged-out users
- Wired into `FeedPostCard.tsx` replacing the static comment count button

---

## UX / UI Audit — Full Review

### Layout & Flow

| Area | Finding | Severity |
|------|---------|----------|
| My Systems | System cards are well-spaced but the "Get Help" button is small and easy to miss on mobile | Medium |
| Loads Page | The load category dropdown is wide but items are dense — hard to scan quickly on a 13" screen | Medium |
| Component Wizard | Step indicator at top is clear, but "Back" button is visually weaker than "Next" — users may not notice it | Low |
| Community Feed | Post type filter sidebar is good but on mobile it collapses to a horizontal scroll — not obvious | Medium |
| Installer Finder | State filter dropdown works but has no "clear filter" affordance — users can get stuck | High |
| Troubleshooting | Category sidebar is excellent. Issue cards are clear. The "Ask Community" shortcut at the bottom of each section is easy to miss — it's below the fold | Medium |
| Build Journal | Share button on journal entries is an icon-only button — no label. Easy to miss for new users | High |
| Upgrade Planner | "Mark Stage Complete" is inside an expanded stage — users who don't expand stages won't find it | High |
| Testing Hub | Sidebar nav is clean. UX Feedback tab is now in "Overview" group — logical placement | Low |
| Get Help Modal | Triage results are good but the "Find a verified installer" link is very small in the footer | Medium |

### Dropdown Boxes & Select Inputs

| Component | Finding | Recommendation |
|-----------|---------|----------------|
| Load category select | 20+ options in a native `<select>` — hard to scan | Replace with searchable dropdown (combobox) |
| State filter (Installer Finder) | Native `<select>` — works but feels dated | Custom dropdown with flag/icon per state |
| System type select (wizard) | Clear and well-labelled | No change needed |
| Voltage select | Only 3 options — fine as-is | No change needed |
| Battery chemistry select | 4 options — fine as-is | No change needed |
| Post type select (Create Post modal) | Custom styled — good | No change needed |
| Reaction picker | Icon buttons — excellent UX | No change needed |

### Spacing & Density

| Area | Finding |
|------|---------|
| System cards | Good padding, clear hierarchy |
| Load list rows | Slightly dense — 4px gap between rows. Could use 8px |
| Issue cards (Troubleshooting) | Good. 2-column grid works well |
| Community Feed posts | Good card padding. System card inside post is slightly cramped |
| Installer cards | Good. Rating stars are clear |
| Testing Hub sidebar | Slightly tight at 210px — labels truncate on some items |
| Upgrade Planner stages | Stage cards are tall — lots of scrolling to see all stages |

### What Others Are Doing (Competitive UX Patterns Not Yet Implemented)

| Pattern | Where It's Used | Recommendation |
|---------|----------------|----------------|
| **Contextual onboarding tooltips** | Linear, Notion, Figma | First-time users get a 3-step tooltip tour on My Systems — "Here's your system", "Add loads here", "Run the wizard" |
| **Inline editing** | Notion, Airtable | System name and notes editable inline on the card — no modal needed |
| **Keyboard shortcuts** | Linear, GitHub | Already have a shortcuts modal — but shortcuts aren't shown on hover (tooltip) |
| **Skeleton loading states** | Vercel, Linear | Most pages show a spinner — skeleton cards would feel faster |
| **Empty state illustrations** | Notion, Linear | Empty states (no systems, no posts) use text only — illustrated empty states convert better |
| **Sticky action bar** | Shopify, Figma | On long pages (Loads, Upgrade Planner), a sticky bottom bar with "Save" / "Run Wizard" would reduce scroll |
| **Undo toast** | Gmail, Notion | When deleting a load or journal entry, show a 5-second undo toast instead of a confirm dialog |
| **Progress rings** | Duolingo, Headspace | System completeness score shown as a ring on the system card — more visual than a text % |
| **Searchable combobox** | Radix UI, Headless UI | Load category and installer specialty filters should be searchable comboboxes, not native selects |
| **Pinned/starred items** | Notion, Linear | Users can't pin a system as "primary" — they have to scroll to find it |
| **Activity feed on profile** | GitHub, Linear | Profile page has no activity feed — "last 5 things you did" would increase engagement |
| **Reaction summary tooltip** | Slack, Discord | Hovering a reaction count shows who reacted — builds community feel |
| **@mentions in comments** | Slack, GitHub | Comment threads don't support @mentions — limits conversation threading |
| **Estimated read time** | Medium, Substack | Learn pages (Electrical Basics, Deep Dive) don't show estimated read time |
| **Copy link to post** | Twitter/X, Reddit | Community Feed posts have no "copy link" or "share" button |
| **Collapsible sidebar** | Linear, Notion | Sidebars are fixed width — a collapse toggle would give more content space on smaller screens |

---

## Readiness Table — Sprint 13

| Feature / Area | Testing Ready | Δ vs S12 | MVP Ready | Δ vs S12 |
|----------------|:-------------:|:--------:|:---------:|:--------:|
| My Systems (CRUD) | 90% | +0% | 85% | +0% |
| Loads Page | 85% | +0% | 80% | +0% |
| Component Wizard | 80% | +0% | 75% | +0% |
| Build Journal | 80% | +0% | 75% | +0% |
| Upgrade Planner | 75% | +0% | 70% | +0% |
| Troubleshooting | 80% | **+10%** | 75% | **+10%** |
| Get Help / Triage | 75% | +0% | 70% | +0% |
| Community Feed | 70% | **+15%** | 55% | **+15%** |
| Installer Finder | 65% | **+5%** | 50% | **+5%** |
| Testing Hub | 85% | **+10%** | 80% | **+10%** |
| Auth (Login/Register) | 90% | +0% | 90% | +0% |
| Profile Page | 75% | +0% | 65% | +0% |
| Learn Pages | 85% | +0% | 80% | +0% |
| Guides | 80% | +0% | 75% | +0% |
| Cable Checker | 85% | +0% | 80% | +0% |
| Consult / Booking | 80% | +0% | 75% | +0% |
| Support Tickets | 60% | +0% | 40% | +0% |
| Admin Hub | 80% | +0% | 75% | +0% |
| Moderation Hub | 75% | +0% | 65% | +0% |
| Quality Hub | 75% | +0% | 65% | +0% |
| **OVERALL** | **79%** | **+2%** | **70%** | **+3%** |

---

## What Has Been Done — Full Feature List

### Core Platform
- [x] Auth — Supabase email/password login + registration
- [x] Profile page — display name, avatar, role badge, bio
- [x] Role system — Scout / Outfitter / Convoy / Installer / Admin
- [x] Feature gates via `useFeatureAccess()` hook
- [x] Keyboard shortcuts modal
- [x] Palette system (`usePalette()`) — consistent colour tokens
- [x] Page help drawer — contextual help on every major page
- [x] Report page issue — per-page issue reporting
- [x] Section feedback — thumbs up/down on learn sections
- [x] Glossary terms — inline hover definitions

### My Systems
- [x] System CRUD — create, edit, delete
- [x] System card with voltage, chemistry, type, component summary
- [x] Active system selector
- [x] Get Help modal — triage flow with category + description
- [x] Get Help — "Find a verified installer" link in triage footer
- [x] System-aware context passed to Wizard and Troubleshooting

### Loads
- [x] Load list with category, watts, hours, priority
- [x] Add / edit / delete loads
- [x] Daily Ah calculation per load
- [x] Total load summary

### Component Wizard
- [x] Multi-step wizard (system type → loads → results)
- [x] Component recommendations (battery, MPPT, panels, inverter, DC-DC)
- [x] Save build to system

### Build Journal
- [x] Journal entries — text, photo, milestone, issue types
- [x] Share to Community Feed button on each entry

### Upgrade Planner
- [x] Stage-based upgrade roadmap
- [x] Mark Stage Complete → Upgrade Reveal share prompt
- [x] Before/after numbers in reveal post

### Troubleshooting
- [x] 38 issues across 9 categories
- [x] Searchable, filterable by category
- [x] Issue detail modal with causes + quick fix
- [x] "Was this helpful?" feedback
- [x] Ask Community shortcut per section
- [x] **NEW: System-aware — sorts relevant categories first**

### Learn Pages
- [x] Electrical Basics
- [x] Electrical Deep Dive
- [x] Guides (how-to)
- [x] Cable & Fuse Checker
- [x] Product Manuals
- [x] FAQ
- [x] Site Guide
- [x] Glossary
- [x] Learn section progress tracking
- [x] Smart search on learn pages

### Community
- [x] Community Q&A page
- [x] Community Feed — Debate, Lessons, Snapshot, Weather posts
- [x] **NEW: Comment threads on Community Feed posts**
- [x] Reactions (7 types) on feed posts
- [x] Installer Finder — directory with state + specialty filters
- [x] Submit Installer form

### Testing & QA
- [x] Testing Hub — dashboard, test queue, my active tests, feature coverage
- [x] Test case claim + pass/fail flow
- [x] **NEW: UX / UI Feedback tab — 7 structured task flows**
- [x] Admin Hub
- [x] Moderation Hub
- [x] Quality Hub

### Support
- [x] Support tickets (localStorage — needs Supabase sync)
- [x] Consult / booking page

---

## What Still Needs to Be Done — Sprint Backlog

### 🔴 BIGGEST BLOCKER FOR MVP: Stripe Integration
No revenue without it. Every other feature is secondary.

---

### Sprint 14 — Revenue & Sync (CRITICAL)
**Blocker: Stripe**
- [ ] Stripe integration — subscription plans (Scout free, Outfitter paid, Convoy paid)
- [ ] Stripe webhook → Supabase role update on payment
- [ ] Subscription management page (upgrade, cancel, billing portal)
- [ ] Support tickets → Supabase sync (replace localStorage)
- [ ] Profile "My Tickets" badge fix — showing wrong count

### Sprint 15 — Community Depth
- [ ] Comment @mentions in Community Feed
- [ ] "Copy link to post" on feed posts
- [ ] Reaction summary tooltip (who reacted)
- [ ] Installer verification flow — "I've used this installer" button
- [ ] Installer reviews — write + display reviews
- [ ] Location solar reports on Installer Finder

### Sprint 16 — UX Polish (from this audit)
- [ ] Searchable combobox for load category and installer specialty filters
- [ ] "Clear filter" affordance on Installer Finder state filter
- [ ] Build Journal share button — add text label (not icon-only)
- [ ] Upgrade Planner — "Mark Stage Complete" more discoverable
- [ ] Skeleton loading states (replace spinners on key pages)
- [ ] Empty state illustrations (My Systems, Community Feed, Installer Finder)
- [ ] Sticky action bar on Loads page and Upgrade Planner
- [ ] Undo toast on delete (loads, journal entries)
- [ ] Progress ring on system card (completeness %)
- [ ] Collapsible sidebar on Testing Hub, Admin Hub, Mod Hub

### Sprint 17 — Onboarding & Engagement
- [ ] Contextual onboarding tooltip tour (My Systems first visit)
- [ ] Inline editing for system name and notes
- [ ] Activity feed on profile page
- [ ] Pinned/primary system selector
- [ ] Estimated read time on Learn pages
- [ ] Keyboard shortcut tooltips on hover

### Sprint 18 — Mobile & SEO
- [ ] Mobile nav audit — all pages
- [ ] Community Feed mobile filter — make horizontal scroll more obvious
- [ ] Troubleshooting mobile — sidebar collapses correctly
- [ ] SEO audit — title/description/canonical on all pages
- [ ] Structured data (Schema.org) on Learn pages and FAQ
- [ ] Sitemap generation

### Sprint 19 — Launch Prep
- [ ] End-to-end testing pass (all critical flows)
- [ ] Performance audit (Lighthouse)
- [ ] Error boundary on all pages
- [ ] Rate limiting on Supabase edge functions
- [ ] Privacy policy + Terms of service pages
- [ ] Cookie consent banner
- [ ] Launch checklist sign-off

---

## MVP Blockers Summary (Ranked)

1. 🔴 **Stripe** — no revenue, no business
2. 🟠 **Support tickets Supabase sync** — localStorage = data loss risk, trust issue
3. 🟠 **Comment threads** — ✅ DONE in Sprint 13
4. 🟡 **Troubleshooting system-aware** — ✅ DONE in Sprint 13
5. 🟡 **UX polish** — searchable dropdowns, empty states, skeleton loaders
6. 🟡 **Installer verification** — directory is unverified without it
7. 🟢 **Mobile audit** — important but not blocking launch
