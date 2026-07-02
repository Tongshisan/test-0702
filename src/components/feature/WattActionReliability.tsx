/**
 * WattActionReliability — Action confirmation, retry, and feedback UI
 *
 * Wraps Watt action buttons with:
 * 1. Pre-confirmation for destructive actions
 * 2. Retry with exponential backoff on failure
 * 3. Clear success/error feedback
 * 4. Action log writing to watt_action_log table
 */

import { useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { executeAction, getActionMeta, type WattAction } from "@/lib/wattActions";
import { supabase } from "@/lib/supabase";

// ── Action log writer ─────────────────────────────────────────────────────────

async function logAction(
  userId: string | null,
  threadId: string | null,
  actionId: string,
  params: Record<string, unknown>,
  status: "success" | "failed",
  errorMessage?: string
) {
  if (!userId) return;
  try {
    await supabase.from("watt_action_log").insert({
      user_id: userId,
      thread_id: threadId,
      action_id: actionId,
      action_params: params,
      status,
      error_message: errorMessage ?? null,
      executed_at: new Date().toISOString(),
      resolved_at: status === "success" ? new Date().toISOString() : null,
    });
  } catch {
    // Non-critical — don't surface logging failures to users
  }
}

// ── Retry with backoff ────────────────────────────────────────────────────────

async function executeWithRetry(
  actionId: string,
  params: Record<string, unknown>,
  navigate: ReturnType<typeof useNavigate>,
  userId: string | null,
  maxAttempts = 2
): Promise<{ success: boolean; message?: string; attempts: number }> {
  let lastError = "";
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const result = await executeAction(actionId, params, navigate, userId);
      if (result.success) {
        await logAction(userId, null, actionId, params, "success");
        return { success: true, message: result.message, attempts: attempt };
      }
      lastError = result.message ?? "Action failed";
    } catch (err) {
      lastError = String(err);
    }
    if (attempt < maxAttempts) {
      // Wait before retry: 500ms, 1000ms, ...
      await new Promise((r) => setTimeout(r, attempt * 500));
    }
  }
  await logAction(userId, null, actionId, params, "failed", lastError);
  return { success: false, message: lastError, attempts: maxAttempts };
}

// ── Destructive action IDs (require confirmation) ─────────────────────────────

const DESTRUCTIVE_ACTIONS = new Set([
  "run_diagnosis",
  "clear_watt_memory",
  "delete_rig",
]);

// ── Action button ─────────────────────────────────────────────────────────────

export interface ActionButtonProps {
  action: WattAction;
  threadId?: string;
  variant?: "chip" | "card" | "inline";
  size?: "sm" | "md";
  onComplete?: (success: boolean) => void;
}

export function WattActionButton({
  action,
  threadId,
  variant = "chip",
  size = "sm",
  onComplete,
}: ActionButtonProps) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const meta = getActionMeta(action.id);

  const [state, setState] = useState<"idle" | "confirming" | "loading" | "success" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState("");
  const [attempts, setAttempts] = useState(0);

  const requiresConfirm = DESTRUCTIVE_ACTIONS.has(action.id);

  const run = useCallback(async () => {
    setState("loading");
    setErrorMsg("");
    const result = await executeWithRetry(
      action.id,
      action.params ?? {},
      navigate,
      user?.id ?? null,
      2
    );
    setAttempts(result.attempts);
    if (result.success) {
      setState("success");
      onComplete?.(true);
      setTimeout(() => setState("idle"), 2500);
    } else {
      setState("error");
      setErrorMsg(result.message ?? "Something went wrong");
      onComplete?.(false);
    }
  }, [action, navigate, user?.id, onComplete]);

  const handleClick = useCallback(() => {
    if (state === "loading") return;
    if (state === "confirming") {
      run();
      return;
    }
    if (requiresConfirm) {
      setState("confirming");
      setTimeout(() => setState((s) => s === "confirming" ? "idle" : s), 4000);
      return;
    }
    run();
  }, [state, requiresConfirm, run]);

  const handleCancel = useCallback(() => setState("idle"), []);
  const handleRetry = useCallback(() => run(), [run]);

  const baseClasses = "flex items-center gap-1.5 font-bold cursor-pointer transition-all whitespace-nowrap";
  const sizeClasses = size === "sm" ? "text-[11px] px-2.5 py-1.5 rounded-lg" : "text-xs px-3.5 py-2 rounded-xl";

  const colorMap: Record<string, string> = {
    idle: meta.color,
    confirming: "var(--color-danger)",
    loading: meta.color,
    success: "var(--color-success)",
    error: "var(--color-danger)",
  };

  const currentColor = colorMap[state];

  if (variant === "card") {
    return (
      <div
        className="rounded-xl border p-3 flex flex-col gap-2"
        style={{
          background: `${currentColor}06`,
          borderColor: `${currentColor}20`,
        }}
      >
        <div className="flex items-center gap-2">
          <div
            className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0"
            style={{ background: `${currentColor}12` }}
          >
            <i
              className={
                state === "loading"
                  ? "ri-loader-4-line animate-spin text-xs"
                  : state === "success"
                  ? "ri-check-line text-xs"
                  : state === "error"
                  ? "ri-close-line text-xs"
                  : `${meta.icon} text-xs`
              }
              style={{ color: currentColor }}
            />
          </div>
          <p className="text-xs font-bold flex-1" style={{ color: "rgba(255,255,255,0.8)" }}>
            {action.label}
          </p>
        </div>

        {state === "error" && (
          <p className="text-[10px] leading-relaxed" style={{ color: "rgba(239,68,68,0.8)" }}>
            {errorMsg}
            {attempts > 1 && ` (tried ${attempts}×)`}
          </p>
        )}

        <div className="flex items-center gap-2">
          {state === "confirming" ? (
            <>
              <button
                onClick={run}
                className={`${baseClasses} ${sizeClasses} text-white`}
                style={{ background: "var(--color-danger)" }}
              >
                <i className="ri-check-line text-[10px]" /> Confirm
              </button>
              <button
                onClick={handleCancel}
                className={`${baseClasses} ${sizeClasses}`}
                style={{ background: "rgba(255,255,255,0.08)", color: "rgba(255,255,255,0.5)" }}
              >
                Cancel
              </button>
            </>
          ) : state === "error" ? (
            <>
              <button
                onClick={handleRetry}
                className={`${baseClasses} ${sizeClasses}`}
                style={{ background: "rgba(239,68,68,0.12)", color: "var(--color-danger)" }}
              >
                <i className="ri-refresh-line text-[10px]" /> Retry
              </button>
            </>
          ) : (
            <button
              onClick={handleClick}
              disabled={state === "loading" || state === "success"}
              className={`${baseClasses} ${sizeClasses}`}
              style={{
                background: `${currentColor}15`,
                color: currentColor,
                opacity: state === "loading" ? 0.7 : 1,
              }}
            >
              {state === "loading" ? (
                <i className="ri-loader-4-line animate-spin text-[10px]" />
              ) : state === "success" ? (
                <i className="ri-check-line text-[10px]" />
              ) : (
                <i className={`${meta.icon} text-[10px]`} />
              )}
              {state === "success" ? "Done!" : state === "loading" ? "Working…" : action.label}
            </button>
          )}
        </div>
      </div>
    );
  }

  // Default: chip variant
  if (state === "confirming") {
    return (
      <div className="flex items-center gap-1.5">
        <span className="text-[10px]" style={{ color: "rgba(255,255,255,0.4)" }}>
          Sure?
        </span>
        <button
          onClick={run}
          className={`${baseClasses} ${sizeClasses}`}
          style={{ background: "rgba(239,68,68,0.15)", color: "var(--color-danger)" }}
        >
          <i className="ri-check-line text-[10px]" /> Yes
        </button>
        <button
          onClick={handleCancel}
          className={`${baseClasses} ${sizeClasses}`}
          style={{ background: "rgba(255,255,255,0.06)", color: "rgba(255,255,255,0.4)" }}
        >
          <i className="ri-close-line text-[10px]" />
        </button>
      </div>
    );
  }

  if (state === "error") {
    return (
      <div className="flex items-center gap-1.5">
        <button
          onClick={handleRetry}
          className={`${baseClasses} ${sizeClasses}`}
          style={{ background: "rgba(239,68,68,0.12)", color: "var(--color-danger)" }}
          title={errorMsg}
        >
          <i className="ri-refresh-line text-[10px]" />
          Retry
        </button>
        <button
          onClick={() => setState("idle")}
          className={`${baseClasses} ${sizeClasses}`}
          style={{ background: "rgba(255,255,255,0.06)", color: "rgba(255,255,255,0.3)" }}
        >
          <i className="ri-close-line text-[10px]" />
        </button>
      </div>
    );
  }

  return (
    <button
      onClick={handleClick}
      disabled={state === "loading" || state === "success"}
      className={`${baseClasses} ${sizeClasses}`}
      style={{
        background: state === "success" ? "rgba(34,197,94,0.12)" : `${meta.color}14`,
        color: state === "success" ? "var(--color-success)" : meta.color,
        opacity: state === "loading" ? 0.7 : 1,
        border: `1px solid ${state === "success" ? "rgba(34,197,94,0.2)" : `${meta.color}22`}`,
      }}
    >
      {state === "loading" ? (
        <i className="ri-loader-4-line animate-spin text-[10px]" style={{ color: meta.color }} />
      ) : state === "success" ? (
        <i className="ri-check-line text-[10px]" style={{ color: "var(--color-success)" }} />
      ) : (
        <i className={`${meta.icon} text-[10px]`} style={{ color: meta.color }} />
      )}
      {state === "success" ? "Done!" : state === "loading" ? "Working…" : action.label}
    </button>
  );
}

// ── Batch action row ──────────────────────────────────────────────────────────

export interface WattActionRowProps {
  actions: WattAction[];
  threadId?: string;
  layout?: "horizontal" | "grid";
}

export default function WattActionRow({ actions, threadId, layout = "horizontal" }: WattActionRowProps) {
  if (actions.length === 0) return null;

  return (
    <div
      className={
        layout === "grid"
          ? "grid grid-cols-2 gap-2"
          : "flex flex-wrap gap-1.5"
      }
    >
      {actions.map((action) => (
        <WattActionButton
          key={action.id}
          action={action}
          threadId={threadId}
          variant={layout === "grid" ? "card" : "chip"}
        />
      ))}
    </div>
  );
}