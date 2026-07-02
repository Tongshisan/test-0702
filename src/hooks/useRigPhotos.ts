import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";

export interface RigPhoto {
  id: string;
  system_id: string;
  slot_id: string;
  public_url: string;
  file_name: string | null;
  photo_context: string | null;
  component_tags: string[] | null;
  created_at: string;
}

const STORAGE_BUCKET = "build_photos";

export function useRigPhotos(systemId: string | null) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [photos, setPhotos] = useState<RigPhoto[]>([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!systemId || !user) {
      setPhotos([]);
      return;
    }
    setLoading(true);
    setUploadError(null);
    try {
      const { data, error } = await supabase
        .from("build_photos")
        .select("id, system_id, slot_id, public_url, file_name, photo_context, component_tags, created_at")
        .eq("system_id", systemId)
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (error) throw error;
      setPhotos((data as RigPhoto[]) ?? []);
    } catch (e) {
      setPhotos([]);
      setUploadError("Could not load photos.");
    } finally {
      setLoading(false);
    }
  }, [systemId, user]);

  useEffect(() => { load(); }, [load]);

  const upload = useCallback(async (file: File, context?: string, tags?: string[]) => {
    if (!systemId || !user) {
      showToast("Sign in to upload photos", "error");
      return null;
    }
    if (file.size > 25 * 1024 * 1024) {
      showToast("Photo too large — max 25MB", "error");
      return null;
    }
    setUploading(true);
    setUploadError(null);
    try {
      const ext = file.name.split(".").pop() ?? "jpg";
      const fileName = `${user.id}/${systemId}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from(STORAGE_BUCKET)
        .upload(fileName, file, { contentType: file.type });

      if (uploadError) {
        console.error("Photo upload error:", uploadError);
        showToast("Upload failed — " + uploadError.message, "error");
        throw uploadError;
      }

      const { data: urlData } = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(fileName);
      const publicUrl = urlData.publicUrl;

      const { data, error } = await supabase
        .from("build_photos")
        .insert({
          id: `photo-${systemId}-${Date.now()}-${Math.random().toString(36).slice(2)}`,
          user_id: user.id,
          system_id: systemId,
          slot_id: `manual-${Date.now()}`,
          storage_url: fileName,
          public_url: publicUrl,
          file_name: file.name,
          file_size: file.size,
          photo_context: context ?? null,
          component_tags: tags ?? null,
          created_at: new Date().toISOString(),
        })
        .select()
        .single();

      if (error) {
        console.error("Photo DB error:", error);
        showToast("Photo saved to storage but not recorded in database", "error");
        throw error;
      }

      setPhotos((prev) => [data as RigPhoto, ...prev]);
      showToast("Photo uploaded", "success");
      return data as RigPhoto;
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Upload failed";
      setUploadError(msg);
      return null;
    } finally {
      setUploading(false);
    }
  }, [systemId, user, showToast]);

  const remove = useCallback(async (photoId: string) => {
    if (!user) return;
    try {
      const { error } = await supabase.from("build_photos").delete().eq("id", photoId).eq("user_id", user.id);
      if (error) throw error;
      setPhotos((prev) => prev.filter((p) => p.id !== photoId));
      showToast("Photo deleted", "success");
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Could not delete photo";
      showToast(msg, "error");
    }
  }, [user, showToast]);

  return { photos, loading, uploading, uploadError, upload, remove, refresh: load };
}