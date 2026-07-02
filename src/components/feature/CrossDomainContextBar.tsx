import { useState, useEffect } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { getActiveSystem } from "@/lib/systemData";
import { supabase } from "@/lib/supabase";
import { useWatt } from "@/contexts/WattContext";

interface SystemHealth {
  score: number;
  label: string;
  color: string;
}

interface ContextualAction {
  label: string;
  icon: string;
  to?: string;
  onClick?: () => void;
  color: string;
}

export default function CrossDomainContextBar() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { openWatt } = useWatt();
  const [health, setHealth] = useState<SystemHealth | null>(null);
  const [lifeStage, setLifeStage] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState(false);

  const activeSystem = getActiveSystem();

  // Load health score
  useEffect(() => {
    if (!user || !activeSystem) return;
    supabase
      .from("health_score_history")
      .select("score")
      .eq("system_id", activeSystem.id)
      .order("recorded_at", { ascending: false })
      .limit(1)
      .maybeSingle()
      .then(({ data }) => {
        if (data) {
          const score = (data as { score: number }).score;
          setHealth({
            score,
            label: score >= 80 ? "Healthy" : score >= 60 ? "Fair" : "Needs Attention",
            color: score >= 80 ? "#22c55e" : score >= 60 ? "#e8a020" : "#ef4444",
          });
        }
      });
  }, [user, activeSystem]);

  // Load life stage from skill profile
  useEffect(() => {
    if (!user) return;
    supabase
      .from("user_skill_profiles")
      .select("life_stage")
      .eq("user_id", user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (data) {
          const stage = (data as { life_stage?: string }).life_stage;
          if (stage) setLifeStage(stage);
        }
      });
  }, [user]);

  if (!user || !activeSystem) return null;

  // Determine contextual action based on current page
  const getContextualAction = (): ContextualAction | null => {
    if (pathname.startsWith("/learn")) {
      return {
        label: "Ask Watt about this",
        icon: "ri-robot-line",
        onClick: () => openWatt({ page: pathname, question: "Explain this section using my build" }),
        color: "var(--color-learn)",
      };
    }
    if (pathname.startsWith("/trip")) {
      return {
        label: "Check my system here",
        icon: "ri-road-map-line",
        onClick: () => openWatt({ page: pathname, question: "Will my system cope at this destination?" }),
        color: "#f97316",
      };
    }
    if (pathname.startsWith("/community")) {
      return {
        label: "Draft with Watt",
        icon: "ri-sparkling-line",
        onClick: () => openWatt({ page: pathname, question: "Help me draft a post about my rig" }),
        color: "#e8a020",
      };
    }
    if (pathname.startsWith("/support")) {
      return {
        label: "Ask Watt first",
        icon: "ri-robot-line",
        onClick: () => openWatt({ page: pathname }),
        color: "var(--color-build)",
      };
    }
    return null;
  };

  const contextualAction = getContextualAction();

  return (
    <div
      className="fixed top-[62px] left-0 right-0 z-[30] transition-all duration-200"
      style={{
        background: collapsed ? "rgba(248,246,241,0.95)" : "#fff",
        borderBottom: "1px solid #e0dbd0",
        backdropFilter: "blur(12px)",
      }}
    >
      <div className="max-w-6xl mx-auto px-4 md:px-6">
        <div className="flex items-center gap-3 py-2">
          {/* Build badge */}
          <div className="flex items-center gap-2 flex-shrink-0">
            <div
              className="w-5 h-5 rounded-md flex items-center justify-center"
              style={{ background: activeSystem.color + "20", border: `1px solid ${activeSystem.color}40` }}
            >
              <i className="ri-stack-line text-[10px]" style={{ color: activeSystem.color }} />
            </div>
            <span className="text-xs font-bold" style={{ color: "#1c2b1e" }}>
              {activeSystem.name}
            </span>
            <span className="text-[10px] px-1.5 py-0.5 rounded-md" style={{ background: "#f0ece4", color: "#6b7c6e" }}>
              {activeSystem.voltage}V
            </span>
          </div>

          {/* Divider */}
          <div className="w-px h-4 flex-shrink-0" style={{ background: "#e0dbd0" }} />

          {/* Health score */}
          {health && (
            <Link
              to="/rigs"
              className="flex items-center gap-1.5 flex-shrink-0 cursor-pointer group"
            >
              <div className="w-3 h-3 rounded-full" style={{ background: health.color }} />
              <span className="text-[10px] font-bold" style={{ color: health.color }}>
                {health.score}%
              </span>
              <span className="text-[10px] hidden sm:inline" style={{ color: "#a0b0a4" }}>
                {health.label}
              </span>
            </Link>
          )}

          {/* Life stage */}
          {lifeStage && (
            <>
              <div className="w-px h-4 flex-shrink-0 hidden sm:block" style={{ background: "#e0dbd0" }} />
              <span
                className="text-[10px] font-bold px-1.5 py-0.5 rounded-md hidden sm:inline-block"
                style={{
                  background:
                    lifeStage === "planning"
                      ? "rgba(56,189,248,0.1)"
                      : lifeStage === "building"
                        ? "rgba(249,115,22,0.1)"
                        : lifeStage === "living"
                          ? "rgba(34,197,94,0.1)"
                          : "rgba(239,68,68,0.1)",
                  color:
                    lifeStage === "planning"
                      ? "#38bdf8"
                      : lifeStage === "building"
                        ? "#f97316"
                        : lifeStage === "living"
                          ? "#22c55e"
                          : "#ef4444",
                }}
              >
                {lifeStage.charAt(0).toUpperCase() + lifeStage.slice(1)}
              </span>
            </>
          )}

          {/* Spacer */}
          <div className="flex-1" />

          {/* Contextual action */}
          {contextualAction && !collapsed && (
            <button
              onClick={contextualAction.onClick}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-bold transition-all cursor-pointer whitespace-nowrap"
              style={{
                background: contextualAction.color + "12",
                color: contextualAction.color,
                border: `1px solid ${contextualAction.color}25`,
              }}
            >
              <i className={`${contextualAction.icon} text-[10px]`} />
              {contextualAction.label}
            </button>
          )}

          {/* Collapse toggle */}
          <button
            onClick={() => setCollapsed((v) => !v)}
            className="w-6 h-6 flex items-center justify-center rounded-md cursor-pointer flex-shrink-0"
            style={{ color: "#a0b0a4" }}
            title={collapsed ? "Expand" : "Collapse"}
          >
            <i className={`${collapsed ? "ri-arrow-down-s-line" : "ri-arrow-up-s-line"} text-xs`} />
          </button>
        </div>
      </div>
    </div>
  );
}