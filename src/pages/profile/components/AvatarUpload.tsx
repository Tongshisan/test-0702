import { useState, useRef } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";

interface AvatarUploadProps {
  currentUrl: string | null;
  displayName: string;
  tierColor: string;
  role: string;
  onUpdated: () => void;
}

export default function AvatarUpload({ currentUrl, displayName, tierColor, role, onUpdated }: AvatarUploadProps) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [uploading, setUploading] = useState(false);
  const [hovering, setHovering] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const roleIcon = role === "admin" ? "ri-shield-user-line" : role === "installer" ? "ri-briefcase-4-line" : role === "convoy" || role === "pro" ? "ri-group-line" : role === "outfitter" ? "ri-tools-line" : "ri-compass-3-line";

  const handleFile = async (file: File) => {
    if (!user) return;
    if (!file.type.startsWith("image/")) { showToast("Please select an image file", "error"); return; }
    if (file.size > 10 * 1024 * 1024) { showToast("Image must be under 10MB", "error"); return; }

    setUploading(true);
    try {
      const ext = file.name.split(".").pop() ?? "jpg";
      const path = `avatars/${user.id}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(path, file, { upsert: true, contentType: file.type });

      if (uploadError) {
        // Bucket may not exist — fall back to base64 data URL stored in profile
        const reader = new FileReader();
        reader.onload = async (e) => {
          const dataUrl = e.target?.result as string;
          const { error } = await supabase.from("profiles").update({ avatar_url: dataUrl }).eq("id", user.id);
          if (error) showToast("Failed to upload avatar", "error");
          else { showToast("Avatar updated!", "success"); onUpdated(); }
          setUploading(false);
        };
        reader.readAsDataURL(file);
        return;
      }

      const { data: urlData } = supabase.storage.from("avatars").getPublicUrl(path);
      const publicUrl = urlData.publicUrl + `?t=${Date.now()}`;

      const { error: updateError } = await supabase.from("profiles").update({ avatar_url: publicUrl }).eq("id", user.id);
      if (updateError) showToast("Failed to save avatar", "error");
      else { showToast("Avatar updated!", "success"); onUpdated(); }
    } catch {
      showToast("Upload failed — please try again", "error");
    }
    setUploading(false);
  };

  return (
    <div className="relative flex-shrink-0">
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); e.target.value = ""; }}
      />

      <button
        onClick={() => inputRef.current?.click()}
        onMouseEnter={() => setHovering(true)}
        onMouseLeave={() => setHovering(false)}
        disabled={uploading}
        className="relative w-16 h-16 rounded-2xl overflow-hidden border-2 flex items-center justify-center cursor-pointer transition-all group"
        style={{ borderColor: `${tierColor}40`, backgroundColor: "rgba(255,255,255,0.05)" }}
        title="Click to change avatar"
      >
        {currentUrl ? (
          <img src={currentUrl} alt={displayName} className="w-full h-full object-cover" loading="lazy" />
        ) : (
          <i className="ri-user-3-line text-white/30 text-2xl" />
        )}

        {/* Hover overlay */}
        <div className={`absolute inset-0 flex items-center justify-center transition-opacity ${hovering || uploading ? "opacity-100" : "opacity-0"}`}
          style={{ backgroundColor: "color-mix(in srgb, #0000.6)" }}>
          {uploading ? (
            <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
          ) : (
            <i className="ri-camera-line text-white text-lg" />
          )}
        </div>
      </button>

      {/* Role badge */}
      <div
        className="absolute -bottom-1 -right-1 w-5 h-5 flex items-center justify-center rounded-full border-2 border-[#0d0d0d]"
        style={{ backgroundColor: role === "admin" ? "var(--color-success)" : role === "installer" ? "var(--color-warning)" : role === "convoy" || role === "pro" ? "var(--color-build)" : role === "outfitter" ? "var(--color-success)" : "rgba(255,255,255,0.2)" }}
      >
        <i className={`text-[8px] text-white ${roleIcon}`} />
      </div>
    </div>
  );
}
