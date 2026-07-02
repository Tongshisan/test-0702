/**
 * useRigAvatar — Generative rig avatars from AI images
 *
 * Uses the generate-hero-image edge function to create a unique
 * AI-generated image of the user's rig type in their region.
 * Falls back to icon-based avatar if no image available.
 */

import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import { SYSTEM_TYPE_META } from "@/lib/systemData";

export interface RigAvatarData {
  imageUrl: string | null;
  isGenerating: boolean;
  isError: boolean;
  fallbackIcon: string;
  fallbackColor: string;
}

export function useRigAvatar(
  systemId: string | null,
  systemType: string | null,
  systemColor: string | null,
  locationName: string | null,
  vehicleMake: string | null,
  vehicleModel: string | null,
  vehicleYear: string | null,
  vehicleColor: string | null,
  systemName: string | null
): RigAvatarData {
  const { user } = useAuth();
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isError, setIsError] = useState(false);

  const meta = systemType ? (SYSTEM_TYPE_META[systemType] ?? SYSTEM_TYPE_META.van) : SYSTEM_TYPE_META.van;

  const generateAvatar = useCallback(async () => {
    if (!user || !systemId) return;

    // Check if we already have a hero image
    const { data: systemData } = await supabase
      .from("saved_systems")
      .select("hero_image_url")
      .eq("id", systemId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (systemData?.hero_image_url) {
      setImageUrl(systemData.hero_image_url as string);
      return;
    }

    // Generate new image via edge function
    setIsGenerating(true);
    setIsError(false);

    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;

      if (!token) {
        setIsGenerating(false);
        return;
      }

      const response = await fetch(
        `${import.meta.env.VITE_PUBLIC_SUPABASE_URL}/functions/v1/generate-hero-image`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            setupId: systemId,
            setupType: systemType,
            locationName: locationName ?? null,
            vehicleMake: vehicleMake ?? null,
            vehicleModel: vehicleModel ?? null,
            vehicleYear: vehicleYear ? parseInt(vehicleYear) : null,
            setupColour: vehicleColor ?? systemColor ?? null,
            systemName: systemName ?? null,
            forceRegenerate: false,
          }),
        }
      );

      if (response.ok) {
        const result = await response.json();
        if (result.imageUrl) {
          setImageUrl(result.imageUrl);
        }
      } else {
        setIsError(true);
      }
    } catch {
      setIsError(true);
    } finally {
      setIsGenerating(false);
    }
  }, [user, systemId, systemType, locationName, vehicleMake, vehicleModel, vehicleYear, vehicleColor, systemColor, systemName]);

  useEffect(() => {
    generateAvatar();
  }, [generateAvatar]);

  return {
    imageUrl,
    isGenerating,
    isError,
    fallbackIcon: meta.icon,
    fallbackColor: systemColor ?? meta.color,
  };
}