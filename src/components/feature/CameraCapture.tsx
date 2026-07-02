import { useRef, useCallback } from "react";

interface CameraCaptureProps {
  onCapture: (file: File) => void;
  children?: React.ReactNode;
  className?: string;
  accept?: string;
}

export default function CameraCapture({
  onCapture,
  children,
  className = "",
  accept = "image/*",
}: CameraCaptureProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  const handleChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onCapture(file);
      // Reset so same file can be re-selected
      if (inputRef.current) inputRef.current.value = "";
    }
  }, [onCapture]);

  return (
    <div className={className} onClick={() => inputRef.current?.click()}>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        capture="environment"
        className="hidden"
        onChange={handleChange}
        aria-label="Take photo"
      />
      {children ?? (
        <button
          type="button"
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold cursor-pointer whitespace-nowrap"
          style={{ background: "var(--color-surface-muted)", color: "var(--color-ink)" }}
        >
          <i className="ri-camera-line" />
          Take Photo
        </button>
      )}
    </div>
  );
}