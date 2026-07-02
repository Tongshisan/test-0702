/**
 * useExplainSection — calls the explain-learn-section Edge Function
 * Supports modes: explain | apply | simplify | deeper
 * Streams responses via SSE for real-time display.
 */
import { useState, useCallback, useRef } from "react";
import { supabase } from "@/lib/supabase";
import type { RigContext as BuildContext } from "@/hooks/useRigContext";

export type ExplainMode = "explain" | "apply" | "simplify" | "deeper";
export type SkillLevelParam = "beginner" | "intermediate" | "advanced" | "expert";
export type LifeStageParam = "planning" | "building" | "living" | "troubleshooting";

interface ExplainOptions {
  sectionTitle: string;
  sectionContent: string;
  mode: ExplainMode;
  buildContext: BuildContext | null;
  skillLevel?: SkillLevelParam;
  lifeStage?: LifeStageParam;
}

interface ExplainState {
  text: string;
  loading: boolean;
  error: string | null;
  done: boolean;
}

const INITIAL: ExplainState = { text: "", loading: false, error: null, done: false };

export function useExplainSection() {
  const [state, setState] = useState<ExplainState>(INITIAL);
  const abortRef = useRef<AbortController | null>(null);

  const explain = useCallback(async (options: ExplainOptions) => {
    // Abort any in-flight request
    if (abortRef.current) {
      abortRef.current.abort();
    }
    abortRef.current = new AbortController();

    setState({ text: "", loading: true, error: null, done: false });

    try {
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token;

      const buildCtx = options.buildContext
        ? {
            hasSetup: options.buildContext.hasSetup,
            setupName: options.buildContext.setupName,
            setupType: options.buildContext.setupType,
            systemVoltage: options.buildContext.systemVoltage,
            batteryChemistry: options.buildContext.batteryChemistry,
            registrationRegion: options.buildContext.registrationRegion,
            currentRegion: options.buildContext.currentRegion,
            components: options.buildContext.components.map((c) => ({
              category: c.category,
              brand: c.brand,
              model: c.model,
              voltage: c.voltage,
            })),
          }
        : null;

      const response = await fetch(
        `${import.meta.env.VITE_PUBLIC_SUPABASE_URL}/functions/v1/explain-learn-section`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({
            sectionTitle: options.sectionTitle,
            sectionContent: options.sectionContent,
            mode: options.mode,
            buildContext: buildCtx,
            skillLevel: options.skillLevel ?? "beginner",
            lifeStage: options.lifeStage ?? "planning",
          }),
          signal: abortRef.current.signal,
        }
      );

      if (!response.ok) {
        const err = await response.json().catch(() => ({ error: "Request failed" }));
        setState((s) => ({ ...s, loading: false, error: err.error || "Failed to get explanation" }));
        return;
      }

      const reader = response.body?.getReader();
      if (!reader) {
        setState((s) => ({ ...s, loading: false, error: "No response body" }));
        return;
      }

      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith("data: ")) continue;
          const jsonStr = trimmed.slice(6);
          if (jsonStr === "[DONE]") continue;

          try {
            const parsed = JSON.parse(jsonStr);
            if (parsed.token) {
              setState((s) => ({ ...s, text: s.text + parsed.token }));
            }
            if (parsed.done) {
              setState((s) => ({ ...s, loading: false, done: true }));
            }
            if (parsed.error) {
              setState((s) => ({ ...s, loading: false, error: parsed.error }));
            }
          } catch {
            // ignore malformed SSE lines
          }
        }
      }

      setState((s) => ({ ...s, loading: false, done: true }));
    } catch (err) {
      if ((err as Error).name === "AbortError") {
        setState(INITIAL);
        return;
      }
      setState((s) => ({ ...s, loading: false, error: (err as Error).message }));
    }
  }, []);

  const reset = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort();
    }
    setState(INITIAL);
  }, []);

  return { ...state, explain, reset };
}