import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

export type DisplayDensity = "comfortable" | "compact";

const ROOT_CLASS = "density-compact";
const STORAGE_KEY = "offgrid_display_density";

function applyDensity(density: DisplayDensity) {
  const root = document.documentElement;
  if (density === "compact") {
    root.classList.add(ROOT_CLASS);
  } else {
    root.classList.remove(ROOT_CLASS);
  }
}

export function useDisplayDensity() {
  const { user } = useAuth();
  const [density, setDensity] = useState<DisplayDensity>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored === "compact" || stored === "comfortable") return stored;
    } catch { /* ignore */ }
    return "comfortable";
  });
  const [saving, setSaving] = useState(false);

  // Apply on mount
  useEffect(() => {
    applyDensity(density);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const loadFromDb = useCallback(async () => {
    if (!user) return;
    const { data } = await supabase
      .from("user_preferences")
      .select("display_density")
      .eq("user_id", user.id)
      .maybeSingle();
    if (data?.display_density && (data.display_density === "compact" || data.display_density === "comfortable")) {
      setDensity(data.display_density as DisplayDensity);
      applyDensity(data.display_density as DisplayDensity);
      localStorage.setItem(STORAGE_KEY, data.display_density);
    }
  }, [user]);

  useEffect(() => {
    if (user) loadFromDb();
  }, [user, loadFromDb]);

  const setDensityValue = useCallback(async (value: DisplayDensity) => {
    setDensity(value);
    applyDensity(value);
    setSaving(true);
    localStorage.setItem(STORAGE_KEY, value);

    if (user) {
      await supabase
        .from("user_preferences")
        .upsert({ user_id: user.id, display_density: value }, { onConflict: "user_id" });
    }
    setSaving(false);
  }, [user]);

  return { density, setDensity: setDensityValue, saving };
}