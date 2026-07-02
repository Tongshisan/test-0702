import { useState, useEffect } from "react";
import { isOffline, subscribeToOnlineStatus, getStorageEstimate, getOfflineCampsiteCount } from "@/lib/offlineStore";
import FadeIn from "@/components/base/FadeIn";

export default function OfflineModeIndicator() {
  const [online, setOnline] = useState(!isOffline());
  const [showBanner, setShowBanner] = useState(false);
  const [storageInfo, setStorageInfo] = useState<{ usedMb: number; quotaMb: number } | null>(null);
  const [campsiteCount, setCampsiteCount] = useState(0);

  useEffect(() => {
    const unsub = subscribeToOnlineStatus((isOnline) => {
      setOnline(isOnline);
      if (!isOnline) setShowBanner(true);
    });
    return unsub;
  }, []);

  useEffect(() => {
    getStorageEstimate().then(setStorageInfo);
    getOfflineCampsiteCount().then(setCampsiteCount);
  }, []);

  if (online && !showBanner) return null;

  return (
    <FadeIn>
      <div
        className="fixed bottom-20 left-4 right-4 md:left-auto md:right-4 md:w-80 z-[400] rounded-2xl p-4"
        style={{
          background: online ? "#22c55e10" : "#ef444410",
          border: `1px solid ${online ? "#22c55e30" : "#ef444430"}`,
          backdropFilter: "blur(12px)",
        }}
      >
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: online ? "#22c55e20" : "#ef444420" }}>
            <i className={`${online ? "ri-wifi-line" : "ri-wifi-off-line"} text-sm`} style={{ color: online ? "#22c55e" : "var(--color-danger)" }} />
          </div>
          <div className="flex-1">
            <p className="text-xs font-bold" style={{ color: online ? "#22c55e" : "var(--color-danger)" }}>
              {online ? "Back online" : "You're offline"}
            </p>
            <p className="text-[10px] mt-0.5" style={{ color: "#6b7c6e" }}>
              {online
                ? "Syncing your data now."
                : `${campsiteCount} campsites cached. Your build data is available offline.`}
            </p>
            {storageInfo && (
              <p className="text-[9px] mt-1" style={{ color: "#a0b0a4" }}>
                Storage: {storageInfo.usedMb}MB / {storageInfo.quotaMb}MB
              </p>
            )}
          </div>
          <button
            onClick={() => setShowBanner(false)}
            className="w-6 h-6 flex items-center justify-center rounded-lg cursor-pointer flex-shrink-0"
            style={{ color: "#a0b0a4" }}
          >
            <i className="ri-close-line text-xs" />
          </button>
        </div>
      </div>
    </FadeIn>
  );
}