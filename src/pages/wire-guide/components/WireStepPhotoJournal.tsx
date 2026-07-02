// ── Wire Step Photo Journal — Attach photos to each wiring step ────────────
// Per-step photo gallery with upload, lightbox, and auto-logging to build journal.
// Photos are stored in build_photos table with step context for wire guide display.

import { useState, useRef, useCallback, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { supabase } from "@/lib/supabase";
import { uploadBuildPhoto, type BuildPhoto } from "@/lib/buildPhotos";

interface Props {
  stepId: string;
  stepLabel: string;
  systemId: string;
  phase: string;
}

function getStepPhotoKey(stepId: string): string {
  return `wireguide_photo_${stepId}`;
}

export default function WireStepPhotoJournal({ stepId, stepLabel, systemId, phase }: Props) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [photos, setPhotos] = useState<BuildPhoto[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Load photos for this step
  useEffect(() => {
    if (!user || !systemId) { setLoading(false); return; }
    
    const load = async () => {
      try {
        const { data } = await supabase
          .from("build_photos")
          .select("*")
          .eq("user_id", user.id)
          .eq("system_id", systemId)
          .eq("photo_context", getStepPhotoKey(stepId))
          .order("created_at", { ascending: true });
        
        if (data) {
          setPhotos(data.map((r) => ({
            id: r.id as string,
            systemId: r.system_id as string,
            slotId: r.slot_id as string,
            storageUrl: r.storage_url as string,
            publicUrl: r.public_url as string,
            createdAt: r.created_at as string,
            photo_context: r.photo_context as string,
            photo_source: r.photo_source as string,
          })));
        }
      } catch {
        // ignore
      } finally {
        setLoading(false);
      }
    };
    
    load();
  }, [user, systemId, stepId]);

  const handleFileSelect = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user || !systemId) return;
    
    setUploading(true);
    try {
      const slotId = `${stepId}-${Date.now()}`;
      const photo = await uploadBuildPhoto(
        systemId,
        slotId,
        file,
        undefined,
        undefined,
        undefined,
        {
          photo_context: getStepPhotoKey(stepId),
          component_tags: [phase, stepId],
          photo_source: "wire-guide-step",
        }
      );
      
      if (photo) {
        setPhotos((prev) => [...prev, photo]);
        showToast("Photo added to step", "success");
      }
    } catch {
      showToast("Upload failed", "error");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }, [user, systemId, stepId, phase, showToast]);

  const handleDelete = useCallback(async (photoId: string) => {
    try {
      await supabase.from("build_photos").delete().eq("id", photoId);
      setPhotos((prev) => prev.filter((p) => p.id !== photoId));
      showToast("Photo removed", "success");
    } catch {
      showToast("Failed to remove", "error");
    }
  }, [showToast]);

  const openLightbox = useCallback((index: number) => {
    setLightboxIndex(index);
  }, []);

  const closeLightbox = useCallback(() => {
    setLightboxIndex(null);
  }, []);

  if (!user) {
    return (
      <div className="rounded-xl border p-3 flex items-center gap-2" style={{ background: "var(--color-surface-alt)", borderColor: "var(--color-surface-border)" }}>
        <i className="ri-lock-line text-xs" style={{ color: "var(--color-ink-faint)" }} />
        <p className="text-[11px]" style={{ color: "var(--color-ink-faint)" }}>
          Sign in to add step photos
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Photo gallery */}
      {photos.length > 0 && (
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
          {photos.map((photo, idx) => (
            <div
              key={photo.id}
              className="relative rounded-lg overflow-hidden group cursor-pointer"
              style={{ aspectRatio: "1" }}
              onClick={() => openLightbox(idx)}
            >
              <img
                src={photo.publicUrl}
                alt={`${stepLabel} photo ${idx + 1}`}
                className="w-full h-full object-cover object-top"
              />
              <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-all flex items-center justify-center opacity-0 group-hover:opacity-100">
                <i className="ri-zoom-in-line text-white text-lg" />
              </div>
              {/* Delete button */}
              <button
                onClick={(e) => { e.stopPropagation(); handleDelete(photo.id); }}
                className="absolute top-1 right-1 w-6 h-6 flex items-center justify-center rounded-full bg-black/50 text-white text-xs opacity-0 group-hover:opacity-100 transition-all cursor-pointer"
              >
                <i className="ri-close-line" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Upload button */}
      <div className="flex items-center gap-2">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileSelect}
          className="hidden"
        />
        <button
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
          className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-[11px] font-bold cursor-pointer whitespace-nowrap border transition-all"
          style={{
            borderColor: "var(--color-surface-border)",
            color: "var(--color-ink-muted)",
            background: "var(--color-surface-alt)",
          }}
        >
          {uploading ? (
            <i className="ri-loader-4-line animate-spin" />
          ) : (
            <i className="ri-camera-line" />
          )}
          {uploading ? "Uploading..." : photos.length > 0 ? "Add Photo" : "Add Step Photo"}
        </button>
        {photos.length === 0 && (
          <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
            Document this step with before/during/after photos
          </span>
        )}
      </div>

      {/* Loading */}
      {loading && (
        <div className="flex items-center gap-2">
          <i className="ri-loader-4-line animate-spin text-xs" style={{ color: "var(--color-ink-faint)" }} />
          <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>Loading photos...</span>
        </div>
      )}

      {/* Lightbox */}
      {lightboxIndex !== null && (
        <div
          className="fixed inset-0 z-[500] flex items-center justify-center p-4"
          style={{ background: "color-mix(in srgb, #0000.85)", backdropFilter: "blur(4px)" }}
          onClick={closeLightbox}
        >
          <button
            onClick={closeLightbox}
            className="absolute top-4 right-4 w-10 h-10 flex items-center justify-center rounded-full bg-white/10 text-white cursor-pointer"
          >
            <i className="ri-close-line text-lg" />
          </button>
          {lightboxIndex > 0 && (
            <button
              onClick={(e) => { e.stopPropagation(); setLightboxIndex(lightboxIndex - 1); }}
              className="absolute left-4 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center rounded-full bg-white/10 text-white cursor-pointer"
            >
              <i className="ri-arrow-left-line text-lg" />
            </button>
          )}
          {lightboxIndex < photos.length - 1 && (
            <button
              onClick={(e) => { e.stopPropagation(); setLightboxIndex(lightboxIndex + 1); }}
              className="absolute right-4 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center rounded-full bg-white/10 text-white cursor-pointer"
            >
              <i className="ri-arrow-right-line text-lg" />
            </button>
          )}
          <img
            src={photos[lightboxIndex].publicUrl}
            alt={`${stepLabel} photo ${lightboxIndex + 1}`}
            className="max-w-full max-h-[80vh] rounded-lg object-contain"
            onClick={(e) => e.stopPropagation()}
          />
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 text-white text-xs">
            {lightboxIndex + 1} / {photos.length}
          </div>
        </div>
      )}
    </div>
  );
}