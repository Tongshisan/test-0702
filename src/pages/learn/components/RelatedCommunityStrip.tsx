import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/lib/supabase";

interface CommunityQuestion {
  id: string;
  title: string;
  tags: string[];
  answer_count: number;
  is_solved: boolean;
  created_at: string;
}

const TOPIC_MAP: Record<string, string[]> = {
  "electrical-basics": ["Solar", "Battery", "Voltage", "MPPT", "Inverter"],
  "electrical-deep-dive": ["Cable", "MPPT", "BMS", "Grounding", "Wiring"],
  "guides": ["Van", "Cabin", "Marine", "Build", "Installation"],
  "troubleshooting": ["Troubleshooting", "Fault", "Error", "Fix"],
  "faq": ["FAQ", "Question", "Help"],
  "buyers-guide": ["Product", "Brand", "Buy", "Guide"],
  "regulations": ["Regulation", "Legal", "Compliance"],
  "glossary": ["Term", "Definition", "Explain"],
};

const SEED_QUESTIONS: CommunityQuestion[] = [
  { id: "seed-1", title: "200Ah LiFePO4 enough for a full-time van in winter?", tags: ["Battery", "Lithium", "Van", "Sizing"], answer_count: 3, is_solved: true, created_at: new Date(Date.now() - 86400000 * 2).toISOString() },
  { id: "seed-2", title: "Victron MPPT 100/50 vs 150/70 — which for 600W panels?", tags: ["MPPT", "Solar Panels", "Sizing"], answer_count: 2, is_solved: false, created_at: new Date(Date.now() - 86400000 * 1).toISOString() },
  { id: "seed-3", title: "DC-DC charger keeps cutting out at highway speeds", tags: ["DC-DC", "Troubleshooting", "Van"], answer_count: 4, is_solved: true, created_at: new Date(Date.now() - 86400000 * 3).toISOString() },
  { id: "seed-4", title: "Should I wire panels in series or parallel for partial shade?", tags: ["Solar", "Wiring", "Shade"], answer_count: 5, is_solved: true, created_at: new Date(Date.now() - 86400000 * 4).toISOString() },
  { id: "seed-5", title: "What gauge cable for 40A DC-DC over 4m run?", tags: ["Cable", "DC-DC", "Wiring"], answer_count: 2, is_solved: false, created_at: new Date(Date.now() - 86400000 * 5).toISOString() },
];

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days}d ago`;
  return `${Math.floor(days / 7)}w ago`;
}

interface Props {
  currentPage?: string;
}

export default function RelatedCommunityStrip({ currentPage }: Props) {
  const [questions, setQuestions] = useState<CommunityQuestion[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);

    const pageSlug = currentPage?.replace(/^\//, "").split("/")[0] ?? "electrical-basics";
    const relatedTags = TOPIC_MAP[pageSlug] ?? TOPIC_MAP["electrical-basics"];

    supabase
      .from("community_questions")
      .select("id, title, tags, answer_count, is_solved, created_at")
      .eq("status", "approved")
      .order("created_at", { ascending: false })
      .limit(20)
      .then(({ data }) => {
        const dbQuestions = (data as CommunityQuestion[]) ?? [];
        const allQuestions = dbQuestions.length > 0 ? dbQuestions : SEED_QUESTIONS;

        // Score each question by tag overlap with current topic
        const scored = allQuestions.map((q) => {
          const overlap = q.tags.filter((t) => relatedTags.some((rt) => t.toLowerCase().includes(rt.toLowerCase()) || rt.toLowerCase().includes(t.toLowerCase()))).length;
          return { ...q, score: overlap * 2 + (q.is_solved ? 1 : 0) + Math.min(q.answer_count, 5) };
        });

        scored.sort((a, b) => b.score - a.score);
        setQuestions(scored.slice(0, 4));
        setLoading(false);
      })
      .catch(() => {
        setQuestions(SEED_QUESTIONS.slice(0, 4));
        setLoading(false);
      });
  }, [currentPage]);

  if (loading) {
    return (
      <div className="rounded-xl border border-stone-200 bg-white p-4">
        <div className="flex items-center gap-2 mb-3">
          <div className="w-6 h-6 rounded-lg animate-pulse" style={{ background: "rgba(232,160,32,0.1)" }} />
          <div className="h-3 w-32 animate-pulse rounded" style={{ background: "#e0dbd0" }} />
        </div>
        <div className="flex flex-col gap-2">
          {[1, 2].map((i) => (
            <div key={i} className="h-10 rounded-lg animate-pulse" style={{ background: "#f0ece4" }} />
          ))}
        </div>
      </div>
    );
  }

  if (questions.length === 0) return null;

  return (
    <div className="rounded-xl border border-stone-200 bg-white overflow-hidden">
      <div className="px-4 py-3 flex items-center gap-3">
        <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "rgba(232,160,32,0.08)" }}>
          <i className="ri-group-line text-sm" style={{ color: "#e8a020" }} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <p className="text-xs font-bold text-stone-700">Related in Community</p>
            <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full" style={{ background: "rgba(232,160,32,0.1)", color: "#e8a020" }}>
              {questions.length}
            </span>
          </div>
          <p className="text-[10px] text-stone-400">Questions from members working on the same topics</p>
        </div>
        <Link
          to="/community"
          className="text-[10px] font-bold cursor-pointer whitespace-nowrap flex-shrink-0"
          style={{ color: "#e8a020" }}
        >
          Browse all →
        </Link>
      </div>
      <div className="flex flex-col gap-0" style={{ borderTop: "1px solid #f0ece4" }}>
        {questions.map((q) => (
          <Link
            key={q.id}
            to={`/community?question=${q.id}`}
            className="flex items-start gap-3 px-4 py-3 transition-all hover:bg-stone-50 cursor-pointer"
            style={{ borderBottom: "1px solid #f0ece4" }}
          >
            <div className="flex flex-col items-center gap-0.5 flex-shrink-0 w-8">
              <i className={`ri-${q.is_solved ? "checkbox-circle" : "question"}-line text-sm`} style={{ color: q.is_solved ? "var(--color-success)" : "#a0b0a4" }} />
              <span className="text-[9px] font-bold" style={{ color: q.is_solved ? "var(--color-success)" : "#a0b0a4" }}>{q.answer_count}</span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-stone-700 leading-snug">{q.title}</p>
              <div className="flex items-center gap-2 mt-1 flex-wrap">
                {q.tags.slice(0, 3).map((tag) => (
                  <span key={tag} className="text-[9px] px-1.5 py-0.5 rounded-md font-semibold" style={{ background: "#f0ece4", color: "#6b7c6e" }}>
                    {tag}
                  </span>
                ))}
                <span className="text-[9px] text-stone-400">{timeAgo(q.created_at)}</span>
              </div>
            </div>
            <i className="ri-arrow-right-s-line text-sm flex-shrink-0 text-stone-300" />
          </Link>
        ))}
      </div>
    </div>
  );
}