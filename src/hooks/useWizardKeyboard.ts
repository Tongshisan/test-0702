/**
 * useWizardKeyboard — Keyboard navigation for the wizard
 * Enter to advance, Escape to go back, arrow keys for navigation.
 */
import { useEffect, useCallback } from "react";

export function useWizardKeyboard({
  canAdvance,
  canGoBack,
  onAdvance,
  onBack,
}: {
  canAdvance: boolean;
  canGoBack: boolean;
  onAdvance: () => void;
  onBack: () => void;
}) {
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement) {
        const tag = e.target.tagName;
        if (
          tag === "INPUT" ||
          tag === "TEXTAREA" ||
          tag === "SELECT" ||
          (e.target as HTMLElement).isContentEditable
        ) {
          // Allow Enter in form fields to submit/advance
          if (e.key === "Enter" && tag === "INPUT") {
            e.preventDefault();
            if (canAdvance) onAdvance();
          }
          return;
        }
      }

      switch (e.key) {
        case "Enter":
          e.preventDefault();
          if (canAdvance) onAdvance();
          break;
        case "Escape":
          e.preventDefault();
          if (canGoBack) onBack();
          break;
      }
    },
    [canAdvance, canGoBack, onAdvance, onBack],
  );

  useEffect(() => {
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [handleKeyDown]);
}