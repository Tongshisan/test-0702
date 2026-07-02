import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

interface ContributionStats {
  questionsAsked: number;
  answersGiven: number;
  buildsShared: number;
  pricesReported: number;
  experiencesSubmitted: number;
  buildersHelped: number;
  totalImpact: number;
}

const IMPACT_MULTIPLIERS: Record<string, number> = {
  questionsAsked: 3,
  answersGiven: 12,
  buildsShared: 8,
  pricesReported: 5,
  experiencesSubmitted: 15,
};

export default function ContributionDashboard() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [stats, setStats] = useState<ContributionStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) { setLoading(false); return; }
    const load = async () => {
      const [qRes, aRes, bRes, pRes, eRes] = await Promise.all([
        supabase.from("community_questions").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("status", "approved"),
        supabase.from("community_answers").select("id", { count: "exact", head: true }).eq("user_id", user.id),
        supabase.from("community_rigs").select("id", { count: "exact", head: true }).eq("user_id", user.id),
        supabase.from("component_prices").select("id", { count: "exact", head: true }).eq("user_id", user.id),
        supabase.from("experience_reports").select("id", { count: "exact", head: true }).eq("user_id", user.id),
      ]);

      const questions = qRes.count ?? 0;
      const answers = aRes.count ?? 0;
      const builds = bRes.count ?? 0;
      const prices = pRes.count ?? 0;
      const experiences = eRes.count ?? 0;
      const helped = answers * 3 + builds * 5 + prices * 2 + experiences * 8;
      const totalImpact = questions * IMPACT_MULTIPLIERS.questionsAsked +
        answers * IMPACT_MULTIPLIERS.answersGiven +
        builds * IMPACT_MULTIPLIERS.buildsShared +
        prices * IMPACT_MULTIPLIERS.pricesReported +
        experiences * IMPACT_MULTIPLIERS.experiencesSubmitted;

      setStats({ questionsAsked: questions, answersGiven: answers, buildsShared: builds, pricesReported: prices, experiencesSubmitted: experiences, buildersHelped: helped, totalImpact });
      setLoading(false);
    };
    load();
  }, [user]);

  if (!user) return null;

  const items = stats ? [
    { label: "Questions Asked", value: stats.questionsAsked, icon: "ri-question-line", color: "var(--color-success)", action: "/community", cta: "Ask one" },
    { label: "Answers Given", value: stats.answersGiven, icon: "ri-chat-3-line", color: "var(--color-info)", action: "/community", cta: "Answer one" },
    { label: "Builds Shared", value: stats.buildsShared, icon: "ri-car-line", color: "var(--color-warning)", action: "/community-rigs", cta: "Share yours" },
    { label: "Prices Reported", value: stats.pricesReported, icon: "ri-price-tag-3-line", color: "var(--color-warning-alt)", action: "/price-tracker", cta: "Report price" },
    { label: "Experiences", value: stats.experiencesSubmitted, icon: "ri-book-open-line", color: "var(--color-community)", action: "/community", cta: "Share story" },
    { label: "Members Helped", value: stats.buildersHelped, icon: "ri-group-line", color: "var(--color-danger)", action: "/community", cta: "See impact" },
  ] : [];

  const hasAnyContribution = stats && (stats.questionsAsked + stats.answersGiven + stats.buildsShared + stats.pricesReported + stats.experiencesSubmitted) > 0;

  return (
    <div className="rounded-2xl border overflow-hidden" style={{ background: "#fff", borderColor: "#e8e3da" }}>
      <div className="px-5 py-4 border-b flex items-center gap-2.5" style={{ borderColor: "#f0ece4", background: "#faf8f4" }}>
        <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: "rgba(34,197,94,0.1)", border: "1px solid rgba(34,197,94,0.2)" }}>
          <i className="ri-heart-3-line text-sm" style={{ color: "var(--color-success)" }} />
        </div>
        <div className="flex-1">
          <p className="text-sm font-black" style={{ color: "var(--color-ink)" }}>Your Impact</p>
          <p className="text-[10px]" style={{ color: "#a0b0a4" }}>Every contribution makes this platform better</p>
        </div>
        {stats && stats.totalImpact > 0 && (
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full" style={{ background: "rgba(34,197,94,0.08)", border: "1px solid rgba(34,197,94,0.2)" }}>
            <i className="ri-seedling-line text-[10px]" style={{ color: "var(--color-success)" }} />
            <span className="text-[10px] font-bold" style={{ color: "var(--color-success)" }}>{stats.totalImpact} impact pts</span>
          </div>
        )}
      </div>

      <div className="p-4">
        {loading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-16 rounded-xl animate-pulse" style={{ background: "#f0ece4" }} />
            ))}
          </div>
        ) : !hasAnyContribution ? (
          <div className="text-center py-6">
            <div className="w-12 h-12 mx-auto flex items-center justify-center rounded-2xl mb-3" style={{ background: "rgba(249,115,22,0.08)" }}>
              <i className="ri-seedling-line text-xl" style={{ color: "var(--color-warning)" }} />
            </div>
            <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>Start giving back</p>
            <p className="text-[11px] mb-4" style={{ color: "#9a9a8a" }}>Your questions, answers, and builds help every member who comes after you.</p>
            <button
              onClick={() => navigate("/community")}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap mx-auto"
              style={{ background: "var(--color-warning)" }}
            >
              <i className="ri-group-line" />Join the Community
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {items.map((item) => (
              <button
                key={item.label}
                onClick={() => navigate(item.action)}
                className="flex flex-col items-center gap-1.5 p-3 rounded-xl text-center cursor-pointer transition-all"
                style={{ background: `${item.color}06`, border: `1px solid ${item.color}15` }}
              >
                <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: `${item.color}12` }}>
                  <i className={`${item.icon} text-sm`} style={{ color: item.color }} />
                </div>
                <span className="text-lg font-black" style={{ color: "var(--color-ink)" }}>{item.value}</span>
                <span className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "#a0b0a4" }}>{item.label}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}