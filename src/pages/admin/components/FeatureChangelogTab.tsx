import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { usePalette } from "@/hooks/usePalette";

interface ChangelogEntry {
  id: string;
  feature_id: string;
  feature_label: string;
  changed_by_name: string | null;
  from_status: string | null;
  to_status: string;
  note: string | null;
  created_at: string;
}

const STATUS_COLOR: Record<string, string> = {
  live: "#22c55e",
  in_review: "#eab308",
  in_progress: "#f97316",
  coming_soon: "#a0b0a4",
  maintenance: "#ef4444",
};

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d}d ago`;
  return `${Math.floor(d / 30)}mo ago`;
}

export default function FeatureChangelogTab() {
  const palette = usePalette();
  const [entries, setEntries] = useState<ChangelogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterFeature, setFilterFeature] = useState("all");

  const accent = palette.learn;
  const border = "var(--color-border)";
  const text = "var(--color-ink)";
  const textMuted = "var(--color-ink-muted)";
  const textFaint = "var(--color-ink-faint)";
  const cardBg = "var(--color-card)";
  const sidebarBg = "var(--color-surface-muted)";

  const fetchEntries = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from("feature_changelog")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(200);
    if (data) setEntries(data as ChangelogEntry[]);
    setLoading(false);
  }, []);

  useEffect(() => { fetchEntries(); }, [fetchEntries]);

  const uniqueFeatures = [...new Set(entries.map((e) => e.feature_label))].sort();

  const filtered = filterFeature === "all"
    ? entries
    : entries.filter((e) => e.feature_label === filterFeature);

  // Group by date
  const grouped = filtered.reduce<Record<string, ChangelogEntry[]>>((acc, e) => {
    const day = new Date(e.created_at).toLocaleDateString("en-AU", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
    if (!acc[day]) acc[day] = [];
    acc[day].push(e);
    return acc;
  }, {});

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h2 className="text-lg font-extrabold" style={{ color: text }}>Feature Changelog</h2>
          <p className="text-xs mt-0.5" style={{ color: textMuted }}>
            Full audit trail — who changed each feature status and when
          </p>
        </div>
        <button
          onClick={fetchEntries}
          disabled={loading}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap disabled:opacity-50"
          style={{ border: `1px solid ${border}`, color: textMuted, background: cardBg }}
        >
          <i className={`ri-refresh-line text-xs ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {/* Feature filter */}
      <div className="flex items-center gap-2 flex-wrap">
        <select
          value={filterFeature}
          onChange={(e) => setFilterFeature(e.target.value)}
          className="px-3 py-2 rounded-xl text-xs focus:outline-none cursor-pointer"
          style={{ border: `1px solid ${border}`, color: text, background: cardBg }}
        >
          <option value="all">All features ({entries.length} changes)</option>
          {uniqueFeatures.map((f) => (
            <option key={f} value={f}>{f}</option>
          ))}
        </select>
        <span className="text-xs" style={{ color: textFaint }}>
          {filtered.length} change{filtered.length !== 1 ? "s" : ""}
        </span>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <div className="w-5 h-5 border-2 rounded-full animate-spin" style={{ borderColor: `${accent}30`, borderTopColor: accent }} />
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 rounded-xl" style={{ border: `1px solid ${border}`, background: sidebarBg }}>
          <i className="ri-history-line text-3xl" style={{ color: textFaint }} />
          <p className="text-sm mt-2" style={{ color: textMuted }}>No changelog entries yet — changes appear here as you update feature statuses</p>
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          {Object.entries(grouped).map(([day, dayEntries]) => (
            <div key={day}>
              <p className="text-[10px] font-bold uppercase tracking-widest mb-3" style={{ color: textFaint }}>{day}</p>
              <div className="flex flex-col gap-1">
                {dayEntries.map((entry) => (
                  <div
                    key={entry.id}
                    className="flex items-center gap-3 px-4 py-3 rounded-xl transition-colors"
                    style={{ background: cardBg, border: `1px solid ${border}` }}
                    onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.backgroundColor = sidebarBg; }}
                    onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.backgroundColor = cardBg; }}
                  >
                    {/* Status change arrow */}
                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      {entry.from_status && (
                        <>
                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full capitalize whitespace-nowrap"
                            style={{ background: `${STATUS_COLOR[entry.from_status] ?? textFaint}10`, color: STATUS_COLOR[entry.from_status] ?? textFaint }}>
                            {entry.from_status.replace("_", " ")}
                          </span>
                          <i className="ri-arrow-right-line text-[10px]" style={{ color: textFaint }} />
                        </>
                      )}
                      <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full capitalize whitespace-nowrap"
                        style={{ background: `${STATUS_COLOR[entry.to_status] ?? accent}15`, border: `1px solid ${STATUS_COLOR[entry.to_status] ?? accent}25`, color: STATUS_COLOR[entry.to_status] ?? accent }}>
                        {entry.to_status.replace("_", " ")}
                      </span>
                    </div>

                    {/* Feature label */}
                    <p className="text-xs font-semibold flex-1 min-w-0 truncate" style={{ color: text }}>{entry.feature_label}</p>

                    {/* Who + when */}
                    <div className="flex items-center gap-2 flex-shrink-0">
                      {entry.changed_by_name && (
                        <span className="text-[10px]" style={{ color: textFaint }}>{entry.changed_by_name}</span>
                      )}
                      <span className="text-[10px]" style={{ color: textFaint }}>{timeAgo(entry.created_at)}</span>
                    </div>

                    {/* Note */}
                    {entry.note && (
                      <span className="text-[10px] px-2 py-0.5 rounded-md truncate max-w-[160px]" style={{ background: sidebarBg, color: textMuted }}>{entry.note}</span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
