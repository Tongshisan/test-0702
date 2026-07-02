import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";

interface Credit {
  id: string;
  user_id: string;
  display_name: string | null;
  action_type: string;
  points: number;
  note: string | null;
  created_at: string;
}

const ACTION_LABELS: Record<string, { label: string; icon: string; color: string }> = {
  ACCURACY_REPORT: { label: "Spec Correction", icon: "ri-database-2-line", color: "#f97316" },
  FACT_CHALLENGE: { label: "Fact Check Challenge", icon: "ri-check-double-line", color: "#22c55e" },
  BUG_REPORT: { label: "Bug Report", icon: "ri-bug-line", color: "#8b5cf6" },
  SECURITY_REPORT: { label: "Security Report", icon: "ri-shield-keyhole-line", color: "#ef4444" },
  CORRECTION_APPROVED: { label: "Correction Verified", icon: "ri-checkbox-circle-line", color: "#22c55e" },
  PEER_REVIEW: { label: "Peer Review", icon: "ri-user-voice-line", color: "#06b6d4" },
};

export default function CommunityCredits() {
  const [credits, setCredits] = useState<Credit[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchCredits = async () => {
      const { data } = await supabase
        .from("community_points")
        .select("id, user_id, action_type, points, note, created_at")
        .in("action_type", ["ACCURACY_REPORT", "FACT_CHALLENGE", "BUG_REPORT", "SECURITY_REPORT", "CORRECTION_APPROVED", "PEER_REVIEW"])
        .order("created_at", { ascending: false })
        .limit(20);

      if (!data || data.length === 0) {
        setCredits([]);
        setLoading(false);
        return;
      }

      const userIds = [...new Set(data.map((d) => d.user_id))];
      const { data: profiles } = userIds.length > 0
        ? await supabase.from("profiles").select("id, display_name").in("id", userIds)
        : { data: [] };

      const nameMap = new Map<string, string>();
      (profiles ?? []).forEach((p) => nameMap.set(p.id, p.display_name ?? "Anonymous"));

      setCredits(data.map((d) => ({ ...d, display_name: nameMap.get(d.user_id) ?? "Anonymous" })) as Credit[]);
      setLoading(false);
    };
    fetchCredits();
  }, []);

  if (loading) return null;
  if (credits.length === 0) return null;

  return (
    <div className="mb-10">
      <div className="flex items-center gap-3 mb-4">
        <div className="w-8 h-8 flex items-center justify-center rounded-xl" style={{ background: "rgba(45,106,79,0.1)", border: "1px solid rgba(45,106,79,0.2)" }}>
          <i className="ri-award-line text-sm" style={{ color: "var(--color-learn)" }} />
        </div>
        <div>
          <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>Community Credits</p>
          <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>Contributors who helped make the platform more accurate</p>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        {credits.map((c) => {
          const meta = ACTION_LABELS[c.action_type] ?? { label: c.action_type, icon: "ri-star-line", color: "#6b7280" };
          return (
            <div
              key={c.id}
              className="flex items-center gap-3 px-4 py-3 rounded-xl bg-white border"
              style={{ borderColor: "var(--color-surface-border)" }}
            >
              <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${meta.color}12` }}>
                <i className={`${meta.icon} text-xs`} style={{ color: meta.color }} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold truncate" style={{ color: "var(--color-ink)" }}>
                  {c.display_name}
                </p>
                <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                  {meta.label}
                  {c.note && <span className="ml-1" style={{ color: "var(--color-ink-faint)" }}>· {c.note}</span>}
                </p>
              </div>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full flex-shrink-0" style={{ background: `${meta.color}12`, color: meta.color }}>
                +{c.points} pts
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
