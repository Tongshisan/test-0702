import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import FadeIn, { StaggerContainer } from "@/components/base/FadeIn";

interface CommunityQA {
  id: string;
  title: string;
  body: string;
  display_name: string;
  comment_count: number;
  created_at: string;
  tags: string[];
}

interface Props {
  topic: string;
  tags?: string[];
  limit?: number;
}

export default function InlineCommunityQA({ topic, tags = [], limit = 3 }: Props) {
  const [questions, setQuestions] = useState<CommunityQA[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const searchTerms = [topic, ...tags].filter(Boolean);
        let query = supabase
          .from("community_posts")
          .select("id, title, body, display_name, comment_count, created_at, tags")
          .eq("is_published", true)
          .eq("post_type", "question")
          .order("created_at", { ascending: false })
          .limit(limit * 2);

        if (searchTerms.length > 0) {
          const orClause = searchTerms.map((t) => `title.ilike.%${t}%`).join(",");
          query = query.or(orClause);
        }

        const { data } = await query;
        setQuestions((data as CommunityQA[])?.slice(0, limit) ?? []);
      } catch {
        setQuestions([]);
      }
      setLoading(false);
    };
    load();
  }, [topic, tags.join(","), limit]);

  if (loading) {
    return (
      <div className="rounded-xl border p-4" style={{ background: "#faf8f4", borderColor: "#e0dbd0" }}>
        <div className="flex items-center gap-2 mb-3">
          <div className="w-6 h-6 flex items-center justify-center rounded-lg" style={{ background: "rgba(232,160,32,0.1)" }}>
            <i className="ri-question-answer-line text-xs" style={{ color: "#e8a020" }} />
          </div>
          <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Community Q&amp;A</p>
        </div>
        <div className="space-y-2">
          {Array.from({ length: 2 }).map((_, i) => (
            <div key={i} className="h-12 rounded-lg animate-pulse" style={{ background: "#f0ece4" }} />
          ))}
        </div>
      </div>
    );
  }

  if (questions.length === 0) return null;

  return (
    <div className="rounded-xl border p-4" style={{ background: "#faf8f4", borderColor: "#e0dbd0" }}>
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 flex items-center justify-center rounded-lg" style={{ background: "rgba(232,160,32,0.1)" }}>
            <i className="ri-question-answer-line text-xs" style={{ color: "#e8a020" }} />
          </div>
          <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Community Q&amp;A on {topic}</p>
        </div>
        <Link
          to={`/community-hub?tab=qa&search=${encodeURIComponent(topic)}`}
          className="text-[10px] font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap"
          style={{ color: "#e8a020" }}
        >
          See all <i className="ri-arrow-right-line text-[9px]" />
        </Link>
      </div>
      <div className="flex flex-col gap-2">
        <StaggerContainer staggerDelay={60} baseDelay={100}>
          {questions.map((q) => (
            <Link
              key={q.id}
              to={`/community-hub?tab=qa`}
              className="flex items-start gap-2.5 p-2.5 rounded-lg transition-all cursor-pointer group"
              style={{ background: "#fff", border: "1px solid #e8e3da" }}
            >
              <div className="w-6 h-6 flex items-center justify-center rounded-full flex-shrink-0 text-[10px] font-black text-white" style={{ background: "#e8a020" }}>
                {(q.display_name ?? "?")[0].toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold truncate" style={{ color: "var(--color-ink)" }}>{q.title}</p>
                <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
                  {q.comment_count} answer{q.comment_count !== 1 ? "s" : ""} · {q.display_name}
                </p>
              </div>
              <i className="ri-arrow-right-s-line text-xs flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity" style={{ color: "#a0b0a4" }} />
            </Link>
          ))}
        </StaggerContainer>
      </div>
      <div className="mt-3 pt-3" style={{ borderTop: "1px solid #e0dbd0" }}>
        <Link
          to={`/community-hub?modal=ask&prefillBody=${encodeURIComponent(`I'm reading about ${topic} and I'm wondering...`)}`}
          className="flex items-center justify-center gap-1.5 py-2 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap transition-all"
          style={{ background: "rgba(232,160,32,0.08)", color: "#e8a020", border: "1px solid rgba(232,160,32,0.2)" }}
        >
          <i className="ri-add-line text-[9px]" />
          Ask the community about {topic}
        </Link>
      </div>
    </div>
  );
}