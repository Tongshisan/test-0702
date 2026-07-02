/**
 * useQuizSection — calls the quiz-learn-section Edge Function
 * Generates 3 questions: recall, application, build-specific
 */
import { useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import type { RigContext as BuildContext } from "@/hooks/useRigContext";

export interface QuizQuestion {
  id: string;
  type: "recall" | "application" | "build-specific";
  text: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

interface QuizState {
  questions: QuizQuestion[];
  loading: boolean;
  error: string | null;
}

const INITIAL: QuizState = { questions: [], loading: false, error: null };

export function useQuizSection() {
  const [state, setState] = useState<QuizState>(INITIAL);

  const generateQuiz = useCallback(async (
    sectionTitle: string,
    sectionContent: string,
    buildContext: BuildContext | null
  ) => {
    setState({ questions: [], loading: true, error: null });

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
        `${import.meta.env.VITE_PUBLIC_SUPABASE_URL}/functions/v1/quiz-learn-section`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({
            sectionTitle,
            sectionContent,
            buildContext: buildCtx,
          }),
        }
      );

      if (!response.ok) {
        const err = await response.json().catch(() => ({ error: "Request failed" }));
        setState({ questions: [], loading: false, error: err.error || "Failed to generate quiz" });
        return;
      }

      const data = await response.json();
      setState({
        questions: data.questions ?? [],
        loading: false,
        error: data.error || null,
      });
    } catch (err) {
      setState({ questions: [], loading: false, error: (err as Error).message });
    }
  }, []);

  const reset = useCallback(() => {
    setState(INITIAL);
  }, []);

  return { ...state, generateQuiz, reset };
}