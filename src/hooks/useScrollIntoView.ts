import { useCallback, useRef } from "react";

/**
 * Ensures inputs scroll into view when focused on mobile to avoid
 * being hidden behind the software keyboard.
 */
export function useScrollIntoView(offset = 100) {
  const ref = useRef<HTMLElement | null>(null);

  const onFocus = useCallback(() => {
    // Only run on mobile (approximate check)
    if (window.innerWidth > 768) return;
    if (!ref.current) return;
    const el = ref.current;
    // Brief delay to let the keyboard open first
    setTimeout(() => {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 350);
  }, []);

  return { ref, onFocus };
}

/**
 * Ref callback version — attach directly to input elements.
 * Usage: <input {...scrollSafe()} />
 */
export function useScrollSafeInput() {
  const onFocus = useCallback((e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    if (window.innerWidth > 768) return;
    const el = e.currentTarget;
    setTimeout(() => {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 350);
  }, []);

  return { onFocus };
}