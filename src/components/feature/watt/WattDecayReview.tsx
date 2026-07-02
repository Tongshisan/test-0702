import { useState, useEffect } from "react";
import { useWatt } from "@/contexts/WattContext";
import { useWattMemory, type WattTopic } from "@/hooks/useWattMemory";
import { safeParseJson } from "@/lib/safeStorage";

const TOPIC_LABELS: Record<WattTopic, string> = {
  battery: "Battery", solar_panels: "Solar Panels", mppt: "MPPT",
  inverter: "Inverter", cable_sizing: "Cable Sizing", regulations: "Regulations",
  monitoring: "Monitoring", loads: "Loads", charging: "Charging",
  troubleshooting: "Troubleshooting",
};

const TOPIC_ICONS: Record<WattTopic, string> = {
  battery: "ri-battery-charge-line", solar_panels: "ri-sun-line", mppt: "ri-cpu-line",
  inverter: "ri-flashlight-line", cable_sizing: "ri-git-branch-line", regulations: "ri-shield-check-line",
  monitoring: "ri-dashboard-line", loads: "ri-plug-2-line", charging: "ri-charging-pile-line",
  troubleshooting: "ri-bug-line",
};

const REVIEW_QUESTIONS: Record<WattTopic, string> = {
  battery: "It's been a while since you studied batteries. Want a quick refresher on the key concepts for your build?",
  solar_panels: "You haven't reviewed solar panels in a while. Want me to quiz you on the key specs for your array?",
  mppt: "It's been a while since you looked at MPPT. Want a quick refresher on charge controller settings?",
  inverter: "You haven't reviewed inverters recently. Want me to run through the key specs for your setup?",
  cable_sizing: "Cable sizing knowledge fades fast. Want a quick refresher on the rules for your build?",
  regulations: "Regulations change. Want me to review the key compliance points for your build type?",
  monitoring: "It's been a while since you reviewed monitoring. Want a quick rundown of what to watch?",
  loads: "You haven't reviewed your load calculations recently. Want me to check if anything's changed?",
  charging: "Charging knowledge fades. Want a quick refresher on your charging setup?",
  troubleshooting: "It's been a while since you reviewed troubleshooting. Want to run through common fault patterns?",
};

const DECAY_DISMISSED_KEY = "watt_decay_dismissed_v1";

function getDismissedDecay(): Set<string> {
  const raw = localStorage.getItem(DECAY_DISMISSED_KEY);
  return new Set(safeParseJson(raw, [] as string[]));
}

function dismissDecay(topic: WattTopic) {
  let dismissed: Set<string>;
  try {
    dismissed = getDismissedDecay();
    dismissed.add(topic);
    localStorage.setItem(DECAY_DISMISSED_KEY, JSON.stringify([...dismissed]));
  } catch { /* ignore */ return; }
  // Also sync to cloud
  const userId = (() => {
    try {
      const raw = localStorage.getItem("sb-");
      if (!raw) return null;
      const parsed = safeParseJson(raw, null) as Record<string, unknown> | null;
      return parsed?.user?.id as string | undefined || null;
    } catch { return null; }
  })();
  if (userId && dismissed!) {
    import("@/lib/userFlags").then(({ saveDismissedSet }) => {
      saveDismissedSet(userId, "watt_decay_dismissed", dismissed).catch(() => {});
    });
  }
}

export default function WattDecayReview() {
  const { openWatt, isOpen } = useWatt();
  const memory = useWattMemory();
  const [visible, setVisible] = useState(false);
  const [activeTopic, setActiveTopic] = useState<WattTopic | null>(null);

  useEffect(() => {
    if (isOpen) return;
    const decaying = memory.getDecayingTopics();
    if (decaying.length === 0) return;
    const dismissed = getDismissedDecay();
    const available = decaying.filter((d) => !dismissed.has(d.topic));
    if (available.length === 0) return;
    // Show after 15 seconds — less urgent than pattern nudge
    const timer = setTimeout(() => {
      setActiveTopic(available[0].topic);
      setVisible(true);
    }, 15000);
    return () => clearTimeout(timer);
  }, [memory, isOpen]);

  useEffect(() => {
    if (isOpen) setVisible(false);
  }, [isOpen]);

  if (!visible || !activeTopic) return null;

  const decayData = memory.topicDecay.find((d) => d.topic === activeTopic);
  const daysSince = decayData?.lastReadAt
    ? Math.floor((Date.now() - decayData.lastReadAt) / (1000 * 60 * 60 * 24))
    : null;

  const handleReview = () => {
    dismissDecay(activeTopic);
    setVisible(false);
    openWatt({ page: "decay_review", question: REVIEW_QUESTIONS[activeTopic] });
  };

  const handleDismiss = () => {
    dismissDecay(activeTopic);
    setVisible(false);
  };

  return (
    <div
      className="fixed bottom-24 right-6 z-[448] w-72 rounded-2xl overflow-hidden"
      style={{
        background: "#1c1a18",
        border: "1px solid rgba(234,179,8,0.2)",
        boxShadow: "0 8px 32px color-mix(in srgb, #000 40%, transparent), 0 0 0 1px rgba(234,179,8,0.08)",
        animation: "decayNudgeIn 0.3s cubic-bezier(0.16,1,0.3,1)",
      }}
    >
      <style>{`
        @keyframes decayNudgeIn {
          from { opacity: 0; transform: translateY(12px) scale(0.96); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
      `}</style>

      <div className="p-4">
        <div className="flex items-start gap-3 mb-3">
          <div className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "rgba(234,179,8,0.12)" }}>
            <i className={`${TOPIC_ICONS[activeTopic]} text-sm`} style={{ color: "#eab308" }} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-[10px] font-black uppercase tracking-widest mb-1" style={{ color: "#eab308" }}>
              Knowledge fading
            </p>
            <p className="text-xs text-white/80 leading-relaxed">
              You studied <strong>{TOPIC_LABELS[activeTopic]}</strong>
              {daysSince ? ` ${daysSince} days ago` : " a while back"} and haven&apos;t revisited it. Worth a quick refresh?
            </p>
          </div>
          <button onClick={handleDismiss} className="w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0 cursor-pointer" style={{ color: "rgba(255,255,255,0.3)" }}>
            <i className="ri-close-line text-xs" />
          </button>
        </div>

        <div className="flex gap-2">
          <button
            onClick={handleReview}
            className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap transition-all"
            style={{ background: "rgba(234,179,8,0.15)", color: "#eab308", border: "1px solid rgba(234,179,8,0.25)" }}
          >
            <i className="ri-refresh-line text-[10px]" />
            Quick refresh
          </button>
          <button
            onClick={handleDismiss}
            className="px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap"
            style={{ background: "rgba(255,255,255,0.06)", color: "rgba(255,255,255,0.4)" }}
          >
            Not now
          </button>
        </div>
      </div>
    </div>
  );
}
