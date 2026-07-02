import { useEffect, useState } from "react";

interface Props {
  message: string;
  onUndo: () => void;
  onDismiss: () => void;
  duration?: number;
  accentColor?: string;
}

export default function UndoToast({ message, onUndo, onDismiss, duration = 5000, accentColor }: Props) {
  const [progress, setProgress] = useState(100);
  const accent = accentColor ?? "var(--color-learn)";

  useEffect(() => {
    const start = Date.now();
    const interval = setInterval(() => {
      const elapsed = Date.now() - start;
      const remaining = Math.max(0, 100 - (elapsed / duration) * 100);
      setProgress(remaining);
      if (remaining === 0) { clearInterval(interval); onDismiss(); }
    }, 50);
    return () => clearInterval(interval);
  }, [duration, onDismiss]);

  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[500] flex items-center gap-3 px-4 py-3 rounded-2xl min-w-[280px] max-w-sm bg-ink"
      style={{ color: "#fff", boxShadow: "0 8px 32px color-mix(in srgb, #000 25%, transparent)" }}
    >
      <i className="ri-delete-bin-line text-sm flex-shrink-0 text-ink-faint" />
      <span className="flex-1 text-sm font-medium">{message}</span>
      <button
        onClick={() => { onUndo(); onDismiss(); }}
        className="text-sm font-bold px-3 py-1 rounded-lg cursor-pointer whitespace-nowrap transition-opacity hover:opacity-80 text-white"
        style={{ background: accent }}
      >
        Undo
      </button>
      <button onClick={onDismiss} className="w-6 h-6 flex items-center justify-center rounded-lg cursor-pointer opacity-60 hover:opacity-100 transition-opacity flex-shrink-0">
        <i className="ri-close-line text-xs" />
      </button>
      <div className="absolute bottom-0 left-0 right-0 h-0.5 rounded-b-2xl overflow-hidden opacity-30">
        <div className="h-full transition-none" style={{ width: `${progress}%`, background: accent }} />
      </div>
    </div>
  );
}
