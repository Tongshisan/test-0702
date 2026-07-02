import { useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { executeAction, getActionMeta } from "@/lib/wattActions";
import { useAuth } from "@/contexts/AuthContext";
import { type WattActionIntent } from "./types";

interface Props {
  intents: WattActionIntent[];
  onAction: (actionId: string, params?: Record<string, unknown>) => void;
  threadId?: string;
}

export default function WattActionCTAs({ intents, onAction, threadId }: Props) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [states, setStates] = useState<Record<string, "idle" | "loading" | "success" | "error">>({})
  const [errors, setErrors] = useState<Record<string, string>>({});

  const handleClick = useCallback(async (intent: WattActionIntent) => {
    const currentState = states[intent.id] ?? "idle";
    if (currentState === "loading" || currentState === "success") return;

    setStates((prev) => ({ ...prev, [intent.id]: "loading" }));

    try {
      const result = await executeAction(intent.actionId, intent.params ?? {}, navigate, user?.id ?? null);
      if (result.success) {
        setStates((prev) => ({ ...prev, [intent.id]: "success" }));
        onAction(intent.actionId, intent.params);
        // Log to action table
        import("@/lib/supabase").then(({ supabase }) => {
          if (!user?.id) return;
          supabase.from("watt_action_log").insert({
            user_id: user.id,
            thread_id: threadId ?? null,
            action_id: intent.actionId,
            action_params: intent.params ?? {},
            status: "success",
            executed_at: new Date().toISOString(),
            resolved_at: new Date().toISOString(),
          }).then(() => {});
        });
        // Auto-reset success state after 3s
        setTimeout(() => {
          setStates((prev) => ({ ...prev, [intent.id]: "idle" }));
        }, 3000);
      } else {
        setStates((prev) => ({ ...prev, [intent.id]: "error" }));
        setErrors((prev) => ({ ...prev, [intent.id]: result.message ?? "Failed" }));
        setTimeout(() => {
          setStates((prev) => ({ ...prev, [intent.id]: "idle" }));
        }, 4000);
      }
    } catch (err) {
      setStates((prev) => ({ ...prev, [intent.id]: "error" }));
      setErrors((prev) => ({ ...prev, [intent.id]: String(err) }));
      setTimeout(() => {
        setStates((prev) => ({ ...prev, [intent.id]: "idle" }));
      }, 4000);
    }
  }, [states, navigate, user?.id, threadId, onAction]);

  if (!intents || intents.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-1.5 mb-1.5" role="list" aria-label="Suggested actions">
      {intents.map((intent) => {
        const meta = getActionMeta(intent.actionId);
        const state = states[intent.id] ?? "idle";
        const isDone = state === "success";
        const isError = state === "error";
        const isLoading = state === "loading";
        return (
          <button
            key={intent.id}
            onClick={() => handleClick(intent)}
            role="listitem"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer whitespace-nowrap transition-all"
            style={{
              background: isDone ? "rgba(34,197,94,0.06)" : isError ? "rgba(239,68,68,0.08)" : `${meta.color}12`,
              color: isDone ? "#22c55e" : isError ? "#ef4444" : meta.color,
              border: `1px solid ${isDone ? "rgba(34,197,94,0.15)" : isError ? "rgba(239,68,68,0.2)" : `${meta.color}25`}`,
              opacity: isLoading ? 0.75 : 1,
            }}
            title={isError ? errors[intent.id] : undefined}
            aria-label={isDone ? `${intent.label} — done` : isError ? `${intent.label} — failed, click to retry` : intent.label}
          >
            <i className={`${
              isLoading ? "ri-loader-4-line animate-spin" :
              isDone ? "ri-check-line" :
              isError ? "ri-refresh-line" :
              meta.icon
            } text-[10px]`} />
            {isLoading ? "Working…" : isDone ? "Done!" : isError ? "Retry" : intent.label}
          </button>
        );
      })}
    </div>
  );
}