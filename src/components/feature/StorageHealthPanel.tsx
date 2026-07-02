/**
 * StorageHealthPanel — Storage bucket health monitoring
 */

import type { StorageHealth } from "@/hooks/useEnhancedDiagnostics";

const BG = "#f8f6f1";
const CARD = "#ffffff";
const TEXT = "#1c2b1e";
const MUTED = "#6b7c6e";
const FAINT = "#a0b0a4";
const BORDER = "#e0dbd0";
const ACCENT = "#1a5c3a";

interface Props {
  health: StorageHealth | null;
  loading: boolean;
}

export default function StorageHealthPanel({ health, loading }: Props) {
  if (loading) {
    return (
      <div className="rounded-xl border p-4" style={{ background: CARD, borderColor: BORDER }}>
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 border-2 rounded-full animate-spin" style={{ borderColor: `${ACCENT}30`, borderTopColor: ACCENT }} />
          <span className="text-xs" style={{ color: FAINT }}>Loading storage health...</span>
        </div>
      </div>
    );
  }

  if (!health) {
    return (
      <div className="rounded-xl border p-4" style={{ background: CARD, borderColor: BORDER }}>
        <p className="text-xs" style={{ color: FAINT }}>Storage data unavailable</p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border p-4" style={{ background: CARD, borderColor: BORDER }}>
      <div className="flex items-center gap-2 mb-3">
        <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: `${ACCENT}12` }}>
          <i className="ri-hard-drive-2-line text-sm" style={{ color: ACCENT }} />
        </div>
        <p className="text-xs font-bold" style={{ color: TEXT }}>Storage Health</p>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="flex flex-col gap-1 p-2 rounded-lg" style={{ background: BG }}>
          <span className="text-[9px]" style={{ color: FAINT }}>Total Size</span>
          <span className="text-sm font-bold" style={{ color: TEXT }}>{health.totalSizeMb > 0 ? `${health.totalSizeMb} MB` : "N/A"}</span>
        </div>
        <div className="flex flex-col gap-1 p-2 rounded-lg" style={{ background: BG }}>
          <span className="text-[9px]" style={{ color: FAINT }}>Buckets</span>
          <span className="text-sm font-bold" style={{ color: TEXT }}>{health.bucketCount}</span>
        </div>
        <div className="flex flex-col gap-1 p-2 rounded-lg" style={{ background: BG }}>
          <span className="text-[9px]" style={{ color: FAINT }}>7d Growth</span>
          <span className="text-sm font-bold" style={{ color: health.growth7dMb > 100 ? "#ca8a04" : ACCENT }}>
            {health.growth7dMb > 0 ? `+${health.growth7dMb} MB` : "N/A"}
          </span>
        </div>
        <div className="flex flex-col gap-1 p-2 rounded-lg" style={{ background: BG }}>
          <span className="text-[9px]" style={{ color: FAINT }}>Orphaned</span>
          <span className="text-sm font-bold" style={{ color: health.orphanedFiles > 0 ? "#dc2626" : "#16a34a" }}>
            {health.orphanedFiles > 0 ? health.orphanedFiles : "None"}
          </span>
        </div>
      </div>
    </div>
  );
}