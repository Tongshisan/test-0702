import { useState, useEffect } from "react";
import { useWatt } from "@/contexts/WattContext";
import { useWattMemory, type WattTopic } from "@/hooks/useWattMemory";

const TOPIC_LABELS: Record<WattTopic, string> = {
  battery: "batteries", solar_panels: "solar panels", mppt: "MPPT",
  inverter: "inverters", cable_sizing: "cable sizing", regulations: "regulations",
  monitoring: "monitoring", loads: "loads", charging: "charging",
  troubleshooting: "troubleshooting",
};

const DEEP_DIVE_QUESTIONS: Record<WattTopic, string> = {
  battery: "You've asked about batteries a lot lately. Want me to do a full battery audit of your build — sizing, chemistry, BMS, and charging profile?",
  solar_panels: "You keep coming back to solar panels. Want me to run a full solar analysis — array sizing, orientation, shading, and seasonal performance?",
  mppt: "You've asked about MPPT several times. Want me to do a deep dive on your charge controller setup and optimise the settings for your array?",
  inverter: "Inverters keep coming up. Want me to review your inverter sizing, load compatibility, and wiring for your specific setup?",
  cable_sizing: "You've been asking about cable sizing a lot. Want me to audit every cable run in your build and flag anything undersized?",
  regulations: "Regulations keep coming up. Want me to give you a full compliance checklist for your build type and location?",
  monitoring: "You keep asking about monitoring. Want me to walk you through the best monitoring setup for your specific components?",
  loads: "Loads keep coming up. Want me to do a full load analysis — daily consumption, peak loads, and battery sizing recommendations?",
  charging: "Charging questions keep coming up. Want me to review your entire charging system — solar, alternator, shore power — and check for gaps?",
  troubleshooting: "You've been troubleshooting a lot lately. Want me to do a full system diagnostic and look for root causes?",
};

const TOPIC_ICONS: Record<WattTopic, string> = {
  battery: "ri-battery-charge-line", solar_panels: "ri-sun-line", mppt: "ri-cpu-line",
  inverter: "ri-flashlight-line", cable_sizing: "ri-git-branch-line", regulations: "ri-shield-check-line",
  monitoring: "ri-dashboard-line", loads: "ri-plug-2-line", charging: "ri-charging-pile-line",
  troubleshooting: "ri-bug-line",
};

export default function WattPatternNudge() {
  const { openWatt, isOpen } = useWatt();
  const memory = useWattMemory();
  const [visible, setVisible] = useState(false);
  const [activeTopic, setActiveTopic] = useState<WattTopic | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (isOpen || dismissed) return;
    const repeated = memory.getRepeatedTopics();
    if (repeated.length === 0) return;
    // Show after 8 seconds on page
    const timer = setTimeout(() => {
      setActiveTopic(repeated[0].topic);
      setVisible(true);
    }, 8000);
    return () => clearTimeout(timer);
  }, [memory, isOpen, dismissed]);

  useEffect(() => {
    if (isOpen) setVisible(false);
  }, [isOpen]);

  if (!visible || !activeTopic) return null;

  const handleAccept = () => {
    memory.markPatternDeepDiveOffered(activeTopic);
    setVisible(false);
    setDismissed(true);
    openWatt({ page: "pattern_nudge", question: DEEP_DIVE_QUESTIONS[activeTopic] });
  };

  const handleDismiss = () => {
    memory.markPatternDeepDiveOffered(activeTopic);
    setVisible(false);
    setDismissed(true);
  };

  const patternData = memory.patternCounts.find((p) => p.topic === activeTopic);
  const count = patternData?.count ?? 3;

  return (
    <div
      className="fixed bottom-24 right-6 z-[449] w-72 rounded-2xl overflow-hidden"
      style={{
        background: "#1a1c2b",
        border: "1px solid rgba(99,102,241,0.25)",
        boxShadow: "0 8px 32px color-mix(in srgb, #000 40%, transparent), 0 0 0 1px rgba(99,102,241,0.1)",
        animation: "patternNudgeIn 0.3s cubic-bezier(0.16,1,0.3,1)",
      }}
    >
      <style>{`
        @keyframes patternNudgeIn {
          from { opacity: 0; transform: translateY(12px) scale(0.96); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
      `}</style>

      <div className="p-4">
        <div className="flex items-start gap-3 mb-3">
          <div className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "rgba(200,134,10,0.12)" }}>
            <i className={`${TOPIC_ICONS[activeTopic]} text-sm`} style={{ color: "#c8860a" }} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-[10px] font-black uppercase tracking-widest mb-1" style={{ color: "#c8860a" }}>
              I noticed a pattern
            </p>
            <p className="text-xs text-white/80 leading-relaxed">
              You&apos;ve asked about <strong>{TOPIC_LABELS[activeTopic]}</strong> {count} times this week. Want a proper deep dive?
            </p>
          </div>
          <button onClick={handleDismiss} className="w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0 cursor-pointer" style={{ color: "rgba(255,255,255,0.3)" }}>
            <i className="ri-close-line text-xs" />
          </button>
        </div>

        <div className="flex gap-2">
          <button
            onClick={handleAccept}
            className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap transition-all"
            style={{ background: "rgba(200,134,10,0.15)", color: "#c8860a", border: "1px solid rgba(200,134,10,0.25)" }}
          >
            <i className="ri-search-eye-line text-[10px]" />
            Deep dive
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
