import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

interface Claim {
  id: string;
  fact_check_id: string;
  verdict: string | null;
  notes: string | null;
  source_url: string | null;
  claimed_at: string;
  completed_at: string | null;
  fact_checks?: { page_label: string; severity: string; status: string };
}

interface Props {
  accent: string; border: string; text: string; textMuted: string; textFaint: string; cardBg: string; sidebarBg: string;
}

export default function FactCheckerHistory({ accent, border, text, textMuted, textFaint, cardBg, sidebarBg }: Props) {
  const { user } = useAuth();
  const [claims, setClaims] = useState<Claim[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user) return;
    const { data } = await supabase
      .from("fact_check_claims")
      .select("*, fact_checks(page_label, severity, status)")
      .eq("reviewer_id", user.id)
      .order("created_at", { ascending: false })
      .limit(50);
    setClaims((data ?? []) as Claim[]);
    setLoading(false);
  }, [user]);

  useEffect(() => { load(); }, [load]);

  const total = claims.length;
  const completed = claims.filter((c) => c.verdict).length;
  const confirmed = claims.filter((c) => c.verdict === "confirmed").length;
  const disputed = claims.filter((c) => c.verdict === "disputed").length;

  return (
    <div className="flex flex-col gap-5">
      {/* Stats strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: "Total claimed", value: total, icon: "ri-hand-coin-line" },
          { label: "Completed", value: completed, icon: "ri-check-double-line" },
          { label: "Confirmed wrong", value: confirmed, icon: "ri-close-circle-line" },
          { label: "Disputed", value: disputed, icon: "ri-shield-check-line" },
        ].map(({ label, value, icon }) => (
          <div key={label} className="rounded-xl p-4" style={{ background: cardBg, border: `1px solid ${border}` }}>
            <div className="w-8 h-8 flex items-center justify-center rounded-lg mb-2" style={{ background: `${accent}12` }}>
              <i className={`${icon} text-sm`} style={{ color: accent }} />
            </div>
            <p className="text-xl font-black" style={{ color: text }}>{value}</p>
            <p className="text-xs" style={{ color: textMuted }}>{label}</p>
          </div>
        ))}
      </div>

      {loading ? (
        <div className="flex flex-col gap-2">{[1, 2, 3].map((i) => <div key={i} className="h-16 rounded-xl animate-pulse" style={{ background: sidebarBg }} />)}</div>
      ) : claims.length === 0 ? (
        <div className="flex flex-col items-center py-14 rounded-2xl" style={{ border: `1px solid ${border}`, background: sidebarBg }}>
          <i className="ri-history-line text-3xl mb-3" style={{ color: textFaint }} />
          <p className="font-semibold text-sm" style={{ color: textMuted }}>No history yet</p>
          <p className="text-xs mt-1" style={{ color: textFaint }}>Your reviewed fact checks will appear here</p>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {claims.map((claim) => (
            <div key={claim.id} className="rounded-xl p-3 flex items-center gap-3" style={{ background: cardBg, border: `1px solid ${border}` }}>
              <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0"
                style={{ background: claim.verdict === "confirmed" ? "#fef2f2" : claim.verdict === "disputed" ? "#f0fdf4" : `${accent}10`, border: `1px solid ${claim.verdict === "confirmed" ? "#fecaca" : claim.verdict === "disputed" ? "#bbf7d0" : `${accent}20`}` }}>
                <i className={`${claim.verdict === "confirmed" ? "ri-close-circle-line text-[var(--color-danger)]" : claim.verdict === "disputed" ? "ri-shield-check-line text-[var(--color-success)]" : claim.verdict ? "ri-information-line" : "ri-time-line"} text-xs`}
                  style={!claim.verdict ? { color: textFaint } : {}} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold truncate" style={{ color: text }}>{claim.fact_checks?.page_label ?? "Unknown page"}</p>
                <p className="text-[10px]" style={{ color: textFaint }}>
                  {claim.verdict ? `Verdict: ${claim.verdict}` : "Claimed — awaiting verdict"}
                  {claim.completed_at && ` · ${new Date(claim.completed_at).toLocaleDateString("en-AU", { day: "numeric", month: "short" })}`}
                </p>
              </div>
              {claim.fact_checks?.status && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full flex-shrink-0"
                  style={{ background: claim.fact_checks.status === "corrected" ? "#f0fdf4" : claim.fact_checks.status === "dismissed" ? "#f9fafb" : `${accent}10`, color: claim.fact_checks.status === "corrected" ? "#16a34a" : claim.fact_checks.status === "dismissed" ? "#6b7280" : accent }}>
                  {claim.fact_checks.status}
                </span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
