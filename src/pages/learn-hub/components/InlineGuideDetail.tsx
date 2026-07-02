import { useState } from "react";
import { Link } from "react-router-dom";
import GlossaryTerm from "@/components/feature/GlossaryTerm";
import LearnAIPanel from "@/components/feature/LearnAIPanel";
import { useRigContext as useBuildContext } from "@/hooks/useRigContext";
import { GUIDE_MAP } from "@/pages/guides/guidesData";
import type { Guide } from "@/pages/guides/guidesData";

// ── Glossary term auto-linking ────────────────────────────────────────────────
const GUIDE_TERM_MAP: { pattern: RegExp; term: string }[] = [
  { pattern: /\bMPPT\b/g, term: "MPPT" },
  { pattern: /\bPWM\b/g, term: "PWM" },
  { pattern: /\bLiFePO4\b/g, term: "LiFePO4" },
  { pattern: /\bAGM\b/g, term: "AGM" },
  { pattern: /\bBMS\b/g, term: "BMS" },
  { pattern: /\bVoc\b/g, term: "Voc" },
  { pattern: /\bClass T\b/g, term: "Class T" },
  { pattern: /\bANL\b/g, term: "ANL" },
  { pattern: /\bampacity\b/gi, term: "Ampacity" },
  { pattern: /\bvoltage drop\b/gi, term: "Voltage Drop" },
  { pattern: /\bDoD\b/g, term: "DoD" },
  { pattern: /\bSoC\b/g, term: "SoC" },
];

function GuideText({ text }: { text: string }) {
  type Seg = { type: "text"; value: string } | { type: "term"; term: string; value: string };
  const segments: Seg[] = [{ type: "text", value: text }];
  for (const { pattern, term } of GUIDE_TERM_MAP) {
    const next: Seg[] = [];
    for (const seg of segments) {
      if (seg.type !== "text") { next.push(seg); continue; }
      const parts = seg.value.split(pattern);
      const matches = seg.value.match(pattern) ?? [];
      parts.forEach((part, i) => {
        if (part) next.push({ type: "text", value: part });
        if (matches[i]) next.push({ type: "term", term, value: matches[i] });
      });
    }
    segments.splice(0, segments.length, ...next);
  }
  return (
    <>
      {segments.map((seg, i) =>
        seg.type === "term"
          ? <GlossaryTerm key={i} term={seg.term}>{seg.value}</GlossaryTerm>
          : <span key={i}>{seg.value}</span>
      )}
    </>
  );
}

const SEVERITY_CONFIG = {
  danger:  { bg: "bg-[color-mix(in_srgb,var(--color-danger)_5%,transparent)]",    border: "border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]",    badge: "bg-[color-mix(in_srgb,var(--color-danger)_5%,transparent)] text-[var(--color-danger)] border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]",         label: "Safety Risk" },
  warning: { bg: "bg-[color-mix(in_srgb,var(--color-warning)_5%,transparent)]",  border: "border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]",  badge: "bg-[color-mix(in_srgb,var(--color-warning)_5%,transparent)] text-[var(--color-warning)] border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]",   label: "Common Error" },
  info:    { bg: "bg-[#faf8f4]", border: "border-[#e0dbd0]",  badge: "bg-[#f0ece4] text-[#5a6b5c] border-[#e0dbd0]", label: "Best Practice" },
};

interface InlineGuideDetailProps {
  guide: Guide;
  completed: boolean;
  onBack: () => void;
  onMarkDone: () => void;
  onOpenNext: (g: Guide) => void;
}

export default function InlineGuideDetail({ guide, completed, onBack, onMarkDone, onOpenNext }: InlineGuideDetailProps) {
  const [expandedMistake, setExpandedMistake] = useState<number | null>(null);
  const [justMarked, setJustMarked] = useState(false);
  const buildCtx = useBuildContext();

  const nextGuide = guide.nextGuideId ? GUIDE_MAP[guide.nextGuideId] : null;

  const difficultyMeta = {
    Beginner:     { icon: "ri-seedling-line",   color: "text-[var(--color-success)]", bg: "bg-[color-mix(in_srgb,var(--color-success)_5%,transparent)]", border: "border-[color-mix(in_srgb,var(--color-success)_20%,transparent)]" },
    Intermediate: { icon: "ri-bar-chart-line",  color: "text-[var(--color-warning)]",   bg: "bg-[color-mix(in_srgb,var(--color-warning)_5%,transparent)]",   border: "border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]" },
    Advanced:     { icon: "ri-flashlight-line", color: "text-[var(--color-danger)]",     bg: "bg-[color-mix(in_srgb,var(--color-danger)_5%,transparent)]",     border: "border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]" },
  }[guide.difficulty];

  const handleMarkDone = () => {
    onMarkDone();
    if (!completed) {
      setJustMarked(true);
      setTimeout(() => setJustMarked(false), 2500);
    }
  };

  return (
    <div className="flex flex-col gap-0">
      {/* Sticky back bar */}
      <div
        className="sticky top-[110px] z-20 flex items-center gap-3 px-4 py-2.5 rounded-xl mb-4"
        style={{ background: "rgba(248,246,241,0.97)", border: "1px solid #e0dbd0", backdropFilter: "blur(8px)" }}
      >
        <button
          onClick={onBack}
          className="flex items-center gap-1.5 text-xs font-bold cursor-pointer whitespace-nowrap transition-colors hover:opacity-70"
          style={{ color: "var(--color-learn)" }}
        >
          <i className="ri-arrow-left-line text-sm" />
          All Guides
        </button>
        <div className="flex-1 h-px" style={{ background: "#e0dbd0" }} />
        <button
          onClick={handleMarkDone}
          className="flex items-center gap-1.5 text-[10px] font-bold px-2.5 py-1.5 rounded-lg cursor-pointer whitespace-nowrap transition-all"
          style={completed
            ? { background: "rgba(22,163,74,0.1)", color: "#16a34a", border: "1px solid rgba(22,163,74,0.2)" }
            : { background: "#f0ece4", color: "#6b7c6e", border: "1px solid #e0dbd0" }
          }
        >
          <i className={completed ? "ri-check-double-line" : "ri-check-line"} />
          {justMarked ? "Marked!" : completed ? "Complete" : "Mark done"}
        </button>
      </div>

      {/* Guide header */}
      <div className={`${guide.bg} border ${guide.border} rounded-2xl p-5 mb-5`}>
        <div className="flex items-start gap-4">
          <div className={`w-12 h-12 flex items-center justify-center ${guide.bg} rounded-xl border ${guide.border} flex-shrink-0`}>
            <i className={`${guide.icon} ${guide.color} text-xl`} />
          </div>
          <div className="flex-1">
            <h2 className="text-xl font-black mb-1" style={{ color: "var(--color-ink)" }}>{guide.title}</h2>
            <p className="text-sm leading-relaxed" style={{ color: "#5a6b5c" }}>{guide.subtitle}</p>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-3">
          <div className={`flex items-center gap-2 ${difficultyMeta.bg} border ${difficultyMeta.border} rounded-xl px-3 py-2`}>
            <i className={`${difficultyMeta.icon} ${difficultyMeta.color} text-sm`} />
            <div>
              <p className="text-[9px] font-bold uppercase tracking-widest" style={{ color: "#a0a89e" }}>Difficulty</p>
              <p className={`text-xs font-bold ${difficultyMeta.color}`}>{guide.difficulty}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 rounded-xl px-3 py-2 border" style={{ background: "#faf8f4", borderColor: "#e0dbd0" }}>
            <i className="ri-time-line text-sm" style={{ color: "#7a8a7c" }} />
            <div>
              <p className="text-[9px] font-bold uppercase tracking-widest" style={{ color: "#a0a89e" }}>Time</p>
              <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{guide.time}</p>
            </div>
          </div>
          <div className={`flex items-center gap-2 ${guide.bg} border ${guide.border} rounded-xl px-3 py-2`}>
            <i className={`ri-list-check-2 ${guide.color} text-sm`} />
            <div>
              <p className="text-[9px] font-bold uppercase tracking-widest" style={{ color: "#a0a89e" }}>Steps</p>
              <p className={`text-xs font-bold ${guide.color}`}>{guide.steps.length} steps</p>
            </div>
          </div>
        </div>
      </div>

      {/* Safety note */}
      {guide.safetyNote && (
        <div className="rounded-xl p-4 flex items-start gap-3 border mb-4" style={{ background: "#fff5f5", borderColor: "#fecaca" }}>
          <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "#fee2e2" }}>
            <i className="ri-error-warning-line text-[var(--color-danger)]" />
          </div>
          <div>
            <p className="text-xs font-bold mb-1 uppercase tracking-wider text-[var(--color-danger)]">Safety First</p>
            <p className="text-xs leading-relaxed" style={{ color: "#5a6b5c" }}>{guide.safetyNote}</p>
          </div>
        </div>
      )}

      {/* Tools & Materials */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-5">
        {guide.tools.length > 0 && (
          <div className="border rounded-xl p-4" style={{ background: "#faf8f4", borderColor: "#e0dbd0" }}>
            <div className="flex items-center gap-2 mb-3">
              <div className="w-6 h-6 flex items-center justify-center rounded-lg" style={{ background: "rgba(249,115,22,0.1)" }}>
                <i className="ri-hammer-line text-[#f97316] text-xs" />
              </div>
              <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Tools Required</p>
            </div>
            <ul className="space-y-1.5">
              {guide.tools.map((t) => (
                <li key={t} className="flex items-start gap-2">
                  <i className="ri-checkbox-blank-circle-line text-[9px] mt-1 flex-shrink-0" style={{ color: "#f97316" }} />
                  <p className="text-xs leading-relaxed" style={{ color: "#5a6b5c" }}>{t}</p>
                </li>
              ))}
            </ul>
          </div>
        )}
        {guide.materials.length > 0 && (
          <div className="border rounded-xl p-4" style={{ background: "#faf8f4", borderColor: "#e0dbd0" }}>
            <div className="flex items-center gap-2 mb-3">
              <div className="w-6 h-6 flex items-center justify-center rounded-lg bg-[var(--color-info)]/8">
                <i className="ri-shopping-bag-line text-[var(--color-info)] text-xs" />
              </div>
              <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Parts &amp; Materials</p>
            </div>
            <ul className="space-y-1.5">
              {guide.materials.map((m) => (
                <li key={m} className="flex items-start gap-2">
                  <i className="ri-checkbox-blank-circle-line text-[var(--color-info)] text-[9px] mt-1 flex-shrink-0" />
                  <p className="text-xs leading-relaxed" style={{ color: "#5a6b5c" }}>{m}</p>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Steps */}
      <div className="mb-5">
        <h3 className="text-sm font-bold mb-4" style={{ color: "var(--color-ink)" }}>Step-by-Step Instructions</h3>
        <div className="space-y-3">
          {guide.steps.map((step, i) => (
            <div key={i} className="flex gap-4 items-start">
              <div className={`w-7 h-7 flex items-center justify-center rounded-full ${guide.bg} border ${guide.border} flex-shrink-0 mt-0.5`}>
                <span className={`text-xs font-black ${guide.color}`}>{i + 1}</span>
              </div>
              <div className="flex-1 border rounded-xl p-4" style={{ background: "#faf8f4", borderColor: "#e0dbd0" }}>
                <p className="text-sm font-semibold mb-1.5" style={{ color: "var(--color-ink)" }}>{step.title}</p>
                <p className="text-xs leading-relaxed" style={{ color: "#5a6b5c" }}>
                  <GuideText text={step.detail} />
                </p>
                {step.warning && (
                  <div className="mt-3 flex items-start gap-2 rounded-lg px-3 py-2 border" style={{ background: "#fff5f5", borderColor: "#fecaca" }}>
                    <i className="ri-error-warning-line text-[var(--color-danger)] text-xs flex-shrink-0 mt-0.5" />
                    <p className="text-xs leading-relaxed text-[var(--color-danger)]">{step.warning}</p>
                  </div>
                )}
                {step.tip && (
                  <div className="mt-3 flex items-start gap-2 rounded-lg px-3 py-2 border" style={{ background: "rgba(249,115,22,0.05)", borderColor: "rgba(249,115,22,0.2)" }}>
                    <i className="ri-lightbulb-line text-[#f97316] text-xs flex-shrink-0 mt-0.5" />
                    <p className="text-xs leading-relaxed" style={{ color: "#5a6b5c" }}>{step.tip}</p>
                  </div>
                )}
                {step.toolLink && (
                  <Link to={step.toolLink.to} className="mt-3 inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--color-info)] hover:text-[var(--color-info)] transition-colors cursor-pointer">
                    <i className={`${step.toolLink.icon} text-[11px]`} />
                    {step.toolLink.label}
                    <i className="ri-arrow-right-line text-[10px]" />
                  </Link>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Common Mistakes */}
      {guide.mistakes.length > 0 && (
        <div className="mb-5">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0 bg-[color-mix(in_srgb,var(--color-danger)_5%,transparent)] border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]">
              <i className="ri-error-warning-line text-[var(--color-danger)] text-sm" />
            </div>
            <h3 className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Common Mistakes</h3>
            {guide.mistakes.filter(m => m.severity === "danger").length > 0 && (
              <span className="text-[9px] font-bold text-[var(--color-danger)] bg-[color-mix(in_srgb,var(--color-danger)_5%,transparent)] border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] px-1.5 py-0.5 rounded-full ml-auto">
                {guide.mistakes.filter(m => m.severity === "danger").length} safety
              </span>
            )}
          </div>
          <div className="space-y-2">
            {guide.mistakes.map((m, i) => {
              const cfg = SEVERITY_CONFIG[m.severity];
              const isOpen = expandedMistake === i;
              return (
                <div key={i} className={`${cfg.bg} border ${cfg.border} rounded-xl overflow-hidden`}>
                  <button
                    onClick={() => setExpandedMistake(isOpen ? null : i)}
                    className="w-full flex items-start gap-3 px-4 py-3.5 text-left cursor-pointer transition-colors"
                  >
                    <div className="w-5 h-5 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5">
                      <i className={`${m.icon} text-xs ${m.severity === "danger" ? "text-[var(--color-danger)]" : m.severity === "warning" ? "text-[var(--color-warning)]" : "text-[#5a6b5c]"}`} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                        <span className={`text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-full border ${cfg.badge}`}>{cfg.label}</span>
                        <span className="text-xs font-semibold" style={{ color: "var(--color-ink)" }}>{m.title}</span>
                      </div>
                      <p className="text-[11px] leading-snug" style={{ color: "#7a8a7c" }}>{m.short}</p>
                    </div>
                    <div className={`w-5 h-5 flex items-center justify-center flex-shrink-0 mt-0.5 transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`}>
                      <i className="ri-arrow-down-s-line text-sm" style={{ color: "#a0a89e" }} />
                    </div>
                  </button>
                  {isOpen && (
                    <div className="px-4 pb-4 pt-0 border-t" style={{ borderColor: "#e0dbd0" }}>
                      <p className="text-xs leading-relaxed mt-3 mb-3" style={{ color: "#5a6b5c" }}>
                        <GuideText text={m.detail} />
                      </p>
                      <div className="flex items-start gap-2 rounded-lg px-3 py-2.5 border" style={{ background: "#f0fdf4", borderColor: "#bbf7d0" }}>
                        <i className="ri-check-line text-[var(--color-success)] text-xs flex-shrink-0 mt-0.5" />
                        <p className="text-xs leading-relaxed text-[var(--color-success)]"><span className="font-semibold">Fix: </span>{m.fix}</p>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* AI Tutor */}
      <LearnAIPanel
        sectionTitle={guide.title}
        sectionContent={`${guide.subtitle} Steps: ${guide.steps.slice(0, 4).map((s, i) => `${i + 1}. ${s.title}: ${s.detail}`).join(" ")}`}
        buildContext={buildCtx.ready ? buildCtx : null}
        pageId="guides"
        sectionId={guide.id}
      />

      {/* Mark done + Next guide */}
      <div className="border-t pt-5 space-y-3 mt-4" style={{ borderColor: "#e0dbd0" }}>
        <button
          onClick={handleMarkDone}
          className="w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-semibold transition-all cursor-pointer border"
          style={completed
            ? { background: "rgba(34,197,94,0.08)", borderColor: "rgba(34,197,94,0.3)", color: "#16a34a" }
            : { background: "#faf8f4", borderColor: "#e0dbd0", color: "#7a8a7c" }
          }
        >
          <i className={completed ? "ri-check-double-line" : "ri-check-line"} />
          {completed ? "Marked as complete" : "Mark as complete"}
        </button>

        {nextGuide && (
          <div className="border rounded-xl p-4 flex items-center gap-4" style={{ background: "#faf8f4", borderColor: "#e0dbd0" }}>
            <div className={`w-9 h-9 flex items-center justify-center ${nextGuide.bg} rounded-xl border ${nextGuide.border} flex-shrink-0`}>
              <i className={`${nextGuide.icon} ${nextGuide.color} text-sm`} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[9px] font-bold uppercase tracking-widest mb-0.5" style={{ color: "#a0a89e" }}>Up Next</p>
              <p className="text-xs font-semibold leading-tight truncate" style={{ color: "var(--color-ink)" }}>{nextGuide.title}</p>
              <p className="text-[10px] mt-0.5" style={{ color: "#7a8a7c" }}>{nextGuide.difficulty} · {nextGuide.time}</p>
            </div>
            <button
              onClick={() => onOpenNext(nextGuide)}
              className={`flex items-center gap-1.5 ${nextGuide.color} text-xs font-semibold hover:opacity-80 transition-opacity cursor-pointer whitespace-nowrap flex-shrink-0`}
            >
              Open <i className="ri-arrow-right-line" />
            </button>
          </div>
        )}

        <button
          onClick={onBack}
          className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-semibold border cursor-pointer whitespace-nowrap transition-all"
          style={{ background: "rgba(45,106,79,0.06)", borderColor: "rgba(45,106,79,0.2)", color: "var(--color-learn)" }}
        >
          <i className="ri-arrow-left-line" />
          Back to All Guides
        </button>
      </div>
    </div>
  );
}
