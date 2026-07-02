import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/lib/supabase";

interface DigestItem {
  type: "question" | "build" | "post";
  title: string;
  author: string;
  detail: string;
  link: string;
  icon: string;
  color: string;
}

export default function DailyDigestCard() {
  const [digest, setDigest] = useState<DigestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasFetched, setHasFetched] = useState(false);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function fetchDigest() {
      setLoading(true);
      try {
        const todayStart = new Date();
        todayStart.setHours(0, 0, 0, 0);

        const [questionsRes, buildsRes, postsRes] = await Promise.all([
          supabase
            .from("community_questions")
            .select("id, title, display_name, answer_count, upvotes")
            .eq("status", "approved")
            .gte("created_at", todayStart.toISOString())
            .order("upvotes", { ascending: false })
            .limit(2),
          supabase
            .from("community_rigs")
            .select("id, name, author")
            .gte("created_at", todayStart.toISOString())
            .order("created_at", { ascending: false })
            .limit(1),
          supabase
            .from("community_posts")
            .select("id, title, display_name, reaction_counts, comment_count")
            .eq("is_published", true)
            .gte("created_at", todayStart.toISOString())
            .order("created_at", { ascending: false })
            .limit(1),
        ]);

        if (cancelled) return;

        const items: DigestItem[] = [];

        (questionsRes.data ?? []).forEach((q: { id: string; title: string; display_name: string; answer_count: number; upvotes: number }) => {
          items.push({
            type: "question",
            title: q.title,
            author: q.display_name ?? "Anonymous",
            detail: `${q.answer_count} answer${q.answer_count !== 1 ? "s" : ""} · ${q.upvotes} upvotes`,
            link: `/community?question=${q.id}`,
            icon: "ri-question-answer-line",
            color: "var(--color-learn)",
          });
        });

        (buildsRes.data ?? []).forEach((b: { id: string; name: string; author: string }) => {
          items.push({
            type: "build",
            title: b.name,
            author: b.author ?? "Anonymous",
            detail: "New rig shared",
            link: "/community-rigs",
            icon: "ri-stack-line",
            color: "var(--color-learn)",
          });
        });

        (postsRes.data ?? []).forEach((p: { id: string; title: string; display_name: string; reaction_counts: Record<string, number>; comment_count: number }) => {
          const reactions = Object.values(p.reaction_counts ?? {}).reduce((s, v) => s + v, 0);
          items.push({
            type: "post",
            title: p.title,
            author: p.display_name ?? "Anonymous",
            detail: `${reactions} reactions · ${p.comment_count} comments`,
            link: `/community-hub?post=${p.id}`,
            icon: "ri-discuss-line",
            color: "var(--color-build)",
          });
        });

        setDigest(items);
      } catch {
        setDigest([]);
      } finally {
        if (!cancelled) {
          setLoading(false);
          setHasFetched(true);
        }
      }
    }

    fetchDigest();
  }, []);

  if (loading) {
    return (
      <div className="rounded-2xl border p-4 mb-4" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
        <div className="h-3 w-32 skeleton-shimmer" />
      </div>
    );
  }

  // No real activity today — show CTA
  if (hasFetched && digest.length === 0) {
    return (
      <div className="rounded-2xl border overflow-hidden mb-4" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
        <div className="p-4" style={{ borderBottom: "1px solid var(--color-border)" }}>
          <div className="flex items-center gap-2">
            <i className="ri-newspaper-line text-sm" style={{ color: "var(--color-learn)" }} />
            <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Today in the Community</span>
          </div>
        </div>
        <div className="p-4 text-center">
          <div className="w-10 h-10 flex items-center justify-center rounded-full mx-auto mb-3" style={{ background: "var(--color-surface-muted)" }}>
            <i className="ri-newspaper-line text-lg" style={{ color: "var(--color-ink-faint)" }} />
          </div>
          <p className="text-xs font-semibold mb-1" style={{ color: "var(--color-ink)" }}>
            Today's digest is still brewing
          </p>
          <p className="text-[10px] mb-3" style={{ color: "var(--color-ink-muted)" }}>
            Be the first to post, ask a question, or share your rig — and you'll be featured in tomorrow's digest.
          </p>
          <Link
            to="/community-hub"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap"
            style={{ background: "var(--color-build)" }}
          >
            <i className="ri-add-circle-line" />Share Something
          </Link>
        </div>
      </div>
    );
  }

  const displayItems = expanded ? digest : digest.slice(0, 3);

  return (
    <div className="rounded-2xl border overflow-hidden mb-4" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
      <div className="p-4" style={{ borderBottom: "1px solid var(--color-border)" }}>
        <div className="flex items-center gap-2">
          <i className="ri-newspaper-line text-sm" style={{ color: "var(--color-learn)" }} />
          <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Today in the Community</span>
          <span className="text-[10px] px-2 py-0.5 rounded-full" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)" }}>
            {digest.length} highlight{digest.length !== 1 ? "s" : ""}
          </span>
        </div>
      </div>

      <div className="p-4 flex flex-col gap-2.5">
        {displayItems.map((item, i) => (
          <Link
            key={i}
            to={item.link}
            className="flex items-start gap-3 px-4 py-2.5 cursor-pointer transition-all rounded-lg -mx-1"
            style={{ background: "transparent" }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "var(--color-surface-subtle)"; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = ""; }}
          >
            <div
              className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5"
              style={{ background: `${item.color}15` }}
            >
              <i className={`${item.icon} text-[10px]`} style={{ color: item.color }} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold leading-snug mb-0.5" style={{ color: "var(--color-ink)" }}>{item.title}</p>
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{item.author}</span>
                <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>·</span>
                <span className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>{item.detail}</span>
              </div>
            </div>
            <i className="ri-arrow-right-line text-xs flex-shrink-0 mt-1" style={{ color: "var(--color-ink-faint)" }} />
          </Link>
        ))}

        {digest.length > 3 && (
          <button
            onClick={() => setExpanded((v) => !v)}
            className="flex items-center justify-center gap-1 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer"
            style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)" }}
          >
            <i className={`${expanded ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} text-xs`} />
            {expanded ? "Show less" : `Show ${digest.length - 3} more`}
          </button>
        )}
      </div>
    </div>
  );
}