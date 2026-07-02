/**
 * CommunityProductPhotoModal
 *
 * Allows authenticated users to contribute a photo for an existing product.
 * Uploads to product-images via usePhotoUpload, then creates a pending
 * product_photo_contributions row for admin review.
 */

import { useState, useRef, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { useIsMobile } from "@/hooks/useMediaQuery";
import { usePhotoUpload, validatePhotoFile } from "@/hooks/usePhotoUpload";

interface ProductInfo {
  id: string;
  brand: string;
  model_name: string;
  currentImageUrl?: string | null;
}

interface Props {
  product: ProductInfo;
  isOpen: boolean;
  onClose: () => void;
}

export default function CommunityProductPhotoModal({ product, isOpen, onClose }: Props) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const isMobile = useIsMobile();
  const { upload, uploading } = usePhotoUpload("product-images");

  const fileRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [caption, setCaption] = useState("");
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const validation = validatePhotoFile(f, 10);
    if (!validation.valid) {
      setError(validation.error);
      return;
    }
    setFile(f);
    setPreview(URL.createObjectURL(f));
    setError(null);
  };

  const handleSubmit = async () => {
    if (!user) {
      showToast("Sign in to contribute photos", "error");
      return;
    }
    if (!file) {
      showToast("Select a photo first", "error");
      return;
    }

    setError(null);

    try {
      const ext = file.name.split(".").pop() ?? "jpg";
      const path = `community/${product.id}/${user.id}/${Date.now()}.${ext}`;

      // Step 1: Upload to storage
      const { publicUrl } = await upload(path, file, { upsert: false });

      // Step 2: Create pending review row
      const { error: insertError } = await supabase.from("product_photo_contributions").insert({
        product_id: product.id,
        photo_url: publicUrl,
        status: "pending",
        uploaded_by: user.id,
        reviewer_notes: caption.trim() || null,
      });

      if (insertError) throw insertError;

      setSuccess(true);
      setTimeout(() => {
        setSuccess(false);
        setFile(null);
        setPreview(null);
        setCaption("");
        onClose();
      }, 1800);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    }
  };

  const handleRemoveFile = () => {
    setFile(null);
    setPreview(null);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[200]" style={{ background: "rgba(0,0,0,0.4)", backdropFilter: "blur(4px)" }} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div
        className={`fixed z-[200] flex flex-col overflow-hidden transition-transform duration-300 ease-out ${
          isMobile ? "bottom-0 left-0 right-0 max-h-[90vh] rounded-t-3xl" : "top-0 right-0 h-full w-full max-w-sm"
        }`}
        style={{ background: "#faf8f4" }}
      >
        {isMobile && (
          <div className="flex justify-center pt-3 pb-1 cursor-grab active:cursor-grabbing flex-shrink-0">
            <div className="w-10 h-1 rounded-full" style={{ background: "#e8e3da" }} />
          </div>
        )}
        {/* Header */}
        <div className="flex items-center gap-3 px-5 py-4 flex-shrink-0" style={{ borderBottom: "1px solid #e8e3da" }}>
          <div className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "rgba(249,115,22,0.10)" }}>
            <i className="ri-camera-line text-base" style={{ color: "var(--color-warning)" }} />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="text-sm font-black" style={{ color: "#1c2b1e" }}>Contribute a photo</h3>
            <p className="text-[11px] truncate" style={{ color: "#9a9a8a" }}>{product.brand} {product.model_name}</p>
          </div>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-full cursor-pointer" style={{ background: "#f0ece4" }}>
            <i className="ri-close-line text-sm" style={{ color: "#7a8a7c" }} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 flex flex-col gap-4">
          {success ? (
            <div className="flex flex-col items-center gap-3 py-8">
              <div className="w-14 h-14 flex items-center justify-center rounded-2xl" style={{ background: "rgba(34,197,94,0.10)" }}>
                <i className="ri-checkbox-circle-line text-2xl" style={{ color: "var(--color-success)" }} />
              </div>
              <p className="text-sm font-bold" style={{ color: "#1c2b1e" }}>Photo submitted!</p>
              <p className="text-[11px] text-center" style={{ color: "#9a9a8a" }}>
                Pending review. You&apos;ll earn community points when approved.
              </p>
            </div>
          ) : (
            <>
              {/* Current product image preview */}
              {product.currentImageUrl && (
                <div>
                  <p className="text-[10px] font-black uppercase tracking-widest mb-2" style={{ color: "#a0b0a4" }}>Current photo</p>
                  <div className="rounded-xl overflow-hidden border" style={{ borderColor: "#e8e3da", aspectRatio: "4/3" }}>
                    <img src={product.currentImageUrl} alt="Current product" className="w-full h-full object-contain bg-white" loading="lazy" />
                  </div>
                </div>
              )}

              {/* File upload */}
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest mb-2" style={{ color: "#a0b0a4" }}>Your photo</p>
                {preview ? (
                  <div className="relative rounded-xl overflow-hidden" style={{ aspectRatio: "4/3" }}>
                    <img src={preview} alt="Preview" className="w-full h-full object-cover object-top" loading="lazy" />
                    <button
                      onClick={handleRemoveFile}
                      className="absolute top-2 right-2 w-7 h-7 flex items-center justify-center rounded-full cursor-pointer"
                      style={{ background: "rgba(0,0,0,0.5)" }}
                    >
                      <i className="ri-close-line text-white text-xs" />
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => fileRef.current?.click()}
                    className="w-full flex flex-col items-center justify-center gap-2 py-8 rounded-xl border-2 border-dashed cursor-pointer transition-all"
                    style={{ borderColor: "#e8e3da" }}
                  >
                    <i className="ri-camera-line text-2xl" style={{ color: "#a0b0a4" }} />
                    <span className="text-[11px] font-semibold" style={{ color: "#7a8a7c" }}>Tap to choose a photo</span>
                    <span className="text-[9px]" style={{ color: "#c0c8c2" }}>JPG, PNG, WebP · Max 10MB</span>
                  </button>
                )}
                <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleFileSelect} />
              </div>

              {/* Caption */}
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest mb-2" style={{ color: "#a0b0a4" }}>Why this photo? (optional)</p>
                <textarea
                  value={caption}
                  onChange={(e) => { if (e.target.value.length <= 200) setCaption(e.target.value); }}
                  placeholder="e.g. This is the front panel of my unit."
                  rows={2}
                  className="w-full px-3 py-2 rounded-xl text-sm border outline-none resize-none"
                  style={{ background: "#fff", borderColor: "#e8e3da", color: "#1c2b1e" }}
                />
                <p className="text-[10px] text-right mt-0.5" style={{ color: "#c0c8c2" }}>{caption.length}/200</p>
              </div>

              {/* Sign-in prompt */}
              {!user && (
                <div className="flex items-start gap-2 p-3 rounded-xl" style={{ background: "rgba(249,115,22,0.06)", border: "1px solid rgba(249,115,22,0.20)" }}>
                  <i className="ri-information-line text-sm mt-0.5" style={{ color: "var(--color-warning)" }} />
                  <p className="text-[11px]" style={{ color: "#7a8a7c" }}>
                    Sign in to contribute photos and earn community points.
                  </p>
                </div>
              )}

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
            <button onClick={onClose} className="px-5 py-3 rounded-xl text-sm font-semibold cursor-pointer whitespace-nowrap" style={{ background: "#f0ece4", color: "#7a8a7c" }}>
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