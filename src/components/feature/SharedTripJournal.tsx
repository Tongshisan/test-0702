/**
 * SharedTripJournal — Build photo stories and trip memories
 *
 * Not a photo gallery. Not a blog. A living memory book that:
 *   - Automatically creates stories from your trip check-ins
 *   - Lets you add photos, notes, and moments
 *   - Shares with the community (optional)
 *   - Becomes a keepsake of your off-grid journey
 *
 * Embodies the "Friend" and "Travel Guide" personas.
 */

import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import { usePalette } from "@/hooks/usePalette";

interface JournalStory {
  id: string;
  tripId: string;
  tripName: string;
  coverPhoto: string | null;
  entryCount: number;
  photoCount: number;
  lastEntryDate: string;
  isPublic: boolean;
  previewEntries: Array<{
    id: string;
    title: string;
    photoUrl: string | null;
    locationName: string;
    date: string;
  }>;
}

interface Props {
  systemId?: string | null;
  limit?: number;
}

export default function SharedTripJournal({ systemId, limit = 3 }: Props) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const palette = usePalette();
  const [stories, setStories] = useState<JournalStory[]>([]);
  const [loading, setLoading] = useState(true);
  const [hoveredStory, setHoveredStory] = useState<string | null>(null);

  const loadStories = useCallback(async () => {
    if (!user) { setLoading(false); return; }

    try {
      // Fetch trips with journal entries
      const { data: trips } = await supabase
        .from("trips")
        .select("id, name, is_public")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(limit);

      if (!trips || trips.length === 0) { setLoading(false); return; }

      const storyData: JournalStory[] = [];

      for (const trip of trips) {
        // Fetch journal entries for this trip
        const { data: entries } = await supabase
          .from("trip_journal_entries")
          .select("id, title, location_name, created_at, photos")
          .eq("trip_id", trip.id)
          .order("created_at", { ascending: false })
          .limit(4);

        if (!entries || entries.length === 0) continue;

        const previewEntries = entries.slice(0, 3).map((e) => ({
          id: e.id as string,
          title: (e.title as string) || "Untitled",
          photoUrl: ((e.photos as string[] | null)?.[0]) ?? null,
          locationName: (e.location_name as string) || "Unknown location",
          date: new Date(e.created_at as string).toLocaleDateString("en", { day: "numeric", month: "short" }),
        }));

        const photoCount = entries.reduce((count, e) => count + ((e.photos as string[] | null)?.length ?? 0), 0);

        storyData.push({
          id: trip.id as string,
          tripId: trip.id as string,
          tripName: (trip.name as string) || "Untitled Trip",
          coverPhoto: previewEntries[0]?.photoUrl ?? null,
          entryCount: entries.length,
          photoCount,
          lastEntryDate: previewEntries[0]?.date ?? "",
          isPublic: (trip.is_public as boolean) ?? false,
          previewEntries,
        });
      }

      setStories(storyData);
    } catch {
      // Silent fail
    } finally {
      setLoading(false);
    }
  }, [user, limit]);

  useEffect(() => {
    loadStories();
  }, [loadStories]);

  if (!user || loading) return null;
  if (stories.length === 0) return null;

  return (
    <div className="rounded-2xl border p-4" style={{ background: "#fff", borderColor: "var(--color-border-light)" }}>
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 flex items-center justify-center rounded-lg" style={{ background: `${palette.premium}10` }}>
            <i className="ri-book-open-line text-xs" style={{ color: palette.premium }} />
          </div>
          <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Trip Memories</p>
        </div>
        <button
          onClick={() => navigate("/build-journal")}
          className="text-[10px] font-semibold cursor-pointer"
          style={{ color: palette.premium }}
        >
          All journals →
        </button>
      </div>

      <div className="flex flex-col gap-3">
        {stories.map((story) => {
          const isHovered = hoveredStory === story.id;
          return (
            <button
              key={story.id}
              onClick={() => navigate(`/trip-planner?trip=${story.tripId}&tab=journal`)}
              onMouseEnter={() => setHoveredStory(story.id)}
              onMouseLeave={() => setHoveredStory(null)}
              className="flex items-start gap-3 p-3 rounded-xl text-left cursor-pointer transition-all w-full"
              style={{
                background: isHovered ? `${palette.premium}06` : "var(--color-surface-subtle)",
                border: `1px solid ${isHovered ? `${palette.premium}25` : "var(--color-border-light)"}`,
                transform: isHovered ? "translateY(-1px)" : "translateY(0)",
              }}
            >
              {/* Cover photo or placeholder */}
              <div className="w-14 h-14 rounded-xl flex-shrink-0 overflow-hidden" style={{ background: `${palette.premium}10` }}>
                {story.coverPhoto ? (
                  <img
                    src={story.coverPhoto}
                    alt={story.tripName}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <i className="ri-image-line text-lg" style={{ color: `${palette.premium}40` }} />
                  </div>
                )}
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-0.5">
                  <p className="text-xs font-semibold truncate" style={{ color: "var(--color-ink)" }}>{story.tripName}</p>
                  {story.isPublic && (
                    <span className="text-[8px] px-1 py-0.5 rounded-full font-bold" style={{ background: `${palette.connect}10`, color: palette.connect }}>
                      Public
                    </span>
                  )}
                </div>
                <p className="text-[10px] mb-1.5" style={{ color: "var(--color-ink-faint)" }}>
                  {story.entryCount} entries · {story.photoCount} photos · {story.lastEntryDate}
                </p>

                {/* Photo strip */}
                {story.previewEntries.length > 0 && (
                  <div className="flex items-center gap-1">
                    {story.previewEntries.slice(0, 3).map((entry, i) => (
                      <div
                        key={entry.id}
                        className="w-6 h-6 rounded-md overflow-hidden flex-shrink-0"
                        style={{ background: `${palette.premium}10`, marginLeft: i > 0 ? "-4px" : "0", border: "2px solid #fff" }}
                      >
                        {entry.photoUrl ? (
                          <img src={entry.photoUrl} alt={entry.title} className="w-full h-full object-cover" loading="lazy" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center">
                            <i className="ri-map-pin-line text-[8px]" style={{ color: `${palette.premium}50` }} />
                          </div>
                        )}
                      </div>
                    ))}
                    {story.previewEntries.length > 3 && (
                      <span className="text-[9px] ml-1" style={{ color: "var(--color-ink-faint)" }}>
                        +{story.previewEntries.length - 3}
                      </span>
                    )}
                  </div>
                )}
              </div>

              <i className="ri-arrow-right-s-line text-sm flex-shrink-0" style={{ color: "var(--color-ink-faint)" }} />
            </button>
          );
        })}
      </div>

      {/* Create new memory prompt */}
      <button
        onClick={() => navigate("/trip-planner")}
        className="w-full mt-3 flex items-center justify-center gap-1.5 py-2 rounded-xl text-[10px] font-bold border border-dashed cursor-pointer transition-all"
        style={{ borderColor: "var(--color-border-light)", color: "var(--color-ink-faint)" }}
      >
        <i className="ri-add-line" />
        Plan a new trip
      </button>
    </div>
  );
}