import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import PageShell from "@/components/feature/PageShell";
import { ContentHero } from "@/components/feature/HeroShell";
import PageSEO from "@/components/base/PageSEO";
import GuestPrompt from "@/components/feature/GuestPrompt";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";

interface Challenge {
  id: string;
  title: string;
  description: string;
  points: number;
  category: string;
  target_value: number;
  icon: string;
}

interface UserProgress {
  challenge_id: string;
  current_value: number;
  is_completed: boolean;
  completed_at: string | null;
}

const CHALLENGES: Challenge[] = [
  { id: "first_rig", title: "First Rig", description: "Create your first off-grid system", points: 50, category: "build", target_value: 1, icon: "ri-car-line" },
  { id: "add_loads", title: "Load Planner", description: "Add 5 loads to your system", points: 30, category: "build", target_value: 5, icon: "ri-plug-line" },
  { id: "run_wizard", title: "System Sizer", description: "Run the Component Wizard", points: 40, category: "build", target_value: 1, icon: "ri-stack-line" },
  { id: "ask_watt", title: "Curious Mind", description: "Ask Watt 10 questions", points: 30, category: "learn", target_value: 10, icon: "ri-robot-line" },
  { id: "complete_module", title: "Knowledge Seeker", description: "Complete a learn module", points: 50, category: "learn", target_value: 1, icon: "ri-book-open-line" },
  { id: "first_question", title: "Community Voice", description: "Ask your first community question", points: 20, category: "community", target_value: 1, icon: "ri-question-answer-line" },
  { id: "help_answer", title: "Helper", description: "Answer 3 community questions", points: 60, category: "community", target_value: 3, icon: "ri-hand-heart-line" },
  { id: "share_build", title: "Show & Tell", description: "Share your rig publicly", points: 40, category: "community", target_value: 1, icon: "ri-share-line" },
  { id: "plan_trip", title: "Trip Planner", description: "Plan your first trip", points: 30, category: "travel", target_value: 1, icon: "ri-route-line" },
  { id: "log_usage", title: "Data Logger", description: "Log 7 days of energy usage", points: 50, category: "travel", target_value: 7, icon: "ri-bar-chart-grouped-line" },
  { id: "add_photos", title: "Photo Journal", description: "Add 5 photos to your rig journal", points: 30, category: "build", target_value: 5, icon: "ri-camera-line" },
  { id: "verify_installer", title: "Verified Review", description: "Review an installer you've used", points: 40, category: "community", target_value: 1, icon: "ri-shield-star-line" },
];

const CATEGORY_META: Record<string, { icon: string; color: string; label: string }> = {
  build: { icon: "ri-hammer-line", color: "var(--color-success)", label: "Build" },
  learn: { icon: "ri-book-open-line", color: "var(--color-learn)", label: "Learn" },
  community: { icon: "ri-group-line", color: "#e8a020", label: "Community" },
  travel: { icon: "ri-route-line", color: "var(--color-warning)", label: "Travel" },
};

export default function ChallengesPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [progress, setProgress] = useState<Record<string, UserProgress>>();
  const [loading, setLoading] = useState(true);
  const [claimed, setClaimed] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!user) { setLoading(false); return; }
    const load = async () => {
      const { data } = await supabase
        .from("user_challenge_progress")
        .select("*")
        .eq("user_id", user.id);
      if (data) {
        const map: Record<string, UserProgress> = {};
        data.forEach((row) => {
          map[row.challenge_id as string] = row as unknown as UserProgress;
        });
        setProgress(map);
      }
      setLoading(false);
    };
    load();
  }, [user]);

  const handleClaim = useCallback(async (challenge: Challenge) => {
    if (!user) { showToast("Sign in to claim rewards", "warning"); return; }
    const prog = progress[challenge.id];
    if (!prog || prog.current_value < challenge.target_value) {
      showToast("Complete the challenge first", "warning");
      return;
    }
    if (prog.is_completed) { showToast("Already claimed", "info"); return; }

    await supabase
      .from("user_challenge_progress")
      .update({ is_completed: true, completed_at: new Date().toISOString() })
      .eq("user_id", user.id)
      .eq("challenge_id", challenge.id);

    // Award points
    await supabase.from("community_points").insert({
      user_id: user.id,
      points: challenge.points,
      category: "challenge_completed",
      source_id: challenge.id,
    });

    setProgress((prev) => ({
      ...prev,
      [challenge.id]: { ...prev[challenge.id], is_completed: true, completed_at: new Date().toISOString() },
    }));
    setClaimed((prev) => new Set(prev).add(challenge.id));
    showToast(`+${challenge.points} points!`, "success", `Challenge complete: ${challenge.title}`);
  }, [user, progress, showToast]);

  const completedCount = CHALLENGES.filter((c) => progress[c.id]?.is_completed).length;
  const totalPoints = CHALLENGES.reduce((sum, c) => sum + (progress[c.id]?.is_completed ? c.points : 0), 0);

  return (
    <PageShell
      seoTitle="Challenges — Earn Points & Level Up | DIY Off-Grid Advisor"
      seoDescription="Complete challenges to earn reputation points and unlock community features. Build, learn, share, and level up."
      seoKeywords="off-grid challenges, van life community, builder rewards, reputation points"
      canonical="/challenges"
      hero={
        <ContentHero
          breadcrumbs={[{ label: "Home", to: "/" }, { label: "Community Hub", to: "/community-hub" }, { label: "Challenges" }]}
          title="Community Challenges"
          subtitle="Complete challenges to earn reputation points and unlock community features."
          badge={{ label: "Community", color: "var(--color-warning)", icon: "ri-trophy-line" }}
        />
      }
    >
      <div className="max-w-4xl mx-auto">
        <div className="text-center py-6">
          <div className="flex items-center justify-center gap-6 mt-6">
            <div className="text-center">
              <p className="text-2xl font-black" style={{ color: "var(--color-warning)" }}>{completedCount}</p>
              <p className="text-[10px] font-semibold" style={{ color: "#a0b0a4" }}>Completed</p>
            </div>
            <div className="w-px h-10" style={{ background: "#e0dbd0" }} />
            <div className="text-center">
              <p className="text-2xl font-black" style={{ color: "var(--color-warning)" }}>{CHALLENGES.length - completedCount}</p>
              <p className="text-[10px] font-semibold" style={{ color: "#a0b0a4" }}>Remaining</p>
            </div>
            <div className="w-px h-10" style={{ background: "#e0dbd0" }} />
            <div className="text-center">
              <p className="text-2xl font-black" style={{ color: "var(--color-warning)" }}>{totalPoints}</p>
              <p className="text-[10px] font-semibold" style={{ color: "#a0b0a4" }}>Points Earned</p>
            </div>
          </div>
        </div>

        <div className="py-8">
          {!user ? (
            <div className="py-8">
              <GuestPrompt
                action="track challenges and earn points"
                benefit="Complete challenges to earn reputation points and unlock community features. Build, learn, share, and level up."
                context="card"
                icon="ri-trophy-line"
                color="var(--color-warning)"
              />
            </div>
          ) : loading ? (
            <div className="flex flex-col items-center justify-center py-16">
              <i className="ri-loader-4-line text-3xl animate-spin mb-3" style={{ color: "#a0b0a4" }} />
              <p className="text-sm" style={{ color: "#7a8a7c" }}>Loading progress...</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {CHALLENGES.map((challenge) => {
                const prog = progress[challenge.id];
                const current = prog?.current_value ?? 0;
                const isComplete = prog?.is_completed ?? false;
                const pct = Math.min(100, Math.round((current / challenge.target_value) * 100));
                const meta = CATEGORY_META[challenge.category];
                const canClaim = current >= challenge.target_value && !isComplete;

                return (
                  <div key={challenge.id} className="rounded-2xl border p-4 flex flex-col gap-3" style={{ background: "#fff", borderColor: isComplete ? "var(--color-success)40" : "#e0dbd0", opacity: isComplete ? 0.7 : 1 }}>
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: `${meta.color}12` }}>
                        <i className={`${challenge.icon} text-sm`} style={{ color: meta.color }} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{challenge.title}</p>
                          {isComplete && <i className="ri-checkbox-circle-fill text-sm" style={{ color: "var(--color-success)" }} />}
                        </div>
                        <p className="text-[11px]" style={{ color: "var(--color-ink-muted)" }}>{challenge.description}</p>
                        <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full mt-1 inline-block" style={{ background: `${meta.color}10`, color: meta.color }}>
                          {meta.label} · {challenge.points} pts
                        </span>
                      </div>
                    </div>

                    {/* Progress */}
                    <div className="flex items-center gap-3">
                      <div className="flex-1 h-2 rounded-full overflow-hidden" style={{ background: "#f0ece4" }}>
                        <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: isComplete ? "var(--color-success)" : meta.color }} />
                      </div>
                      <span className="text-[10px] font-bold flex-shrink-0" style={{ color: isComplete ? "var(--color-success)" : meta.color }}>
                        {current}/{challenge.target_value}
                      </span>
                    </div>

                    {canClaim && (
                      <button
                        onClick={() => handleClaim(challenge)}
                        className="w-full py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap"
                        style={{ background: "var(--color-warning)" }}
                      >
                        <i className="ri-gift-line mr-1" />Claim {challenge.points} Points
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </PageShell>
  );
}