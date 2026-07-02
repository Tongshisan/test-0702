import { useState, useEffect, useCallback } from "react";
import { useLocation } from "react-router-dom";
import { useWatt } from "@/contexts/WattContext";
import { getActiveSystem } from "@/lib/systemData";
import { useWattMemory } from "@/hooks/useWattMemory";
import { safeParseJson } from "@/lib/safeStorage";

interface NudgeConfig {
  question: string;
  label: string;
  icon: string;
  color: string;
  delay: number; // ms before showing
}

const PAGE_NUDGES: Record<string, NudgeConfig[]> = {
  "/trip-mode": [
    { question: "Want me to check if your system will cope at this destination?", label: "Check my system here", icon: "ri-road-map-line", color: "var(--color-warning)", delay: 4000 },
    { question: "Should I analyse your power budget for this trip?", label: "Analyse power budget", icon: "ri-calculator-line", color: "#38bdf8", delay: 8000 },
  ],
  "/trip-planner": [
    { question: "Want me to suggest an optimal route based on solar data?", label: "Optimise route", icon: "ri-route-line", color: "var(--color-warning)", delay: 5000 },
    { question: "Should I check if your battery will last the whole trip?", label: "Check battery viability", icon: "ri-battery-charge-line", color: "var(--color-success)", delay: 10000 },
  ],
  "/learn-hub": [
    { question: "Want me to explain any of these concepts using your actual build as an example?", label: "Explain with my build", icon: "ri-robot-line", color: "var(--color-learn)", delay: 5000 },
    { question: "Should I quiz you on what you've been reading?", label: "Quiz me", icon: "ri-question-line", color: "var(--color-learn)", delay: 12000 },
  ],
  "/electrical-basics": [
    { question: "Want me to explain these fundamentals using your actual build specs?", label: "Explain with my build", icon: "ri-robot-line", color: "var(--color-learn)", delay: 6000 },
    { question: "Should I check if your current setup follows these basics?", label: "Check my setup", icon: "ri-stethoscope-line", color: "var(--color-build)", delay: 15000 },
  ],
  "/electrical-deep-dive": [
    { question: "This is advanced content — want me to highlight the parts most relevant to your build?", label: "Show relevant sections", icon: "ri-search-line", color: "var(--color-learn)", delay: 5000 },
  ],
  "/community-hub": [
    { question: "Want me to help you draft a post about your build?", label: "Draft a post", icon: "ri-sparkling-line", color: "#e8a020", delay: 6000 },
    { question: "Should I find community posts similar to your build setup?", label: "Find similar builds", icon: "ri-search-line", color: "#0891b2", delay: 12000 },
  ],
  "/support-hub": [
    { question: "Describe your issue and I'll diagnose it before you create a ticket.", label: "Diagnose my issue", icon: "ri-stethoscope-line", color: "var(--color-build)", delay: 3000 },
    { question: "Want me to search the knowledge base for similar issues?", label: "Search KB", icon: "ri-book-open-line", color: "var(--color-build)", delay: 8000 },
  ],
  "/components": [
    { question: "Want me to check if these components are compatible with your existing setup?", label: "Check compatibility", icon: "ri-cpu-line", color: "#0891b2", delay: 5000 },
    { question: "Should I review your selections and flag any sizing issues?", label: "Review selections", icon: "ri-shield-check-line", color: "var(--color-success)", delay: 12000 },
  ],
  "/rigs": [
    { question: "Want me to review your load profile and flag anything that looks off?", label: "Review my loads", icon: "ri-plug-2-line", color: "var(--color-success)", delay: 6000 },
    { question: "Should I suggest common loads for your build type?", label: "Suggest loads", icon: "ri-lightbulb-line", color: "#e8a020", delay: 12000 },
  ],
  "/cable-checker": [
    { question: "Want me to explain the cable sizing results for your specific run?", label: "Explain my results", icon: "ri-git-branch-line", color: "var(--color-warning)", delay: 4000 },
    { question: "Should I check if your other cable runs are sized correctly too?", label: "Check all cables", icon: "ri-stack-line", color: "#0891b2", delay: 10000 },
  ],
  "/rigs": [
    { question: "Want me to review your system configuration for any issues?", label: "Review my system", icon: "ri-stethoscope-line", color: "var(--color-build)", delay: 4000 },
    { question: "Should I suggest the next component you should add?", label: "Suggest next step", icon: "ri-arrow-up-circle-line", color: "#e8a020", delay: 9000 },
    { question: "Want me to check if your setup profile is complete?", label: "Check completeness", icon: "ri-checkbox-circle-line", color: "var(--color-success)", delay: 12000 },
    { question: "Want me to find the best solar locations near you?", label: "Find solar spots", icon: "ri-map-pin-line", color: "var(--color-warning)", delay: 15000 },
    { question: "Want me to explain your health score and what to improve?", label: "Explain health score", icon: "ri-heart-pulse-line", color: "var(--color-danger)", delay: 18000 },
    { question: "Should I suggest a daily check-in routine for your system?", label: "Suggest routine", icon: "ri-calendar-check-line", color: "var(--color-success)", delay: 21000 },
  ],
  "/upgrade-planner": [
    { question: "Want me to prioritise your upgrades based on impact?", label: "Prioritise upgrades", icon: "ri-bar-chart-line", color: "#e8a020", delay: 4000 },
  ],
  "/build-journal": [
    { question: "Want me to suggest what to log based on your recent activity?", label: "Suggest log entry", icon: "ri-book-open-line", color: "var(--color-learn)", delay: 5000 },
  ],
  "/monitoring-connect": [
    { question: "Having trouble connecting? Let me troubleshoot your setup.", label: "Troubleshoot connection", icon: "ri-wifi-line", color: "var(--color-warning)", delay: 4000 },
  ],
  "/installer-hub": [
    { question: "Want me to help you prepare questions for your installer?", label: "Prepare questions", icon: "ri-question-answer-line", color: "#0891b2", delay: 5000 },
  ],
  "/new-rig": [
    { question: "Not sure what to pick? Tell me your situation and I'll suggest the best starting path.", label: "Help me choose", icon: "ri-compass-3-line", color: "#c8860a", delay: 6000 },
  ],
  "/pricing": [
    { question: "Want me to explain which plan fits your build best?", label: "Plan recommendation", icon: "ri-vip-crown-line", color: "var(--color-success)", delay: 4000 },
  ],
  "/public-rig/:code": [
    { question: "Want to create your own rig like this one?", label: "Build my rig", icon: "ri-hammer-line", color: "var(--color-success)", delay: 5000 },
  ],
  "/glossary": [
    { question: "Want me to explain any term using your build as context?", label: "Explain with my build", icon: "ri-robot-line", color: "var(--color-learn)", delay: 6000 },
  ],
  "/faq": [
    { question: "Can't find your question? Ask me and I'll find the answer.", label: "Ask Watt", icon: "ri-robot-line", color: "var(--color-build)", delay: 5000 },
  ],
  "/troubleshooting": [
    { question: "Describe your symptoms and I'll guide you through diagnosis.", label: "Start diagnosis", icon: "ri-stethoscope-line", color: "var(--color-danger)", delay: 3000 },
  ],
  "/regulations": [
    { question: "Want me to highlight the regulations most relevant to your build type?", label: "Show relevant regs", icon: "ri-search-line", color: "var(--color-learn)", delay: 5000 },
  ],
  "/buyers-guide": [
    { question: "Want me to recommend products based on your build specs?", label: "Get recommendations", icon: "ri-shopping-cart-line", color: "#e8a020", delay: 5000 },
  ],
  "/fault-codes": [
    { question: "Got a fault code? Tell me the brand and code and I'll explain it.", label: "Explain my fault code", icon: "ri-error-warning-line", color: "var(--color-danger)", delay: 3000 },
  ],
};

const NUDGE_DISMISSED_KEY = "watt_nudge_dismissed_v1";

function getDismissedNudges(): Set<string> {
  const raw = localStorage.getItem(NUDGE_DISMISSED_KEY);
  return new Set(safeParseJson(raw, [] as string[]));
}

function dismissNudge(key: string) {
  let dismissed: Set<string>;
  try {
    dismissed = getDismissedNudges();
    dismissed.add(key);
    localStorage.setItem(NUDGE_DISMISSED_KEY, JSON.stringify([...dismissed]));
  } catch { /* ignore */ return; }
  // Also sync to cloud if user is logged in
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
      saveDismissedSet(userId, "watt_nudge_dismissed", dismissed).catch(() => {});
    });
  }
}

// ── System-state nudges (ambient intelligence) ───────────────────────────────
function useSystemStateNudge(): NudgeConfig | null {
  const memory = useWattMemory();
  const activeSystem = getActiveSystem();

  if (!activeSystem) return null;

  const ec = activeSystem.existingComponents ?? {};
  const battery = (ec as Record<string, Record<string, unknown>>).battery;
  const panels = (ec as Record<string, Record<string, unknown>>).panels;

  // Check if loads have changed since last Watt conversation
  const lastLoadCheck = memory.pageHistory.find((h) => h.page === "loads");
  const loadsChangedKey = `offgrid_loads_last_watt_check_${activeSystem.id}`;
  let loadsChanged = false;
  try {
    const lastCheck = localStorage.getItem(loadsChangedKey);
    const loadsKey = Object.keys(localStorage).find((k) => k.startsWith("offgrid_loads_"));
    if (loadsKey && lastCheck) {
      const loadsTs = parseInt(lastCheck);
      const loadsData = localStorage.getItem(loadsKey);
      if (loadsData) {
        const parsed = safeParseJson(loadsData, null) as { updatedAt?: number } | null;
        const lastModified = parsed?.updatedAt ?? 0;
        loadsChanged = lastModified > loadsTs && Date.now() - loadsTs > 86400000;
      }
    }
  } catch { /* ignore */ }

  if (loadsChanged && !lastLoadCheck) {
    return {
      question: "Your loads have changed since I last looked at your system. Want me to re-check your battery sizing?",
      label: "Re-check battery sizing",
      icon: "ri-battery-charge-line",
      color: "#e8a020",
      delay: 3000,
    };
  }

  // Battery undersized warning (rough heuristic)
  if (battery && panels) {
    const battAh = (battery.ah as number ?? 0) * (battery.qty as number ?? 1);
    const panelW = (panels.watts as number ?? 0) * (panels.qty as number ?? 1);
    const voltage = activeSystem.voltage ?? 12;
    const battWh = battAh * voltage;
    const dailyGenWh = panelW * 4; // rough 4 peak sun hours
    // If battery < 1 day of generation, flag it
    if (battWh > 0 && dailyGenWh > 0 && battWh < dailyGenWh * 0.8) {
      const alreadyFlagged = memory.recentTopics.includes("battery") && memory.conversationCount > 2;
      if (!alreadyFlagged) {
        return {
          question: `Your ${battAh}Ah battery might be undersized for your ${panelW}W solar array. Want me to check the numbers?`,
          label: "Check battery sizing",
          icon: "ri-battery-2-charge-line",
          color: "var(--color-danger)",
          delay: 5000,
        };
      }
    }
  }

  return null;
}

export default function ProactiveWattNudge() {
  const { pathname } = useLocation();
  const { openWatt, isOpen } = useWatt();
  const [nudge, setNudge] = useState<NudgeConfig | null>(null);
  const [visible, setVisible] = useState(false);
  const activeSystem = getActiveSystem();
  const systemStateNudge = useSystemStateNudge();

  // Show system-state nudge first if one exists
  useEffect(() => {
    if (isOpen || !systemStateNudge || visible) return;
    const dismissed = getDismissedNudges();
    const key = `system_state:${systemStateNudge.label}`;
    if (dismissed.has(key)) return;
    const timer = setTimeout(() => {
      setNudge(systemStateNudge);
      setVisible(true);
    }, systemStateNudge.delay);
    return () => clearTimeout(timer);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [systemStateNudge?.label, isOpen]);

  const showNudge = useCallback(() => {
    if (isOpen || !activeSystem) return;

    const nudges = PAGE_NUDGES[pathname];
    if (!nudges || nudges.length === 0) return;

    const dismissed = getDismissedNudges();
    const available = nudges.filter((n) => !dismissed.has(`${pathname}:${n.label}`));
    if (available.length === 0) return;

    const chosen = available[0];
    const timer = setTimeout(() => {
      setNudge(chosen);
      setVisible(true);
    }, chosen.delay);

    return () => clearTimeout(timer);
  }, [pathname, isOpen, activeSystem]);

  useEffect(() => {
    setVisible(false);
    setNudge(null);
    const cleanup = showNudge();
    return cleanup;
  }, [pathname, showNudge]);

  // Hide when Watt opens
  useEffect(() => {
    if (isOpen) setVisible(false);
  }, [isOpen]);

  const handleAccept = () => {
    if (!nudge) return;
    dismissNudge(`${pathname}:${nudge.label}`);
    setVisible(false);
    openWatt({ page: pathname, question: nudge.question });
  };

  const handleDismiss = () => {
    if (!nudge) return;
    dismissNudge(`${pathname}:${nudge.label}`);
    setVisible(false);
  };

  if (!visible || !nudge) return null;

  return (
    <div
      className="fixed bottom-24 right-6 z-[450] w-72 rounded-2xl overflow-hidden transition-all"
      style={{
        background: "#1c2b1e",
        border: `1px solid ${nudge.color}30`,
        boxShadow: `0 8px 32px color-mix(in srgb, #000 40%, transparent), 0 0 0 1px ${nudge.color}15`,
        animation: "wattNudgeIn 0.3s cubic-bezier(0.16,1,0.3,1)",
      }}
    >
      <style>{`
        @keyframes wattNudgeIn {
          from { opacity: 0; transform: translateY(12px) scale(0.96); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
      `}</style>

      <div className="p-4">
        <div className="flex items-start gap-3 mb-3">
          <div
            className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0"
            style={{ background: `${nudge.color}18` }}
          >
            <i className="ri-robot-line text-sm" style={{ color: nudge.color }} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-[10px] font-black uppercase tracking-widest mb-1" style={{ color: `${nudge.color}` }}>
              Watt suggests
            </p>
            <p className="text-xs text-white/80 leading-relaxed">{nudge.question}</p>
          </div>
          <button
            onClick={handleDismiss}
            className="w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0 cursor-pointer"
            style={{ color: "rgba(255,255,255,0.3)" }}
          >
            <i className="ri-close-line text-xs" />
          </button>
        </div>

        <div className="flex gap-2">
          <button
            onClick={handleAccept}
            className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap transition-all"
            style={{ background: nudge.color, color: "#fff" }}
          >
            <i className={`${nudge.icon} text-[10px]`} />
            {nudge.label}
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
