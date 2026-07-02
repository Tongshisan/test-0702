# DIY Off-Grid Advisor — Sprint 12 Audit & Roadmap

---

## ✅ COMPLETED — Sprint 12 (This Session)

| # | Item | Status |
|---|------|--------|
| S1 | **Supabase DB schema** — `community_posts`, `community_post_comments`, `community_post_reactions`, `community_installers`, `installer_reviews` tables with RLS policies | ✅ Done |
| S2 | **Community Feed page (`/community-feed`)** — Unified feed for all post types. Filters by type (debate, upgrade, lesson, snapshot, weather, journal, trip). Sort by newest/most reactions/most comments. Sidebar with type filters + Installer Finder link. Seed posts for empty state. | ✅ Done |
| S3 | **Create Post modal** — 4 post types (Debate Card, Lessons Learned, System Snapshot, Weather Check). Tag picker (up to 5). System attachment toggle. Character limit. | ✅ Done |
| S4 | **Installer Finder page (`/installer-finder`)** — Map + list view. State filter, specialty filter, search. Installer cards with rating, verified badge, specialties, contact actions. Community note explaining no paid listings. Seed installers for empty state. | ✅ Done |
| S5 | **Submit Installer modal** — Community submission form. Name, business, location, state, specialties, email, phone, website. Supabase insert with RLS. | ✅ Done |
| S6 | **Build Journal → Community Post** — Share button on every journal entry card. One-click share to community_posts as `journal` type. Shared state shown inline. | ✅ Done |
| S7 | **Upgrade Reveal in Upgrade Planner** — "Mark Stage Complete" button on each stage. Triggers "Share your upgrade?" prompt with pre-filled post. Shares to community_posts as `upgrade` type. | ✅ Done |
| S8 | **GetHelpModal — Installer Finder link** — "Looking for professional help? Find a verified installer →" added to triage footer. | ✅ Done |
| S9 | **Navbar — Community Feed + Installer Finder** — Both added to the Community mega menu with NEW badge on Community Feed. | ✅ Done |
| S10 | **Routes** — `/community-feed` and `/installer-finder` added to router config. | ✅ Done |

---

## 🔬 UX / UI AUDIT — Sprint 12 (Fresh Eyes)

### Layout & Flow

#### 1. Community Feed — no comment thread yet
**Problem:** The reaction bar has a "Comment" button but clicking it does nothing. The comment thread is not yet built. This is a significant gap — the feed is a one-way broadcast without comments.
**Fix:** Build a comment thread component that expands below the post card. Simple threaded comments: user avatar, display name, body, time ago, reply button.
**Severity:** High — comments are the core of the conversation layer.

#### 2. Community Feed — no real-time updates
**Problem:** The feed doesn't update when new posts are added by other users. Users have to refresh the page.
**Fix:** Add a Supabase realtime subscription on `community_posts` to show a "New posts available — refresh" banner when new posts arrive.
**Severity:** Medium — not blocking, but important for a live community feel.

#### 3. Installer Finder — map is generic Australia view
**Problem:** The Google Maps embed shows a generic Australia view, not the actual installer locations. The map is decorative, not functional.
**Fix:** Use individual installer lat/lng to generate a map with markers. If lat/lng is null (most seed data), geocode from location string. Or switch to a list-only view until real data exists.
**Severity:** Medium — the map is misleading if it doesn't show actual installer locations.

#### 4. Installer Finder — no "I've used this installer" verification flow
**Problem:** The "X community members used this installer" count is static. There's no way for a user to click "I've used this installer" to increment the verified count.
**Fix:** Add a "I've used this installer" button that inserts a record into `installer_reviews` and increments `verified_count` on the installer record.
**Severity:** Medium — this is the core trust mechanism of the directory.

#### 5. Community Feed — post type "journal" not yet triggerable from the feed
**Problem:** The Create Post modal only shows 4 types (Debate, Lesson, Snapshot, Weather). Journal posts can only be created from the Build Journal page via the share button. There's no way to create a journal-style post directly from the feed.
**Fix:** This is by design — journal posts should come from the Build Journal. But the feed should surface a "Write a journal entry →" CTA that links to the Build Journal.
**Severity:** Low — by design, but worth a CTA.

#### 6. Dropdown boxes — select element styling inconsistency
**Problem:** (Carried from Sprint 11 audit.) Native `<select>` elements across the platform have inconsistent styling. On some pages they look polished, on others they look like default browser selects. The state filter dropdown on Installer Finder is a good example — it's functional but visually inconsistent with the rest of the UI.
**Fix:** Create a reusable `<SelectField>` base component with consistent styling. Apply across Installer Finder, Community sidebar, and other filter dropdowns.
**Severity:** Low — cosmetic but noticeable.

#### 7. GetHelpModal — "Find a verified installer" link is too subtle
**Problem:** The new installer finder link in the GetHelpModal triage footer is styled as a secondary text link. For users who genuinely need professional help, this is the most important action — but it's visually the least prominent.
**Fix:** Give it a card treatment similar to the other triage results, with an icon and a brief description ("Community-verified installers in your area").
**Severity:** Medium — the right action needs the right visual weight.

#### 8. Upgrade Planner — "Mark Stage Complete" button placement
**Problem:** The "Mark Stage Complete" button appears at the bottom of the expanded stage content, after the Component Wizard link. Users who expand a stage to read it may not scroll far enough to see the completion button.
**Fix:** Move the completion button to the stage header row (next to the cost), so it's visible without expanding the stage.
**Severity:** Low — discoverability issue.

#### 9. Community Feed — no system-type filter
**Problem:** The feed has a post-type filter but no system-type filter (Van / Marine / Cabin / Residential). A van builder doesn't want to see cabin posts.
**Fix:** Add a system-type filter row below the post-type filter. Filter by: All / Van / Marine / Cabin / Residential.
**Severity:** Medium — important for relevance as the feed grows.

#### 10. Troubleshooting page — still not system-aware
**Problem:** (Carried from Sprint 10 audit — still not fixed after 3 sprints.) The troubleshooting page shows all 38+ issues regardless of the user's system. This was flagged as the highest UX gap in the support flow.
**Fix:** If the user has an active system, auto-apply a soft filter: show issues relevant to their component categories first, with a "Show all issues" toggle.
**Severity:** High — this is the most impactful unfixed UX gap. Carried 3 sprints.

---

### What Others Are Doing (New Observations)

#### A. Nextdoor-style "nearby" filtering
Nextdoor's core value is hyper-local relevance. The Installer Finder could do the same — "Installers within 100km of [your location]" using the user's location profile. This would make the directory genuinely useful rather than a national list.

#### B. Product Hunt-style "upvote to surface" for posts
Product Hunt's daily ranking is driven by upvotes within a time window. The Community Feed could have a "Today's top posts" section that surfaces the most-reacted posts from the last 24 hours. This creates a daily reason to check the feed.

#### C. Strava-style "kudos" with a single tap
Strava's kudos (a single clap icon) is frictionless — one tap, no choice. Our reaction bar has 4 options which requires a decision. Consider adding a single "Helpful" quick-react that's always visible, with the full reaction bar as a secondary option.

#### D. GitHub-style "pinned" posts
GitHub allows pinning repositories to a profile. The Community Feed could allow admins to pin important posts (e.g., "Welcome to the Community Feed — here's how it works") to the top of the feed.

#### E. Fishbrain-style "species filter" = system-type filter
Fishbrain's most-used filter is species (what fish are you targeting). Our equivalent is system type (van, marine, cabin). This should be the most prominent filter, not buried in the sidebar.

---

## 📊 READINESS TABLE

| Dimension | Testing Ready | MVP Ready | Change vs Sprint 11 |
|-----------|:---:|:---:|:---:|
| **Core Tools** (Cable, Panel, Impact, Battery Bank, Solar Wiring) | 85% | 75% | 0% / 0% |
| **Component Wizard** (10-step, results, save) | 80% | 70% | 0% / 0% |
| **My Systems** (create, edit, health score, equipment) | 90% | 82% | 0% / 0% |
| **Loads Calculator** (DC/AC, profiles, save) | 85% | 75% | 0% / 0% |
| **Locations** (GPS, sun hours, tilt, shade) | 85% | 75% | 0% / 0% |
| **Community Q&A** (ask, answer, vote, subscribe) | 80% | 65% | 0% / 0% |
| **Community Feed** (posts, reactions, filters) | 55% | 40% | **NEW** |
| **Installer Finder** (list, map, submit) | 60% | 45% | **NEW** |
| **Build Journal** (entries, photos, share to feed) | 78% | 63% | +3% / +3% |
| **Upgrade Planner** (stages, reveal, share) | 78% | 63% | +3% / +3% |
| **Support / Get Help** (triage, tickets, installer link) | 78% | 60% | +3% / +2% |
| **System-Aware Tools** (context banner, pre-fill) | 70% | 55% | 0% / 0% |
| **Auth & Profiles** (login, signup, profile, roles) | 87% | 77% | 0% / 0% |
| **Knowledge Base** (Learn, Troubleshooting, FAQ, Guides) | 90% | 85% | 0% / 0% |
| **Pricing / Payments** (Stripe, subscription) | 5% | 10% | 0% / 0% |
| **SEO & Performance** | 70% | 65% | 0% / 0% |
| **Mobile Responsiveness** | 70% | 60% | 0% / 0% |
| **Overall Platform** | **79%** | **67%** | **+1% / 0%** |

> **Testing Ready** = feature works end-to-end, no critical bugs, usable by a real user  
> **MVP Ready** = polished enough for public launch, no embarrassing gaps

---

## 📋 WHAT'S BEEN DONE (Cumulative)

### Phase 1–6 (Pre-Sprint 9) — See Sprint 11 audit for full list

### Sprint 9–11 — See Sprint 11 audit for full list

### Sprint 12 (This Session)
- ✅ Supabase DB schema — 5 new tables with RLS policies
- ✅ Community Feed page (`/community-feed`) — unified post feed with type filters, sort, seed posts
- ✅ Create Post modal — 4 post types, tag picker, system attachment
- ✅ Installer Finder page (`/installer-finder`) — map + list, state/specialty filters, seed installers
- ✅ Submit Installer modal — community submission form with Supabase insert
- ✅ Build Journal → Community Post — share button on every journal entry
- ✅ Upgrade Reveal in Upgrade Planner — "Mark Stage Complete" + share prompt
- ✅ GetHelpModal — Installer Finder link in triage footer
- ✅ Navbar — Community Feed + Installer Finder in Community mega menu
- ✅ Routes — `/community-feed` and `/installer-finder` added

---

## 🔴 WHAT STILL NEEDS TO BE DONE

### 🚨 BIGGEST BLOCKER FOR MVP: Stripe / Payments
Still the #1 blocker. No payment infrastructure = no revenue = no business model. Everything else is secondary.

---

### Sprint 13 — Recommended Next Sprint

#### High Priority
| # | Item | Why |
|---|------|-----|
| P1 | **Stripe integration** — Outfitter ($7/mo) and Convoy ($15/mo) subscription checkout | **MVP blocker** — no revenue without this |
| P2 | **Community Feed — comment threads** — Expand below post card, simple threaded comments | Core conversation feature — feed is one-way without it |
| P3 | **Troubleshooting page — system-aware filtering** | Highest UX gap in support flow (carried 3 sprints) |
| P4 | **Support tickets — Supabase sync** | Trust issue — localStorage-only tickets get lost |

#### Medium Priority
| # | Item | Why |
|---|------|-----|
| M1 | **Installer Finder — "I've used this installer" verification** | Core trust mechanism of the directory |
| M2 | **Community Feed — system-type filter** | Relevance filter as feed grows |
| M3 | **Installer Finder — location-based filtering** | "Installers near me" using location profile |
| M4 | **GetHelpModal — installer card treatment** | Right visual weight for professional help CTA |
| M5 | **Community Feed — realtime new post banner** | Live community feel |
| M6 | **Profile "My Tickets" badge fix** | Wrong data in badge (carried from Sprint 11) |
| M7 | **GetHelpModal — photo upload** | Completes the support ticket concept |
| M8 | **Mobile FAB for Loads "Save Profile"** | Carried from Sprint 9 |
| M9 | **Wizard "Skip this step" for optional steps** | Carried from Sprint 9 |

#### Tech Debt
| # | Item | Size |
|---|------|------|
| T1 | **SystemDetail.tsx ~800 lines** — Split into sub-components | Large |
| T2 | **loads/page.tsx ~1467 lines** — Split into sub-components | Large |
| T3 | **ResultsStep.tsx ~1290 lines** — Extract sub-components | Large |
| T4 | **cable-checker/page.tsx ~1121 lines** — Split into sub-components | Medium |
| T5 | **panel-checker/page.tsx ~1200 lines** — Split into sub-components | Medium |

---

## 🗺️ SPRINT PRIORITY ORDER

```
Sprint 13: Stripe (P1) + Comment threads (P2) + Troubleshooting system-aware (P3) + Ticket Supabase sync (P4)
Sprint 14: Installer verification (M1) + System-type filter (M2) + Location filter (M3) + Mobile fixes (M8, M9)
Sprint 15: Tech debt split (T1-T5) + Pre-launch cleanup
Sprint 16: Launch prep — SEO audit, performance, final QA
```

---

## 🚨 MVP CRITICAL PATH

The platform is **67% MVP-ready**. The critical path to launch:

1. **Stripe payments** — Without this, there's no business model. Everything else is secondary.
2. **Community Feed comment threads** — The feed is a one-way broadcast without comments.
3. **Troubleshooting system-aware** — The support flow is the platform's biggest differentiator. It needs to feel smart.
4. **Support tickets Supabase sync** — Tickets stored only in localStorage will be lost. This is a trust issue.
5. **Mobile responsiveness** — Several pages have layout issues on mobile that would embarrass a public launch.
6. **Remove dev-only features + SEO** — Pre-launch cleanup.
