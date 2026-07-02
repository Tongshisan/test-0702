-- Safety & Trust Architecture Schema
-- DIY Off-Grid Advisor — Sprint 1: Foundation
-- Created: 2026-04-27

-- 1. user_blocks — Block relationships between users
CREATE TABLE IF NOT EXISTS user_blocks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  blocker_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  blocked_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  reason TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(blocker_id, blocked_id)
);

-- 2. user_connections — Follow/connection relationships
CREATE TABLE IF NOT EXISTS user_connections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  follower_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  following_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted')),
  connection_type TEXT DEFAULT 'following' CHECK (connection_type IN ('following', 'build_buddy', 'mentor', 'event_met')),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(follower_id, following_id)
);

-- 3. message_requests — DM request queue
CREATE TABLE IF NOT EXISTS message_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  receiver_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  content_preview TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected')),
  created_at TIMESTAMPTZ DEFAULT now(),
  responded_at TIMESTAMPTZ,
  UNIQUE(sender_id, receiver_id)
);

-- 4. user_privacy_settings — Granular privacy controls
CREATE TABLE IF NOT EXISTS user_privacy_settings (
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

-- 5. user_reports — User-to-user reports
CREATE TABLE IF NOT EXISTS user_reports (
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

-- 6. connection_audit_log — Immutable audit trail
CREATE TABLE IF NOT EXISTS connection_audit_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  action TEXT NOT NULL CHECK (action IN ('block', 'unblock', 'follow', 'unfollow', 'accept_request', 'reject_request', 'report')),
  target_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 7. held_messages — Flagged DM review queue
CREATE TABLE IF NOT EXISTS held_messages (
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

-- 8. safety_mode_log — Safety mode activation tracking
CREATE TABLE IF NOT EXISTS safety_mode_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  activated_at TIMESTAMPTZ DEFAULT now(),
  deactivated_at TIMESTAMPTZ,
  trigger_reason TEXT,
  auto_reported BOOLEAN DEFAULT false
);

-- Enable RLS on all tables
ALTER TABLE user_blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_connections ENABLE ROW LEVEL SECURITY;
ALTER TABLE message_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_privacy_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE connection_audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE held_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE safety_mode_log ENABLE ROW LEVEL SECURITY;

-- RLS: user_blocks — users manage their own blocks
CREATE POLICY "Users can manage their own blocks" ON user_blocks
  FOR ALL USING (blocker_id = auth.uid());

-- RLS: user_connections — users see their own connections
CREATE POLICY "Users can see their connections" ON user_connections
  FOR SELECT USING (follower_id = auth.uid() OR following_id = auth.uid());
CREATE POLICY "Users can create connection requests" ON user_connections
  FOR INSERT WITH CHECK (follower_id = auth.uid());
CREATE POLICY "Users can update their own requests" ON user_connections
  FOR UPDATE USING (follower_id = auth.uid() OR following_id = auth.uid());

-- RLS: message_requests — users see their own requests
CREATE POLICY "Users can see their message requests" ON message_requests
  FOR ALL USING (sender_id = auth.uid() OR receiver_id = auth.uid());

-- RLS: user_privacy_settings — users manage their own
CREATE POLICY "Users manage own privacy settings" ON user_privacy_settings
  FOR ALL USING (user_id = auth.uid());

-- RLS: user_reports — reporters see their own, mods see all
CREATE POLICY "Reporters can see their reports" ON user_reports
  FOR SELECT USING (reporter_id = auth.uid());
CREATE POLICY "Moderators can see all reports" ON user_reports
  FOR SELECT USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('moderator', 'admin')));

-- RLS: connection_audit_log — users see their own, mods see all
CREATE POLICY "Users can see their audit log" ON connection_audit_log
  FOR SELECT USING (user_id = auth.uid());
CREATE POLICY "Moderators can see all audit logs" ON connection_audit_log
  FOR SELECT USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('moderator', 'admin')));

-- RLS: held_messages — sender/receiver see, mods review
CREATE POLICY "Users can see their held messages" ON held_messages
  FOR SELECT USING (sender_id = auth.uid() OR receiver_id = auth.uid());
CREATE POLICY "Moderators can review held messages" ON held_messages
  FOR ALL USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('moderator', 'admin')));

-- RLS: safety_mode_log — user sees their own, mods see all
CREATE POLICY "Users can see their safety mode log" ON safety_mode_log
  FOR SELECT USING (user_id = auth.uid());
CREATE POLICY "Moderators can see all safety mode logs" ON safety_mode_log
  FOR SELECT USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('moderator', 'admin')));

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_user_blocks_blocker ON user_blocks(blocker_id);
CREATE INDEX IF NOT EXISTS idx_user_blocks_blocked ON user_blocks(blocked_id);
CREATE INDEX IF NOT EXISTS idx_connections_follower ON user_connections(follower_id);
CREATE INDEX IF NOT EXISTS idx_connections_following ON user_connections(following_id);
CREATE INDEX IF NOT EXISTS idx_message_requests_receiver ON message_requests(receiver_id, status);
CREATE INDEX IF NOT EXISTS idx_message_requests_sender ON message_requests(sender_id);
CREATE INDEX IF NOT EXISTS idx_user_reports_reported ON user_reports(reported_id, status);
CREATE INDEX IF NOT EXISTS idx_held_messages_receiver ON held_messages(receiver_id, status);
CREATE INDEX IF NOT EXISTS idx_held_messages_status ON held_messages(status);
CREATE INDEX IF NOT EXISTS idx_audit_log_user ON connection_audit_log(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_safety_mode_user ON safety_mode_log(user_id, activated_at DESC);