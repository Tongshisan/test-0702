/**
 * Unified Feed Bookmark System
 * Uses user_bookmarks table (same as learn bookmarks) for cross-device sync.
 */

import { supabase } from "@/lib/supabase";

const FEED_BOOKMARK_TYPE = "community_post";

export async function syncFeedBookmarks(userId: string, ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  const rows = ids.map((id) => ({
    user_id: userId,
    type: FEED_BOOKMARK_TYPE,
    item_id: id,
    title: "Community post",
    url: `/community-hub`,
    metadata: {},
  }));
  await supabase.from("user_bookmarks").upsert(rows, { onConflict: "user_id,type,item_id" });
}

export async function loadFeedBookmarks(userId: string): Promise<string[] | null> {
  const { data } = await supabase
    .from("user_bookmarks")
    .select("item_id")
    .eq("user_id", userId)
    .eq("type", FEED_BOOKMARK_TYPE);
  if (!data) return null;
  return data.map((r) => r.item_id as string);
}

export async function toggleFeedBookmark(userId: string, itemId: string, isAdding: boolean): Promise<void> {
  if (isAdding) {
    await supabase.from("user_bookmarks").upsert({
      user_id: userId,
      type: FEED_BOOKMARK_TYPE,
      item_id: itemId,
      title: "Community post",
      url: `/community-hub`,
      metadata: {},
    }, { onConflict: "user_id,type,item_id" });
  } else {
    await supabase.from("user_bookmarks").delete()
      .eq("user_id", userId)
      .eq("type", FEED_BOOKMARK_TYPE)
      .eq("item_id", itemId);
  }
}