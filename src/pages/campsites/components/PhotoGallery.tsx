import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";

interface CampsitePhoto {
  id: string;
  url: string;
  photo_type: string;
  label: string;
  source: "ai" | "community";
  caption: string | null;
  yield_pct: number | null;
  panel_watts: number | null;
  battery_ah: number | null;
  uploaded_by: string | null;
  created_at: string;
}

const PHOTO_TYPE_TABS = [
  { key: "all", label: "All", icon: "ri-gallery-line" },
  { key: "site_view", label: "Campsite", icon: "ri-tent-line" },
  { key: "surroundings", label: "Surroundings", icon: "ri-landscape-line" },
  { key: "access_road", label: "Access Road", icon: "ri-road-map-line" },
  { key: "facilities", label: "Facilities", icon: "ri-community-line" },
  { key: "solar_setup", label: "Solar Proof", icon: "ri-sun-line" },
];

const SOURCE_BADGE: Record<string, { text: string; bg: string; color: string }> = {
  ai: { text: "AI", bg: "rgba(160,176,164,0.12)", color: "#7a8a7c" },
  community: { text: "Community", bg: "rgba(34,197,94,0.12)", color: "var(--color-success)" },
};

interface Props {
  campsiteId: string;
  campsiteName: string;
}

export default function PhotoGallery({ campsiteId, campsiteName }: Props) {
  const [photos, setPhotos] = useState<CampsitePhoto[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("all");
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxIdx, setLightboxIdx] = useState(0);

  useEffect(() => {
    setLoading(true);
    supabase
      .from("campsite_photos")
      .select("id, url, photo_type, label, source, caption, yield_pct, panel_watts, battery_ah, uploaded_by, created_at")
      .eq("campsite_id", campsiteId)
      .eq("status", "approved")
      .order("created_at", { ascending: false })
      .then(({ data, error }) => {
        if (!error && data) {
          setPhotos(data as CampsitePhoto[]);
        }
        setLoading(false);
      });
  }, [campsiteId]);

  const filteredPhotos = activeTab === "all"
    ? photos
    : photos.filter((p) => p.photo_type === activeTab);

  const tabCounts = PHOTO_TYPE_TABS.map((tab) => ({
    ...tab,
    count: tab.key === "all" ? photos.length : photos.filter((p) => p.photo_type === tab.key).length,
  }));

  const openLightbox = (idx: number) => {
    setLightboxIdx(idx);
    setLightboxOpen(true);
  };

  const navigateLightbox = useCallback((dir: number) => {
    setLightboxIdx((prev) => {
      const next = prev + dir;
      if (next < 0) return filteredPhotos.length - 1;
      if (next >= filteredPhotos.length) return 0;
      return next;
    });
  }, [filteredPhotos.length]);

  // Keyboard navigation
  useEffect(() => {
    if (!lightboxOpen) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightboxOpen(false);
      if (e.key === "ArrowLeft") navigateLightbox(-1);
      if (e.key === "ArrowRight") navigateLightbox(1);
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [lightboxOpen, navigateLightbox]);

  if (loading) {
    return (
      <div className="rounded-2xl p-4 border" style={{ background: "#fff", borderColor: "#e8e3da" }}>
        <div className="flex items-center gap-2 mb-3">
          <div className="h-3 w-24 rounded animate-pulse" style={{ background: "#e8e3da" }} />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div className="h-32 rounded-xl animate-pulse" style={{ background: "#f0ece4" }} />
          <div className="h-32 rounded-xl animate-pulse" style={{ background: "#f0ece4" }} />
        </div>
      </div>
    );
  }

  if (photos.length === 0) {
    return (
      <div className="rounded-2xl p-4 border" style={{ background: "#fff", borderColor: "#e8e3da" }}>
        <div className="flex items-center gap-2 mb-2">
          <i className="ri-image-line text-sm" style={{ color: "#a0b0a4" }} />
          <p className="text-[10px] font-black uppercase tracking-wider" style={{ color: "#a0b0a4" }}>Photos</p>
        </div>
        <p className="text-[11px]" style={{ color: "#9a9a8a" }}>
          No photos yet. AI-generated images will appear after seeding, or community members can upload real photos.
        </p>
      </div>
    );
  }

  return (
    <>
      <div className="rounded-2xl border overflow-hidden" style={{ background: "#fff", borderColor: "#e8e3da" }}>
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b" style={{ borderColor: "#f0ece4" }}>
          <div className="flex items-center gap-2">
            <i className="ri-image-line text-sm" style={{ color: "#7a8a7c" }} />
            <p className="text-[10px] font-black uppercase tracking-wider" style={{ color: "#a0b0a4" }}>Photo Gallery</p>
          </div>
          <span className="text-[10px] font-semibold" style={{ color: "#9a9a8a" }}>
            {photos.length} photo{photos.length !== 1 ? "s" : ""}
          </span>
        </div>

        {/* Filter tabs */}
        <div className="px-4 pt-3 pb-2 flex items-center gap-1.5 flex-wrap overflow-x-auto">
          {tabCounts.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-[10px] font-semibold cursor-pointer whitespace-nowrap transition-all"
              style={activeTab === tab.key
                ? { background: "rgba(249,115,22,0.10)", border: "1px solid rgba(249,115,22,0.25)", color: "#f97316" }
                : { background: "#f8f6f1", border: "1px solid #e8e3da", color: "#7a8a7c" }
              }
            >
              <i className={`${tab.icon} text-[9px]`} />
              {tab.label}
              {tab.count > 0 && (
                <span className="text-[9px] font-bold ml-0.5" style={{ color: activeTab === tab.key ? "#f97316" : "#a0b0a4" }}>
                  ({tab.count})
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Photo grid */}
        <div className="px-4 pb-4">
          {filteredPhotos.length === 0 ? (
            <p className="text-[11px] py-4 text-center" style={{ color: "#9a9a8a" }}>
              No {PHOTO_TYPE_TABS.find((t) => t.key === activeTab)?.label.toLowerCase()} photos yet.
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              {filteredPhotos.map((photo, idx) => (
                <button
                  key={photo.id}
                  onClick={() => openLightbox(idx)}
                  className="relative rounded-xl overflow-hidden cursor-pointer block w-full text-left"
                  style={{ aspectRatio: "4/3" }}
                >
                  <img
                    src={photo.url}
                    alt={`${campsiteName} — ${photo.label}`}
                    className="w-full h-full object-cover object-top"
                    loading="lazy"
                  />
                  {/* Label badge */}
                  <div
                    className="absolute bottom-2 left-2 flex items-center gap-1 px-2 py-0.5 rounded-full"
                    style={{ background: "color-mix(in srgb, #0000.55)", backdropFilter: "blur(6px)" }}
                  >
                    <i class={`${PHOTO_TYPE_TABS.find((t) => t.key === photo.photo_type)?.icon ?? "ri-image-line"} text-[8px] text-white`} />
                    <span className="text-[9px] font-bold text-white">{photo.label}</span>
                  </div>
                  {/* Source badge */}
                  <div
                    className="absolute top-2 right-2 flex items-center gap-1 px-1.5 py-0.5 rounded-full"
                    style={{ background: SOURCE_BADGE[photo.source]?.bg ?? "color-mix(in srgb, #0000.4)", backdropFilter: "blur(6px)" }}
                  >
                    <span className="text-[8px] font-bold" style={{ color: SOURCE_BADGE[photo.source]?.color ?? "#fff" }}>
                      {SOURCE_BADGE[photo.source]?.text ?? photo.source}
                    </span>
                  </div>
                  {/* Solar overlay for solar_setup photos */}
                  {photo.photo_type === "solar_setup" && photo.yield_pct != null && (
                    <div
                      className="absolute top-2 left-2 flex items-center gap-1 px-2 py-0.5 rounded-full"
                      style={{ background: "rgba(34,197,94,0.85)", backdropFilter: "blur(4px)" }}
                    >
                      <i className="ri-sun-line text-[8px] text-white" />
                      <span className="text-[9px] font-bold text-white">{photo.yield_pct}% yield</span>
                    </div>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Lightbox */}
      {lightboxOpen && filteredPhotos.length > 0 && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center"
          style={{ background: "color-mix(in srgb, #0000.88)", backdropFilter: "blur(8px)" }}
          onClick={() => setLightboxOpen(false)}
        >
          {/* Close */}
          <button
            onClick={() => setLightboxOpen(false)}
            className="absolute top-4 right-4 w-10 h-10 flex items-center justify-center rounded-full cursor-pointer z-10"
            style={{ background: "rgba(255,255,255,0.15)" }}
          >
            <i className="ri-close-line text-white text-lg" />
          </button>

          {/* Nav arrows */}
          {filteredPhotos.length > 1 && (
            <>
              <button
                onClick={(e) => { e.stopPropagation(); navigateLightbox(-1); }}
                className="absolute left-4 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center rounded-full cursor-pointer z-10"
                style={{ background: "rgba(255,255,255,0.15)" }}
              >
                <i className="ri-arrow-left-s-line text-white text-xl" />
              </button>
              <button
                onClick={(e) => { e.stopPropagation(); navigateLightbox(1); }}
                className="absolute right-4 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center rounded-full cursor-pointer z-10"
                style={{ background: "rgba(255,255,255,0.15)" }}
              >
                <i className="ri-arrow-right-s-line text-white text-xl" />
              </button>
            </>
          )}

          {/* Image */}
          <div className="flex flex-col items-center max-w-4xl max-h-[85vh] px-4" onClick={(e) => e.stopPropagation()}>
            <img
              src={filteredPhotos[lightboxIdx].url}
              alt={`${campsiteName} — ${filteredPhotos[lightboxIdx].label}`}
              className="max-w-full max-h-[70vh] object-contain rounded-xl"
            />

            {/* Info bar */}
            <div className="mt-3 flex items-center gap-3 flex-wrap justify-center">
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full" style={{ background: "rgba(255,255,255,0.12)" }}>
                <i className={`${PHOTO_TYPE_TABS.find((t) => t.key === filteredPhotos[lightboxIdx].photo_type)?.icon ?? "ri-image-line"} text-[10px] text-white`} />
                <span className="text-[11px] font-bold text-white">{filteredPhotos[lightboxIdx].label}</span>
              </div>
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full" style={{ background: SOURCE_BADGE[filteredPhotos[lightboxIdx].source]?.bg ?? "rgba(255,255,255,0.12)" }}>
                <span className="text-[10px] font-bold" style={{ color: SOURCE_BADGE[filteredPhotos[lightboxIdx].source]?.color ?? "#fff" }}>
                  {SOURCE_BADGE[filteredPhotos[lightboxIdx].source]?.text ?? filteredPhotos[lightboxIdx].source}
                </span>
              </div>
              {filteredPhotos[lightboxIdx].photo_type === "solar_setup" && filteredPhotos[lightboxIdx].yield_pct != null && (
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full" style={{ background: "rgba(34,197,94,0.25)" }}>
                  <i className="ri-sun-line text-[10px] text-white" />
                  <span className="text-[11px] font-bold text-white">{filteredPhotos[lightboxIdx].yield_pct}% yield</span>
                  {filteredPhotos[lightboxIdx].panel_watts && (
                    <span className="text-[10px] text-white/70">· {filteredPhotos[lightboxIdx].panel_watts}W</span>
                  )}
                  {filteredPhotos[lightboxIdx].battery_ah && (
                    <span className="text-[10px] text-white/70">· {filteredPhotos[lightboxIdx].battery_ah}Ah</span>
                  )}
                </div>
              )}
              {filteredPhotos[lightboxIdx].caption && (
                <p className="text-[11px] text-white/60 text-center w-full mt-1">
                  {filteredPhotos[lightboxIdx].caption}
                </p>
              )}
            </div>

            {/* Dot indicators */}
            {filteredPhotos.length > 1 && (
              <div className="flex gap-1.5 mt-3">
                {filteredPhotos.map((_, i) => (
                  <button
                    key={i}
                    onClick={() => setLightboxIdx(i)}
                    className="w-2 h-2 rounded-full cursor-pointer transition-all"
                    style={{ background: i === lightboxIdx ? "#fff" : "rgba(255,255,255,0.3)" }}
                  />
                ))}
              </div>
            )}

            {/* Counter */}
            <p className="text-[10px] text-white/40 mt-2">
              {lightboxIdx + 1} of {filteredPhotos.length}
            </p>
          </div>
        </div>
      )}
    </>
  );
}