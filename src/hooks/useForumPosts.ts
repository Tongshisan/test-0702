import { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "@/lib/supabase";
import type { ForumCategory } from "@/mocks/platformForum";

export interface ForumPost {
  id: string;
  user_id: string | null;
  display_name: string;
  category: ForumCategory;
  title: string;
  body: string;
  tags: string[];
  is_pinned: boolean;
  is_locked: boolean;
  reply_count: number;
  view_count: number;
  vote_score: number;
  created_at: string;
}

const PAGE_SIZE = 20;

export function useForumPosts(
  category: ForumCategory | "all",
  sortMode: "hot" | "new",
  searchQuery: string,
  page: number
) {
  const [posts, setPosts] = useState<ForumPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasMore, setHasMore] = useState(false);
  const [categoryCounts, setCategoryCounts] = useState<Record<string, number>>({ all: 0 });
  const [error, setError] = useState<string | null>(null);
  const realtimeRef = useRef<ReturnType<typeof supabase.channel> | null>(null);

  const fetchPosts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      let query = supabase.from("platform_forum_posts").select("*");

      if (category !== "all") {
        query = query.eq("category", category);
      }

      if (searchQuery.trim()) {
        query = query.textSearch("title", searchQuery, { type: "websearch", config: "english" });
      }

      if (sortMode === "new") {
        query = query.order("created_at", { ascending: false });
      } else {
        // Hot: weighted by recency, replies, votes, views
        query = query.order("created_at", { ascending: false });
      }

      const from = (page - 1) * PAGE_SIZE;
      const to = from + PAGE_SIZE - 1;
      query = query.range(from, to);

      const { data, error: err } = await query;
      if (err) throw err;

      const rows = (data ?? []) as ForumPost[];

      // Hot sort: compute score in memory
      if (sortMode === "hot") {
        const now = Date.now();
        rows.sort((a, b) => {
          const scoreA =
            a.reply_count * 3 +
            a.vote_score * 2 +
            a.view_count * 0.01 -
            (now - new Date(a.created_at).getTime()) / 86400000;
          const scoreB =
            b.reply_count * 3 +
            b.vote_score * 2 +
            b.view_count * 0.01 -
            (now - new Date(b.created_at).getTime()) / 86400000;
          return scoreB - scoreA;
        });
      }

      // Separate pinned
      const pinned = rows.filter((t) => t.is_pinned);
      const unpinned = rows.filter((t) => !t.is_pinned);

      if (page === 1) {
        setPosts([...pinned, ...unpinned]);
      } else {
        setPosts((prev) => [...prev, ...rows]);
      }

      setHasMore(rows.length === PAGE_SIZE);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load posts");
      console.error("Forum posts fetch error:", err);
    } finally {
      setLoading(false);
    }
  }, [category, sortMode, searchQuery, page]);

  const fetchCategoryCounts = useCallback(async () => {
    try {
      const { data, error: err } = await supabase
        .from("platform_forum_posts")
        .select("category", { count: "exact", head: true });

      if (err) throw err;

      // Get per-category counts
      const { data: catData, error: catErr } = await supabase
        .rpc("get_forum_category_counts");

      if (catErr) {
        // Fallback: count manually per category
        const counts: Record<string, number> = { all: 0 };
        const cats: ForumCategory[] = [
          "platform_news", "feature_discussion", "help_support", "general", "bug_reports",
        ];
        for (const c of cats) {
          const { count } = await supabase
            .from("platform_forum_posts")
            .select("*", { count: "exact", head: true })
            .eq("category", c);
          counts[c] = count ?? 0;
          counts.all += count ?? 0;
        }
        setCategoryCounts(counts);
        return;
      }

      if (catData) {
        const counts: Record<string, number> = { all: 0 };
        catData.forEach((row: { category: string; count: number }) => {
          counts[row.category] = row.count;
          counts.all += row.count;
        });
        setCategoryCounts(counts);
      }
    } catch (err) {
      console.error("Category counts error:", err);
    }
  }, []);

  useEffect(() => {
    fetchPosts();
    fetchCategoryCounts();
  }, [fetchPosts, fetchCategoryCounts]);

  // Real-time subscription
  useEffect(() => {
    const channel = supabase
      .channel("platform_forum_posts")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "platform_forum_posts",
        },
        (payload) => {
          const newPost = payload.new as ForumPost;
          if (category !== "all" && newPost.category !== category) return;
          if (searchQuery.trim()) {
            const q = searchQuery.toLowerCase();
            if (!newPost.title.toLowerCase().includes(q) && !newPost.body.toLowerCase().includes(q)) return;
          }
          setPosts((prev) => {
            if (prev.some((p) => p.id === newPost.id)) return prev;
            return [newPost, ...prev];
          });
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "platform_forum_posts",
        },
        (payload) => {
          const updated = payload.new as ForumPost;
          setPosts((prev) =>
            prev.map((p) => (p.id === updated.id ? updated : p))
          );
        }
      )
      .subscribe();

    realtimeRef.current = channel;

    return () => {
      channel.unsubscribe();
    };
  }, [category, searchQuery]);

  const createPost = useCallback(
    async (values: {
      title: string;
      body: string;
      category: ForumCategory;
      tags: string[];
      display_name: string;
    }) => {
      const { data, error: err } = await supabase
        .from("platform_forum_posts")
        .insert({
          title: values.title,
          body: values.body,
          category: values.category,
          tags: values.tags,
          display_name: values.display_name,
        })
        .select()
        .single();

      if (err) throw err;
      return data as ForumPost;
    },
    []
  );

  return {
    posts,
    loading,
    hasMore,
    categoryCounts,
    error,
    refetch: fetchPosts,
    createPost,
    loadMore: () => {}, // page is managed externally
  };
}