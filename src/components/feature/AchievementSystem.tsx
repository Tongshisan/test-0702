/**
 * AchievementSystem — M2: Gamification Layer
 *
 * 27 achievements across 4 categories. Unlock animations, progress tracking,
 * shareable cards, and toast notifications.
 */

import { useState, useEffect, useCallback, useRef } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { ACHIEVEMENTS, CATEGORY_META, type AchievementDef, type AchievementCategory } from "@/mocks/achievements";
import { loadAllSystemsAsync } from "@/lib/systemData";
import { supabase } from "@/lib/supabase";
import { safeParseJson } from "@/lib/safeStorage";

const UNLOCKED_KEY = "offgrid_achievements_unlocked";
const SHOWN_KEY = "offgrid_achievements_shown";

interface UnlockedData {
  ids: string[];
  shownIds: string[];
  progress: Record<string, number>;
}

function getUnlockedData(): UnlockedData {
  const raw = localStorage.getItem(UNLOCKED_KEY);
  const parsed = safeParseJson(raw, null) as UnlockedData | null;
  return parsed ?? { ids: [], shownIds: [], progress: {} };
}

function saveUnlockedData(data: UnlockedData) {
  try { localStorage.setItem(UNLOCKED_KEY, JSON.stringify(data)); } catch { /* ignore */ }
}

// ── Achievement Unlock Modal ────────────────────────────────────────────────
function UnlockModal({ achievement, onClose }: { achievement: AchievementDef; onClose: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const particles: { x: number; y: number; vx: number; vy: number; color: string; size: number; rotation: number; rotSpeed: number }[] = [];
    const colors = [achievement.color, "#fbbf24", "#22c55e", "#38bdf8", "#a78bfa"];

    for (let i = 0; i < 100; i++) {
      particles.push({
        x: canvas.width / 2,
        y: canvas.height / 2,
        vx: (Math.random() - 0.5) * 14,
        vy: (Math.random() - 1) * 16 - 2,
        color: colors[Math.floor(Math.random() * colors.length)],
        size: Math.random() * 8 + 4,
        rotation: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 0.3,
      });
    }

    let animId: number;
    const gravity = 0.3;
    const drag = 0.98;

    const animate = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      let active = 0;
      for (const p of particles) {
        p.vy += gravity;
        p.vx *= drag;
        p.x += p.vx;
        p.y += p.vy;
        p.rotation += p.rotSpeed;
        if (p.y < canvas.height + 30) active++;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;
        ctx.globalAlpha = Math.max(0, 1 - (p.y / canvas.height));
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
      if (active > 0) animId = requestAnimationFrame(animate);
    };

    animId = requestAnimationFrame(animate);
    const t = setTimeout(onClose, 3500);

    return () => {
      cancelAnimationFrame(animId);
      clearTimeout(t);
    };
  }, [achievement, onClose]);

  const handleShare = useCallback(() => {
    const text = `🏆 Unlocked "${achievement.name}" on DIY Off-Grid Advisor! ${achievement.description}`;
    if (navigator.share) {
      navigator.share({ title: achievement.name, text });
    } else {
      navigator.clipboard.writeText(text);
    }
  }, [achievement]);

  return (
    <div className="fixed inset-0 z-[700] flex items-center justify-center p-4" style={{ background: "color-mix(in srgb, #000 50%, transparent)" }}>
      <canvas ref={canvasRef} className="fixed inset-0 z-[701] pointer-events-none" />
      <div className="relative z-[702] rounded-2xl p-8 max-w-sm w-full text-center" style={{ background: "#ffffff", border: `2px solid ${achievement.color}40` }}>
        <div
          className="w-20 h-20 flex items-center justify-center rounded-full mx-auto mb-4"
          style={{ background: `${achievement.color}15`, border: `2px solid ${achievement.color}40` }}
        >
          <i className={`${achievement.icon} text-3xl`} style={{ color: achievement.color }} />
        </div>
        <p className="text-[10px] font-black uppercase tracking-widest mb-2" style={{ color: achievement.color }}>Achievement Unlocked</p>
        <h3 className="text-xl font-black mb-2" style={{ color: "var(--color-ink)" }}>{achievement.name}</h3>
        <p className="text-sm mb-6" style={{ color: "var(--color-ink-muted)" }}>{achievement.description}</p>
        <div className="flex gap-2">
          <button
            onClick={handleShare}
            className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap"
            style={{ background: achievement.color }}
          >
            <i className="ri-share-line" /> Share
          </button>
          <button
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl text-xs font-bold cursor-pointer"
            style={{ border: "1px solid #e0dbd0", color: "#6b7c6e" }}
          >
            Continue
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Achievement Toast ───────────────────────────────────────────────────────
function AchievementToast({ achievement, onDismiss }: { achievement: AchievementDef; onDismiss: () => void }) {
  useEffect(() => {
    const t = setTimeout(onDismiss, 4000);
    return () => clearTimeout(t);
  }, [onDismiss]);

  return (
    <div
      className="fixed bottom-6 right-6 z-[500] max-w-sm transition-all duration-300"
      style={{ animation: "toastSlideIn 0.3s ease-out" }}
    >
      <div
        className="rounded-2xl border p-4"
        style={{
          background: "#ffffff",
          borderColor: `${achievement.color}30`,
          borderLeftWidth: "3px",
          borderLeftColor: achievement.color,
        }}
      >
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: `${achievement.color}12` }}>
            <i className={`${achievement.icon} text-lg`} style={{ color: achievement.color }} />
          </div>
          <div className="flex-1">
            <p className="text-[10px] font-black uppercase tracking-widest mb-0.5" style={{ color: achievement.color }}>Achievement Unlocked</p>
            <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{achievement.name}</p>
            <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>{achievement.description}</p>
          </div>
          <button onClick={onDismiss} className="w-5 h-5 flex items-center justify-center rounded-full flex-shrink-0 cursor-pointer" style={{ color: "#a0b0a4" }}>
            <i className="ri-close-line text-xs" />
          </button>
        </div>
      </div>
      <style>{`
        @keyframes toastSlideIn {
          from { opacity: 0; transform: translateX(20px); }
          to { opacity: 1; transform: translateX(0); }
        }
      `}</style>
    </div>
  );
}

// ── Main Achievement System ───────────────────────────────────────────────
export default function AchievementSystem() {
  const { user } = useAuth();
  const [unlocked, setUnlocked] = useState<UnlockedData>(getUnlockedData);
  const [justUnlocked, setJustUnlocked] = useState<AchievementDef | null>(null);
  const [toastAchievement, setToastAchievement] = useState<AchievementDef | null>(null);
  const [activeCategory, setActiveCategory] = useState<AchievementCategory | "all">("all");
  const [showAll, setShowAll] = useState(false);

  // Check achievements periodically
  useEffect(() => {
    if (!user) return;

    const checkAchievements = async () => {
      const data = getUnlockedData();
      const newlyUnlocked: string[] = [];

      // Check each achievement
      for (const ach of ACHIEVEMENTS) {
        if (data.ids.includes(ach.id)) continue;

        let progress = 0;
        let unlocked = false;

        switch (ach.conditionType) {
          case "systems_count": {
            const systems = await loadAllSystemsAsync();
            progress = systems.length;
            unlocked = progress >= ach.conditionValue;
            break;
          }
          case "loads_count": {
            try {
              const profiles = safeParseJson(localStorage.getItem("offgrid_load_profiles"), [] as { dcLoads?: unknown[]; acLoads?: unknown[] }[]);
              const totalLoads = profiles.reduce((sum: number, p) =>
                sum + (p.dcLoads?.length ?? 0) + (p.acLoads?.length ?? 0), 0);
              progress = totalLoads;
            } catch { progress = 0; }
            unlocked = progress >= ach.conditionValue;
            break;
          }
          case "locations_count": {
            const { count } = await supabase.from("location_profiles").select("id", { count: "exact", head: true }).eq("user_id", user.id);
            progress = count ?? 0;
            unlocked = progress >= ach.conditionValue;
            break;
          }
          case "wizard_completed": {
            const { count } = await supabase.from("component_selections").select("id", { count: "exact", head: true }).eq("user_id", user.id);
            progress = count ?? 0;
            unlocked = progress >= ach.conditionValue;
            break;
          }
          case "cable_checker_used": {
            const runs = safeParseJson(localStorage.getItem("offgrid_saved_cable_runs"), [] as unknown[]);
            progress = runs.length;
            unlocked = progress >= ach.conditionValue;
            break;
          }
          case "health_score": {
            // Simplified — would need active system
            progress = 0;
            break;
          }
          case "build_progress": {
            progress = 0;
            break;
          }
          case "checkins": {
            const streakData = safeParseJson(localStorage.getItem("offgrid_streak_data"), {} as { totalCheckIns?: number });
            progress = streakData.totalCheckIns ?? 0;
            unlocked = progress >= ach.conditionValue;
            break;
          }
          case "streak_days": {
            const streakData = safeParseJson(localStorage.getItem("offgrid_streak_data"), {} as { currentStreak?: number });
            progress = streakData.currentStreak ?? 0;
            unlocked = progress >= ach.conditionValue;
            break;
          }
          case "briefings_opened": {
            const count = parseInt(localStorage.getItem("offgrid_briefing_opens") || "0");
            progress = count;
            unlocked = progress >= ach.conditionValue;
            break;
          }
          case "journal_entries": {
            const { count } = await supabase.from("build_journal_entries").select("id", { count: "exact", head: true }).eq("user_id", user.id);
            progress = count ?? 0;
            unlocked = progress >= ach.conditionValue;
            break;
          }
          case "questions_asked": {
            const { count } = await supabase.from("community_questions").select("id", { count: "exact", head: true }).eq("user_id", user.id);
            progress = count ?? 0;
            unlocked = progress >= ach.conditionValue;
            break;
          }
          case "questions_answered": {
            const { count } = await supabase.from("community_answers").select("id", { count: "exact", head: true }).eq("user_id", user.id);
            progress = count ?? 0;
            unlocked = progress >= ach.conditionValue;
            break;
          }
          case "builds_published": {
            const { count } = await supabase.from("community_rigs").select("id", { count: "exact", head: true }).eq("user_id", user.id);
            progress = count ?? 0;
            unlocked = progress >= ach.conditionValue;
            break;
          }
          case "reputation_points": {
            const { data } = await supabase.from("community_points").select("points").eq("user_id", user.id).maybeSingle();
            progress = data?.points ?? 0;
            unlocked = progress >= ach.conditionValue;
            break;
          }
          case "trips_planned": {
            const { count } = await supabase.from("trips").select("id", { count: "exact", head: true }).eq("user_id", user.id);
            progress = count ?? 0;
            unlocked = progress >= ach.conditionValue;
            break;
          }
          case "campsites_saved": {
            const { count } = await supabase.from("saved_campsites").select("id", { count: "exact", head: true }).eq("user_id", user.id);
            progress = count ?? 0;
            unlocked = progress >= ach.conditionValue;
            break;
          }
          default:
            break;
        }

        data.progress[ach.id] = progress;

        if (unlocked) {
          data.ids.push(ach.id);
          newlyUnlocked.push(ach.id);
        }
      }

      if (newlyUnlocked.length > 0) {
        saveUnlockedData(data);
        setUnlocked(data);

        // Show modal for first new unlock
        const firstNew = ACHIEVEMENTS.find((a) => a.id === newlyUnlocked[0]);
        if (firstNew && !data.shownIds.includes(firstNew.id)) {
          setJustUnlocked(firstNew);
          data.shownIds.push(firstNew.id);
          saveUnlockedData(data);
        }

        // Show toast for subsequent unlocks
        if (newlyUnlocked.length > 1) {
          const secondNew = ACHIEVEMENTS.find((a) => a.id === newlyUnlocked[1]);
          if (secondNew) setToastAchievement(secondNew);
        }
      }
    };

    checkAchievements();
    const interval = setInterval(checkAchievements, 30000); // Check every 30s
    return () => clearInterval(interval);
  }, [user]);

  const handleDismissModal = useCallback(() => {
    setJustUnlocked(null);
  }, []);

  const handleDismissToast = useCallback(() => {
    setToastAchievement(null);
  }, []);

  const filteredAchievements = activeCategory === "all"
    ? ACHIEVEMENTS
    : ACHIEVEMENTS.filter((a) => a.category === activeCategory);

  const unlockedCount = unlocked.ids.length;
  const totalPoints = ACHIEVEMENTS.filter((a) => unlocked.ids.includes(a.id)).reduce((s, a) => s + a.points, 0);
  const maxPoints = ACHIEVEMENTS.reduce((s, a) => s + a.points, 0);

  if (!user) return null;

  return (
    <>
      {/* Compact view (default) */}
      {!showAll && (
        <div className="rounded-2xl border p-4" style={{ background: "#ffffff", borderColor: "#e0dbd0" }}>
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 flex items-center justify-center rounded-xl" style={{ background: "rgba(232,160,32,0.1)" }}>
                <i className="ri-award-line text-lg" style={{ color: "#e8a020" }} />
              </div>
              <div>
                <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Achievements</p>
                <p className="text-[10px]" style={{ color: "#a0b0a4" }}>{unlockedCount} of {ACHIEVEMENTS.length} unlocked</p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-lg font-black" style={{ color: "#e8a020" }}>{totalPoints}</p>
              <p className="text-[9px]" style={{ color: "#a0b0a4" }}>of {maxPoints} pts</p>
            </div>
          </div>

          {/* Progress bar */}
          <div className="h-2 rounded-full overflow-hidden mb-3" style={{ background: "#f0ece4" }}>
            <div
              className="h-full rounded-full transition-all duration-700"
              style={{
                width: `${(unlockedCount / ACHIEVEMENTS.length) * 100}%`,
                background: "linear-gradient(90deg, #eab308, #e8a020)",
              }}
            />
          </div>

          {/* Recent unlocks */}
          {unlocked.ids.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mb-3">
              {unlocked.ids.slice(-4).map((id) => {
                const ach = ACHIEVEMENTS.find((a) => a.id === id);
                if (!ach) return null;
                return (
                  <div
                    key={id}
                    className="flex items-center gap-1 px-2 py-1 rounded-lg text-[9px] font-bold"
                    style={{ background: `${ach.color}10`, color: ach.color, border: `1px solid ${ach.color}25` }}
                    title={ach.description}
                  >
                    <i className={`${ach.icon} text-[8px]`} />
                    {ach.name}
                  </div>
                );
              })}
            </div>
          )}

          <button
            onClick={() => setShowAll(true)}
            className="w-full py-2 rounded-xl text-xs font-bold cursor-pointer"
            style={{ background: "rgba(232,160,32,0.08)", color: "#e8a020", border: "1px solid rgba(232,160,32,0.2)" }}
          >
            View all achievements
          </button>
        </div>
      )}

      {/* Full view */}
      {showAll && (
        <div className="rounded-2xl border p-5" style={{ background: "#ffffff", borderColor: "#e0dbd0" }}>
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 flex items-center justify-center rounded-xl" style={{ background: "rgba(232,160,32,0.1)" }}>
                <i className="ri-award-line text-lg" style={{ color: "#e8a020" }} />
              </div>
              <div>
                <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>All Achievements</p>
                <p className="text-[10px]" style={{ color: "#a0b0a4" }}>{unlockedCount}/{ACHIEVEMENTS.length} · {totalPoints}/{maxPoints} pts</p>
              </div>
            </div>
            <button
              onClick={() => setShowAll(false)}
              className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer"
              style={{ color: "#a0b0a4" }}
            >
              <i className="ri-close-line text-sm" />
            </button>
          </div>

          {/* Category tabs */}
          <div className="flex gap-1.5 mb-4 flex-wrap">
            <button
              onClick={() => setActiveCategory("all")}
              className="px-3 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer transition-all"
              style={{
                background: activeCategory === "all" ? "#1c2b1e" : "#f0ece4",
                color: activeCategory === "all" ? "#fff" : "#6b7c6e",
              }}
            >
              All
            </button>
            {(Object.keys(CATEGORY_META) as AchievementCategory[]).map((cat) => {
              const meta = CATEGORY_META[cat];
              const count = ACHIEVEMENTS.filter((a) => a.category === cat && unlocked.ids.includes(a.id)).length;
              const total = ACHIEVEMENTS.filter((a) => a.category === cat).length;
              return (
                <button
                  key={cat}
                  onClick={() => setActiveCategory(cat)}
                  className="px-3 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer transition-all flex items-center gap-1"
                  style={{
                    background: activeCategory === cat ? meta.color : "#f0ece4",
                    color: activeCategory === cat ? "#fff" : "#6b7c6e",
                  }}
                >
                  <i className={`${meta.icon} text-[9px]`} />
                  {meta.label} ({count}/{total})
                </button>
              );
            })}
          </div>

          {/* Achievement grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {filteredAchievements.map((ach) => {
              const isUnlocked = unlocked.ids.includes(ach.id);
              const progress = unlocked.progress[ach.id] ?? 0;
              const pct = Math.min(100, Math.round((progress / ach.conditionValue) * 100));

              return (
                <div
                  key={ach.id}
                  className="flex items-start gap-3 p-3 rounded-xl border transition-all"
                  style={{
                    background: isUnlocked ? `${ach.color}06` : "#faf8f4",
                    borderColor: isUnlocked ? `${ach.color}30` : "#e8e3da",
                    opacity: isUnlocked ? 1 : 0.7,
                  }}
                >
                  <div
                    className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0"
                    style={{ background: isUnlocked ? `${ach.color}15` : "#f0ece4" }}
                  >
                    <i className={`${ach.icon} text-sm`} style={{ color: isUnlocked ? ach.color : "#a0b0a4" }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-xs font-bold" style={{ color: isUnlocked ? "#1c2b1e" : "#9a9a8a" }}>
                        {ach.name}
                      </p>
                      {isUnlocked && (
                        <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: `${ach.color}15`, color: ach.color }}>
                          +{ach.points} pts
                        </span>
                      )}
                    </div>
                    <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{ach.description}</p>
                    {!isUnlocked && (
                      <div className="mt-1.5">
                        <div className="flex items-center justify-between mb-0.5">
                          <span className="text-[8px]" style={{ color: "#a0b0a4" }}>{progress}/{ach.conditionValue}</span>
                          <span className="text-[8px] font-bold" style={{ color: ach.color }}>{pct}%</span>
                        </div>
                        <div className="h-1 rounded-full overflow-hidden" style={{ background: "#e0dbd0" }}>
                          <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: ach.color }} />
                        </div>
                      </div>
                    )}
                  </div>
                  {isUnlocked && (
                    <div className="w-5 h-5 flex items-center justify-center rounded-full flex-shrink-0" style={{ background: ach.color }}>
                      <i className="ri-check-line text-white text-[10px]" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Unlock modal */}
      {justUnlocked && <UnlockModal achievement={justUnlocked} onClose={handleDismissModal} />}

      {/* Toast */}
      {toastAchievement && <AchievementToast achievement={toastAchievement} onDismiss={handleDismissToast} />}
    </>
  );
}