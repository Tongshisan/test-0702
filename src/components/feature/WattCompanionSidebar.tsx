/**
 * WattCompanionSidebar — Your companion on every tool page
 *
 * Embodies all 7 personas in a contextual sidebar that appears
 * on key tool pages (loads, component-wizard, trip-planner).
 *
 * Not a chatbot. Not a help panel. A companion who:
 *   - Knows what you're doing right now
 *   - Offers relevant guidance without being asked
 *   - Celebrates your wins
 *   - Connects you to members like you
 *   - Makes the product feel alive
 */

import { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useWatt } from "@/contexts/WattContext";
import { usePalette } from "@/hooks/usePalette";
import { supabase } from "@/lib/supabase";
import { getActiveSystem, type OffGridSystem } from "@/lib/systemData";
import { safeParseJson } from "@/lib/safeStorage";

// ── Types ────────────────────────────────────────────────────────────────────

export type CompanionPersona =
  | "consultant"
  | "electrician"
  | "friend"
  | "connector"
  | "travel"
  | "mentor"
  | "guru";

interface CompanionInsight {
  id: string;
  persona: CompanionPersona;
  icon: string;
  color: string;
  title: string;
  message: string;
  actionLabel: string;
  actionPath?: string;
  wattQuestion?: string;
  priority: number;
}

interface Props {
  page: "loads" | "component-wizard" | "trip-planner" | "cable-checker" | "dashboard";
  system?: OffGridSystem | null;
  extraContext?: Record<string, unknown>;
}

// ── Persona Config ─────────────────────────────────────────────────────────

const PERSONA_META: Record<CompanionPersona, { label: string; icon: string; color: string; bg: string }> = {
  consultant:  { label: "Consultant",  icon: "ri-briefcase-line",   color: "#0891b2", bg: "rgba(8,145,178,0.06)" },
  electrician: { label: "Electrician", icon: "ri-flashlight-line",  color: "#f97316", bg: "rgba(249,115,22,0.06)" },
  friend:      { label: "Friend",      icon: "ri-heart-3-line",     color: "#ec4899", bg: "rgba(236,72,153,0.06)" },
  connector:   { label: "Connector",   icon: "ri-group-line",       color: "#8b5cf6", bg: "rgba(139,92,246,0.06)" },
  travel:      { label: "Travel Guide",icon: "ri-compass-3-line",   color: "#22c55e", bg: "rgba(34,197,94,0.06)" },
  mentor:      { label: "Mentor",      icon: "ri-graduation-cap-line",color: "#eab308", bg: "rgba(234,179,8,0.06)" },
  guru:        { label: "Guru",        icon: "ri-sparkling-line",   color: "#ef4444", bg: "rgba(239,68,68,0.06)" },
};

// ── Insight Generators ───────────────────────────────────────────────────

function generateInsights(
  page: Props["page"],
  system: OffGridSystem | null,
  extraContext?: Record<string, unknown>
): CompanionInsight[] {
  const insights: CompanionInsight[] = [];

  // ── LOADS PAGE ──
  if (page === "loads") {
    const dcCount = (extraContext?.dcCount as number) ?? 0;
    const acCount = (extraContext?.acCount as number) ?? 0;
    const totalWh = (extraContext?.totalWh as number) ?? 0;

    // Consultant: Missing common loads
    if (dcCount + acCount < 5) {
      insights.push({
        id: "loads-missing-common",
        persona: "consultant",
        icon: "ri-lightbulb-line",
        color: PERSONA_META.consultant.color,
        title: "Missing something?",
        message: "95% of van builds include a fridge. Most people also forget LED lights and phone chargers. Want me to suggest common loads?",
        actionLabel: "Suggest loads",
        wattQuestion: "What are the most commonly forgotten loads for a van build?",
        priority: 7,
      });
    }

    // Consultant: Load sizing tip
    if (totalWh > 0 && totalWh < 500) {
      insights.push({
        id: "loads-low-wh",
        persona: "consultant",
        icon: "ri-information-line",
        color: PERSONA_META.consultant.color,
        title: "Low energy budget",
        message: `Your total is ${Math.round(totalWh)}Wh/day. That's quite lean — are you sure you've added everything? A typical van runs 1,500-3,000Wh/day.`,
        actionLabel: "Check common loads",
        wattQuestion: "My load budget seems low. What am I probably missing?",
        priority: 6,
      });
    }

    // Electrician: Cable sizing reminder
    if (dcCount + acCount > 0) {
      insights.push({
        id: "loads-cable-next",
        persona: "electrician",
        icon: "ri-git-branch-line",
        color: PERSONA_META.electrician.color,
        title: "Next: cable sizing",
        message: "Once your loads are set, the next critical step is checking your cable sizes. Undersized cables are the #1 cause of voltage drop issues.",
        actionLabel: "Check cables",
        actionPath: "/cable-checker",
        priority: 5,
      });
    }

    // Friend: Milestone
    if (dcCount + acCount >= 10) {
      insights.push({
        id: "loads-milestone",
        persona: "friend",
        icon: "ri-trophy-line",
        color: PERSONA_META.friend.color,
        title: "10 loads configured!",
        message: "That's a solid energy budget. You're building something real here. Want to share this milestone?",
        actionLabel: "Share progress",
        actionPath: "/community-hub?tab=feed&action=share-milestone",
        priority: 8,
      });
    }
  }

  // ── COMPONENT WIZARD ──
  if (page === "component-wizard") {
    const currentStep = (extraContext?.currentStep as string) ?? "";
    const hasInverter = (extraContext?.hasInverter as boolean) ?? false;
    const hasBattery = (extraContext?.hasBattery as boolean) ?? false;
    const hasPanels = (extraContext?.hasPanels as boolean) ?? false;

    // Consultant: Step-specific guidance
    if (currentStep === "inverter" && !hasInverter) {
      insights.push({
        id: "wizard-inverter-guide",
        persona: "consultant",
        icon: "ri-flashlight-line",
        color: PERSONA_META.consultant.color,
        title: "Inverter sizing tip",
        message: "Your inverter needs to handle your peak AC load plus 20% headroom. Add up the startup watts of everything you'll run simultaneously.",
        actionLabel: "Learn more",
        actionPath: "/electrical-deep-dive?section=inverter",
        priority: 7,
      });
    }

    if (currentStep === "batteries" && !hasBattery) {
      insights.push({
        id: "wizard-battery-guide",
        persona: "consultant",
        icon: "ri-battery-2-charge-line",
        color: PERSONA_META.consultant.color,
        title: "Battery math",
        message: "Battery Ah = (daily Wh × autonomy days) ÷ (voltage × DoD). For LiFePO4, use 0.9 DoD. For lead-acid, use 0.5.",
        actionLabel: "See formula",
        actionPath: "/electrical-deep-dive?section=battery",
        priority: 7,
      });
    }

    if (currentStep === "panels" && !hasPanels) {
      insights.push({
        id: "wizard-panel-guide",
        persona: "consultant",
        icon: "ri-sun-line",
        color: PERSONA_META.consultant.color,
        title: "Panel sizing",
        message: "Panel watts = daily Wh ÷ (peak sun hours × 0.8 derating). Winter sun hours can be 40% lower than summer — size for your worst month.",
        actionLabel: "Check my location",
        actionPath: "/rigs",
        priority: 7,
      });
    }

    // Electrician: Wiring reminder at wiring step
    if (currentStep === "wiring") {
      insights.push({
        id: "wizard-wiring-safety",
        persona: "electrician",
        icon: "ri-shield-check-line",
        color: PERSONA_META.electrician.color,
        title: "Safety first",
        message: "Every cable run needs proper fusing at the battery end. The fuse protects the cable, not the device. Size it to the cable's ampacity.",
        actionLabel: "Cable & fuse guide",
        actionPath: "/cable-checker",
        priority: 9,
      });
    }

    // Guru: Compatibility check
    if (hasInverter && hasBattery && hasPanels) {
      insights.push({
        id: "wizard-compatibility",
        persona: "guru",
        icon: "ri-check-double-line",
        color: PERSONA_META.guru.color,
        title: "Compatibility check",
        message: "I can verify your selections work together — panel voltage vs MPPT max, battery C-rate vs inverter draw, and more.",
        actionLabel: "Verify system",
        wattQuestion: "Can you check if my selected components are compatible?",
        priority: 6,
      });
    }
  }

  // ── TRIP PLANNER ──
  if (page === "trip-planner") {
    const stopsCount = (extraContext?.stopsCount as number) ?? 0;
    const coveragePct = (extraContext?.coveragePct as number) ?? null;
    const hasTripSoon = (extraContext?.hasTripSoon as boolean) ?? false;

    // Travel: Destination suggestions
    if (stopsCount === 0) {
      insights.push({
        id: "trip-destinations",
        persona: "travel",
        icon: "ri-map-pin-line",
        color: PERSONA_META.travel.color,
        title: "Where to next?",
        message: system?.locationName
          ? `Based on your setup in ${system.locationName.split(",")[0]}, I can suggest destinations with great solar exposure for ${system.type} builds.`
          : "I can suggest destinations with great solar exposure based on your build type and season.",
        actionLabel: "Suggest destinations",
        wattQuestion: "Where should I go for the best solar on my next trip?",
        priority: 7,
      });
    }

    // Travel: Coverage warning
    if (coveragePct !== null && coveragePct < 80) {
      insights.push({
        id: "trip-coverage-low",
        persona: "travel",
        icon: "ri-alert-line",
        color: PERSONA_META.travel.color,
        title: "Solar coverage low",
        message: `Your trip has ${coveragePct}% solar coverage. That means you'll be drawing from battery on some days. Want me to suggest equipment adjustments?`,
        actionLabel: "Adjust system",
        actionPath: "/upgrade-planner",
        priority: 9,
      });
    }

    // Guru: Pre-trip checklist
    if (hasTripSoon) {
      insights.push({
        id: "trip-precheck",
        persona: "guru",
        icon: "ri-checkbox-multiple-line",
        color: PERSONA_META.guru.color,
        title: "Pre-trip checklist",
        message: "3 days to go. Have you checked your cable connections, tire pressure, and water levels? I can generate a full checklist.",
        actionLabel: "Generate checklist",
        wattQuestion: "Create a pre-trip checklist for my van",
        priority: 8,
      });
    }

    // Connector: Community trips
    if (stopsCount > 0) {
      insights.push({
        id: "trip-community",
        persona: "connector",
        icon: "ri-group-line",
        color: PERSONA_META.connector.color,
        title: "Community intel",
        message: "Builders who've done similar routes have shared campsite reviews, solar readings, and local tips. Want to see what they found?",
        actionLabel: "See community intel",
        actionPath: "/community-hub",
        priority: 5,
      });
    }
  }

  // ── CABLE CHECKER ──
  if (page === "cable-checker") {
    insights.push({
      id: "cable-derating",
      persona: "electrician",
      icon: "ri-temp-hot-line",
      color: PERSONA_META.electrician.color,
      title: "Temperature matters",
      message: "Cable ampacity drops in hot engine bays. A 6mm² cable rated at 50A at 30°C drops to ~35A at 60°C. Always add 25% headroom for engine bay runs.",
      actionLabel: "Learn derating",
      actionPath: "/electrical-deep-dive?section=derating",
      priority: 7,
    });
  }

  // ── DASHBOARD ──
  if (page === "dashboard") {
    const healthScore = (extraContext?.healthScore as number) ?? null;
    const buildProgress = (extraContext?.buildProgress as number) ?? 0;

    if (healthScore !== null && healthScore < 60) {
      insights.push({
        id: "dash-health-low",
        persona: "guru",
        icon: "ri-heart-pulse-line",
        color: PERSONA_META.guru.color,
        title: "Health check needed",
        message: `Your system health is ${healthScore}%. I can identify the specific issues and suggest fixes in order of impact.`,
        actionLabel: "Run diagnostic",
        wattQuestion: "My health score is low. What should I fix first?",
        priority: 10,
      });
    }

    if (buildProgress > 0 && buildProgress < 30) {
      insights.push({
        id: "dash-getting-started",
        persona: "mentor",
        icon: "ri-rocket-line",
        color: PERSONA_META.mentor.color,
        title: "Getting started",
        message: "You're in the foundation phase. Focus on loads first, then location, then components. I'll guide you through each step.",
        actionLabel: "Start guide",
        actionPath: "/build-hub",
        priority: 6,
      });
    }
  }

  // Sort by priority, take top 3
  return insights.sort((a, b) => b.priority - a.priority).slice(0, 3);
}

// ── Component ──────────────────────────────────────────────────────────────

export default function WattCompanionSidebar({ page, system, extraContext }: Props) {
  const { user } = useAuth();
  const { openWatt } = useWatt();
  const navigate = useNavigate();
  const palette = usePalette();
  const [insights, setInsights] = useState<CompanionInsight[]>([]);
  const [collapsed, setCollapsed] = useState(false);
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(new Set());
  const [hoveredInsight, setHoveredInsight] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Load dismissed IDs
  useEffect(() => {
    try {
      const key = `watt-sidebar-dismissed-${page}`;
      const saved = localStorage.getItem(key);
      if (saved) setDismissedIds(new Set(safeParseJson(saved, [] as string[])));
    } catch { /* ignore */ }
  }, [page]);

  // Generate insights when context changes
  useEffect(() => {
    const generated = generateInsights(page, system ?? getActiveSystem(), extraContext);
    const filtered = generated.filter((i) => !dismissedIds.has(i.id));
    setInsights(filtered);
  }, [page, system, extraContext, dismissedIds]);

  const dismiss = useCallback((id: string) => {
    setDismissedIds((prev) => {
      const next = new Set([...prev, id]);
      try {
        localStorage.setItem(`watt-sidebar-dismissed-${page}`, JSON.stringify([...next]));
      } catch { /* ignore */ }
      return next;
    });
    setInsights((prev) => prev.filter((i) => i.id !== id));
  }, [page]);

  const handleAction = useCallback((insight: CompanionInsight) => {
    if (insight.wattQuestion) {
      openWatt({ page: window.location.pathname, question: insight.wattQuestion });
    } else if (insight.actionPath) {
      navigate(insight.actionPath);
    }
  }, [navigate, openWatt]);

  if (!user) return null;
  if (insights.length === 0 && !system) return null;

  return (
    <div
      ref={containerRef}
      className={`hidden xl:flex flex-col flex-shrink-0 transition-all duration-500 ${collapsed ? "w-12" : "w-72"}`}
      style={{ borderLeft: "1px solid var(--color-border-light)" }}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b" style={{ borderColor: "var(--color-border-light)" }}>
        {!collapsed && (
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 flex items-center justify-center rounded-lg" style={{ background: `${palette.learn}15` }}>
              <i className="ri-robot-line text-xs" style={{ color: palette.learn }} />
            </div>
            <span className="text-[10px] font-black uppercase tracking-widest" style={{ color: "var(--color-ink-faint)" }}>
              Your Companion
            </span>
          </div>
        )}
        <button
          onClick={() => setCollapsed((v) => !v)}
          className="w-6 h-6 flex items-center justify-center rounded-lg cursor-pointer transition-colors"
          style={{ color: "var(--color-ink-faint)" }}
          title={collapsed ? "Expand companion" : "Collapse companion"}
        >
          <i className={`${collapsed ? "ri-arrow-left-line" : "ri-arrow-right-line"} text-xs`} />
        </button>
      </div>

      {!collapsed && (
        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {/* Active system badge */}
          {system && (
            <div
              className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl border mb-2"
              style={{ background: "#fff", borderColor: "var(--color-border-light)" }}
            >
              <div
                className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0"
                style={{ background: `${system.color ?? palette.build}15` }}
              >
                <i className="ri-settings-3-line text-xs" style={{ color: system.color ?? palette.build }} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold truncate" style={{ color: "var(--color-ink)" }}>
                  {system.name}
                </p>
                <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                  {system.voltage}V · {system.type}
                </p>
              </div>
            </div>
          )}

          {/* Insights */}
          {insights.map((insight, index) => {
            const meta = PERSONA_META[insight.persona];
            const isHovered = hoveredInsight === insight.id;
            return (
              <div
                key={insight.id}
                className="relative rounded-xl border overflow-hidden transition-all duration-300"
                style={{
                  background: isHovered ? "#fff" : meta.bg,
                  borderColor: isHovered ? `${meta.color}30` : `${meta.color}15`,
                  transform: isHovered ? "translateY(-1px)" : "translateY(0)",
                  boxShadow: isHovered ? `0 4px 12px ${meta.color}10` : "none",
                  animation: `fadeSlideIn 0.4s var(--ease-porsche) ${index * 0.1}s both`,
                }}
                onMouseEnter={() => setHoveredInsight(insight.id)}
                onMouseLeave={() => setHoveredInsight(null)}
              >
                {/* Persona badge */}
                <div className="flex items-center gap-1.5 px-3 pt-2.5">
                  <i className={`${meta.icon} text-[9px]`} style={{ color: meta.color }} />
                  <span className="text-[9px] font-bold" style={{ color: meta.color }}>{meta.label}</span>
                </div>

                <div className="px-3 py-2">
                  <p className="text-xs font-semibold mb-1" style={{ color: "var(--color-ink)" }}>
                    {insight.title}
                  </p>
                  <p className="text-[11px] leading-relaxed mb-2.5" style={{ color: "var(--color-ink-muted)" }}>
                    {insight.message}
                  </p>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleAction(insight)}
                      className="flex-1 flex items-center justify-center gap-1 py-1.5 rounded-lg text-[10px] font-bold text-white cursor-pointer whitespace-nowrap transition-all"
                      style={{ background: meta.color }}
                    >
                      <i className="ri-arrow-right-line text-[9px]" />
                      {insight.actionLabel}
                    </button>
                    <button
                      onClick={() => dismiss(insight.id)}
                      className="w-6 h-6 flex items-center justify-center rounded-lg cursor-pointer transition-colors flex-shrink-0"
                      style={{ color: "var(--color-ink-faint)" }}
                      title="Dismiss"
                    >
                      <i className="ri-close-line text-xs" />
                    </button>
                  </div>
                </div>

                {/* Priority indicator */}
                {insight.priority >= 8 && (
                  <div
                    className="absolute bottom-0 left-0 right-0 h-0.5"
                    style={{
                      background: `linear-gradient(90deg, ${meta.color} 0%, transparent 100%)`,
                    }}
                  />
                )}
              </div>
            );
          })}

          {/* Empty state when no insights */}
          {insights.length === 0 && (
            <div className="flex flex-col items-center py-6 text-center">
              <div className="w-10 h-10 flex items-center justify-center rounded-xl mb-2" style={{ background: `${palette.learn}10` }}>
                <i className="ri-check-line text-lg" style={{ color: palette.learn }} />
              </div>
              <p className="text-xs font-semibold mb-1" style={{ color: "var(--color-ink)" }}>All caught up</p>
              <p className="text-[10px] max-w-[180px]" style={{ color: "var(--color-ink-faint)" }}>
                Your companion will check in when there's something relevant to share.
              </p>
            </div>
          )}

          {/* Quick ask Watt */}
          <div className="mt-3 pt-3 border-t" style={{ borderColor: "var(--color-border-light)" }}>
            <button
              onClick={() => openWatt({ page: window.location.pathname })}
              className="w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-left cursor-pointer transition-all"
              style={{ background: `${palette.learn}08`, border: `1px solid ${palette.learn}20` }}
            >
              <div className="w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${palette.learn}15` }}>
                <i className="ri-robot-line text-xs" style={{ color: palette.learn }} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[11px] font-semibold" style={{ color: "var(--color-ink)" }}>Ask Watt anything</p>
                <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>About this page, your build, or anything else</p>
              </div>
              <i className="ri-arrow-right-s-line text-xs flex-shrink-0" style={{ color: palette.learn }} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}