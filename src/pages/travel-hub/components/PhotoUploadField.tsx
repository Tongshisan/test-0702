import { useState, useRef } from "react";
import { usePhotoUpload } from "@/hooks/usePhotoUpload";

interface Props {
  value: string;
  onChange: (url: string) => void;
}

export default function PhotoUploadField({ value, onChange }: Props) {
  const { upload, uploading, error, clearError } = usePhotoUpload("adventure-photos");
  const [localError, setLocalError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { setLocalError("Image must be under 5MB"); return; }
    if (!file.type.startsWith("image/")) { setLocalError("Only image files allowed"); return; }

    setLocalError("");
    clearError();

    const ext = file.name.split(".").pop() || "jpg";
    const path = `adventure-pins/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;

    try {
      const { publicUrl } = await upload(path, file, { upsert: false, cacheControl: "3600" });
      onChange(publicUrl);
    } catch {
      setLocalError("Upload failed — try pasting a URL instead");
    }
  }

  const displayError = localError || error;

  return (
    <div className="flex flex-col gap-2">
      {value ? (
        <div className="relative rounded-xl overflow-hidden" style={{ height: "160px" }}>
          <img src={value} alt="Preview" className="w-full h-full object-cover object-top" />
          <button
            onClick={() => onChange("")}
            className="absolute top-2 right-2 w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer"
            style={{ background: "rgba(0,0,0,0.6)" }}
          >
            <div className="w-4 h-4 flex items-center justify-center">
              <i className="ri-close-line text-sm text-white" />
            </div>
          </button>
        </div>
      ) : (
        <div
          onClick={() => inputRef.current?.click()}
          className="flex flex-col items-center justify-center gap-2 p-6 rounded-xl border-2 border-dashed cursor-pointer transition-all"
          style={{ borderColor: "var(--color-surface-border)", background: "var(--color-surface)" }}
        >
          <div className="w-10 h-10 flex items-center justify-center rounded-xl" style={{ background: "var(--color-connect-10)" }}>
            <i className="ri-image-add-line text-lg" style={{ color: "var(--color-connect)" }} />
          </div>
          <p className="text-xs font-semibold" style={{ color: "var(--color-ink-muted)" }}>
            {uploading ? "Uploading..." : "Click to upload a photo"}
          </p>
          <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>JPG, PNG, WebP · max 5MB</p>
        </div>
      )}

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        onChange={handleFile}
        className="hidden"
      />

      {!value && (
        <div className="flex items-center gap-2">
          <div className="flex-1 h-px" style={{ background: "var(--color-surface-border)" }} />
          <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>or paste URL</span>
          <div className="flex-1 h-px" style={{ background: "var(--color-surface-border)" }} />
        </div>
      )}

      {!value && (
        <input
          type="url"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="https://..."
          className="w-full px-3 py-2 rounded-xl text-xs focus:outline-none"
          style={{ background: "var(--color-surface)", border: "1px solid var(--color-surface-border)", color: "var(--color-ink)" }}
        />
      )}

      {displayError && (
        <p className="text-[10px]" style={{ color: "var(--color-danger)" }}><i className="ri-error-warning-line mr-1" />{displayError}</p>
      )}
    </div>
  );
}