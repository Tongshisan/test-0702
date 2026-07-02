import { useMemo, useState, useCallback } from "react";
import type { RigContext as BuildContext } from "@/hooks/useRigContext";
import type { SkillProfile } from "@/hooks/useSkillProfile";
import { safeParseJson } from "@/lib/safeStorage";

// ── Types ─────────────────────────────────────────────────────────────────────
type CompletionStatus = "done" | "in-progress" | "not-started" | "locked";

interface PathTopic {
  id: string;
  label: string;
  why: string;           // personalised reason for THIS build
  icon: string;
  readTime: string;
  status: CompletionStatus;
  inlineModule?: "basics" | "deep-dive" | null;
  externalTo?: string;
  priority: "critical" | "important" | "optional";
  progress: number;      // 0-100
}

interface PathPhase {
  id: string;
  label: string;
  icon: string;
  description: string;
  topics: PathTopic[];
  unlocked: boolean;
}

interface Props {
  context: BuildContext;
  skillProfile: SkillProfile;
  visitedPages: Set<string>;
  onOpenModule: (mod: "basics" | "deep-dive") => void;
  onTabChange: (tab: string) => void;
  onOpenGuideCategory?: (category: string) => void;
}

// ── Helpers ───────────────────────────────────────────────────────────────────
function getSectionProgress(page: string): number {
  try {
    const key = `learn_section_read_v1_${page.replace(/\//g, "_")}`;
    const raw = localStorage.getItem(key);
    if (!raw) return 0;
    const read = safeParseJson(raw, [] as string[]);
    const counts: Record<string, number> = {
      "/electrical-basics": 17,
      "/electrical-deep-dive": 18,
      "/guides": 12,
      "/regulations": 10,
      "/troubleshooting": 15,
      "/glossary": 150,
    };
    const total = counts[page] ?? 10;
    return Math.min(Math.round((read.length / total) * 100), 100);
  } catch { return 0; }
}

function getTopicStatus(page: string, visited: Set<string>): CompletionStatus {
  const progress = getSectionProgress(page);
  if (progress >= 80) return "done";
  if (visited.has(page) || progress > 0) return "in-progress";
  return "not-started";
}

const STATUS_CONFIG: Record<CompletionStatus, { icon: string; color: string; bg: string; border: string; label: string }> = {
  "done":         { icon: "ri-check-line",        color: "#16a34a", bg: "rgba(22,163,74,0.08)",  border: "rgba(22,163,74,0.2)",  label: "Complete" },
  "in-progress":  { icon: "ri-loader-4-line",     color: "var(--color-learn)", bg: "rgba(45,106,79,0.06)", border: "rgba(45,106,79,0.2)", label: "In Progress" },
  "not-started":  { icon: "ri-circle-line",       color: "#a0b0a4", bg: "#fff",                  border: "#e0dbd0",              label: "Not Started" },
  "locked":       { icon: "ri-lock-line",         color: "#c0c8c2", bg: "#faf8f4",               border: "#e8e4dc",              label: "Locked" },
};

const PRIORITY_CONFIG: Record<PathTopic["priority"], { label: string; color: string; bg: string }> = {
  "critical":  { label: "Required",  color: "#dc2626", bg: "rgba(220,38,38,0.08)" },
  "important": { label: "Important", color: "#d97706", bg: "rgba(217,119,6,0.08)" },
  "optional":  { label: "Optional",  color: "#6b7c6e", bg: "rgba(107,124,110,0.06)" },
};

// ── Build the personalised curriculum ─────────────────────────────────────────
function buildCurriculum(
  context: BuildContext,
  skillProfile: SkillProfile,
  visited: Set<string>
): PathPhase[] {
  const hasLiFePO4 = context.batteryChemistry === "LiFePO4";
  const hasAGM = context.batteryChemistry === "AGM";
  const has12V = context.systemVoltage === "12V";
  const has24V = context.systemVoltage === "24V";
  const hasInverter = context.components.some(c => c.category?.toLowerCase().includes("inverter"));
  const hasMPPT = context.components.some(c => c.category?.toLowerCase().includes("mppt") || c.category?.toLowerCase().includes("charge controller"));
  const hasDCDC = context.components.some(c => c.category?.toLowerCase().includes("dc-dc") || c.category?.toLowerCase().includes("dcdc"));
  const hasBattery = context.components.some(c => c.category?.toLowerCase().includes("battery"));
  const hasMonitor = context.components.some(c => c.category?.toLowerCase().includes("monitor"));
  const isAU = context.registrationRegion === "AU" || context.registrationRegion === "NZ";
  const isUK = context.registrationRegion === "UK";
  const isUS = context.registrationRegion === "US";
  const hasRegion = !!context.registrationRegion;
  const isExpert = skillProfile.skillLevel === "advanced" || skillProfile.skillLevel === "expert";
  const isBeginner = skillProfile.skillLevel === "beginner";
  const isLiving = skillProfile.lifeStage === "living";
  const isTroubleshooting = skillProfile.lifeStage === "troubleshooting";
  const hasBuild = context.hasSetup;

  // ── Phase 1: Before You Buy ────────────────────────────────────────────────
  const phase1Topics: PathTopic[] = [];

  // Electrical basics — always required for beginners, important for others
  if (!isExpert) {
    const status = getTopicStatus("/electrical-basics", visited);
    const progress = getSectionProgress("/electrical-basics");
    phase1Topics.push({
      id: "electrical-basics",
      label: "Electrical Basics",
      why: hasBuild
        ? `Foundation for your ${context.systemVoltage ?? "12V"} system — covers every concept you'll use`
        : "Start here — covers volts, amps, watts, cable sizing, and fuse types in plain language",
      icon: "ri-book-open-line",
      readTime: "18 min",
      status,
      progress,
      inlineModule: "basics",
      priority: "critical",
    });
  }

  // Battery chemistry — if they have a battery or haven't chosen yet
  if (hasBattery || !hasBuild) {
    const status = getTopicStatus("/electrical-basics", visited);
    const progress = getSectionProgress("/electrical-basics");
    const why = hasLiFePO4
      ? "Your LiFePO4 needs specific charge voltages — wrong settings destroy cells permanently"
      : hasAGM
      ? "Your AGM bank needs 50% DoD limit — understand why before you discharge it flat"
      : "Choose the right chemistry before you buy — LiFePO4 vs AGM is the biggest cost decision";
    phase1Topics.push({
      id: "battery-chemistry",
      label: "Battery Chemistry",
      why,
      icon: "ri-battery-2-charge-line",
      readTime: "8 min",
      status,
      progress,
      inlineModule: "basics",
      priority: hasLiFePO4 ? "critical" : "important",
    });
  }

  // Cable sizing — always critical
  {
    const status = getTopicStatus("/electrical-basics", visited);
    const progress = getSectionProgress("/electrical-basics");
    const why = hasInverter
      ? `Your inverter draws ${has12V ? "83A" : "42A"} at ${context.systemVoltage ?? "12V"} — undersized cable is the #1 cause of van fires`
      : "Undersized cable causes fires — this is non-negotiable for any build";
    phase1Topics.push({
      id: "cable-sizing",
      label: "Cable Sizing",
      why,
      icon: "ri-git-branch-line",
      readTime: "10 min",
      status,
      progress,
      inlineModule: "basics",
      priority: "critical",
    });
  }

  // Fuse types — critical for LiFePO4
  {
    const status = getTopicStatus("/electrical-basics", visited);
    const progress = getSectionProgress("/electrical-basics");
    phase1Topics.push({
      id: "fuse-types",
      label: "Fuse Types",
      why: hasLiFePO4
        ? "Class T fuse is mandatory for LiFePO4 — a standard ANL won't clear the fault current fast enough"
        : "Understand blade vs ANL vs Class T — wrong fuse type is a fire hazard",
      icon: "ri-shield-line",
      readTime: "8 min",
      status,
      progress,
      inlineModule: "basics",
      priority: hasLiFePO4 ? "critical" : "important",
    });
  }

  // Voltage choice — if no build yet or on 12V
  if (!hasBuild || has12V) {
    const status = getTopicStatus("/electrical-basics", visited);
    const progress = getSectionProgress("/electrical-basics");
    phase1Topics.push({
      id: "system-voltage",
      label: "12V vs 24V",
      why: has12V
        ? "You're on 12V — understand the trade-offs before you commit to more components"
        : "Choose your system voltage before buying anything — it affects every component",
      icon: "ri-flashlight-line",
      readTime: "5 min",
      status,
      progress,
      inlineModule: "basics",
      priority: has12V ? "important" : "critical",
    });
  }

  // ── Phase 2: Before You Wire ───────────────────────────────────────────────
  const phase1Done = phase1Topics.filter(t => t.status === "done").length;
  const phase2Unlocked = phase1Done >= Math.ceil(phase1Topics.length * 0.5);
  const phase2Topics: PathTopic[] = [];

  // MPPT setup
  if (hasMPPT || !hasBuild) {
    const status = phase2Unlocked ? getTopicStatus("/electrical-deep-dive", visited) : "locked";
    const progress = phase2Unlocked ? getSectionProgress("/electrical-deep-dive") : 0;
    phase2Topics.push({
      id: "charge-controllers",
      label: "Charge Controller Setup",
      why: hasMPPT
        ? `Your MPPT needs the correct battery profile — wrong settings overcharge ${hasLiFePO4 ? "and destroy your LiFePO4" : "your battery"}`
        : "MPPT vs PWM — understand the difference before you buy a controller",
      icon: "ri-cpu-line",
      readTime: "12 min",
      status,
      progress,
      inlineModule: "deep-dive",
      priority: hasMPPT ? "critical" : "important",
    });
  }

  // Inverter installation
  if (hasInverter || !hasBuild) {
    const status = phase2Unlocked ? getTopicStatus("/electrical-deep-dive", visited) : "locked";
    const progress = phase2Unlocked ? getSectionProgress("/electrical-deep-dive") : 0;
    phase2Topics.push({
      id: "inverter-install",
      label: "Inverter Installation",
      why: hasInverter
        ? `High current at ${context.systemVoltage ?? "12V"} — cable sizing and fuse placement are critical for safety`
        : "Inverters carry the highest current in your system — installation mistakes cause fires",
      icon: "ri-plug-line",
      readTime: "10 min",
      status,
      progress,
      inlineModule: "deep-dive",
      priority: hasInverter ? "critical" : "optional",
    });
  }

  // DC-DC / vehicle integration
  if (hasDCDC || context.vehicleType) {
    const status = phase2Unlocked ? getTopicStatus("/electrical-deep-dive", visited) : "locked";
    const progress = phase2Unlocked ? getSectionProgress("/electrical-deep-dive") : 0;
    phase2Topics.push({
      id: "vehicle-integration",
      label: "Vehicle Integration",
      why: hasDCDC
        ? "Your DC-DC charger needs correct settings — VSRs don't work with modern smart alternators"
        : "Alternator charging has specific requirements — understand before you wire",
      icon: "ri-car-line",
      readTime: "8 min",
      status,
      progress,
      inlineModule: "deep-dive",
      priority: hasDCDC ? "critical" : "important",
    });
  }

  // Solar wiring
  {
    const status = phase2Unlocked ? getTopicStatus("/solar-wiring", visited) : "locked";
    const progress = phase2Unlocked ? getSectionProgress("/solar-wiring") : 0;
    phase2Topics.push({
      id: "solar-wiring",
      label: "Solar Panel Wiring",
      why: "Series vs parallel wiring changes your Voc — wrong config can exceed your MPPT's input limit",
      icon: "ri-sun-line",
      readTime: "12 min",
      status,
      progress,
      externalTo: "/solar-wiring",
      priority: "important",
    });
  }

  // Deep dive — for intermediate/advanced
  if (!isBeginner) {
    const status = phase2Unlocked ? getTopicStatus("/electrical-deep-dive", visited) : "locked";
    const progress = phase2Unlocked ? getSectionProgress("/electrical-deep-dive") : 0;
    phase2Topics.push({
      id: "electrical-deep-dive",
      label: "Electrical Deep Dive",
      why: isExpert
        ? "Wiring standards, derating tables, BMS configuration — the complete technical reference"
        : "Go deeper on cable sizing tables, battery chemistry, and worked build examples",
      icon: "ri-microscope-line",
      readTime: "35 min",
      status,
      progress,
      inlineModule: "deep-dive",
      priority: isExpert ? "critical" : "important",
    });
  }

  // ── Phase 3: Before You Commission ────────────────────────────────────────
  const phase2Done = phase2Topics.filter(t => t.status === "done").length;
  const phase3Unlocked = phase2Done >= Math.ceil(phase2Topics.length * 0.4);
  const phase3Topics: PathTopic[] = [];

  // Monitoring
  if (!hasMonitor || !isLiving) {
    const status = phase3Unlocked ? getTopicStatus("/monitoring-selector", visited) : "locked";
    const progress = phase3Unlocked ? getSectionProgress("/monitoring-selector") : 0;
    phase3Topics.push({
      id: "monitoring",
      label: "Monitoring Setup",
      why: hasLiFePO4
        ? "LiFePO4 voltage is flat — you CANNOT track SoC from voltage alone. A shunt monitor is essential."
        : "Track your SoC accurately — voltage alone is misleading, especially under load",
      icon: "ri-pulse-line",
      readTime: "8 min",
      status,
      progress,
      externalTo: "/monitoring-selector",
      priority: hasLiFePO4 ? "critical" : "important",
    });
  }

  // Regulations
  if (hasRegion) {
    const status = phase3Unlocked ? getTopicStatus("/regulations", visited) : "locked";
    const progress = phase3Unlocked ? getSectionProgress("/regulations") : 0;
    const regionLabel = isAU ? "AS/NZS 3000" : isUK ? "BS 7671" : isUS ? "NEC 551" : "local standards";
    phase3Topics.push({
      id: "regulations",
      label: "Regulations & Compliance",
      why: `Your build is in ${context.registrationRegion} — ${regionLabel} applies. Non-compliance can void insurance.`,
      icon: "ri-shield-check-line",
      readTime: "12 min",
      status,
      progress,
      externalTo: "/regulations",
      priority: "critical",
    });
  } else {
    const status = phase3Unlocked ? getTopicStatus("/regulations", visited) : "locked";
    const progress = phase3Unlocked ? getSectionProgress("/regulations") : 0;
    phase3Topics.push({
      id: "regulations",
      label: "Regulations & Compliance",
      why: "Know your local standards before commissioning — non-compliance can void insurance",
      icon: "ri-shield-check-line",
      readTime: "12 min",
      status,
      progress,
      externalTo: "/regulations",
      priority: "important",
    });
  }

  // Troubleshooting — for living/troubleshooting life stage
  if (isLiving || isTroubleshooting) {
    const status = phase3Unlocked ? getTopicStatus("/troubleshooting", visited) : "locked";
    const progress = phase3Unlocked ? getSectionProgress("/troubleshooting") : 0;
    phase3Topics.push({
      id: "troubleshooting",
      label: "Troubleshooting Guide",
      why: isTroubleshooting
        ? "You flagged you're troubleshooting — start here for diagnostic flows and common fixes"
        : "Your system is live — bookmark this for when things go wrong",
      icon: "ri-tools-line",
      readTime: "10 min",
      status,
      progress,
      externalTo: "/troubleshooting",
      priority: isTroubleshooting ? "critical" : "optional",
    });
  }

  // Fault codes — if they have known brands
  if (context.components.length > 0) {
    const status = phase3Unlocked ? getTopicStatus("/fault-codes", visited) : "locked";
    const progress = phase3Unlocked ? getSectionProgress("/fault-codes") : 0;
    phase3Topics.push({
      id: "fault-codes",
      label: "Fault Code Reference",
      why: `Your ${context.components[0]?.brand ?? "equipment"} has documented fault codes — bookmark this for when error codes appear`,
      icon: "ri-error-warning-line",
      readTime: "5 min",
      status,
      progress,
      externalTo: "/fault-codes",
      priority: "optional",
    });
  }

  // ── Phase 4: AC Safety & Wiring ───────────────────────────────────────────
  // Only show if user has an inverter (or hasn't set up a build yet — show as optional)
  const phase3Done = phase3Topics.filter(t => t.status === "done").length;
  const phase4Unlocked = phase3Done >= Math.ceil(phase3Topics.length * 0.4) || phase3Topics.length === 0;
  const phase4Topics: PathTopic[] = [];

  if (hasInverter || !hasBuild) {
    // AC Safety overview — region-specific
    if (isAU) {
      const status = phase4Unlocked ? getTopicStatus("/guides", visited) : "locked";
      const progress = phase4Unlocked ? getSectionProgress("/guides") : 0;
      phase4Topics.push({
        id: "au-ac-safety",
        label: "AC Safety — What You Can Do (AU)",
        why: "Your inverter outputs 240V AC — understand the legal boundary between DIY DC and licensed AC work in Australia before you wire anything.",
        icon: "ri-shield-check-line",
        readTime: "12 min",
        status,
        progress,
        externalTo: "/learn-hub",
        priority: "critical",
      });
      const bondStatus = phase4Unlocked ? getTopicStatus("/guides", visited) : "locked";
      const bondProgress = phase4Unlocked ? getSectionProgress("/guides") : 0;
      phase4Topics.push({
        id: "au-ng-bonding",
        label: "Neutral-to-Ground Bonding (AU)",
        why: "Getting the N-G bond wrong with your inverter is lethal — double bonds cause RCD failure and fire risk. This is the most dangerous concept in AC wiring.",
        icon: "ri-git-branch-line",
        readTime: "20 min",
        status: bondStatus,
        progress: bondProgress,
        externalTo: "/learn-hub",
        priority: "critical",
      });
      phase4Topics.push({
        id: "au-rcd-selection",
        label: "RCD & RCBO Selection (AU)",
        why: "Type AC RCDs won't protect you with inverter-driven loads — you need Type A minimum. Wrong RCD type means no protection in a fault.",
        icon: "ri-shield-check-line",
        readTime: "15 min",
        status: phase4Unlocked ? getTopicStatus("/guides", visited) : "locked",
        progress: phase4Unlocked ? getSectionProgress("/guides") : 0,
        externalTo: "/learn-hub",
        priority: "critical",
      });
      phase4Topics.push({
        id: "au-victron-config",
        label: "Victron MultiPlus Config (AU)",
        why: "Wrong grid code or disabled ground relay on your Victron will damage appliances or create a lethal shock hazard. These are the exact AU settings.",
        icon: "ri-settings-3-line",
        readTime: "15 min",
        status: phase4Unlocked ? getTopicStatus("/guides", visited) : "locked",
        progress: phase4Unlocked ? getSectionProgress("/guides") : 0,
        externalTo: "/learn-hub",
        priority: "important",
      });
    } else if (isUK) {
      const status = phase4Unlocked ? getTopicStatus("/guides", visited) : "locked";
      const progress = phase4Unlocked ? getSectionProgress("/guides") : 0;
      phase4Topics.push({
        id: "uk-ac-safety",
        label: "AC Safety — Part P & Legal Limits (UK)",
        why: "Your inverter outputs 230V AC — understand Part P of the Building Regulations and what you can legally do yourself in the UK before you wire anything.",
        icon: "ri-shield-check-line",
        readTime: "12 min",
        status,
        progress,
        externalTo: "/learn-hub",
        priority: "critical",
      });
      phase4Topics.push({
        id: "uk-ng-bonding",
        label: "Earthing & Bonding Decision Tree (UK)",
        why: "BS 7671 earthing requirements for inverter systems — a missing or double earth bond with your inverter is a lethal shock hazard.",
        icon: "ri-git-branch-line",
        readTime: "20 min",
        status: phase4Unlocked ? getTopicStatus("/guides", visited) : "locked",
        progress: phase4Unlocked ? getSectionProgress("/guides") : 0,
        externalTo: "/learn-hub",
        priority: "critical",
      });
      phase4Topics.push({
        id: "uk-rcd-selection",
        label: "RCD & RCBO Selection (UK)",
        why: "BS 7671 Section 721 mandates 30mA RCD protection for all caravan circuits — Type A minimum for inverter-driven loads.",
        icon: "ri-shield-check-line",
        readTime: "15 min",
        status: phase4Unlocked ? getTopicStatus("/guides", visited) : "locked",
        progress: phase4Unlocked ? getSectionProgress("/guides") : 0,
        externalTo: "/learn-hub",
        priority: "critical",
      });
      phase4Topics.push({
        id: "uk-victron-config",
        label: "Victron MultiPlus Config (UK)",
        why: "UK grid code, 230V settings, and ground relay configuration — wrong settings on your Victron can damage appliances or create a shock hazard.",
        icon: "ri-settings-3-line",
        readTime: "15 min",
        status: phase4Unlocked ? getTopicStatus("/guides", visited) : "locked",
        progress: phase4Unlocked ? getSectionProgress("/guides") : 0,
        externalTo: "/learn-hub",
        priority: "important",
      });
    } else {
      // Generic AC content for other regions
      const status = phase4Unlocked ? getTopicStatus("/guides", visited) : "locked";
      const progress = phase4Unlocked ? getSectionProgress("/guides") : 0;
      phase4Topics.push({
        id: "ac-safety-generic",
        label: "AC Safety — Know Your Local Rules",
        why: "Your inverter outputs mains voltage — understand what you can legally do yourself vs what requires a licensed electrician in your region.",
        icon: "ri-shield-check-line",
        readTime: "12 min",
        status,
        progress,
        externalTo: "/regulations",
        priority: "critical",
      });
      phase4Topics.push({
        id: "ng-bonding-generic",
        label: "Neutral-to-Ground Bonding",
        why: "Getting the N-G bond wrong with your inverter is lethal — understand when and where to bond before your electrician does the work.",
        icon: "ri-git-branch-line",
        readTime: "20 min",
        status: phase4Unlocked ? getTopicStatus("/guides", visited) : "locked",
        progress: phase4Unlocked ? getSectionProgress("/guides") : 0,
        externalTo: "/learn-hub",
        priority: "critical",
      });
      phase4Topics.push({
        id: "rcd-generic",
        label: "RCD & RCBO Selection",
        why: "Wrong RCD type with inverter-driven loads means no protection in a fault — understand Type A vs Type AC before specifying.",
        icon: "ri-shield-check-line",
        readTime: "15 min",
        status: phase4Unlocked ? getTopicStatus("/guides", visited) : "locked",
        progress: phase4Unlocked ? getSectionProgress("/guides") : 0,
        externalTo: "/learn-hub",
        priority: "important",
      });
    }
  }

  const phases: PathPhase[] = [
    {
      id: "phase-1",
      label: "Before You Buy",
      icon: "ri-shopping-cart-line",
      description: "Understand the fundamentals before spending a dollar",
      topics: phase1Topics,
      unlocked: true,
    },
    {
      id: "phase-2",
      label: "Before You Wire",
      icon: "ri-git-branch-line",
      description: "Component-specific knowledge for safe installation",
      topics: phase2Topics,
      unlocked: phase2Unlocked,
    },
    {
      id: "phase-3",
      label: "Before You Commission",
      icon: "ri-rocket-line",
      description: "Final checks before you switch it all on",
      topics: phase3Topics,
      unlocked: phase3Unlocked,
    },
  ];

  // Only add AC phase if there are topics (i.e. user has inverter or no build)
  if (phase4Topics.length > 0) {
    const regionLabel = isAU ? "Australia" : isUK ? "UK" : "Your Region";
    phases.push({
      id: "phase-4",
      label: `AC Safety & Wiring — ${regionLabel}`,
      icon: "ri-flashlight-line",
      description: hasInverter
        ? "Your inverter outputs mains voltage — these guides are life-safety critical"
        : "If you add an inverter, these AC safety guides become mandatory reading",
      topics: phase4Topics,
      unlocked: phase4Unlocked,
    });
  }

  return phases;
}

// ── Topic Row ─────────────────────────────────────────────────────────────────
function TopicRow({
  topic,
  onOpen,
}: {
  topic: PathTopic;
  onOpen: (topic: PathTopic) => void;
}) {
  const statusCfg = STATUS_CONFIG[topic.status];
  const priorityCfg = PRIORITY_CONFIG[topic.priority];
  const isLocked = topic.status === "locked";

  return (
    <div
      className={`flex items-start gap-3 p-3.5 rounded-xl border transition-all ${isLocked ? "opacity-50" : "cursor-pointer group"}`}
      style={{
        background: statusCfg.bg,
        borderColor: statusCfg.border,
      }}
      onClick={() => !isLocked && onOpen(topic)}
    >
      {/* Status icon */}
      <div
        className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5"
        style={{ background: `${statusCfg.color}15`, border: `1px solid ${statusCfg.color}30` }}
      >
        <i className={`${statusCfg.icon} text-sm`} style={{ color: statusCfg.color }} />
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-0.5 flex-wrap">
          <span className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{topic.label}</span>
          <span
            className="text-[9px] font-bold px-1.5 py-0.5 rounded-full"
            style={{ background: priorityCfg.bg, color: priorityCfg.color }}
          >
            {priorityCfg.label}
          </span>
          {topic.status === "in-progress" && topic.progress > 0 && (
            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-[color-mix(in_srgb,var(--color-success)_10%,transparent)] text-[var(--color-success)] border border-[color-mix(in_srgb,var(--color-success)_20%,transparent)]">
              {topic.progress}%
            </span>
          )}
        </div>
        <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{topic.why}</p>

        {/* Progress bar for in-progress */}
        {topic.status === "in-progress" && topic.progress > 0 && (
          <div className="mt-2 h-1 rounded-full overflow-hidden" style={{ background: "#e0dbd0" }}>
            <div
              className="h-full rounded-full transition-all"
              style={{ width: `${topic.progress}%`, background: "var(--color-learn)" }}
            />
          </div>
        )}
      </div>

      {/* Right: time + action */}
      <div className="flex items-center gap-2 flex-shrink-0">
        <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{topic.readTime}</span>
        {!isLocked && (
          <div
            className="w-7 h-7 flex items-center justify-center rounded-lg opacity-0 group-hover:opacity-100 transition-opacity"
            style={{ background: "var(--color-learn)12" }}
          >
            <i className="ri-arrow-right-line text-xs" style={{ color: "var(--color-learn)" }} />
          </div>
        )}
      </div>
    </div>
  );
}

// ── Phase Block ───────────────────────────────────────────────────────────────
function PhaseBlock({
  phase,
  onOpenTopic,
  defaultOpen,
}: {
  phase: PathPhase;
  onOpenTopic: (topic: PathTopic) => void;
  defaultOpen: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const doneCount = phase.topics.filter(t => t.status === "done").length;
  const total = phase.topics.length;
  const pct = total > 0 ? Math.round((doneCount / total) * 100) : 0;
  const allDone = doneCount === total && total > 0;

  return (
    <div
      className="rounded-2xl border overflow-hidden"
      style={{
        borderColor: allDone ? "rgba(22,163,74,0.25)" : phase.unlocked ? "#e0dbd0" : "#ece8e0",
        background: allDone ? "rgba(22,163,74,0.02)" : "#fff",
      }}
    >
      {/* Phase header */}
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center gap-3 px-4 py-4 text-left cursor-pointer transition-colors hover:bg-stone-50"
      >
        <div
          className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0"
          style={{
            background: allDone ? "rgba(22,163,74,0.1)" : phase.unlocked ? "rgba(45,106,79,0.08)" : "#f0ece4",
          }}
        >
          <i
            className={`${allDone ? "ri-check-double-line" : phase.unlocked ? phase.icon : "ri-lock-line"} text-sm`}
            style={{ color: allDone ? "#16a34a" : phase.unlocked ? "var(--color-learn)" : "#c0c8c2" }}
          />
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-0.5">
            <span className="text-sm font-bold" style={{ color: phase.unlocked ? "#1c2b1e" : "#a0b0a4" }}>
              {phase.label}
            </span>
            {allDone && (
              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-[color-mix(in_srgb,var(--color-success)_10%,transparent)] text-[var(--color-success)] border border-[color-mix(in_srgb,var(--color-success)_20%,transparent)]">
                Complete
              </span>
            )}
            {!phase.unlocked && (
              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-stone-100 text-stone-400 border border-stone-200">
                Complete Phase 1 first
              </span>
            )}
          </div>
          <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{phase.description}</p>
        </div>

        {/* Progress */}
        <div className="flex items-center gap-2 flex-shrink-0">
          <div className="text-right">
            <span className="text-xs font-bold" style={{ color: allDone ? "#16a34a" : "#6b7c6e" }}>
              {doneCount}/{total}
            </span>
          </div>
          <div className="w-16 h-1.5 rounded-full overflow-hidden" style={{ background: "#e0dbd0" }}>
            <div
              className="h-full rounded-full transition-all"
              style={{ width: `${pct}%`, background: allDone ? "#16a34a" : "var(--color-learn)" }}
            />
          </div>
          <i
            className={open ? "ri-arrow-up-s-line text-sm" : "ri-arrow-down-s-line text-sm"}
            style={{ color: "var(--color-ink-faint)" }}
          />
        </div>
      </button>

      {/* Topics */}
      {open && (
        <div className="px-4 pb-4 flex flex-col gap-2">
          {phase.topics.map(topic => (
            <TopicRow key={topic.id} topic={topic} onOpen={onOpenTopic} />
          ))}
        </div>
      )}
    </div>
  );
}

// ── Main Component ─────────────────────────────────────────────────────────────
export default function BuildLearningPath({
  context,
  skillProfile,
  visitedPages,
  onOpenModule,
  onTabChange,
  onOpenGuideCategory,
}: Props) {
  const phases = useMemo(
    () => buildCurriculum(context, skillProfile, visitedPages),
    [context, skillProfile, visitedPages]
  );

  const totalTopics = phases.reduce((s, p) => s + p.topics.length, 0);
  const doneTopics = phases.reduce((s, p) => s + p.topics.filter(t => t.status === "done").length, 0);
  const inProgressTopics = phases.reduce((s, p) => s + p.topics.filter(t => t.status === "in-progress").length, 0);
  const overallPct = totalTopics > 0 ? Math.round((doneTopics / totalTopics) * 100) : 0;

  // Find the next action
  const nextTopic = useMemo(() => {
    for (const phase of phases) {
      if (!phase.unlocked) continue;
      const next = phase.topics.find(t => t.status === "in-progress" || t.status === "not-started");
      if (next) return next;
    }
    return null;
  }, [phases]);

  const handleOpenTopic = useCallback((topic: PathTopic) => {
    if (topic.inlineModule) {
      onOpenModule(topic.inlineModule);
    } else if (topic.externalTo === "/learn-hub") {
      // AC guide topics — switch to Guides tab filtered to AC
      if (onOpenGuideCategory) {
        onOpenGuideCategory("ac");
      } else {
        onTabChange("guides");
      }
    } else if (topic.externalTo) {
      window.open(topic.externalTo, "_self");
    }
  }, [onOpenModule, onTabChange, onOpenGuideCategory]);

  const noBuild = !context.hasSetup;

  return (
    <div className="flex flex-col gap-4">
      {/* ── No build nudge ── */}
      {noBuild && (
        <div
          className="rounded-xl border px-4 py-3 flex items-center gap-3"
          style={{ background: "rgba(232,160,32,0.06)", borderColor: "rgba(232,160,32,0.2)" }}
        >
          <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "rgba(232,160,32,0.12)" }}>
            <i className="ri-lightbulb-flash-line text-sm" style={{ color: "#d97706" }} />
          </div>
          <div className="flex-1">
            <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Add your build to personalise this path</p>
            <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
              Tell us your voltage, battery chemistry, and components — we'll show only what's relevant to you.
            </p>
          </div>
          <button
            onClick={() => window.open("/my-systems", "_self")}
            className="flex items-center gap-1.5 text-xs font-bold px-3 py-2 rounded-full cursor-pointer whitespace-nowrap flex-shrink-0"
            style={{ background: "rgba(232,160,32,0.12)", color: "#d97706", border: "1px solid rgba(232,160,32,0.25)" }}
          >
            Add Build <i className="ri-arrow-right-line text-[10px]" />
          </button>
        </div>
      )}

      {/* ── Overall progress header ── */}
      <div
        className="rounded-2xl border p-4"
        style={{ background: "rgba(45,106,79,0.03)", borderColor: "rgba(45,106,79,0.12)" }}
      >
        <div className="flex items-center justify-between gap-4 mb-3">
          <div>
            <p className="text-[10px] font-black uppercase tracking-widest mb-0.5" style={{ color: "var(--color-ink-faint)" }}>
              {noBuild ? "General Learning Path" : `${context.systemVoltage ?? ""} ${context.batteryChemistry ?? ""} Build Path`.trim()}
            </p>
            <p className="text-base font-black" style={{ color: "var(--color-ink)" }}>
              {doneTopics === totalTopics && totalTopics > 0
                ? "Build Ready — All Topics Complete"
                : `${doneTopics} of ${totalTopics} topics complete`}
            </p>
          </div>
          <div className="relative w-14 h-14 flex-shrink-0">
            <svg viewBox="0 0 40 40" className="w-14 h-14 -rotate-90">
              <circle cx="20" cy="20" r="16" fill="none" stroke="#e0dbd0" strokeWidth="4" />
              <circle
                cx="20" cy="20" r="16" fill="none"
                stroke={overallPct === 100 ? "#16a34a" : "var(--color-learn)"}
                strokeWidth="4"
                strokeDasharray={`${(overallPct / 100) * 100.5} 100.5`}
                strokeLinecap="round"
              />
            </svg>
            <span
              className="absolute inset-0 flex items-center justify-center text-xs font-black"
              style={{ color: overallPct === 100 ? "#16a34a" : "var(--color-learn)" }}
            >
              {overallPct}%
            </span>
          </div>
        </div>

        {/* Stats row */}
        <div className="flex items-center gap-4 flex-wrap">
          {[
            { label: "Complete", value: doneTopics, color: "#16a34a", icon: "ri-check-line" },
            { label: "In Progress", value: inProgressTopics, color: "var(--color-learn)", icon: "ri-loader-4-line" },
            { label: "Remaining", value: totalTopics - doneTopics - inProgressTopics, color: "#a0b0a4", icon: "ri-circle-line" },
          ].map(s => (
            <div key={s.label} className="flex items-center gap-1.5">
              <i className={`${s.icon} text-[10px]`} style={{ color: s.color }} />
              <span className="text-xs font-bold" style={{ color: s.color }}>{s.value}</span>
              <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{s.label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* ── Next action CTA ── */}
      {nextTopic && (
        <div
          className="rounded-xl border px-4 py-3 flex items-center gap-3 cursor-pointer group transition-all"
          style={{ background: "#fff", borderColor: "rgba(45,106,79,0.2)" }}
          onClick={() => handleOpenTopic(nextTopic)}
        >
          <div
            className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0"
            style={{ background: "var(--color-learn)10" }}
          >
            <i className={`${nextTopic.icon} text-sm`} style={{ color: "var(--color-learn)" }} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-[10px] font-black uppercase tracking-widest mb-0.5" style={{ color: "var(--color-ink-faint)" }}>
              {nextTopic.status === "in-progress" ? "Continue" : "Up Next"}
            </p>
            <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{nextTopic.label}</p>
            <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>{nextTopic.why}</p>
          </div>
          <button
            className="flex items-center gap-1.5 text-xs font-bold px-4 py-2.5 rounded-xl text-white cursor-pointer whitespace-nowrap flex-shrink-0 transition-opacity group-hover:opacity-90"
            style={{ background: "var(--color-learn)" }}
          >
            {nextTopic.status === "in-progress" ? "Resume" : "Start"}
            <i className="ri-arrow-right-line text-[10px]" />
          </button>
        </div>
      )}

      {/* ── Phase blocks ── */}
      {phases.map((phase, i) => (
        <PhaseBlock
          key={phase.id}
          phase={phase}
          onOpenTopic={handleOpenTopic}
          defaultOpen={i === 0 || phase.topics.some(t => t.status === "in-progress")}
        />
      ))}
    </div>
  );
}
