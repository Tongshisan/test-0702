import { useState, useRef, useCallback } from "react";
import { useRigPhotos } from "@/hooks/useRigPhotos";
import { getTransformedUrl } from "@/lib/buildPhotos";

const CONTEXT_OPTIONS = [
  { id: "before", label: "Before", icon: "ri-camera-line" },
  { id: "during", label: "During", icon: "ri-hammer-line" },
  { id: "after", label: "After", icon: "ri-checkbox-circle-line" },
  { id: "diagram", label: "Diagram", icon: "ri-flow-chart" },
  { id: "receipt", label: "Receipt", icon: "ri-bill-line" },
  { id: "problem", label: "Problem", icon: "ri-error-warning-line" },
];

export default function RigPhotoGallery({ systemId }: { systemId: string }) {
  const { photos, loading, uploading, uploadError, upload, remove } = useRigPhotos(systemId);
  const [selectedContext, setSelectedContext] = useState<string>("during");
  const [lightbox, setLightbox] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = useCallback(async (files: FileList | null) => {
    if (!files) return;
    for (const file of Array.from(files)) {
      if (!file.type.startsWith("image/")) continue;
      await upload(file, selectedContext);
    }
  }, [upload, selectedContext]);

  const filteredPhotos = photos; // could add filtering by context later

  return (
    <div className="flex flex-col gap-4">
      {/* Upload area */}
      <div
        className={`rounded-2xl border-2 border-dashed p-6 text-center transition-all ${dragOver ? "border-[var(--color-learn)] bg-[var(--color-learn)]/5" : ""}`}
        style={{ borderColor: dragOver ? "var(--color-learn)" : "#e0dbd0", background: dragOver ? "color-mix(in srgb, var(--color-learn) 5%, transparent)" : "#fff" }}
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => { e.preventDefault(); setDragOver(false); handleFileSelect(e.dataTransfer.files); }}
      >
        <div className="flex items-center justify-center gap-2 mb-3 flex-wrap">
          {CONTEXT_OPTIONS.map((ctx) => (
            <button
              key={ctx.id}
              onClick={() => setSelectedContext(ctx.id)}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-semibold cursor-pointer transition-all whitespace-nowrap"
              style={selectedContext === ctx.id
                ? { background: "var(--color-learn)", color: "#fff" }
                : { background: "#f0ece4", color: "#6b7c6e" }
              }
            >
              <i className={`${ctx.icon} text-[9px]`} />{ctx.label}
            </button>
          ))}
        </div>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => handleFileSelect(e.target.files)}
        />
        <button
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
          className="flex items-center gap-2 mx-auto px-5 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer disabled:opacity-50 whitespace-nowrap"
          style={{ background: "var(--color-learn)" }}
        >
          {uploading ? (
            <><i className="ri-loader-4-line animate-spin text-xs" />Uploading...</>
          ) : (
            <><i className="ri-upload-cloud-2-line" />Upload Photos</>
          )}
        </button>
        <p className="text-[10px] mt-2" style={{ color: "#a0a89e" }}>
          Drag & drop or click to upload · JPG, PNG, WEBP · Max 25MB
        </p>
        {uploadError && (
          <div className="flex items-center gap-2 mt-3 px-3 py-2 rounded-lg text-[10px]" style={{ background: "color-mix(in srgb, var(--color-danger) 8%, transparent)", color: "var(--color-danger)", border: "1px solid color-mix(in srgb, var(--color-danger) 20%, transparent)" }}>
            <i className="ri-error-warning-line" />{uploadError}
          </div>
        )}
      </div>

      {/* Gallery grid */}
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <i className="ri-loader-4-line text-2xl animate-spin" style={{ color: "var(--color-learn)" }} />
        </div>
      ) : filteredPhotos.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 text-center rounded-2xl" style={{ border: "1px dashed #e0dbd0" }}>
          <i className="ri-image-line text-3xl mb-2" style={{ color: "#c0c8c2" }} />
          <p className="text-sm font-bold" style={{ color: "#1c2b1e" }}>No photos yet</p>
          <p className="text-xs" style={{ color: "#9a9a8a" }}>Upload photos to document your rig progress</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {filteredPhotos.map((photo) => (
            <div
              key={photo.id}
              className="relative group rounded-xl overflow-hidden border cursor-pointer"
              style={{ borderColor: "#e8e3da", aspectRatio: "4/3" }}
              onClick={() => setLightbox(photo.public_url)}
            >
              <img
                src={getTransformedUrl(photo.public_url, 400)}
                alt={photo.file_name ?? "Rig photo"}
                className="w-full h-full object-cover"
                loading="lazy"
              />
              {/* Overlay on hover */}
              <div className="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition-all flex flex-col justify-end p-2">
                <div className="opacity-0 group-hover:opacity-100 transition-opacity">
                  {photo.photo_context && (
                    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-md bg-white/80 text-[#1c2b1e] mb-1 inline-block">
                      {CONTEXT_OPTIONS.find((c) => c.id === photo.photo_context)?.label ?? photo.photo_context}
                    </span>
                  )}
                  <div className="flex items-center justify-between">
                    <span className="text-[9px] text-white/80">
                      {new Date(photo.created_at).toLocaleDateString("en", { day: "numeric", month: "short" })}
                    </span>
                    <button
                      onClick={(e) => { e.stopPropagation(); remove(photo.id); }}
                      className="w-6 h-6 flex items-center justify-center rounded-lg bg-white/80 cursor-pointer"
                    >
                      <i className="ri-delete-bin-line text-[10px] text-[var(--color-danger)]" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Lightbox */}
      {lightbox && (
        <div
          className="fixed inset-0 z-[300] flex items-center justify-center bg-black/80 p-4"
          onClick={() => setLightbox(null)}
        >
          <img
            src={lightbox}
            alt="Full size"
            className="max-w-full max-h-[90vh] rounded-xl object-contain"
            onClick={(e) => e.stopPropagation()}
          />
          <button
            onClick={() => setLightbox(null)}
            className="absolute top-4 right-4 w-10 h-10 flex items-center justify-center rounded-full bg-white/10 text-white cursor-pointer"
          >
            <i className="ri-close-line text-lg" />
          </button>
        </div>
      )}
    </div>
  );
}