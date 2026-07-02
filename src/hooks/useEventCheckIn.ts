import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

export interface CheckInRecord {
  id: string;
  event_id: string;
  user_id: string;
  display_name: string;
  checked_in_at: string;
  notes: string | null;
}

export function useEventCheckIn(eventId: string | null) {
  const { user } = useAuth();
  const [checkIns, setCheckIns] = useState<CheckInRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [myCheckIn, setMyCheckIn] = useState<CheckInRecord | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fetchCheckIns = useCallback(async () => {
    if (!eventId) { setCheckIns([]); setMyCheckIn(null); return; }
    setLoading(true);
    try {
      const { data, error: dbError } = await supabase
        .from("event_rsvps")
        .select("*")
        .eq("event_id", eventId)
        .eq("status", "checked_in")
        .order("checked_in_at", { ascending: false });
      if (dbError) throw dbError;
      const mapped = ((data as Record<string, unknown>[]) ?? []).map((r) => ({
        id: r.id as string,
        event_id: r.event_id as string,
        user_id: r.user_id as string,
        display_name: r.display_name as string,
        checked_in_at: r.checked_in_at as string,
        notes: r.notes as string | null,
      }));
      setCheckIns(mapped);
      if (user) {
        const mine = mapped.find((c) => c.user_id === user.id);
        setMyCheckIn(mine ?? null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load check-ins");
    } finally {
      setLoading(false);
    }
  }, [eventId, user]);

  useEffect(() => { fetchCheckIns(); }, [fetchCheckIns]);

  const checkIn = useCallback(async (userId: string, displayName: string, notes?: string) => {
    if (!eventId) return;
    const { data, error: dbError } = await supabase
      .from("event_rsvps")
      .upsert({
        event_id: eventId,
        user_id: userId,
        display_name: displayName,
        status: "checked_in",
        checked_in_at: new Date().toISOString(),
        notes: notes ?? null,
      }, { onConflict: "event_id,user_id" })
      .select()
      .maybeSingle();
    if (dbError) throw dbError;
    if (data) {
      const record = data as unknown as CheckInRecord;
      setMyCheckIn(record);
      setCheckIns((prev) => [record, ...prev.filter((c) => c.user_id !== userId)]);
    }
  }, [eventId]);

  return { checkIns, myCheckIn, loading, error, refresh: fetchCheckIns, checkIn };
}