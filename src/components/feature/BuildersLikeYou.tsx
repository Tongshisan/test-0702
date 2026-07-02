import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import { useRigContext } from "@/hooks/useRigContext";
import FadeIn from "@/components/base/FadeIn";

interface SimilarBuilder {
  id: string;
  display_name: string;
  avatar_url: string | null;
  role: string;
  system_type: string | null;
  system_voltage: string | null;
  location_country: string | null;
  common_components: string[];
  match_score: number;
}

interface Props {
  limit?: number;
}

export default function BuildersLikeYou({ limit = 3 }: Props) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const rigContext = useRigContext();
  const [builders, setBuilders] = useState<SimilarBuilder[]>([]);
  const [loading, setLoading] = useState(true);

  const findSimilarBuilders = useCallback(async () => {
    if (!user || !rigContext.ready) { setLoading(false); return; }

    try {
      // Fetch current user's systems for comparison baseline
      const { data: mySystems } = await supabase
        .from("saved_systems")
        .select("system_type, voltage_num, location_country, existing_components")
        .eq("user_id", user.id)
        .is("deleted_at", null)
        .order("created_at", { ascending: false })
        .limit(1);

      const mySystem = mySystems?.[0];
      if (!mySystem) { setLoading(false); return; }

      // Fetch other users with similar setups
      const { data: setups } = await supabase
        .from("saved_systems")
        .select("user_id, system_type, voltage_num, location_country, existing_components")
        .not("user_id", "eq", user.id)
        .is("deleted_at", null)
        .limit(50);

      if (!setups || setups.length === 0) { setLoading(false); return; }

      // Fetch profiles for those users
      const userIds = [...new Set(setups.map((s) => s.user_id as string))];
      const { data: profiles } = await supabase
        .from("profiles")
        .select("id, display_name, avatar_url, role")
        .in("id", userIds);

      // Score matches
      const myVoltage = mySystem.voltage_num;
      const myType = mySystem.system_type;
      const myCountry = mySystem.location_country;
      const myComponents = Object.keys((mySystem.existing_components as Record<string, unknown>) ?? {})
        .filter((k) => k !== null);

      const scored = setups.map((setup) => {
        const profile = (profiles ?? []).find((p) => p.id === setup.user_id);
        const theirComponents = Object.keys((setup.existing_components as Record<string, unknown>) ?? {})
          .filter((k) => k !== null);
        const common = theirComponents.filter((c) => myComponents.includes(c));

        let score = 0;
        // Same voltage = +30
        if (setup.voltage_num && myVoltage && String(setup.voltage_num) === String(myVoltage)) score += 30;
        // Same setup type = +25
        if (setup.system_type && myType && setup.system_type === myType) score += 25;
        // Same country = +20
        if (setup.location_country && myCountry && setup.location_country === myCountry) score += 20;
        // Common components = +10 each
        score += common.length * 10;

        return {
          id: setup.user_id as string,
          display_name: (profile?.display_name as string) || "Builder",
          avatar_url: (profile?.avatar_url as string | null) ?? null,
          role: (profile?.role as string) || "free",
          system_type: setup.system_type as string | null,
          system_voltage: setup.voltage_num ? `${setup.voltage_num}V` : null,
          location_country: setup.location_country as string | null,
          common_components: [...new Set(common)],
          match_score: score,
        };
      });

      const top = scored
        .filter((b) => b.match_score >= 20)
        .sort((a, b) => b.match_score - a.match_score)
        .slice(0, limit);

      setBuilders(top);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [user, rigContext, limit]);

  useEffect(() => {
    findSimilarBuilders();
  }, [findSimilarBuilders]);

  if (loading) {
    return (
      <div className="flex items-center gap-2 py-4">
        <div className="w-4 h-4 border-2 rounded-full animate-spin" style={{ borderColor: "#e0dbd0", borderTopColor: "var(--color-learn)" }} />
        <span className="text-xs" style={{ color: "#a0b0a4" }}>Finding members like you...</span>
      </div>
    );
  }

  if (builders.length === 0) return null;

  return (
    <FadeIn delay={100}>
      <div className="rounded-2xl p-4" style={{ background: "#faf8f4", border: "1px solid #e0dbd0" }}>
        <div className="flex items-center gap-2 mb-3">
          <div className="w-6 h-6 flex items-center justify-center rounded-lg" style={{ background: "rgba(232,160,32,0.1)" }}>
            <i className="ri-group-line text-xs" style={{ color: "#e8a020" }} />
          </div>
          <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Members like you</p>
        </div>

        <div className="flex flex-col gap-2">
          {builders.map((builder) => (
            <button
              key={builder.id}
              onClick={() => navigate(`/community-hub?builder=${builder.id}`)}
              className="flex items-center gap-3 p-3 rounded-xl text-left transition-all cursor-pointer"
              style={{ background: "#fff", border: "1px solid #e0dbd0" }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = "#e8a02040"; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = "#e0dbd0"; }}
            >
              {builder.avatar_url ? (
                <img src={builder.avatar_url} alt={builder.display_name} className="w-9 h-9 rounded-full object-cover flex-shrink-0" loading="lazy" />
              ) : (
                <div className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: "#f0ece4" }}>
                  <i className="ri-user-line text-sm" style={{ color: "#a0b0a4" }} />
                </div>
              )}
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold" style={{ color: "var(--color-ink)" }}>{builder.display_name}</p>
                <p className="text-[10px]" style={{ color: "#a0b0a4" }}>
                  {builder.system_type || "Van"} · {builder.system_voltage || "?"}V
                  {builder.common_components.length > 0 && ` · ${builder.common_components.length} same components`}
                </p>
              </div>
              <div className="flex items-center gap-1 flex-shrink-0">
                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "#e8a02010", color: "#e8a020" }}>
                  {builder.match_score}% match
                </span>
                <i className="ri-arrow-right-s-line text-xs" style={{ color: "#a0b0a4" }} />
              </div>
            </button>
          ))}
        </div>
      </div>
    </FadeIn>
  );
}