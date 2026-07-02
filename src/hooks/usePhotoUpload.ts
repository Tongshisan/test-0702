// ── usePhotoUpload — unified photo upload/remove hook ──
// All upload flows use this one hook. Caller handles:
//  - auth checks (pass file only when user is authenticated)
//  - file validation (type, size)
//  - path construction
//  - DB writes after upload (if any)
// The hook ONLY touches Supabase Storage.

import { useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";

export interface UploadResult {
  publicUrl: string;
  path: string;
}

export interface UploadOptions {
  upsert?: boolean;
  cacheControl?: string;
}

export function usePhotoUpload(bucket: string) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const upload = useCallback(async (
    storagePath: string,
    file: File,
    options: UploadOptions = {},
  ): Promise<UploadResult> => {
    setUploading(true);
    setError(null);
    try {
      const { error: upErr } = await supabase.storage
        .from(bucket)
        .upload(storagePath, file, {
          upsert: options.upsert ?? true,
          contentType: file.type,
          cacheControl: options.cacheControl ?? "3600",
        });

      if (upErr) throw upErr;

      const { data: urlData } = supabase.storage.from(bucket).getPublicUrl(storagePath);
      const publicUrl = urlData.publicUrl;
      return { publicUrl, path: storagePath };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Upload failed";
      setError(msg);
      throw err;
    } finally {
      setUploading(false);
    }
  }, [bucket]);

  const remove = useCallback(async (storagePath: string): Promise<void> => {
    setError(null);
    try {
      const { error: rmErr } = await supabase.storage.from(bucket).remove([storagePath]);
      if (rmErr) throw rmErr;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Remove failed";
      setError(msg);
      throw err;
    }
  }, [bucket]);

  const clearError = useCallback(() => setError(null), []);

  return { upload, remove, uploading, error, clearError };
}

// ── Shared validation helper ──
// Components can call this before upload() to give the user a clear,
// immediate error without waiting for the round-trip.

export interface ValidationResult {
  valid: boolean;
  error: string | null;
}

export function validatePhotoFile(file: File, maxSizeMB = 25): ValidationResult {
  if (!file.type.startsWith("image/")) {
    return { valid: false, error: `"${file.name}" is not an image file. Please upload a JPG, PNG, or WebP.` };
  }
  const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
  if (!allowedTypes.includes(file.type)) {
    return { valid: false, error: `${file.type} format is not supported. Please use JPG, PNG, or WebP.` };
  }
  if (file.size > maxSizeMB * 1024 * 1024) {
    const sizeMB = (file.size / (1024 * 1024)).toFixed(1);
    return { valid: false, error: `"${file.name}" is ${sizeMB}MB — max is ${maxSizeMB}MB. Please resize or compress it.` };
  }
  return { valid: true, error: null };
}