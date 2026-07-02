import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";

interface SecurityReport {
  id: string;
  title: string;
  severity: string;
  status: string;
  reported_by: string | null;
  created_at: string;
  resolved_at: string | null;
}

interface ContributorProfile {
  id: string;
  display_name: string | null;
  avatar_url: string | null;
  community_points_total: number;
  contributor_level: string | null;
}

const SEVERITY_COLORS: Record<string, string> = {
  critical: "#ef4444",
  high: "var(--color-warning)",
  medium: "#eab308",
  low: "var(--color-success)",
};

export default function RealContributions() {
  const [securityReports, setSecurityReports] = useState<SecurityReport[]>([]);
  const [topContributors, setTopContributors] = useState<ContributorProfile[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      // Fetch verified security reports
      const { data: reports } = await supabase
        .from("bug_reports")
        .select("id, title, severity, status, reported_by, created_at, resolved_at")
        .eq("category", "security")
        .eq("status", "resolved")
        .order("resolved_at", { ascending: false })
        .limit(10);

      setSecurityReports((reports ?? []) as SecurityReport[]);

      // Fetch top contributors by Sentinel points
      const { data: contributors } = await supabase
        .from("profiles")
        .select("id, display_name, avatar_url, community_points_total, contributor_level")
        .gte("community_points_total", 50)
        .order("community_points_total", { ascending: false })
        .limit(20);

      setTopContributors((contributors ?? []) as ContributorProfile[]);
      setLoading(false);
    };
    fetchData();
  }, []);

  if (loading) {
    return (
      <div className="flex flex-col gap-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-20 rounded-2xl animate-pulse" style={{ background: "#f0ece4" }} />
        ))}
      </div>
    );
  }

  const hasData = securityReports.length > 0 || topContributors.length > 0;
  if (!hasData) return null;

  return (
    <div className="flex flex-col gap-10">
      {/* Security Reports */}
      {securityReports.length > 0 && (
        <div>
          <p className="text-[10px] font-black uppercase tracking-widest mb-4" style={{ color: "#a0b0a4" }}>
            Verified Security Reports
          </p>
          <div className="flex flex-col gap-3">
            {securityReports.map((r) => (
              <div
                key={r.id}
                className="flex items-start gap-4 p-4 rounded-2xl"
                style={{ background: "#ffffff", border: "1px solid #e0dbd0" }}
              >
                <div className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "#ef444408" }}>
                  <i className="ri-shield-keyhole-line text-sm" style={{ color: "#ef4444" }} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap mb-0.5">
                    <p className="text-xs font-bold" style={{ color: "#1c2b1e" }}>{r.title}</p>
                    <span
                      className="text-[9px] font-bold px-2 py-0.5 rounded-full capitalize"
                      style={{
                        background: `${SEVERITY_COLORS[r.severity] ?? "#6b7280"}12`,
                        color: SEVERITY_COLORS[r.severity] ?? "#6b7280",
                        border: `1px solid ${SEVERITY_COLORS[r.severity] ?? "#6b7280"}25`,
                      }}
                    >
                      {r.severity}
                    </span>
                    <span className="text-[9px] font-bold px-2 py-0.5 rounded-full" style={{ background: "#22c55e12", color: "var(--color-success)", border: "1px solid #22c55e25" }}>
                      Resolved
                    </span>
                  </div>
                  <p className="text-xs" style={{ color: "#6b7c6e" }}>
                    Reported {new Date(r.created_at).toLocaleDateString("en-AU", { month: "short", year: "numeric" })}
                    {r.resolved_at && ` · Resolved ${new Date(r.resolved_at).toLocaleDateString("en-AU", { month: "short", day: "numeric" })}`}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Top Contributors */}
      {topContributors.length > 0 && (
        <div>
          <p className="text-[10px] font-black uppercase tracking-widest mb-4" style={{ color: "#a0b0a4" }}>
            Top Contributors
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {topContributors.map((c, i) => {
              const tier = getTier(c.community_points_total ?? 0);
              return (
                <div
                  key={c.id}
                  className="flex items-center gap-3 p-4 rounded-2xl"
                  style={{ background: "#ffffff", border: `1px solid ${i < 3 ? `${tier.color}30` : "#e0dbd0"}` }}
                >
                  <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0 text-xs font-black" style={{ background: i < 3 ? `${tier.color}15` : "#f0ece4", color: i < 3 ? tier.color : "#a0b0a4" }}>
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
                    <p className="text-xs font-bold truncate" style={{ color: "#1c2b1e" }}>{c.display_name ?? "Anonymous"}</p>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <i className={`${tier.icon} text-[10px]`} style={{ color: tier.color }} />
                      <span className="text-[10px] font-bold" style={{ color: tier.color }}>{tier.label}</span>
                      <span className="text-[10px]" style={{ color: "#a0b0a4" }}>·</span>
                      <span className="text-[10px] font-semibold" style={{ color: "#a0b0a4" }}>{(c.community_points_total ?? 0).toLocaleString()} pts</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function getTier(pts: number) {
  if (pts >= 2500) return { label: "Sentinel", icon: "ri-star-line", color: "#f59e0b" };
  if (pts >= 1000) return { label: "Guardian", icon: "ri-shield-user-line", color: "var(--color-success)" };
  if (pts >= 500) return { label: "Sleuth", icon: "ri-search-eye-line", color: "#06b6d4" };
  if (pts >= 100) return { label: "Spotter", icon: "ri-eye-line", color: "#8b5cf6" };
  return { label: "Scout", icon: "ri-compass-3-line", color: "#6b7280" };
}
