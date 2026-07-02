/**
 * AmbientCommunityPulse — Subtle, ambient community presence
 *
 * Not a notification. Not a banner. A living pulse that shows
 * community activity without demanding attention.
 *
 * Embodies the "Connector" persona — makes community feel
 * like it's always humming in the background.
 */

import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import { usePalette } from "@/hooks/usePalette";

interface PulseData {
  onlineBuilders: number;
  recentQuestions: number;
  newBuildsThisWeek: number;
  nearbyBuilders: number;
  activeDiscussions: number;
}

export default function AmbientCommunityPulse() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const palette = usePalette();
  const [pulse, setPulse] = useState<PulseData | null>(null);
  const [loading, setLoading] = useState(true);
  const [isHovered, setIsHovered] = useState(false);

  const fetchPulse = useCallback(async () => {
    if (!user) { setLoading(false); return; }

    try {
      // Online builders (active in last 15 min)
      const fifteenMinAgo = new Date(Date.now() - 15 * 60000).toISOString();
      const { count: onlineCount } = await supabase
        .from("chat_presence")
        .select("user_id", { count: "exact", head: true })
        .gte("last_seen", fifteenMinAgo);

      // Recent questions (last 24h)
      const dayAgo = new Date(Date.now() - 86400000).toISOString();
      const { count: questionsCount } = await supabase
        .from("community_questions")
        .select("id", { count: "exact", head: true })
        .gte("created_at", dayAgo);

      // New builds this week
      const weekAgo = new Date(Date.now() - 7 * 86400000).toISOString();
      const { count: buildsCount } = await supabase
        .from("saved_systems")
        .select("id", { count: "exact", head: true })
        .gte("created_at", weekAgo)
        .is("deleted_at", null);

      // Active discussions (questions with answers in last 24h)
      const { count: discussionsCount } = await supabase
        .from("community_answers")
        .select("question_id", { count: "exact", head: true })
        .gte("created_at", dayAgo);

      setPulse({
        onlineBuilders: onlineCount ?? 0,
        recentQuestions: questionsCount ?? 0,
        newBuildsThisWeek: buildsCount ?? 0,
        nearbyBuilders: 0, // Would need geolocation
        activeDiscussions: discussionsCount ?? 0,
      });
    } catch {
      // Silent fail — this is ambient, not critical
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchPulse();
    // Refresh every 2 minutes
    const interval = setInterval(fetchPulse, 120000);
    return () => clearInterval(interval);
  }, [fetchPulse]);

  if (!user || loading || !pulse) return null;

  const totalActivity = pulse.onlineBuilders + pulse.recentQuestions + pulse.newBuildsThisWeek + pulse.activeDiscussions;
  if (totalActivity === 0) return null;

  return (
    <div
      className="relative"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Collapsed state — subtle pulse */}
      <button
        onClick={() => navigate("/community-hub")}
        className="flex items-center gap-2 px-3 py-2 rounded-xl border cursor-pointer transition-all"
        style={{
          background: isHovered ? `${palette.connect}10` : "rgba(255,255,255,0.6)",
          borderColor: isHovered ? `${palette.connect}30` : "var(--color-border-light)",
        }}
      >
        {/* Animated dot */}
        <div className="relative w-2 h-2">
          <div
            className="absolute inset-0 rounded-full animate-ping"
            style={{ background: palette.connect, opacity: 0.4 }}
          />
          <div
            className="relative w-2 h-2 rounded-full"
            style={{ background: palette.connect }}
          />
        </div>
        <span className="text-[10px] font-semibold" style={{ color: palette.connect }}>
          {pulse.onlineBuilders > 0 && `${pulse.onlineBuilders} online`}
          {pulse.onlineBuilders > 0 && pulse.recentQuestions > 0 && " · "}
          {pulse.recentQuestions > 0 && `${pulse.recentQuestions} new today`}
        </span>
      </button>

      {/* Expanded on hover */}
      {isHovered && (
        <div
          className="absolute top-full left-0 mt-2 z-50 w-56 rounded-xl border shadow-lg overflow-hidden"
          style={{
            background: "#fff",
            borderColor: "var(--color-border-light)",
            animation: "fadeSlideIn 0.2s ease-out",
          }}
        >
          <div className="p-3 space-y-2">
            <p className="text-[9px] font-black uppercase tracking-widest" style={{ color: "var(--color-ink-faint)" }}>
              Community Pulse
            </p>

            {pulse.onlineBuilders > 0 && (
              <div className="flex items-center gap-2">
                <div className="w-5 h-5 flex items-center justify-center rounded-lg" style={{ background: `${palette.connect}10` }}>
                  <i className="ri-user-line text-[10px]" style={{ color: palette.connect }} />
                </div>
                <div>
                  <p className="text-[11px] font-semibold" style={{ color: "var(--color-ink)" }}>{pulse.onlineBuilders} builder{pulse.onlineBuilders !== 1 ? "s" : ""} online</p>
                  <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>Active in the last 15 minutes</p>
                </div>
              </div>
            )}

            {pulse.recentQuestions > 0 && (
              <div className="flex items-center gap-2">
                <div className="w-5 h-5 flex items-center justify-center rounded-lg" style={{ background: `${palette.learn}10` }}>
                  <i className="ri-question-line text-[10px]" style={{ color: palette.learn }} />
                </div>
                <div>
                  <p className="text-[11px] font-semibold" style={{ color: "var(--color-ink)" }}>{pulse.recentQuestions} new question{pulse.recentQuestions !== 1 ? "s" : ""}</p>
                  <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>In the last 24 hours</p>
                </div>
              </div>
            )}

            {pulse.newBuildsThisWeek > 0 && (
              <div className="flex items-center gap-2">
                <div className="w-5 h-5 flex items-center justify-center rounded-lg" style={{ background: `${palette.build}10` }}>
                  <i className="ri-tools-line text-[10px]" style={{ color: palette.build }} />
                </div>
                <div>
                  <p className="text-[11px] font-semibold" style={{ color: "var(--color-ink)" }}>{pulse.newBuildsThisWeek} new build{pulse.newBuildsThisWeek !== 1 ? "s" : ""} this week</p>
                  <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>Community is growing</p>
                </div>
              </div>
            )}

            {pulse.activeDiscussions > 0 && (
              <div className="flex items-center gap-2">
                <div className="w-5 h-5 flex items-center justify-center rounded-lg" style={{ background: `${palette.premium}10` }}>
                  <i className="ri-chat-3-line text-[10px]" style={{ color: palette.premium }} />
                </div>
                <div>
                  <p className="text-[11px] font-semibold" style={{ color: "var(--color-ink)" }}>{pulse.activeDiscussions} active discussion{pulse.activeDiscussions !== 1 ? "s" : ""}</p>
                  <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>Getting answers right now</p>
                </div>
              </div>
            )}

            <button
              onClick={() => navigate("/community-hub")}
              className="w-full mt-1 py-1.5 rounded-lg text-[10px] font-bold text-center cursor-pointer transition-all"
              style={{ background: `${palette.connect}10`, color: palette.connect }}
            >
              Join the community →
            </button>
          </div>
        </div>
      )}
    </div>
  );
}