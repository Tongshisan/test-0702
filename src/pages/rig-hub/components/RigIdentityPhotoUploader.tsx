// ── RigIdentityPhotoUploader — Inline photo upload for the Rig Identity tab ──
// Uses the shared usePhotoUpload hook for storage. DB writes go through
// upsertSystemAsync (same trusted path as RigPulseHero) to avoid RLS issues
// from raw table updates.

import { useState, useRef, useCallback, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { usePhotoUpload, validatePhotoFile } from "@/hooks/usePhotoUpload";
import { OffGridSystem, upsertSystemAsync } from "@/lib/systemData";

const P = {
  bg: "var(--color-card)",
  surface: "var(--color-surface)",
  border: "var(--color-surface-border)",
  ink: "var(--color-ink)",
  inkMuted: "var(--color-ink-muted)",
  inkFaint: "var(--color-ink-faint)",
  a: "var(--color-build)",
};

interface Props {
  system: OffGridSystem;
  onPhotoChanged: (url: string | null) => void;
  onSystemChanged?: () => void;
}

/** Derive stored file extension from a stored photo URL */
function extFromUrl(url: string | null | undefined): string {
  if (!url) return "jpg";
  const parts = url.split(".");
  const ext = parts[parts.length - 1]?.split("?")[0]?.split("#")[0] ?? "jpg";
  return ext.length <= 5 ? ext : "jpg";
}

export default function RigIdentityPhotoUploader({ system, onPhotoChanged, onSystemChanged }: Props) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { upload: uploadToStorage, remove: removeFromStorage, uploading } = usePhotoUpload("rig-photos");
  const fileRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);
  const [showGuestCta, setShowGuestCta] = useState(false);

  // Local photo URL so the UI updates immediately after upload/remove
  // without waiting for the parent to re-fetch the system record.
  const [localPhotoUrl, setLocalPhotoUrl] = useState<string | null>(system.photoUrl ?? null);
  useEffect(() => {
    setLocalPhotoUrl(system.photoUrl ?? null);
  }, [system.photoUrl]);

  const doUpload = useCallback(async (file: File) => {
    if (!user) {
      setShowGuestCta(true);
      return;
    }

    const validation = validatePhotoFile(file, 5);
    if (!validation.valid) {
      showToast(validation.error!, "error");
      return;
    }

    try {
      const userId = user.id;
      const ext = file.name.split(".").pop() ?? "jpg";
      const path = `${userId}/${system.id}/rig-cover.${ext}`;

      // Step 1: Upload to storage
      const result = await uploadToStorage(path, file, { upsert: true });
      const publicUrl = `${result.publicUrl}?t=${Date.now()}`;

      // Step 2: Persist through upsertSystemAsync — same trusted path as RigPulseHero
      await upsertSystemAsync({
        ...system,
        photoUrl: publicUrl,
        updatedAt: new Date().toISOString(),
      });

      setLocalPhotoUrl(publicUrl);
      onPhotoChanged(publicUrl);
      onSystemChanged?.();
      showToast("Photo uploaded", "success");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Upload failed";
      showToast(msg, "error");
    } finally {
      setDragOver(false);
    }
  }, [user, system, onPhotoChanged, onSystemChanged, showToast, uploadToStorage]);

  const handleRemove = useCallback(async () => {
    if (!user) return;
    const storedUrl = localPhotoUrl ?? system.photoUrl;
    const ext = extFromUrl(storedUrl);
    try {
      const userId = user.id;
      const path = `${userId}/${system.id}/rig-cover.${ext}`;

      // Remove from storage (best-effort)
      try {
        await removeFromStorage(path);
      } catch {
        // File might not exist — fine
      }

      // Persist clear through upsertSystemAsync
      await upsertSystemAsync({
        ...system,
        photoUrl: null,
        updatedAt: new Date().toISOString(),
      });

      setLocalPhotoUrl(null);
      onPhotoChanged(null);
      onSystemChanged?.();
      showToast("Photo removed", "success");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Couldn't remove photo";
      showToast(msg, "error");
    }
  }, [user, system, localPhotoUrl, onPhotoChanged, onSystemChanged, showToast, removeFromStorage]);

  return (
    <div>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) doUpload(file);
          e.currentTarget.value = "";
        }}
      />

      {showGuestCta && (
        <div className="mb-3 rounded-xl border p-4 flex items-start gap-3 animate-fade-up"
          style={{ background: "color-mix(in srgb, var(--color-learn) 6%, var(--color-surface))", borderColor: "color-mix(in srgb, var(--color-learn) 18%, var(--color-border))" }}>
          <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-learn) 12%, var(--color-surface))" }}>
            <i className="ri-camera-line text-sm" style={{ color: "var(--color-learn)" }} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold mb-0.5" style={{ color: P.ink }}>Sign up to add rig photos</p>
            <p className="text-[11px] leading-relaxed mb-2" style={{ color: P.inkMuted }}>
              Upload photos of your build to create a visual rig profile. Free accounts get full wiring diagrams and compatibility checks too.
            </p>
            <div className="flex items-center gap-2 flex-wrap">
              <a href="/auth" className="px-3 py-1.5 rounded-lg text-[11px] font-bold text-white transition-all hover:opacity-90 whitespace-nowrap"
                style={{ background: "var(--color-learn)" }}>
                Create free account
              </a>
              <button onClick={() => setShowGuestCta(false)} className="px-3 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                style={{ color: P.inkMuted, background: P.surface, border: `1px solid ${P.border}` }}>
                Maybe later
              </button>
            </div>
          </div>
        </div>
      )}

      {localPhotoUrl ? (
        <div className="rounded-xl overflow-hidden border" style={{ borderColor: P.border }}>
          <div className="aspect-[16/7] w-full overflow-hidden relative">
            <img
              src={localPhotoUrl}
              alt="Your rig"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />
            <p className="absolute bottom-3 left-3 text-xs font-bold text-white drop-shadow">Your rig photo</p>
          </div>
          {/* Always-visible controls row below the image */}
          <div className="flex items-center gap-2 px-3 py-2.5 border-t" style={{ borderColor: P.border, background: P.surface }}>
            <button
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap transition-all hover:opacity-80"
              style={{ background: `color-mix(in srgb, ${P.a} 12%, transparent)`, color: P.a, border: `1px solid color-mix(in srgb, ${P.a} 25%, transparent)` }}
            >
              {uploading ? <i className="ri-loader-4-line animate-spin text-xs" /> : <i className="ri-camera-line text-xs" />}
              Replace photo
            </button>
            <button
              onClick={handleRemove}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap transition-all hover:opacity-80"
              style={{ background: "color-mix(in srgb, var(--color-danger) 8%, transparent)", color: "var(--color-danger)", border: "1px solid color-mix(in srgb, var(--color-danger) 20%, transparent)" }}
            >
              <i className="ri-delete-bin-line text-xs" /> Remove
            </button>
            <span className="text-[10px] ml-auto" style={{ color: P.inkFaint }}>JPG, PNG, WEBP · max 5MB</span>
          </div>
        </div>
      ) : (
        <div
          className={`rounded-xl border-2 border-dashed p-6 text-center transition-all cursor-pointer ${dragOver ? "border-[var(--color-build)] bg-[var(--color-build)]/5" : ""}`}
          style={{ borderColor: dragOver ? "var(--color-build)" : P.border, background: dragOver ? "color-mix(in srgb, var(--color-build) 5%, transparent)" : P.surface }}
          onClick={() => fileRef.current?.click()}
          onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => { e.preventDefault(); setDragOver(false); const f = e.dataTransfer.files?.[0]; if (f) doUpload(f); }}
        >
          {uploading ? (
            <div className="flex flex-col items-center gap-2">
              <i className="ri-loader-4-line animate-spin text-lg" style={{ color: P.inkFaint }} />
              <p className="text-xs font-medium" style={{ color: P.inkMuted }}>Uploading...</p>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2">
              <div className="w-10 h-10 flex items-center justify-center rounded-xl" style={{ background: "color-mix(in srgb, var(--color-build) 12%, transparent)" }}>
                <i className="ri-camera-line text-lg" style={{ color: "var(--color-build)" }} />
              </div>
              <div>
                <p className="text-xs font-bold" style={{ color: P.ink }}>Add a rig photo</p>
                <p className="text-[10px] mt-0.5" style={{ color: P.inkMuted }}>
                  Click or drag &amp; drop · JPG, PNG, WEBP
                </p>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}