import { useState, useEffect } from "react";
import { usePalette } from "@/hooks/usePalette";
import { useAuth } from "@/contexts/AuthContext";

const STORAGE_KEY = "tester_onboarding_dismissed_v1";

interface ChecklistItem {
  id: string;
  icon: string;
  title: string;
  desc: string;
  color: string;
  storageKey: string;
  actionLabel?: string;
  actionType?: "navigate" | "scroll" | "external";
  actionTarget?: string; // tab name for navigate, element id for scroll
}

const CHECKLIST: ChecklistItem[] = [
  {
    id: "read_how",
    icon: "ri-book-read-line",
    title: "Read how testing works",
    desc: "Check the 'How testing works' panel at the bottom of this dashboard — it covers claim, test, pass/fail flow.",
    color: "#f97316",
    storageKey: "tester_check_read_how",
    actionLabel: "Scroll there",
    actionType: "scroll",
    actionTarget: "how-testing-works-panel",
  },
  {
    id: "claim_case",
    icon: "ri-hand-coin-line",
    title: "Claim your first test case",
    desc: "Go to Test Queue → pick any case → click 'Claim & Start Testing'. It'll lock to you for 24 hours.",
    color: "#eab308",
    storageKey: "tester_check_claimed",
    actionLabel: "Open Queue",
    actionType: "navigate",
    actionTarget: "queue",
  },
  {
    id: "try_toolbar",
    icon: "ri-test-tube-line",
    title: "Open the Tester Toolbar",
    desc: "Look for the 'Test' button in the navbar. It has session info, simulate role, quick bug filing, and state resets.",
    color: "var(--color-success)",
    storageKey: "tester_check_toolbar",
  },
  {
    id: "try_simulate",
    icon: "ri-eye-line",
    title: "Try simulating a tier",
    desc: "Toolbar → Simulate tab → pick Scout (Free) or Builder to see what different subscription tiers can see.",
    color: "#a78bfa",
    storageKey: "tester_check_simulate",
  },
  {
    id: "file_bug",
    icon: "ri-bug-line",
    title: "Know how to file a bug",
    desc: "If you find something broken that isn't a test case, use Toolbar → Session → 'Report a Bug', or go to Bug Reports tab.",
    color: "#ef4444",
    storageKey: "tester_check_filed_bug",
    actionLabel: "Bug Reports",
    actionType: "navigate",
    actionTarget: "bugs",
  },
  {
    id: "try_ux",
    icon: "ri-eye-line",
    title: "Check the UX Feedback tab",
    desc: "The UX / UI Feedback tab has structured task flows — real user scenarios to complete and give feedback on.",
    color: "#f97316",
    storageKey: "tester_check_ux",
    actionLabel: "Open UX tab",
    actionType: "navigate",
    actionTarget: "ux_feedback",
  },
];

export default function TesterOnboarding({
  onDismiss,
  onNavigate,
}: {
  onDismiss: () => void;
  onNavigate?: (tab: string) => void;
}) {
  const { profile } = useAuth();
  const palette = usePalette();
  const [checked, setChecked] = useState<Record<string, boolean>>({});

  const accent = palette.learn;
  const border = "#e0dbd0";
  const text = "#1c2b1e";
  const textMuted = "#6b7c6e";
  const textFaint = "#a0b0a4";

  // Load checked state from localStorage
  useEffect(() => {
    const state: Record<string, boolean> = {};
    CHECKLIST.forEach((item) => {
      state[item.id] = localStorage.getItem(item.storageKey) === "true";
    });
    setChecked(state);
  }, []);

  const toggle = (id: string, storageKey: string) => {
    const next = !checked[id];
    setChecked((prev) => ({ ...prev, [id]: next }));
    localStorage.setItem(storageKey, String(next));
  };

  const handleAction = (item: ChecklistItem, e: React.MouseEvent) => {
    e.stopPropagation();
    if (item.actionType === "navigate" && item.actionTarget && onNavigate) {
      onNavigate(item.actionTarget);
    } else if (item.actionType === "scroll" && item.actionTarget) {
      const el = document.getElementById(item.actionTarget);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }
  };

  const completedCount = Object.values(checked).filter(Boolean).length;
  const allDone = completedCount === CHECKLIST.length;

  return (
    <div className="rounded-2xl overflow-hidden" style={{ border: `1px solid ${accent}25`, background: `${accent}04` }}>
      {/* Header */}
      <div className="flex items-start justify-between px-5 py-4" style={{ borderBottom: `1px solid ${accent}15` }}>
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: `${accent}15`, border: `1px solid ${accent}25` }}>
            <i className="ri-rocket-line text-base" style={{ color: accent }} />
          </div>
          <div>
            <p className="text-sm font-black" style={{ color: text }}>
              Welcome{profile?.display_name ? `, ${profile.display_name.split(" ")[0]}` : ""}! Get started as a tester
            </p>
            <p className="text-[11px] mt-0.5" style={{ color: textMuted }}>
              {completedCount}/{CHECKLIST.length} steps completed
              {allDone ? " — you're all set!" : " — tick these off before your first session"}
            </p>
          </div>
        </div>
        <button
          onClick={onDismiss}
          className="flex items-center gap-1.5 text-[10px] font-semibold cursor-pointer whitespace-nowrap px-2 py-1 rounded-lg transition-colors"
          style={{ color: textFaint }}
          onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = text; }}
          onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = textFaint; }}
        >
          <i className="ri-close-line text-xs" />Dismiss
        </button>
      </div>

      {/* Progress bar */}
      <div className="px-5 pt-3">
        <div className="w-full h-1.5 rounded-full overflow-hidden" style={{ background: `${accent}15` }}>
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{ width: `${(completedCount / CHECKLIST.length) * 100}%`, background: accent }}
          />
        </div>
      </div>

      {/* Checklist */}
      <div className="px-5 py-4 grid grid-cols-1 sm:grid-cols-2 gap-2">
        {CHECKLIST.map((item) => {
          const isDone = checked[item.id];
          return (
            <button
              key={item.id}
              onClick={() => toggle(item.id, item.storageKey)}
              className="flex items-start gap-3 px-3 py-3 rounded-xl text-left transition-all cursor-pointer"
              style={{
                border: `1px solid ${isDone ? "rgba(34,197,94,0.25)" : border}`,
                background: isDone ? "rgba(34,197,94,0.05)" : "#fff",
              }}
              onMouseEnter={(e) => { if (!isDone) (e.currentTarget as HTMLElement).style.borderColor = `${item.color}30`; }}
              onMouseLeave={(e) => { if (!isDone) (e.currentTarget as HTMLElement).style.borderColor = border; }}
            >
              {/* Check circle */}
              <div
                className="w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5 transition-all"
                style={isDone
                  ? { background: "var(--color-success)", border: "1px solid #22c55e" }
                  : { background: "transparent", border: `1.5px solid ${border}` }
                }
              >
                {isDone && <i className="ri-check-line text-white text-[9px]" />}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5 mb-0.5">
                  <i className={`${item.icon} text-xs`} style={{ color: isDone ? "var(--color-success)" : item.color }} />
                  <p className="text-xs font-bold" style={{ color: isDone ? "#6b7c6e" : text }}>{item.title}</p>
                </div>
                <p className="text-[10px] leading-relaxed" style={{ color: isDone ? textFaint : textMuted }}>{item.desc}</p>
                {/* Action link */}
                {item.actionLabel && (item.actionType === "navigate" || item.actionType === "scroll") && (
                  <button
                    onClick={(e) => handleAction(item, e)}
                    className="mt-1.5 flex items-center gap-1 text-[10px] font-bold cursor-pointer transition-colors whitespace-nowrap"
                    style={{ color: item.color }}
                    onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.opacity = "0.75"; }}
                    onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.opacity = "1"; }}
                  >
                    {item.actionLabel} <i className="ri-arrow-right-line text-[9px]" />
                  </button>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {allDone && (
        <div className="px-5 pb-4">
          <div className="rounded-xl px-4 py-3 flex items-center gap-3" style={{ background: "rgba(34,197,94,0.08)", border: "1px solid rgba(34,197,94,0.2)" }}>
            <i className="ri-checkbox-circle-fill text-[var(--color-success)] text-lg flex-shrink-0" />
            <div>
              <p className="text-xs font-bold text-[var(--color-success)]">You're all set! Happy testing.</p>
              <p className="text-[10px] text-[var(--color-success)]">You can dismiss this checklist — it won't appear again unless you reset it.</p>
            </div>
            <button
              onClick={onDismiss}
              className="ml-auto px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap text-[var(--color-success)] bg-[color-mix(in_srgb,var(--color-success)_5%,transparent)] border border-[color-mix(in_srgb,var(--color-success)_20%,transparent)] hover:bg-[color-mix(in_srgb,var(--color-success)_10%,transparent)] transition-colors"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
