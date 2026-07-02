import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import PageShell from "@/components/feature/PageShell";
import RealContributions from "./components/RealContributions";

const bg = "#f8f6f1";
const border = "#e0dbd0";
const text = "#1c2b1e";
const textMuted = "#6b7c6e";
const textFaint = "#a0b0a4";
const cardBg = "#ffffff";
const accent = "#2d6a4f";

interface Contributor {
  id: string;
  display_name: string | null;
  avatar_url: string | null;
  community_points_total: number;
  contributor_level: string | null;
  created_at: string;
}

const TIER_CONFIG: Record<string, { label: string; icon: string; color: string; minPts: number }> = {
  sentinel: { label: "Sentinel", icon: "ri-star-line", color: "#f59e0b", minPts: 2500 },
  guardian: { label: "Guardian", icon: "ri-shield-user-line", color: "#22c55e", minPts: 1000 },
  sleuth: { label: "Sleuth", icon: "ri-search-eye-line", color: "#06b6d4", minPts: 500 },
  spotter: { label: "Spotter", icon: "ri-eye-line", color: "#8b5cf6", minPts: 100 },
  scout: { label: "Scout", icon: "ri-compass-3-line", color: "#6b7280", minPts: 0 },
};

function getTier(pts: number) {
  if (pts >= 2500) return TIER_CONFIG.sentinel;
  if (pts >= 1000) return TIER_CONFIG.guardian;
  if (pts >= 500) return TIER_CONFIG.sleuth;
  if (pts >= 100) return TIER_CONFIG.spotter;
  return TIER_CONFIG.scout;
}

export default function HallOfFamePage() {
  const navigate = useNavigate();
  const [topContributors, setTopContributors] = useState<Contributor[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchContributors = async () => {
      const { data } = await supabase
        .from("profiles")
        .select("id, display_name, avatar_url, community_points_total, contributor_level, created_at")
        .gte("community_points_total", 50)
        .order("community_points_total", { ascending: false })
        .limit(20);
      setTopContributors((data ?? []) as Contributor[]);
      setLoading(false);
    };
    fetchContributors();
  }, []);

  return (
    <PageShell seoTitle="Security Hall of Fame | DIY Off-Grid Advisor" seoDescription="Recognising contributors to platform security.">
      <div>
        {/* Hero */}
        <div style={{ borderBottom: `1px solid ${border}`, background: `linear-gradient(to bottom, ${cardBg}, ${bg})` }}>
          <div className="max-w-4xl mx-auto px-6 py-16 text-center">
            <div className="flex items-center justify-center gap-2 mb-4">
              <div className="w-10 h-10 flex items-center justify-center rounded-2xl" style={{ background: "#f59e0b15", border: "1px solid #f59e0b25" }}>
                <i className="ri-trophy-line text-lg" style={{ color: "#f59e0b" }} />
              </div>
              <span className="text-[10px] font-black uppercase tracking-widest" style={{ color: "#f59e0b90" }}>Sentinel Program</span>
            </div>
            <h1 className="text-4xl font-black mb-4" style={{ color: text }}>Hall of Fame</h1>
            <p className="text-lg leading-relaxed max-w-2xl mx-auto" style={{ color: textMuted }}>
              These community members have helped make our platform more accurate, secure, and reliable. Their contributions protect every builder who uses this platform.
            </p>
            <div className="flex items-center justify-center gap-2 mt-6">
              <button
                onClick={() => navigate("/report-issue")}
                className="flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-sm font-bold cursor-pointer whitespace-nowrap transition-all"
                style={{ background: `${accent}12`, border: `1px solid ${accent}25`, color: accent }}
              >
                <i className="ri-add-line text-sm" />Submit a Report
              </button>
              <button
                onClick={() => navigate("/security")}
                className="flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-sm font-semibold cursor-pointer whitespace-nowrap transition-all"
                style={{ border: `1px solid ${border}`, color: textMuted, background: cardBg }}
              >
                <i className="ri-shield-keyhole-line text-sm" />Disclosure Policy
              </button>
            </div>
          </div>
        </div>

        <div className="max-w-5xl mx-auto px-6 py-16 flex flex-col gap-12">
          {/* Sentinel Ladder */}
          <div>
            <p className="text-[10px] font-black uppercase tracking-widest mb-4" style={{ color: textFaint }}>The Sentinel Ladder</p>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {Object.entries(TIER_CONFIG).map(([key, tier]) => (
                <div key={key} className="rounded-2xl p-4 text-center" style={{ background: cardBg, border: `1px solid ${border}` }}>
                  <div className="w-10 h-10 flex items-center justify-center rounded-xl mx-auto mb-2" style={{ background: `${tier.color}12` }}>
                    <i className={`${tier.icon} text-base`} style={{ color: tier.color }} />
                  </div>
                  <p className="text-xs font-extrabold" style={{ color: text }}>{tier.label}</p>
                  <p className="text-[10px] font-bold mt-0.5" style={{ color: tier.color }}>
                    {tier.minPts === 0 ? "0+" : `${tier.minPts.toLocaleString()}+`} pts
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Top Contributors */}
          <div>
            <p className="text-[10px] font-black uppercase tracking-widest mb-4" style={{ color: textFaint }}>Top Contributors</p>
            {loading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {[1, 2, 3, 4, 5, 6].map((i) => (
                  <div key={i} className="h-24 rounded-2xl animate-pulse" style={{ background: `${accent}08` }} />
                ))}
              </div>
            ) : topContributors.length === 0 ? (
              <div className="rounded-2xl p-10 text-center" style={{ background: cardBg, border: `1px solid ${border}` }}>
                <div className="w-12 h-12 flex items-center justify-center rounded-2xl mx-auto mb-3" style={{ background: `${accent}12` }}>
                  <i className="ri-user-star-line text-xl" style={{ color: accent }} />
                </div>
                <p className="text-sm font-bold mb-1" style={{ color: text }}>Be the first contributor</p>
                <p className="text-xs" style={{ color: textMuted }}>Submit a report to earn your place on the leaderboard.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {topContributors.map((c, i) => {
                  const tier = getTier(c.community_points_total ?? 0);
                  return (
                    <div
                      key={c.id}
                      className="flex items-center gap-3 p-4 rounded-2xl"
                      style={{ background: cardBg, border: `1px solid ${i < 3 ? `${tier.color}30` : border}` }}
                    >
                      <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0 text-xs font-black" style={{ background: i < 3 ? `${tier.color}15` : `${accent}08`, color: i < 3 ? tier.color : textFaint }}>
                        {i + 1}
                      </div>
                      {c.avatar_url ? (
                        <img src={c.avatar_url} alt={c.display_name ?? "User"} className="w-9 h-9 rounded-full object-cover flex-shrink-0" loading="lazy" />
                      ) : (
                        <div className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: `${tier.color}15` }}>
                          <i className="ri-user-line text-sm" style={{ color: tier.color }} />
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-bold truncate" style={{ color: text }}>{c.display_name ?? "Anonymous"}</p>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <div className="w-4 h-4 flex items-center justify-center">
                            <i className={`${tier.icon} text-[10px]`} style={{ color: tier.color }} />
                          </div>
                          <span className="text-[10px] font-bold" style={{ color: tier.color }}>{tier.label}</span>
                          <span className="text-[10px]" style={{ color: textFaint }}>·</span>
                          <span className="text-[10px] font-semibold" style={{ color: textFaint }}>{(c.community_points_total ?? 0).toLocaleString()} pts</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Real Contributions from database */}
          <RealContributions />

          {/* CTA */}
          <div className="rounded-2xl p-8 text-center" style={{ background: `${accent}06`, border: `1px solid ${accent}15` }}>
            <div className="w-12 h-12 flex items-center justify-center rounded-2xl mx-auto mb-4" style={{ background: `${accent}15` }}>
              <i className="ri-shield-star-line text-xl" style={{ color: accent }} />
            </div>
            <p className="text-lg font-extrabold mb-2" style={{ color: text }}>Join the Sentinel Program</p>
            <p className="text-sm mb-6 max-w-md mx-auto" style={{ color: textMuted }}>
              No cash rewards — just reputation, recognition, and the satisfaction of making a platform that helps people build safer electrical systems.
            </p>
            <button
              onClick={() => navigate("/report-issue")}
              className="inline-flex items-center gap-1.5 px-6 py-3 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap transition-all"
              style={{ background: accent }}
            >
              <i className="ri-add-line text-sm" />Submit Your First Report
            </button>
          </div>
        </div>
      </div>
    </PageShell>
  );
}