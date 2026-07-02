/**
 * useWizardDraftAutoSave — debounced auto-save for wizard state.
 * Queues a 200ms debounced save on every call.
 */
import { useRef, useCallback } from "react";
import type { User } from "@supabase/supabase-js";

interface DraftPayload {
  _schemaVersion: number;
  step: string;
  mode: string;
  intent: string | null;
  selectedType: string | null;
  selectedRegionId: string | null;
  selectedSeasons: string[];
  seasonDurations: Record<string, string | null>;
  selectedLoads: string[];
  manuallyDeselectedLoads: string[];
  rigName: string;
  currentSetup: { batteryAh: number; solarW: number; inverterW: number | null } | null;
  voltage: number;
  atomicInventory: unknown;
  timeOverrides: Record<string, unknown>;
  loadEdits: Record<string, unknown>;
  savedAt: string;
}

type SaveFn = (draft: Record<string, unknown>) => Promise<void>;

export function useWizardDraftAutoSave(
  saveDraft: SaveFn,
  user: User | null,
  schemaVersion: number,
): (payload: Omit<DraftPayload, "_schemaVersion" | "savedAt">, currentStep: string) => void {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const queueAutoSave = useCallback(
    (payload: Omit<DraftPayload, "_schemaVersion" | "savedAt">, currentStep: string) => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        // Don't persist saving/outcome steps — those are terminal states
        if (currentStep === "saving" || currentStep === "outcome") return;

        const draft: DraftPayload = {
          ...payload,
          _schemaVersion: schemaVersion,
          savedAt: new Date().toISOString(),
        };

        if (user) {
          saveDraft(draft as Record<string, unknown>).catch(() => { /* silent */ });
        } else {
          try {
            localStorage.setItem("offgrid_guest_wizard_draft", JSON.stringify(draft));
          } catch { /* silent */ }
        }
      }, 200);
    },
    [user, saveDraft, schemaVersion],
  );

  return queueAutoSave;
}