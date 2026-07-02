import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useWatt } from "@/contexts/WattContext";
import { loadAllSystems } from "@/lib/systemData";
import { supabase } from "@/lib/supabase";

const NUDGE_KEY = "offgrid_watt_nudge";
const IDLE_KEY = "offgrid_watt_idle_nudge";

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function getContextualPrompt(idleDays?: number): string {
  const hour = new Date().getHours();
  const day = new Date().getDay();
  const isWeekend = day === 0 || day === 6;

  // 3-day idle: special re-engagement message
  if (idleDays && idleDays >= 3) {
    const messages = [
      "It's been a few days — want to check in on your rig's battery and solar health?",
      "Your rig misses you. Quick system check?",
      "Been a while! Ask Watt how your system's doing since you last checked in.",
      `${idleDays} days since your last visit — let's see what's changed with your setup.`,
    ];
    return messages[Math.floor(Math.random() * messages.length)];
  }

  if (hour >= 6 && hour < 10) {
    return isWeekend
      ? "Weekend adventure? Check your solar forecast and battery status before you head out."
      : "Start your day with a quick system check — battery, solar, and what to watch today.";
  }
  if (hour >= 10 && hour < 14) {
    return "Midday check-in — how's your solar performing? Ask Watt anything about your build.";
  }
  return "Evening check — review today's energy use and plan for tomorrow.";
}

function getIdleContextQuestion(idleDays: number): string {
  if (idleDays >= 7) {
    return "It's been over a week since I checked in. Give me a full system health update and tell me what I should look at first.";
  }
  return "It's been a few days since my last check-in. What's changed with my system and what should I do today?";
}

export default function WattDailyNudge() {
  const { user, profile } = useAuth();
  const { openWatt } = useWatt();
  const [visible, setVisible] = useState(false);
  const [idleDays, setIdleDays] = useState<number | null>(null);

  const role = (profile?.role as string) ?? "scout";
  const isPaid = role !== "free" && role !== "unauthenticated" && !!user;

  useEffect(() => {
    if (!user) return;

    // Only show for users with a rig that has components
    const systems = loadAllSystems();
    if (systems.length === 0) return;
    // Don't nudge on brand new empty rigs — they haven't set anything up yet
    const hasAnyComponents = systems.some((s) => {
      const ec = s.existingComponents ?? {};
      return !!(ec.battery || ec.panels || ec.mppt || ec.inverter);
    });
    if (!hasAnyComponents) return;

    // Only show between 6am and 10pm
    const hour = new Date().getHours();
    if (hour < 6 || hour >= 22) return;

    // Check idle status — 3+ days since last activity
    const checkIdle = async () => {
      // Get last activity from usage_events or soc_history
      const { data: lastActivity } = await supabase
        .from("usage_events")
        .select("created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      const lastDate = lastActivity?.created_at
        ? new Date(lastActivity.created_at as string)
        : null;

      if (lastDate) {
        const daysSince = Math.floor((Date.now() - lastDate.getTime()) / 86400000);
        if (daysSince >= 3) {
          setIdleDays(daysSince);
          // Show idle nudge (once per day, different key)
          const today = new Date().toDateString();
          const idleShown = sessionStorage.getItem(`${IDLE_KEY}_${today}`);
          if (idleShown !== "1") {
            const timer = setTimeout(() => {
              setVisible(true);
            }, 5000);
            return () => clearTimeout(timer);
          }
        }
      }

      // Normal daily nudge — only show once per day
      const today = new Date().toDateString();
      const lastShown = sessionStorage.getItem(NUDGE_KEY);
      if (lastShown === today) return;

      // Delay 8 seconds after page load
      const timer = setTimeout(() => {
        setVisible(true);
      }, 8000);
      return () => clearTimeout(timer);
    };

    checkIdle();
  }, [user]);

  const handleOpen = () => {
    const today = new Date().toDateString();
    if (idleDays && idleDays >= 3) {
      sessionStorage.setItem(`${IDLE_KEY}_${today}`, "1");
      setVisible(false);
      openWatt({
        page: "morning_briefing",
        question: getIdleContextQuestion(idleDays),
      });
    } else {
      sessionStorage.setItem(NUDGE_KEY, today);
      setVisible(false);
      openWatt({
        page: "morning_briefing",
        question: "Give me my morning briefing — battery status, solar forecast, and what I should do today.",
      });
    }
  };

  const handleDismiss = () => {
    const today = new Date().toDateString();
    if (idleDays && idleDays >= 3) {
      sessionStorage.setItem(`${IDLE_KEY}_${today}`, "1");
    } else {
      sessionStorage.setItem(NUDGE_KEY, today);
    }
    setVisible(false);
  };

  if (!visible) return null;

  const isIdleReEngage = idleDays !== null && idleDays >= 3;

  return (
    <div
      className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[450] w-full max-w-sm px-4"
      style={{ animation: "wattNudgeSlideUp 0.4s cubic-bezier(0.34,1.56,0.64,1)" }}
    >
      <div
        className="rounded-2xl border overflow-hidden"
        style={{
          background: isIdleReEngage
            ? "linear-gradient(135deg, #451a03 0%, #1c2b1e 100%)"
            : "linear-gradient(135deg, #18181c 0%, #0e0e11 100%)",
          border: "1px solid rgba(255,255,255,0.08)",
          boxShadow: "0 20px 60px color-mix(in srgb, #000 40%, transparent)",
        }}
      >
        {/* Green accent top bar */}
        <div className="h-0.5 w-full" style={{
          background: isIdleReEngage
            ? "linear-gradient(90deg, #f97316 0%, #eab308 100%)"
            : "linear-gradient(90deg, #22c55e 0%, #16a34a 100%)",
        }} />

        <div className="p-4">
          <div className="flex items-start gap-3">
            {/* Watt avatar */}
            <div
              className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0"
              style={{
                background: isIdleReEngage
                  ? "linear-gradient(135deg, #f97316 0%, #eab308 100%)"
                  : "linear-gradient(135deg, #22c55e 0%, #16a34a 100%)",
              }}
            >
              <i className="ri-robot-line text-base text-white" />
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-bold" style={{ color: "rgba(255,255,255,0.9)" }}>
                    {isIdleReEngage
                      ? `${idleDays}d since your last check-in`
                      : `${getGreeting()} — Watt here`}
                  </p>
                  <p className="text-[11px] mt-0.5 leading-relaxed" style={{ color: "rgba(255,255,255,0.5)" }}>
                    {getContextualPrompt(idleDays ?? undefined)}
                  </p>
                </div>
                <button
                  onClick={handleDismiss}
                  className="w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0 cursor-pointer"
                  style={{ color: "rgba(255,255,255,0.3)" }}
                >
                  <i className="ri-close-line text-sm" />
                </button>
              </div>

              <div className="flex items-center gap-2 mt-3">
                <button
                  onClick={handleOpen}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-white cursor-pointer whitespace-nowrap transition-all"
                  style={{
                    background: isIdleReEngage ? "#f97316" : "#22c55e",
                  }}
                  onMouseEnter={(e) => {
                    (e.currentTarget as HTMLElement).style.background = isIdleReEngage ? "#ea580c" : "#16a34a";
                  }}
                  onMouseLeave={(e) => {
                    (e.currentTarget as HTMLElement).style.background = isIdleReEngage ? "#f97316" : "#22c55e";
                  }}
                >
                  <i className="ri-sparkling-2-line text-[10px]" />
                  {isIdleReEngage ? "Check in now" : (isPaid ? "Open morning briefing" : "Ask Watt")}
                </button>
                {!isPaid && (
                  <span className="text-[10px]" style={{ color: "rgba(255,255,255,0.3)" }}>
                    {3} free questions/month
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes wattNudgeSlideUp {
          from { opacity: 0; transform: translate(-50%, 20px); }
          to { opacity: 1; transform: translate(-50%, 0); }
        }
      `}</style>
    </div>
  );
}