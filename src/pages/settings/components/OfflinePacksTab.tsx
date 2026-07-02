import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import {
  saveCampsitesOffline,
  savePackMeta,
  getAllPackMeta,
  getOfflineCampsiteCount,
  getStorageEstimate,
  clearAllOfflineData,
  type OfflinePack,
  type OfflineCampsite,
} from "@/lib/offlineStore";
import { safeParseJson } from "@/lib/safeStorage";

interface PackDefinition {
  id: string;
  label: string;
  country: string;
  flag: string;
  stateRegions: string[];
  estimatedCount: number;
}

const PACK_DEFINITIONS: PackDefinition[] = [
  { id: "AU-QLD", label: "Queensland, AU", country: "AU", flag: "🇦🇺", stateRegions: ["Queensland"], estimatedCount: 280 },
  { id: "AU-NSW", label: "New South Wales, AU", country: "AU", flag: "🇦🇺", stateRegions: ["New South Wales"], estimatedCount: 260 },
  { id: "AU-VIC", label: "Victoria, AU", country: "AU", flag: "🇦🇺", stateRegions: ["Victoria"], estimatedCount: 180 },
  { id: "AU-SA",  label: "South Australia, AU", country: "AU", flag: "🇦🇺", stateRegions: ["South Australia"], estimatedCount: 160 },
  { id: "AU-WA",  label: "Western Australia, AU", country: "AU", flag: "🇦🇺", stateRegions: ["Western Australia"], estimatedCount: 320 },
  { id: "AU-NT",  label: "Northern Territory, AU", country: "AU", flag: "🇦🇺", stateRegions: ["Northern Territory"], estimatedCount: 140 },
  { id: "AU-TAS", label: "Tasmania, AU", country: "AU", flag: "🇦🇺", stateRegions: ["Tasmania"], estimatedCount: 120 },
  { id: "NZ-ALL", label: "New Zealand", country: "NZ", flag: "🇳🇿", stateRegions: [], estimatedCount: 400 },
  { id: "ZA-ALL", label: "South Africa", country: "ZA", flag: "🇿🇦", stateRegions: [], estimatedCount: 350 },
  { id: "US-W",   label: "US West Coast", country: "US", flag: "🇺🇸", stateRegions: [], estimatedCount: 280 },
  { id: "US-SW",  label: "US Southwest", country: "US", flag: "🇺🇸", stateRegions: [], estimatedCount: 260 },
  { id: "EU-FR",  label: "France", country: "EU", flag: "🇫🇷", stateRegions: [], estimatedCount: 220 },
  { id: "EU-ES",  label: "Spain & Portugal", country: "EU", flag: "🇪🇸", stateRegions: [], estimatedCount: 200 },
];

interface DownloadState {
  packId: string;
  status: "idle" | "downloading" | "done" | "error";
  progress?: number;
  error?: string;
}

export default function OfflinePacksTab() {
  const [packMeta, setPackMeta] = useState<Record<string, OfflinePack>>({});
  const [downloadStates, setDownloadStates] = useState<Record<string, DownloadState>>({});
  const [totalCached, setTotalCached] = useState(0);
  const [storage, setStorage] = useState<{ usedMb: number; quotaMb: number } | null>(null);
  const [clearing, setClearing] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(null), 3000); };

  const refreshStats = useCallback(async () => {
    const [metas, count, est] = await Promise.all([
      getAllPackMeta(),
      getOfflineCampsiteCount(),
      getStorageEstimate(),
    ]);
    const metaMap: Record<string, OfflinePack> = {};
    metas.forEach((m) => { metaMap[m.id] = m; });
    setPackMeta(metaMap);
    setTotalCached(count);
    setStorage(est);
  }, []);

  useEffect(() => { refreshStats(); }, [refreshStats]);

  const downloadPack = async (pack: PackDefinition) => {
    setDownloadStates((prev) => ({ ...prev, [pack.id]: { packId: pack.id, status: "downloading", progress: 0 } }));

    try {
      // Fetch campsites from Supabase for this pack
      let query = supabase
        .from("campsites")
        .select("id,name,lat,lng,type,country,state_region,avg_sun_hours,solar_score,is_free,facilities,psh_jan,psh_feb,psh_mar,psh_apr,psh_may,psh_jun,psh_jul,psh_aug,psh_sep,psh_oct,psh_nov,psh_dec,photo_url,avg_signal_bars,avg_road_condition,common_shade_level,starlink_success_rate")
        .eq("country", pack.country);

      if (pack.stateRegions.length > 0) {
        query = query.in("state_region", pack.stateRegions);
      }

      setDownloadStates((prev) => ({ ...prev, [pack.id]: { packId: pack.id, status: "downloading", progress: 30 } }));

      const { data, error } = await query.limit(500);
      if (error) throw new Error(error.message);

      setDownloadStates((prev) => ({ ...prev, [pack.id]: { packId: pack.id, status: "downloading", progress: 70 } }));

      const campsites = (data ?? []).map((c) => ({
        ...c,
        facilities: Array.isArray(c.facilities) ? c.facilities : (typeof c.facilities === "string" ? safeParseJson(c.facilities as string, [] as unknown[]) : []),
        _cached_at: Date.now(),
      })) as OfflineCampsite[];

      await saveCampsitesOffline(campsites);

      const packRecord: OfflinePack = {
        id: pack.id,
        label: pack.label,
        country: pack.country,
        campsiteCount: campsites.length,
        sizeEstimateKb: Math.round(campsites.length * 0.8),
        downloadedAt: Date.now(),
        version: 1,
      };
      await savePackMeta(packRecord);

      setDownloadStates((prev) => ({ ...prev, [pack.id]: { packId: pack.id, status: "done" } }));
      showToast(`Downloaded ${campsites.length} campsites for ${pack.label}`);
      await refreshStats();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setDownloadStates((prev) => ({ ...prev, [pack.id]: { packId: pack.id, status: "error", error: msg } }));
      showToast(`Failed: ${msg}`);
    }
  };

  const handleClearAll = async () => {
    setClearing(true);
    await clearAllOfflineData();
    await refreshStats();
    setClearing(false);
    showToast("All offline data cleared");
  };

  const isOnline = navigator.onLine;

  return (
    <div className="flex flex-col gap-6">
      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-5 py-3 rounded-2xl text-sm font-bold text-white" style={{ background: "#1c2b1e" }}>
          {toast}
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col gap-1">
        <h2 className="text-lg font-black" style={{ color: "#1c2b1e" }}>Offline Packs</h2>
        <p className="text-sm" style={{ color: "#7a8a7c" }}>
          Download campsite data for offline use. Once downloaded, you can browse campsites, check solar scores, and plan trips without internet.
        </p>
      </div>

      {/* Stats bar */}
      <div className="grid grid-cols-3 gap-3">
        <div className="flex flex-col gap-1 p-4 rounded-2xl border" style={{ background: "#fff", borderColor: "#e8e3da" }}>
          <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "#a0b0a4" }}>Cached Campsites</span>
          <span className="text-2xl font-black" style={{ color: "var(--color-success)" }}>{totalCached.toLocaleString()}</span>
        </div>
        <div className="flex flex-col gap-1 p-4 rounded-2xl border" style={{ background: "#fff", borderColor: "#e8e3da" }}>
          <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "#a0b0a4" }}>Packs Downloaded</span>
          <span className="text-2xl font-black" style={{ color: "var(--color-warning)" }}>{Object.keys(packMeta).length}</span>
        </div>
        <div className="flex flex-col gap-1 p-4 rounded-2xl border" style={{ background: "#fff", borderColor: "#e8e3da" }}>
          <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "#a0b0a4" }}>Storage Used</span>
          <span className="text-2xl font-black" style={{ color: "#1c2b1e" }}>{storage ? `${storage.usedMb}MB` : "—"}</span>
          {storage && <span className="text-[10px]" style={{ color: "#a0b0a4" }}>of {storage.quotaMb}MB available</span>}
        </div>
      </div>

      {/* Offline status */}
      {!isOnline && (
        <div className="flex items-center gap-3 p-4 rounded-2xl border" style={{ background: "rgba(234,179,8,0.06)", borderColor: "rgba(234,179,8,0.25)" }}>
          <i className="ri-wifi-off-line text-sm" style={{ color: "#eab308" }} />
          <div>
            <p className="text-sm font-bold" style={{ color: "#1c2b1e" }}>You&apos;re offline</p>
            <p className="text-xs" style={{ color: "#7a8a7c" }}>Downloads require internet. Your cached packs are available below.</p>
          </div>
        </div>
      )}

      {/* Pack list */}
      <div className="flex flex-col gap-3">
        <p className="text-[10px] font-black uppercase tracking-wider" style={{ color: "#a0b0a4" }}>Available Packs</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {PACK_DEFINITIONS.map((pack) => {
            const meta = packMeta[pack.id];
            const dlState = downloadStates[pack.id];
            const isDownloaded = !!meta?.downloadedAt;
            const isDownloading = dlState?.status === "downloading";
            const hasError = dlState?.status === "error";

            return (
              <div
                key={pack.id}
                className="flex items-center gap-4 p-4 rounded-2xl border transition-all"
                style={{
                  background: isDownloaded ? "rgba(34,197,94,0.04)" : "#fff",
                  borderColor: isDownloaded ? "rgba(34,197,94,0.20)" : "#e8e3da",
                }}
              >
                <div className="text-2xl flex-shrink-0">{pack.flag}</div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold truncate" style={{ color: "#1c2b1e" }}>{pack.label}</p>
                  <div className="flex items-center gap-2 mt-0.5">
                    {isDownloaded ? (
                      <>
                        <span className="text-[10px] font-semibold" style={{ color: "var(--color-success)" }}>
                          {meta.campsiteCount} campsites
                        </span>
                        <span className="text-[10px]" style={{ color: "#a0b0a4" }}>·</span>
                        <span className="text-[10px]" style={{ color: "#a0b0a4" }}>
                          {new Date(meta.downloadedAt!).toLocaleDateString()}
                        </span>
                      </>
                    ) : (
                      <span className="text-[10px]" style={{ color: "#a0b0a4" }}>~{pack.estimatedCount} campsites</span>
                    )}
                  </div>
                  {isDownloading && dlState.progress != null && (
                    <div className="mt-2 h-1 rounded-full overflow-hidden" style={{ background: "#f0ece4" }}>
                      <div className="h-full rounded-full transition-all" style={{ width: `${dlState.progress}%`, background: "var(--color-warning)" }} />
                    </div>
                  )}
                  {hasError && (
                    <p className="text-[10px] mt-1" style={{ color: "#f43f5e" }}>{dlState.error}</p>
                  )}
                </div>

                <button
                  onClick={() => downloadPack(pack)}
                  disabled={isDownloading || !isOnline}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-40 whitespace-nowrap transition-all flex-shrink-0"
                  style={isDownloaded
                    ? { background: "rgba(34,197,94,0.10)", border: "1px solid rgba(34,197,94,0.25)", color: "var(--color-success)" }
                    : { background: "rgba(249,115,22,0.10)", border: "1px solid rgba(249,115,22,0.25)", color: "var(--color-warning)" }
                  }
                >
                  {isDownloading ? (
                    <><i className="ri-loader-4-line animate-spin" />Downloading</>
                  ) : isDownloaded ? (
                    <><i className="ri-refresh-line" />Update</>
                  ) : (
                    <><i className="ri-download-line" />Download</>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* What works offline */}
      <div className="rounded-2xl p-5 border" style={{ background: "#fff", borderColor: "#e8e3da" }}>
        <p className="text-[10px] font-black uppercase tracking-wider mb-4" style={{ color: "#a0b0a4" }}>What works offline</p>
        <div className="grid grid-cols-2 gap-3">
          {[
            { icon: "ri-tent-line", label: "Browse campsites", desc: "Search & filter downloaded packs", ok: true },
            { icon: "ri-sun-line", label: "Solar scores", desc: "Historical PSH data for all months", ok: true },
            { icon: "ri-calculator-line", label: "Power budget", desc: "Calculate daily energy needs", ok: true },
            { icon: "ri-route-line", label: "View saved trips", desc: "Read-only trip itineraries", ok: true },
            { icon: "ri-cloud-line", label: "Live weather", desc: "Requires internet connection", ok: false },
            { icon: "ri-map-pin-add-line", label: "Submit reports", desc: "Queued and sent when online", ok: false },
          ].map((item) => (
            <div key={item.label} className="flex items-start gap-3 p-3 rounded-xl" style={{ background: "#f8f6f1" }}>
              <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: item.ok ? "rgba(34,197,94,0.10)" : "rgba(244,63,94,0.08)" }}>
                <i className={`${item.icon} text-xs`} style={{ color: item.ok ? "var(--color-success)" : "#f43f5e" }} />
              </div>
              <div>
                <p className="text-[11px] font-bold" style={{ color: "#1c2b1e" }}>{item.label}</p>
                <p className="text-[10px]" style={{ color: "#9a9a8a" }}>{item.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Clear all */}
      {totalCached > 0 && (
        <div className="flex items-center justify-between p-4 rounded-2xl border" style={{ background: "#fff", borderColor: "#e8e3da" }}>
          <div>
            <p className="text-sm font-bold" style={{ color: "#1c2b1e" }}>Clear all offline data</p>
            <p className="text-xs" style={{ color: "#9a9a8a" }}>Removes all downloaded packs from this device</p>
          </div>
          <button
            onClick={handleClearAll}
            disabled={clearing}
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold cursor-pointer disabled:opacity-40 whitespace-nowrap"
            style={{ background: "rgba(244,63,94,0.08)", border: "1px solid rgba(244,63,94,0.20)", color: "#f43f5e" }}
          >
            {clearing ? <i className="ri-loader-4-line animate-spin" /> : <i className="ri-delete-bin-line" />}
            Clear all
          </button>
        </div>
      )}
    </div>
  );
}