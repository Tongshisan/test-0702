import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.38.0";

serve(async (req) => {
  const body = await req.json().catch(() => null);
  const { q, limit = 50, offset = 0, tags, post_type, sort_by = "relevance" } = body || {};
  
  const url = Deno.env.get("SUPABASE_URL")!;
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const supabase = createClient(url, key, { auth: { persistSession: false } });

  if (!q || q.trim().length < 2) {
    const { data, error, count } = await supabase
      .from("community_posts")
      .select("*, profiles:profiles(display_name, avatar_url)", { count: "exact" })
      .eq("is_published", true)
      .order("created_at", { ascending: false })
      .range(offset, offset + limit - 1);
    
    return new Response(JSON.stringify({ posts: data ?? [], total: count ?? 0, fuzzy: false }), {
      headers: { "Content-Type": "application/json" },
    });
  }

  const searchTerm = q.trim().toLowerCase();
  
  let query = supabase
    .from("community_posts")
    .select("*, profiles:profiles(display_name, avatar_url)", { count: "exact" })
    .eq("is_published", true)
    .eq("status", "approved");

  const patterns = [
    `title.ilike.%${searchTerm}%`,
    `body.ilike.%${searchTerm}%`,
    `display_name.ilike.%${searchTerm}%`,
    `tags.ilike.%${searchTerm}%`,
  ];
  
  query = query.or(patterns.join(","));

  if (tags && tags.length > 0) {
    query = query.contains("tags", tags);
  }
  
  if (post_type) {
    query = query.eq("post_type", post_type);
  }

  if (sort_by === "relevance") {
    query = query.order("created_at", { ascending: false });
  } else if (sort_by === "trending") {
    query = query.order("reaction_counts->>total", { ascending: false });
  } else if (sort_by === "oldest") {
    query = query.order("created_at", { ascending: true });
  }

  query = query.range(offset, offset + limit - 1);

  const { data, error, count } = await query;

  if (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }

  let posts = data ?? [];
  let fuzzyUsed = false;

  // ── Fuzzy fallback with pg_trgm ───────────────────────────────────────
  if (posts.length < 3 && searchTerm.length >= 3) {
    fuzzyUsed = true;
    const fuzzyPatterns = [
      `title.%${searchTerm}`,
      `body.%${searchTerm}`,
      `display_name.%${searchTerm}`,
    ];
    
    let fuzzyQuery = supabase
      .from("community_posts")
      .select("*, profiles:profiles(display_name, avatar_url)", { count: "exact" })
      .eq("is_published", true)
      .eq("status", "approved")
      .or(fuzzyPatterns.join(","))
      .limit(limit);

    if (tags && tags.length > 0) {
      fuzzyQuery = fuzzyQuery.contains("tags", tags);
    }
    if (post_type) {
      fuzzyQuery = fuzzyQuery.eq("post_type", post_type);
    }

    const { data: fuzzyData } = await fuzzyQuery;

    if (fuzzyData && fuzzyData.length > 0) {
      const seen = new Set(posts.map((p: { id: string }) => p.id));
      for (const fp of fuzzyData) {
        if (!seen.has(fp.id)) {
          posts.push(fp);
          seen.add(fp.id);
        }
      }
    }
  }

  return new Response(JSON.stringify({ posts, total: count ?? 0, fuzzy: fuzzyUsed }), {
    headers: { "Content-Type": "application/json" },
  });
});