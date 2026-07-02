# Master Safety & Trust Build Plan
**DIY Off-Grid Advisor — Phase S: Safety, Privacy & Community Trust**
*Created: 2026-04-27 | Covers: Profile, Community, Messaging, Moderation, Identity, Compliance*

---

## Executive Summary

This plan addresses **104 recommendations** across 8 categories to transform the platform's safety posture from "business class" to "private jet." The work is organized into **6 sprints** spanning approximately **12 weeks** of focused development.

**Current Score: 6/14 (43%) → Target: 13/14 (93%)**

The remaining 1 point (AI-powered real-time moderation) is Phase D future work.

---

## Sprint Structure

| Sprint | Theme | Duration | Key Deliverables |
|--------|-------|----------|------------------|
| **S1** | Foundation | Weeks 1-2 | Database schema, profile fixes, block system |
| **S2** | Safety Layer | Weeks 3-4 | Message requests, DM scanning, safety mode, pattern detection |
| **S3** | Trust & Verification | Weeks 5-6 | Connection system, verification badges, impersonation protection |
| **S4** | Moderation Hub | Weeks 7-8 | Safety alerts, user reports, held messages, quick actions |
| **S5** | Privacy & Data | Weeks 9-10 | Granular privacy settings, data export, location controls |
| **S6** | Polish & Compliance | Weeks 11-12 | Accessibility, mobile, terms, incident response, appeals |

---

## Sprint 1: Foundation (Weeks 1-2)

### Database Schema (Day 1-2)

**New Tables:**

```sql
-- 1. user_blocks
CREATE TABLE user_blocks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  blocker_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  blocked_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  reason TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(blocker_id, blocked_id)
);

-- 2. user_connections
CREATE TABLE user_connections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  follower_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  following_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted')),
  connection_type TEXT DEFAULT 'following' CHECK (connection_type IN ('following', 'build_buddy', 'mentor', 'event_met')),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(follower_id, following_id)
);

-- 3. message_requests
CREATE TABLE message_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  receiver_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  content_preview TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected')),
  created_at TIMESTAMPTZ DEFAULT now(),
  responded_at TIMESTAMPTZ,
  UNIQUE(sender_id, receiver_id)
);

-- 4. user_privacy_settings
CREATE TABLE user_privacy_settings (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  who_can_message TEXT DEFAULT 'connections' CHECK (who_can_message IN ('anyone', 'connections', 'interacted', 'reputation_50', 'nobody')),
  who_can_see_location TEXT DEFAULT 'region_only' CHECK (who_can_see_location IN ('exact', 'region_only', 'state_only', 'nobody')),
  who_can_follow TEXT DEFAULT 'anyone' CHECK (who_can_follow IN ('anyone', 'connections', 'nobody')),
  profile_visibility TEXT DEFAULT 'public' CHECK (profile_visibility IN ('public', 'connections_only', 'private')),
  auto_delete_messages_days INTEGER DEFAULT NULL,
  read_receipts_enabled BOOLEAN DEFAULT true,
  typing_indicators_enabled BOOLEAN DEFAULT true,
  keyword_filters TEXT[] DEFAULT '{}',
  safety_mode_active BOOLEAN DEFAULT false,
  safety_mode_activated_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 5. user_reports
CREATE TABLE user_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  reported_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  reason TEXT NOT NULL CHECK (reason IN ('harassment', 'impersonation', 'inappropriate_content', 'scam_spam', 'other')),
  details TEXT,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'investigating', 'resolved', 'dismissed')),
  moderator_notes TEXT,
  resolved_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT now(),
  resolved_at TIMESTAMPTZ
);

-- 6. connection_audit_log
CREATE TABLE connection_audit_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  action TEXT NOT NULL CHECK (action IN ('block', 'unblock', 'follow', 'unfollow', 'accept_request', 'reject_request', 'report')),
  target_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 7. held_messages
CREATE TABLE held_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  receiver_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  original_content TEXT NOT NULL,
  hold_reason TEXT NOT NULL,
  confidence_score NUMERIC(3,2),
  status TEXT DEFAULT 'held' CHECK (status IN ('held', 'released', 'blocked', 'reviewed')),
  reviewed_by UUID REFERENCES auth.users(id),
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 8. safety_mode_log
CREATE TABLE safety_mode_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  activated_at TIMESTAMPTZ DEFAULT now(),
  deactivated_at TIMESTAMPTZ,
  trigger_reason TEXT,
  auto_reported BOOLEAN DEFAULT false
);
```

**RLS Policies:**

```sql
-- user_blocks: users can only see their own blocks
CREATE POLICY "Users can manage their own blocks" ON user_blocks
  FOR ALL USING (blocker_id = auth.uid());

-- user_connections: users can see connections where they're involved
CREATE POLICY "Users can see their connections" ON user_connections
  FOR SELECT USING (follower_id = auth.uid() OR following_id = auth.uid());
CREATE POLICY "Users can create connection requests" ON user_connections
  FOR INSERT WITH CHECK (follower_id = auth.uid());
CREATE POLICY "Users can update their own requests" ON user_connections
  FOR UPDATE USING (follower_id = auth.uid() OR following_id = auth.uid());

-- message_requests: users can see their own requests
CREATE POLICY "Users can see their message requests" ON message_requests
  FOR ALL USING (sender_id = auth.uid() OR receiver_id = auth.uid());

-- user_privacy_settings: users manage their own
CREATE POLICY "Users manage own privacy settings" ON user_privacy_settings
  FOR ALL USING (user_id = auth.uid());

-- user_reports: reporters can see their reports, mods can see all
CREATE POLICY "Reporters can see their reports" ON user_reports
  FOR SELECT USING (reporter_id = auth.uid());
CREATE POLICY "Moderators can see all reports" ON user_reports
  FOR SELECT USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('moderator', 'admin')));

-- connection_audit_log: users can see their own audit
CREATE POLICY "Users can see their audit log" ON connection_audit_log
  FOR SELECT USING (user_id = auth.uid());
CREATE POLICY "Moderators can see all audit logs" ON connection_audit_log
  FOR SELECT USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('moderator', 'admin')));

-- held_messages: sender/receiver can see, mods can review
CREATE POLICY "Users can see their held messages" ON held_messages
  FOR SELECT USING (sender_id = auth.uid() OR receiver_id = auth.uid());
CREATE POLICY "Moderators can review held messages" ON held_messages
  FOR ALL USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('moderator', 'admin')));

-- safety_mode_log: user can see their own, mods can see all
CREATE POLICY "Users can see their safety mode log" ON safety_mode_log
  FOR SELECT USING (user_id = auth.uid());
CREATE POLICY "Moderators can see all safety mode logs" ON safety_mode_log
  FOR SELECT USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('moderator', 'admin')));
```

**Indexes:**

```sql
CREATE INDEX idx_user_blocks_blocker ON user_blocks(blocker_id);
CREATE INDEX idx_user_blocks_blocked ON user_blocks(blocked_id);
CREATE INDEX idx_connections_follower ON user_connections(follower_id);
CREATE INDEX idx_connections_following ON user_connections(following_id);
CREATE INDEX idx_message_requests_receiver ON message_requests(receiver_id, status);
CREATE INDEX idx_message_requests_sender ON message_requests(sender_id);
CREATE INDEX idx_user_reports_reported ON user_reports(reported_id, status);
CREATE INDEX idx_held_messages_receiver ON held_messages(receiver_id, status);
CREATE INDEX idx_held_messages_status ON held_messages(status);
CREATE INDEX idx_audit_log_user ON connection_audit_log(user_id, created_at DESC);
CREATE INDEX idx_safety_mode_user ON safety_mode_log(user_id, activated_at DESC);
```

### Profile Page Fixes (Day 3-5)

**Files to modify:**

1. **`src/pages/profile/components/AccountSettings.tsx`** — COMPLETE REWRITE
   - Remove Password section entirely
   - Add Login Methods section (Email OTP card, Google OAuth card)
   - Add Active Sessions section
   - Move Unit Preferences OUT (to Settings tab)
   - Add Data & Export section
   - Improve Danger Zone copy

2. **`src/pages/profile/page.tsx`** — RESTRUCTURE
   - Remove ProfileSettingsPanel from Profile tab
   - Remove AccountSettings from Profile tab
   - New Profile tab: HeroBanner → QuickActions → ImpactMetrics → JourneyTimeline → ProgressNudges
   - New Settings tab: Full AccountSettings component (now wider, not narrow column)

3. **`src/pages/profile/components/ProfileSettingsPanel.tsx`** — MOVE TO SETTINGS TAB
   - This becomes the "Preferences" section within Settings tab
   - Remove from Profile tab entirely

4. **`src/pages/profile/components/CustomersTab.tsx`** — THEME FIX
   - Replace all `text-white` with `text-[#1c2b1e]`
   - Replace dark backgrounds with light theme equivalents
   - Update borders, badges to match palette

5. **`src/pages/profile/components/ProfileCompletenessBar.tsx`** — FIX ACTIONS
   - Replace `document.querySelector` with proper callbacks
   - "Set brand interests" → open modal or switch to Settings tab
   - "Add a bio" → open BioCard edit modal
   - "Upload avatar" → open AvatarUpload modal

### Block System (Day 6-8)

**New files:**

1. **`src/hooks/useBlocks.ts`** — Hook for block management
   - `blockUser(userId, reason?)`
   - `unblockUser(userId)`
   - `isBlocked(userId)`
   - `getBlockedUsers()`
   - Uses `user_blocks` table

2. **`src/components/feature/BlockButton.tsx`** — Reusable block button
   - Props: `targetUserId`, `variant` (icon/text/icon+text)
   - States: Block / Blocked / Unblock
   - Confirmation modal for block action
   - Shows "Blocked" badge when active

3. **`src/pages/profile/components/BlockedUsersList.tsx`** — Settings panel section
   - List of blocked users with avatars
   - Unblock button per user
   - Empty state: "You haven't blocked anyone"

**Files to modify:**

4. **`src/pages/community/components/UserMiniProfile.tsx`** — ADD BLOCK BUTTON
   - Add BlockButton to dropdown actions
   - Position after "Message" button

5. **`src/pages/messages/page.tsx`** — ADD BLOCK TO CONVERSATIONS
   - Add BlockButton to conversation header actions
   - Block from message thread

6. **`src/pages/nearby-builders/page.tsx`** — ADD BLOCK TO BUILDER CARDS
   - Add BlockButton to builder card actions
   - Blocked builders hidden from list

### Message Request Gate (Day 9-10)

**New files:**

1. **`src/hooks/useMessageRequests.ts`** — Hook for request management
   - `sendMessageRequest(receiverId, content)`
   - `acceptRequest(requestId)`
   - `rejectRequest(requestId)`
   - `getPendingRequests()`
   - `canMessageUser(userId)` — checks privacy settings + existing connection

2. **`src/pages/messages/components/MessageRequestInbox.tsx`** — Request queue UI
   - List of pending requests with sender avatar, preview, actions
   - Accept / Reject / Block / View Profile buttons
   - Empty state: "No pending message requests"
   - Badge count on Messages nav item

3. **`src/pages/messages/components/MessageRequestModal.tsx`** — Send request flow
   - Triggered when clicking "Message" on a user you can't directly message
   - Shows preview of first message
   - "Send request" / "Cancel" buttons
   - Explains why request is needed

**Files to modify:**

4. **`src/pages/messages/page.tsx`** — ADD REQUEST INBOX
   - Add MessageRequestInbox at top of Messages page
   - Show badge count in page title
   - Filter conversations to exclude blocked users

5. **`src/pages/community/components/UserMiniProfile.tsx`** — ADD REQUEST FLOW
   - If `canMessageUser()` returns false, show MessageRequestModal
   - If true, open direct message thread

---

## Sprint 2: Safety Layer (Weeks 3-4)

### DM Content Scanning (Day 1-3)

**New files:**

1. **`supabase/functions/screen-message/index.ts`** — Edge function
   - Reuses `screenContent()` logic from `contentScreening.ts`
   - Additional checks: phone number + location + "meet up" pattern
   - Returns: `isClean`, `flags`, `confidenceScore`
   - If flagged, inserts into `held_messages` table

2. **`src/lib/messageScreening.ts`** — Client-side wrapper
   - `screenOutgoingMessage(content)` — calls edge function
   - `isMessageHeld(messageId)` — checks status
   - Handles offline queueing

**Files to modify:**

3. **`src/pages/messages/page.tsx`** — ADD SCREENING
   - Before sending message, call `screenOutgoingMessage()`
   - If held, show "Message is being reviewed" toast
   - Don't add to conversation UI until released

4. **`src/lib/contentScreening.ts`** — EXTEND PATTERNS
   - Add "meet up" + phone number + location pattern
   - Add aggressive solicitation patterns
   - Add impersonation attempt patterns

### Pattern Detection (Day 4-6)

**New files:**

1. **`supabase/functions/detect-patterns/index.ts`** — Edge function
   - Runs every 15 minutes via cron trigger
   - Queries for suspicious patterns:
     - 5+ messages in 10 mins to 3+ users with 0% reply rate
     - New account (0 reputation) messages 10+ users immediately
     - 5+ users block same person in 24h
     - Display name 80%+ similar to high-reputation user
   - Inserts alerts into new `safety_alerts` table (or uses existing moderation infrastructure)
   - Auto-mutes or rate-limits flagged users

2. **`src/hooks/useSafetyAlerts.ts`** — Hook for moderators
   - `getSafetyAlerts()` — fetches pattern alerts
   - `dismissAlert(alertId)`
   - `takeAction(alertId, action)` — suspend/mute/ban/investigate

### Safety Mode (Day 7-8)

**New files:**

1. **`src/components/feature/SafetyModeToggle.tsx`** — One-click safety button
   - Props: `variant` (dropdown/button/icon)
   - States: Inactive / Activating / Active (with 24h cooldown)
   - Shows confirmation modal before activation
   - Shows countdown when in cooldown

2. **`src/hooks/useSafetyMode.ts`** — Hook for safety mode state
   - `activateSafetyMode()` — sets all privacy to max, reports recent interactions
   - `deactivateSafetyMode()` — only works after 24h cooldown
   - `isSafetyModeActive()`
   - `getCooldownRemaining()`
   - Reads/writes `user_privacy_settings.safety_mode_active`

**Files to modify:**

3. **`src/components/feature/UserMenuDashboard.tsx`** — ADD SAFETY MODE
   - Add SafetyModeToggle to user menu dropdown
   - Position near Sign Out (but visually distinct — red/orange)
   - Show "Safety Mode Active" badge when active

4. **`src/pages/profile/page.tsx`** — ADD SAFETY MODE STATUS
   - Show banner when safety mode is active
   - "Your profile is in Safety Mode. New messages and follows are blocked."
   - Quick deactivate button (with cooldown warning)

### Report User (Day 9-10)

**New files:**

1. **`src/components/feature/ReportUserModal.tsx`** — Report flow
   - Props: `reportedUserId`, `reportedUserName`
   - Reason selection: Harassment, Impersonation, Inappropriate content, Scam/spam, Other
   - Details textarea
   - Submit → creates `user_reports` row
   - Confirmation with case ID

**Files to modify:**

2. **`src/pages/community/components/UserMiniProfile.tsx`** — ADD REPORT
   - Add "Report user" option to dropdown
   - Opens ReportUserModal

3. **`src/pages/messages/page.tsx`** — ADD REPORT
   - Add "Report user" to conversation menu
   - Opens ReportUserModal with context

---

## Sprint 3: Trust & Verification (Weeks 5-6)

### Connection System (Day 1-4)

**New files:**

1. **`src/hooks/useConnections.ts`** — Hook for follow/connection management
   - `followUser(userId, type?)` — sends connection request
   - `unfollowUser(userId)`
   - `acceptConnection(requestId)`
   - `rejectConnection(requestId)`
   - `getFollowers()`
   - `getFollowing()`
   - `getBuildBuddies()`
   - `isFollowing(userId)`
   - `isFollowedBy(userId)`
   - Uses `user_connections` table

2. **`src/components/feature/FollowButton.tsx`** — Reusable follow button
   - Props: `targetUserId`, `showCount`
   - States: Follow / Following / Requested
   - Shows follower count when `showCount=true`

3. **`src/pages/profile/components/MyNetworkSection.tsx`** — Profile tab section
   - Shows Build Buddies, Following, Followers in card grid
   - Avatar stacks with "+N more" overflow
   - Click to view full list modal
   - Empty states for each category

4. **`src/pages/profile/components/ConnectionListModal.tsx`** — Full list view
   - Props: `type` (followers/following/build_buddies), `userId`
   - Searchable list with avatars
   - Follow/unfollow/block actions per user
   - Empty state

**Files to modify:**

5. **`src/pages/community/components/UserMiniProfile.tsx`** — ADD FOLLOW
   - Add FollowButton next to Message button
   - Show mutual connections count

6. **`src/pages/profile/page.tsx`** — ADD MY NETWORK
   - Add MyNetworkSection between JourneyTimeline and ProgressNudges
   - Only show if user has connections

### Verification Badges (Day 5-8)

**New files:**

1. **`src/components/feature/VerificationBadge.tsx`** — Badge component
   - Props: `type` (identity/build/installer/event/contributor), `size`
   - Types:
     - "Verified Identity" — checkmark + shield
     - "Verified Build" — wrench + checkmark
     - "Verified Installer" — hard hat + checkmark
     - "Event Attendee" — calendar + checkmark
     - "Top Contributor" — star + trophy
   - Tooltip with verification details
   - Color-coded by type

2. **`src/hooks/useVerification.ts`** — Hook for verification status
   - `getUserVerifications(userId)`
   - `isVerified(userId, type?)`
   - Reads from `profiles` table + new verification fields

3. **`src/pages/profile/components/VerificationPanel.tsx`** — Settings section
   - "Get Verified" flow
   - Identity verification: email confirmation step
   - Build verification: upload photos + component list
   - Installer verification: business license upload
   - Shows current verification status

**Files to modify:**

4. **`src/pages/profile/components/ProfileHeroBanner.tsx`** — ADD BADGES
   - Show verification badges next to tier badge
   - Max 3 visible, "+N more" tooltip

5. **`src/pages/community/components/UserMiniProfile.tsx`** — ADD BADGES
   - Show verification badges in mini profile header
   - Compact mode: just icons with tooltips

6. **`src/pages/community/components/ReputationBadge.tsx`** — ENHANCE
   - Add verification badge integration
   - Verified users get visual priority

### Impersonation Protection (Day 9-10)

**New files:**

1. **`supabase/functions/check-impersonation/index.ts`** — Edge function
   - Triggered on new user registration
   - Compares display_name against high-reputation users (reputation > 500)
   - Uses Levenshtein distance + phonetic matching
   - If 80%+ similar, flag for review + notify verified user
   - Insert into `user_reports` as auto-generated impersonation report

**Files to modify:**

2. **`src/pages/signup/page.tsx`** — ADD NAME CHECK
   - After display name input, call impersonation check
   - Warn user if name is similar to existing user
   - Suggest alternatives

---

## Sprint 4: Moderation Hub (Weeks 7-8)

### New Moderation Tabs (Day 1-4)

**New files:**

1. **`src/pages/moderation/components/SafetyAlertsTab.tsx`** — Safety alerts feed
   - Lists pattern detection alerts
   - Severity badges: Critical (red), Medium (orange), Low (yellow)
   - Evidence panel: "5 users blocked this person in 6 hours"
   - Quick actions: Suspend 24h / Mute 7d / Ban / Dismiss / Investigate
   - Bulk select + bulk actions
   - "Mark as investigated" with notes

2. **`src/pages/moderation/components/UserReportsTab.tsx`** — User report queue
   - Lists `user_reports` rows
   - Filter by status: Pending / Investigating / Resolved / Dismissed
   - Filter by reason: Harassment / Impersonation / etc.
   - Card per report: reporter, reported, reason, details, date
   - Actions: View profile / View messages / Suspend / Ban / Dismiss
   - Moderator notes field

3. **`src/pages/moderation/components/HeldMessagesTab.tsx`** — DM review queue
   - Lists `held_messages` rows
   - Shows original content, hold reason, confidence score
   - Actions: Release / Block sender / Reviewed
   - Filter by status: Held / Released / Blocked
   - Content warning for sensitive material

4. **`src/pages/moderation/components/SafetyModeLogTab.tsx`** — Safety mode activations
   - Lists `safety_mode_log` rows
   - Shows user, activation time, trigger reason
   - Filter by auto-reported vs manual
   - Link to user's recent interactions

**Files to modify:**

5. **`src/pages/moderation/page.tsx`** — ADD NEW TABS
   - Add SafetyAlertsTab, UserReportsTab, HeldMessagesTab, SafetyModeLogTab
   - Reorganize tab order: Queue | Flags | Warnings | Bans | Users | Messages | **Safety Alerts** | **User Reports** | **Held Messages** | **Safety Mode Log**

### Moderator Tools Enhancement (Day 5-6)

**New files:**

1. **`src/pages/moderation/components/QuickActionBar.tsx`** — Action buttons for alerts
   - Suspend 24h / Mute 7d / Ban / Warn / Dismiss
   - All actions log to `community_warning_actions`
   - Confirmation modals for destructive actions

2. **`src/pages/moderation/components/UserContextPanel.tsx`** — User investigation view
   - Shows user's: profile, recent messages, connections, blocks received, reports against them
   - Timeline of activity
   - Pattern summary: "Messaged 15 users, 0 replies, 3 blocks"

**Files to modify:**

3. **`src/pages/moderation/components/ModFlagsTab.tsx`** — ENHANCE
   - Add link to UserContextPanel for flagged user
   - Show pattern summary if available

### Moderator Notifications (Day 7-8)

**New files:**

1. **`supabase/functions/notify-moderator/index.ts`** — Edge function
   - Triggered by new safety alerts (Critical severity)
   - Sends push notification to online moderators
   - Sends email digest for Medium alerts (daily)
   - Uses existing `send-push-notification` infrastructure

**Files to modify:**

2. **`src/components/feature/UnifiedNotificationBell.tsx`** — ADD MOD BADGE
   - Show red badge when new safety alerts arrive
   - Separate count for mod alerts vs user notifications
   - Only show mod badge for moderator/admin roles

### Pattern Detection Edge Function (Day 9-10)

**New file:**

1. **`supabase/functions/detect-patterns/index.ts`** — Complete implementation
   - Cron trigger: every 15 minutes
   - Pattern 1: Mass messaging with no replies
   - Pattern 2: New account spam
   - Pattern 3: Mass blocking
   - Pattern 4: Impersonation names
   - Pattern 5: Held message clusters
   - Auto-actions: Rate limit, mute, flag for review
   - Logs all detections to `safety_alerts` table

---

## Sprint 5: Privacy & Data (Weeks 9-10)

### Privacy Settings Panel (Day 1-3)

**New file:**

1. **`src/pages/profile/components/PrivacySettingsPanel.tsx`** — Granular controls
   - Sections:
     - **Messaging**: Who can message me (dropdown)
     - **Location**: Visibility granularity (dropdown)
     - **Following**: Who can follow me (dropdown)
     - **Profile**: Public / Connections only / Private
     - **Messages**: Auto-delete after N days, read receipts, typing indicators
     - **Keywords**: Blocked words/topics (tag input)
     - **Safety**: Safety Mode status + activate button
     - **Blocked Users**: List with unblock
   - All settings sync to `user_privacy_settings` table
   - Immediate effect — no "save" button needed

**Files to modify:**

2. **`src/pages/profile/page.tsx`** — ADD PRIVACY SECTION
   - Add PrivacySettingsPanel to Settings tab
   - Position between Login Methods and Notifications

### Data Export (Day 4-5)

**New files:**

1. **`supabase/functions/export-user-data/index.ts`** — Edge function
   - Compiles all user data: profile, builds, trips, journal, community posts, messages, connections
   - Returns JSON download
   - Respects privacy settings (excludes blocked user data)
   - Rate limited: 1 export per day

2. **`src/pages/profile/components/DataExportPanel.tsx`** — UI for export
   - "Download my data" button
   - Shows what's included: builds (N), trips (N), posts (N), messages (N)
   - Progress indicator for generation
   - Download link when ready
   - "Delete my data" separate button (with confirmation)

### Location Privacy (Day 6-7)

**Files to modify:**

1. **`src/pages/nearby-builders/page.tsx`** — ADD PRIVACY CHECKS
   - Before showing builder, check `who_can_see_location`
   - Respect location granularity: exact / region / state / hidden
   - If hidden, don't show in list at all
   - If region only, show "Victoria, AU" not "Melbourne"

2. **`src/pages/profile/components/ProfileHeroBanner.tsx`** — ADD LOCATION PRECISION
   - Show location precision indicator
   - "Location: Victoria, AU (approximate)" instead of exact

### Message Retention (Day 8-10)

**New file:**

1. **`supabase/functions/cleanup-messages/index.ts`** — Cron job
   - Runs daily
   - Deletes messages older than user's `auto_delete_messages_days` setting
   - Respects Safety Mode logs (don't delete if under investigation)
   - Logs deletion counts

**Files to modify:**

2. **`src/pages/messages/page.tsx`** — ADD RETENTION UI
   - Show "Messages auto-delete after 30 days" indicator
   - Visual distinction for messages nearing deletion

---

## Sprint 6: Polish & Compliance (Weeks 11-12)

### Accessibility (Day 1-3)

**Files to modify across all new components:**

1. **All modals** — Add focus trap, escape to close, aria-labels
2. **Block/Report buttons** — aria-label: "Block user [name]" not just "Block"
3. **Message Request Inbox** — Keyboard navigation (Tab/Enter/Space/Arrow keys)
4. **Safety Mode toggle** — aria-pressed state, role="switch"
5. **Color contrast** — Verify warning/danger colors meet WCAG AA
6. **Reduced motion** — Respect `prefers-reduced-motion` for all animations

### Mobile Optimization (Day 4-5)

**Files to modify:**

1. **`src/pages/messages/components/MessageRequestInbox.tsx`** — SWIPE ACTIONS
   - Swipe right to accept
   - Swipe left to reject/block
   - Touch-optimized buttons

2. **`src/components/feature/SafetyModeToggle.tsx`** — MOBILE ACCESS
   - Add to mobile nav drawer
   - One-tap activation
   - Prominent placement during harassment

3. **`src/components/feature/BlockButton.tsx`** — MOBILE ACTIONS
   - Long-press on avatar to block
   - Swipe to block in lists

### Terms & Guidelines (Day 6-7)

**New files:**

1. **`src/pages/community/components/CommunityGuidelinesModal.tsx`** — Enhanced guidelines
   - Harassment policy with examples
   - Impersonation policy
   - Doxxing policy
   - Reporting process
   - Consequences table
   - Must accept before posting (if not already accepted)

**Files to modify:**

2. **`src/pages/privacy/page.tsx`** — ENHANCE
   - Add data retention section
   - Add breach notification process
   - Add Australian Privacy Principles compliance
   - Add children's safety section

3. **`src/pages/terms/page.tsx`** — ENHANCE
   - Add community conduct section
   - Add impersonation prohibition
   - Add reporting and appeals process

### Incident Response (Day 8-9)

**New files:**

1. **`src/pages/admin/components/IncidentLogTab.tsx`** — Admin view
   - Lists all safety incidents
   - Filter by severity, status, date
   - Resolution tracking
   - Post-incident review notes

2. **`src/lib/incidentResponse.ts`** — Client utilities
   - `escalateIncident(level, data)`
   - `logIncident(type, data)`
   - `getIncidentResponsePlan()`

### Appeals & Transparency (Day 10)

**New files:**

1. **`src/pages/profile/components/AppealsPanel.tsx`** — User appeals
   - Lists warnings, mutes, bans with appeal button
   - Appeal form: explanation + evidence
   - Status tracking: Submitted / Under Review / Granted / Denied
   - Only shows if user has actionable items

2. **`src/pages/admin/components/TransparencyReportTab.tsx`** — Monthly stats
   - Reports filed, actions taken, appeals granted
   - Public-facing (anonymized)
   - Auto-generated monthly

---

## File Inventory

### New Files to Create (≈45 files)

**Database:**
- `supabase/migrations/20260427_safety_schema.sql`

**Hooks:**
- `src/hooks/useBlocks.ts`
- `src/hooks/useMessageRequests.ts`
- `src/hooks/useConnections.ts`
- `src/hooks/useSafetyMode.ts`
- `src/hooks/useVerification.ts`
- `src/hooks/useSafetyAlerts.ts`
- `src/hooks/usePrivacySettings.ts`

**Components (Feature-level):**
- `src/components/feature/BlockButton.tsx`
- `src/components/feature/FollowButton.tsx`
- `src/components/feature/ReportUserModal.tsx`
- `src/components/feature/SafetyModeToggle.tsx`
- `src/components/feature/VerificationBadge.tsx`
- `src/components/feature/MessageRequestModal.tsx`

**Components (Profile):**
- `src/pages/profile/components/BlockedUsersList.tsx`
- `src/pages/profile/components/PrivacySettingsPanel.tsx`
- `src/pages/profile/components/DataExportPanel.tsx`
- `src/pages/profile/components/MyNetworkSection.tsx`
- `src/pages/profile/components/ConnectionListModal.tsx`
- `src/pages/profile/components/VerificationPanel.tsx`
- `src/pages/profile/components/AppealsPanel.tsx`

**Components (Messages):**
- `src/pages/messages/components/MessageRequestInbox.tsx`

**Components (Moderation):**
- `src/pages/moderation/components/SafetyAlertsTab.tsx`
- `src/pages/moderation/components/UserReportsTab.tsx`
- `src/pages/moderation/components/HeldMessagesTab.tsx`
- `src/pages/moderation/components/SafetyModeLogTab.tsx`
- `src/pages/moderation/components/QuickActionBar.tsx`
- `src/pages/moderation/components/UserContextPanel.tsx`

**Components (Admin):**
- `src/pages/admin/components/IncidentLogTab.tsx`
- `src/pages/admin/components/TransparencyReportTab.tsx`

**Edge Functions:**
- `supabase/functions/screen-message/index.ts`
- `supabase/functions/detect-patterns/index.ts`
- `supabase/functions/check-impersonation/index.ts`
- `supabase/functions/export-user-data/index.ts`
- `supabase/functions/cleanup-messages/index.ts`
- `supabase/functions/notify-moderator/index.ts`

**Lib:**
- `src/lib/messageScreening.ts`
- `src/lib/incidentResponse.ts`

### Files to Modify (≈25 files)

**Profile:**
- `src/pages/profile/page.tsx` — Restructure tabs
- `src/pages/profile/components/AccountSettings.tsx` — Complete rewrite
- `src/pages/profile/components/ProfileSettingsPanel.tsx` — Move to Settings tab
- `src/pages/profile/components/CustomersTab.tsx` — Light theme fix
- `src/pages/profile/components/ProfileCompletenessBar.tsx` — Fix actions
- `src/pages/profile/components/ProfileHeroBanner.tsx` — Add badges
- `src/pages/profile/components/JourneyTimeline.tsx` — Add CTAs

**Community:**
- `src/pages/community/components/UserMiniProfile.tsx` — Add Block, Follow, Report
- `src/pages/community/components/ReputationBadge.tsx` — Add verification

**Messages:**
- `src/pages/messages/page.tsx` — Add request gate, screening, block

**Nearby Builders:**
- `src/pages/nearby-builders/page.tsx` — Add privacy checks, block

**Moderation:**
- `src/pages/moderation/page.tsx` — Add new tabs
- `src/pages/moderation/components/ModFlagsTab.tsx` — Enhance

**Navigation:**
- `src/components/feature/UserMenuDashboard.tsx` — Add Safety Mode
- `src/components/feature/UnifiedNotificationBell.tsx` — Add mod badge

**Auth:**
- `src/pages/signup/page.tsx` — Add impersonation check

**Content:**
- `src/lib/contentScreening.ts` — Extend patterns
- `src/pages/privacy/page.tsx` — Enhance
- `src/pages/terms/page.tsx` — Enhance

**Router:**
- `src/router/config.tsx` — Add any new routes if needed

---

## Testing Plan

### Unit Tests (Critical Paths)

1. **Block system**: Block → verify can't message → unblock → verify can message
2. **Message requests**: Send request → accept → verify conversation created → reject → verify no conversation
3. **Privacy settings**: Change "who can message me" → verify different users can/can't message
4. **Safety mode**: Activate → verify profile private + messages blocked → cooldown → verify can't deactivate early
5. **Content screening**: Send flagged message → verify held → release → verify delivered
6. **Pattern detection**: Simulate mass messaging → verify alert created → verify auto-mute

### Integration Tests

1. **End-to-end harassment scenario**: User A harasses User B → B blocks A → B reports A → mod sees alert → mod suspends A → A appeals → mod reviews appeal
2. **Impersonation scenario**: New user creates similar name → system flags → verified user notified → mod reviews → name forced change or ban
3. **Safety mode scenario**: User activates safety mode → all privacy maxed → recent interactions auto-reported → 24h cooldown → deactivate

### Load Tests

1. **Block list performance**: User with 1000+ blocked users — profile load time < 500ms
2. **Message request queue**: 100+ pending requests — inbox render time < 1s
3. **Pattern detection**: 10,000 users — detection job completes in < 5 minutes

---

## Rollout Plan

### Phase 1: Internal Testing (1 week)
- Deploy to staging
- Internal team tests all flows
- Fix critical bugs

### Phase 2: Moderator Training (3 days)
- Train moderators on new hub features
- Practice with test scenarios
- Document decision trees

### Phase 3: Soft Launch (1 week)
- Enable for 10% of users
- Monitor error rates
- Collect feedback

### Phase 4: Full Launch (1 day)
- Enable for all users
- Announce in changelog
- Update community guidelines

### Phase 5: Monitoring (ongoing)
- Track safety metrics weekly
- Review pattern detection accuracy
- Adjust thresholds based on false positive rate

---

## Success Metrics

| Metric | Baseline | Target | Measurement |
|--------|----------|--------|-------------|
| Safety score (internal) | 43% | 93% | Checklist completion |
| User reports filed | 0/week | <5/week | `user_reports` table |
| Reports resolved < 24h | N/A | >80% | `resolved_at - created_at` |
| False positive rate (patterns) | N/A | <10% | Manual review of alerts |
| Safety mode activations | 0/week | <2/week | `safety_mode_log` |
| Block rate | N/A | <1% of users | `user_blocks` / total users |
| Message request acceptance | N/A | >60% | `accepted / total requests` |
| Data exports requested | 0/week | <5/week | Edge function logs |
| Appeals granted | N/A | >20% | `appeals` table |
| Moderator alert response | N/A | <4 hours | `safety_alerts` resolution time |

---

## Risk Mitigation

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| False positives in pattern detection | High | Medium | Start with conservative thresholds, manual review required |
| Users confused by message requests | Medium | Medium | Clear onboarding, tooltips, "Why am I seeing this?" |
| Privacy settings too complex | Medium | Medium | Sensible defaults, progressive disclosure, presets |
| Performance impact of block checks | Medium | High | Indexes, caching, batch queries |
| Moderator burnout | Medium | High | AI-assisted triage, clear escalation paths, mental health resources |
| Legal challenge to content removal | Low | High | Clear terms, appeals process, documentation |
| Data export abuse | Low | Medium | Rate limiting, audit logging, size limits |

---

## Dependencies

- **Supabase**: New tables, RLS policies, edge functions
- **Stripe**: No changes needed
- **Shopify**: Not applicable
- **Claude AI**: Pattern detection, content screening enhancement
- **Push notifications**: Existing infrastructure (`send-push-notification`)
- **Email**: Existing infrastructure for notifications

---

## Notes

- All new tables use `auth.users(id)` foreign keys for referential integrity
- All RLS policies enforce least-privilege access
- Edge functions use existing Claude integration patterns
- Mobile-first design for all new components
- Accessibility audit required before each sprint completion
- Documentation updates: community guidelines, privacy policy, terms of service

---

*This plan is a living document. Update as sprints progress.*