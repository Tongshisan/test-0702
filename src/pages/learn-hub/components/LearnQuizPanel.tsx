import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { useRigContext as useBuildContext } from "@/hooks/useRigContext";
import { useWattMemory } from "@/hooks/useWattMemory";
import { safeParseJson } from "@/lib/safeStorage";

interface QuizQuestion {
  id: string;
  type: "recall" | "application" | "build-specific";
  text: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

interface QuizResult {
  questionId: string;
  selectedIndex: number;
  correct: boolean;
}

interface LearnQuizPanelProps {
  moduleId: string;
  sectionTitle: string;
  sectionContent: string;
  onDismiss: () => void;
}

const TYPE_LABELS: Record<string, { label: string; icon: string; color: string }> = {
  recall:         { label: "Knowledge Check",  icon: "ri-brain-line",        color: "text-[var(--color-info)]" },
  application:    { label: "Apply It",         icon: "ri-tools-line",        color: "text-[var(--color-warning)]" },
  "build-specific": { label: "Your Build",    icon: "ri-settings-3-line",   color: "text-[var(--color-success)]" },
};

const QUIZ_DONE_KEY = "learn_quiz_done_v1";

function getQuizDone(): Set<string> {
  try {
    const raw = localStorage.getItem(QUIZ_DONE_KEY);
    return raw ? new Set(safeParseJson(raw, [] as string[])) : new Set();
  } catch { return new Set(); }
}

function markQuizDone(key: string) {
  try {
    const set = getQuizDone();
    set.add(key);
    localStorage.setItem(QUIZ_DONE_KEY, JSON.stringify([...set]));
  } catch { /* noop */ }
}

export function isQuizDone(key: string): boolean {
  return getQuizDone().has(key);
}

export default function LearnQuizPanel({ moduleId, sectionTitle, sectionContent, onDismiss }: LearnQuizPanelProps) {
  const buildCtx = useBuildContext();
  const wattMemory = useWattMemory();
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentQ, setCurrentQ] = useState(0);
  const [results, setResults] = useState<QuizResult[]>([]);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    const buildContext = buildCtx.ready ? {
      hasSetup: buildCtx.hasSetup,
      systemVoltage: buildCtx.systemVoltage,
      batteryChemistry: buildCtx.batteryChemistry,
      registrationRegion: buildCtx.registrationRegion,
      components: buildCtx.components,
    } : null;

    supabase.functions
      .invoke("quiz-learn-section", {
        body: { sectionTitle, sectionContent, buildContext },
      })
      .then(({ data, error: fnErr }) => {
        if (cancelled) return;
        if (fnErr) { setError("Couldn't load quiz — try again later."); setLoading(false); return; }
        const qs: QuizQuestion[] = data?.questions ?? [];
        if (qs.length === 0) { setError("No questions generated."); setLoading(false); return; }
        setQuestions(qs);
        setLoading(false);
      })
      .catch(() => {
        if (!cancelled) { setError("Couldn't load quiz."); setLoading(false); }
      });

    return () => { cancelled = true; };
  }, [moduleId, sectionTitle, sectionContent, buildCtx]);

  const q = questions[currentQ];
  const score = results.filter((r) => r.correct).length;
  const passed = done && score >= Math.ceil(questions.length * 0.67);

  const handleSelect = (idx: number) => {
    if (revealed) return;
    setSelectedIndex(idx);
  };

  const handleCheck = () => {
    if (selectedIndex === null || !q) return;
    const isCorrect = selectedIndex === q.correctIndex;
    setRevealed(true);
    setResults((prev) => [
      ...prev,
      { questionId: q.id, selectedIndex, correct: isCorrect },
    ]);
    // Tell Watt's memory about this quiz result
    wattMemory.recordQuizResult(sectionTitle, isCorrect);
  };

  const handleNext = () => {
    if (currentQ < questions.length - 1) {
      setCurrentQ((c) => c + 1);
      setSelectedIndex(null);
      setRevealed(false);
    } else {
      setDone(true);
      markQuizDone(`${moduleId}_quiz`);
      // Record the full section as quizzed in Watt's memory
      wattMemory.recordLearnSection(sectionTitle, "quizzed");
    }
  };

  if (loading) {
    return (
      <div className="rounded-2xl border p-6 flex flex-col items-center gap-3 text-center"
        style={{ background: "rgba(45,106,79,0.03)", borderColor: "rgba(45,106,79,0.15)" }}>
        <div className="w-10 h-10 flex items-center justify-center rounded-xl" style={{ background: "rgba(45,106,79,0.08)" }}>
          <i className="ri-brain-line text-lg animate-pulse" style={{ color: "var(--color-learn)" }} />
        </div>
        <p className="text-sm font-semibold" style={{ color: "var(--color-ink)" }}>Generating your quiz...</p>
        <p className="text-xs" style={{ color: "var(--color-ink-faint)" }}>Tailored to this section and your build</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border p-5 flex items-center gap-4"
        style={{ background: "#faf8f4", borderColor: "#e0dbd0" }}>
        <i className="ri-error-warning-line text-[var(--color-warning)] text-xl flex-shrink-0" />
        <div className="flex-1">
          <p className="text-sm font-semibold" style={{ color: "var(--color-ink)" }}>Quiz unavailable</p>
          <p className="text-xs" style={{ color: "var(--color-ink-faint)" }}>{error}</p>
        </div>
        <button onClick={onDismiss} className="text-xs font-semibold cursor-pointer whitespace-nowrap" style={{ color: "var(--color-ink-faint)" }}>
          Skip
        </button>
      </div>
    );
  }

  if (done) {
    return (
      <div className="rounded-2xl border overflow-hidden"
        style={{ background: passed ? "rgba(22,163,74,0.04)" : "rgba(245,158,11,0.04)", borderColor: passed ? "rgba(22,163,74,0.2)" : "rgba(245,158,11,0.2)" }}>
        <div className="p-6 text-center">
          <div className="w-14 h-14 flex items-center justify-center rounded-2xl mx-auto mb-4"
            style={{ background: passed ? "rgba(22,163,74,0.1)" : "rgba(245,158,11,0.1)" }}>
            <i className={`text-2xl ${passed ? "ri-trophy-line text-[var(--color-success)]" : "ri-refresh-line text-[var(--color-warning)]"}`} />
          </div>
          <p className="text-lg font-black mb-1" style={{ color: "var(--color-ink)" }}>
            {passed ? "Section Mastered!" : "Keep Reviewing"}
          </p>
          <p className="text-sm mb-4" style={{ color: "var(--color-ink-muted)" }}>
            {score}/{questions.length} correct
            {passed ? " — great work!" : " — re-read the section and try again."}
          </p>

          {/* Per-question summary */}
          <div className="flex flex-col gap-2 mb-5 text-left">
            {questions.map((question, i) => {
              const res = results[i];
              return (
                <div key={question.id} className="flex items-start gap-3 rounded-xl p-3 border"
                  style={{ background: "#fff", borderColor: res?.correct ? "rgba(22,163,74,0.2)" : "rgba(239,68,68,0.2)" }}>
                  <div className="w-5 h-5 flex items-center justify-center rounded-full flex-shrink-0 mt-0.5"
                    style={{ background: res?.correct ? "rgba(22,163,74,0.1)" : "rgba(239,68,68,0.1)" }}>
                    <i className={`text-[10px] ${res?.correct ? "ri-check-line text-[var(--color-success)]" : "ri-close-line text-[var(--color-danger)]"}`} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold mb-0.5" style={{ color: "var(--color-ink)" }}>{question.text}</p>
                    {!res?.correct && (
                      <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                        <span className="font-semibold">Correct: </span>{question.options[question.correctIndex]}
                      </p>
                    )}
                    <p className="text-[10px] leading-relaxed mt-1" style={{ color: "var(--color-ink-faint)" }}>{question.explanation}</p>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex gap-3 justify-center">
            {!passed && (
              <button
                onClick={() => { setCurrentQ(0); setResults([]); setSelectedIndex(null); setRevealed(false); setDone(false); }}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold border cursor-pointer whitespace-nowrap"
                style={{ background: "#fff", borderColor: "#e0dbd0", color: "#6b7c6e" }}
              >
                <i className="ri-refresh-line" />
                Retry Quiz
              </button>
            )}
            <button
              onClick={onDismiss}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap"
              style={{ background: "var(--color-learn)" }}
            >
              {passed ? "Continue Reading" : "Keep Reading"}
              <i className="ri-arrow-right-line" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  const typeMeta = TYPE_LABELS[q?.type ?? "recall"];
  const isCorrect = revealed && selectedIndex === q?.correctIndex;
  const isWrong = revealed && selectedIndex !== null && selectedIndex !== q?.correctIndex;

  return (
    <div className="rounded-2xl border overflow-hidden"
      style={{ background: "rgba(45,106,79,0.03)", borderColor: "rgba(45,106,79,0.15)" }}>
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-3 border-b" style={{ borderColor: "rgba(45,106,79,0.12)" }}>
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: "rgba(45,106,79,0.08)" }}>
            <i className="ri-brain-line text-sm" style={{ color: "var(--color-learn)" }} />
          </div>
          <div>
            <p className="text-xs font-black" style={{ color: "var(--color-learn)" }}>Section Quiz</p>
            <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>Test your understanding</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {/* Progress dots */}
          <div className="flex items-center gap-1">
            {questions.map((_, i) => (
              <div key={i} className="w-1.5 h-1.5 rounded-full transition-all"
                style={{
                  background: i < currentQ
                    ? (results[i]?.correct ? "#16a34a" : "#ef4444")
                    : i === currentQ
                    ? "var(--color-learn)"
                    : "#e0dbd0",
                }}
              />
            ))}
          </div>
          <span className="text-[10px] font-bold" style={{ color: "var(--color-ink-faint)" }}>{currentQ + 1}/{questions.length}</span>
          <button onClick={onDismiss} className="text-[10px] font-semibold cursor-pointer whitespace-nowrap" style={{ color: "var(--color-ink-faint)" }}>
            Skip
          </button>
        </div>
      </div>

      <div className="p-5">
        {/* Question type badge */}
        <div className="flex items-center gap-2 mb-3">
          <span className={`text-[9px] font-black uppercase tracking-widest flex items-center gap-1 ${typeMeta.color}`}>
            <i className={`${typeMeta.icon} text-[9px]`} />
            {typeMeta.label}
          </span>
        </div>

        {/* Question */}
        <p className="text-sm font-bold mb-4" style={{ color: "var(--color-ink)" }}>{q?.text}</p>

        {/* Options */}
        <div className="flex flex-col gap-2 mb-4">
          {q?.options.map((opt, idx) => {
            let borderColor = "#e0dbd0";
            let bg = "#fff";
            let textColor = "#1c2b1e";
            let icon = null as string | null;

            if (revealed) {
              if (idx === q.correctIndex) {
                borderColor = "rgba(22,163,74,0.4)";
                bg = "rgba(22,163,74,0.06)";
                textColor = "#16a34a";
                icon = "ri-checkbox-circle-line";
              } else if (idx === selectedIndex) {
                borderColor = "rgba(239,68,68,0.4)";
                bg = "rgba(239,68,68,0.06)";
                textColor = "#ef4444";
                icon = "ri-close-circle-line";
              }
            } else if (selectedIndex === idx) {
              borderColor = "var(--color-learn)";
              bg = "rgba(45,106,79,0.06)";
            }

            return (
              <button
                key={idx}
                onClick={() => handleSelect(idx)}
                className="flex items-center gap-3 px-4 py-3 rounded-xl border text-left transition-all cursor-pointer w-full"
                style={{ background: bg, borderColor, color: textColor }}
                disabled={revealed}
              >
                <div className="w-5 h-5 flex items-center justify-center rounded-full border flex-shrink-0 text-[10px] font-black"
                  style={{
                    borderColor: revealed && idx === q.correctIndex ? "#16a34a" : revealed && idx === selectedIndex ? "#ef4444" : selectedIndex === idx ? "var(--color-learn)" : "#e0dbd0",
                    background: revealed && idx === q.correctIndex ? "rgba(22,163,74,0.1)" : revealed && idx === selectedIndex ? "rgba(239,68,68,0.1)" : selectedIndex === idx ? "rgba(45,106,79,0.1)" : "transparent",
                    color: revealed && idx === q.correctIndex ? "#16a34a" : revealed && idx === selectedIndex ? "#ef4444" : selectedIndex === idx ? "var(--color-learn)" : "#a0b0a4",
                  }}>
                  {icon ? <i className={`${icon} text-xs`} /> : String.fromCharCode(65 + idx)}
                </div>
                <span className="text-xs font-semibold flex-1">{opt}</span>
              </button>
            );
          })}
        </div>

        {/* Explanation after reveal */}
        {revealed && (
          <div className="rounded-xl p-3 mb-4 border"
            style={{
              background: isCorrect ? "rgba(22,163,74,0.06)" : "rgba(245,158,11,0.06)",
              borderColor: isCorrect ? "rgba(22,163,74,0.2)" : "rgba(245,158,11,0.2)",
            }}>
            <div className="flex items-start gap-2">
              <i className={`text-sm flex-shrink-0 mt-0.5 ${isCorrect ? "ri-check-double-line text-[var(--color-success)]" : "ri-lightbulb-line text-[var(--color-warning)]"}`} />
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest mb-1"
                  style={{ color: isCorrect ? "#16a34a" : "#d97706" }}>
                  {isCorrect ? "Correct!" : isWrong ? "Not quite" : ""}
                </p>
                <p className="text-xs leading-relaxed" style={{ color: "#5a6b5c" }}>{q?.explanation}</p>
              </div>
            </div>
          </div>
        )}

        {/* Action buttons */}
        <div className="flex gap-3">
          {!revealed ? (
            <button
              onClick={handleCheck}
              disabled={selectedIndex === null}
              className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap transition-all disabled:opacity-40 disabled:cursor-not-allowed"
              style={{ background: "var(--color-learn)" }}
            >
              Check Answer
            </button>
          ) : (
            <button
              onClick={handleNext}
              className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap"
              style={{ background: "var(--color-learn)" }}
            >
              {currentQ < questions.length - 1 ? "Next Question" : "See Results"}
              <i className="ri-arrow-right-line" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
