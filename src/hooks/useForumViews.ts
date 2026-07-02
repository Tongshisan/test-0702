import { useCallback } from "react";
import { supabase } from "@/lib/supabase";

export function useForumViews() {
  const trackView = useCallback(async (postId: string) => {
    try {
      const sessionHash = generateSessionHash();
      await supabase.from("platform_forum_views").insert({
        post_id: postId,
        session_hash: sessionHash,
      });
    } catch (err) {
      // Views are best-effort — don't surface errors
      console.error("View tracking error:", err);
    }
  }, []);

  return { trackView };
}

function generateSessionHash(): string {
  try {
    const ua = navigator.userAgent.slice(0, 50);
    const screen = `${window.innerWidth}x${window.innerHeight}`;
    const time = Math.floor(Date.now() / 300000); // 5-minute bucket
    return btoa(`${ua}-${screen}-${time}`).slice(0, 32);
  } catch {
    return `anon-${Date.now()}`;
  }
}