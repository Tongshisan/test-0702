/**
 * LastSessionStrip — shows returning authenticated users a single dismissable
 * line at the top of /rigs reminding them what they were working on.
 *
 * Rules:
 *  - Only authenticated users
 *  - Only shown if gap since last visit is >= 7 days
 *  - Max once per 3-day session window
 *  - Driven by useRecentTools + active setup name
 */

import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { getRecentTools } from "@/hooks/useRecentTools";
import { usePalette } from "@/hooks/usePalette";
import { safeParseJson } from "@/lib/safeStorage";

const LAST_VISIT_KEY = "offgrid_last_visit_ts";
const STRIP_SHOWN_KEY = "offgrid_last_session_strip_shown";
const STRIP_DISMISSED_KEY = "offgrid_last_session_strip_dismissed";

const SHOW_AGAIN_AFTER_MS = 3 * 24 * 60 * 60 * 1000; // 3 days
const GAP_THRESHOLD_MS    = 7 * 24 * 60 * 60 * 1000; // 7 days

function getDaysSince(ts: number): number {
  return Math.floor((Date.now() - ts) / (1000 * 60 * 60 * 24));
}

function formatDaysAgo(days: number): string {
  if (days === 0) return "earlier today";
  if (days === 1) return "yesterday";
  if (days < 7) return `${days} days ago`;
  if (days < 14) return "last week";
  return `${Math.floor(days / 7)} weeks ago`;
}

export default function LastSessionStrip() {
  const { user, authReady } = useAuth();
  const navigate = useNavigate();
  const palette = usePalette();
  const [visible, setVisible] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [stripData, setStripData] = useState<{
    toolLabel: string;
    toolPath: string;
    toolIcon: string;
    daysAgo: number;
    setupName: string | null;
  } | null>(null);

  useEffect(() => {
    if (!authReady || !user) return;

    // Check if we already showed this recently (within 3-day window)
    try {
      const lastShown = localStorage.getItem(STRIP_SHOWN_KEY);
      if (lastShown) {
        const shownTs = parseInt(lastShown, 10);
        if (Date.now() - shownTs < SHOW_AGAIN_AFTER_MS) return;
      }
    } catch { /* ignore */ }

    // Check gap since last visit
    let lastVisitTs: number | null = null;
    try {
      const raw = localStorage.getItem(LAST_VISIT_KEY);
      if (raw) lastVisitTs = parseInt(raw, 10);
    } catch { /* ignore */ }

    // Record this visit
    try { localStorage.setItem(LAST_VISIT_KEY, String(Date.now())); } catch { /* ignore */ }

    if (!lastVisitTs || (Date.now() - lastVisitTs) < GAP_THRESHOLD_MS) return;

    // Get recent tools
    const recentTools = getRecentTools();
    if (recentTools.length === 0) return;

    const lastTool = recentTools[0];
    const daysAgo = getDaysSince(lastVisitTs);

    // Get setup name from cache
    let setupName: string | null = null;
    try {
      const cacheRaw = localStorage.getItem("offgrid_active_rig") ?? localStorage.getItem("offgrid_active_setup");
      if (cacheRaw) {
        const cache = safeParseJson(cacheRaw, null) as { name?: string; system_label?: string } | null;
        setupName = cache?.name ?? cache?.system_label ?? null;
      }
    } catch { /* ignore */ }

    setStripData({
      toolLabel: lastTool.label,
      toolPath: lastTool.path,
      toolIcon: lastTool.icon,
      daysAgo,
      setupName,
    });

    // Mark as shown
    try { localStorage.setItem(STRIP_SHOWN_KEY, String(Date.now())); } catch { /* ignore */ }

    setTimeout(() => setVisible(true), 400);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, user?.id]);

  const handleDismiss = () => {
    setDismissed(true);
    setVisible(false);
  };

  const handleContinue = () => {
    if (stripData?.toolPath) navigate(stripData.toolPath);
    handleDismiss();
  };

  if (!stripData || dismissed) return null;

  const { toolLabel, toolIcon, daysAgo, setupName } = stripData;

  return (
    <div
      className="overflow-hidden transition-all duration-500"
      style={{
        maxHeight: visible ? "80px" : "0px",
        opacity: visible ? 1 : 0,
      }}
    >
      <div
        className="flex items-center gap-3 px-4 py-3 border-b"
        style={{
          background: `color-mix(in srgb, ${palette.learn} 5%, #fff)`,
          borderColor: `color-mix(in srgb, ${palette.learn} 20%, transparent)`,
        }}
      >
        <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `color-mix(in srgb, ${palette.learn} 12%, transparent)` }}>
          <i className={`${toolIcon} text-sm`} style={{ color: palette.learn }} />
        </div>

        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold truncate" style={{ color: "#1c2b1e" }}>
            Welcome back to your rig{setupName ? ` — ${setupName}` : ""}
            <span className="font-normal" style={{ color: "#6b7c6e" }}>
              {" "}· You were working on <strong>{toolLabel}</strong> {formatDaysAgo(daysAgo)}
            </span>
          </p>
        </div>

        <button
          onClick={handleContinue}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap flex-shrink-0 transition-all text-white"
          style={{ background: palette.learn }}
          onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.opacity = "0.85"; }}
          onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.opacity = "1"; }}
        >
          Continue <i className="ri-arrow-right-line text-[10px]" />
        </button>

        <button
          onClick={handleDismiss}
          className="w-6 h-6 flex items-center justify-center rounded-full cursor-pointer flex-shrink-0 transition-all"
          style={{ color: "#a0b0a4" }}
          onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "#6b7c6e"; }}
          onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = "#a0b0a4"; }}
        >
          <i className="ri-close-line text-sm" />
        </button>
      </div>
    </div>
  );
}
