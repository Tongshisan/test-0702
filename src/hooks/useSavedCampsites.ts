import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

export function useSavedCampsites() {
  const { user } = useAuth();
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);

  const fetchSaved = useCallback(async () => {
    if (!user) { setSavedIds(new Set()); return; }
    const { data } = await supabase
      .from("saved_campsites")
      .select("campsite_id")
      .eq("user_id", user.id);
    if (data) setSavedIds(new Set(data.map((r) => r.campsite_id as string)));
  }, [user]);

  useEffect(() => { fetchSaved(); }, [fetchSaved]);

  const toggle = useCallback(async (campsiteId: string): Promise<boolean> => {
    if (!user) return false;
    const isSaved = savedIds.has(campsiteId);
    // Optimistic update
    setSavedIds((prev) => {
      const next = new Set(prev);
      if (isSaved) next.delete(campsiteId);
      else next.add(campsiteId);
      return next;
    });
    if (isSaved) {
      const { error } = await supabase
        .from("saved_campsites")
        .delete()
        .eq("user_id", user.id)
        .eq("campsite_id", campsiteId);
      if (error) { setSavedIds((prev) => { const next = new Set(prev); next.add(campsiteId); return next; }); return false; }
    } else {
      const { error } = await supabase
        .from("saved_campsites")
        .insert({ user_id: user.id, campsite_id: campsiteId });
      if (error) { setSavedIds((prev) => { const next = new Set(prev); next.delete(campsiteId); return next; }); return false; }
    }
    return true;
  }, [user, savedIds]);

  return { savedIds, toggle, loading, refetch: fetchSaved };
}
