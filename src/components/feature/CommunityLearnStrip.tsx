/**
 * CommunityLearnStrip
 * Shows community Q&A relevant to a specific learn topic/section.
 * Wire this into any learn page to surface real-world community insights.
 */
import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/lib/supabase";

interface CommunityQuestion {
  id: string;
  title: string;
  answer_count: number;
  vote_count: number;
  tags: string[];
  created_at: string;
}

interface Props {
  topic: string; // e.g. "mppt", "battery", "wiring", "solar"
  maxItems?: number;
}

export default function CommunityLearnStrip({ topic, maxItems = 4 }: Props) {
  const [questions, setQuestions] = useState<CommunityQuestion[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    supabase
      .from("community_questions")
      .select("id, title, answer_count, vote_count, tags, created_at")
      .or(`title.ilike.%${topic}%,tags.cs.{${topic}}`)
      .order("vote_count", { ascending: false })
      .limit(maxItems)
      .then(({ data }) => {
        if (data) setQuestions(data as CommunityQuestion[]);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [topic, maxItems]);

  if (loading || questions.length === 0) return null;

  return (
    <div className="rounded-xl border overflow-hidden" style={{ background: "#fff", borderColor: "#e8e3da" }}>
      <div className="flex items-center gap-2.5 px-4 py-3 border-b" style={{ borderColor: "#f0ece4", background: "rgba(107,158,122,0.04)" }}>
        <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: "rgba(107,158,122,0.10)" }}>
          <i className="ri-group-line text-sm" style={{ color: "#4a7c59" }} />
        </div>
        <div className="flex-1">
          <p className="text-xs font-black" style={{ color: "#1c2b1e" }}>What members are asking about this</p>
          <p className="text-[10px]" style={{ color: "#7a8a7c" }}>{questions.length} community question{questions.length !== 1 ? "s" : ""} on {topic}</p>
        </div>
        <Link
          to={`/community?q=${encodeURIComponent(topic)}`}
          className="text-[10px] font-bold cursor-pointer whitespace-nowrap"
          style={{ color: "#4a7c59" }}
        >
          See all <i className="ri-arrow-right-line text-[9px]" />
        </Link>
      </div>

      <div className="divide-y" style={{ borderColor: "#f5f2ec" }}>
        {questions.map((q) => (
          <Link
            key={q.id}
            to={`/community?question=${q.id}`}
            className="flex items-start gap-3 px-4 py-3 cursor-pointer transition-colors hover:bg-stone-50 block"
          >
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold leading-snug" style={{ color: "#1c2b1e" }}>{q.title}</p>
              <div className="flex items-center gap-2.5 mt-1 flex-wrap">
                <span className="text-[10px]" style={{ color: "#9a9a8a" }}>
                  <i className="ri-chat-1-line text-[9px] mr-0.5" />{q.answer_count} answer{q.answer_count !== 1 ? "s" : ""}
                </span>
                <span className="text-[10px]" style={{ color: "#9a9a8a" }}>
                  <i className="ri-arrow-up-line text-[9px] mr-0.5" />{q.vote_count} vote{q.vote_count !== 1 ? "s" : ""}
                </span>
                {q.tags && q.tags.slice(0, 2).map((tag: string) => (
                  <span key={tag} className="text-[9px] px-1.5 py-0.5 rounded-full" style={{ background: "#f5f2ec", color: "#7a8a7c" }}>
                    {tag}
                  </span>
                ))}
              </div>
            </div>
            <i className="ri-arrow-right-line text-[11px] flex-shrink-0 mt-1" style={{ color: "#c0c8c2" }} />
          </Link>
        ))}
      </div>

      <div className="px-4 py-3 border-t" style={{ borderColor: "#f0ece4", background: "#faf8f4" }}>
        <Link
          to={`/community?ask=true&topic=${encodeURIComponent(topic)}`}
          className="flex items-center gap-2 text-xs font-bold cursor-pointer"
          style={{ color: "#4a7c59" }}
        >
          <i className="ri-question-answer-line text-xs" />
          Ask the community about {topic}
        </Link>
      </div>
    </div>
  );
}
