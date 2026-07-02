import { useMemo } from "react";
import type { CommunityQuestion } from "@/pages/community/page";
import { searchQuestions } from "@/lib/smartSearch";

interface Props {
  query: string;
  questions: CommunityQuestion[];
  onSelect: (q: CommunityQuestion) => void;
}

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const days = Math.floor(diff / 86400000);
  if (days < 1) return "today";
  if (days === 1) return "yesterday";
  return `${days}d ago`;
}

function ConfidencePill({ confidence }: { confidence: "high" | "medium" | "low" }) {
  if (confidence === "high") {
    return (
      <span className="flex items-center gap-1 text-[9px] font-black px-1.5 py-0.5 rounded-full bg-[color-mix(in_srgb,var(--color-success)_15%,transparent)] text-[var(--color-success)] border border-[color-mix(in_srgb,var(--color-success)_20%,transparent)] whitespace-nowrap">
        <i className="ri-flashlight-line" />Very similar
      </span>
    );
  }
  if (confidence === "medium") {
    return (
      <span className="flex items-center gap-1 text-[9px] font-black px-1.5 py-0.5 rounded-full bg-[color-mix(in_srgb,var(--color-warning)_15%,transparent)] text-[var(--color-warning)] border border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)] whitespace-nowrap">
        <i className="ri-links-line" />Possibly related
      </span>
    );
  }
  return null;
}

export default function SimilarQuestionsPanel({ query, questions, onSelect }: Props) {
  const wordCount = query.trim().split(/\s+/).length;

  const matches = useMemo(
    () => wordCount >= 3 ? searchQuestions(query, questions, 1.5).slice(0, 5) : [],
    [query, questions, wordCount]
  );

  if (wordCount < 3) return null;

  if (matches.length === 0) return null;

  const hasHighConfidence = matches.some((m) => m.confidence === "high");

  return (
    <div className="border rounded-xl overflow-hidden" style={{ borderColor: "rgba(232,160,32,0.25)", background: "rgba(232,160,32,0.04)" }}>
      <div className="flex items-center gap-2 px-4 py-3 border-b" style={{ borderColor: "rgba(232,160,32,0.15)" }}>
        <div className="w-5 h-5 flex items-center justify-center flex-shrink-0">
          <i className="ri-search-eye-line text-[var(--color-warning)] text-sm" />
        </div>
        <p className="text-xs font-bold text-[var(--color-warning)] flex-1">
          {hasHighConfidence
            ? "This looks very similar to existing questions — check these first:"
            : "Before you post — these questions might already have your answer:"}
        </p>
      </div>

      <div className="flex flex-col divide-y" style={{ borderColor: "rgba(232,160,32,0.1)" }}>
        {matches.map(({ item: q, confidence }) => (
          <button
            key={q.id}
            onClick={() => onSelect(q)}
            className="flex items-start gap-3 px-4 py-3 text-left transition-colors cursor-pointer group"
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "rgba(232,160,32,0.06)"; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}
          >
            {/* Solved / open icon */}
            <div className="flex-shrink-0 mt-0.5">
              {q.is_solved ? (
                <div className="w-5 h-5 flex items-center justify-center">
                  <i className="ri-checkbox-circle-fill text-[var(--color-success)] text-sm" />
                </div>
              ) : (
                <div className="w-5 h-5 flex items-center justify-center">
                  <i className="ri-question-line text-[#a0b0a4] text-sm" />
                </div>
              )}
            </div>

            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-[#1c2b1e] group-hover:text-[var(--color-learn)] transition-colors leading-snug line-clamp-2 mb-1">
                {q.title}
              </p>
              <div className="flex items-center gap-2 flex-wrap">
                <ConfidencePill confidence={confidence} />
                <span className="text-[10px] text-[#a0b0a4]">{q.answer_count} answer{q.answer_count !== 1 ? "s" : ""}</span>
                <span className="text-[#c0ccc4]">·</span>
                <span className="text-[10px] text-[#a0b0a4]">{timeAgo(q.created_at)}</span>
                {q.is_solved && (
                  <>
                    <span className="text-[#c0ccc4]">·</span>
                    <span className="text-[10px] text-[var(--color-success)] font-semibold">Solved</span>
                  </>
                )}
              </div>
            </div>

            <div className="w-4 h-4 flex items-center justify-center flex-shrink-0 mt-0.5">
              <i className="ri-arrow-right-s-line text-[#a0b0a4] group-hover:text-[#6b7c6e] transition-colors text-sm" />
            </div>
          </button>
        ))}
      </div>

      {hasHighConfidence && (
        <div className="px-4 py-2.5 border-t" style={{ borderColor: "rgba(232,160,32,0.15)", background: "color-mix(in srgb, var(--color-learn) 4%, transparent)" }}>
          <p className="text-[10px] leading-relaxed" style={{ color: "color-mix(in srgb, var(--color-learn) 70%, transparent)" }}>
            <i className="ri-information-line mr-1" />
            We found very similar questions. If one of these answers your question, you don&apos;t need to post — just add a comment there.
          </p>
        </div>
      )}
    </div>
  );
}
