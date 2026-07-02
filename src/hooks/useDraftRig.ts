import { useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { type AtomicInventory } from "@/lib/atomicComponents";

export interface DraftRigState {
  step: string;
  mode: string | null;
  intent?: string | null;
  selectedType: string | null;
  selectedRegionId: string | null;
  selectedSeasons: string[];
  selectedLoads: string[];
  rigName: string;
  currentSetup?: { batteryAh: number; solarW: number; inverterW: number | null } | null;
  voltage?: number;
  atomicInventory?: AtomicInventory | null;
  editingSystemId?: string | null;
}

export function useDraftRig() {
  const { user } = useAuth();

  const saveDraft = useCallback(async (state: DraftRigState) => {
    if (!user) return;

    const { data: existing } = await supabase
      .from("draft_rigs")
      .select("id")
      .eq("user_id", user.id)
      .maybeSingle();

    const now = new Date().toISOString();
    if (existing) {
      await supabase
        .from("draft_rigs")
        .update({ wizard_data: state, updated_at: now })
        .eq("id", existing.id);
    } else {
      await supabase.from("draft_rigs").insert({
        user_id: user.id,
        wizard_data: state,
        updated_at: now,
      });
    }
  }, [user]);

  const loadDraft = useCallback(async (): Promise<(DraftRigState & { savedAt?: string }) | null> => {
    if (!user) return null;

    const { data } = await supabase
      .from("draft_rigs")
      .select("wizard_data, updated_at")
      .eq("user_id", user.id)
      .maybeSingle();

    if (!data) return null;
    return { ...(data.wizard_data as DraftRigState), savedAt: data.updated_at };
  }, [user]);

  const deleteDraft = useCallback(async () => {
    if (!user) return;
    await supabase.from("draft_rigs").delete().eq("user_id", user.id);
  }, [user]);

  return { saveDraft, loadDraft, deleteDraft };
}