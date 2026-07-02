import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { normaliseJsonbArray } from "@/lib/normaliseSupabase";

interface BuildJournalEntry {
  id: string;
  title: string;
  body: string | null;
  entry_type: string;
  photo_urls: string[];
  component_tag: string | null;
  cost_aud: number | null;
  entry_date: string;
  created_at: string;
}

interface Props {
  tripId: string;
  systemId: string | null;
  onAddEntry?: () => void;
}

const ENTRY_TYPE_META: Record<string, { icon: string; color: string; label: string }> = {
  note: { icon: "ri-sticky-note-line", color: "var(--color-warning)", label: "Note" },
  purchase: { icon: "ri-shopping-cart-line", color: "var(--color-success)", label: "Purchase" },
  install: { icon: "ri-tools-line", color: "#38bdf8", label: "Install" },
  milestone: { icon: "ri-flag-line", color: "var(--color-warning)", label: "Milestone" },
  issue: { icon: "ri-error-warning-line", color: "var(--color-danger)", label: "Issue" },
  trip: { icon: "ri-road-map-line", color: "#a78bfa", label: "Trip" },
  repair: { icon: "ri-hammer-line", color: "#fb923c", label: "Repair" },
  maintenance: { icon: "ri-settings-4-line", color: "#94a3b8", label: "Maintenance" },
};

export default function TripPhotoJournal({ tripId, systemId, onAddEntry }: Props) {
  const { user } = useAuth();
  const [entries, setEntries] = useState<BuildJournalEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      const { data, error } = await supabase
        .from("build_journal_entries")
        .select("id, title, body, entry_type, photo_urls, component_tag, cost_aud, entry_date, created_at")
        .eq("trip_id", tripId)
        .order("entry_date", { ascending: false });

      if (!error && data) {
        // Normalise JSONB photo_urls — can be null, string[], or stringified JSON
        const normalised = (data as Record<string, unknown>[]).map((row) => ({
          ...row,
          photo_urls: normaliseJsonbArray<string>(row.photo_urls),
        })) as BuildJournalEntry[];
        setEntries(normalised);
      }
      setLoading(false);
    };
    load();
  }, [tripId]);

  const entriesWithPhotos = entries.filter((e) => e.photo_urls && e.photo_urls.length > 0);
  const totalPhotos = entriesWithPhotos.reduce((sum, e) => sum + e.photo_urls.length, 0);

  if (loading) {
    return (
      <div className="rounded-2xl border p-4" style={{ background: "#fff", borderColor: "#e8e3da" }}>
        <div className="h-4 w-32 rounded animate-pulse mb-3" style={{ background: "#f0ece4" }} />
        <div className="grid grid-cols-3 gap-2">
          {[1, 2, 3].map((i) => (
            <div key={i} className="aspect-square rounded-xl animate-pulse" style={{ background: "#f0ece4" }} />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border overflow-hidden" style={{ background: "#fff", borderColor: "#e8e3da" }}>
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b" style={{ borderColor: "#f0ece4" }}>
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "rgba(249,115,22,0.10)" }}>
            <i className="ri-camera-line text-sm" style={{ color: "var(--color-warning)" }} />
          </div>
          <div>
            <p className="text-sm font-bold" style={{ color: "#1c2b1e" }}>Trip Photo Journal</p>
            <p className="text-[10px]" style={{ color: "#9a9a8a" }}>
              {entries.length} entr{entries.length === 1 ? "y" : "ies"}
              {totalPhotos > 0 && ` · ${totalPhotos} photo${totalPhotos === 1 ? "" : "s"}`}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to={`/build-journal?trip=${tripId}`}
            className="text-[10px] font-bold px-2.5 py-1.5 rounded-lg border cursor-pointer whitespace-nowrap"
            style={{ borderColor: "#e8e3da", color: "#7a8a7c" }}
          >
            View All
          </Link>
          {systemId && (
            <button
              onClick={onAddEntry}
              className="text-[10px] font-bold px-2.5 py-1.5 rounded-lg text-white cursor-pointer whitespace-nowrap"
              style={{ background: "var(--color-warning)" }}
            >
              <i className="ri-add-line mr-1" />Add
            </button>
          )}
        </div>
      </div>

      {entries.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-10 text-center px-4">
          <div className="w-12 h-12 flex items-center justify-center rounded-xl mb-3" style={{ background: "#f8f6f1" }}>
            <i className="ri-camera-off-line text-lg" style={{ color: "#c0c8c2" }} />
          </div>
          <p className="text-[11px] font-bold mb-1" style={{ color: "#1c2b1e" }}>No journal entries yet</p>
          <p className="text-[10px] max-w-xs leading-relaxed mb-3" style={{ color: "#9a9a8a" }}>
            Log photos, notes, and milestones from your trip. They&apos;ll appear here automatically.
          </p>
          {systemId && (
            <button
              onClick={onAddEntry}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-[11px] font-bold text-white cursor-pointer whitespace-nowrap"
              style={{ background: "var(--color-warning)" }}
            >
              <i className="ri-add-line" />Add First Entry
            </button>
          )}
        </div>
      ) : (
        <div className="p-4">
          {/* Photo grid */}
          {entriesWithPhotos.length > 0 && (
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 mb-4">
              {entriesWithPhotos.slice(0, 6).flatMap((entry) =>
                entry.photo_urls.slice(0, 3).map((url, idx) => (
                  <div
                    key={`${entry.id}-${idx}`}
                    className="aspect-square rounded-xl overflow-hidden relative group"
                  >
                    <img
                      src={url}
                      alt={entry.title}
                      className="w-full h-full object-cover"
                      loading="lazy"
                    />
                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors flex items-end p-2">
                      <span className="text-[9px] text-white font-bold opacity-0 group-hover:opacity-100 transition-opacity truncate">
                        {entry.title}
                      </span>
                    </div>
                  </div>
                ))
              )}
              {totalPhotos > 18 && (
                <Link
                  to={`/build-journal?trip=${tripId}`}
                  className="aspect-square rounded-xl flex items-center justify-center border cursor-pointer"
                  style={{ background: "#f8f6f1", borderColor: "#e8e3da" }}
                >
                  <span className="text-[11px] font-bold" style={{ color: "#7a8a7c" }}>+{totalPhotos - 18}</span>
                </Link>
              )}
            </div>
          )}

          {/* Entry list */}
          <div className="flex flex-col gap-2">
            {entries.slice(0, 5).map((entry) => {
              const meta = ENTRY_TYPE_META[entry.entry_type] ?? ENTRY_TYPE_META.note;
              return (
                <div
                  key={entry.id}
                  className="flex items-start gap-3 p-3 rounded-xl"
                  style={{ background: "#f8f6f1" }}
                >
                  <div
                    className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0"
                    style={{ background: `${meta.color}12` }}
                  >
                    <i className={`${meta.icon} text-[10px]`} style={{ color: meta.color }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[11px] font-bold truncate" style={{ color: "#1c2b1e" }}>{entry.title}</p>
                    {entry.body && (
                      <p className="text-[10px] leading-relaxed mt-0.5 line-clamp-2" style={{ color: "#9a9a8a" }}>
                        {entry.body}
                      </p>
                    )}
                    <div className="flex items-center gap-2 mt-1 flex-wrap">
                      <span className="text-[9px] font-bold px-1.5 py-0.5 rounded" style={{ background: `${meta.color}10`, color: meta.color }}>
                        {meta.label}
                      </span>
                      {entry.component_tag && (
                        <span className="text-[9px] px-1.5 py-0.5 rounded" style={{ background: "#e8e3da", color: "#7a8a7c" }}>
                          {entry.component_tag}
                        </span>
                      )}
                      {entry.cost_aud != null && (
                        <span className="text-[9px] font-bold" style={{ color: "#e8a020" }}>
                          ${entry.cost_aud.toLocaleString()}
                        </span>
                      )}
                      <span className="text-[9px] ml-auto" style={{ color: "#c0c8c2" }}>
                        {new Date(entry.entry_date).toLocaleDateString("en", { day: "numeric", month: "short" })}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {entries.length > 5 && (
            <Link
              to={`/build-journal?trip=${tripId}`}
              className="flex items-center justify-center gap-1.5 mt-3 py-2 rounded-xl text-[11px] font-bold border cursor-pointer whitespace-nowrap"
              style={{ borderColor: "#e8e3da", color: "#7a8a7c" }}
            >
              View all {entries.length} entries <i className="ri-arrow-right-line" />
            </Link>
          )}
        </div>
      )}
    </div>
  );
}