import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { loadAllSystemsAsync } from "@/lib/systemData";
import { fireConfetti } from "@/components/feature/CelebrationConfetti";
import { safeParseJson } from "@/lib/safeStorage";

const STORAGE_KEY = "offgrid_checklist_dismissed";
const COMPLETED_KEY = "offgrid_checklist_completed_v2";

interface ChecklistItem {
  id: string;
  icon: string;
  color: string;
  title: string;
  description: string;
  route: string;
  cta: string;
  why: string;
  checkFn?: () => Promise<boolean> | boolean;
}

interface Props {
  onDismiss?: () => void;
}

export default function NewUserChecklist({ onDismiss }: Props) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [dismissed, setDismissed] = useState(() => {
    try { return localStorage.getItem(STORAGE_KEY) === "1"; } catch { return false; }
  });
  const [completedIds, setCompletedIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [minimised, setMinimised] = useState(false);
  const [justCompleted, setJustCompleted] = useState<string | null>(null);
  const [showUpgradePrompt, setShowUpgradePrompt] = useState(false);

  const ITEMS: ChecklistItem[] = [
    {
      id: "skill_assessment",
      icon: "ri-bar-chart-box-line",
      color: "var(--color-learn)",
      title: "Take the skill assessment",
      description: "5 questions that detect your level and adapt everything to you.",
      route: "/learn",
      cta: "Start Assessment",
      why: "Beginner, intermediate, or expert — content depth auto-adjusts to you.",
      checkFn: async () => {
        if (!user) return false;
        const { data } = await supabase.from("user_skill_profiles").select("id").eq("user_id", user.id).maybeSingle();
        return !!data;
      },
    },
    {
      id: "create_system",
      icon: "ri-car-line",
      color: "#22c55e",
      title: "Create your first rig",
      description: "Name your van, boat, cabin, or shed and set your voltage.",
      route: "/rigs",
      cta: "Go to My Rigs",
      why: "This is your project home base — everything connects here.",
      checkFn: async () => {
        const systems = await loadAllSystemsAsync();
        return systems.length > 0;
      },
    },
    {
      id: "try_watt",
      icon: "ri-robot-line",
      color: "#0891b2",
      title: "Try Ask Watt",
      description: "Ask anything about your build. Watt knows your components, your trips, and the community.",
      route: "/rigs",
      cta: "Ask Watt",
      why: "Highlight any text on any page to ask — your build is the context.",
      checkFn: async () => {
        if (!user) return false;
        const { count } = await supabase.from("watt_messages").select("id", { count: "exact", head: true }).eq("user_id", user.id);
        return (count ?? 0) > 0;
      },
    },
    {
      id: "add_loads",
      icon: "ri-plug-line",
      color: "#f97316",
      title: "Add your loads",
      description: "List every appliance — fridge, lights, laptop, water pump.",
      route: "/rigs",
      cta: "Open Load Planner",
      why: "Your daily Wh usage drives every component recommendation.",
      checkFn: () => {
        try {
          const profiles = safeParseJson(localStorage.getItem("offgrid_load_profiles"), [] as unknown[]);
          return Array.isArray(profiles) && profiles.some((p: { dcLoads?: unknown[]; acLoads?: unknown[] }) =>
            (p.dcLoads?.length ?? 0) > 0 || (p.acLoads?.length ?? 0) > 0
          );
        } catch { return false; }
      },
    },
    {
      id: "ask_question",
      icon: "ri-question-answer-line",
      color: "var(--color-connect)",
      title: "Ask your first question",
      description: "Your build is attached automatically. Get answers from people with your exact gear.",
      route: "/community-hub",
      cta: "Ask Community",
      why: "Real members have solved the exact problems you're facing.",
      checkFn: async () => {
        if (!user) return false;
        const { count } = await supabase.from("community_questions").select("id", { count: "exact", head: true }).eq("user_id", user.id);
        return (count ?? 0) > 0;
      },
    },
    {
      id: "browse_builds",
      icon: "ri-group-line",
      color: "var(--color-build)",
      title: "Browse a build like yours",
      description: "See real specs, real photos, real costs from builders with your setup type.",
      route: "/community-rigs",
      cta: "Browse Builds",
      why: "Inspiration + proof that your build is possible.",
      checkFn: () => {
        try {
          return localStorage.getItem("offgrid_browsed_builds") === "1";
        } catch { return false; }
      },
    },
    {
      id: "run_wizard",
      icon: "ri-stack-line",
      color: "#a78bfa",
      title: "Run the Component Wizard",
      description: "Get your battery, solar, MPPT, and inverter sized for your exact setup.",
      route: "/components",
      cta: "Launch Wizard",
      why: "The wizard validates every component against your loads and location.",
      checkFn: async () => {
        if (!user) return false;
        const { count } = await supabase.from("component_selections").select("id", { count: "exact", head: true }).eq("user_id", user.id);
        return (count ?? 0) > 0;
      },
    },
  ];

  useEffect(() => {
    if (!user || dismissed) { setLoading(false); return; }
    Promise.all(
      ITEMS.map(async (item) => {
        const done = item.checkFn ? await item.checkFn() : false;
        return [item.id, done] as [string, boolean];
      })
    ).then((results) => {
      const doneSet = new Set(results.filter(([, done]) => done).map(([id]) => id));
      setCompletedIds(doneSet);
      setLoading(false);
    });
  }, [user]);

  // Celebration when a step completes
  useEffect(() => {
    if (justCompleted) {
      fireConfetti();
      const t = setTimeout(() => setJustCompleted(null), 3000);
      return () => clearTimeout(t);
    }
  }, [justCompleted]);

  // Show upgrade prompt after 3 steps
  useEffect(() => {
    if (completedIds.size >= 3 && !showUpgradePrompt) {
      const hasSeenUpgrade = localStorage.getItem("offgrid_upgrade_prompt_v1") === "1";
      if (!hasSeenUpgrade) {
        setShowUpgradePrompt(true);
        localStorage.setItem("offgrid_upgrade_prompt_v1", "1");
      }
    }
  }, [completedIds, showUpgradePrompt]);

  const handleDismiss = () => {
    try { localStorage.setItem(STORAGE_KEY, "1"); } catch { /* ignore */ }
    setDismissed(true);
    onDismiss?.();
  };

  const handleItemClick = (item: ChecklistItem) => {
    navigate(item.route);
  };

  if (!user || dismissed || loading) return null;

  const completedCount = completedIds.size;
  const allDone = completedCount === ITEMS.length;

  // Auto-dismiss if all done
  if (allDone) {
    handleDismiss();
    return null;
  }

  const progressPct = Math.round((completedCount / ITEMS.length) * 100);
  const nextItem = ITEMS.find((item) => !completedIds.has(item.id));

  return (
    <div
      className="rounded-2xl border overflow-hidden mb-6 transition-all duration-300"
      style={{ background: "#ffffff", borderColor: "#e0dbd0" }}
    >
      {/* Header */}
      <div
        className="flex items-center justify-between px-5 py-3 cursor-pointer"
        style={{ background: "linear-gradient(to right, rgba(45,106,79,0.04), rgba(249,115,22,0.03))", borderBottom: minimised ? "none" : "1px solid #f0ece4" }}
        onClick={() => setMinimised((v) => !v)}
      >
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "rgba(45,106,79,0.1)" }}>
            <i className="ri-rocket-2-line text-sm" style={{ color: "var(--color-learn)" }} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Getting Started</p>
              <span className="text-[10px] font-black px-2 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-learn) 10%, transparent)", color: "var(--color-learn)" }}>
                {completedCount}/{ITEMS.length}
              </span>
            </div>
            <p className="text-[10px]" style={{ color: "#a0b0a4" }}>
              {nextItem ? `Next: ${nextItem.title}` : "Almost there!"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {/* Progress bar */}
          <div className="w-24 h-1.5 rounded-full overflow-hidden hidden sm:block" style={{ background: "#e0dbd0" }}>
            <div
              className="h-full rounded-full transition-all duration-700"
              style={{ width: `${progressPct}%`, background: "linear-gradient(to right, var(--color-learn), var(--color-build))" }}
            />
          </div>
          <button
            onClick={(e) => { e.stopPropagation(); handleDismiss(); }}
            className="w-6 h-6 flex items-center justify-center rounded-lg cursor-pointer transition-colors"
            style={{ color: "#a0b0a4" }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "#6b7c6e"; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = "#a0b0a4"; }}
            title="Dismiss checklist"
          >
            <i className="ri-close-line text-xs" />
          </button>
          <i className={minimised ? "ri-arrow-down-s-line text-sm" : "ri-arrow-up-s-line text-sm"} style={{ color: "#a0b0a4" }} />
        </div>
      </div>

      {/* Checklist items */}
      {!minimised && (
        <div className="divide-y" style={{ borderColor: "#f0ece4" }}>
          {ITEMS.map((item) => {
            const done = completedIds.has(item.id);
            const isNext = nextItem?.id === item.id;
            return (
              <div
                key={item.id}
                className="flex items-center gap-4 px-5 py-3.5 transition-all"
                style={{ background: isNext && !done ? `${item.color}04` : "transparent" }}
              >
                {/* Check circle with pulse animation on complete */}
                <div
                  className="w-6 h-6 flex items-center justify-center rounded-full flex-shrink-0 transition-all"
                  style={{
                    background: done ? `${item.color}15` : "transparent",
                    border: `2px solid ${done ? item.color : "#e0dbd0"}`,
                    animation: justCompleted === item.id ? "checkPulse 0.5s ease-out" : "none",
                  }}
                >
                  {done && <i className="ri-check-line text-[10px]" style={{ color: item.color }} />}
                </div>

                {/* Icon */}
                <div
                  className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0"
                  style={{ background: done ? `${item.color}08` : `${item.color}12`, opacity: done ? 0.5 : 1 }}
                >
                  <i className={`${item.icon} text-sm`} style={{ color: item.color }} />
                </div>

                {/* Text */}
                <div className="flex-1 min-w-0">
                  <p
                    className="text-sm font-semibold"
                    style={{ color: done ? "#a0b0a4" : "#1c2b1e", textDecoration: done ? "line-through" : "none" }}
                  >
                    {item.title}
                  </p>
                  {!done && (
                    <>
                      <p className="text-[11px] mt-0.5" style={{ color: "#9aab9d" }}>{item.description}</p>
                      {isNext && (
                        <p className="text-[10px] mt-0.5 font-medium" style={{ color: item.color }}>
                          <i className="ri-information-line text-[9px] mr-0.5" />
                          {item.why}
                        </p>
                      )}
                    </>
                  )}
                </div>

                {/* CTA */}
                {!done && (
                  <button
                    onClick={() => handleItemClick(item)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-all whitespace-nowrap flex-shrink-0"
                    style={isNext
                      ? { background: item.color, color: "#fff" }
                      : { background: `${item.color}10`, color: item.color, border: `1px solid ${item.color}25` }
                    }
                    onMouseEnter={(e) => { if (!isNext) (e.currentTarget as HTMLElement).style.background = `${item.color}20`; }}
                    onMouseLeave={(e) => { if (!isNext) (e.currentTarget as HTMLElement).style.background = `${item.color}10`; }}
                  >
                    {item.cta}
                    <i className="ri-arrow-right-line text-[10px]" />
                  </button>
                )}
                {done && (
                  <span className="text-[10px] font-bold flex-shrink-0" style={{ color: item.color }}>Done</span>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Upgrade prompt */}
      {showUpgradePrompt && (
        <div className="px-5 py-3" style={{ background: "rgba(232,160,32,0.04)", borderTop: "1px solid rgba(232,160,32,0.15)" }}>
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "rgba(232,160,32,0.1)" }}>
              <i className="ri-vip-crown-line text-sm" style={{ color: "#e8a020" }} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>You're building fast — want more?</p>
              <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>Builder plan: unlimited systems, PDF exports, build journal.</p>
            </div>
            <button
              onClick={() => navigate("/pricing")}
              className="px-3 py-1.5 rounded-lg text-[10px] font-bold border cursor-pointer whitespace-nowrap transition-all"
              style={{ borderColor: "rgba(232,160,32,0.3)", color: "#e8a020", background: "rgba(232,160,32,0.06)" }}
            >
              See Plans
            </button>
          </div>
        </div>
      )}

      <style>{`
        @keyframes checkPulse {
          0% { transform: scale(1); }
          50% { transform: scale(1.3); }
          100% { transform: scale(1); }
        }
      `}</style>
    </div>
  );
}
