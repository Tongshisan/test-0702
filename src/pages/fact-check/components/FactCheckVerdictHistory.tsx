import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";

interface VerdictRecord {
  id: string;
  reviewer_id: string;
  reviewer_name?: string;
  verdict: string;
  notes: string | null;
  source_url: string | null;
  claimed_at: string;
  completed_at: string | null;
}

interface Props {
  factCheckId: string;
  accent: string;
  border: string;
  text: string;
  textMuted: string;
  textFaint: string;
  cardBg: string;
  sidebarBg: string;
}

export default function FactCheckVerdictHistory({ factCheckId, accent, border, text, textMuted, textFaint, cardBg, sidebarBg }: Props) {
  const [verdicts, setVerdicts] = useState<VerdictRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchVerdicts = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from("fact_check_claims")
      .select("id, reviewer_id, verdict, notes, source_url, claimed_at, completed_at")
      .eq("fact_check_id", factCheckId)
      .not("verdict", "is", null)
      .order("completed_at", { ascending: false });

    if (!data) { setVerdicts([]); setLoading(false); return; }

    const reviewerIds = [...new Set(data.map((v) => v.reviewer_id))];
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, display_name")
      .in("id", reviewerIds);

    const nameMap = new Map<string, string>();
    (profiles ?? []).forEach((p) => nameMap.set(p.id, p.display_name ?? "Unknown"));

    setVerdicts(data.map((v) => ({ ...v, reviewer_name: nameMap.get(v.reviewer_id) ?? "Unknown" })) as VerdictRecord[]);
    setLoading(false);
  }, [factCheckId]);

  useEffect(() => { fetchVerdicts(); }, [fetchVerdicts]);

  if (loading) {
    return (
      <div className="flex items-center gap-2 py-2">
        <div className="w-4 h-4 border-2 rounded-full animate-spin" style={{ borderColor: `${accent}30`, borderTopColor: accent }} />
        <span className="text-[10px]" style={{ color: textFaint }}>Loading verdict history...</span>
      </div>
    );
  }

  if (verdicts.length === 0) return null;

  return (
    <div className="rounded-lg p-3 flex flex-col gap-2" style={{ background: sidebarBg, border: `1px solid ${border}` }}>
      <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: textFaint }}>Previous Verdicts</p>
      {verdicts.map((v) => (
        <div key={v.id} className="flex flex-col gap-1 rounded-md p-2" style={{ background: cardBg, border: `1px solid ${border}` }}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold" style={{ color: text }}>{v.reviewer_name}</span>
              <span
                className="text-[8px] font-bold px-1.5 py-0.5 rounded-full"
                style={{
                  background: v.verdict === "confirmed" ? "#fef2f2" : v.verdict === "disputed" ? "#f0fdf4" : "#fffbeb",
                  border: `1px solid ${v.verdict === "confirmed" ? "#fecaca" : v.verdict === "disputed" ? "#bbf7d0" : "#fde68a"}`,
                  color: v.verdict === "confirmed" ? "#dc2626" : v.verdict === "disputed" ? "#16a34a" : "#d97706",
                }}
              >
                {v.verdict}
              </span>
            </div>
            <span className="text-[9px]" style={{ color: textFaint }}>
              {v.completed_at ? new Date(v.completed_at).toLocaleDateString("en-AU", { day: "numeric", month: "short" }) : "Pending"}
            </span>
          </div>
          {v.notes && <p className="text-[10px] leading-relaxed" style={{ color: textMuted }}>{v.notes}</p>}
          {v.source_url && (
            <a href={v.source_url} target="_blank" rel="noopener noreferrer" className="text-[10px] flex items-center gap-1 truncate" style={{ color: accent }}>
              <i className="ri-link-m text-[9px]" />{v.source_url}
            </a>
          )}
        </div>
      ))}
    </div>
  );
}