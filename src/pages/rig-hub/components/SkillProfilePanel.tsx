/**
 * SkillProfilePanel — "Learn Next" based on user's skill profile + rig gaps
 *
 * Shows skill level badge, weak topics relevant to the rig, and
 * recommended next lesson based on rig readiness gaps.
 */

import { useState, useMemo } from "react";
import { useSkillProfile } from "@/hooks/useSkillProfile";
import { useWatt } from "@/contexts/WattContext";
import type { RigHubReadinessResult, ReadinessGap } from "@/hooks/useRigReadiness";

const P = {
  bg: "var(--color-card)",
  border: "var(--color-surface-border)",
  ink: "var(--color-ink)",
  inkMuted: "var(--color-ink-muted)",
  inkFaint: "var(--color-ink-faint)",
  a: "#b45309",
  aSoft: "rgba(180,83,9,0.06)",
  aLight: "rgba(180,83,9,0.10)",
  aText: "#92400e",
};

interface Props {
  readiness: RigHubReadinessResult | null;
}

const GAP_TOPIC_MAP: Record<string, string> = {
  "battery-undersized": "Battery Sizing",
  "battery-missing": "Battery Basics",
  "solar-undersized": "Solar Sizing",
  "solar-missing": "Solar Panels 101",
  "mppt-missing": "MPPT Controllers",
  "inverter-missing": "Inverter Selection",
  "inverter-undersized": "Inverter Sizing",
  "dcdc-missing": "DC-DC Charging",
  "loads-missing": "Load Analysis",
  "location-missing": "Solar Yield & Location",
  "cable-undersized": "Cable Sizing",
  "autonomy-low": "Battery Autonomy",
};

export default function SkillProfilePanel({ readiness }: Props) {
  const { profile, loading } = useSkillProfile();
  const { openWatt } = useWatt();

  // Derive recommended topic from readiness gaps
  const recommendedTopic = useMemo(() => {
    if (!readiness?.gaps?.length) return null;
    const gap = readiness.gaps.find((g: ReadinessGap) => g.severity === "critical" || g.severity === "important");
    if (!gap) return null;
    return GAP_TOPIC_MAP[gap.id] ?? gap.title;
  }, [readiness]);

  const skillLabel = (() => {
    switch (profile.skillLevel) {
      case "beginner": return "Beginner";
      case "intermediate": return "Intermediate";
      case "advanced": return "Advanced";
      case "expert": return "Expert";
      default: return "Beginner";
    }
  })();

  const skillColor = (() => {
    switch (profile.skillLevel) {
      case "beginner": return "#0891b2";
      case "intermediate": return P.a;
      case "advanced": return "#7c3aed";
      case "expert": return "#15803d";
      default: return "#0891b2";
    }
  })();

  if (loading) {
    return (
      <div className="rounded-2xl border p-4" style={{ background: P.bg, borderColor: P.border }}>
        <div className="flex items-center justify-center py-4">
          <i className="ri-loader-4-line animate-spin text-sm" style={{ color: P.inkFaint }} />
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border overflow-hidden" style={{ background: P.bg, borderColor: P.border }}>
      <div className="p-4 border-b" style={{ borderColor: P.border }}>
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 flex items-center justify-center rounded-xl" style={{ background: `${skillColor}15` }}>
            <i className="ri-graduation-cap-line text-lg" style={{ color: skillColor }} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <p className="text-sm font-extrabold" style={{ color: P.ink }}>Learning Profile</p>
              <span
                className="text-[9px] font-black px-1.5 py-0.5 rounded-full"
                style={{ background: `${skillColor}15`, color: skillColor }}
              >
                {skillLabel}
              </span>
            </div>
            <p className="text-[10px]" style={{ color: P.inkFaint }}>
              {profile.assessmentCompleted ? "Assessment complete" : "Complete your skill assessment"}
            </p>
          </div>
        </div>
      </div>

      {/* Weak topics */}
      {profile.weakTopics.length > 0 && (
        <div className="px-4 pt-3">
          <p className="text-[9px] font-black uppercase tracking-widest mb-2" style={{ color: P.inkFaint }}>Focus Areas</p>
          <div className="flex flex-wrap gap-1.5">
            {profile.weakTopics.slice(0, 4).map((topic) => (
              <span
                key={topic}
                className="text-[10px] font-semibold px-2 py-1 rounded-lg"
                style={{ background: P.aSoft, color: P.aText }}
              >
                {topic}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Recommended next lesson */}
      {recommendedTopic && (
        <div className="px-4 py-3">
          <div
            className="flex items-start gap-2.5 p-2.5 rounded-xl border cursor-pointer"
            style={{ background: P.aSoft, borderColor: `${P.a}30` }}
            onClick={() => openWatt({ prefill: `Teach me about ${recommendedTopic}`, page: "rig-hub" })}
          >
            <div className="w-6 h-6 flex items-center justify-center rounded-md flex-shrink-0" style={{ background: `${P.a}15` }}>
              <i className="ri-book-open-line text-[10px]" style={{ color: P.aText }} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[11px] font-bold" style={{ color: P.aText }}>Learn Next: {recommendedTopic}</p>
              <p className="text-[10px]" style={{ color: P.inkMuted }}>Based on your rig&apos;s readiness gaps</p>
            </div>
            <i className="ri-arrow-right-line text-xs flex-shrink-0 mt-1" style={{ color: P.aText }} />
          </div>
        </div>
      )}

      {!profile.assessmentCompleted && (
        <a
          href="/learn"
          className="block w-full text-center py-2.5 text-[10px] font-bold cursor-pointer"
          style={{ color: P.aText }}
        >
          Take Skill Assessment <i className="ri-arrow-right-line text-[9px]" />
        </a>
      )}
    </div>
  );
}