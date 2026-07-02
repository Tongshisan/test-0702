/**
 * useResourceCounts — Count user's actual resources for TIER_LIMITS enforcement
 *
 * Returns live counts of systems (rigs), trips, locations, community questions,
 * Watt questions, and marketplace listings. Used with useResourceLimit to show
 * "you have X of Y" banners and block creation when at limit.
 */

import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import { loadAllSystemsAsync } from "@/lib/systemData";
import { loadAllLoadProfiles } from "@/pages/rig-hub/loads/data";

export interface ResourceCounts {
  systems: number;
  trips: number;
  locations: number;
  questionsThisMonth: number;
  wattQuestionsThisMonth: number;
  marketplaceListings: number;
  loading: boolean;
}

const MONTH_START = () => {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), 1).toISOString();
};

export function useResourceCounts(): ResourceCounts {
  const { user } = useAuth();
  const [counts, setCounts] = useState<ResourceCounts>({
    systems: 0,
    trips: 0,
    locations: 0,
    questionsThisMonth: 0,
    wattQuestionsThisMonth: 0,
    marketplaceListings: 0,
    loading: true,
  });

  const refresh = useCallback(async () => {
    if (!user) {
      // Guest: count from localStorage only
      try {
        const systems = await loadAllSystemsAsync().catch(() => []);
        const profiles = loadAllLoadProfiles();
        setCounts({
          systems: systems.length,
          trips: profiles.length,
          locations: profiles.length, // load profiles ≈ locations for guests
          questionsThisMonth: 0,
          wattQuestionsThisMonth: 0,
          marketplaceListings: 0,
          loading: false,
        });
      } catch {
        setCounts((p) => ({ ...p, loading: false }));
      }
      return;
    }

    const monthStart = MONTH_START();

    const [
      { count: systemsCount },
      { count: tripsCount },
      { count: locationsCount },
      { count: questionsCount },
      { count: wattCount },
      { count: listingsCount },
    ] = await Promise.all([
      supabase.from("saved_systems").select("id", { count: "exact", head: true }).eq("user_id", user.id),
      supabase.from("trips").select("id", { count: "exact", head: true }).eq("user_id", user.id),
      supabase.from("location_profiles").select("id", { count: "exact", head: true }).eq("user_id", user.id),
      supabase.from("community_questions").select("id", { count: "exact", head: true }).eq("user_id", user.id).gte("created_at", monthStart),
      supabase.from("watt_messages").select("id", { count: "exact", head: true }).eq("user_id", user.id).gte("created_at", monthStart),
      supabase.from("marketplace_listings").select("id", { count: "exact", head: true }).eq("seller_id", user.id).eq("status", "active"),
    ]);

    setCounts({
      systems: systemsCount ?? 0,
      trips: tripsCount ?? 0,
      locations: locationsCount ?? 0,
      questionsThisMonth: questionsCount ?? 0,
      wattQuestionsThisMonth: wattCount ?? 0,
      marketplaceListings: listingsCount ?? 0,
      loading: false,
    });
  }, [user]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return counts;
}