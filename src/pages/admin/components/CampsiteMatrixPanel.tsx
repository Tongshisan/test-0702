import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { SEED_REGIONS } from "./seeding/seedingConfig";

interface Campsite {
  id: string;
  name: string;
  country: string;
  type: string;
  lat: number;
  lng: number;
  solar_score: number | null;
  photo_url: string | null;
  photo_source: string | null;
  stale_flagged: boolean;
  is_free: boolean | null;
  location_name: string | null;
  seeded_at: string | null;
}

interface PreviewCampsite extends Campsite {
  facilities: string[] | null;
  avg_sun_hours: number | null;
  completeness_score: number | null;
  osm_id: string | null;
}

const PAGE_SIZE = 40;

const TYPE_COLORS: Record<string, { bg: string; text: string }> = {
  free: { bg: "color-mix(in srgb, var(--color-success) 15%, transparent)", text: "var(--color-success)" },
  national_park: { bg: "color-mix(in srgb, var(--color-warning) 15%, transparent)", text: "var(--color-warning)" },
  caravan_park: { bg: "color-mix(in srgb, var(--color-info) 15%, transparent)", text: "var(--color-info)" },
};

function typeColor(type: string) {
  return TYPE_COLORS[type] ?? { bg: "#f0ece4", text: "#7a8a7c" };
}

function solarColor(score: number | null) {
  if (score == null) return "#a0b0a4";
  if (score >= 70) return "var(--color-success)";
  if (score >= 40) return "var(--color-warning)";
  return "var(--color-danger)";
}

export default function CampsiteMatrixPanel() {
  const [campsites, setCampsites] = useState<Campsite[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  const [filterCountry, setFilterCountry] = useState<string>("");
  const [filterType, setFilterType] = useState<string>("");
  const [showMissingPhotos, setShowMissingPhotos] = useState(false);
  const [showStale, setShowStale] = useState(false);
  const [previewCampsite, setPreviewCampsite] = useState<PreviewCampsite | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  const loadCampsites = useCallback(async () => {
    setLoading(true);
    let query = supabase
      .from("campsites")
      .select("id, name, country, type, lat, lng, solar_score, photo_url, photo_source, stale_flagged, is_free, location_name, seeded_at", { count: "exact" })
      .order("seeded_at", { ascending: false })
      .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);

    if (filterCountry) query = query.eq("country", filterCountry);
    if (filterType) query = query.eq("type", filterType);
    if (showMissingPhotos) query = query.is("photo_url", null);
    if (showStale) query = query.eq("stale_flagged", true);

    const { data, error, count } = await query;
    if (error) {
      console.error("Failed to load campsites:", error);
    } else {
      setCampsites(data ?? []);
      setTotalCount(count ?? 0);
    }
    setLoading(false);
  }, [page, filterCountry, filterType, showMissingPhotos, showStale]);

  useEffect(() => {
    loadCampsites();
  }, [loadCampsites]);

  async function openPreview(campsite: Campsite) {
    setPreviewLoading(true);
    setPreviewCampsite(null);
    const { data } = await supabase
      .from("campsites")
      .select("id, name, country, type, lat, lng, solar_score, photo_url, photo_source, stale_flagged, is_free, location_name, seeded_at, facilities, avg_sun_hours, completeness_score, osm_id")
      .eq("id", campsite.id)
      .maybeSingle();
    if (data) setPreviewCampsite(data as PreviewCampsite);
    setPreviewLoading(false);
  }

  const totalPages = Math.ceil(totalCount / PAGE_SIZE);
  const countries = [...new Set(SEED_REGIONS.map((r) => r.country))];
  const types = ["free", "national_park", "caravan_park"];

  return (
    <div className="flex flex-col gap-4">
      {/* Filters */}
      <div className="flex items-center gap-2 flex-wrap">
        <select
          value={filterCountry}
          onChange={(e) => { setFilterCountry(e.target.value); setPage(0); }}
          className="text-xs font-bold px-3 py-2 rounded-lg border cursor-pointer"
          style={{ background: "#fff", borderColor: "#e8e3da", color: "var(--color-ink)" }}
        >
          <option value="">All countries</option>
          {countries.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <select
          value={filterType}
          onChange={(e) => { setFilterType(e.target.value); setPage(0); }}
          className="text-xs font-bold px-3 py-2 rounded-lg border cursor-pointer"
          style={{ background: "#fff", borderColor: "#e8e3da", color: "var(--color-ink)" }}
        >
          <option value="">All types</option>
          {types.map((t) => <option key={t} value={t}>{t.replace(/_/g, " ")}</option>)}
        </select>
        <label className="flex items-center gap-2 cursor-pointer">
          <input type="checkbox" checked={showMissingPhotos} onChange={(e) => { setShowMissingPhotos(e.target.checked); setPage(0); }} className="w-4 h-4 rounded cursor-pointer" />
          <span className="text-xs font-bold" style={{ color: "var(--color-danger)" }}>Missing photos</span>
        </label>
        <label className="flex items-center gap-2 cursor-pointer">
          <input type="checkbox" checked={showStale} onChange={(e) => { setShowStale(e.target.checked); setPage(0); }} className="w-4 h-4 rounded cursor-pointer" />
          <span className="text-xs font-bold" style={{ color: "var(--color-warning)" }}>Stale flagged</span>
        </label>
        <span className="ml-auto text-xs" style={{ color: "var(--color-ink-faint)" }}>
          {totalCount.toLocaleString()} campsites
        </span>
      </div>

      {/* Grid */}
      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="rounded-xl overflow-hidden" style={{ aspectRatio: "4/3", background: "#f0ece4" }}>
              <div className="animate-pulse h-full w-full" />
            </div>
          ))}
        </div>
      ) : campsites.length === 0 ? (
        <div className="text-center py-12 text-sm" style={{ color: "var(--color-ink-faint)" }}>
          No campsites match the current filters.
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {campsites.map((site) => {
              const tc = typeColor(site.type);
              const sc = solarColor(site.solar_score);
              return (
                <div
                  key={site.id}
                  className="rounded-xl border overflow-hidden cursor-pointer group transition-all hover:shadow-sm"
                  style={{
                    background: "#fff",
                    borderColor: site.stale_flagged ? "#fde68a" : site.photo_url ? "#bbf7d0" : "#e8e3da",
                  }}
                  onClick={() => openPreview(site)}
                >
                  <div className="relative overflow-hidden" style={{ aspectRatio: "4 / 3" }}>
                    {site.photo_url ? (
                      <img
                        src={site.photo_url}
                        alt={site.name}
                        className="w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-105"
                        loading="lazy"
                        onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center gap-2" style={{ background: "var(--color-surface)" }}>
                        <i className="ri-image-line text-2xl" style={{ color: "#d0c8c0" }} />
                        <span className="text-[9px] font-bold" style={{ color: "var(--color-ink-faint)" }}>No photo</span>
                      </div>
                    )}
                    {/* Type badge */}
                    <div className="absolute top-2 left-2">
                      <span className="text-[9px] font-bold px-1.5 py-0.5 rounded" style={{ background: tc.bg, color: tc.text }}>
                        {site.type.replace(/_/g, " ")}
                      </span>
                    </div>
                    {/* Solar score */}
                    {site.solar_score != null && (
                      <div className="absolute bottom-2 left-2 flex items-center gap-1 px-1.5 py-0.5 rounded" style={{ background: "color-mix(in srgb, #000 50%, transparent)" }}>
                        <i className="ri-sun-line text-[9px] text-white" />
                        <span className="text-[9px] font-bold text-white">{site.solar_score}</span>
                      </div>
                    )}
                    {/* Stale badge */}
                    {site.stale_flagged && (
                      <div className="absolute top-2 right-2">
                        <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "#fde68a", color: "#92400e" }}>
                          <i className="ri-alert-line mr-0.5" />Stale
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="p-2.5 flex flex-col gap-1">
                    <p className="text-[11px] font-bold truncate" style={{ color: "var(--color-ink)" }}>{site.name}</p>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[9px] font-bold" style={{ color: "var(--color-ink-faint)" }}>{site.country}</span>
                      {site.is_free != null && (
                        <span className="text-[9px] font-bold px-1 py-0.5 rounded" style={{ background: site.is_free ? "color-mix(in srgb, var(--color-success) 15%, transparent)" : "color-mix(in srgb, var(--color-danger) 15%, transparent)", color: site.is_free ? "var(--color-success)" : "var(--color-danger)" }}>
                          {site.is_free ? "Free" : "Paid"}
                        </span>
                      )}
                      <span className="text-[9px] font-bold" style={{ color: sc }}>
                        {site.solar_score != null ? `${site.solar_score} solar` : "No solar"}
                      </span>
                    </div>
                    {site.location_name && (
                      <p className="text-[9px] truncate" style={{ color: "var(--color-ink-faint)" }}>{site.location_name}</p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 mt-2">
              <button
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                disabled={page === 0}
                className="px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer disabled:opacity-40"
                style={{ background: "#f0ece4", color: "var(--color-ink)" }}
              >
                <i className="ri-arrow-left-s-line" /> Prev
              </button>
              <span className="text-xs font-bold" style={{ color: "#7a8a7c" }}>
                Page {page + 1} of {totalPages}
              </span>
              <button
                onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                disabled={page >= totalPages - 1}
                className="px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer disabled:opacity-40"
                style={{ background: "#f0ece4", color: "var(--color-ink)" }}
              >
                Next <i className="ri-arrow-right-s-line" />
              </button>
            </div>
          )}
        </>
      )}

      {/* Fullscreen Preview Modal */}
      {previewCampsite && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: "rgba(28,43,30,0.85)", backdropFilter: "blur(8px)" }}
          onClick={() => setPreviewCampsite(null)}
        >
          <div
            className="relative rounded-2xl overflow-hidden max-w-4xl w-full"
            style={{ background: "#1c2b1e", border: "1px solid #2d4a32" }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-3" style={{ borderBottom: "1px solid #2d4a32" }}>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-bold px-2 py-0.5 rounded" style={{ background: "#2d4a32", color: "var(--color-ink-faint)" }}>{previewCampsite.country}</span>
                <span className="text-xs font-bold px-2 py-0.5 rounded capitalize" style={{ background: "#2d4a32", color: "var(--color-ink-faint)" }}>{previewCampsite.type.replace(/_/g, " ")}</span>
                {previewCampsite.stale_flagged && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: "#fde68a", color: "#92400e" }}>
                    <i className="ri-alert-line mr-0.5" />Stale
                  </span>
                )}
              </div>
              <button
                onClick={() => setPreviewCampsite(null)}
                className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer"
                style={{ background: "#2d4a32" }}
              >
                <i className="ri-close-line text-sm" style={{ color: "var(--color-ink-faint)" }} />
              </button>
            </div>

            {/* Photo */}
            <div className="relative" style={{ aspectRatio: "16 / 9" }}>
              {previewCampsite.photo_url ? (
                <img
                  src={previewCampsite.photo_url}
                  alt={previewCampsite.name}
                  className="w-full h-full object-cover object-top"
                  onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center gap-3" style={{ background: "var(--color-surface)" }}>
                  <i className="ri-image-line text-4xl" style={{ color: "#d0c8c0" }} />
                  <span className="text-sm font-bold" style={{ color: "var(--color-ink-faint)" }}>No photo available</span>
                </div>
              )}
            </div>

            {/* Info */}
            <div className="px-4 py-3 flex flex-col gap-2" style={{ borderTop: "1px solid #2d4a32" }}>
              <h3 className="text-base font-black" style={{ color: "#fff" }}>{previewCampsite.name}</h3>
              {previewCampsite.location_name && (
                <p className="text-xs" style={{ color: "var(--color-ink-faint)" }}>{previewCampsite.location_name}</p>
              )}
              <div className="flex items-center gap-2 flex-wrap">
                {previewCampsite.solar_score != null && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded" style={{ background: "color-mix(in srgb, var(--color-success) 15%, transparent)", color: "var(--color-success)" }}>
                    <i className="ri-sun-line mr-0.5" />{previewCampsite.solar_score} solar score
                  </span>
                )}
                {previewCampsite.avg_sun_hours != null && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded" style={{ background: "var(--color-surface-muted)", color: "#7a8a7c" }}>
                    {previewCampsite.avg_sun_hours}h avg sun
                  </span>
                )}
                {previewCampsite.completeness_score != null && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded" style={{ background: "color-mix(in srgb, var(--color-info) 15%, transparent)", color: "var(--color-info)" }}>
                    {previewCampsite.completeness_score}% complete
                  </span>
                )}
                <span className="text-[10px] font-bold px-2 py-0.5 rounded" style={{ background: previewCampsite.is_free ? "color-mix(in srgb, var(--color-success) 15%, transparent)" : "color-mix(in srgb, var(--color-danger) 15%, transparent)", color: previewCampsite.is_free ? "var(--color-success)" : "var(--color-danger)" }}>
                  {previewCampsite.is_free ? "Free" : "Paid"}
                </span>
              </div>
              {previewCampsite.facilities && previewCampsite.facilities.length > 0 && (
                <div className="flex items-center gap-1 flex-wrap">
                  {previewCampsite.facilities.map((f) => (
                    <span key={f} className="text-[9px] font-bold px-1.5 py-0.5 rounded" style={{ background: "#2d4a32", color: "var(--color-ink-faint)" }}>
                      {f.replace(/_/g, " ")}
                    </span>
                  ))}
                </div>
              )}
              <div className="flex items-center gap-3 mt-1">
                <span className="text-[10px] font-mono" style={{ color: "#4a6a4e" }}>
                  Lat: {previewCampsite.lat.toFixed(4)}, Lng: {previewCampsite.lng.toFixed(4)}
                </span>
                {previewCampsite.osm_id && (
                  <span className="text-[10px] font-mono" style={{ color: "#4a6a4e" }}>
                    OSM: {previewCampsite.osm_id}
                  </span>
                )}
              </div>
              {previewCampsite.seeded_at && (
                <span className="text-[10px]" style={{ color: "#4a6a4e" }}>
                  Seeded {new Date(previewCampsite.seeded_at).toLocaleDateString("en", { day: "numeric", month: "short", year: "numeric" })}
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Loading preview state */}
      {previewLoading && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center"
          style={{ background: "rgba(28,43,30,0.85)", backdropFilter: "blur(8px)" }}
          onClick={() => setPreviewLoading(false)}
        >
          <i className="ri-loader-4-line animate-spin text-3xl" style={{ color: "var(--color-warning)" }} />
        </div>
      )}
    </div>
  );
}