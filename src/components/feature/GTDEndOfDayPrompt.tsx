/**
 * GTDEndOfDayPrompt — gentle nudge at 6pm to capture before closing up.
 * Checks GTD settings for the configured time and whether it's been shown today.
 */
import { useState, useEffect } from "react";
import FadeIn from "@/components/base/FadeIn";
import { loadGTDSettings } from "@/lib/gtdSettings";

const EOD_KEY = "offgrid_gtd_eod_shown";

export default function GTDEndOfDayPrompt() {
  const [show, setShow] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const settings = loadGTDSettings();
    if (!settings.endOfDayPrompt) return;

    const checkTime = () => {
      const now = new Date();
      const [h, m] = settings.endOfDayTime.split(":").map(Number);
      const isTime = now.getHours() === h && now.getMinutes() >= m && now.getMinutes() < m + 30;
      const shownToday = localStorage.getItem(EOD_KEY) === new Date().toDateString();
      if (isTime && !shownToday && !dismissed) {
        setShow(true);
      }
    };

    checkTime();
    const interval = setInterval(checkTime, 60000); // check every minute
    return () => clearInterval(interval);
  }, [dismissed]);

  const handleDismiss = () => {
    setShow(false);
    setDismissed(true);
    try { localStorage.setItem(EOD_KEY, new Date().toDateString()); } catch { /* ignore */ }
  };

  const handleCapture = () => {
    handleDismiss();
    window.dispatchEvent(new CustomEvent("offgrid:open-gtd-inbox"));
  };

  if (!show) return null;

  return (
    <div
      className="fixed bottom-32 right-5 z-[85] max-w-xs"
      style={{ filter: "drop-shadow(0 8px 24px color-mix(in srgb, #000 12%, transparent))" }}
    >
      <FadeIn delay={0} duration={300}>
        <div className="rounded-2xl overflow-hidden" style={{ background: "#fff", border: "1px solid #e0dbd0" }}>
          <div className="px-4 py-3 flex items-start gap-3">
            <div className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "rgba(232,160,32,0.1)" }}>
              <i className="ri-sun-foggy-line text-sm" style={{ color: "#e8a020" }} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-extrabold mb-0.5" style={{ color: "#1c2b1e" }}>End of day check-in</p>
              <p className="text-[11px] leading-relaxed" style={{ color: "#6b7c6e" }}>
                Anything on your mind from today&apos;s build session? Capture it before you close up.
              </p>
            </div>
            <button onClick={handleDismiss} className="w-5 h-5 flex items-center justify-center rounded-md cursor-pointer flex-shrink-0" style={{ color: "#c0c8be" }}>
              <i className="ri-close-line text-xs" />
            </button>
          </div>
          <div className="px-4 pb-3 flex gap-2">
            <button
              onClick={handleCapture}
              className="flex-1 py-2 rounded-xl text-[11px] font-bold text-white cursor-pointer whitespace-nowrap"
              style={{ background: "var(--color-learn)" }}
            >
              <i className="ri-inbox-line mr-1" />Capture now
            </button>
            <button
              onClick={handleDismiss}
              className="px-3 py-2 rounded-xl text-[11px] font-bold cursor-pointer whitespace-nowrap"
              style={{ background: "#f5f2ec", color: "#9a9a8a" }}
            >
              Not today
            </button>
          </div>
        </div>
      </FadeIn>
    </div>
  );
}
