import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

interface UserReport {
  id: string;
  reporter_id: string;
  reported_id: string;
  reason: string;
  details: string | null;
  status: "pending" | "investigating" | "resolved" | "dismissed";
  moderator_notes: string | null;
  created_at: string;
  resolved_at: string | null;
  reporter?: { display_name: string | null; avatar_url: string | null };
  reported?: { display_name: string | null; avatar_url: string | null };
}

const REASON_LABELS: Record<string, string> = {
  harassment: "Harassment",
  impersonation: "Impersonation",
  inappropriate_content: "Inappropriate Content",
  scam_spam: "Scam/Spam",
  other: "Other",
};

export default function UserReportsTab() {
  const { user } = useAuth();
  const [reports, setReports] = useState<UserReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<"all" | "pending" | "investigating" | "resolved" | "dismissed">("all");
  const [selectedReport, setSelectedReport] = useState<UserReport | null>(null);
  const [modNotes, setModNotes] = useState("");

  useEffect(() => {
    if (!user) return;
    loadReports();
  }, [user]);

  const loadReports = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("user_reports")
      .select("id, reporter_id, reported_id, reason, details, status, moderator_notes, created_at, resolved_at, reporter:reporter_id(display_name, avatar_url), reported:reported_id(display_name, avatar_url)")
      .order("created_at", { ascending: false })
      .limit(100);

    if (data) {
      setReports(data.map((r) => ({
        id: r.id,
        reporter_id: r.reporter_id,
        reported_id: r.reported_id,
        reason: r.reason,
        details: r.details,
        status: r.status as UserReport["status"],
        moderator_notes: r.moderator_notes,
        created_at: r.created_at,
        resolved_at: r.resolved_at,
        reporter: r.reporter as { display_name: string | null; avatar_url: string | null } | undefined,
        reported: r.reported as { display_name: string | null; avatar_url: string | null } | undefined,
      })));
    }
    setLoading(false);
  };

  const updateStatus = async (reportId: string, status: UserReport["status"]) => {
    const { error } = await supabase
      .from("user_reports")
      .update({ status, moderator_notes: modNotes || null, resolved_at: status === "resolved" || status === "dismissed" ? new Date().toISOString() : null })
      .eq("id", reportId);
    if (!error) {
      setModNotes("");
      setSelectedReport(null);
      await loadReports();
    }
  };

  const filtered = statusFilter === "all" ? reports : reports.filter((r) => r.status === statusFilter);

  const statusColors: Record<string, { bg: string; color: string }> = {
    pending: { bg: "rgba(232,160,32,0.08)", color: "#e8a020" },
    investigating: { bg: "rgba(56,189,248,0.08)", color: "#38bdf8" },
    resolved: { bg: "rgba(34,197,94,0.08)", color: "#16a34a" },
    dismissed: { bg: "rgba(107,124,110,0.08)", color: "#6b7c6e" },
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="w-6 h-6 border-2 rounded-full animate-spin" style={{ borderColor: "#e0dbd0", borderTopColor: "var(--color-learn)" }} />
      </div>
    );
  }

  return (
    <div>
      {/* Filters */}
      <div className="flex gap-1 mb-4">
        {(["all", "pending", "investigating", "resolved", "dismissed"] as const).map((s) => (
          <button
            key={s}
            onClick={() => setStatusFilter(s)}
            className="px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap capitalize"
            style={statusFilter === s ? { background: "var(--color-learn)", color: "#fff" } : { background: "#f8f6f1", color: "#6b7c6e", border: "1px solid #e0dbd0" }}
          >
            {s}
            {s !== "all" && <span className="ml-1.5 text-[9px]">({reports.filter((r) => r.status === s).length})</span>}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="text-center py-12">
          <i className="ri-flag-line text-3xl mb-3" style={{ color: "#d0cbc0" }} />
          <p className="text-sm font-medium" style={{ color: "#6b7c6e" }}>No reports</p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {filtered.map((report) => {
            const sc = statusColors[report.status] ?? statusColors.pending;
            return (
              <div
                key={report.id}
                className="rounded-2xl border p-4 cursor-pointer"
                style={{ borderColor: "#e0dbd0", background: selectedReport?.id === report.id ? "#faf9f6" : "#fff" }}
                onClick={() => { setSelectedReport(selectedReport?.id === report.id ? null : report); setModNotes(report.moderator_notes ?? ""); }}
              >
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 text-xs font-bold" style={{ background: "#f0ece4", color: "#6b7c6e" }}>
                    {report.reported?.avatar_url ? (
                      <img src={report.reported.avatar_url} alt="" className="w-full h-full rounded-full object-cover" loading="lazy" />
                    ) : (
                      (report.reported?.display_name ?? "?").charAt(0).toUpperCase()
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold" style={{ color: "#1c2b1e" }}>
                        {REASON_LABELS[report.reason] ?? report.reason}
                      </span>
                      <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full" style={{ background: sc.bg, color: sc.color }}>
                        {report.status}
                      </span>
                    </div>
                    <p className="text-xs mt-1" style={{ color: "#6b7c6e" }}>
                      Reported: <span className="font-semibold">{report.reported?.display_name ?? "Unknown"}</span>
                      {" · By: "}
                      <span className="font-semibold">{report.reporter?.display_name ?? "Unknown"}</span>
                    </p>
                    {report.details && (
                      <p className="text-[10px] mt-1 italic" style={{ color: "#9aab9d" }}>&ldquo;{report.details}&rdquo;</p>
                    )}
                    <p className="text-[10px] mt-1" style={{ color: "#9aab9d" }}>
                      {new Date(report.created_at).toLocaleDateString("en-AU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                    </p>
                  </div>
                </div>

                {selectedReport?.id === report.id && (
                  <div className="mt-3 pt-3" style={{ borderTop: "1px solid #f0ece4" }}>
                    <textarea
                      value={modNotes}
                      onChange={(e) => setModNotes(e.target.value)}
                      placeholder="Moderator notes..."
                      maxLength={500}
                      rows={2}
                      className="w-full px-3 py-2 rounded-xl text-xs resize-none focus:outline-none mb-2"
                      style={{ background: "#f8f6f1", border: "1px solid #e0dbd0", color: "#1c2b1e" }}
                    />
                    <div className="flex gap-2">
                      <button
                        onClick={(e) => { e.stopPropagation(); updateStatus(report.id, "investigating"); }}
                        className="px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap"
                        style={{ background: "rgba(56,189,248,0.1)", color: "#38bdf8", border: "1px solid rgba(56,189,248,0.2)" }}
                      >
                        Investigate
                      </button>
                      <button
                        onClick={(e) => { e.stopPropagation(); updateStatus(report.id, "resolved"); }}
                        className="px-3 py-1.5 rounded-lg text-xs font-bold text-white cursor-pointer whitespace-nowrap"
                        style={{ background: "var(--color-learn)" }}
                      >
                        Resolve
                      </button>
                      <button
                        onClick={(e) => { e.stopPropagation(); updateStatus(report.id, "dismissed"); }}
                        className="px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap"
                        style={{ background: "#f8f6f1", color: "#9aab9d", border: "1px solid #e0dbd0" }}
                      >
                        Dismiss
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}