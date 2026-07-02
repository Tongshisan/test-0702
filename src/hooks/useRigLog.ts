import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";

export interface RigLogEntry {
  id: string;
  user_id: string;
  system_id: string;
  entry_type: "milestone" | "photo" | "upgrade" | "decision" | "issue" | "tip" | "trip";
  title: string;
  body: string | null;
  photo_urls: string[];
  component_snapshot: Record<string, unknown> | null;
  location_name: string | null;
  created_at: string;
  reaction_count: number;
  comment_count: number;
}

export function useRigLog(systemId: string | null, limit: number = 50) {
  const [entries, setEntries] = useState<RigLogEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchEntries = useCallback(async () => {
    if (!systemId) { setEntries([]); return; }
    setLoading(true);
    setError(null);
    try {
      const { data, error: dbError } = await supabase
        .from("build_journal_entries")
        .select("*")
        .eq("system_id", systemId)
        .order("created_at", { ascending: false })
        .limit(limit);
      if (dbError) throw dbError;
      const mapped = ((data as Record<string, unknown>[]) ?? []).map((r) => ({
        id: r.id as string,
        user_id: r.user_id as string,
        system_id: r.system_id as string,
        entry_type: r.entry_type as RigLogEntry["entry_type"],
        title: r.title as string,
        body: r.body as string | null,
        photo_urls: Array.isArray(r.photo_urls) ? (r.photo_urls as string[]) : [],
        component_snapshot: (r.component_snapshot as Record<string, unknown>) ?? null,
        location_name: r.location_name as string | null,
        created_at: r.created_at as string,
        reaction_count: (r.reaction_count as number) ?? 0,
        comment_count: (r.comment_count as number) ?? 0,
      }));
      setEntries(mapped);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load rig log");
    } finally {
      setLoading(false);
    }
  }, [systemId, limit]);

  useEffect(() => { fetchEntries(); }, [fetchEntries]);

  const addEntry = useCallback(async (entry: Omit<RigLogEntry, "id" | "created_at" | "reaction_count" | "comment_count">) => {
    const { data, error: dbError } = await supabase
      .from("build_journal_entries")
      .insert({
        user_id: entry.user_id,
        system_id: entry.system_id,
        entry_type: entry.entry_type,
        title: entry.title,
        body: entry.body,
        photo_urls: entry.photo_urls,
        component_snapshot: entry.component_snapshot,
        location_name: entry.location_name,
      })
      .select()
      .maybeSingle();
    if (dbError) throw dbError;
    if (data) {
      setEntries((prev) => [data as unknown as RigLogEntry, ...prev]);
    }
    return data;
  }, []);

  return { entries, loading, error, refresh: fetchEntries, addEntry };
}