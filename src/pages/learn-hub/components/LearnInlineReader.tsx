import { useEffect, useRef, useState } from "react";
import LearnQuizPanel, { isQuizDone } from "@/pages/learn-hub/components/LearnQuizPanel";
import { safeParseJson } from "@/lib/safeStorage";

const COMPLETED_KEY = "learn_module_completed_v1";

function getCompleted(): Set<string> {
  try {
    const raw = localStorage.getItem(COMPLETED_KEY);
    return raw ? new Set(safeParseJson(raw, [] as string[])) : new Set();
  } catch { return new Set(); }
}

function saveCompleted(set: Set<string>) {
  try { localStorage.setItem(COMPLETED_KEY, JSON.stringify([...set])); } catch { /* noop */ }
}

interface QuizConfig {
  sectionTitle: string;
  sectionContent: string;
}

interface LearnInlineReaderProps {
  title: string;
  subtitle: string;
  badge: string;
  badgeIcon: string;
  readProgress: number;
  moduleId?: string;
  quizConfig?: QuizConfig;
  onBack: () => void;
  onPrev?: { label: string; onClick: () => void } | null;
  onNext?: { label: string; onClick: () => void } | null;
  children: React.ReactNode;
}

export default function LearnInlineReader({
  title,
  subtitle,
  badge,
  badgeIcon,
  readProgress,
  moduleId,
  quizConfig,
  onBack,
  onPrev,
  onNext,
  children,
}: LearnInlineReaderProps) {
  const topRef = useRef<HTMLDivElement>(null);
  const [isCompleted, setIsCompleted] = useState(() =>
    moduleId ? getCompleted().has(moduleId) : false
  );
  const [justMarked, setJustMarked] = useState(false);
  const [showQuiz, setShowQuiz] = useState(false);
  const [quizTriggered, setQuizTriggered] = useState(false);

  useEffect(() => {
    if (topRef.current) {
      topRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    // Reset quiz state when module changes
    setShowQuiz(false);
    setQuizTriggered(false);
  }, [moduleId]);

  // Trigger quiz at 80% scroll progress
  useEffect(() => {
    if (quizTriggered || !quizConfig || !moduleId) return;
    if (readProgress >= 80) {
      const alreadyDone = isQuizDone(`${moduleId}_quiz`);
      if (!alreadyDone) {
        setShowQuiz(true);
      }
      setQuizTriggered(true);
    }
  }, [readProgress, quizTriggered, quizConfig, moduleId]);

  const handleMarkComplete = () => {
    if (!moduleId) return;
    const set = getCompleted();
    if (isCompleted) {
      set.delete(moduleId);
      setIsCompleted(false);
    } else {
      set.add(moduleId);
      setIsCompleted(true);
      setJustMarked(true);
      setTimeout(() => setJustMarked(false), 2500);
    }
    saveCompleted(set);
  };

  return (
    <div ref={topRef} className="flex flex-col gap-0">
      {/* ── Sticky back bar ── */}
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
          Back to Learn Hub
        </button>
        <div className="flex-1 h-px" style={{ background: "#e0dbd0" }} />
        {/* Mark complete */}
        {moduleId && (
          <button
            onClick={handleMarkComplete}
            className="flex items-center gap-1.5 text-[10px] font-bold px-2.5 py-1.5 rounded-lg cursor-pointer whitespace-nowrap transition-all"
            style={isCompleted
              ? { background: "rgba(22,163,74,0.1)", color: "#16a34a", border: "1px solid rgba(22,163,74,0.2)" }
              : { background: "#f0ece4", color: "#6b7c6e", border: "1px solid #e0dbd0" }
            }
          >
            <i className={isCompleted ? "ri-check-double-line" : "ri-check-line"} />
            {justMarked ? "Marked!" : isCompleted ? "Complete" : "Mark done"}
          </button>
        )}
        {/* Progress bar */}
        <div className="flex items-center gap-2">
          <div className="w-20 h-1.5 rounded-full overflow-hidden" style={{ background: "#e0dbd0" }}>
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{ width: `${readProgress}%`, background: "var(--color-learn)" }}
            />
          </div>
          <span className="text-[10px] font-bold" style={{ color: "#a0b0a4" }}>{readProgress}%</span>
        </div>
      </div>

      {/* ── Reader header ── */}
      <div
        className="rounded-2xl p-6 mb-6"
        style={{ background: "rgba(45,106,79,0.04)", border: "1px solid rgba(45,106,79,0.12)" }}
      >
        <div className="flex items-center gap-2 mb-3">
          <span
            className="text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-full border"
            style={{ background: "var(--color-learn)12", borderColor: "var(--color-learn)30", color: "var(--color-learn)" }}
          >
            <i className={`${badgeIcon} mr-1 text-[9px]`} />
            {badge}
          </span>
        </div>
        <h2 className="text-2xl font-black mb-2" style={{ color: "#1c2b1e" }}>{title}</h2>
        <p className="text-sm leading-relaxed" style={{ color: "#6b7c6e" }}>{subtitle}</p>
      </div>

      {/* ── Content ── */}
      <div className="min-w-0 learn-article-mobile">
        {children}
      </div>

      {/* ── Quiz Panel — shown at 80% scroll ── */}
      {showQuiz && quizConfig && moduleId && (
        <div className="mt-8">
          <div className="flex items-center gap-2 mb-3">
            <div className="flex-1 h-px" style={{ background: "#e0dbd0" }} />
            <span className="text-[10px] font-black uppercase tracking-widest px-3" style={{ color: "#a0b0a4" }}>Quick Check</span>
            <div className="flex-1 h-px" style={{ background: "#e0dbd0" }} />
          </div>
          <LearnQuizPanel
            moduleId={moduleId}
            sectionTitle={quizConfig.sectionTitle}
            sectionContent={quizConfig.sectionContent}
            onDismiss={() => setShowQuiz(false)}
          />
        </div>
      )}

      {/* ── Bottom navigation ── */}
      <div
        className="flex items-center justify-between gap-4 mt-8 pt-6"
        style={{ borderTop: "1px solid #e0dbd0" }}
      >
        {onPrev ? (
          <button
            onClick={onPrev.onClick}
            className="flex items-center gap-2 px-4 py-3 rounded-xl text-sm font-semibold border transition-all cursor-pointer whitespace-nowrap"
            style={{ borderColor: "#e0dbd0", color: "#6b7c6e", background: "#fff" }}
          >
            <i className="ri-arrow-left-line" />
            {onPrev.label}
          </button>
        ) : (
          <div />
        )}

        <button
          onClick={onBack}
          className="flex items-center gap-2 px-4 py-3 rounded-xl text-sm font-bold border transition-all cursor-pointer whitespace-nowrap"
          style={{ background: "var(--color-learn)10", borderColor: "var(--color-learn)30", color: "var(--color-learn)" }}
        >
          <i className="ri-layout-grid-line" />
          Back to Hub
        </button>

        {onNext ? (
          <button
            onClick={onNext.onClick}
            className="flex items-center gap-2 px-4 py-3 rounded-xl text-sm font-semibold text-white transition-all cursor-pointer whitespace-nowrap"
            style={{ background: "var(--color-learn)" }}
          >
            {onNext.label}
            <i className="ri-arrow-right-line" />
          </button>
        ) : (
          <div />
        )}
      </div>
    </div>
  );
}
