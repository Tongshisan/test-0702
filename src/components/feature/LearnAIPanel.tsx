/**
 * LearnAIPanel — Claude AI tutor embedded in every learn section.
 *
 * Modes:
 *   explain    — Plain language explanation using user's build as analogy
 *   apply      — "What this means for YOUR specific build"
 *   simplify   — ELI5 version with everyday analogies
 *   deeper     — Technical depth, standards, edge cases
 *   quiz       — 3 questions: recall, application, build-specific
 *
 * Usage: Place at the bottom of any learn section. Pass sectionTitle
 * and sectionContent (clean text of the section).
 */
import { useState, useCallback, useRef, useEffect } from "react";
import { useExplainSection, type ExplainMode } from "@/hooks/useExplainSection";
import { useQuizSection, type QuizQuestion } from "@/hooks/useQuizSection";
import { useCheatSheet } from "@/hooks/useCheatSheet";
import { useSkillProfile } from "@/hooks/useSkillProfile";
import type { RigContext } from "@/hooks/useRigContext";
import { safeParseJson } from "@/lib/safeStorage";

interface Props {
  sectionTitle: string;
  sectionContent: string;
  rigContext: RigContext | null;
  pageId: string;
  sectionId: string;
  /** If true, shows the compact action bar. If false, panel is hidden until user opens. */
  defaultOpen?: boolean;
}

type PanelMode = "explain" | "apply" | "simplify" | "deeper" | "quiz" | "cheat" | null;

const MODE_CONFIG: Record<Exclude<PanelMode, null>, { label: string; icon: string; color: string; bg: string; border: string }> = {
  explain: { label: "Explain This", icon: "ri-lightbulb-line", color: "#7c3aed", bg: "rgba(124,58,237,0.08)", border: "rgba(124,58,237,0.2)" },
  apply: { label: "Apply to My Build", icon: "ri-tools-line", color: "#059669", bg: "rgba(5,150,105,0.08)", border: "rgba(5,150,105,0.2)" },
  simplify: { label: "Simplify", icon: "ri-magic-line", color: "#0284c7", bg: "rgba(2,132,199,0.08)", border: "rgba(2,132,199,0.2)" },
  deeper: { label: "Go Deeper", icon: "ri-microscope-line", color: "#b45309", bg: "rgba(180,83,9,0.08)", border: "rgba(180,83,9,0.2)" },
  quiz: { label: "Quiz Me", icon: "ri-questionnaire-line", color: "#d97706", bg: "rgba(217,119,6,0.08)", border: "rgba(217,119,6,0.2)" },
  cheat: { label: "Cheat Sheet", icon: "ri-file-list-3-line", color: "#6b7280", bg: "rgba(107,114,128,0.08)", border: "rgba(107,114,128,0.2)" },
};

function TypingIndicator() {
  return (
    <div className="flex items-center gap-1.5 py-2">
      <span className="w-1.5 h-1.5 rounded-full bg-stone-400 animate-bounce" style={{ animationDelay: "0ms" }} />
      <span className="w-1.5 h-1.5 rounded-full bg-stone-400 animate-bounce" style={{ animationDelay: "150ms" }} />
      <span className="w-1.5 h-1.5 rounded-full bg-stone-400 animate-bounce" style={{ animationDelay: "300ms" }} />
      <span className="text-[10px] text-stone-400 ml-1">Off-Grid Advisor is thinking...</span>
    </div>
  );
}

function QuizCard({ questions, onComplete }: { questions: QuizQuestion[]; onComplete: (score: number) => void }) {
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});
  const [score, setScore] = useState<number | null>(null);

  const handleSelect = (qId: string, idx: number) => {
    if (revealed[qId]) return;
    setAnswers((prev) => ({ ...prev, [qId]: idx }));
  };

  const handleReveal = (qId: string) => {
    if (answers[qId] === undefined) return;
    setRevealed((prev) => ({ ...prev, [qId]: true }));
  };

  const allRevealed = questions.every((q) => revealed[q.id]);

  useEffect(() => {
    if (allRevealed && score === null) {
      const correct = questions.filter((q) => answers[q.id] === q.correctIndex).length;
      setScore(correct);
      onComplete(correct);
    }
  }, [allRevealed, score, questions, answers, onComplete]);

  return (
    <div className="space-y-4">
      {questions.map((q, qi) => {
        const isRevealed = revealed[q.id];
        const selected = answers[q.id];
        return (
          <div key={q.id} className="bg-white border border-stone-200 rounded-xl p-4">
            <div className="flex items-center gap-2 mb-3">
              <span
                className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full"
                style={{
                  background: q.type === "recall" ? "rgba(124,58,237,0.1)" : q.type === "application" ? "rgba(5,150,105,0.1)" : "rgba(217,119,6,0.1)",
                  color: q.type === "recall" ? "#7c3aed" : q.type === "application" ? "#059669" : "#d97706",
                }}
              >
                {q.type === "recall" ? "Recall" : q.type === "application" ? "Apply" : "Your Build"}
              </span>
              <span className="text-[10px] text-stone-400">Question {qi + 1} of {questions.length}</span>
            </div>
            <p className="text-sm font-semibold text-stone-800 mb-3">{q.text}</p>
            <div className="space-y-2">
              {q.options.map((opt, idx) => {
                const isSelected = selected === idx;
                const isCorrect = idx === q.correctIndex;
                let borderColor = "#e5e7eb";
                let bgColor = "white";
                let textColor = "#57534e";

                if (isRevealed) {
                  if (isCorrect) {
                    borderColor = "rgba(34,197,94,0.4)";
                    bgColor = "rgba(34,197,94,0.06)";
                    textColor = "#16a34a";
                  } else if (isSelected && !isCorrect) {
                    borderColor = "rgba(239,68,68,0.4)";
                    bgColor = "rgba(239,68,68,0.06)";
                    textColor = "#dc2626";
                  }
                } else if (isSelected) {
                  borderColor = "rgba(124,58,237,0.4)";
                  bgColor = "rgba(124,58,237,0.06)";
                  textColor = "#7c3aed";
                }

                return (
                  <button
                    key={idx}
                    onClick={() => handleSelect(q.id, idx)}
                    disabled={isRevealed}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg border text-left text-xs transition-all cursor-pointer"
                    style={{ background: bgColor, borderColor, color: textColor }}
                  >
                    <span
                      className="w-5 h-5 flex items-center justify-center rounded-full text-[10px] font-bold flex-shrink-0 border"
                      style={{
                        borderColor: isSelected ? (isRevealed ? (isCorrect ? "#22c55e" : "#ef4444") : "#7c3aed") : "#d6d3d1",
                        background: isSelected ? (isRevealed ? (isCorrect ? "rgba(34,197,94,0.15)" : "rgba(239,68,68,0.15)") : "rgba(124,58,237,0.1)") : "white",
                        color: isSelected ? (isRevealed ? (isCorrect ? "#16a34a" : "#dc2626") : "#7c3aed") : "#a8a29e",
                      }}
                    >
                      {isRevealed && isCorrect ? <i className="ri-check-line" /> : isRevealed && isSelected ? <i className="ri-close-line" /> : String.fromCharCode(65 + idx)}
                    </span>
                    <span className="flex-1">{opt}</span>
                  </button>
                );
              })}
            </div>
            {!isRevealed && selected !== undefined && (
              <button
                onClick={() => handleReveal(q.id)}
                className="mt-3 text-xs font-semibold px-3 py-1.5 rounded-full cursor-pointer whitespace-nowrap transition-opacity hover:opacity-80"
                style={{ background: "var(--color-learn)", color: "white" }}
              >
                Check Answer
              </button>
            )}
            {isRevealed && (
              <div className="mt-3 bg-stone-50 border border-stone-200 rounded-lg p-3">
                <p className="text-xs text-stone-600 leading-relaxed">
                  <strong className="text-stone-800">Explanation:</strong> {q.explanation}
                </p>
              </div>
            )}
          </div>
        );
      })}
      {allRevealed && score !== null && (
        <div className="flex items-center gap-3 rounded-xl p-4" style={{ background: "color-mix(in srgb, var(--color-success) 8%, transparent)", border: "1px solid color-mix(in srgb, var(--color-success) 20%, transparent)" }}>
          <div className="w-10 h-10 flex items-center justify-center rounded-full flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-success) 12%, transparent)" }}>
            <i className="ri-trophy-line text-base" style={{ color: "var(--color-success)" }} />
          </div>
          <div>
            <p className="text-sm font-bold" style={{ color: "var(--color-success)" }}>
              {score === questions.length ? "Perfect! You nailed all 3." : score === 2 ? "Great job — 2 out of 3 correct." : score === 1 ? "Good effort — 1 out of 3. Review the section?" : "Keep learning — review this section and try again."}
            </p>
            <p className="text-xs mt-0.5" style={{ color: "color-mix(in srgb, var(--color-success) 80%, transparent)" }}>
              {score}/{questions.length} correct
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

export default function LearnAIPanel({ sectionTitle, sectionContent, buildContext, pageId, sectionId, defaultOpen = false }: Props) {
  const [activeMode, setActiveMode] = useState<PanelMode>(defaultOpen ? "explain" : null);
  const [quizScore, setQuizScore] = useState<number | null>(null);
  const [understood, setUnderstood] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  const explain = useExplainSection();
  const quiz = useQuizSection();
  const cheatSheet = useCheatSheet();
  const { profile: skillProfile, trackSimplifyClick, trackDeeperClick } = useSkillProfile();

  const hasBuild = buildContext?.hasSetup ?? false;

  // Persist "understood" state per section
  useEffect(() => {
    const key = `learn_understood_v1_${pageId}_${sectionId}`;
    try {
      const raw = localStorage.getItem(key);
      if (raw) setUnderstood(safeParseJson(raw, [] as unknown[]));
    } catch { /* noop */ }
  }, [pageId, sectionId]);

  const saveUnderstood = useCallback((val: boolean) => {
    const key = `learn_understood_v1_${pageId}_${sectionId}`;
    try { localStorage.setItem(key, JSON.stringify(val)); } catch { /* noop */ }
    setUnderstood(val);
  }, [pageId, sectionId]);

  const handleMode = useCallback(async (mode: Exclude<PanelMode, null>) => {
    // If clicking the same mode, close it
    if (activeMode === mode) {
      setActiveMode(null);
      explain.reset();
      quiz.reset();
      cheatSheet.reset();
      return;
    }

    setActiveMode(mode);
    explain.reset();
    quiz.reset();
    cheatSheet.reset();

    if (mode === "quiz") {
      await quiz.generateQuiz(sectionTitle, sectionContent, buildContext);
    } else if (mode === "cheat") {
      await cheatSheet.generate(sectionTitle, [sectionTitle], buildContext);
    } else {
      // explain, apply, simplify, deeper
      if (mode === "simplify") trackSimplifyClick(sectionId);
      if (mode === "deeper") trackDeeperClick(sectionId);
      await explain.explain({
        sectionTitle,
        sectionContent,
        mode: mode as ExplainMode,
        buildContext,
        skillLevel: skillProfile.skillLevel,
        lifeStage: skillProfile.lifeStage,
      });
    }
  }, [activeMode, explain, quiz, cheatSheet, sectionTitle, sectionContent, buildContext]);

  const handleQuizComplete = useCallback((score: number) => {
    setQuizScore(score);
    if (score >= 2) {
      saveUnderstood(true);
    }
  }, [saveUnderstood]);

  // Scroll panel into view when opened
  useEffect(() => {
    if (activeMode && panelRef.current) {
      setTimeout(() => {
        panelRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }, 100);
    }
  }, [activeMode]);

  const availableModes: Exclude<PanelMode, null>[] = [
    "explain",
    ...(hasBuild ? ["apply" as const] : []),
    "simplify",
    "deeper",
    "quiz",
  ];

  const activeConfig = activeMode ? MODE_CONFIG[activeMode] : null;

  return (
    <div className="mt-6" ref={panelRef}>
      {/* Action bar */}
      <div className="flex items-center gap-2 flex-wrap">
        {availableModes.map((mode) => {
          const cfg = MODE_CONFIG[mode];
          const isActive = activeMode === mode;
          return (
            <button
              key={mode}
              onClick={() => handleMode(mode)}
              className="flex items-center gap-1.5 text-[11px] font-semibold px-3 py-1.5 rounded-full border transition-all cursor-pointer whitespace-nowrap"
              style={{
                background: isActive ? cfg.bg : "white",
                borderColor: isActive ? cfg.border : "#e5e7eb",
                color: isActive ? cfg.color : "#78716c",
              }}
            >
              <i className={`${cfg.icon} text-[10px]`} />
              {cfg.label}
              {mode === "quiz" && quizScore !== null && (
                <span className="ml-0.5 text-[9px] font-bold px-1 py-0 rounded-full" style={{ background: "color-mix(in srgb, var(--color-success) 12%, transparent)", color: "var(--color-success)" }}>
                </span>
              )}
              {mode === "explain" && understood && (
                <span className="ml-0.5 text-[9px] font-bold px-1 py-0 rounded-full" style={{ background: "color-mix(in srgb, var(--color-success) 12%, transparent)", color: "var(--color-success)" }}>
                </span>
              )}
            </button>
          );
        })}

        {/* Understood toggle */}
        <button
          onClick={() => saveUnderstood(!understood)}
          className="flex items-center gap-1.5 text-[11px] font-semibold px-3 py-1.5 rounded-full border transition-all cursor-pointer whitespace-nowrap ml-auto"
          style={{
            background: understood ? "rgba(34,197,94,0.08)" : "white",
            borderColor: understood ? "rgba(34,197,94,0.25)" : "#e5e7eb",
            color: understood ? "#16a34a" : "#a8a29e",
          }}
          title={understood ? "Mark as not fully understood" : "I understand this section"}
        >
          <i className={`${understood ? "ri-check-double-line" : "ri-check-line"} text-[10px]`} />
          {understood ? "Understood" : "Got it?"}
        </button>
      </div>

      {/* Active panel */}
      {activeMode && activeConfig && (
        <div
          className="mt-3 rounded-xl border p-4 animate-in fade-in slide-in-from-top-2 duration-200"
          style={{ background: activeConfig.bg, borderColor: activeConfig.border }}
        >
          {/* Header */}
          <div className="flex items-center gap-2 mb-3">
            <div
              className="w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0"
              style={{ background: activeConfig.bg, border: `1px solid ${activeConfig.border}` }}
            >
              <i className={`${activeConfig.icon} text-xs`} style={{ color: activeConfig.color }} />
            </div>
            <span className="text-xs font-bold" style={{ color: activeConfig.color }}>
              {activeConfig.label}
            </span>
            {(explain.loading || quiz.loading || cheatSheet.loading) && <TypingIndicator />}
          </div>

          {/* Content */}
          {activeMode === "quiz" && quiz.questions.length > 0 && (
            <QuizCard questions={quiz.questions} onComplete={handleQuizComplete} />
          )}

          {activeMode === "quiz" && quiz.error && (
            <div className="rounded-lg p-3" style={{ background: "color-mix(in srgb, var(--color-danger) 6%, transparent)", border: "1px solid color-mix(in srgb, var(--color-danger) 20%, transparent)" }}>
              <p className="text-xs" style={{ color: "var(--color-danger)" }}>{quiz.error}</p>
            </div>
          )}

          {activeMode !== "quiz" && (
            <div className="text-sm text-stone-700 leading-relaxed whitespace-pre-wrap">
              {explain.text || (explain.loading ? "" : explain.error ? `Error: ${explain.error}` : "")}
            </div>
          )}

          {explain.error && activeMode !== "quiz" && (
            <div className="mt-3 rounded-lg p-3" style={{ background: "color-mix(in srgb, var(--color-danger) 6%, transparent)", border: "1px solid color-mix(in srgb, var(--color-danger) 20%, transparent)" }}>
              <p className="text-xs" style={{ color: "var(--color-danger)" }}>{explain.error}</p>
            </div>
          )}

          {/* Cheat sheet display */}
          {activeMode === "cheat" && cheatSheet.data && (
            <div className="space-y-3">
              <h4 className="text-sm font-bold text-stone-800">{cheatSheet.data.title}</h4>
              {cheatSheet.data.sections.map((s, i) => (
                <div key={i} className="bg-white border border-stone-200 rounded-lg p-3">
                  <p className="text-xs font-bold text-stone-700 mb-1">{s.heading}</p>
                  <p className="text-xs text-stone-600 leading-relaxed">{s.body}</p>
                </div>
              ))}
              {cheatSheet.data.keyNumbers.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {cheatSheet.data.keyNumbers.map((n, i) => (
                    <div key={i} className="bg-white border border-stone-200 rounded-lg p-3">
                      <p className="text-[10px] text-stone-400 uppercase tracking-wider">{n.label}</p>
                      <p className="text-sm font-bold text-stone-800">{n.value}</p>
                      <p className="text-[10px] text-stone-500">{n.context}</p>
                    </div>
                  ))}
                </div>
              )}
              {cheatSheet.data.safetyNote && (
                <div className="rounded-lg p-3" style={{ background: "color-mix(in srgb, var(--color-danger) 6%, transparent)", border: "1px solid color-mix(in srgb, var(--color-danger) 20%, transparent)" }}>
                  <p className="text-xs font-semibold" style={{ color: "var(--color-danger)" }}><i className="ri-error-warning-line mr-1" />{cheatSheet.data.safetyNote}</p>
                </div>
              )}
            </div>
          )}

          {/* Close button */}
          <div className="mt-3 flex items-center justify-end">
            <button
              onClick={() => {
                setActiveMode(null);
                explain.reset();
                quiz.reset();
                cheatSheet.reset();
              }}
              className="text-[10px] text-stone-400 hover:text-stone-600 transition-colors cursor-pointer"
            >
              Close panel <i className="ri-arrow-up-s-line" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}