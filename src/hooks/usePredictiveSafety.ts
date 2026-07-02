import { useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

export function usePredictiveSafety() {
  const { user } = useAuth();

  useEffect(() => {
    if (!user) return;

    // Run prediction check once per session (not on every render)
    const hasChecked = sessionStorage.getItem(`predictive_safety_${user.id}`);
    if (hasChecked) return;

    const checkSafety = async () => {
      try {
        await fetch(
          `${import.meta.env.VITE_PUBLIC_SUPABASE_URL}/functions/v1/predictive-safety`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ user_id: user.id }),
          }
        );
        sessionStorage.setItem(`predictive_safety_${user.id}`, "checked");
      } catch {
        // Silent
      }
    };

    // Delay slightly so it doesn't block initial load
    const timer = setTimeout(checkSafety, 5000);
    return () => clearTimeout(timer);
  }, [user]);
}