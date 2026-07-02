/**
 * DirtyWorkWarning — Modal shown when user tries to switch builds
 * while they have unsaved changes on the current page.
 *
 * Usage:
 *   const { confirmSwitch, DirtyWorkWarningModal } = useDirtyWorkWarning();
 *   // In your switch handler:
 *   const confirmed = await confirmSwitch("My Van Build");
 *   if (confirmed) doSwitch();
 *
 *   // In JSX:
 *   <DirtyWorkWarningModal />
 */

import { useState, useCallback, useRef } from "react";

interface DirtyWorkWarningProps {
  open: boolean;
  buildName: string;
  onSave: () => void;
  onDiscard: () => void;
  onCancel: () => void;
}

export function DirtyWorkWarningModal({
  open,
  buildName,
  onSave,
  onDiscard,
  onCancel,
}: DirtyWorkWarningProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[400] flex items-center justify-center bg-black/40 backdrop-blur-sm px-4"
      onClick={(e) => { if (e.target === e.currentTarget) onCancel(); }}
    >
      <div
        className="w-full max-w-sm rounded-2xl overflow-hidden"
        style={{ background: "#fff", border: "1px solid #e0dbd0" }}
      >
        <div className="px-5 py-5">
          <div
            className="w-10 h-10 flex items-center justify-center rounded-xl mb-4"
            style={{ background: "#fef3c7" }}
          >
            <i className="ri-alert-line text-lg" style={{ color: "#d97706" }} />
          </div>
          <h3 className="text-sm font-extrabold mb-1" style={{ color: "#1c2b1e" }}>
            Unsaved changes
          </h3>
          <p className="text-xs leading-relaxed" style={{ color: "#6b7c6e" }}>
            You have unsaved changes on <strong>{buildName}</strong>. What would you like to do?
          </p>
        </div>
        <div
          className="px-5 pb-5 flex flex-col gap-2"
        >
          <button
            onClick={onSave}
            className="w-full py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap"
            style={{ background: "var(--color-learn)" }}
          >
            Save changes &amp; switch
          </button>
          <button
            onClick={onDiscard}
            className="w-full py-2.5 rounded-xl text-sm font-semibold border cursor-pointer whitespace-nowrap"
            style={{ borderColor: "#e0dbd0", color: "#6b7c6e" }}
          >
            Discard changes &amp; switch
          </button>
          <button
            onClick={onCancel}
            className="w-full py-2 text-xs font-semibold cursor-pointer whitespace-nowrap"
            style={{ color: "#a0b0a4" }}
          >
            Cancel — stay here
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Hook for imperative usage ─────────────────────────────────────────────────
interface DirtyWorkWarningHook {
  /** Call this to show the warning. Returns true if user confirmed switch. */
  confirmSwitch: (buildName: string, onSave?: () => void) => Promise<boolean>;
  DirtyWorkWarningModal: () => JSX.Element | null;
}

export function useDirtyWorkWarning(): DirtyWorkWarningHook {
  const [open, setOpen] = useState(false);
  const [buildName, setBuildName] = useState("");
  const resolveRef = useRef<((confirmed: boolean) => void) | null>(null);
  const onSaveRef = useRef<(() => void) | null>(null);

  const confirmSwitch = useCallback(
    (name: string, onSave?: () => void): Promise<boolean> => {
      setBuildName(name);
      onSaveRef.current = onSave ?? null;
      setOpen(true);
      return new Promise((resolve) => {
        resolveRef.current = resolve;
      });
    },
    []
  );

  const handleSave = useCallback(() => {
    onSaveRef.current?.();
    setOpen(false);
    resolveRef.current?.(true);
  }, []);

  const handleDiscard = useCallback(() => {
    setOpen(false);
    resolveRef.current?.(true);
  }, []);

  const handleCancel = useCallback(() => {
    setOpen(false);
    resolveRef.current?.(false);
  }, []);

  const Modal = useCallback(
    () => (
      <DirtyWorkWarningModal
        open={open}
        buildName={buildName}
        onSave={handleSave}
        onDiscard={handleDiscard}
        onCancel={handleCancel}
      />
    ),
    [open, buildName, handleSave, handleDiscard, handleCancel]
  );

  return { confirmSwitch, DirtyWorkWarningModal: Modal };
}
