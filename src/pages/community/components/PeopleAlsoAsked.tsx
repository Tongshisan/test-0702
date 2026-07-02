import type { CommunityQuestion } from "@/pages/community/page";

interface Props {
  currentQuestion: CommunityQuestion;
  allQuestions: CommunityQuestion[];
  onSelect: (q: CommunityQuestion) => void;
}

function scoreRelevance(current: CommunityQuestion, candidate: CommunityQuestion): number {
  if (candidate.id === current.id) return -1;
  let score = 0;
  const currentTags = new Set(current.tags ?? []);
  const sharedTags = (candidate.tags ?? []).filter(t => currentTags.has(t)).length;
  score += sharedTags * 3;
  if (candidate.system_type && candidate.system_type === current.system_type) score += 2;
  if (candidate.voltage && candidate.voltage === current.voltage) score += 1;
  if (candidate.is_solved) score += 1;
  if (candidate.answer_count > 0) score += 1;
  score += Math.min(candidate.upvotes / 5, 2);
  return score;
}

export default function PeopleAlsoAsked({ currentQuestion, allQuestions, onSelect }: Props) {
  const related = allQuestions
    .map(q => ({ q, score: scoreRelevance(currentQuestion, q) }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 4)
    .map(({ q }) => q);

  if (related.length === 0) return null;

  return (
    <div className="mt-6 pt-5 border-t border-stone-200">
      <div className="flex items-center gap-2 mb-3">
        <div className="w-5 h-5 flex items-center justify-center rounded-md bg-[var(--color-success)]/10 flex-shrink-0">
          <i className="ri-question-answer-line text-[var(--color-success)] text-xs" />
        </div>
        <p className="text-xs font-bold text-stone-500 uppercase tracking-widest">People also asked</p>
      </div>
      <div className="flex flex-col gap-2">
        {related.map((q) => (
          <button
            key={q.id}
            onClick={() => onSelect(q)}
            className="flex items-start gap-3 px-3 py-2.5 rounded-xl border border-stone-200 bg-white hover:border-[var(--color-success)]/30 hover:bg-[var(--color-success)]/3 transition-all cursor-pointer text-left group"
          >
            <div className="w-5 h-5 flex items-center justify-center rounded-md bg-stone-100 flex-shrink-0 mt-0.5 group-hover:bg-[var(--color-success)]/10 transition-colors">
              <i className="ri-arrow-right-line text-stone-400 text-[10px] group-hover:text-[var(--color-success)] transition-colors" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-stone-700 leading-snug group-hover:text-stone-900 transition-colors line-clamp-2">{q.title}</p>
              <div className="flex items-center gap-2 mt-1 flex-wrap">
                {q.is_solved && (
                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-[var(--color-success)]/10 text-[var(--color-success)] border border-[var(--color-success)]/20">Solved</span>
                )}
                {q.answer_count > 0 && (
                  <span className="text-[9px] text-stone-400">{q.answer_count} answer{q.answer_count !== 1 ? "s" : ""}</span>
                )}
                {(q.tags ?? []).slice(0, 2).map(tag => (
                  <span key={tag} className="text-[9px] px-1.5 py-0.5 rounded-full bg-stone-100 text-stone-400">{tag}</span>
                ))}
              </div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
