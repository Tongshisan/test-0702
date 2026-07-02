import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";

interface PageScore {
  page: string;
  pageLabel: string;
  helpful: number;
  notHelpful: number;
  total: number;
  score: number;
}

const PAGE_LABELS: Record<string, string> = {
  "electrical-basics": "Electrical 101",
  "electrical-deep-dive": "Deep Dive",
  "troubleshooting": "Troubleshooting",
  "glossary": "Glossary",
  "buyers-guide": "Buyer's Guide",
  "faq": "FAQ",
  "regulations": "Regulations",
  "guides": "Guides",
};

export default function SectionFeedbackSummary() {
  const [pages, setPages] = useState<PageScore[]>([]);
  const [loading, setLoading] = useState(true);
  const [totalVotes, setTotalVotes] = useState(0);
  const [overallScore, setOverallScore] = useState(0);

  useEffect(() => {
    const load = async () => {
      const { data } = await supabase
        .from("section_feedback")
        .select("page, helpful");

      if (!data) { setLoading(false); return; }

      const map: Record<string, { helpful: number; notHelpful: number }> = {};
      data.forEach((row: { page: string; helpful: boolean }) => {
        if (!map[row.page]) map[row.page] = { helpful: 0, notHelpful: 0 };
        if (row.helpful) map[row.page].helpful++;
        else map[row.page].notHelpful++;
      });

      const scored: PageScore[] = Object.entries(map).map(([page, counts]) => {
        const total = counts.helpful + counts.notHelpful;
        return {
          page,
          pageLabel: PAGE_LABELS[page] ?? page.replace(/-/g, " "),
          helpful: counts.helpful,
          notHelpful: counts.notHelpful,
          total,
          score: total > 0 ? Math.round((counts.helpful / total) * 100) : 0,
        };
      }).sort((a, b) => b.total - a.total);

      const allHelpful = data.filter((r: { helpful: boolean }) => r.helpful).length;
      setTotalVotes(data.length);
      setOverallScore(data.length > 0 ? Math.round((allHelpful / data.length) * 100) : 0);
      setPages(scored);
      setLoading(false);
    };
    load();
  }, []);

  if (loading) return null;
  if (pages.length === 0) return null;

  const scoreColor = (s: number) =>
    s >= 70 ? "text-[var(--color-success)]" : s >= 40 ? "text-[var(--color-warning)]" : "text-[var(--color-danger)]";
  const barColor = (s: number) =>
    s >= 70 ? "bg-[var(--color-success)]" : s >= 40 ? "bg-[var(--color-warning)]" : "bg-[var(--color-danger)]";

  return (
    <div className="bg-white/[0.03] border border-[var(--color-border)] rounded-2xl p-5 mb-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 flex items-center justify-center">
            <i className="ri-bar-chart-2-line text-[#f97316] text-base" />
          </div>
          <div>
            <p className="text-sm font-bold text-white">Section Feedback</p>
            <p className="text-[10px] text-white/30">Helpfulness scores across all learn pages</p>
          </div>
        </div>
        <div className="text-right">
          <p className={`text-2xl font-bold ${scoreColor(overallScore)}`}>{overallScore}%</p>
          <p className="text-[10px] text-white/30">{totalVotes} total votes</p>
        </div>
      </div>

      {/* Per-page grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {pages.map((p) => (
          <div key={p.page} className="bg-white/[0.03] border border-white/6 rounded-xl p-3">
            <div className="flex items-center justify-between mb-2">
              <p className="text-[11px] font-semibold text-[var(--color-ink)] truncate pr-1">{p.pageLabel}</p>
              <span className={`text-xs font-bold ${scoreColor(p.score)}`}>{p.score}%</span>
            </div>
            {/* Bar */}
            <div className="h-1 bg-white/8 rounded-full overflow-hidden mb-2">
              <div
                className={`h-full rounded-full ${barColor(p.score)}`}
                style={{ width: `${p.score}%` }}
              />
            </div>
            {/* Counts */}
            <div className="flex items-center gap-2">
              <span className="flex items-center gap-1 text-[10px] text-[var(--color-success)]">
                <i className="ri-thumb-up-line" />{p.helpful}
              </span>
              <span className="flex items-center gap-1 text-[10px] text-[var(--color-danger)]">
                <i className="ri-thumb-down-line" />{p.notHelpful}
              </span>
              <span className="text-[10px] text-[var(--color-ink-faint)] ml-auto">{p.total} votes</span>
            </div>
          </div>
        ))}
      </div>

      {/* Worst performer callout */}
      {pages.length > 0 && (() => {
        const worst = [...pages].sort((a, b) => a.score - b.score)[0];
        if (worst.total < 3) return null;
        return (
          <div className="mt-3 flex items-center gap-2 bg-[color-mix(in_srgb,var(--color-danger)_5%,transparent)] border border-[color-mix(in_srgb,var(--color-danger)_15%,transparent)] rounded-xl px-3 py-2">
            <i className="ri-alert-line text-[var(--color-danger)] text-xs" />
            <p className="text-[11px] text-white/50">
              <span className="text-[var(--color-danger)] font-semibold">{worst.pageLabel}</span> has the lowest score ({worst.score}%) — consider reviewing that content.
            </p>
          </div>
        );
      })()}
    </div>
  );
}
