import { useState, useRef } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { usePhotoUpload, validatePhotoFile } from "@/hooks/usePhotoUpload";

interface Props {
  campsiteId: string;
  campsiteName: string;
  onUploaded: () => void;
}

const PHOTO_TYPES = [
  { key: "site_view", label: "Campsite", icon: "ri-tent-line", desc: "The actual camping spot" },
  { key: "surroundings", label: "Surroundings", icon: "ri-landscape-line", desc: "Views and landscape" },
  { key: "access_road", label: "Access Road", icon: "ri-road-map-line", desc: "Road to the campsite" },
  { key: "facilities", label: "Facilities", icon: "ri-community-line", desc: "Toilets, showers, water" },
];

export default function CampsitePhotoUpload({ campsiteId, campsiteName, onUploaded }: Props) {
  const { user } = useAuth();
  const { upload, uploading } = usePhotoUpload("campsite-photos");
  const [open, setOpen] = useState(false);
  const [photoType, setPhotoType] = useState("site_view");
  const [caption, setCaption] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const validation = validatePhotoFile(f, 25);
    if (!validation.valid) {
      setError(validation.error);
      return;
    }
    setFile(f);
    setPreview(URL.createObjectURL(f));
    setError(null);
  };

  const handleSubmit = async () => {
    if (!user || !file) return;
    setError(null);

    try {
      const fileName = `campsite-photos/${campsiteId}/${user.id}/${Date.now()}-${file.name}`;

      // Step 1: Upload to storage
      const { publicUrl } = await upload(fileName, file, { upsert: false });

      // Step 2: Create pending review row
      const { error: insertError } = await supabase.from("campsite_photos").insert({
        campsite_id: campsiteId,
        url: publicUrl,
        photo_type: photoType,
        label: PHOTO_TYPES.find((t) => t.key === photoType)?.label ?? "Photo",
        source: "community",
        caption: caption.trim() || null,
        uploaded_by: user.id,
        status: "pending",
      });

      if (insertError) throw insertError;

      setSuccess(true);
      setTimeout(() => {
        setSuccess(false);
        setOpen(false);
        setFile(null);
        setPreview(null);
        setCaption("");
        onUploaded();
      }, 1500);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    }
  };

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="flex items-center gap-2 px-3 py-2 rounded-xl text-[11px] font-semibold border cursor-pointer whitespace-nowrap transition-all"
        style={{ background: "rgba(249,115,22,0.06)", borderColor: "rgba(249,115,22,0.20)", color: "var(--color-warning)" }}
      >
        <i className="ri-camera-line text-xs" />Add your photo
      </button>
    );
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4" style={{ background: "color-mix(in srgb, #0000.4)", backdropFilter: "blur(4px)" }} onClick={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
      <div className="w-full sm:max-w-sm rounded-t-3xl sm:rounded-3xl overflow-hidden flex flex-col" style={{ background: "#faf8f4", maxHeight: "90vh" }}>
        {/* Header */}
        <div className="flex items-center gap-3 px-5 py-4 flex-shrink-0" style={{ borderBottom: "1px solid #e8e3da" }}>
          <div className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "rgba(249,115,22,0.10)" }}>
            <i className="ri-camera-line text-base" style={{ color: "var(--color-warning)" }} />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="text-sm font-black" style={{ color: "var(--color-ink)" }}>Add a photo</h3>
            <p className="text-[11px] truncate" style={{ color: "#9a9a8a" }}>{campsiteName}</p>
          </div>
          <button onClick={() => setOpen(false)} className="w-8 h-8 flex items-center justify-center rounded-full cursor-pointer" style={{ background: "#f0ece4" }}>
            <i className="ri-close-line text-sm" style={{ color: "#7a8a7c" }} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 flex flex-col gap-4">
          {success ? (
            <div className="flex flex-col items-center gap-3 py-8">
              <div className="w-14 h-14 flex items-center justify-center rounded-2xl" style={{ background: "rgba(34,197,94,0.10)" }}>
                <i className="ri-checkbox-circle-line text-2xl" style={{ color: "var(--color-success)" }} />
              </div>
              <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Photo submitted!</p>
              <p className="text-[11px]" style={{ color: "#9a9a8a" }}>Pending review. You will earn 10 community points when approved.</p>
            </div>
          ) : (
            <>
              {/* Photo type */}
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest mb-2" style={{ color: "#a0b0a4" }}>Photo type</p>
                <div className="grid grid-cols-2 gap-1.5">
                  {PHOTO_TYPES.map((t) => (
                    <button
                      key={t.key}
                      onClick={() => setPhotoType(t.key)}
                      className="flex flex-col items-start gap-1 p-2.5 rounded-xl cursor-pointer transition-all text-left"
                      style={photoType === t.key
                        ? { background: "rgba(249,115,22,0.08)", border: "1.5px solid rgba(249,115,22,0.25)" }
                        : { background: "color-mix(in srgb, #0000.02)", border: "1.5px solid color-mix(in srgb, #0000.06)" }
                      }
                    >
                      <i className={`${t.icon} text-xs`} style={{ color: photoType === t.key ? "var(--color-warning)" : "#a0b0a4" }} />
                      <span className="text-[11px] font-semibold" style={{ color: "var(--color-ink)" }}>{t.label}</span>
                      <span className="text-[9px]" style={{ color: "#9a9a8a" }}>{t.desc}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* File upload */}
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest mb-2" style={{ color: "#a0b0a4" }}>Photo</p>
                {preview ? (
                  <div className="relative rounded-xl overflow-hidden" style={{ aspectRatio: "4/3" }}>
                    <img src={preview} alt="Preview" className="w-full h-full object-cover object-top" loading="lazy" />
                    <button
                      onClick={() => { setFile(null); setPreview(null); }}
                      className="absolute top-2 right-2 w-7 h-7 flex items-center justify-center rounded-full cursor-pointer"
                      style={{ background: "color-mix(in srgb, #0000.5)" }}
                    >
                      <i className="ri-close-line text-white text-xs" />
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => inputRef.current?.click()}
                    className="w-full flex flex-col items-center justify-center gap-2 py-8 rounded-xl border-2 border-dashed cursor-pointer transition-all"
                    style={{ borderColor: "#e8e3da" }}
                  >
                    <i className="ri-camera-line text-2xl" style={{ color: "#a0b0a4" }} />
                    <span className="text-[11px] font-semibold" style={{ color: "#7a8a7c" }}>Tap to choose a photo</span>
                    <span className="text-[9px]" style={{ color: "#c0c8c2" }}>JPG, PNG, WebP · Max 25MB</span>
                  </button>
                )}
                <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={handleFileSelect} />
              </div>

              {/* Caption */}
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest mb-2" style={{ color: "#a0b0a4" }}>Caption (optional)</p>
                <textarea
                  value={caption}
                  onChange={(e) => { if (e.target.value.length <= 200) setCaption(e.target.value); }}
                  placeholder="What should others know about this photo?"
                  rows={2}
                  className="w-full px-3 py-2 rounded-xl text-sm border outline-none resize-none"
                  style={{ background: "#fff", borderColor: "#e8e3da", color: "#1c2b1e" }}
                />
                <p className="text-[10px] text-right mt-0.5" style={{ color: "#c0c8c2" }}>{caption.length}/200</p>
              </div>

              {error && (
                <div className="flex items-center gap-2 p-3 rounded-xl" style={{ background: "rgba(244,63,94,0.06)", border: "1px solid rgba(244,63,94,0.20)" }}>
                  <i className="ri-error-warning-line text-sm" style={{ color: "#f43f5e" }} />
                  <p className="text-sm" style={{ color: "#f43f5e" }}>{error}</p>
                </div>
              )}
            </>
          )}
        </div>

        {!success && (
          <div className="flex gap-2 px-5 pb-8 pt-3 flex-shrink-0" style={{ borderTop: "1px solid #e8e3da" }}>
            <button onClick={() => setOpen(false)} className="px-5 py-3 rounded-xl text-sm font-semibold cursor-pointer whitespace-nowrap" style={{ background: "#f0ece4", color: "#7a8a7c" }}>
              Cancel
            </button>
            <button
              onClick={handleSubmit}
              disabled={uploading || !file || !user}
              className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap disabled:opacity-50 transition-all"
              style={{ background: "var(--color-warning)" }}
            >
              {uploading
                ? <><i className="ri-loader-4-line animate-spin text-sm" />Uploading...</>
                : <><i className="ri-upload-cloud-line text-sm" />{user ? "Submit Photo" : "Sign in to upload"}</>
              }
            </button>
          </div>
        )}
      </div>
    </div>
  );
}