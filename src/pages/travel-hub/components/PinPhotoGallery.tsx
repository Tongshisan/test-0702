import { useState, useEffect, useRef } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { PhotoLimitGate } from "./AdventurePremiumGate";

interface PinPhoto {
  id: string;
  photo_url: string;
  caption: string | null;
  sort_order: number;
}

interface Props {
  pinId: string;
  coverPhoto?: string | null;
  isOwner: boolean;
}

export default function PinPhotoGallery({ pinId, coverPhoto, isOwner }: Props) {
  const { user } = useAuth();
  const [photos, setPhotos] = useState<PinPhoto[]>([]);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    supabase
      .from("pin_photos")
      .select("*")
      .eq("pin_id", pinId)
      .order("sort_order", { ascending: true })
      .then(({ data }) => setPhotos((data as PinPhoto[]) ?? []));
  }, [pinId]);

  // Combine cover photo + gallery photos
  const allPhotos = [
    ...(coverPhoto ? [{ id: "cover", photo_url: coverPhoto, caption: null, sort_order: -1 }] : []),
    ...photos,
  ];

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    if (file.size > 5 * 1024 * 1024) return;
    setUploading(true);
    const ext = file.name.split(".").pop() || "jpg";
    const path = `adventure-pins/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
    const { error: upErr } = await supabase.storage.from("adventure-photos").upload(path, file);
    if (!upErr) {
      const { data } = supabase.storage.from("adventure-photos").getPublicUrl(path);
      await supabase.from("pin_photos").insert({
        pin_id: pinId,
        user_id: user.id,
        photo_url: data.publicUrl,
        sort_order: photos.length,
      });
      const { data: updated } = await supabase.from("pin_photos").select("*").eq("pin_id", pinId).order("sort_order");
      setPhotos((updated as PinPhoto[]) ?? []);
    }
    setUploading(false);
  }

  if (allPhotos.length === 0 && !isOwner) return null;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: "var(--color-ink-faint)" }}>
          Photos {allPhotos.length > 0 && `· ${allPhotos.length}`}
        </p>
        {isOwner && (
          <PhotoLimitGate currentPhotoCount={allPhotos.length}>
            <button
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
              className="flex items-center gap-1 text-[10px] font-semibold cursor-pointer whitespace-nowrap"
              style={{ color: "var(--color-connect)" }}
            >
              <div className="w-4 h-4 flex items-center justify-center">
                <i className={uploading ? "ri-loader-4-line animate-spin text-xs" : "ri-add-line text-xs"} />
              </div>
              {uploading ? "Uploading..." : "Add Photo"}
            </button>
          </PhotoLimitGate>
        )}
      </div>

      {allPhotos.length > 0 ? (
        <div className="grid grid-cols-3 gap-1.5">
          {allPhotos.map((p, i) => (
            <button
              key={p.id}
              onClick={() => setLightboxIdx(i)}
              className="relative rounded-lg overflow-hidden cursor-pointer"
              style={{ paddingBottom: "100%" }}
            >
              <img
                src={p.photo_url}
                alt={p.caption ?? ""}
                className="absolute inset-0 w-full h-full object-cover object-top"
              />
            </button>
          ))}
        </div>
      ) : (
        isOwner && (
          <PhotoLimitGate currentPhotoCount={allPhotos.length}>
            <button
              onClick={() => fileRef.current?.click()}
              className="flex flex-col items-center justify-center gap-1.5 p-4 rounded-xl border-2 border-dashed cursor-pointer"
              style={{ borderColor: "var(--color-surface-border)" }}
            >
              <div className="w-8 h-8 flex items-center justify-center">
                <i className="ri-image-add-line text-xl" style={{ color: "var(--color-ink-faint)" }} />
              </div>
              <p className="text-xs" style={{ color: "var(--color-ink-faint)" }}>Add photos to this pin</p>
            </button>
          </PhotoLimitGate>
        )
      )}

      <input ref={fileRef} type="file" accept="image/*" onChange={handleUpload} className="hidden" />

      {/* Lightbox */}
      {lightboxIdx !== null && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center"
          style={{ background: "rgba(0,0,0,0.92)" }}
          onClick={() => setLightboxIdx(null)}
        >
          <button
            className="absolute top-4 right-4 w-10 h-10 flex items-center justify-center rounded-full cursor-pointer"
            style={{ background: "rgba(255,255,255,0.15)" }}
            onClick={() => setLightboxIdx(null)}
          >
            <i className="ri-close-line text-white text-lg" />
          </button>
          {lightboxIdx > 0 && (
            <button
              className="absolute left-4 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center rounded-full cursor-pointer"
              style={{ background: "rgba(255,255,255,0.15)" }}
              onClick={(e) => { e.stopPropagation(); setLightboxIdx((i) => Math.max(0, (i ?? 1) - 1)); }}
            >
              <i className="ri-arrow-left-line text-white text-lg" />
            </button>
          )}
          {lightboxIdx < allPhotos.length - 1 && (
            <button
              className="absolute right-4 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center rounded-full cursor-pointer"
              style={{ background: "rgba(255,255,255,0.15)" }}
              onClick={(e) => { e.stopPropagation(); setLightboxIdx((i) => Math.min(allPhotos.length - 1, (i ?? 0) + 1)); }}
            >
              <i className="ri-arrow-right-line text-white text-lg" />
            </button>
          )}
          <img
            src={allPhotos[lightboxIdx].photo_url}
            alt=""
            className="max-w-[90vw] max-h-[85vh] object-contain rounded-xl"
            onClick={(e) => e.stopPropagation()}
          />
          {allPhotos[lightboxIdx].caption && (
            <p className="absolute bottom-6 left-1/2 -translate-x-1/2 text-sm text-white px-4 py-2 rounded-xl" style={{ background: "rgba(0,0,0,0.6)" }}>
              {allPhotos[lightboxIdx].caption}
            </p>
          )}
          <p className="absolute bottom-4 right-4 text-xs text-white opacity-60">
            {lightboxIdx + 1} / {allPhotos.length}
          </p>
        </div>
      )}
    </div>
  );
}