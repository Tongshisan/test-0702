import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";

export interface WattThread {
  id: string;
  title: string;
  folder: string;
  isPinned: boolean;
  messageCount: number;
  lastMessagePreview: string | null;
  updatedAt: string;
}

export function useWattThreads(systemId: string | null, limit: number = 5) {
  const { user, authReady } = useAuth();
  const [threads, setThreads] = useState<WattThread[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchThreads = useCallback(async () => {
    if (!user || !authReady || !systemId) { setThreads([]); return; }
    setLoading(true);
    const { data } = await supabase
      .from("watt_threads")
      .select("id, title, folder, is_pinned, message_count, last_message_preview, updated_at")
      .eq("user_id", user.id)
      .eq("system_id", systemId)
      .order("is_pinned", { ascending: false })
      .order("updated_at", { ascending: false })
      .limit(limit);
    if (data) {
      setThreads(data.map((t) => ({
        id: t.id as string,
        title: t.title as string,
        folder: t.folder as string,
        isPinned: t.is_pinned as boolean,
        messageCount: t.message_count as number,
        lastMessagePreview: t.last_message_preview as string | null,
        updatedAt: t.updated_at as string,
      })));
    }
    setLoading(false);
  }, [user, authReady, systemId, limit]);

  useEffect(() => { fetchThreads(); }, [fetchThreads]);

  return { threads, loading, refresh: fetchThreads };
}