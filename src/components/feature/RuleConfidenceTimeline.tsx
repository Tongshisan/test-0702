// ── Rule Confidence Timeline — Visual evolution from pending to established ──
// Rolls Royce: Elegant horizontal timeline with animated transitions,
// confidence decay indicators, re-verify prompts.

import { useMemo } from "react";
import type { RuleItem } from "@/mocks/rulesRegistry";

interface ConfidenceStage {
  label: string;
  description: string;
  color: string;
  icon: string;
  date: string;
  verifier: string | null;
}

interface Props {
  rule: RuleItem;
}

export default function RuleConfidenceTimeline({ rule }: Props) {
  const stages = useMemo((): ConfidenceStage[] => {
    const result: ConfidenceStage[] = [
      {
        label: "Pending Review",
        description: "Submitted by community, awaiting verification",
        color: "#f97316",
        icon: "ri-time-line",
        date: rule.lastVerified ? `${rule.lastVerified} - 30 days` : "2026-03-01",
        verifier: null,
      },
    ];

    if (rule.confidence !== "pending") {
      result.push({
        label: "Community Consensus",
        description: "Multiple builders confirmed through experience",
        color: "#38bdf8",
        icon: "ri-group-line",
        date: rule.lastVerified ? `${rule.lastVerified} - 14 days` : "2026-03-15",
        verifier: null,
      });
    }

    if (rule.confidence === "expert" || rule.confidence === "established") {
      const verifier = rule.verifiedBy[0] ?? "Unknown";
      result.push({
        label: "Expert Verified",
        description: `Verified by ${verifier}`,
        color: "#a78bfa",
        icon: "ri-shield-check-line",
        date: rule.lastVerified ?? "2026-04-01",
        verifier,
      });
    }

    if (rule.confidence === "established") {
      result.push({
        label: "Established",
        description: "Unchallenged for 6+ months, cited in standards",
        color: "#22c55e",
        icon: "ri-award-line",
        date: rule.lastVerified ?? "2026-04-15",
        verifier: null,
      });
    }

    return result;
  }, [rule]);

  const currentIndex = stages.length - 1;
  const monthsSinceVerified = useMemo(() => {
    if (!rule.lastVerified) return 0;
    const verified = new Date(rule.lastVerified);
    const now = new Date("2026-05-01");
    return Math.floor((now.getTime() - verified.getTime()) / (1000 * 60 * 60 * 24 * 30));
  }, [rule.lastVerified]);

  const needsReverify = rule.confidence === "established" && monthsSinceVerified > 12;

  return (
    <div className="space-y-3">
      {/* Timeline header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>
            Confidence Evolution
          </span>
          <span
            className="text-[9px] px-2 py-0.5 rounded-full font-bold"
            style={{
              background: stages[currentIndex].color + "15",
              color: stages[currentIndex].color,
            }}
          >
            {stages[currentIndex].label}
          </span>
        </div>
        {monthsSinceVerified > 0 && (
          <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
            Verified {monthsSinceVerified} month{monthsSinceVerified > 1 ? "s" : ""} ago
          </span>
        )}
      </div>

      {/* Timeline */}
      <div className="relative">
        {/* Connecting line */}
        <div
          className="absolute top-4 left-0 right-0 h-0.5"
          style={{ background: "var(--color-surface-border)" }}
        />

        <div className="relative flex items-start gap-1">
          {stages.map((stage, idx) => {
            const isCurrent = idx === currentIndex;
            const isPast = idx < currentIndex;
            const isFuture = idx > currentIndex;

            return (
              <div key={stage.label} className="flex-1 flex flex-col items-center gap-2">
                {/* Node */}
                <div
                  className="relative z-10 w-8 h-8 flex items-center justify-center rounded-full transition-all"
                  style={{
                    background: isCurrent ? stage.color + "20" : isPast ? stage.color + "15" : "var(--color-surface-muted)",
                    border: `2px solid ${isCurrent ? stage.color : isPast ? stage.color + "60" : "var(--color-surface-border)"}`,
                  }}
                >
                  <i
                    className={`${stage.icon} text-sm`}
                    style={{ color: isCurrent || isPast ? stage.color : "var(--color-ink-faint)" }}
                  />
                  {isCurrent && (
                    <div
                      className="absolute inset-0 rounded-full animate-ping"
                      style={{ background: stage.color + "20" }}
                    />
                  )}
                </div>

                {/* Label */}
                <div className="text-center">
                  <p
                    className="text-[9px] font-bold"
                    style={{ color: isCurrent ? stage.color : isPast ? "var(--color-ink-muted)" : "var(--color-ink-faint)" }}
                  >
                    {stage.label}
                  </p>
                  <p className="text-[8px] mt-0.5 max-w-[80px] leading-tight" style={{ color: "var(--color-ink-faint)" }}>
                    {stage.description}
                  </p>
                  <p className="text-[8px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>
                    {stage.date}
                  </p>
                  {stage.verifier && (
                    <p className="text-[8px] mt-0.5 font-semibold" style={{ color: stage.color }}>
                      <i className="ri-shield-check-line mr-0.5" />
                      {stage.verifier}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Re-verify warning */}
      {needsReverify && (
        <div
          className="rounded-xl border p-3 flex items-start gap-3"
          style={{ background: "rgba(249,115,22,0.04)", borderColor: "rgba(249,115,22,0.15)" }}
        >
          <div className="w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "rgba(249,115,22,0.1)" }}>
            <i className="ri-refresh-line text-xs" style={{ color: "#f97316" }} />
          </div>
          <div>
            <p className="text-[11px] font-bold" style={{ color: "#f97316" }}>
              Re-verification Recommended
            </p>
            <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
              This rule has been established for {monthsSinceVerified} months with no challenges. Consider requesting a fresh expert review to maintain currency.
            </p>
          </div>
        </div>
      )}

      {/* Stats */}
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-1.5">
          <i className="ri-shield-check-line text-[10px]" style={{ color: "var(--color-ink-faint)" }} />
          <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
            {rule.verifiedBy.length} expert{rule.verifiedBy.length > 1 ? "s" : ""} verified
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <i className="ri-discuss-line text-[10px]" style={{ color: "var(--color-ink-faint)" }} />
          <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
            {rule.challengeCount} challenge{rule.challengeCount !== 1 ? "s" : ""} ({rule.challengeResolved} resolved)
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <i className="ri-bookmark-line text-[10px]" style={{ color: "var(--color-ink-faint)" }} />
          <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
            {rule.citations.length} citation{rule.citations.length !== 1 ? "s" : ""}
          </span>
        </div>
      </div>
    </div>
  );
}