import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";

interface PendingPhoto {
  id: string;
  campsite_id: string;
  campsite_name: string;
  url: string;
  photo_type: string;
  label: string;
  caption: string | null;
  source: string;
  yield_pct: number | null;
  panel_watts: number | null;
  battery_ah: number | null;
  uploaded_by: string | null;
  created_at: string;
}

const PHOTO_TYPE_LABELS: Record<string, string> = {
  site_view: "Campsite",
  surroundings: "Surroundings",
  access_road: "Access Road",
  facilities: "Facilities",
  solar_setup: "Solar Setup",
};

export default function CampsitePhotosTab() {
  const [pendingPhotos, setPendingPhotos] = useState<PendingPhoto[]>([]);
  const [approvedPhotos, setApprovedPhotos] = useState<PendingPhoto[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"pending" | "approved">("pending");
  const [processing, setProcessing] = useState<Set<string>>(new Set());
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2500);
  };

  const fetchPhotos = useCallback(async () => {
    setLoading(true);

    // Fetch pending
    const { data: pendingData } = await supabase
      .from("campsite_photos")
      .select("id, campsite_id, url, photo_type, label, caption, source, yield_pct, panel_watts, battery_ah, uploaded_by, created_at, campsites!inner(name)")
      .eq("status", "pending")
      .order("created_at", { ascending: false });

    // Fetch approved (last 50)
    const { data: approvedData } = await supabase
      .from("campsite_photos")
      .select("id, campsite_id, url, photo_type, label, caption, source, yield_pct, panel_watts, battery_ah, uploaded_by, created_at, campsites!inner(name)")
      .eq("status", "approved")
      .order("created_at", { ascending: false })
      .limit(50);

    const mapPhoto = (p: Record<string, unknown>): PendingPhoto => ({
      id: p.id as string,
      campsite_id: p.campsite_id as string,
      campsite_name: (p.campsites as Record<string, unknown>)?.name as string ?? "Unknown",
      url: p.url as string,
      photo_type: p.photo_type as string,
      label: p.label as string,
      caption: p.caption as string | null,
      source: p.source as string,
      yield_pct: p.yield_pct as number | null,
      panel_watts: p.panel_watts as number | null,
      battery_ah: p.battery_ah as number | null,
      uploaded_by: p.uploaded_by as string | null,
      created_at: p.created_at as string,
    });

    if (pendingData) setPendingPhotos(pendingData.map(mapPhoto));
    if (approvedData) setApprovedPhotos(approvedData.map(mapPhoto));
    setLoading(false);
  }, []);

  useEffect(() => { fetchPhotos(); }, [fetchPhotos]);

  const handleApprove = async (photoId: string) => {
    setProcessing((prev) => new Set(prev).add(photoId));
    const { error } = await supabase
      .from("campsite_photos")
      .update({ status: "approved" })
      .eq("id", photoId);

    if (!error) {
      setPendingPhotos((prev) => prev.filter((p) => p.id !== photoId));
      showToast("Photo approved");
    } else {
      showToast("Failed to approve");
    }
    setProcessing((prev) => {
      const next = new Set(prev);
      next.delete(photoId);
      return next;
    });
  };

  const handleReject = async (photoId: string) => {
    setProcessing((prev) => new Set(prev).add(photoId));
    const { error } = await supabase
      .from("campsite_photos")
      .update({ status: "rejected" })
      .eq("id", photoId);

    if (!error) {
      setPendingPhotos((prev) => prev.filter((p) => p.id !== photoId));
      showToast("Photo rejected");
    } else {
      showToast("Failed to reject");
    }
    setProcessing((prev) => {
      const next = new Set(prev);
      next.delete(photoId);
      return next;
    });
  };

  const photos = activeTab === "pending" ? pendingPhotos : approvedPhotos;

  return (
    <div className="flex flex-col gap-5">
      {/* Toast */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 px-5 py-3 rounded-2xl text-sm font-bold text-white" style={{ background: "#1c2b1e" }}>
          {toast}
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: "Pending Review", value: pendingPhotos.length, color: "#f97316", icon: "ri-time-line" },
          { label: "Approved", value: approvedPhotos.length, color: "var(--color-success)", icon: "ri-check-double-line" },
          { label: "Total Photos", value: pendingPhotos.length + approvedPhotos.length, color: "#38bdf8", icon: "ri-image-line" },
        ].map((stat) => (
          <div key={stat.label} className="flex flex-col gap-1 p-4 rounded-2xl border" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
            <div className="flex items-center gap-2">
              <i className={`${stat.icon} text-sm`} style={{ color: stat.color }} />
              <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>{stat.label}</span>
            </div>
            <span className="text-2xl font-black" style={{ color: stat.color }}>{stat.value}</span>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2">
        <button
          onClick={() => setActiveTab("pending")}
          className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold cursor-pointer whitespace-nowrap transition-all"
          style={activeTab === "pending"
            ? { background: "rgba(249,115,22,0.10)", border: "1px solid rgba(249,115,22,0.30)", color: "#f97316" }
            : { background: "var(--color-surface-muted)", border: "1px solid var(--color-border)", color: "#7a8a7c" }
          }
        >
          <i className="ri-time-line text-xs" />
          Pending ({pendingPhotos.length})
        </button>
        <button
          onClick={() => setActiveTab("approved")}
          className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold cursor-pointer whitespace-nowrap transition-all"
          style={activeTab === "approved"
            ? { background: "rgba(34,197,94,0.10)", border: "1px solid rgba(34,197,94,0.30)", color: "var(--color-success)" }
            : { background: "var(--color-surface-muted)", border: "1px solid var(--color-border)", color: "#7a8a7c" }
          }
        >
          <i className="ri-check-double-line text-xs" />
          Approved ({approvedPhotos.length})
        </button>
        <button
          onClick={fetchPhotos}
          className="ml-auto flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border cursor-pointer whitespace-nowrap"
          style={{ background: "#fff", borderColor: "#e8e3da", color: "#7a8a7c" }}
        >
          <i className="ri-refresh-line text-xs" />Refresh
        </button>
      </div>

      {/* Photo grid */}
      {loading ? (
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div className="h-48 rounded-xl animate-pulse" style={{ background: "var(--color-surface-muted)" }} />
          ))}
        </div>
      ) : photos.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="w-16 h-16 flex items-center justify-center rounded-2xl mb-4" style={{ background: "var(--color-surface-muted)" }}>
            <i className="ri-image-line text-2xl" style={{ color: "#c0c8c2" }} />
          </div>
          <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>
            {activeTab === "pending" ? "No pending photos" : "No approved photos yet"}
          </p>
          <p className="text-xs mt-1" style={{ color: "#9a9a8a" }}>
            {activeTab === "pending" ? "Community photos will appear here for review" : "Approved photos appear in campsite galleries"}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
          {photos.map((photo) => (
            <div key={photo.id} className="rounded-2xl border overflow-hidden flex flex-col" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
              {/* Image */}
              <div className="relative" style={{ aspectRatio: "4/3" }}>
                <img
                  src={photo.url}
                  alt={`${photo.campsite_name} — ${photo.label}`}
                  className="w-full h-full object-cover object-top"
                  loading="lazy"
                />
                {/* Type badge */}
                <div className="absolute bottom-2 left-2 flex items-center gap-1 px-2 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, #000 55%, transparent)", backdropFilter: "blur(6px)" }}>
                  <span className="text-[9px] font-bold text-white">{PHOTO_TYPE_LABELS[photo.photo_type] ?? photo.label}</span>
                </div>
                {/* Source badge */}
                <div className="absolute top-2 right-2 flex items-center gap-1 px-1.5 py-0.5 rounded-full" style={{ background: photo.source === "ai" ? "rgba(160,176,164,0.25)" : "rgba(34,197,94,0.25)", backdropFilter: "blur(4px)" }}>
                  <span className="text-[8px] font-bold text-white">{photo.source === "ai" ? "AI" : "Community"}</span>
                </div>
                {/* Solar overlay */}
                {photo.yield_pct != null && (
                  <div className="absolute top-2 left-2 flex items-center gap-1 px-2 py-0.5 rounded-full" style={{ background: "rgba(34,197,94,0.85)" }}>
                    <i className="ri-sun-line text-[8px] text-white" />
                    <span className="text-[9px] font-bold text-white">{photo.yield_pct}% yield</span>
                  </div>
                )}
              </div>

              {/* Info */}
              <div className="p-3 flex flex-col gap-2">
                <p className="text-xs font-bold truncate" style={{ color: "var(--color-ink)" }}>{photo.campsite_name}</p>
                {photo.caption && (
                  <p className="text-[10px] line-clamp-2" style={{ color: "#7a8a7c" }}>{photo.caption}</p>
                )}
                <div className="flex items-center gap-2 flex-wrap">
                  {photo.panel_watts && (
                    <span className="text-[9px] px-1.5 py-0.5 rounded-full" style={{ background: "#f0ece4", color: "#7a8a7c" }}>{photo.panel_watts}W</span>
                  )}
                  {photo.battery_ah && (
                    <span className="text-[9px] px-1.5 py-0.5 rounded-full" style={{ background: "#f0ece4", color: "#7a8a7c" }}>{photo.battery_ah}Ah</span>
                  )}
                  <span className="text-[9px]" style={{ color: "#c0c8c2" }}>
                    {new Date(photo.created_at).toLocaleDateString()}
                  </span>
                </div>

                {/* Actions */}
                {activeTab === "pending" && (
                  <div className="flex gap-2 pt-1">
                    <button
                      onClick={() => handleApprove(photo.id)}
                      disabled={processing.has(photo.id)}
                      className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-40 whitespace-nowrap"
                      style={{ background: "var(--color-success)", color: "#fff" }}
                    >
                      {processing.has(photo.id) ? (
                        <i className="ri-loader-4-line animate-spin text-xs" />
                      ) : (
                        <><i className="ri-check-line text-xs" />Approve</>
                      )}
                    </button>
                    <button
                      onClick={() => handleReject(photo.id)}
                      disabled={processing.has(photo.id)}
                      className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-40 whitespace-nowrap"
                      style={{ background: "var(--color-surface-muted)", color: "#f43f5e", border: "1px solid rgba(244,63,94,0.20)" }}
                    >
                      <i className="ri-close-line text-xs" />Reject
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}