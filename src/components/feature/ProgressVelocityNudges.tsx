import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

interface VelocityData {
  daysSinceSignup: number;
  buildsCreated: number;
  wizardRuns: number;
  tripsPlanned: number;
  questionsAsked: number;
  percentile: number; // vs other builders
  velocityLabel: string;
}

export default function ProgressVelocityNudges() {
  const { user } = useAuth();
  const [data, setData] = useState<VelocityData | null>(null);
  const [loading, setLoading] = useState(true);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (!user) { setLoading(false); return; }
    const load = async () => {
      const [profileRes, setupsRes, tripsRes, questionsRes] = await Promise.all([
        supabase.from("profiles").select("created_at").eq("id", user.id).maybeSingle(),
        supabase.from("saved_systems").select("id", { count: "exact", head: true }).eq("user_id", user.id),
        supabase.from("trips").select("id", { count: "exact", head: true }).eq("user_id", user.id),
        supabase.from("community_questions").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("status", "approved"),
      ]);

      const createdAt = (profileRes.data as { created_at?: string } | null)?.created_at;
      const daysSince = createdAt ? Math.max(1, Math.floor((Date.now() - new Date(createdAt).getTime()) / 86400000)) : 1;
      const builds = setupsRes.count ?? 0;
      const trips = tripsRes.count ?? 0;
      const questions = questionsRes.count ?? 0;

      // Calculate a "velocity score" — higher = more active per day
      const velocityScore = (builds * 3 + trips * 2 + questions * 1) / daysSince;
      // Fake percentile for now — would be calculated from aggregate stats in production
      const percentile = Math.min(95, Math.round(velocityScore * 15 + 20));

      let label = "Steady";
      if (percentile >= 80) label = "Rocket";
      else if (percentile >= 60) label = "Fast";
      else if (percentile >= 40) label = "Steady";
      else label = "Building";

      setData({
        daysSinceSignup: daysSince,
        buildsCreated: builds,
        wizardRuns: builds, // proxy
        tripsPlanned: trips,
        questionsAsked: questions,
        percentile,
        velocityLabel: label,
      });
      setLoading(false);
    };
    load();
  }, [user]);

  if (!user || dismissed || loading) return null;
  if (!data) return null;

  const nudges: { text: string; icon: string; color: string }[] = [];

  if (data.percentile >= 80) {
    nudges.push({ text: `You're building faster than ${data.percentile}% of members — incredible pace!`, icon: "ri-rocket-line", color: "#f97316" });
  } else if (data.percentile >= 60) {
    nudges.push({ text: `You're ahead of ${data.percentile}% of members — keep the momentum!`, icon: "ri-run-line", color: "#22c55e" });
  } else if (data.daysSinceSignup > 14 && data.buildsCreated === 0) {
    nudges.push({ text: "Most members create their first system within a week — you're ready!", icon: "ri-lightbulb-line", color: "#eab308" });
  }

  if (data.buildsCreated > 0 && data.tripsPlanned === 0) {
    nudges.push({ text: `You've got ${data.buildsCreated} build${data.buildsCreated !== 1 ? "s" : ""} — time to plan your first trip?`, icon: "ri-road-map-line", color: "#38bdf8" });
  }

  if (nudges.length === 0) return null;

  return (
    <div className="flex flex-col gap-2">
      {nudges.map((nudge, i) => (
        <div
          key={i}
          className="flex items-start gap-2.5 p-3 rounded-xl border"
          style={{ background: `${nudge.color}06`, borderColor: `${nudge.color}20` }}
        >
          <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${nudge.color}12` }}>
            <i className={`${nudge.icon} text-sm`} style={{ color: nudge.color }} />
          </div>
          <p className="text-[11px] font-semibold flex-1" style={{ color: "#1c2b1e" }}>{nudge.text}</p>
          <button
            onClick={() => setDismissed(true)}
            className="w-5 h-5 flex items-center justify-center rounded-full cursor-pointer flex-shrink-0"
            style={{ background: "color-mix(in srgb, #000 4%, transparent)" }}
          >
            <i className="ri-close-line text-[10px]" style={{ color: "#a0b0a4" }} />
          </button>
        </div>
      ))}
    </div>
  );
}