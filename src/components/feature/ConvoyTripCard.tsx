/**
 * ConvoyTripCard — Multi-rig trip sharing MVP
 *
 * Shows other builders on the same trip or in the same region.
 * Simple card-based UI for discovering convoy companions.
 */

import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import { SYSTEM_TYPE_META, getDisplayName } from "@/lib/systemData";
import FadeIn from "@/components/base/FadeIn";

interface ConvoyBuilder {
  id: string;
  display_name: string | null;
  avatar_url: string | null;
  system_id: string;
  system_name: string;
  system_type: string;
  voltage_num: number | null;
  location_name: string | null;
  trip_start_date: string | null;
  trip_end_date: string | null;
  soc_pct: number | null;
  last_checkin: string | null;
}

interface Props {
  systemId: string | null;
  locationName?: string | null;
  limit?: number;
}

export default function ConvoyTripCard({ systemId, locationName, limit = 3 }: Props) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [builders, setBuilders] = useState<ConvoyBuilder[]>([]);
  const [loading, setLoading] = useState(true);

  const findConvoyBuilders = useCallback(async () => {
    if (!user || !systemId) { setLoading(false); return; }

    try {
      // Get current user's location for matching
      const { data: mySystem } = await supabase
        .from("saved_systems")
        .select("location_name, location_country, system_type, voltage_num")
        .eq("id", systemId)
        .eq("user_id", user.id)
        .maybeSingle();

      if (!mySystem) { setLoading(false); return; }

      // Find other users with systems in the same region
      const { data: nearbySystems } = await supabase
        .from("saved_systems")
        .select("id, user_id, name, system_type, voltage_num, location_name, location_country, created_at")
        .not("user_id", "eq", user.id)
        .is("deleted_at", null)
        .or(`location_country.eq.${mySystem.location_country ?? ""},location_name.ilike.%${locationName ?? mySystem.location_name ?? ""}%`)
        .limit(20);

      if (!nearbySystems || nearbySystems.length === 0) { setLoading(false); return; }

      // Get profiles and latest SOC for these builders
      const userIds = [...new Set(nearbySystems.map((s) => s.user_id as string))];
      const systemIds = nearbySystems.map((s) => s.id as string);

      const [{ data: profiles }, { data: latestSocs }] = await Promise.all([
        supabase.from("profiles").select("id, display_name, avatar_url").in("id", userIds),
        supabase
          .from("soc_history")
          .select("system_id, soc_pct, recorded_at")
          .in("system_id", systemIds)
          .order("recorded_at", { ascending: false }),
      ]);

      // Get active trips for these users
      const { data: activeTrips } = await supabase
        .from("trips")
        .select("user_id, start_date, end_date")
        .in("user_id", userIds)
        .gte("end_date", new Date().toISOString().split("T")[0])
        .limit(10);

      const latestSocMap = new Map<string, { soc_pct: number; recorded_at: string }>();
      (latestSocs ?? []).forEach((s) => {
        const existing = latestSocMap.get(s.system_id as string);
        if (!existing || new Date(s.recorded_at as string) > new Date(existing.recorded_at)) {
          latestSocMap.set(s.system_id as string, { soc_pct: s.soc_pct as number, recorded_at: s.recorded_at as string });
        }
      });

      const tripMap = new Map<string, { start_date: string; end_date: string }>();
      (activeTrips ?? []).forEach((t) => {
        tripMap.set(t.user_id as string, { start_date: t.start_date as string, end_date: t.end_date as string });
      });

      const scored = nearbySystems.map((sys) => {
        const profile = (profiles ?? []).find((p) => p.id === sys.user_id);
        const soc = latestSocMap.get(sys.id as string);
        const trip = tripMap.get(sys.user_id as string);

        return {
          id: sys.user_id as string,
          display_name: (profile?.display_name as string) ?? null,
          avatar_url: (profile?.avatar_url as string) ?? null,
          system_id: sys.id as string,
          system_name: getDisplayName({
            id: sys.id as string,
            name: sys.name as string,
            type: sys.system_type as string,
            color: "",
            voltage: (sys.voltage_num as number) ?? 12,
            powerMode: "ac-dc",
            vehicleMake: null,
            vehicleModel: null,
            vehicleYear: null,
            vehicleColor: null,
            alternator: null,
            existingComponents: { battery: null, inverter: null, panels: null, mppt: null, dcdc: null },
            locationProfileIds: [],
            activeLocationProfileId: null,
            photoUrl: null,
            sortOrder: 0,
            buildStatus: null,
            primaryUse: null,
            locationHint: null,
            autonomyDays: 2,
            motto: null,
            createdAt: sys.created_at as string,
            updatedAt: sys.created_at as string,
          }),
          system_type: sys.system_type as string,
          voltage_num: sys.voltage_num as number | null,
          location_name: sys.location_name as string | null,
          trip_start_date: trip?.start_date ?? null,
          trip_end_date: trip?.end_date ?? null,
          soc_pct: soc?.soc_pct ?? null,
          last_checkin: soc?.recorded_at ?? null,
        };
      });

      // Sort: active trips first, then by SOC recency
      const sorted = scored.sort((a, b) => {
        if (a.trip_start_date && !b.trip_start_date) return -1;
        if (!a.trip_start_date && b.trip_start_date) return 1;
        return 0;
      }).slice(0, limit);

      setBuilders(sorted);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [user, systemId, locationName, limit]);

  useEffect(() => {
    findConvoyBuilders();
  }, [findConvoyBuilders]);

  if (loading) {
    return (
      <div className="rounded-2xl p-4" style={{ background: "var(--color-surface)", border: "1px solid var(--color-surface-border)" }}>
        <div className="flex items-center gap-2 mb-3">
          <div className="w-6 h-6 rounded-lg animate-pulse" style={{ background: "var(--color-bg)" }} />
          <div className="h-3 rounded w-24 animate-pulse" style={{ background: "var(--color-bg)" }} />
        </div>
        <div className="space-y-2">
          {[...Array(2)].map((_, i) => (
            <div key={i} className="flex items-center gap-3 p-2 rounded-lg animate-pulse" style={{ background: "var(--color-bg)" }}>
              <div className="w-8 h-8 rounded-full" style={{ background: "var(--color-surface-border)" }} />
              <div className="flex-1 space-y-1">
                <div className="h-3 rounded w-20" style={{ background: "var(--color-surface-border)" }} />
                <div className="h-2 rounded w-32" style={{ background: "var(--color-surface-border)" }} />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (builders.length === 0) return null;

  return (
    <FadeIn delay={100}>
      <div className="rounded-2xl p-4" style={{ background: "var(--color-surface)", border: "1px solid var(--color-surface-border)" }}>
        <div className="flex items-center gap-2 mb-3">
          <div className="w-6 h-6 flex items-center justify-center rounded-lg" style={{ background: "rgba(232,160,32,0.1)" }}>
            <i className="ri-team-line text-xs" style={{ color: "#e8a020" }} />
          </div>
          <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Members Nearby</p>
        </div>

        <div className="flex flex-col gap-2">
          {builders.map((builder) => {
            const meta = SYSTEM_TYPE_META[builder.system_type] ?? SYSTEM_TYPE_META.van;
            const isOnTrip = builder.trip_start_date !== null;

            return (
              <button
                key={builder.id}
                onClick={() => navigate(`/community-hub?builder=${builder.id}`)}
                className="flex items-center gap-3 p-3 rounded-xl text-left transition-all cursor-pointer"
                style={{ background: "var(--color-bg)", border: "1px solid var(--color-surface-border)" }}
                onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = "#e8a02040"; }}
                onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = "var(--color-surface-border)"; }}
              >
                {builder.avatar_url ? (
                  <img src={builder.avatar_url} alt={builder.display_name ?? ""} className="w-9 h-9 rounded-full object-cover flex-shrink-0" loading="lazy" />
                ) : (
                  <div className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: "#f0ece4" }}>
                    <i className="ri-user-line text-sm" style={{ color: "#a0b0a4" }} />
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-xs font-semibold" style={{ color: "var(--color-ink)" }}>{builder.display_name ?? "Member"}</p>
                    {isOnTrip && (
                      <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "#22c55e15", color: "#22c55e" }}>
                        <i className="ri-route-line mr-0.5" />On Trip
                      </span>
                    )}
                  </div>
                  <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                    {meta.label} · {builder.voltage_num}V
                    {builder.location_name && ` · ${builder.location_name}`}
                    {builder.soc_pct !== null && ` · SOC ${builder.soc_pct}%`}
                  </p>
                </div>
                <i className="ri-arrow-right-s-line text-xs flex-shrink-0" style={{ color: "var(--color-ink-faint)" }} />
              </button>
            );
          })}
        </div>
      </div>
    </FadeIn>
  );
}