import { useState, useEffect } from "react";
import { subscribeToOnlineStatus, isOffline } from "@/lib/offlineStore";

export default function OfflineBanner() {
  const [offline, setOffline] = useState(isOffline());
  const [justCameBack, setJustCameBack] = useState(false);

  useEffect(() => {
    const unsub = subscribeToOnlineStatus((online) => {
      if (online && offline) {
        setJustCameBack(true);
        setTimeout(() => setJustCameBack(false), 4000);
      }
      setOffline(!online);
    });
    return unsub;
  }, [offline]);

  if (!offline && !justCameBack) return null;

  if (justCameBack) {
    return (
      <div className="fixed top-[72px] left-0 right-0 z-40 flex items-center justify-center px-4 py-2.5 transition-all" style={{ background: "rgba(34,197,94,0.95)", backdropFilter: "blur(8px)" }}>
        <div className="flex items-center gap-2">
          <i className="ri-wifi-line text-sm text-white" />
          <span className="text-sm font-bold text-white">Back online — syncing your data</span>
          <i className="ri-loader-4-line animate-spin text-sm text-white/70" />
        </div>
      </div>
    );
  }

  return (
    <div className="fixed top-[72px] left-0 right-0 z-40 flex items-center justify-center px-4 py-2.5" style={{ background: "rgba(28,43,30,0.95)", backdropFilter: "blur(8px)" }}>
      <div className="flex items-center gap-3 max-w-2xl w-full">
        <div className="w-6 h-6 flex items-center justify-center rounded-full flex-shrink-0" style={{ background: "rgba(234,179,8,0.20)" }}>
          <i className="ri-wifi-off-line text-xs" style={{ color: "#eab308" }} />
        </div>
        <div className="flex-1 min-w-0">
          <span className="text-sm font-bold text-white">You&apos;re offline</span>
          <span className="text-xs text-white/60 ml-2">Using cached data — solar forecasts use historical averages</span>
        </div>
        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full flex-shrink-0" style={{ background: "rgba(234,179,8,0.15)", border: "1px solid rgba(234,179,8,0.25)" }}>
          <div className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: "#eab308" }} />
          <span className="text-[10px] font-bold" style={{ color: "#eab308" }}>Offline mode</span>
        </div>
      </div>
    </div>
  );
}