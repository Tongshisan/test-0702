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
  accent: string;
  border: string;
  text: string;
  textMuted: string;
  textFaint: string;
  cardBg: string;
  sidebarBg: string;
}

export default function SpecVersionHistory({ accent, border, text, textMuted, textFaint, cardBg, sidebarBg }: Props) {
  const [versions, setVersions] = useState<SpecVersion[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterField, setFilterField] = useState<string>("all");
  const [search, setSearch] = useState("");

  const fetchVersions = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from("spec_versions")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(100);
    if (data) setVersions(data as SpecVersion[]);
    setLoading(false);
  }, []);

  useEffect(() => { fetchVersions(); }, [fetchVersions]);

  const allFields = Array.from(new Set(versions.map((v) => v.field_name))).sort();

  const filtered = versions.filter((v) => {
    if (filterField !== "all" && v.field_name !== filterField) return false;
    if (search) {
      const q = search.toLowerCase();
      return (
        (v.old_value ?? "").toLowerCase().includes(q) ||
        (v.new_value ?? "").toLowerCase().includes(q) ||
        (v.changed_by_name ?? "").toLowerCase().includes(q) ||
        v.field_name.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="text-lg font-extrabold" style={{ color: text }}>Spec Version History</h2>
        <p className="text-xs mt-0.5" style={{ color: textMuted }}>Track every change made to product specifications over time</p>
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        <div className="relative flex-1 min-w-[200px]">
          <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-xs" style={{ color: textFaint }} />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search changes..." className="w-full pl-8 pr-8 py-2 rounded-xl text-xs focus:outline-none" style={{ border: `1px solid ${border}`, color: text, background: cardBg }} />
        </div>
        <select value={filterField} onChange={(e) => setFilterField(e.target.value)} className="rounded-xl px-3 py-2 text-xs focus:outline-none" style={{ border: `1px solid ${border}`, color: text, background: cardBg }}>
          <option value="all">All fields</option>
          {allFields.map((f) => <option key={f} value={f}>{f}</option>)}
        </select>
        <button onClick={fetchVersions} disabled={loading} className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap disabled:opacity-50" style={{ border: `1px solid ${border}`, color: textMuted, background: cardBg }}>
          <i className={`ri-refresh-line text-xs ${loading ? "animate-spin" : ""}`} />Refresh
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <div className="w-5 h-5 border-2 rounded-full animate-spin" style={{ borderColor: `${accent}30`, borderTopColor: accent }} />
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 gap-3">
          <div className="w-12 h-12 flex items-center justify-center rounded-2xl" style={{ background: sidebarBg }}>
            <i className="ri-history-line text-2xl" style={{ color: textFaint }} />
          </div>
          <p className="text-sm font-medium" style={{ color: textMuted }}>No version history yet</p>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {filtered.map((v) => (
            <div key={v.id} className="rounded-xl p-4" style={{ background: cardBg, border: `1px solid ${border}` }}>
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-black px-1.5 py-0.5 rounded" style={{ background: `${accent}15`, color: accent }}>v{v.version_number}</span>
                  <span className="text-xs font-bold" style={{ color: text }}>{v.field_name}</span>
                </div>
                <span className="text-[10px]" style={{ color: textFaint }}>
                  {new Date(v.created_at).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}
                </span>
              </div>
              <div className="flex flex-col gap-1.5">
                {v.old_value !== null && (
                  <div className="flex items-start gap-2 rounded-lg p-2" style={{ background: "rgba(239,68,68,0.05)", border: "1px solid rgba(239,68,68,0.15)" }}>
                    <span className="text-[9px] font-bold px-1 py-0.5 rounded flex-shrink-0" style={{ background: "rgba(239,68,68,0.1)", color: "#ef4444" }}>BEFORE</span>
                    <p className="text-xs" style={{ color: textMuted }}>{v.old_value}</p>
                  </div>
                )}
                {v.new_value !== null && (
                  <div className="flex items-start gap-2 rounded-lg p-2" style={{ background: "rgba(34,197,94,0.05)", border: "1px solid rgba(34,197,94,0.15)" }}>
                    <span className="text-[9px] font-bold px-1 py-0.5 rounded flex-shrink-0" style={{ background: "rgba(34,197,94,0.1)", color: "var(--color-success)" }}>AFTER</span>
                    <p className="text-xs font-semibold" style={{ color: text }}>{v.new_value}</p>
                  </div>
                )}
              </div>
              <div className="flex items-center gap-3 mt-2 flex-wrap">
                {v.changed_by_name && <span className="text-[10px]" style={{ color: textFaint }}>by {v.changed_by_name}</span>}
                {v.change_reason && <span className="text-[10px]" style={{ color: textMuted }}><i className="ri-chat-1-line text-[9px] mr-1" />{v.change_reason}</span>}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}