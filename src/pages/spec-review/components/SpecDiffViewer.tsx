import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";

interface SpecVersion {
  id: string;
  spec_review_id: string;
  version_number: number;
  field_name: string;
  old_value: string | null;
  new_value: string | null;
  changed_by_name: string | null;
  change_reason: string | null;
  created_at: string;
}

interface Props {
  specReviewId: string;
  accent: string;
  border: string;
  text: string;
  textMuted: string;
  textFaint: string;
  cardBg: string;
  sidebarBg: string;
}

export default function SpecDiffViewer({ specReviewId, accent, border, text, textMuted, textFaint, cardBg, sidebarBg }: Props) {
  const [versions, setVersions] = useState<SpecVersion[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchVersions = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from("spec_versions")
      .select("*")
      .eq("spec_review_id", specReviewId)
      .order("version_number", { ascending: false });
    if (data) setVersions(data as SpecVersion[]);
    setLoading(false);
  }, [specReviewId]);

  useEffect(() => { fetchVersions(); }, [fetchVersions]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-6">
        <div className="w-4 h-4 border-2 rounded-full animate-spin" style={{ borderColor: `${accent}30`, borderTopColor: accent }} />
      </div>
    );
  }

  if (versions.length === 0) {
    return (
      <div className="text-center py-4">
        <p className="text-[11px]" style={{ color: textFaint }}>No version history yet</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <p className="text-[10px] font-black uppercase tracking-widest mb-1" style={{ color: textFaint }}>Version History</p>
      {versions.map((v) => (
        <div key={v.id} className="rounded-lg p-3" style={{ background: sidebarBg, border: `1px solid ${border}` }}>
          <div className="flex items-center justify-between mb-1.5">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-black px-1.5 py-0.5 rounded" style={{ background: `${accent}15`, color: accent }}>v{v.version_number}</span>
              <span className="text-[10px] font-bold" style={{ color: textMuted }}>{v.field_name}</span>
            </div>
            <span className="text-[9px]" style={{ color: textFaint }}>
              {new Date(v.created_at).toLocaleDateString("en-AU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
            </span>
          </div>
          <div className="flex flex-col gap-1">
            {v.old_value !== null && (
              <div className="flex items-start gap-2">
                <span className="text-[9px] font-bold px-1 py-0.5 rounded flex-shrink-0" style={{ background: "rgba(239,68,68,0.1)", color: "var(--color-danger)" }}>OLD</span>
                <p className="text-[11px] line-through" style={{ color: textFaint }}>{v.old_value}</p>
              </div>
            )}
            {v.new_value !== null && (
              <div className="flex items-start gap-2">
                <span className="text-[9px] font-bold px-1 py-0.5 rounded flex-shrink-0" style={{ background: "rgba(34,197,94,0.1)", color: "var(--color-success)" }}>NEW</span>
                <p className="text-[11px] font-semibold" style={{ color: text }}>{v.new_value}</p>
              </div>
            )}
          </div>
          {v.change_reason && (
            <p className="text-[10px] mt-1.5" style={{ color: textFaint }}>
              <i className="ri-chat-1-line text-[9px] mr-1" />{v.change_reason}
            </p>
          )}
          {v.changed_by_name && (
            <p className="text-[9px] mt-1" style={{ color: textFaint }}>by {v.changed_by_name}</p>
          )}
        </div>
      ))}
    </div>
  );
}