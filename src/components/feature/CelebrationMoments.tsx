import { useState, useEffect } from "react";
import FadeIn from "@/components/base/FadeIn";
import { soundManager } from "@/lib/soundManager";
import { hapticManager } from "@/lib/hapticManager";

interface Celebration {
  id: string;
  type: "build_complete" | "streak" | "first_trip" | "upgrade" | "community_milestone" | "learn_milestone";
  title: string;
  description: string;
  icon: string;
  color: string;
  confetti: boolean;
}

export default function CelebrationMoments() {
  const [celebration, setCelebration] = useState<Celebration | null>(null);
  const [show, setShow] = useState(false);

  // ── EVENT-DRIVEN: Listen for build creation events ────────────────────
  // Fired from AhaWizard, NewSystemModal, IntentPicker, etc. when a build
  // is ACTUALLY created. This replaces the old broken polling that queried
  // Supabase on every login and showed a modal for any build < 7 days old.
  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<{ name: string }>).detail;
      const buildName = detail?.name || "your build";
      // Deduplicate: only show if we haven't already shown one this session
      const seenKey = `celebration_build_session_${new Date().toDateString()}`;
      try {
        if (sessionStorage.getItem(seenKey)) return;
        sessionStorage.setItem(seenKey, "1");
      } catch { /* ignore */ }

      setCelebration({
        id: `build-${Date.now()}`,
        type: "build_complete",
        title: "Build created!",
        description: `Your "${buildName}" is ready. Time to add components.`,
        icon: "ri-tools-line",
        color: "var(--color-success)",
        confetti: true,
      });
      setShow(true);
    };
    window.addEventListener("offgrid:celebrate-build", handler);
    return () => window.removeEventListener("offgrid:celebrate-build", handler);
  }, []);

  // ── Keep: First trip celebration (still polls but only once per trip ID) ─
  // This is less annoying because it only fires for genuinely new trips.
  // We keep it here since trips are not created as frequently as builds.
  const checkFirstTrip = useCallback(async () => {
    try {
      const { supabase } = await import("@/lib/supabase");
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const userId = session?.user?.id;
      if (!userId) return;

      const { data: trips } = await supabase
        .from("trips")
        .select("id, name, created_at")
        .eq("user_id", userId)
        .order("created_at", { ascending: true })
        .limit(1);

      if (trips && trips.length > 0) {
        const firstTrip = trips[0];
        const seen = localStorage.getItem(`celebration_trip_${firstTrip.id}`);
        if (!seen) {
          setCelebration({
            id: `trip-${firstTrip.id}`,
            type: "first_trip",
            title: "First trip planned!",
            description: `You're heading to ${firstTrip.name as string || "your destination"}. Safe travels!`,
            icon: "ri-route-line",
            color: "var(--color-warning)",
            confetti: true,
          });
          setShow(true);
          localStorage.setItem(`celebration_trip_${firstTrip.id}`, "1");
          return;
        }
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    // Check trips after 5 seconds (low priority, not annoying)
    const timer = setTimeout(checkFirstTrip, 5000);
    return () => clearTimeout(timer);
  }, [checkFirstTrip]);

  // ── Play sound + haptic when celebration appears ────────────────────
  useEffect(() => {
    if (show && celebration) {
      soundManager.play("milestone");
      hapticManager.trigger("milestone");
    }
  }, [show, celebration]);

  if (!show || !celebration) return null;

  return (
    <div className="fixed inset-0 z-[550] flex items-center justify-center pointer-events-none" style={{ background: "rgba(28,43,30,0.3)", backdropFilter: "blur(2px)" }}>
      <FadeIn delay={100} duration={500}>
        <div className="pointer-events-auto mx-4 rounded-3xl overflow-hidden max-w-sm" style={{ background: "#fff", border: `2px solid ${celebration.color}30`, boxShadow: `0 24px 64px ${celebration.color}20` }}>
          {/* Confetti effect (CSS) */}
          {celebration.confetti && (
            <div className="absolute inset-0 overflow-hidden pointer-events-none rounded-3xl">
              {Array.from({ length: 20 }).map((_, i) => (
                <div
                  key={i}
                  className="absolute w-2 h-2 rounded-full animate-bounce"
                  style={{
                    background: [celebration.color, "var(--color-success)", "var(--color-warning)", "#e8a020", "#0891b2"][i % 5],
                    left: `${Math.random() * 100}%`,
                    top: `${Math.random() * 60}%`,
                    animationDelay: `${Math.random() * 2}s`,
                    animationDuration: `${1 + Math.random() * 2}s`,
                  }}
                />
              ))}
            </div>
          )}

          <div className="p-8 text-center relative">
            <div className="w-16 h-16 flex items-center justify-center rounded-2xl mx-auto mb-4" style={{ background: `${celebration.color}12`, border: `1px solid ${celebration.color}25` }}>
              <i className={`${celebration.icon} text-2xl`} style={{ color: celebration.color }} />
            </div>
            <h3 className="text-lg font-black mb-2" style={{ color: "#1c2b1e" }}>{celebration.title}</h3>
            <p className="text-sm leading-relaxed mb-5" style={{ color: "#6b7c6e" }}>{celebration.description}</p>
            <button
              onClick={() => setShow(false)}
              className="px-6 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap transition-all"
              style={{ background: celebration.color }}
            >
              Awesome!
            </button>
          </div>
        </div>
      </FadeIn>
    </div>
  );
}