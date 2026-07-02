import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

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
  uploaded_by: string;
  uploader_name: string | null;
  created_at: string;
  status: string;
}

const STATUS_META: Record<string, { label: string; color: string; bg: string; icon: string }> = {
  pending:  { label: "Pending",  color: "var(--color-warning)", bg: "color-mix(in srgb, var(--color-warning) 10%, transparent)", icon: "ri-time-line" },
  approved: { label: "Approved", color: "var(--color-success)", bg: "color-mix(in srgb, var(--color-success) 10%, transparent)", icon: "ri-check-line" },
  rejected: { label: "Rejected", color: "var(--color-danger)", bg: "color-mix(in srgb, var(--color-danger) 10%, transparent)", icon: "ri-close-line" },
};

export default function CampsitePhotoReview() {
  const { user, profile } = useAuth();
  const isAdmin = profile?.role === "admin";
  const isMod = profile?.roles?.includes("mod_community") ?? false;
  const canReview = isAdmin || isMod;

  const [photos, setPhotos] = useState<PendingPhoto[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"pending" | "approved" | "rejected" | "all">("pending");
  const [selectedPhoto, setSelectedPhoto] = useState<PendingPhoto | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(null), 2500); };

  const fetchPhotos = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from("campsite_photos")
      .select(`
        id, campsite_id, url, photo_type, label, caption, source, yield_pct, panel_watts, battery_ah,
        uploaded_by, created_at, status,
        campsites!inner(name)
      `)
      .order("created_at", { ascending: false })
      .limit(200);

    if (data) {
      const mapped: PendingPhoto[] = data.map((r: Record<string, unknown>) => ({
        id: r.id as string,
        campsite_id: r.campsite_id as string,
        campsite_name: (r.campsites as { name: string })?.name ?? "Unknown",
        url: r.url as string,
        photo_type: r.photo_type as string,
        label: r.label as string,
        caption: r.caption as string | null,
        source: r.source as string,
        yield_pct: r.yield_pct as number | null,
        panel_watts: r.panel_watts as number | null,
        battery_ah: r.battery_ah as number | null,
        uploaded_by: r.uploaded_by as string,
        uploader_name: null,
        created_at: r.created_at as string,
        status: r.status as string,
      }));
      setPhotos(mapped);
    }
    setLoading(false);
  }, []);

  useEffect(() => { fetchPhotos(); }, [fetchPhotos]);

  const handleApprove = async (photo: PendingPhoto) => {
    if (!canReview) return;
    setActionLoading(true);
    await supabase.from("campsite_photos").update({ status: "approved", reviewed_by: user?.id, reviewed_at: new Date().toISOString() }).eq("id", photo.id);
    setPhotos((prev) => prev.map((p) => p.id === photo.id ? { ...p, status: "approved" } : p));
    showToast("Photo approved and published");
    setSelectedPhoto(null);
    setActionLoading(false);
  };

  const handleReject = async () => {
    if (!selectedPhoto || !canReview || !rejectReason.trim()) return;
    setActionLoading(true);
    await supabase.from("campsite_photos").update({
      status: "rejected",
      reviewed_by: user?.id,
      reviewed_at: new Date().toISOString(),
      rejection_reason: rejectReason.trim(),
    }).eq("id", selectedPhoto.id);
    setPhotos((prev) => prev.map((p) => p.id === selectedPhoto.id ? { ...p, status: "rejected" } : p));
    showToast("Photo rejected with reason");
    setSelectedPhoto(null);
    setShowRejectModal(false);
    setRejectReason("");
    setActionLoading(false);
  };

  const filtered = filter === "all" ? photos : photos.filter((p) => p.status === filter);
  const pendingCount = photos.filter((p) => p.status === "pending").length;

  if (!canReview) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <div className="w-12 h-12 flex items-center justify-center rounded-xl mb-3" style={{ background: "rgba(239,68,68,0.1)" }}>
          <i className="ri-shield-cross-line text-xl" style={{ color: "var(--color-danger)" }} />
        </div>
        <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Admin access required</p>
        <p className="text-xs mt-1" style={{ color: "#9a9a8a" }}>Only admins and community mods can review campsite photos.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>Campsite Photo Review</p>
          <p className="text-[10px]" style={{ color: "#9a9a8a" }}>{pendingCount} pending · {photos.filter((p) => p.status === "approved").length} approved · {photos.filter((p) => p.status === "rejected").length} rejected</p>
        </div>
        <button
          onClick={fetchPhotos}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer whitespace-nowrap"
          style={{ background: "#fff", borderColor: "#e8e3da", color: "#7a8a7c" }}
        >
          <i className="ri-refresh-line" />Refresh
        </button>
      </div>

      {/* Filter tabs */}
      <div className="flex gap-1">
        {[
          { id: "pending" as const, label: `Pending (${pendingCount})`, color: "var(--color-warning)" },
          { id: "approved" as const, label: "Approved", color: "var(--color-success)" },
          { id: "rejected" as const, label: "Rejected", color: "var(--color-danger)" },
          { id: "all" as const, label: "All", color: "var(--color-ink-muted)" },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setFilter(tab.id)}
            className="px-3 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap transition-all"
            style={filter === tab.id
              ? { background: `${tab.color}15`, color: tab.color, border: `1px solid ${tab.color}30` }
              : { background: "transparent", color: "var(--color-ink-faint)", border: "1px solid transparent" }
            }
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Photo grid */}
      {loading ? (
        <div className="flex items-center justify-center py-10">
          <div className="w-5 h-5 border-2 rounded-full animate-spin" style={{ borderColor: "color-mix(in srgb, var(--color-warning) 30%, transparent)", borderTopColor: "var(--color-warning)" }} />
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center border border-dashed rounded-2xl" style={{ borderColor: "#e8e3da" }}>
          <i className="ri-image-line text-2xl mb-2" style={{ color: "#c0c8c2" }} />
          <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>No {filter} photos</p>
          <p className="text-[10px]" style={{ color: "#9a9a8a" }}>All caught up!</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {filtered.map((photo) => {
            const meta = STATUS_META[photo.status] ?? STATUS_META.pending;
            return (
              <div
                key={photo.id}
                className="rounded-2xl border overflow-hidden cursor-pointer transition-all hover:scale-[1.02]"
                style={{ background: "#fff", borderColor: photo.status === "pending" ? "#e8e3da" : "#f0ece4" }}
                onClick={() => setSelectedPhoto(photo)}
              >
                <div className="relative aspect-[4/3] overflow-hidden">
                  <img src={photo.url} alt={photo.label} className="w-full h-full object-cover object-top" loading="lazy" />
                  <div className="absolute top-2 right-2 flex items-center gap-1 px-2 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, #000 50%, transparent)", backdropFilter: "blur(4px)" }}>
                    <i className={`${meta.icon} text-[9px]`} style={{ color: meta.color }} />
                    <span className="text-[9px] font-bold text-white">{meta.label}</span>
                  </div>
                  {photo.status === "pending" && (
                    <div className="absolute bottom-2 left-2 flex items-center gap-1 px-2 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, #000 50%, transparent)", backdropFilter: "blur(4px)" }}>
                      <i className="ri-time-line text-[9px] text-white" />
                      <span className="text-[9px] text-white">Needs review</span>
                    </div>
                  )}
                </div>
                <div className="p-3 flex flex-col gap-1">
                  <p className="text-xs font-bold truncate" style={{ color: "var(--color-ink)" }}>{photo.campsite_name}</p>
                  <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>{photo.label} · {new Date(photo.created_at).toLocaleDateString()}</p>
                  {photo.yield_pct != null && (
                    <div className="flex items-center gap-1">
                      <i className="ri-sun-line text-[9px]" style={{ color: "var(--color-warning)" }} />
                      <span className="text-[9px] font-bold" style={{ color: "var(--color-warning)" }}>{photo.yield_pct}% yield</span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Detail modal */}
      {selectedPhoto && (
        <div className="fixed inset-0 z-[300] flex items-center justify-center p-4" style={{ background: "color-mix(in srgb, #000 60%, transparent)", backdropFilter: "blur(8px)" }} onClick={(e) => { if (e.target === e.currentTarget) setSelectedPhoto(null); }}>
          <div className="w-full max-w-2xl rounded-2xl overflow-hidden flex flex-col max-h-[90vh]" style={{ background: "#faf8f4" }}>
            <div className="relative">
              <img src={selectedPhoto.url} alt={selectedPhoto.label} className="w-full max-h-[50vh] object-contain" loading="lazy" />
              <button onClick={() => setSelectedPhoto(null)} className="absolute top-3 right-3 w-8 h-8 flex items-center justify-center rounded-full cursor-pointer" style={{ background: "color-mix(in srgb, #000 50%, transparent)" }}>
                <i className="ri-close-line text-white text-sm" />
              </button>
              <div className="absolute bottom-3 left-3 flex items-center gap-1.5 px-2.5 py-1 rounded-full" style={{ background: "color-mix(in srgb, #000 50%, transparent)", backdropFilter: "blur(4px)" }}>
                <i className={`${STATUS_META[selectedPhoto.status]?.icon ?? "ri-time-line"} text-[10px]`} style={{ color: STATUS_META[selectedPhoto.status]?.color ?? "var(--color-warning)" }} />
                <span className="text-[10px] font-bold text-white">{STATUS_META[selectedPhoto.status]?.label ?? "Pending"}</span>
              </div>
            </div>
            <div className="p-5 flex flex-col gap-3 overflow-y-auto">
              <div>
                <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{selectedPhoto.campsite_name}</p>
                <p className="text-[10px]" style={{ color: "#9a9a8a" }}>{selectedPhoto.label} · Submitted {new Date(selectedPhoto.created_at).toLocaleDateString()} · {selectedPhoto.source}</p>
              </div>
              {selectedPhoto.caption && (
                <div className="p-3 rounded-xl" style={{ background: "#f0ece4" }}>
                  <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>{selectedPhoto.caption}</p>
                </div>
              )}
              {selectedPhoto.yield_pct != null && (
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1.5">
                    <i className="ri-sun-line text-xs" style={{ color: "var(--color-warning)" }} />
                    <span className="text-xs font-bold" style={{ color: "var(--color-warning)" }}>{selectedPhoto.yield_pct}% yield</span>
                  </div>
                  {selectedPhoto.panel_watts != null && (
                    <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{selectedPhoto.panel_watts}W panels</span>
                  )}
                  {selectedPhoto.battery_ah != null && (
                    <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{selectedPhoto.battery_ah}Ah battery</span>
                  )}
                </div>
              )}

              {selectedPhoto.status === "pending" && (
                <div className="flex gap-2 pt-2">
                  <button
                    onClick={() => handleApprove(selectedPhoto)}
                    disabled={actionLoading}
                    className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold text-white cursor-pointer disabled:opacity-50 whitespace-nowrap"
                    style={{ background: "var(--color-success)" }}
                  >
                    <i className="ri-check-line" />Approve &amp; Publish
                  </button>
                  <button
                    onClick={() => setShowRejectModal(true)}
                    disabled={actionLoading}
                    className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold text-white cursor-pointer disabled:opacity-50 whitespace-nowrap"
                    style={{ background: "var(--color-danger)" }}
                  >
                    <i className="ri-close-line" />Reject
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Reject reason modal */}
      {showRejectModal && selectedPhoto && (
        <div className="fixed inset-0 z-[310] flex items-center justify-center p-4" style={{ background: "color-mix(in srgb, #000 50%, transparent)", backdropFilter: "blur(8px)" }}>
          <div className="w-full max-w-sm rounded-2xl p-5 flex flex-col gap-4" style={{ background: "#fff" }}>
            <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Reject photo — reason required</p>
            <textarea
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Why is this photo being rejected? (visible to uploader)"
              rows={3}
              className="w-full px-3 py-2 rounded-xl text-sm border outline-none resize-none"
              style={{ background: "#faf8f4", borderColor: "#e8e3da", color: "var(--color-ink)" }}
            />
            <div className="flex gap-2">
              <button onClick={() => setShowRejectModal(false)} className="flex-1 py-2.5 rounded-xl text-sm font-semibold border cursor-pointer" style={{ borderColor: "#e8e3da", color: "#7a8a7c" }}>Cancel</button>
              <button
                onClick={handleReject}
                disabled={!rejectReason.trim() || actionLoading}
                className="flex-1 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer disabled:opacity-50 whitespace-nowrap"
                style={{ background: "var(--color-danger)" }}
              >
                {actionLoading ? "Rejecting..." : "Confirm Reject"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[320] px-5 py-3 rounded-2xl text-sm font-bold text-white" style={{ background: "#1c2b1e" }}>
          {toast}
        </div>
      )}
    </div>
  );
}