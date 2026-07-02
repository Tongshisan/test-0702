import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

interface TrustedBuilder {
  id: string;
  user_id: string;
  display_name: string | null;
  avatar_url: string | null;
  reputation_at_promotion: number;
  vote_weight: number;
  total_votes_cast: number;
  accuracy_score: number;
  is_active: boolean;
  promoted_at: string;
}

interface PendingReport {
  id: string;
  reported_user_id: string;
  reporter_id: string;
  reason: string;
  details: string | null;
  created_at: string;
  reporter_name: string | null;
  reported_name: string | null;
  vote_count: number;
  my_vote?: string;
}

export default function TrustedBuilderPanel() {
  const { user, profile } = useAuth();
  const [builders, setBuilders] = useState<TrustedBuilder[]>([]);
  const [reports, setReports] = useState<PendingReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"reports" | "builders">("reports");
  const [isTrustedBuilder, setIsTrustedBuilder] = useState(false);
  const [voteNotes, setVoteNotes] = useState("");
  const [selectedReport, setSelectedReport] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    loadData();
  }, [user]);

  const loadData = async () => {
    setLoading(true);

    // Check if current user is a trusted builder
    const { data: tb } = await supabase
      .from("trusted_builders")
      .select("*")
      .eq("user_id", user!.id)
      .eq("is_active", true)
      .maybeSingle();
    setIsTrustedBuilder(!!tb);

    // Load trusted builders
    const { data: buildersData } = await supabase
      .from("trusted_builders")
      .select("*, profiles:user_id(display_name, avatar_url)")
      .eq("is_active", true)
      .order("accuracy_score", { ascending: false });

    if (buildersData) {
      setBuilders(
        buildersData.map((b) => ({
          id: b.id,
          user_id: b.user_id,
          display_name: (b.profiles as { display_name?: string | null } | null)?.display_name ?? "Unknown",
          avatar_url: (b.profiles as { avatar_url?: string | null } | null)?.avatar_url ?? null,
          reputation_at_promotion: b.reputation_at_promotion,
          vote_weight: b.vote_weight,
          total_votes_cast: b.total_votes_cast,
          accuracy_score: b.accuracy_score,
          is_active: b.is_active,
          promoted_at: b.promoted_at,
        }))
      );
    }

    // Load pending reports that need trusted builder votes
    const { data: reportsData } = await supabase
      .from("user_reports")
      .select("id, reported_user_id, reporter_id, reason, details, created_at, reporter:reporter_id(display_name), reported:reported_user_id(display_name)")
      .is("resolved_at", null)
      .order("created_at", { ascending: false })
      .limit(50);

    if (reportsData) {
      // Get vote counts for each report
      const reportIds = reportsData.map((r) => r.id);
      const { data: votesData } = reportIds.length > 0
        ? await supabase
            .from("trusted_builder_votes")
            .select("report_id, vote, trusted_builder_id")
            .in("report_id", reportIds)
        : { data: [] };

      // Get my votes
      const myTrustedBuilderId = tb?.id;
      const myVotes = votesData?.filter((v) => v.trusted_builder_id === myTrustedBuilderId) || [];

      const voteCounts: Record<string, number> = {};
      votesData?.forEach((v) => {
        voteCounts[v.report_id] = (voteCounts[v.report_id] || 0) + 1;
      });

      setReports(
        reportsData.map((r) => ({
          id: r.id,
          reported_user_id: r.reported_user_id,
          reporter_id: r.reporter_id,
          reason: r.reason,
          details: r.details,
          created_at: r.created_at,
          reporter_name: (r.reporter as { display_name?: string | null } | null)?.display_name ?? "Unknown",
          reported_name: (r.reported as { display_name?: string | null } | null)?.display_name ?? "Unknown",
          vote_count: voteCounts[r.id] || 0,
          my_vote: myVotes.find((v) => v.report_id === r.id)?.vote,
        }))
      );
    }

    setLoading(false);
  };

  const castVote = async (reportId: string, vote: "uphold" | "reject" | "escalate") => {
    const { data: tb } = await supabase
      .from("trusted_builders")
      .select("id")
      .eq("user_id", user!.id)
      .eq("is_active", true)
      .single();

    if (!tb) return;

    await supabase.from("trusted_builder_votes").upsert({
      report_id: reportId,
      trusted_builder_id: tb.id,
      vote,
      notes: voteNotes || null,
    }, { onConflict: "report_id, trusted_builder_id" });

    setVoteNotes("");
    setSelectedReport(null);
    await loadData();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="w-6 h-6 border-2 rounded-full animate-spin" style={{ borderColor: "#e0dbd0", borderTopColor: "var(--color-learn)" }} />
      </div>
    );
  }

  const isAdmin = profile?.role === "admin";

  return (
    <div>
      {/* Tabs */}
      <div className="flex gap-1 mb-4">
        <button
          onClick={() => setActiveTab("reports")}
          className="px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap"
          style={activeTab === "reports" ? { background: "var(--color-learn)", color: "#fff" } : { background: "#f8f6f1", color: "#6b7c6e", border: "1px solid #e0dbd0" }}
        >
          Pending Reports ({reports.length})
        </button>
        <button
          onClick={() => setActiveTab("builders")}
          className="px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap"
          style={activeTab === "builders" ? { background: "var(--color-learn)", color: "#fff" } : { background: "#f8f6f1", color: "#6b7c6e", border: "1px solid #e0dbd0" }}
        >
          Trusted Builders ({builders.length})
        </button>
      </div>

      {/* Reports Tab */}
      {activeTab === "reports" && (
        <div className="flex flex-col gap-3">
          {!isTrustedBuilder && !isAdmin && (
            <div className="rounded-xl p-4 mb-2" style={{ background: "#fef3c7", border: "1px solid #fde68a" }}>
              <p className="text-xs" style={{ color: "#92400e" }}>
                <i className="ri-information-line mr-1" />
                You need to be a Trusted Builder to vote on reports. Earn reputation by helping the community.
              </p>
            </div>
          )}

          {reports.length === 0 ? (
            <div className="text-center py-12">
              <i className="ri-shield-check-line text-3xl mb-3" style={{ color: "#d0cbc0" }} />
              <p className="text-sm font-medium" style={{ color: "#6b7c6e" }}>No pending reports</p>
              <p className="text-xs mt-1" style={{ color: "#9aab9d" }}>All reports have been reviewed.</p>
            </div>
          ) : (
            reports.map((report) => {
              const isExpanded = selectedReport === report.id;
              const hasVoted = !!report.my_vote;

              return (
                <div
                  key={report.id}
                  className="rounded-2xl border p-4 transition-all"
                  style={{ borderColor: hasVoted ? "#e0dbd0" : "#fde68a", background: "#fff" }}
                >
                  <div
                    className="flex items-start gap-3 cursor-pointer"
                    onClick={() => setSelectedReport(isExpanded ? null : report.id)}
                  >
                    <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "rgba(220,38,38,0.08)" }}>
                      <i className="ri-flag-line text-sm" style={{ color: "#dc2626" }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-bold" style={{ color: "#1c2b1e" }}>
                          Report: {report.reason}
                        </span>
                        {hasVoted && (
                          <span className="text-[9px] px-1.5 py-0.5 rounded-full" style={{ background: "#dcfce7", color: "#166534" }}>
                            <i className="ri-check-line text-[8px] mr-0.5" /> You voted {report.my_vote}
                          </span>
                        )}
                      </div>
                      <p className="text-xs mt-1" style={{ color: "#6b7c6e" }}>
                        {report.details || "No additional details"}
                      </p>
                      <div className="flex items-center gap-2 mt-2 flex-wrap">
                        <span className="text-[10px]" style={{ color: "#9aab9d" }}>
                          Reporter: {report.reporter_name}
                        </span>
                        <span className="text-[9px]" style={{ color: "#d0cbc0" }}>·</span>
                        <span className="text-[10px]" style={{ color: "#9aab9d" }}>
                          Reported: {report.reported_name}
                        </span>
                        <span className="text-[9px]" style={{ color: "#d0cbc0" }}>·</span>
                        <span className="text-[10px]" style={{ color: "#9aab9d" }}>
                          {report.vote_count} builder{report.vote_count !== 1 ? "s" : ""} voted
                        </span>
                      </div>
                    </div>
                    <i className={`${isExpanded ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} text-sm`} style={{ color: "#9aab9d" }} />
                  </div>

                  {isExpanded && isTrustedBuilder && !hasVoted && (
                    <div className="mt-4 pt-4" style={{ borderTop: "1px solid #f0ece4" }}>
                      <p className="text-xs font-bold mb-3" style={{ color: "#1c2b1e" }}>Cast your vote:</p>
                      <div className="flex gap-2 mb-3 flex-wrap">
                        <button
                          onClick={() => castVote(report.id, "uphold")}
                          className="px-4 py-2 rounded-lg text-xs font-bold text-white cursor-pointer whitespace-nowrap"
                          style={{ background: "#dc2626" }}
                        >
                          <i className="ri-check-line mr-1" />
                          Uphold Report
                        </button>
                        <button
                          onClick={() => castVote(report.id, "reject")}
                          className="px-4 py-2 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap"
                          style={{ background: "#f8f6f1", color: "#6b7c6e", border: "1px solid #e0dbd0" }}
                        >
                          <i className="ri-close-line mr-1" />
                          Reject Report
                        </button>
                        <button
                          onClick={() => castVote(report.id, "escalate")}
                          className="px-4 py-2 rounded-lg text-xs font-bold text-white cursor-pointer whitespace-nowrap"
                          style={{ background: "#e8a020" }}
                        >
                          <i className="ri-arrow-up-line mr-1" />
                          Escalate to Mod
                        </button>
                      </div>
                      <textarea
                        value={voteNotes}
                        onChange={(e) => setVoteNotes(e.target.value)}
                        placeholder="Optional notes about your vote..."
                        maxLength={500}
                        className="w-full rounded-lg border border-gray-200 px-3 py-2 text-xs focus:border-[var(--color-success)] focus:outline-none resize-none"
                        rows={2}
                      />
                    </div>
                  )}

                  {isExpanded && hasVoted && (
                    <div className="mt-4 pt-4" style={{ borderTop: "1px solid #f0ece4" }}>
                      <p className="text-xs" style={{ color: "#6b7c6e" }}>
                        You voted to <strong>{report.my_vote}</strong> this report. Thank you for helping keep the community safe.
                      </p>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Builders Tab */}
      {activeTab === "builders" && (
        <div className="flex flex-col gap-3">
          {builders.length === 0 ? (
            <div className="text-center py-12">
              <i className="ri-shield-user-line text-3xl mb-3" style={{ color: "#d0cbc0" }} />
              <p className="text-sm font-medium" style={{ color: "#6b7c6e" }}>No trusted builders yet</p>
              <p className="text-xs mt-1" style={{ color: "#9aab9d" }}>Admins can promote high-reputation community members.</p>
            </div>
          ) : (
            builders.map((builder) => (
              <div key={builder.id} className="rounded-2xl border border-[#e0dbd0] bg-white p-4 flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-gray-200 flex-shrink-0 overflow-hidden">
                  {builder.avatar_url ? (
                    <img src={builder.avatar_url} alt="" className="w-full h-full object-cover" loading="lazy" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center" style={{ background: "var(--color-learn)" }}>
                      <i className="ri-user-3-line text-white text-sm" />
                    </div>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold" style={{ color: "#1c2b1e" }}>
                    {builder.display_name ?? "Unknown"}
                  </p>
                  <div className="flex items-center gap-3 flex-wrap">
                    <span className="text-[10px]" style={{ color: "#9aab9d" }}>
                      Rep at promotion: {builder.reputation_at_promotion}
                    </span>
                    <span className="text-[10px]" style={{ color: "#9aab9d" }}>
                      Votes cast: {builder.total_votes_cast}
                    </span>
                    <span className="text-[10px]" style={{ color: "#9aab9d" }}>
                      Accuracy: {builder.accuracy_score}%
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: `${builder.accuracy_score >= 70 ? "var(--color-success)" : builder.accuracy_score >= 50 ? "#e8a020" : "#dc2626"}15` }}>
                    <i className="ri-shield-check-line text-sm" style={{ color: builder.accuracy_score >= 70 ? "var(--color-success)" : builder.accuracy_score >= 50 ? "#e8a020" : "#dc2626" }} />
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}