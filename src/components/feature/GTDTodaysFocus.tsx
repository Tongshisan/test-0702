/**
 * GTDTodaysFocus — surfaces the single most important next action on the home dashboard.
 * Reads from localStorage next actions, shows the top one with a focus button.
 */
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { loadAllSystems, getActiveSystemId, getDisplayName, SYSTEM_TYPE_META } from "@/lib/systemData";
import GTDFocusMode from "@/components/feature/GTDFocusMode";
import { safeParseJson } from "@/lib/safeStorage";

interface NextActionEntry {
  projectId: string;
  projectName: string;
  projectType: string;
  action: string;
  context?: string;
}

function loadTodaysFocus(): NextActionEntry | null {
  try {
    // 1. Check offgrid_next_actions (project-hub next actions)
    const raw = localStorage.getItem("offgrid_next_actions");
    if (raw) {
      const map = safeParseJson(raw, {} as Record<string, string>);
      const systems = loadAllSystems();
      const activeId = getActiveSystemId() ?? systems[0]?.id;
      if (activeId && map[activeId]) {
        const sys = systems.find((s) => s.id === activeId);
        if (sys) return { projectId: activeId, projectName: getDisplayName(sys), projectType: sys.type, action: map[activeId] };
      }
      for (const sys of systems) {
        if (map[sys.id]) return { projectId: sys.id, projectName: getDisplayName(sys), projectType: sys.type, action: map[sys.id] };
      }
    }

    // 2. Fall back to GTD inbox — find the first unprocessed item marked as "next action"
    const inboxRaw = localStorage.getItem("offgrid_gtd_inbox");
    if (inboxRaw) {
      const items = safeParseJson(inboxRaw, [] as Array<{ id: string; text: string; processed: boolean; destination?: string; created_at: string }>);
      const nextAction = items.find((i) => !i.processed && i.destination === "next_action");
      if (nextAction) {
        return { projectId: "gtd-inbox", projectName: "GTD Inbox", projectType: "van", action: nextAction.text };
      }
      // Also surface the oldest unprocessed item as a reminder
      const oldest = items.filter((i) => !i.processed).sort((a, b) => a.created_at.localeCompare(b.created_at))[0];
      if (oldest) {
        return { projectId: "gtd-inbox", projectName: "Inbox (unprocessed)", projectType: "van", action: oldest.text };
      }
    }
    return null;
  } catch { return null; }
}

function loadInboxCount(): number {
  try {
    const raw = localStorage.getItem("offgrid_gtd_inbox");
    const items = safeParseJson(raw, [] as { processed: boolean }[]);
    return items.filter((i) => !i.processed).length;
  } catch { return 0; }
}

export default function GTDTodaysFocus() {
  const navigate = useNavigate();
  const [focus, setFocus] = useState<NextActionEntry | null>(null);
  const [inboxCount, setInboxCount] = useState(0);
  const [focusModeOpen, setFocusModeOpen] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    setFocus(loadTodaysFocus());
    setInboxCount(loadInboxCount());
  }, []);

  // Listen for storage changes (when user sets a next action)
  useEffect(() => {
    const handler = () => {
      setFocus(loadTodaysFocus());
      setInboxCount(loadInboxCount());
    };
    window.addEventListener("storage", handler);
    return () => window.removeEventListener("storage", handler);
  }, []);

  if (dismissed) return null;

  const meta = focus ? (SYSTEM_TYPE_META[focus.projectType] ?? SYSTEM_TYPE_META.van) : null;

  return (
    <>
      <div className="rounded-2xl border overflow-hidden" style={{ background: "var(--color-surface)", borderColor: "var(--color-surface-border)" }}>
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b" style={{ borderColor: "var(--color-surface-muted)" }}>
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 flex items-center justify-center rounded-lg" style={{ background: "color-mix(in srgb, var(--color-learn) 10%, transparent)" }}>
              <i className="ri-focus-3-line text-xs" style={{ color: "var(--color-learn)" }} />
            </div>
            <p className="text-xs font-extrabold" style={{ color: "var(--color-ink)" }}>Today's Focus</p>
          </div>
          <div className="flex items-center gap-2">
            {inboxCount > 0 && (
              <button
                onClick={() => window.dispatchEvent(new CustomEvent("offgrid:open-gtd-inbox"))}
                className="flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap"
                style={{ background: "rgba(239,68,68,0.08)", color: "#ef4444", border: "1px solid rgba(239,68,68,0.2)" }}
              >
                <i className="ri-inbox-line text-[9px]" />
                {inboxCount} to process
              </button>
            )}
            <button
              onClick={() => navigate("/tasks") }
              className="text-[10px] font-bold cursor-pointer whitespace-nowrap"
              style={{ color: "var(--color-learn)" }}
            >
              All actions
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="px-5 py-4">
          {focus ? (
            <div className="flex items-start gap-3">
              {/* Project indicator */}
              {meta && (
                <div className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0 mt-0.5" style={{ background: `${meta.color}12` }}>
                  <i className={`${meta.icon} text-sm`} style={{ color: meta.color }} />
                </div>
              )}
              <div className="flex-1 min-w-0">
                <p className="text-[10px] font-bold mb-1" style={{ color: "#9a9a8a" }}>{focus.projectName}</p>
                <p className="text-sm font-bold leading-snug" style={{ color: "var(--color-ink)" }}>{focus.action}</p>
                <div className="flex items-center gap-2 mt-2 flex-wrap">
                  <button
                    onClick={() => setFocusModeOpen(true)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer whitespace-nowrap transition-all"
                    style={{ background: "color-mix(in srgb, var(--color-learn) 10%, transparent)", color: "var(--color-learn)", border: "1px solid color-mix(in srgb, var(--color-learn) 20%, transparent)" }}
                  >
                    <i className="ri-timer-line text-[10px]" />Focus mode
                  </button>
                  <button
                    onClick={() => {
                      // Mark done — clear this next action
                      try {
                        const raw = localStorage.getItem("offgrid_next_actions");
                        const map = safeParseJson(raw, {} as Record<string, string>);
                        delete map[focus.projectId];
                        localStorage.setItem("offgrid_next_actions", JSON.stringify(map));
                        setFocus(loadTodaysFocus());
                      } catch { /* ignore */ }
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer whitespace-nowrap transition-all"
                    style={{ background: "rgba(34,197,94,0.08)", color: "var(--color-success)", border: "1px solid rgba(34,197,94,0.2)" }}
                  >
                    <i className="ri-check-line text-[10px]" />Done
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "#f5f2ec" }}>
                <i className="ri-focus-3-line text-sm" style={{ color: "#c0c8be" }} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold" style={{ color: "#9a9a8a" }}>No next action set</p>
                <p className="text-[11px]" style={{ color: "#c0c8be" }}>Set one in your Project Hub to see it here</p>
              </div>
              <button
                onClick={() => navigate("/tasks") }
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap flex-shrink-0"
                style={{ background: "color-mix(in srgb, var(--color-learn) 8%, transparent)", color: "var(--color-learn)", border: "1px solid color-mix(in srgb, var(--color-learn) 20%, transparent)" }}
              >
                Set focus
              </button>
            </div>
          )}
        </div>
      </div>

      <GTDFocusMode
        open={focusModeOpen}
        onClose={() => setFocusModeOpen(false)}
        nextAction={focus?.action}
        projectName={focus?.projectName}
        onComplete={() => {
          try {
            const raw = localStorage.getItem("offgrid_next_actions");
            const map = safeParseJson(raw, {} as Record<string, string>);
            if (focus) delete map[focus.projectId];
            localStorage.setItem("offgrid_next_actions", JSON.stringify(map));
            setFocus(loadTodaysFocus());
          } catch { /* ignore */ }
        }}
      />
    </>
  );
}
