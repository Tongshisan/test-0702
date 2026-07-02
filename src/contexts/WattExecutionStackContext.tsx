/**
 * WattExecutionStackContext — Batch command queue for platform improvements
 *
 * Users can stack multiple insights/commands and run them all in parallel.
 * Think of it as a "build pipeline" for platform fixes.
 */

import { createContext, useContext, useState, useCallback, useRef } from "react";

export interface StackItem {
  id: string;
  title: string;
  command: string;
  severity: "critical" | "warning" | "info" | "positive";
  effort: "small" | "medium" | "large";
  category: "issues" | "competitive" | "tables";
  status: "queued" | "running" | "done" | "error";
  result?: string;
  startedAt?: number;
  completedAt?: number;
}

interface WattExecutionStackContextType {
  stack: StackItem[];
  isExecuting: boolean;
  addToStack: (item: Omit<StackItem, "id" | "status">) => void;
  removeFromStack: (id: string) => void;
  reorderStack: (newOrder: StackItem[]) => void;
  clearStack: () => void;
  executeStack: () => Promise<void>;
  executeSingle: (id: string) => Promise<void>;
  isInStack: (command: string) => boolean;
  completedCount: number;
  totalCount: number;
}

const WattExecutionStackContext = createContext<WattExecutionStackContextType | null>(null);

export function WattExecutionStackProvider({ children }: { children: React.ReactNode }) {
  const [stack, setStack] = useState<StackItem[]>([]);
  const [isExecuting, setIsExecuting] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const addToStack = useCallback((item: Omit<StackItem, "id" | "status">) => {
    setStack((prev) => {
      // Prevent duplicates
      if (prev.some((p) => p.command === item.command)) return prev;
      const newItem: StackItem = {
        ...item,
        id: `stack_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        status: "queued",
      };
      return [...prev, newItem];
    });
  }, []);

  const removeFromStack = useCallback((id: string) => {
    setStack((prev) => prev.filter((p) => p.id !== id));
  }, []);

  const reorderStack = useCallback((newOrder: StackItem[]) => {
    setStack(newOrder);
  }, []);

  const clearStack = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    setStack([]);
    setIsExecuting(false);
  }, []);

  const isInStack = useCallback((command: string) => {
    return stack.some((s) => s.command === command);
  }, [stack]);

  // Execute a single item via the platform-health-executor edge function
  const executeItem = useCallback(async (item: StackItem, signal: AbortSignal): Promise<StackItem> => {
    try {
      const { data: { session } } = await import("@/lib/supabase").then((m) => m.supabase.auth.getSession());
      const token = session?.access_token;
      const url = `${import.meta.env.VITE_PUBLIC_SUPABASE_URL}/functions/v1/platform-health-executor`;

      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          command: item.command,
          title: item.title,
          severity: item.severity,
          effort: item.effort,
          category: item.category,
        }),
        signal,
      });

      if (!response.ok) {
        return { ...item, status: "error", result: `HTTP ${response.status}`, completedAt: Date.now() };
      }

      const data = await response.json();

      if (data.error) {
        return { ...item, status: "error", result: data.error, completedAt: Date.now() };
      }

      const plan = data.plan;
      const resultText = [
        `**${data.summary}**`,
        "",
        `**Estimated time:** ${plan.estimatedTime}`,
        `**Can auto-execute:** ${plan.canAutoExecute ? "Yes" : "No — needs manual setup"}`,
        "",
        "**Steps:**",
        ...plan.steps.map((s: string) => `- ${s}`),
        "",
        plan.risks.length > 0 ? `**Risks:** ${plan.risks.join(", ")}` : "",
        plan.dependencies.length > 0 ? `**Dependencies:** ${plan.dependencies.join(", ")}` : "",
        "",
        `**${data.nextAction}**`,
      ].filter(Boolean).join("\n");

      return {
        ...item,
        status: "done",
        result: resultText.slice(0, 800),
        completedAt: Date.now(),
      };
    } catch (err) {
      if (signal.aborted) {
        return { ...item, status: "error", result: "Aborted", completedAt: Date.now() };
      }
      return {
        ...item,
        status: "error",
        result: err instanceof Error ? err.message.slice(0, 200) : String(err).slice(0, 200),
        completedAt: Date.now(),
      };
    }
  }, []);

  // Execute all queued items in parallel
  const executeStack = useCallback(async () => {
    const queued = stack.filter((s) => s.status === "queued");
    if (queued.length === 0) return;

    setIsExecuting(true);
    abortRef.current = new AbortController();
    const signal = abortRef.current.signal;

    // Mark all as running
    setStack((prev) =>
      prev.map((s) =>
        s.status === "queued" ? { ...s, status: "running", startedAt: Date.now() } : s
      )
    );

    // Run all in parallel
    const promises = queued.map((item) => executeItem(item, signal));
    const results = await Promise.all(promises);

    // Merge results back
    setStack((prev) => {
      const resultMap = new Map(results.map((r) => [r.id, r]));
      return prev.map((s) => resultMap.get(s.id) ?? s);
    });

    setIsExecuting(false);
    abortRef.current = null;
  }, [stack, executeItem]);

  // Execute a single item
  const executeSingle = useCallback(async (id: string) => {
    const item = stack.find((s) => s.id === id);
    if (!item || item.status !== "queued") return;

    setStack((prev) =>
      prev.map((s) => (s.id === id ? { ...s, status: "running", startedAt: Date.now() } : s))
    );

    const controller = new AbortController();
    const result = await executeItem(item, controller.signal);

    setStack((prev) => prev.map((s) => (s.id === id ? result : s)));
  }, [stack, executeItem]);

  const completedCount = stack.filter((s) => s.status === "done" || s.status === "error").length;
  const totalCount = stack.length;

  return (
    <WattExecutionStackContext.Provider
      value={{
        stack,
        isExecuting,
        addToStack,
        removeFromStack,
        reorderStack,
        clearStack,
        executeStack,
        executeSingle,
        isInStack,
        completedCount,
        totalCount,
      }}
    >
      {children}
    </WattExecutionStackContext.Provider>
  );
}

export function useWattExecutionStack(): WattExecutionStackContextType {
  const ctx = useContext(WattExecutionStackContext);
  if (!ctx) throw new Error("useWattExecutionStack must be used within WattExecutionStackProvider");
  return ctx;
}