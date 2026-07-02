/**
 * useCalculatorUrlShare — encode/decode calculator state in URL search params
 * Allows users to share calculator results via URL
 */
import { useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import { useToast } from "@/contexts/ToastContext";
import { safeParseJson } from "@/lib/safeStorage";

export function useCalculatorUrlShare<T extends Record<string, unknown>>(
  stateKeys: (keyof T)[],
) {
  const [searchParams, setSearchParams] = useSearchParams();
  const { showToast } = useToast();

  /** Read initial state from URL params (returns null if nothing encoded) */
  const readFromUrl = useCallback((): Partial<T> | null => {
    const encoded = searchParams.get("calc");
    if (!encoded) return null;
    try {
      const decoded = safeParseJson(atob(encoded), null) as Partial<T> | null;
      if (!decoded) return null;
      // Validate that at least one expected key is present
      const hasKey = stateKeys.some((k) => k in decoded);
      return hasKey ? decoded : null;
    } catch {
      return null;
    }
  }, [searchParams, stateKeys]);

  /** Encode current state into URL and copy to clipboard */
  const shareUrl = useCallback(
    (state: Partial<T>) => {
      const filtered: Partial<T> = {};
      stateKeys.forEach((k) => {
        if (k in state) filtered[k] = state[k];
      });
      const encoded = btoa(JSON.stringify(filtered));
      const url = new URL(window.location.href);
      url.searchParams.set("calc", encoded);
      navigator.clipboard
        .writeText(url.toString())
        .then(() => showToast("Link copied — share it with anyone!", "success"))
        .catch(() => {
          // Fallback: update URL so user can copy manually
          setSearchParams({ calc: encoded });
          showToast("URL updated — copy it from the address bar", "success");
        });
      setSearchParams({ calc: encoded });
    },
    [stateKeys, setSearchParams, showToast],
  );

  /** Clear the calc param from URL */
  const clearUrlState = useCallback(() => {
    setSearchParams({});
  }, [setSearchParams]);

  return { readFromUrl, shareUrl, clearUrlState };
}
