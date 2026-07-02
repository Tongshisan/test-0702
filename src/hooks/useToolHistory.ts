// useToolHistory.ts — replace JSON.parse with safeParseJson
import { useState, useCallback } from "react";
import { safeParseJson } from "@/lib/safeStorage";

export interface ToolHistoryEntry {
  id: string;
  toolKey: string;
  timestamp: number;
  label: string;
  inputs: Record<string, unknown>;
  outputs: Record<string, unknown>;
}

const MAX_ENTRIES = 5;
const STORAGE_PREFIX = "tool_history_v1_";

function getKey(toolKey: string) {
  return `${STORAGE_PREFIX}${toolKey}`;
}

export function loadToolHistory(toolKey: string): ToolHistoryEntry[] {
  return safeParseJson(localStorage.getItem(getKey(toolKey)), [] as ToolHistoryEntry[]);
}

export function saveToolResult(
  toolKey: string,
  label: string,
  inputs: Record<string, unknown>,
  outputs: Record<string, unknown>
): void {
  try {
    const existing = loadToolHistory(toolKey);
    const entry: ToolHistoryEntry = {
      id: `${toolKey}_${Date.now()}`,
      toolKey,
      timestamp: Date.now(),
      label,
      inputs,
      outputs,
    };
    const updated = [entry, ...existing].slice(0, MAX_ENTRIES);
    localStorage.setItem(getKey(toolKey), JSON.stringify(updated));
  } catch { /* ignore */ }
}

export function useToolHistory(toolKey: string) {
  const [history, setHistory] = useState<ToolHistoryEntry[]>(() => loadToolHistory(toolKey));

  const save = useCallback(
    (label: string, inputs: Record<string, unknown>, outputs: Record<string, unknown>) => {
      saveToolResult(toolKey, label, inputs, outputs);
      setHistory(loadToolHistory(toolKey));
    },
    [toolKey]
  );

  const clear = useCallback(() => {
    localStorage.removeItem(getKey(toolKey));
    setHistory([]);
  }, [toolKey]);

  return { history, save, clear };
}