import { useState } from "react";
import type { RuleCategory, RuleItem } from "@/mocks/rulesRegistry";

interface Props {
  category: RuleCategory;
  rules: RuleItem[];
  isExpanded: boolean;
  onToggle: () => void;
  onSelectRule: (rule: RuleItem) => void;
}

export default function RuleCategoryCard({ category, rules, isExpanded, onToggle, onSelectRule }: Props) {
  const [hoveredRule, setHoveredRule] = useState<string | null>(null);

  const hardCount = rules.filter((r) => r.severity === "hard").length;
  const softCount = rules.filter((r) => r.severity === "soft").length;
  const infoCount = rules.filter((r) => r.severity === "info").length;

  const severityDot = (severity: string) => {
    switch (severity) {
      case "hard": return "bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)]0";
      case "soft": return "bg-[color-mix(in_srgb,var(--color-warning)_10%,transparent)]0";
      case "info": return "bg-blue-400";
      default: return "bg-gray-400";
    }
  };

  const confidenceBadge = (confidence: string) => {
    switch (confidence) {
      case "established": return { bg: "color-mix(in srgb, var(--color-success) 10%, transparent)", color: "var(--color-success)", label: "Established" };
      case "expert": return { bg: "color-mix(in srgb, var(--color-learn) 10%, transparent)", color: "var(--color-learn)", label: "Expert Verified" };
      case "community": return { bg: "color-mix(in srgb, var(--color-warning) 10%, transparent)", color: "var(--color-warning)", label: "Community" };
      case "pending": return { bg: "color-mix(in srgb, var(--color-ink-faint) 10%, transparent)", color: "var(--color-ink-muted)", label: "Pending Review" };
      default: return { bg: "color-mix(in srgb, var(--color-ink-faint) 10%, transparent)", color: "var(--color-ink-muted)", label: confidence };
    }
  };

  return (
    <div
      className="rounded-2xl border overflow-hidden transition-all duration-300"
      style={{
        background: "var(--color-card)",
        borderColor: isExpanded ? `${category.accentColor}30` : "var(--color-surface-border)",
        boxShadow: isExpanded ? `0 4px 24px ${category.accentColor}10` : "none",
      }}
    >
      {/* Header */}
      <button
        onClick={onToggle}
        className="w-full flex items-center gap-4 p-5 text-left cursor-pointer transition-all"
        style={{ background: isExpanded ? `${category.accentColor}06` : "transparent" }}
      >
        <div
          className="w-12 h-12 flex items-center justify-center rounded-xl flex-shrink-0 transition-transform duration-300"
          style={{
            background: `${category.accentColor}12`,
            transform: isExpanded ? "scale(1.05)" : "scale(1)",
          }}
        >
          <i className={`${category.icon} text-xl`} style={{ color: category.accentColor }} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-0.5">
            <h3 className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>
              {category.label}
            </h3>
            <span
              className="text-[10px] font-bold px-2 py-0.5 rounded-full"
              style={{ background: `${category.accentColor}12`, color: category.accentColor }}
            >
              {rules.length} rules
            </span>
          </div>
          <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
            {category.description}
          </p>
        </div>
        <div className="flex items-center gap-3 flex-shrink-0">
          {/* Severity counts */}
          <div className="hidden sm:flex items-center gap-2">
            {hardCount > 0 && (
              <span className="flex items-center gap-1 text-[10px] font-semibold" style={{ color: "var(--color-danger)" }}>
                <span className="w-1.5 h-1.5 rounded-full bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)]0" />
                {hardCount} hard
              </span>
            )}
            {softCount > 0 && (
              <span className="flex items-center gap-1 text-[10px] font-semibold" style={{ color: "var(--color-warning)" }}>
                <span className="w-1.5 h-1.5 rounded-full bg-[color-mix(in_srgb,var(--color-warning)_10%,transparent)]0" />
                {softCount} soft
              </span>
            )}
          </div>
          <i
            className={`ri-arrow-down-s-line text-lg transition-transform duration-300 ${isExpanded ? "rotate-180" : ""}`}
            style={{ color: "var(--color-ink-faint)" }}
          />
        </div>
      </button>

      {/* Expanded rule list */}
      {isExpanded && (
        <div className="border-t" style={{ borderColor: "var(--color-surface-border)" }}>
          <div className="p-4 space-y-2">
            {rules.map((rule, idx) => {
              const conf = confidenceBadge(rule.confidence);
              const isHovered = hoveredRule === rule.id;
              return (
                <button
                  key={rule.id}
                  onClick={() => onSelectRule(rule)}
                  onMouseEnter={() => setHoveredRule(rule.id)}
                  onMouseLeave={() => setHoveredRule(null)}
                  className="w-full text-left rounded-xl border p-4 transition-all duration-200 cursor-pointer animate-fade-up"
                  style={{
                    background: isHovered ? `${category.accentColor}04` : "var(--color-surface-alt)",
                    borderColor: isHovered ? `${category.accentColor}25` : "var(--color-surface-border)",
                    animationDelay: `${idx * 0.04}s`,
                  }}
                >
                  <div className="flex items-start gap-3">
                    <div className="flex flex-col items-center gap-1 flex-shrink-0 pt-0.5">
                      <span className={`w-2 h-2 rounded-full ${severityDot(rule.severity)}`} />
                      <span className="text-[9px] font-bold" style={{ color: rule.severity === "hard" ? "var(--color-danger)" : rule.severity === "soft" ? "var(--color-warning)" : "var(--color-ink-muted)" }}>
                        {rule.severity}
                      </span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-[10px] font-black px-1.5 py-0.5 rounded" style={{ background: `${category.accentColor}10`, color: category.accentColor }}>
                          {rule.id}
                        </span>
                        <span
                          className="text-[9px] font-bold px-1.5 py-0.5 rounded-full"
                          style={{ background: conf.bg, color: conf.color }}
                        >
                          {conf.label}
                        </span>
                        {rule.challengeCount > 0 && (
                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "rgba(239,68,68,0.1)", color: "var(--color-danger)" }}>
                            <i className="ri-flag-line mr-0.5" />
                            {rule.challengeCount} challenge{rule.challengeCount > 1 ? "s" : ""}
                          </span>
                        )}
                      </div>
                      <h4 className="text-xs font-bold mb-1" style={{ color: "var(--color-ink)" }}>
                        {rule.title}
                      </h4>
                      <p className="text-[11px] leading-relaxed line-clamp-2" style={{ color: "var(--color-ink-muted)" }}>
                        {rule.rule}
                      </p>
                      <div className="flex items-center gap-3 mt-2">
                        <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
                          <i className="ri-shield-check-line mr-0.5" />
                          {rule.verifiedBy.length} verified
                        </span>
                        <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
                          <i className="ri-bookmark-line mr-0.5" />
                          {rule.citations.length} citations
                        </span>
                        <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
                          <i className="ri-time-line mr-0.5" />
                          {rule.lastVerified}
                        </span>
                      </div>
                    </div>
                    <i className="ri-arrow-right-line text-sm flex-shrink-0 mt-1" style={{ color: "var(--color-ink-faint)" }} />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}