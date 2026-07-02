import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import {
  saveCampsitesOffline,
  getOfflineCampsiteCount,
  getAllPackMeta,
  savePackMeta,
  type OfflinePack,
  type OfflineCampsite,
  getStorageEstimate,
  clearAllOfflineData,
} from "@/lib/offlineStore";

const AVAILABLE_PACKS: OfflinePack[] = [
  { id: "AU-QLD", label: "Queensland", country: "AU", campsiteCount: 450, sizeEstimateKb: 280, downloadedAt: null, version: 1 },
  { id: "AU-NSW", label: "New South Wales", country: "AU", campsiteCount: 520, sizeEstimateKb: 320, downloadedAt: null, version: 1 },
  { id: "AU-VIC", label: "Victoria", country: "AU", campsiteCount: 380, sizeEstimateKb: 240, downloadedAt: null, version: 1 },
  { id: "AU-WA", label: "Western Australia", country: "AU", campsiteCount: 290, sizeEstimateKb: 190, downloadedAt: null, version: 1 },
  { id: "AU-SA", label: "South Australia", country: "AU", campsiteCount: 210, sizeEstimateKb: 150, downloadedAt: null, version: 1 },
  { id: "AU-TAS", label: "Tasmania", country: "AU", campsiteCount: 180, sizeEstimateKb: 130, downloadedAt: null, version: 1 },
  { id: "AU-NT", label: "Northern Territory", country: "AU", campsiteCount: 120, sizeEstimateKb: 90, downloadedAt: null, version: 1 },
  { id: "NZ-NI", label: "New Zealand North Island", country: "NZ", campsiteCount: 340, sizeEstimateKb: 210, downloadedAt: null, version: 1 },
  { id: "NZ-SI", label: "New Zealand South Island", country: "NZ", campsiteCount: 280, sizeEstimateKb: 180, downloadedAt: null, version: 1 },
  { id: "ZA-WC", label: "Western Cape", country: "ZA", campsiteCount: 190, sizeEstimateKb: 140, downloadedAt: null, version: 1 },
];

export default function OfflinePackManager() {
  const { user } = useAuth();
  const [packs, setPacks] = useState<OfflinePack[]>(AVAILABLE_PACKS);
  const [downloading, setDownloading] = useState<string | null>(null);
  const [offlineCount, setOfflineCount] = useState(0);
  const [storage, setStorage] = useState<{ usedMb: number; quotaMb: number } | null>(null);
  const [showClearConfirm, setShowClearConfirm] = useState(false);

  useEffect(() => {
    // Load saved pack metadata
    getAllPackMeta().then((saved) => {
      setPacks((prev) => prev.map((p) => {
        const savedPack = saved.find((s) => s.id === p.id);
        return savedPack ?? p;
      }));
    });
    getOfflineCampsiteCount().then(setOfflineCount);
    getStorageEstimate().then(setStorage);
  }, []);

  const handleDownload = useCallback(async (pack: OfflinePack) => {
    setDownloading(pack.id);
    try {
      // Fetch campsites for this region from Supabase
      const { data: campsites } = await supabase
        .from("campsites")
        .select("*")
        .eq("country", pack.country)
        .or(`state_region.ilike.%${pack.label.split(" ")[0]}%,state_region.ilike.%${pack.label.split(" ").slice(-1)[0]}%`)
        .limit(500);

      if (campsites && campsites.length > 0) {
        const offlineCampsites: OfflineCampsite[] = campsites.map((c) => ({
          id: (c as { id: string }).id,
          name: (c as { name: string }).name,
          lat: (c as { lat: number }).lat,
          lng: (c as { lng: number }).lng,
          type: (c as { type: string }).type,
          country: (c as { country: string | null }).country,
          state_region: (c as { state_region: string | null }).state_region,
          avg_sun_hours: (c as { avg_sun_hours: number | null }).avg_sun_hours,
          solar_score: (c as { solar_score: number | null }).solar_score,
          is_free: (c as { is_free: boolean }).is_free,
          facilities: (c as { facilities: string[] }).facilities ?? [],
          psh_jan: (c as { psh_jan: number | null }).psh_jan,
          psh_feb: (c as { psh_feb: number | null }).psh_feb,
          psh_mar: (c as { psh_mar: number | null }).psh_mar,
          psh_apr: (c as { psh_apr: number | null }).psh_apr,
          psh_may: (c as { psh_may: number | null }).psh_may,
          psh_jun: (c as { psh_jun: number | null }).psh_jun,
          psh_jul: (c as { psh_jul: number | null }).psh_jul,
          psh_aug: (c as { psh_aug: number | null }).psh_aug,
          psh_sep: (c as { psh_sep: number | null }).psh_sep,
          psh_oct: (c as { psh_oct: number | null }).psh_oct,
          psh_nov: (c as { psh_nov: number | null }).psh_nov,
          psh_dec: (c as { psh_dec: number | null }).psh_dec,
          photo_url: (c as { photo_url: string | null }).photo_url,
          avg_signal_bars: (c as { avg_signal_bars: number | null }).avg_signal_bars,
          avg_road_condition: (c as { avg_road_condition: string | null }).avg_road_condition,
          common_shade_level: (c as { common_shade_level: string | null }).common_shade_level,
          starlink_success_rate: (c as { starlink_success_rate: number | null }).starlink_success_rate,
          _cached_at: Date.now(),
        }));

        await saveCampsitesOffline(offlineCampsites);
      }

      const updatedPack: OfflinePack = { ...pack, downloadedAt: Date.now() };
      await savePackMeta(updatedPack);
      setPacks((prev) => prev.map((p) => p.id === pack.id ? updatedPack : p));
      getOfflineCampsiteCount().then(setOfflineCount);
      getStorageEstimate().then(setStorage);
    } catch { /* silent */ }
    setDownloading(null);
  }, []);

  const handleClearAll = async () => {
    await clearAllOfflineData();
    setPacks((prev) => prev.map((p) => ({ ...p, downloadedAt: null })));
    setOfflineCount(0);
    setStorage(null);
    setShowClearConfirm(false);
  };

  const downloadedPacks = packs.filter((p) => p.downloadedAt != null);
  const availablePacks = packs.filter((p) => p.downloadedAt == null);

  return (
    <div className="rounded-2xl border overflow-hidden" style={{ background: "#fff", borderColor: "#e8e3da" }}>
      <div className="px-5 py-4 border-b flex items-center gap-2.5" style={{ borderColor: "#f0ece4", background: "#faf8f4" }}>
        <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: "rgba(56,189,248,0.1)", border: "1px solid rgba(56,189,248,0.2)" }}>
          <i className="ri-wifi-off-line text-sm" style={{ color: "#38bdf8" }} />
        </div>
        <div className="flex-1">
          <p className="text-sm font-black" style={{ color: "var(--color-ink)" }}>Offline Packs</p>
          <p className="text-[10px]" style={{ color: "#a0b0a4" }}>{offlineCount} campsites cached · {storage ? `${storage.usedMb}MB used` : "—"}</p>
        </div>
      </div>

      <div className="p-4 flex flex-col gap-3">
        {/* Downloaded packs */}
        {downloadedPacks.length > 0 && (
          <div className="flex flex-col gap-2">
            <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: "var(--color-success)" }}>Downloaded</p>
            {downloadedPacks.map((pack) => (
              <div key={pack.id} className="flex items-center gap-3 p-3 rounded-xl" style={{ background: "rgba(34,197,94,0.04)", border: "1px solid rgba(34,197,94,0.15)" }}>
                <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: "rgba(34,197,94,0.12)" }}>
                  <i className="ri-check-line text-sm" style={{ color: "var(--color-success)" }} />
                </div>
                <div className="flex-1">
                  <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{pack.label}</p>
                  <p className="text-[10px]" style={{ color: "#9a9a8a" }}>
                    {pack.campsiteCount} campsites · {pack.sizeEstimateKb}KB · Downloaded {pack.downloadedAt ? new Date(pack.downloadedAt).toLocaleDateString("en", { month: "short", day: "numeric" }) : ""}
                  </p>
                </div>
                <span className="text-[9px] font-bold px-2 py-0.5 rounded-full" style={{ background: "rgba(34,197,94,0.12)", color: "var(--color-success)" }}>Ready</span>
              </div>
            ))}
          </div>
        )}

        {/* Available packs */}
        {availablePacks.length > 0 && (
          <div className="flex flex-col gap-2">
            <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: "#a0b0a4" }}>Available</p>
            {availablePacks.map((pack) => (
              <div key={pack.id} className="flex items-center gap-3 p-3 rounded-xl border" style={{ background: "#fff", borderColor: "#e8e3da" }}>
                <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: "#f0ece4" }}>
                  <i className="ri-download-cloud-line text-sm" style={{ color: "#a0b0a4" }} />
                </div>
                <div className="flex-1">
                  <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{pack.label}</p>
                  <p className="text-[10px]" style={{ color: "#9a9a8a" }}>{pack.campsiteCount} campsites · {pack.sizeEstimateKb}KB</p>
                </div>
                <button
                  onClick={() => handleDownload(pack)}
                  disabled={downloading === pack.id}
                  className="text-[10px] font-bold px-3 py-1.5 rounded-lg cursor-pointer whitespace-nowrap flex-shrink-0 transition-all disabled:opacity-50"
                  style={{ background: "#f0ece4", color: "#6b7c6e" }}
                >
                  {downloading === pack.id ? (
                    <><i className="ri-loader-4-line animate-spin text-[10px]" />Downloading...</>
                  ) : (
                    <><i className="ri-download-line text-[10px]" />Download</>
                  )}
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Clear all */}
        {downloadedPacks.length > 0 && (
          <div className="pt-2 border-t" style={{ borderColor: "#f0ece4" }}>
            {showClearConfirm ? (
              <div className="flex items-center gap-2">
                <p className="text-[11px] flex-1" style={{ color: "#f43f5e" }}>Clear all offline data?</p>
                <button onClick={handleClearAll} className="text-[10px] font-bold px-3 py-1.5 rounded-lg cursor-pointer whitespace-nowrap" style={{ background: "#f43f5e", color: "#fff" }}>
                  Confirm
                </button>
                <button onClick={() => setShowClearConfirm(false)} className="text-[10px] font-bold px-3 py-1.5 rounded-lg cursor-pointer whitespace-nowrap" style={{ background: "#f0ece4", color: "#6b7c6e" }}>
                  Cancel
                </button>
              </div>
            ) : (
              <button
                onClick={() => setShowClearConfirm(true)}
                className="flex items-center gap-1.5 text-[10px] font-bold cursor-pointer"
                style={{ color: "#a0b0a4" }}
              >
                <i className="ri-delete-bin-line text-[10px]" />Clear all offline data
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}