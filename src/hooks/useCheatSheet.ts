/**
 * useCheatSheet — calls the generate-cheat-sheet Edge Function
 * Generates a personalized post-module summary using the user's build specs.
 */
import { useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import type { RigContext as BuildContext } from "@/hooks/useRigContext";

export interface CheatSheetSection {
  heading: string;
  body: string;
}

export interface CheatSheetKeyNumber {
  label: string;
  value: string;
  context: string;
}

export interface CheatSheetData {
  title: string;
  sections: CheatSheetSection[];
  keyNumbers: CheatSheetKeyNumber[];
  quickReference: string;
  safetyNote: string;
}

interface CheatSheetState {
  data: CheatSheetData | null;
  loading: boolean;
  error: string | null;
}

const INITIAL: CheatSheetState = { data: null, loading: false, error: null };

export function useCheatSheet() {
  const [state, setState] = useState<CheatSheetState>(INITIAL);

  const generate = useCallback(async (
    moduleTitle: string,
    sectionsRead: string[],
    buildContext: BuildContext | null
  ) => {
    setState({ data: null, loading: true, error: null });

    try {
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token;

      const buildCtx = buildContext
        ? {
            hasSetup: buildContext.hasSetup,
            setupName: buildContext.setupName,
            setupType: buildContext.setupType,
            systemVoltage: buildContext.systemVoltage,
            batteryChemistry: buildContext.batteryChemistry,
            registrationRegion: buildContext.registrationRegion,
            currentRegion: buildContext.currentRegion,
            components: buildContext.components.map((c) => ({
              category: c.category,
              brand: c.brand,
              model: c.model,
              voltage: c.voltage,
            })),
          }
        : null;

      const response = await fetch(
        `${import.meta.env.VITE_PUBLIC_SUPABASE_URL}/functions/v1/generate-cheat-sheet`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({
            moduleTitle,
            sectionsRead,
            buildContext: buildCtx,
          }),
        }
      );

      if (!response.ok) {
        const err = await response.json().catch(() => ({ error: "Request failed" }));
        setState({ data: null, loading: false, error: err.error || "Failed to generate cheat sheet" });
        return;
      }

      const data = await response.json();
      setState({
        data: {
          title: data.title || `${moduleTitle} Cheat Sheet`,
          sections: data.sections ?? [],
          keyNumbers: data.keyNumbers ?? [],
          quickReference: data.quickReference || "",
          safetyNote: data.safetyNote || "",
        },
        loading: false,
        error: data.error || null,
      });
    } catch (err) {
      setState({ data: null, loading: false, error: (err as Error).message });
    }
  }, []);

  const reset = useCallback(() => {
    setState(INITIAL);
  }, []);

  return { ...state, generate, reset };
}