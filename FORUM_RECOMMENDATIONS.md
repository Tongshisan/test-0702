# DIY Off-Grid Advisor — Platform Forum: Final Recommendation List & Build Plan
> Updated: 2026-05-08
> Based on: Forum v1.0 audit + community feature gaps analysis

---

## Forum v1.0 — What Shipped (April 2026)

The Platform Forum is now a **fully functional discussion space** integrated into the Community Hub. Here's the inventory of what's live:

| Component | Status | Details |
|-----------|--------|---------|
| **Route & Navigation** | Live | `/platform-forum` route; "Forum" tab in Community Hub alongside Feed, Q&A, Builds, Events, Leaderboard |
| **Database Schema** | Live | 4 tables: `platform_forum_posts`, `platform_forum_replies`, `platform_forum_votes`, `platform_forum_views` |
| **RLS Policies** | Live | Full row-level security on all tables: read (public), insert/update/delete (own records only) |
| **Auto-Triggers** | Live | `reply_count` auto-increments on reply insert; `vote_score` auto-updates on vote insert/delete |
| **Thread List** | Live | Category filtering, Hot/New sorting, websearch text search, pagination (20/page), pinned separation |
| **Thread Detail** | Live | Full post body, nested replies (2 levels), reply voting, real-time new replies |
| **Start Discussion** | Live | 2-step modal: category picker + composer; team-only enforcement on "Platform News"; hashtag auto-tagging |
| **Voting** | Live | Upvote/downvote on posts and replies; toggle/flip logic; optimistic UI with live score updates |
| **Views** | Live | Session-hashed view tracking; prevents duplicate counting per session |
| **Real-Time** | Live | Supabase subscriptions fire new posts into list instantly; new replies appear in thread without refresh |
| **Guest Experience** | Live | Guest prompts for posting/replying; banner on thread list; modal on action attempt |
| **Mock Data Seeded** | Live | 10 realistic threads + nested replies seeded into production tables |
| **Responsive** | Live | Mobile category pills; desktop sidebar filters; adaptive layouts |

**Build status:** Clean. All TypeScript, Tailwind, no compilation errors.

---

## The Forum Lifecycle — 5 Stages of Community Maturity

| Stage | Mindset | Current State | Gap |
|-------|---------|---------------|-----|
| **1. Seed** | "Is anyone here? Does this work?" | Mock data seeded, basic threads exist | No featured/curated threads to set tone |
| **2. Engage** | "I want to post and get replies" | Full posting + replying + voting live | No rich formatting, no images, no mentions |
| **3. Organize** | "I need to find old discussions" | Text search + category filter working | No advanced search, no related threads, no tagging taxonomy |
| **4. Trust** | "I want to know what's reliable" | Team badges show on official posts | No best-answer marking, no reputation karma, no verified solutions |
| **5. Scale** | "This community is huge — who manages it?" | No moderation tools exist | No mod queue, no spam filters, no auto-lock, no user reports |

---

## Priority 0: Content Quality & Trust (P0 — Do This Sprint)

### 0.1 Best-Answer Marking for Help & Support
**Problem:** Help threads can accumulate 20+ replies. The actually useful answer is buried. Users scroll forever.

**Solution:** Thread authors and team members can mark a reply as "Best Answer." It gets pinned to the top of the reply section with a green badge, highlighted background, and a "This solved my problem" label.

**Flow:**
1. Reply author sees a "Mark as Best Answer" dropdown (if they're the thread author or team)
2. Selected reply gets `is_best_answer = true` in DB
3. In the UI: best answer renders at the TOP of replies with a green border, checkmark badge, and "Verified Solution" label
4. Thread card shows "Solved" badge in the list view
5. Best answer can be unmarked or changed

**Database change:** Add `is_best_answer` boolean to `platform_forum_replies` (default false).

**Implementation:**
- New field in `platform_forum_replies`
- Migration: `alter table platform_forum_replies add column is_best_answer boolean default false;`
- New component: `BestAnswerBadge` — green checkmark + "Verified Solution"
- Update `ThreadDetailView`: sort best answer to top, render with special styling
- Update `ThreadCard`: show "Solved" pill if thread has a best answer in `help_support` category
- New hook method: `markBestAnswer(replyId, postId)` — only callable by post author or admin

**Effort:** 1 day | **Impact:** HIGH — immediately improves the #1 use case (getting help)

### 0.2 Thread Author Can Edit / Delete Own Post
**Problem:** Once you post, it's immutable. Typos, bad formatting, or "nevermind I figured it out" situations are stuck forever.

**Solution:** Edit button on own posts (not replies — keep replies immutable to preserve conversation integrity). 15-minute edit window on posts, then lock. Delete always available for own posts (with confirmation).

**Rules:**
- Edit window: 15 minutes after posting
- Edited posts show "Edited 2m ago" timestamp
- Delete removes post and cascades to all replies (with confirmation: "This will delete all 12 replies. Are you sure?")
- Locked threads cannot be edited by anyone except team

**Implementation:**
- Add `edited_at` timestamp to `platform_forum_posts`
- Update RLS: `UPDATE` policy allows edit if `user_id = auth.uid() AND edited_at IS NULL OR edited_at > now() - interval '15 minutes'`
- New component: `ThreadActions` — Edit / Delete dropdown on ThreadDetailView header
- Inline editing: replace post body with textarea, save/cancel buttons

**Effort:** 1 day | **Impact:** HIGH — basic ownership expectation

### 0.3 Thread Subscription ("Notify Me of Replies")
**Problem:** You post a bug report. Someone replies 6 hours later. You never know unless you randomly check back.

**Solution:** "Notify me of replies" toggle on every thread. Users who toggle it get notified (in-app + optionally push) when a new reply lands.

**Implementation:**
- New table: `platform_forum_subscriptions` (`user_id`, `post_id`, `created_at`, `notify_push`)
- Toggle in ThreadDetailView: bell icon + "Notify me of replies"
- Real-time subscription on `platform_forum_replies` INSERT — check if any subscribers exist for that `post_id`
- If subscribers exist, insert into `community_notifications` table (already exists)
- Wire into existing `UnifiedNotificationBell` component
- Push notification via existing `send-push-notification` edge function

**Effort:** 2 days | **Impact:** HIGH — drives return visits and engagement

---

## Priority 1: Rich Content & Expression (P1 — Do This Month)

### 1.1 Rich Text / Markdown Support in Posts and Replies
**Problem:** Posts are plain text. No bold, no links, no code blocks, no lists. Bug reports with terminal output are unreadable. Feature requests with links are unclickable.

**Solution:** Lightweight markdown rendering in post/reply bodies. Support: bold, italic, links, `code` (inline), code blocks, bullet lists, numbered lists, blockquotes. No headings (we handle structure), no images (next phase), no tables.

**Implementation:**
- New component: `MarkdownRenderer` (reused from Support Hub's `MarkdownRenderer.tsx`)
- In `ThreadDetailView`: render `thread.body` and `reply.body` through MarkdownRenderer instead of plain text
- In `StartDiscussionModal`: add a "Formatting help" toggle that shows supported syntax
- Sanitize: use DOMPurify or similar to prevent XSS (already in project via `contentScreening.ts`)
- Auto-link URLs in plain text (fallback for legacy posts)

**Effort:** 0.5 day | **Impact:** MEDIUM-HIGH — makes content readable

### 1.2 Image Uploads in Posts and Replies
**Problem:** "My MPPT shows this error" — the user has a photo of the screen but no way to share it.

**Solution:** Image upload in the Start Discussion modal and reply composer. Stored in Supabase Storage, referenced by URL in post/reply body.

**Flow:**
1. User clicks image icon in composer
2. File picker opens, max 5MB, jpg/png/webp only
3. Image uploads to Supabase Storage bucket `forum-images`
4. URL inserted into body as markdown: `![alt](url)`
5. Rendered inline in the thread

**Implementation:**
- New bucket: `forum-images` in Supabase Storage
- RLS: authenticated users can upload; public read
- Update `StartDiscussionModal`: add image upload button
- Update `ThreadDetailView`: detect image markdown and render with lazy loading
- Thumbnail generation for large images (display 800px wide, full on click)

**Effort:** 2 days | **Impact:** HIGH — critical for bug reports and feature mockups

### 1.3 @Mentions with Notifications
**Problem:** "Hey @Sarah can you check this?" — Sarah never sees it unless she randomly visits the thread.

**Solution:** Type `@` in composer, get an autocomplete dropdown of community usernames. Mentioned users get a notification.

**Implementation:**
- Autocomplete component: fetches `profiles` table, filters by username/display_name prefix
- On post/reply submit, parse `@username` patterns
- Insert notifications into `community_notifications` for each mentioned user
- Render mentions as links to user profile in `MarkdownRenderer`
- Debounce the autocomplete search (300ms)

**Effort:** 2 days | **Impact:** MEDIUM — nice to have, drives inter-user engagement

---

## Priority 2: Discovery & Organization (P1 — Do This Month)

### 2.1 Advanced Search with Filters
**Problem:** Current search is just `to_tsvector` on title. You can't search by author, date range, category, or sort by reply count.

**Solution:** Expand search bar with filter chips:
- Author: `@username`
- Category: dropdown
- Date: "Last 24h", "Last week", "Last month", "All time"
- Sort: "Most replies", "Most votes", "Newest"
- Has best answer: toggle (for help threads)

**Implementation:**
- New RPC: `search_forum_posts(query, category, author, date_range, has_best_answer, sort_by, page)`
- Update search UI: expandable filter panel below search bar
- Use existing `textSearch` for text, add SQL filters for metadata
- URL params: `?q=solar&cat=help_support&sort=replies` — shareable search links

**Effort:** 2 days | **Impact:** MEDIUM-HIGH — essential as content volume grows

### 2.2 Related Threads Suggestion
**Problem:** User opens a thread about "MPPT error 03." There are 4 other threads about the same error. They don't know.

**Solution:** "Related discussions" sidebar widget on ThreadDetailView. Uses `pg_trgm` similarity on title + body + tags against the current thread.

**Implementation:**
- New RPC: `get_related_threads(post_id, limit)` — `SELECT ... WHERE similarity(title, current_title) > 0.3 ORDER BY similarity DESC`
- Component: `RelatedThreadsPanel` — 3-5 compact thread cards in right sidebar (below categories on desktop, below thread on mobile)
- Excludes current thread, excludes locked threads

**Effort:** 1 day | **Impact:** MEDIUM — reduces duplicate posts

### 2.3 Thread Templates
**Problem:** Bug reports are inconsistent. Some have steps to reproduce, some don't. Feature requests lack context.

**Solution:** Templates in the Start Discussion modal. Picking a category auto-suggests a template:

| Category | Template |
|----------|----------|
| Bug Reports | "Steps to reproduce: \n\nExpected: \n\nActual: \n\nBrowser/OS: " |
| Feature Discussion | "Problem this solves: \n\nProposed solution: \n\nWho would use this: " |
| Help & Support | "What I'm trying to do: \n\nWhat I've tried: \n\nMy setup: " |

**Implementation:**
- Store templates in `src/mocks/platformForum.ts` as `FORUM_TEMPLATES`
- In `StartDiscussionModal` Step 2: if category selected, show "Use template" button
- Clicking it pre-fills the body textarea with the template
- User can edit freely — it's just a starting point

**Effort:** 0.5 day | **Impact:** MEDIUM — improves post quality immediately

### 2.4 Cross-Link with Q&A and Community Feed
**Problem:** Forum threads, Q&A questions, and community feed posts are three isolated content silos. A bug report in the forum should surface in the feed. A popular Q&A should appear in related forum threads.

**Solution:** Unified "Community Content" index. When a forum post gets traction (10+ replies, 20+ votes), auto-promote it to the community feed as a "Hot Discussion" card. When a Q&A question is highly upvoted, show it in forum search results with a "From Q&A" badge.

**Implementation:**
- Extend `PlatformActivityStream` component to include forum posts
- Add `content_source` field to activity stream items
- In forum search results, query `community_questions` table alongside `platform_forum_posts`
- Badge: "From Q&A · 42 upvotes" on cross-sourced results

**Effort:** 2 days | **Impact:** MEDIUM — unifies community experience

---

## Priority 3: Moderation & Safety (P2 — Next Month)

### 3.1 Auto-Moderation: Spam & Duplicate Detection
**Problem:** Nothing prevents someone from posting "CHECK OUT MY SITE" 50 times or creating 10 identical bug reports.

**Solution:** Two auto-moderation layers:

**Spam detection:**
- Rate limit: max 5 posts per hour per user, max 10 replies per hour
- Content filter: posts with >3 URLs flagged for review
- Keyword list: obvious spam patterns auto-held

**Duplicate detection:**
- On "Start Discussion" submit, run `similarity()` against existing posts in the same category
- If similarity > 0.6, show: "This looks similar to [existing thread]. Are you sure you want to post?"
- User can proceed anyway (false positives happen)

**Implementation:**
- Edge function: `screen-forum-post` — called before insert
- Rate limiting: check `platform_forum_posts.created_at` for user in last hour
- Duplicate check: RPC `check_duplicate_post(title, category)`
- Held posts: insert with `is_held = true`, show "Your post is pending review" to user
- Admin tab to review held posts (add to existing moderation page)

**Effort:** 2-3 days | **Impact:** HIGH — protects community quality as it scales

### 3.2 User Reporting on Threads and Replies
**Problem:** Someone posts something offensive or off-topic. There's no way for the community to flag it.

**Solution:** "Report" dropdown on every thread and reply. Categories: Off-topic, Spam, Harassment, Misinformation. Report goes to `user_reports` table (already exists) with `report_type = 'forum_post'` or `'forum_reply'`.

**Implementation:**
- Reuse existing `ReportUserModal` pattern
- Add `target_type` enum: `forum_post`, `forum_reply`
- Reports appear in `/moderation` under a new "Forum Reports" tab
- Auto-hide content if >3 reports (pending admin review)
- Reporter gets in-app notification when action is taken

**Effort:** 1 day | **Impact:** MEDIUM — essential for community safety

### 3.3 Thread Auto-Lock After Inactivity
**Problem:** 6-month-old threads get bumped with "+1" or "any updates?" replies. The original context is stale.

**Solution:** Threads auto-lock after 60 days of no activity. Locked threads show a "This thread is archived" notice. Team can unlock. Users can reference locked threads but not reply.

**Implementation:**
- New column: `platform_forum_posts.locked_at` timestamp
- Edge function (scheduled or trigger): daily scan, lock posts where `max(reply.created_at, post.updated_at) < now() - interval '60 days'`
- UI: lock icon on thread card, archived banner on detail view
- Override: team members see "Unlock" button

**Effort:** 1 day | **Impact:** MEDIUM — keeps content fresh

### 3.4 Forum-Specific Moderation Dashboard
**Problem:** `/moderation` page exists but has no forum-specific tools. Mods can't see held posts, forum reports, or vote patterns.

**Solution:** Add a "Forum" tab to the existing `/moderation` page with:
- Held posts queue (approve / reject / edit)
- Forum reports list (resolve / escalate)
- Vote anomaly detection (same user downvoting everything from one person)
- Pin/unpin thread controls
- Lock/unlock thread controls
- Move thread to different category

**Implementation:**
- New component: `ModForumTab` in `src/pages/moderation/components/`
- Wire into existing `moderation/page.tsx`
- Reuse existing moderation table patterns

**Effort:** 2 days | **Impact:** MEDIUM — enables actual moderation at scale

---

## Priority 4: Engagement & Gamification (P2 — Next Month)

### 4.1 Forum Reputation / Karma Integration
**Problem:** Active forum contributors have no recognition. No leaderboard for "most helpful," no badges for "bug hunter."

**Solution:** Tie forum activity into the existing `community_points` system:

| Action | Points |
|--------|--------|
| Post a discussion | +5 |
| Receive an upvote on post | +2 |
| Receive an upvote on reply | +1 |
| Marked as best answer | +25 |
| Reply marked as helpful | +10 |
| Report confirmed valid | +5 |
| Post held by spam filter | -10 |
| Post deleted by mod | -20 |

**Implementation:**
- Extend `communityPoints.ts` with forum-specific point rules
- New hook: `useForumReputation(userId)` — fetches forum karma
- Show forum karma in user mini-profile (already exists in `UserMiniProfile.tsx`)
- Weekly "Top Contributors" leaderboard in forum sidebar

**Effort:** 1-2 days | **Impact:** MEDIUM — drives quality participation

### 4.2 Thread Drafts with Auto-Save
**Problem:** You spend 20 minutes writing a detailed feature request. You accidentally click back. It's gone.

**Solution:** Auto-save drafts to `localStorage` every 10 seconds while composing. On reopening the Start Discussion modal, restore draft with a "Resume draft?" prompt.

**Implementation:**
- `localStorage` key: `forum_draft_title`, `forum_draft_body`, `forum_draft_category`
- Auto-save interval: 10s (debounced)
- On modal open: check for draft, show "Resume your draft?" banner
- Clear draft on successful submit
- Draft preview: show first 100 chars in resume prompt

**Effort:** 0.5 day | **Impact:** MEDIUM — saves user frustration

### 4.3 Forum Digest Email (Weekly)
**Problem:** Users who don't visit daily miss hot discussions. No re-engagement mechanism.

**Solution:** Weekly "Forum Digest" sent via existing `weekly-community-digest` edge function. Include:
- Top 5 hot threads this week
- Threads you subscribed to with new replies
- New feature discussions
- Bug reports needing reproduction steps

**Implementation:**
- Extend existing `weekly-community-digest` edge function
- Add `forum_digest_enabled` to `notification_preferences` table
- Template: text + HTML email with thread previews
- Unsubscribe link per-digest type

**Effort:** 1 day | **Impact:** MEDIUM — re-engagement driver

---

## Priority 5: Scale & Infrastructure (P3 — Ongoing)

### 5.1 Database Performance: Indexing & Materialized Views
**Problem:** As the forum scales, `ORDER BY vote_score DESC` and `textSearch` will slow down. Category counts currently do a full scan.

**Solution:**
- Add GIN index on `platform_forum_posts.title` for search
- Add BRIN index on `created_at` for time-based queries
- Add partial index on `is_pinned = true` (tiny subset, frequently queried)
- Materialized view: `forum_stats_daily` — pre-aggregated category counts, hot scores
- Refresh materialized view every 5 minutes via cron job

**Effort:** 0.5 day | **Impact:** HIGH — prevents performance cliff

### 5.2 Edge Function: Forum Search (Dedicated)
**Problem:** Complex forum searches with multiple filters are hard to do client-side. The current `useForumPosts` hook builds queries dynamically but doesn't handle advanced filters.

**Solution:** Dedicated `search-forum` edge function that accepts:
```json
{
  "query": "mppt error",
  "category": "bug_reports",
  "author": "@sarah",
  "dateRange": "last_week",
  "hasBestAnswer": true,
  "sortBy": "replies",
  "page": 1
}
```

Returns paginated results with total count.

**Implementation:**
- New edge function: `supabase/functions/search-forum/index.ts`
- SQL building with parameterized queries (prevent injection)
- Full-text search with ranking
- Cache frequent queries in KV for 60 seconds

**Effort:** 1-2 days | **Impact:** MEDIUM — cleaner architecture

### 5.3 Analytics: Forum Health Dashboard (Admin)
**Problem:** No visibility into forum health. Is engagement growing? Are people finding answers?

**Solution:** New admin tab: "Forum Analytics" with:
- Posts per day / week / month trend
- Reply rate (% of posts that get replies)
- Average time to first reply
- Best-answer rate (% of help threads solved)
- Category breakdown pie chart
- Top contributors table
- Spam held vs approved ratio
- User retention: % of posters who post again within 30 days

**Implementation:**
- New component: `ForumAnalyticsTab` in `src/pages/admin/components/`
- Wire into `/admin` page
- Query existing tables, no new storage needed
- Chart library: reuse existing chart components from `SystemCharts.tsx`

**Effort:** 2 days | **Impact:** MEDIUM — data-driven community management

---

## The Build Plan — Execution Order

### Sprint 1: Trust & Quality (Week of May 11)
| Day | Task | Deliverable |
|-----|------|-------------|
| 1 | Best-answer marking: DB migration + UI + permissions | Solved badge on help threads, best answer pinned to top |
| 2 | Thread edit/delete: 15-min edit window, delete with confirmation | Authors can fix typos; deletes clean up replies |
| 3 | Thread subscriptions: `platform_forum_subscriptions` table + toggle + notifications | Users get notified of replies to threads they care about |
| 4 | Markdown support: `MarkdownRenderer` in posts and replies | Readable formatting, clickable links, code blocks |
| 5 | Build check + bug fixes | Clean build |

### Sprint 2: Rich Content & Discovery (Week of May 18)
| Day | Task | Deliverable |
|-----|------|-------------|
| 1 | Image uploads: Storage bucket + composer integration + inline rendering | Photos in bug reports, mockups in feature requests |
| 2 | @Mentions: autocomplete + notification + profile links | Users can tag each other, get notified |
| 3 | Advanced search: filter panel + RPC + URL params | Search by author, date, category, sort by replies/votes |
| 4 | Related threads: `pg_trgm` similarity + sidebar widget | "People also read" on thread detail |
| 5 | Thread templates: category-based pre-fill + template toggle | Consistent bug reports, better feature requests |

### Sprint 3: Moderation & Safety (Week of May 25)
| Day | Task | Deliverable |
|-----|------|-------------|
| 1 | Auto-moderation: rate limits + duplicate detection + spam filter | Held posts queue, duplicate warnings |
| 2 | User reporting: report dropdown + `user_reports` integration + auto-hide | Community can flag bad content |
| 3 | Auto-lock: 60-day inactivity lock + archived UI + team override | Stale threads don't get necro-bumped |
| 4 | Mod dashboard: new "Forum" tab in `/moderation` with queue + controls | Mods can manage forum content |
| 5 | Build check + stress test | Clean build |

### Sprint 4: Engagement & Scale (Week of June 1)
| Day | Task | Deliverable |
|-----|------|-------------|
| 1 | Forum karma: points integration + leaderboard + profile badges | Contributors get recognized |
| 2 | Drafts: auto-save to localStorage + resume prompt | No more lost compositions |
| 3 | Weekly digest: extend `weekly-community-digest` + email template | Re-engagement email with hot threads |
| 4 | Performance: indexes + materialized view + caching | Forum stays fast at 10K+ posts |
| 5 | Analytics: `ForumAnalyticsTab` in admin with trends + charts | Data-driven community decisions |

---

## Success Metrics

| Feature | Metric | Target (60 days post-launch) |
|---------|--------|------------------------------|
| Best Answer | % of help threads with a marked solution | >40% |
| Thread Subscription | % of thread authors who enable notifications | >30% |
| Edit Rate | % of posts edited within 15 minutes | >15% (shows it's being used) |
| Image Uploads | % of bug reports with images | >50% |
| Search Usage | % of forum visitors who use search | >20% |
| Related Threads | Click-through rate on related threads | >10% |
| Auto-Moderation | % of spam caught before going live | >90% |
| Report Rate | Reports filed per 1000 posts | <5 (low = healthy community) |
| Auto-Lock | % of locked threads that get team-unlocked | <5% (shows lock timing is right) |
| Forum Karma | Unique users with >100 forum karma | >50 |
| Weekly Digest | Open rate on forum digest emails | >35% |
| Time to Reply | Median time from post to first reply | <4 hours |

---

## What NOT To Build (Yet)

| Idea | Why Deferred |
|------|--------------|
| **Private messaging between forum users** | Already have `/messages` with request gates. Forum should stay public. |
| **Real-time chat rooms per category** | Would fragment attention. Forum is async by design. |
| **Thread polls / voting** | Overlaps with existing voting. Polls are a different mental model — defer until asked for. |
| **Wiki / collaborative docs** | Overlaps with Learn Hub and Knowledge Base. Forum is discussion, not documentation. |
| **Thread bookmarks / save for later** | Overlaps with existing `user_bookmarks` table. Could wire later if requested. |
| **Moderator elections / community moderation** | Need more scale first. Team moderation is sufficient for <1000 daily posts. |
| **Thread analytics per user** | Interesting for power users, but low priority. Admin dashboard covers the need. |
| **Forum mobile app** | PWA is sufficient. No native app needed for forum specifically. |
| **Thread monetization / tipping** | No payment use case for forum. Stripe integration exists elsewhere. |

---

## The 11/10 Moment (Forum Edition)

The 11/10 forum moment is when a builder lands on `/platform-forum` and sees:

> **"3 new replies to threads you're following"** — they open their bug report from yesterday and see a team member posted a screenshot of the fix with a "Best Answer" badge. They upvote it, mark it solved, and get +25 karma. A related thread about the same MPPT error is suggested in the sidebar — they click it and help someone else with the same issue. Their weekly digest email arrives that evening showing they're in the Top 10 contributors this month. That's not a message board. That's a living knowledge base that rewards participation.

---

*This is a living document. Update as features ship and new gaps emerge. Forum v1.0 shipped clean — the foundation is solid. Priority 0 items should be tackled immediately to complete the core experience. Priority 1+ items follow the natural growth curve of the community.*