import { useMemo } from "react";

interface Question {
  id: string;
  tags: string[];
  upvotes: number;
  answer_count: number;
  created_at: string;
  status: string;
}

interface Props {
  questions: Question[];
  selectedTag: string | null;
  onSelectTag: (tag: string) => void;
}

interface TrendingTag {
  name: string;
  score: number;
  count: number;
  recentCount: number;
}

export default function TrendingTopicsStrip({ questions, selectedTag, onSelectTag }: Props) {
  const now = Date.now();
  const sevenDaysAgo = now - 7 * 24 * 60 * 60 * 1000;

  const trendingTags = useMemo<TrendingTag[]>(() => {
    const tagMap: Record<string, { score: number; count: number; recentCount: number }> = {};

    questions
      .filter((q) => q.status === "approved")
      .forEach((q) => {
        const isRecent = new Date(q.created_at).getTime() > sevenDaysAgo;
        const recencyBoost = isRecent ? 2 : 1;
        const engagementScore = (q.upvotes * 2 + q.answer_count * 3) * recencyBoost;

        q.tags.forEach((tag) => {
          if (!tagMap[tag]) tagMap[tag] = { score: 0, count: 0, recentCount: 0 };
          tagMap[tag].score += engagementScore;
          tagMap[tag].count += 1;
          if (isRecent) tagMap[tag].recentCount += 1;
        });
      });

    return Object.entries(tagMap)
      .map(([name, data]) => ({ name, ...data }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 8);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [questions]);

  if (trendingTags.length === 0) return null;

  return (
    <div className="mb-5 rounded-2xl border border-[var(--color-surface-border)] bg-[var(--color-card)] overflow-hidden">
      <div className="flex items-center gap-2 px-4 py-3 border-b border-[var(--color-surface)]">
        <div className="w-6 h-6 flex items-center justify-center rounded-lg bg-[var(--color-warning)]/8 flex-shrink-0">
          <i className="ri-fire-line text-xs text-[var(--color-warning)]" />
        </div>
        <p className="text-[10px] font-black uppercase tracking-widest text-[var(--color-ink-tertiary)]">Trending Topics</p>
        <span className="text-[9px] text-[var(--color-ink-tertiary)] ml-auto">Last 7 days</span>
      </div>

      <div className="px-4 py-3 flex flex-wrap gap-2">
        {trendingTags.map((tag, idx) => {
          const isSelected = selectedTag === tag.name;
          const isHot = tag.recentCount >= 2;

          return (
            <button
              key={tag.name}
              onClick={() => onSelectTag(tag.name)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-semibold transition-all cursor-pointer whitespace-nowrap"
              style={isSelected
                ? { background: "color-mix(in srgb, var(--color-learn) 10%, transparent)", borderColor: "color-mix(in srgb, var(--color-learn) 30%, transparent)", color: "var(--color-learn)" }
                : { background: "var(--color-surface)", borderColor: "var(--color-surface-border)", color: "var(--color-ink-secondary)" }}
            >
              {/* Rank badge for top 3 */}
              {idx < 3 && (
                <span
                  className="text-[8px] font-black w-3.5 h-3.5 flex items-center justify-center rounded-full flex-shrink-0"
                  style={{
                    background: idx === 0 ? "var(--color-brand)" : idx === 1 ? "var(--color-ink-secondary)" : "var(--color-warning)",
                    color: "white",
                  }}
                >
                  {idx + 1}
                </span>
              )}
              {tag.name}
              {isHot && !isSelected && (
                <i className="ri-fire-line text-[9px] text-[var(--color-warning)] flex-shrink-0" />
              )}
              <span
                className="text-[9px] px-1 py-0.5 rounded-full flex-shrink-0"
                style={isSelected
                  ? { background: "color-mix(in srgb, var(--color-learn) 15%, transparent)", color: "var(--color-learn)" }
                  : { background: "var(--color-surface)", color: "var(--color-ink-tertiary)" }}
              >
                {tag.count}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
