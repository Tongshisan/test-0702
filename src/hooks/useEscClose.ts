import { useEffect, useCallback, useRef } from "react";

interface Options {
  /** If true, show a browser confirm dialog before closing */
  confirmIfDirty?: boolean;
  /** Message shown in the confirm dialog */
  confirmMessage?: string;
  /** Whether the modal has unsaved/dirty content */
  isDirty?: boolean;
  /** Whether the ESC handler is active */
  enabled?: boolean;
}

/**
 * useEscClose — attach ESC key to close a modal/drawer/panel.
 * If isDirty is true, shows a confirm prompt before closing.
 * Automatically cleans up on unmount.
 */
export function useEscClose(
  onClose: () => void,
  options: Options = {}
) {
  const {
    confirmIfDirty = false,
    confirmMessage = "You have unsaved changes. Are you sure you want to close?",
    isDirty = false,
    enabled = true,
  } = options;

  const onCloseRef = useRef(onClose);
  const isDirtyRef = useRef(isDirty);
  const confirmIfDirtyRef = useRef(confirmIfDirty);
  const confirmMessageRef = useRef(confirmMessage);

  // Keep refs in sync so the handler always uses latest values
  useEffect(() => { onCloseRef.current = onClose; }, [onClose]);
  useEffect(() => { isDirtyRef.current = isDirty; }, [isDirty]);
  useEffect(() => { confirmIfDirtyRef.current = confirmIfDirty; }, [confirmIfDirty]);
  useEffect(() => { confirmMessageRef.current = confirmMessage; }, [confirmMessage]);

  const handleKey = useCallback((e: KeyboardEvent) => {
    if (e.key !== "Escape") return;
    e.stopPropagation();

    if (confirmIfDirtyRef.current && isDirtyRef.current) {
      if (!window.confirm(confirmMessageRef.current)) return;
    }
    onCloseRef.current();
  }, []);

  useEffect(() => {
    if (!enabled) return;
    // Use capture phase so innermost modal wins
    document.addEventListener("keydown", handleKey, true);
    return () => document.removeEventListener("keydown", handleKey, true);
  }, [enabled, handleKey]);
}
