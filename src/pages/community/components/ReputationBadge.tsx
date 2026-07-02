// Reputation score and badge system for community members

export interface ReputationData {
  score: number;
  badges: Badge[];
}

export interface Badge {
  id: string;
  label: string;
  icon: string;
  color: string;
  description: string;
}

export function computeReputation(stats: {
  questionCount: number;
  answerCount: number;
  upvotesReceived: number;
  bestAnswerCount: number;
  isSuspended: boolean;
  warningCount: number;
}): ReputationData {
  const score =
    stats.questionCount * 5 +
    stats.answerCount * 10 +
    stats.upvotesReceived * 3 +
    stats.bestAnswerCount * 25;

  const badges: Badge[] = [];

  if (stats.questionCount >= 1) {
    badges.push({ id: "first_post", label: "First Post", icon: "ri-quill-pen-line", color: "var(--color-warning)", description: "Asked their first question" });
  }
  if (stats.answerCount >= 1) {
    badges.push({ id: "first_answer", label: "Helper", icon: "ri-hand-heart-line", color: "var(--color-success)", description: "Answered their first question" });
  }
  if (stats.upvotesReceived >= 10) {
    badges.push({ id: "upvotes_10", label: "10 Upvotes", icon: "ri-arrow-up-circle-line", color: "#38bdf8", description: "Received 10 upvotes across posts" });
  }
  if (stats.upvotesReceived >= 50) {
    badges.push({ id: "upvotes_50", label: "50 Upvotes", icon: "ri-arrow-up-circle-fill", color: "#38bdf8", description: "Received 50 upvotes — community favourite" });
  }
  if (stats.bestAnswerCount >= 1) {
    badges.push({ id: "best_answer", label: "Best Answer", icon: "ri-checkbox-circle-fill", color: "var(--color-success)", description: "Had an answer marked as Best" });
  }
  if (stats.bestAnswerCount >= 5) {
    badges.push({ id: "expert", label: "Expert", icon: "ri-medal-line", color: "var(--color-warning)", description: "5+ Best Answers — trusted expert" });
  }
  if (score >= 500) {
    badges.push({ id: "veteran", label: "Veteran", icon: "ri-shield-star-line", color: "#a78bfa", description: "500+ reputation points" });
  }

  return { score, badges };
}

interface Props {
  score: number;
  badges: Badge[];
  compact?: boolean;
}

export default function ReputationBadge({ score, badges, compact = false }: Props) {
  if (compact) {
    return (
      <div className="flex items-center gap-1.5">
        <span className="text-[10px] font-bold text-[var(--color-warning)]">{score} rep</span>
        {badges.slice(0, 3).map((b) => (
          <div key={b.id} title={`${b.label}: ${b.description}`} className="w-4 h-4 flex items-center justify-center">
            <i className={`${b.icon} text-[10px]`} style={{ color: b.color }} />
          </div>
        ))}
        {badges.length > 3 && <span className="text-[9px] text-[#a0b0a4]">+{badges.length - 3}</span>}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full border" style={{ background: "color-mix(in srgb, var(--color-warning) 8%, transparent)", borderColor: "color-mix(in srgb, var(--color-warning) 20%, transparent)" }}>
          <i className="ri-star-line text-[var(--color-warning)] text-xs" />
          <span className="text-xs font-black text-[var(--color-warning)]">{score}</span>
          <span className="text-[10px] text-[var(--color-warning)]/60">rep</span>
        </div>
      </div>
      {badges.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {badges.map((b) => (
            <div
              key={b.id}
              title={b.description}
              className="flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-semibold whitespace-nowrap"
              style={{ borderColor: `${b.color}30`, backgroundColor: `${b.color}10`, color: b.color }}
            >
              <i className={`${b.icon} text-[10px]`} />
              {b.label}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
