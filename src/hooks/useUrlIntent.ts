import { useEffect } from "react";
import { useSearchParams } from "react-router-dom";

/**
 * useUrlIntent — reads URL search params on mount and fires registered handlers.
 *
 * Usage:
 *   useUrlIntent({
 *     modal: (value) => { if (value === "ask") openAskModal(); },
 *     question: (id) => openQuestionById(id),
 *   });
 *
 * The hook fires each handler once on mount (when the param is present),
 * then clears the param from the URL so the action doesn't re-fire on refresh.
 *
 * Handlers are only called when the corresponding param is present in the URL.
 */
export function useUrlIntent(
  handlers: Record<string, (value: string) => void>,
  deps: unknown[] = []
) {
  const [searchParams, setSearchParams] = useSearchParams();

  useEffect(() => {
    const paramsToRemove: string[] = [];
    let fired = false;

    for (const [key, handler] of Object.entries(handlers)) {
      const value = searchParams.get(key);
      if (value !== null) {
        handler(value);
        paramsToRemove.push(key);
        fired = true;
      }
    }

    if (fired && paramsToRemove.length > 0) {
      // Remove the consumed params from the URL without adding a history entry
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          paramsToRemove.forEach((k) => next.delete(k));
          return next;
        },
        { replace: true }
      );
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}
