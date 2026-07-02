# Community Conversation Layer — Build Plan & Sprint Roadmap

**Created:** 2026-04-19  
**Status:** Planning  
**Scope:** Two parallel workstreams — Community Conversation (social layer) + Contextual Community (weather, installer, system-linked posts)

---

## 1. Vision

The platform is not just a tool — it's a community of people living the off-grid life. The community layer needs to reflect that: not Q&A, not Reddit, not Facebook groups. Something that feels like **Strava for off-grid builders** — where the app generates the content, and the community provides the voice.

The two workstreams:

| Workstream | What It Is |
|---|---|
| **A — Community Conversation** | Social posts anchored to real system events (journal entries, upgrades, trips, debates) |
| **B — Contextual Community** | Situation-aware community moments (weather, system issues, installer finder, location-tagged solar data) |

---

## 2. Workstream A — Community Conversation

### A1. Build Journal → Community Post (Highest Priority)

**What:** A journal entry can be optionally published as a community post. The system data is attached. The Impact Calculator result can be embedded. Others can react, comment, ask follow-ups.

**Why first:** Journal already exists. It's the lowest lift. It creates the richest content (system data + photos + narrative). It makes the Build Journal feel worth using — right now it's a private diary. Making it optionally public turns it into a portfolio.

**User flow:**
1. User writes a journal entry (already works)
2. At the bottom: "Share this with the community?" toggle
3. If yes: post appears in a new **Community Feed** tab with system card attached
4. Others can react (not just upvote — reactions: "Helpful", "Same issue", "Nice build", "Inspired me")
5. Comments thread below the post
6. Post is tagged with: system type, voltage, chemistry, component brands

**Data model:**
- New `community_posts` table (type: journal | upgrade | trip | debate | snapshot)
- `post_id`, `user_id`, `system_id`, `post_type`, `title`, `body`, `system_snapshot` (JSON), `published_at`, `reaction_counts` (JSON), `comment_count`
- `community_post_comments` table: `comment_id`, `post_id`, `user_id`, `body`, `created_at`
- `community_post_reactions` table: `reaction_id`, `post_id`, `user_id`, `reaction_type`

---

### A2. Upgrade Reveals — Before & After

**What:** When an upgrade is marked complete in the Upgrade Planner, the user is prompted: "Share your upgrade?" — a structured post showing what they had, what they added, and what changed in their numbers.

**Format:**
```
Before: 200Ah AGM | 400W solar | 68% health score
After:  200Ah LiFePO4 | 600W solar | 91% health score
What I learned: [user text]
Cost: $1,840 AUD
Time: 3 weekends
```

**Why:** Before/after format is irresistible. The data is already in the system. Zero extra effort from the user — the numbers are pulled automatically.

**User flow:**
1. User marks upgrade as "Installed" in Upgrade Planner
2. Modal: "Nice work! Want to share your upgrade with the community?"
3. Pre-filled card with before/after numbers + text field for "what I learned"
4. Published as a `community_post` with type: `upgrade`

---

### A3. Debate Cards — Structured Opinion Posts

**What:** Not questions, not answers. Opinions. Constrained to off-grid topics by the card format.

**Examples:**
- "LiFePO4 is always worth the premium — change my mind."
- "12V vs 24V — I've run both and here's my honest take."
- "MPPT is overrated for small systems. Fight me."

**Format:** A card with:
- Position statement (user writes)
- Reasoning (user writes, max 280 chars)
- Simple reactions: Agree / Disagree / Nuanced
- Comment thread

**Why:** Pure conversation, no data required, but constrained to off-grid topics by the card format. Can't post a cat photo because there's no cat photo prompt.

**User flow:**
1. In Community Feed: "Start a debate" button
2. Pick a topic tag (Battery, Solar, Wiring, Inverter, Lifestyle, Gear)
3. Write position + reasoning
4. Published as `community_post` with type: `debate`

---

### A4. Lessons Learned — Mistakes & Recoveries

**What:** "I made a mistake so you don't have to." Structured post: what I did, what went wrong, what I'd do differently. Linked to the relevant troubleshooting issue.

**Format:**
```
What I did: [user text]
What went wrong: [user text]
What I'd do differently: [user text]
Linked issue: [troubleshooting tag]
System: [system card]
```

**Why:** The most valuable content on any technical forum. Feeds directly back into the knowledge base. Can be surfaced in the troubleshooting page as "Community lessons for this issue."

---

### A5. System Snapshots — Share Your Current State

**What:** One-tap "share my system right now" — posts current health score, battery %, solar yield today, loads running. Like a Garmin Connect activity summary but for your off-grid system.

**Example post:**
> "Running 94% health score, 4.2h sun today, 180Ah used of 200Ah. Heading into a cloudy week — nervous."

**Why:** Inherently on-topic. Generates conversation without anyone having to think of a topic. If monitoring is connected, this could be real data. If not, it's the configured setup.

---

## 3. Workstream B — Contextual Community

### B1. Weather-Linked Community Posts

**What:** When a user's solar forecast looks bad for the week, they can post: "My weather forecast this week looks rough — anyone have recommendations?" — with their location and system attached.

**The key insight:** This is not a generic weather complaint. It's: "I'm at [location], I have [system], I'm expecting [X] sun hours this week. What do others do in this situation?" The community can respond with: charging strategy, load shedding tips, shore power options, generator advice.

**User flow:**
1. Solar Forecast Widget on dashboard shows a bad week
2. "Share this with the community?" prompt appears
3. Pre-filled post: "Rough week ahead at [location] — [X] sun hours forecast. Running [system summary]. Anyone have tips for managing a low-solar week?"
4. Published as `community_post` with type: `snapshot`, tagged with location + system

**Integration points:**
- Solar Forecast Widget → "Share forecast" button
- Trip Mode → "Share trip solar report" after trip
- Usage Tracker → "Share this week's usage" button

---

### B2. System Issue → Community Post

**What:** When a user raises a support ticket via GetHelpModal, after triage they can post to the community with their system context pre-attached. This already exists as a button — but it needs to be a first-class community post type, not just a question.

**Enhancement:** The post type is `issue_report` — it shows:
- System card (voltage, chemistry, components)
- Issue category + description
- What triage suggested (so the community knows what's already been tried)
- "Has anyone seen this on a [system type]?" framing

**Why:** The community sees your exact build, not just a description. Answers come from people with your exact products in your region. This is the "someone who gets it" moment.

---

### B3. Installer Finder — Community-Powered

**What:** "Looking for an installer nearby" — a community-powered installer directory. Not a paid listing. A community-verified map of installers that members have used and recommend.

**Format:**
- Map view (Google Maps embed) + list view
- Each installer card: name, location, specialties (van, marine, cabin, residential), verified builds count, community rating, contact method
- "I've used this installer" — community verification
- "Recommend an installer" — submit form

**Data model:**
- New `community_installers` table: `installer_id`, `name`, `location`, `lat`, `lng`, `specialties` (array), `contact_url`, `submitted_by`, `verified_count`, `rating_avg`, `is_verified`
- `installer_reviews` table: `review_id`, `installer_id`, `user_id`, `rating`, `body`, `system_type`, `created_at`

**Integration:**
- Linked from GetHelpModal triage ("Looking for professional help?")
- Linked from Support page
- Linked from Community sidebar
- Linked from My Systems ("Find an installer for my system type")

---

### B4. Location-Tagged Solar Reports — Community Data

**What:** When you run Trip Mode for a location, you can optionally share your solar yield data for that location. Over time, the community builds a real dataset of "what solar actually looks like at [location] in [month]."

**Example post:**
> "Got 3.2h effective sun at Wilsons Promontory in June — anyone else? BOM says 4.1h but I think the tree cover kills it."

**Why:** Genuinely useful data that doesn't exist anywhere else. The conversation is about real-world vs predicted solar. This is the campsite solar report that every off-gridder wants.

**Data model:**
- New `location_solar_reports` table: `report_id`, `user_id`, `location_name`, `lat`, `lng`, `month`, `year`, `effective_sun_hours`, `system_id`, `notes`, `created_at`
- Aggregated view: average effective sun hours per location per month

---

## 4. Community Feed — The New Hub

Both workstreams feed into a unified **Community Feed** — a new tab/section in the Community page.

### Feed Structure

```
[Community Feed] [Q&A] [Builds] [Debates] [Installers]
```

**Feed filters:**
- All posts
- By type: Journal | Upgrade | Trip | Debate | Snapshot | Issue | Lesson
- By system type: Van | Boat | Cabin | Residential
- By voltage: 12V | 24V | 48V
- By location: Near me | [region]
- By component brand: Victron | Renogy | REDARC | etc.

**Feed card anatomy:**
- User avatar + name + reputation badge
- Post type badge (Journal Entry / Upgrade Reveal / Debate / Trip Report / etc.)
- System card (compact: voltage, chemistry, key components)
- Post content
- Reaction bar (Helpful / Same issue / Nice build / Inspired me)
- Comment count + "Join the conversation"
- Time ago

---

## 5. Sprint Plan

### Sprint 12 — Foundation (Payments + Community Data Model)

**Priority:** Stripe first, then community DB schema

| # | Item | Size | Why |
|---|------|------|-----|
| S12-P1 | **Stripe integration** — Outfitter + Convoy subscriptions | XL | MVP blocker |
| S12-P2 | **Supabase: `community_posts` table** — schema + RLS | S | Foundation for all community features |
| S12-P3 | **Supabase: `community_post_comments` table** — schema + RLS | S | Foundation |
| S12-P4 | **Supabase: `community_post_reactions` table** — schema + RLS | S | Foundation |
| S12-P5 | **Troubleshooting page — system-aware filtering** | M | Highest UX gap (carried 3 sprints) |
| S12-P6 | **Support tickets — Supabase sync** | M | Trust issue |
| S12-P7 | **Profile "My Tickets" badge fix** | XS | Wrong data |

**Biggest blocker:** Stripe. Nothing else matters until payments work.

---

### Sprint 13 — Community Feed MVP

**Goal:** Ship the Community Feed with the first two post types (Journal → Post, Upgrade Reveal)

| # | Item | Size | Why |
|---|------|------|-----|
| S13-1 | **Community Feed tab** — new tab in Community page | M | Container for all new content |
| S13-2 | **Feed card component** — reusable post card with system card, reactions, comments | M | Core UI |
| S13-3 | **Reaction bar** — Helpful / Same issue / Nice build / Inspired me | S | Engagement |
| S13-4 | **Comment thread** — simple threaded comments on posts | M | Conversation |
| S13-5 | **Build Journal → Community Post** — "Share this?" toggle on journal entries | M | Highest value post type |
| S13-6 | **Upgrade Reveal** — "Share your upgrade?" prompt on Upgrade Planner completion | M | Before/after format |
| S13-7 | **Feed filters** — by post type, system type, voltage | S | Discoverability |

---

### Sprint 14 — Contextual Community (Weather + Issue Posts)

**Goal:** Weather-linked posts, system issue posts, Debate Cards

| # | Item | Size | Why |
|---|------|------|-----|
| S14-1 | **Weather-linked post** — "Share forecast" from Solar Forecast Widget | M | Contextual conversation starter |
| S14-2 | **System Issue → Community Post** — enhanced post type from GetHelpModal | M | Completes support flow |
| S14-3 | **Debate Cards** — structured opinion post type | M | Pure conversation |
| S14-4 | **Lessons Learned** — structured mistake/recovery post type | M | Most valuable content type |
| S14-5 | **System Snapshots** — one-tap "share my system right now" | S | Engagement |
| S14-6 | **Trip Report post** — share trip solar summary from Trip Mode | M | Location-tagged data |

---

### Sprint 15 — Installer Finder + Location Solar Reports

**Goal:** Community-powered installer directory + location solar data

| # | Item | Size | Why |
|---|------|------|-----|
| S15-1 | **Supabase: `community_installers` table** — schema + RLS | S | Foundation |
| S15-2 | **Supabase: `installer_reviews` table** — schema + RLS | S | Foundation |
| S15-3 | **Installer Finder page** — map + list view | L | High user demand |
| S15-4 | **Installer card** — name, location, specialties, rating, contact | M | Core UI |
| S15-5 | **"Recommend an installer" form** — community submission | S | Data collection |
| S15-6 | **Installer integration** — GetHelpModal, Support page, My Systems | S | Discoverability |
| S15-7 | **Supabase: `location_solar_reports` table** — schema + RLS | S | Foundation |
| S15-8 | **Location Solar Reports** — share yield data from Trip Mode | M | Unique community data |
| S15-9 | **Location solar aggregation** — average effective sun hours per location/month | M | Community intelligence |

---

### Sprint 16 — Polish, Tech Debt & Launch Prep

| # | Item | Size | Why |
|---|------|------|-----|
| S16-1 | **Tech debt split** — SystemDetail, loads/page, ResultsStep, cable-checker, panel-checker | XL | Maintainability |
| S16-2 | **Palette picker removal** — auto-palette from location | S | Pre-launch cleanup |
| S16-3 | **Hero lifecycle stage system** — 6 stages with distinct caption sets | M | Personalisation |
| S16-4 | **Mobile responsiveness audit** — fix all mobile layout issues | L | Launch requirement |
| S16-5 | **SEO audit** — title tags, structured data, canonical URLs | M | Launch requirement |
| S16-6 | **Remove dev-only features** — hero concepts, theme concepts pages | S | Pre-launch cleanup |
| S16-7 | **GetHelpModal photo upload** | M | Completes support flow |
| S16-8 | **Wizard "Skip this step"** for optional steps | S | Carried 3 sprints |
| S16-9 | **Mobile Loads FAB** — floating save button | S | Carried 3 sprints |
| S16-10 | **Final QA pass** | L | Launch requirement |

---

## 6. Feature Access — Community Conversation

| Feature | Scout | Outfitter | Convoy | Installer |
|---------|-------|-----------|--------|-----------|
| Read community feed | ✅ | ✅ | ✅ | ✅ |
| React to posts | ❌ CTA | ✅ | ✅ | ✅ |
| Comment on posts | ❌ CTA | ✅ | ✅ | ✅ |
| Publish journal entry as post | ❌ CTA | ❌ CTA | ✅ | ✅ |
| Publish upgrade reveal | ❌ CTA | ❌ CTA | ✅ | ✅ |
| Post debate card | ❌ CTA | ❌ CTA | ✅ | ✅ |
| Post lessons learned | ❌ CTA | ✅ | ✅ | ✅ |
| Share system snapshot | ❌ CTA | ✅ | ✅ | ✅ |
| Share weather-linked post | ❌ CTA | ✅ | ✅ | ✅ |
| Share trip solar report | ❌ CTA | ✅ | ✅ | ✅ |
| Submit installer recommendation | ❌ CTA | ✅ | ✅ | ✅ |
| List as installer | ❌ | ❌ | ❌ | ✅ |

---

## 7. Design Principles

1. **The app generates the prompt, the community provides the voice.** Don't give people a blank text box. Give them a structured moment — after a trip, after an upgrade, after a bad forecast — and say "want to share this?" The content is already there.

2. **Every post is anchored to a real system event.** You can't post a cat photo because there's no cat photo prompt. This keeps it on-topic by design, not by moderation.

3. **The community sees your exact build, not just a description.** Every post carries a system card. Answers come from people with your exact products in your region.

4. **Conversation, not Q&A.** The feed is not Stack Overflow. It's Strava. The post is the activity. The community responds to the thing, not to a person performing.

5. **Location is context.** A post from someone at Wilsons Promontory in June is different from the same post from someone in Queensland. Location-tagging makes the community data genuinely useful.

---

## 8. MVP Critical Path (Updated)

The platform is **67% MVP-ready**. Updated critical path:

1. **Stripe payments** (Sprint 12) — No business model without this.
2. **Community Feed MVP** (Sprint 13) — The social layer is the platform's biggest differentiator from generic tools.
3. **Troubleshooting system-aware** (Sprint 12) — The support flow needs to feel smart.
4. **Support tickets Supabase sync** (Sprint 12) — Trust issue.
5. **Mobile responsiveness** (Sprint 16) — Several pages have layout issues.
6. **Remove dev-only features + SEO** (Sprint 16) — Pre-launch cleanup.

**Estimated sprints to MVP launch: 4 sprints** (12–15), with Sprint 16 as post-launch polish.

---

## 9. What We're NOT Building

To keep scope tight:

- ❌ Direct messaging between users (too much moderation overhead, not on-topic)
- ❌ User profiles as social pages (this is a tool, not a social network)
- ❌ Follower/following system (creates influencer dynamics, not community)
- ❌ Notifications for every reaction (notification fatigue)
- ❌ Video posts (bandwidth, moderation, not the use case)
- ❌ Paid installer listings (community-verified only, no pay-to-play)

---

*Last updated: 2026-04-19 | Next review: Sprint 12 kickoff*
