import { useState, useEffect } from "react";
import { RIG_TYPE_IMAGES } from "@/lib/rigTypeConfig";

interface WizardRigImage {
  id: string;
  region_key: string;
  season: string;
  rig_type: string;
  image_url: string;
}

/**
 * Simple hook that returns the generic rig type image URL from config.
 * The old DB/config-based region/season system has been removed in favor
 * of 7 unique, rig-type-specific images.
 */
export function useWizardRigImage(
  _regionKey: string | null,
  _season: string | null,
  rigType: string | null,
): {
  imageUrl: string;
  isLoading: boolean;
  isSeeded: boolean;
} {
  const [imageUrl, setImageUrl] = useState<string>(
    () => RIG_TYPE_IMAGES[rigType ?? "van"] ?? RIG_TYPE_IMAGES.van,
  );
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    setIsLoading(true);
    const url = RIG_TYPE_IMAGES[rigType ?? "van"] ?? RIG_TYPE_IMAGES.van;
    setImageUrl(url);
    setIsLoading(false);
  }, [rigType]);

  return { imageUrl, isLoading, isSeeded: true };
}

/**
 * Batch get all images for a region — now just returns generic RIG_TYPE_IMAGES.
 */
export function useWizardRigImagesForRegion(
  _regionKey: string | null,
  rigTypes: string[],
  _seasons: string[] = ["summer", "autumn", "winter", "spring"],
): {
  images: Record<string, WizardRigImage | null>;
  isLoading: boolean;
} {
  const [images, setImages] = useState<Record<string, WizardRigImage | null>>();

  useEffect(() => {
    const map: Record<string, WizardRigImage | null> = {};
    for (const rigType of rigTypes) {
      const url = RIG_TYPE_IMAGES[rigType] ?? RIG_TYPE_IMAGES.van;
      map[rigType] = {
        id: `config-${rigType}`,
        region_key: "global",
        season: "all",
        rig_type: rigType,
        image_url: url,
      };
    }
    setImages(map);
  }, [rigTypes.join(",")]);

  return { images, isLoading: false };
}

export function getWizardImageUrl(
  images: Record<string, WizardRigImage | null>,
  _regionKey: string,
  _season: string,
  rigType: string,
): string {
  return images[rigType]?.image_url ?? RIG_TYPE_IMAGES[rigType] ?? RIG_TYPE_IMAGES.van;
}

export function clearWizardImageCache(): void {
  // No-op — config-based images have no cache
}

/**
 * Prefetch images for a set of permutations in the background.
 */
export async function prefetchWizardImages(
  permutations: Array<{ regionKey: string; season: string; rigType: string }>,
): Promise<void> {
  for (const { rigType } of permutations) {
    const url = RIG_TYPE_IMAGES[rigType] ?? RIG_TYPE_IMAGES.van;
    const img = new Image();
    img.src = url;
  }
}

/**
 * Track image health metrics for analytics.
 */
export interface ImageHealthMetric {
  url: string;
  loadTimeMs: number;
  status: "ok" | "slow" | "error" | "timeout";
  regionKey: string;
  season: string;
  rigType: string;
}

const healthMetrics: ImageHealthMetric[] = [];

export function recordImageHealth(metric: ImageHealthMetric): void {
  healthMetrics.push(metric);
  if (healthMetrics.length > 200) healthMetrics.shift();
}

export function getImageHealthMetrics(): ImageHealthMetric[] {
  return [...healthMetrics];
}

/**
 * Check if an image URL is actually serving (HEAD request).
 */
export async function checkImageHealth(
  url: string,
  timeoutMs = 5000,
): Promise<{ ok: boolean; status: number; loadTimeMs: number; contentType?: string }> {
  const start = performance.now();
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    const response = await fetch(url, { method: "HEAD", signal: controller.signal });
    clearTimeout(timeout);
    const loadTimeMs = Math.round(performance.now() - start);
    return {
      ok: response.ok,
      status: response.status,
      loadTimeMs,
      contentType: response.headers.get("content-type") ?? undefined,
    };
  } catch {
    return { ok: false, status: 0, loadTimeMs: Math.round(performance.now() - start) };
  }
}