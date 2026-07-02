/**
 * StreakTracker — M1: Daily Check-In Streak System
 *
 * Tracks daily check-ins with fire animation, milestones, recovery,
 * weekend mode, and shareable streak cards.
 */

import { useState, useEffect, useCallback, useRef } from "react";
import { useAuth } from "@/contexts/AuthContext";
import {
  loadStreakData,
  saveStreakData,
  type StreakData,
} from "@/lib/streakData";

const MILESTONES = [7, 30, 60, 90, 180, 365];

function getToday(): string {
  return new Date().toDateString();
}

function getYesterday(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return d.toDateString();
}

function isSameDay(a: string, b: string): boolean {
  return a === b;
}

// ── Fire Animation Canvas ─────────────────────────────────────────────────────
function FireCanvas({ intensity }: { intensity: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    canvas.width = 80;
    canvas.height = 100;

    const particles: { x: number; y: number; vx: number; vy: number; life: number; maxLife: number; size: number; color: string }[] = [];
    const colors = ["var(--color-warning)", "var(--color-warning)", "var(--color-danger)", "var(--color-secondary)"];

    let animId: number;
    const animate = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Spawn new particles based on intensity
      const spawnCount = Math.max(1, Math.floor(intensity * 0.3));
      for (let i = 0; i < spawnCount; i++) {
        if (Math.random() > 0.7) {
          particles.push({
            x: 40 + (Math.random() - 0.5) * 20 * intensity * 0.1,
            y: 90,
            vx: (Math.random() - 0.5) * 0.5,
            vy: -1 - Math.random() * 2 * (intensity * 0.05),
            life: 0,
            maxLife: 30 + Math.random() * 20,
            size: 2 + Math.random() * 3 * (intensity * 0.05),
            color: colors[Math.floor(Math.random() * colors.length)],
          });
        }
      }

      // Update and draw particles
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.life++;
        p.vx += (Math.random() - 0.5) * 0.1;

        const alpha = 1 - p.life / p.maxLife;
        if (alpha <= 0 || p.y < 0) {
          particles.splice(i, 1);
          continue;
        }

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * alpha, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.globalAlpha = alpha;
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      animId = requestAnimationFrame(animate);
    };

    animId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(animId);
  }, [intensity]);

  return (
    <canvas
      ref={canvasRef}
      className="w-16 h-20"
      style={{ imageRendering: "auto" }}
    />
  );
}

// ── Streak Share Card ───────────────────────────────────────────────────────
function StreakShareCard({ streak, onClose }: { streak: number; onClose: () => void }) {
  const cardRef = useRef<HTMLDivElement>(null);

  const handleShare = useCallback(() => {
    const text = streak >= 30
      ? `🔥 ${streak}-day streak on my off-grid build! Tracking daily with DIY Off-Grid Advisor.`
      : `🔥 ${streak}-day check-in streak on my van build. Building better habits every day.`;
    if (navigator.share) {
      navigator.share({ title: "My Build Streak", text });
    } else {
      navigator.clipboard.writeText(text);
    }
  }, [streak]);

  return (
    <div className="fixed inset-0 z-[600] flex items-center justify-center p-4" style={{ background: "color-mix(in srgb, #000 60%, transparent)" }} onClick={onClose}>
      <div ref={cardRef} className="rounded-2xl p-6 max-w-sm w-full" style={{ background: "var(--color-card)", border: "1px solid var(--color-border-light)" }} onClick={(e) => e.stopPropagation()}>
        <div className="text-center mb-4">
          <div className="w-16 h-16 mx-auto mb-3 flex items-center justify-center rounded-full" style={{ background: "color-mix(in srgb, var(--color-warning) 10%, transparent)", border: "2px solid color-mix(in srgb, var(--color-warning) 30%, transparent)" }}>
            <i className="ri-fire-line text-3xl" style={{ color: "var(--color-warning)" }} />
          </div>
          <h3 className="text-xl font-black" style={{ color: "var(--color-ink)" }}>🔥 {streak}-Day Streak!</h3>
          <p className="text-sm mt-1" style={{ color: "var(--color-ink-muted)" }}>You've checked in {streak} days in a row. Keep it going!</p>
        </div>
        <button
          onClick={handleShare}
          className="w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap mb-2"
          style={{ background: "var(--color-warning)" }}
        >
          <i className="ri-share-line" /> Share my streak
        </button>
        <button
          onClick={onClose}
          className="w-full py-2.5 rounded-xl text-xs font-semibold cursor-pointer"
          style={{ color: "var(--color-ink-faint)" }}
        >
          Close
        </button>
      </div>
    </div>
  );
}

// ── Main Streak Tracker Component ───────────────────────────────────────────
interface Props {
  compact?: boolean;
  onCheckIn?: () => void;
}

export default function StreakTracker({ compact = false, onCheckIn }: Props) {
  const { user } = useAuth();
  const [streak, setStreak] = useState<StreakData>({
    currentStreak: 0,
    longestStreak: 0,
    lastCheckIn: null,
    weekendModeUntil: null,
    recoveryAvailableUntil: null,
    totalCheckIns: 0,
  });
  const [showShare, setShowShare] = useState(false);
  const [justMilestone, setJustMilestone] = useState<number | null>(null);
  const [weekendMode, setWeekendMode] = useState(false);
  const [loaded, setLoaded] = useState(false);

  // Load streak data on mount (cloud first, local fallback)
  useEffect(() => {
    loadStreakData(user?.id ?? null).then((data) => {
      setStreak(data);
      setLoaded(true);
    });
  }, [user?.id]);

  const today = getToday();
  const checkedInToday = streak.lastCheckIn === today;
  const canCheckIn = !checkedInToday;

  // Check for milestone
  useEffect(() => {
    if (MILESTONES.includes(streak.currentStreak) && !checkedInToday) {
      // Will trigger on next check-in
    }
  }, [streak.currentStreak, checkedInToday]);

  const handleCheckIn = useCallback(async () => {
    if (!canCheckIn) return;

    const data = { ...streak };
    const yesterday = getYesterday();

    if (data.lastCheckIn === yesterday || data.lastCheckIn === today) {
      // Continuing streak
      if (data.lastCheckIn !== today) {
        data.currentStreak++;
      }
    } else {
      // Streak broken, start new
      data.currentStreak = 1;
    }

    data.lastCheckIn = today;
    data.totalCheckIns++;
    if (data.currentStreak > data.longestStreak) {
      data.longestStreak = data.currentStreak;
    }

    // Check milestone
    if (MILESTONES.includes(data.currentStreak)) {
      setJustMilestone(data.currentStreak);
      setTimeout(() => setJustMilestone(null), 4000);
    }

    await saveStreakData(user?.id ?? null, data);
    setStreak(data);
    onCheckIn?.();
  }, [canCheckIn, streak, user?.id, onCheckIn]);

  const handleWeekendMode = useCallback(async () => {
    const data = { ...streak };
    const d = new Date();
    d.setDate(d.getDate() + 2);
    data.weekendModeUntil = d.toDateString();
    data.recoveryAvailableUntil = null;
    await saveStreakData(user?.id ?? null, data);
    setStreak(data);
    setWeekendMode(false);
  }, [streak, user?.id]);

  const handleRecovery = useCallback(async () => {
    const data = { ...streak };
    data.recoveryAvailableUntil = null;
    data.lastCheckIn = today;
    await saveStreakData(user?.id ?? null, data);
    setStreak(data);
  }, [streak, user?.id]);

  // Recovery available if they missed yesterday and haven't used recovery
  const recoveryAvailable = streak.recoveryAvailableUntil && new Date(streak.recoveryAvailableUntil) > new Date();

  if (!loaded) {
    return (
      <div className="flex items-center justify-center p-4">
        <i className="ri-loader-4-line animate-spin text-sm" style={{ color: "var(--color-warning)" }} />
      </div>
    );
  }

  if (compact) {
    return (
      <div className="flex items-center gap-2">
        <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: "color-mix(in srgb, var(--color-warning) 10%, transparent)" }}>
          <i className="ri-fire-line text-sm" style={{ color: "var(--color-warning)" }} />
        </div>
        <div>
          <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>
            {streak.currentStreak > 0 ? `${streak.currentStreak}-day streak` : "Start streak"}
          </p>
          {canCheckIn && (
            <button
              onClick={handleCheckIn}
              className="text-[9px] font-bold cursor-pointer"
              style={{ color: "var(--color-warning)" }}
            >
              Check in now
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border p-5" style={{ background: "var(--color-card)", borderColor: "var(--color-border-light)" }}>
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 flex items-center justify-center rounded-xl" style={{ background: "color-mix(in srgb, var(--color-warning) 10%, transparent)" }}>
            <i className="ri-fire-line text-lg" style={{ color: "var(--color-warning)" }} />
          </div>
          <div>
            <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Daily Streak</p>
            <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
              {streak.currentStreak > 0
                ? `${streak.currentStreak} days in a row`
                : "Check in daily to build your streak"}
            </p>
          </div>
        </div>
        {streak.currentStreak > 0 && (
          <button
            onClick={() => setShowShare(true)}
            className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer transition-colors"
            style={{ background: "color-mix(in srgb, var(--color-warning) 10%, transparent)" }}
            title="Share streak"
          >
            <i className="ri-share-line text-xs" style={{ color: "var(--color-warning)" }} />
          </button>
        )}
      </div>

      {/* Fire animation + streak number */}
      <div className="flex items-center justify-center gap-4 mb-4">
        <FireCanvas intensity={streak.currentStreak} />
        <div className="text-center">
          <p className="text-4xl font-black" style={{ color: "var(--color-warning)" }}>
            {streak.currentStreak}
          </p>
          <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>
            day{streak.currentStreak !== 1 ? "s" : ""}
          </p>
        </div>
      </div>

      {/* Check-in button */}
      {canCheckIn ? (
        <button
          onClick={handleCheckIn}
          className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap mb-2"
          style={{ background: "var(--color-warning)" }}
        >
          <i className="ri-check-line" /> Check in today
        </button>
      ) : (
        <div
          className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold mb-2"
          style={{ background: "color-mix(in srgb, var(--color-success) 10%, transparent)", color: "var(--color-success)" }}
        >
          <i className="ri-check-double-line" /> Checked in today
        </div>
      )}

      {/* Recovery / Weekend mode */}
      {recoveryAvailable && !checkedInToday && (
        <button
          onClick={handleRecovery}
          className="w-full flex items-center justify-center gap-2 py-2 rounded-xl text-[10px] font-bold cursor-pointer whitespace-nowrap mb-2"
          style={{ background: "color-mix(in srgb, var(--color-info) 10%, transparent)", color: "var(--color-info)", border: "1px solid color-mix(in srgb, var(--color-info) 20%, transparent)" }}
        >
          <i className="ri-time-line" /> Recover yesterday's streak
        </button>
      )}

      {!checkedInToday && !recoveryAvailable && streak.currentStreak > 0 && (
        <button
          onClick={() => setWeekendMode(true)}
          className="w-full flex items-center justify-center gap-2 py-2 rounded-xl text-[10px] font-bold cursor-pointer whitespace-nowrap"
          style={{ background: "color-mix(in srgb, var(--color-accent) 10%, transparent)", color: "var(--color-accent)", border: "1px solid color-mix(in srgb, var(--color-accent) 20%, transparent)" }}
        >
          <i className="ri-moon-line" /> Weekend mode (pause 2 days)
        </button>
      )}

      {weekendMode && (
        <div className="mt-2 p-3 rounded-xl" style={{ background: "color-mix(in srgb, var(--color-accent) 6%, transparent)", border: "1px solid color-mix(in srgb, var(--color-accent) 15%, transparent)" }}>
          <p className="text-[10px] mb-2" style={{ color: "var(--color-ink-muted)" }}>
            Going off-grid? Weekend mode pauses your streak for 2 days without breaking it.
          </p>
          <div className="flex gap-2">
            <button
              onClick={handleWeekendMode}
              className="flex-1 py-1.5 rounded-lg text-[10px] font-bold text-white cursor-pointer"
              style={{ background: "var(--color-community)" }}
            >
              Activate
            </button>
            <button
              onClick={() => setWeekendMode(false)}
              className="flex-1 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer"
              style={{ border: "1px solid var(--color-border-light)", color: "var(--color-ink-faint)" }}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Milestones */}
      <div className="mt-4 pt-3" style={{ borderTop: "1px solid var(--color-border-light)" }}>
        <p className="text-[9px] font-bold uppercase tracking-widest mb-2" style={{ color: "var(--color-ink-faint)" }}>Milestones</p>
        <div className="flex gap-1.5">
          {MILESTONES.map((m) => (
            <div
              key={m}
              className="flex-1 flex flex-col items-center gap-1"
              title={`${m} days`}
            >
              <div
                className="w-full h-1.5 rounded-full"
                style={{
                  background: streak.currentStreak >= m ? "var(--color-warning)" : "var(--color-border-light)",
                  opacity: streak.currentStreak >= m ? 1 : 0.4,
                }}
              />
              <span className="text-[8px] font-bold" style={{ color: streak.currentStreak >= m ? "var(--color-warning)" : "var(--color-ink-faint)" }}>
                {m}d
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Milestone celebration */}
      {justMilestone && (
        <div className="mt-3 p-3 rounded-xl text-center" style={{ background: "color-mix(in srgb, var(--color-warning) 8%, transparent)", border: "1px solid color-mix(in srgb, var(--color-warning) 20%, transparent)", animation: "milestonePop 0.5s ease-out" }}>
          <p className="text-sm font-black" style={{ color: "var(--color-warning)" }}>
            🔥 {justMilestone} Day Milestone!
          </p>
          <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>You're building serious habits. Keep it up!</p>
        </div>
      )}

      {showShare && <StreakShareCard streak={streak.currentStreak} onClose={() => setShowShare(false)} />}

      <style>{`
        @keyframes milestonePop {
          0% { transform: scale(0.9); opacity: 0; }
          50% { transform: scale(1.02); }
          100% { transform: scale(1); opacity: 1; }
        }
      `}</style>
    </div>
  );
}

// ── Hook for other components to trigger check-in ───────────────────────────
export function useStreak() {
  const { user } = useAuth();
  const [streak, setStreak] = useState<StreakData>({
    currentStreak: 0,
    longestStreak: 0,
    lastCheckIn: null,
    weekendModeUntil: null,
    recoveryAvailableUntil: null,
    totalCheckIns: 0,
  });

  useEffect(() => {
    loadStreakData(user?.id ?? null).then((data) => setStreak(data));
  }, [user?.id]);

  const refresh = useCallback(() => {
    loadStreakData(user?.id ?? null).then((data) => setStreak(data));
  }, [user?.id]);

  const checkIn = useCallback(async () => {
    const data = { ...streak };
    const today = getToday();
    const yesterday = getYesterday();

    if (data.lastCheckIn === today) return data;

    if (data.lastCheckIn === yesterday) {
      data.currentStreak++;
    } else {
      data.currentStreak = 1;
    }
    data.lastCheckIn = today;
    data.totalCheckIns++;
    if (data.currentStreak > data.longestStreak) data.longestStreak = data.currentStreak;

    await saveStreakData(user?.id ?? null, data);
    setStreak(data);
    return data;
  }, [streak, user?.id]);

  return { streak, refresh, checkIn };
}