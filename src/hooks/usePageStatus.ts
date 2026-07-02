import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

export type PageStatus = "live" | "in_review" | "in_progress" | "coming_soon" | "maintenance";

interface PageStatusResult {
  status: PageStatus;
  label: string;
  maintenanceMessage: string | null;
  loading: boolean;
  /** Admins always bypass gates and see the real page */
  isGated: boolean;
}

// Module-level cache so we don't re-fetch on every render
const statusCache: Record<string, { status: PageStatus; label: string; maintenanceMessage: string | null; fetchedAt: number }> = {};
const CACHE_TTL_MS = 60_000; // 1 minute

export function usePageStatus(featureId: string): PageStatusResult {
  const { profile } = useAuth();
  const isAdmin = profile?.role === "admin";

  const [result, setResult] = useState<PageStatusResult>({
    status: "live",
    label: "",
    maintenanceMessage: null,
    loading: true,
    isGated: false,
  });

  useEffect(() => {
    let cancelled = false;

    async function fetch() {
      // Check cache first
      const cached = statusCache[featureId];
      if (cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
        if (!cancelled) {
          const gated = !isAdmin && (cached.status === "coming_soon" || cached.status === "maintenance" || cached.status === "in_progress");
          setResult({ status: cached.status, label: cached.label, maintenanceMessage: cached.maintenanceMessage, loading: false, isGated: gated });
        }
        return;
      }

      try {
        const { data } = await supabase
          .from("feature_status")
          .select("status, label, maintenance_message")
          .eq("id", featureId)
          .maybeSingle();

        if (cancelled) return;

        const status = (data?.status as PageStatus) ?? "live";
        const label = data?.label ?? "";
        const maintenanceMessage = data?.maintenance_message ?? null;

        statusCache[featureId] = { status, label, maintenanceMessage, fetchedAt: Date.now() };

        const gated = !isAdmin && (status === "coming_soon" || status === "maintenance" || status === "in_progress");
        setResult({ status, label, maintenanceMessage, loading: false, isGated: gated });
      } catch {
        // On error, default to live so we never accidentally block a page
        if (!cancelled) setResult({ status: "live", label: "", maintenanceMessage: null, loading: false, isGated: false });
      }
    }

    fetch();
    return () => { cancelled = true; };
  }, [featureId, isAdmin]);

  return result;
}

/** Invalidate the cache for a feature — call after admin changes status */
export function invalidatePageStatusCache(featureId: string) {
  delete statusCache[featureId];
}
