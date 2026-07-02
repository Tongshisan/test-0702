import { useEffect, useState, useRef } from "react";
import { REGION_STORAGE_KEY, REGIONS } from "@/lib/regionData";
import { safeParseJson } from "@/lib/safeStorage";

function readSubRegionLabel(): string | null {
  const raw = localStorage.getItem(REGION_STORAGE_KEY);
  const parsed = safeParseJson(raw, null) as { subRegion?: string } | null;
  return parsed?.subRegion ?? null;
}

interface ToastState {
  visible: boolean;
  label: string;
  flag: string;
  message: string;
}

const EMPTY_TOAST: ToastState = { visible: false, label: "", flag: "", message: "" };

// Build-type → friendly label
const BUILD_TYPE_LABEL: Record<string, string> = {
  van:      "van build",
  cabin:    "cabin build",
  boat:     "boat build",
  caravan:  "caravan build",
  rv:       "RV build",
  vehicle:  "vehicle build",
  shed:     "shed build",
  ute:      "4WD / ute build",
};

// ── Last-synced badge ─────────────────────────────────────────────────────────
// Persisted in localStorage so it survives page reloads
const LAST_SYNC_KEY = "offgrid-theme-last-sync";

interface LastSyncInfo {
  ts: number;           // unix ms
  paletteName: string;
  regionLabel: string;
  setupType: string | null;
  locationName: string | null;
  flag: string;
}

function readLastSync(): LastSyncInfo | null {
  const raw = localStorage.getItem(LAST_SYNC_KEY);
  return safeParseJson(raw, null) as LastSyncInfo | null;
}

function writeLastSync(info: LastSyncInfo): void {
  try { localStorage.setItem(LAST_SYNC_KEY, JSON.stringify(info)); } catch { /* ignore */ }
}

function formatRelativeTime(ts: number): string {
  const diff = Date.now() - ts;
  const mins = Math.floor(diff / 60_000);
  const hours = Math.floor(diff / 3_600_000);
  const days = Math.floor(diff / 86_400_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days === 1) return "yesterday";
  return `${days}d ago`;
}

// ── Main component ────────────────────────────────────────────────────────────

export default function RegionToast() {
  const [toast, setToast] = useState<ToastState>(EMPTY_TOAST);
  // Badge state kept for internal tracking but badge is not rendered
  const [lastSync, setLastSync] = useState<LastSyncInfo | null>(readLastSync);
  const [relTime, setRelTime] = useState<string>("");
  const [subRegionLabel, setSubRegionLabel] = useState<string | null>(readSubRegionLabel);
  const badgeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Update relative time every minute
  useEffect(() => {
    if (!lastSync) return;
    setRelTime(formatRelativeTime(lastSync.ts));
    const interval = setInterval(() => setRelTime(formatRelativeTime(lastSync.ts)), 60_000);
    return () => clearInterval(interval);
  }, [lastSync]);

  // Badge removed — kept as no-op for event handler compatibility
  function showBadgeAfterToast() {
    if (badgeTimerRef.current) clearTimeout(badgeTimerRef.current);
  }

  // ── Region switcher (manual change) ──────────────────────────────────────
  useEffect(() => {
    function handleStorage(e: StorageEvent) {
      if (e.key !== REGION_STORAGE_KEY || !e.newValue) return;
      const parsed = safeParseJson(e.newValue, null) as { regionCode?: string; subRegion?: string } | null;
      if (!parsed) return;
      setSubRegionLabel(parsed.subRegion ?? null);
      const code = parsed?.regionCode;
      if (!code) return;
      const region = REGIONS.find((r) => r.code === code);
      if (!region) return;
      setToast({ visible: true, label: region.label, flag: region.flag, message: `Region set to ${region.label}` });
    }
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  // ── Auto-applied palette from setup location ──────────────────────────────
  useEffect(() => {
    function handleAutoApplied(e: Event) {
      const detail = (e as CustomEvent<{
        paletteName: string;
        regionLabel: string;
        setupName: string;
        setupType: string | null;
        locationName: string | null;
        isPlanningDest?: boolean;
        expiryStr?: string;
      } | null>).detail;

      // Event fired without detail (e.g. from LocaleThemeInit re-apply) — skip toast
      if (!detail || !detail.regionLabel) return;

      const buildLabel = detail.setupType ? BUILD_TYPE_LABEL[detail.setupType] ?? "build" : "build";
      const location = detail.locationName ?? detail.regionLabel;
      const flag = getRegionFlag(detail.regionLabel);

      const message = detail.isPlanningDest
        ? `Planning: ${location}${detail.expiryStr ?? ""}`
        : `Theme matched to your ${location} ${buildLabel}`;

      setToast({ visible: true, label: detail.regionLabel, flag, message });

      // Persist last-sync info
      const syncInfo: LastSyncInfo = {
        ts: Date.now(),
        paletteName: detail.isPlanningDest ? `Planning: ${detail.paletteName}` : detail.paletteName,
        regionLabel: detail.regionLabel,
        setupType: detail.setupType,
        locationName: detail.locationName,
        flag,
      };
      writeLastSync(syncInfo);
      setLastSync(syncInfo);
      setRelTime(formatRelativeTime(syncInfo.ts));
      showBadgeAfterToast();
    }

    function handlePlanningCleared(e: Event) {
      const detail = (e as CustomEvent<{ setupName: string; wasExpired?: boolean; locationName?: string }>).detail;
      const msg = detail.wasExpired
        ? `${detail.locationName ?? "Trip"} ended — theme reverted to home`
        : `Trip cleared — ${detail.setupName} back to home theme`;
      setToast({ visible: true, label: "Home", flag: "🏠", message: msg });
    }

    function handleSeasonChanged(e: Event) {
      const detail = (e as CustomEvent<{
        from: string;
        to: string;
        seasonName: string;
        emoji: string;
        verb: string;
        lat: number | null;
      }>).detail;

      setToast({
        visible: true,
        label: detail.seasonName,
        flag: detail.emoji,
        message: `Theme ${detail.verb} for the season`,
      });

      // Persist last-sync info for the badge
      const syncInfo: LastSyncInfo = {
        ts: Date.now(),
        paletteName: `${detail.seasonName} season`,
        regionLabel: detail.seasonName,
        setupType: null,
        locationName: null,
        flag: detail.emoji,
      };
      writeLastSync(syncInfo);
      setLastSync(syncInfo);
      setRelTime(formatRelativeTime(syncInfo.ts));
      showBadgeAfterToast();
    }

    window.addEventListener("offgrid:palette-auto-applied", handleAutoApplied);
    window.addEventListener("offgrid:planning-dest-cleared", handlePlanningCleared);
    window.addEventListener("offgrid:season-changed", handleSeasonChanged);
    return () => {
      window.removeEventListener("offgrid:palette-auto-applied", handleAutoApplied);
      window.removeEventListener("offgrid:planning-dest-cleared", handlePlanningCleared);
      window.removeEventListener("offgrid:season-changed", handleSeasonChanged);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Auto-dismiss toast ────────────────────────────────────────────────────
  useEffect(() => {
    if (!toast.visible) return;
    const t = setTimeout(() => setToast((prev) => ({ ...prev, visible: false })), 3200);
    return () => clearTimeout(t);
  }, [toast.visible]);

  // Badge removed — no mount effect needed

  return (
    <>
      {/* ── Toast notification ── */}
      <div
        className="fixed bottom-6 left-1/2 z-[9999] pointer-events-none"
        style={{
          transform: toast.visible
            ? "translateX(-50%) translateY(0)"
            : "translateX(-50%) translateY(14px)",
          transition: "opacity 0.3s ease, transform 0.3s ease",
          opacity: toast.visible ? 1 : 0,
        }}
      >
        <div
          className="flex items-center gap-2.5 px-5 py-3 rounded-full text-sm font-semibold whitespace-nowrap"
          style={{
            background: "rgba(28,43,30,0.92)",
            color: "white",
            backdropFilter: "blur(12px)",
          }}
        >
          {toast.flag && (
            <span className="text-base leading-none">{toast.flag}</span>
          )}
          <span>{toast.message}</span>
          <div className="w-4 h-4 flex items-center justify-center">
            <i className="ri-check-line text-sm" style={{ color: "#6ee7b7" }} />
          </div>
        </div>
      </div>

      {/* Badge removed — was bottom-left persistent region indicator */}
    </>
  );
}

/** Best-effort flag lookup from a region label string */
function getRegionFlag(regionLabel: string): string {
  const lower = regionLabel.toLowerCase();
  // Oceania
  if (lower.includes("new zealand") || lower.includes("aotearoa")) return "🇳🇿";
  if (lower.includes("australia") || lower.includes("outback") || lower.includes("queensland") || lower.includes("victoria") || lower.includes("tasmania") || lower.includes("new south wales") || lower.includes("western australia") || lower.includes("south australia") || lower.includes("northern territory") || lower.includes("pilbara") || lower.includes("kimberley") || lower.includes("flinders") || lower.includes("barossa") || lower.includes("daintree") || lower.includes("nsw") || lower.includes("act") || lower.includes("temperate south")) return "🇦🇺";
  // Africa
  if (lower.includes("south africa") || lower.includes("cape") || lower.includes("fynbos") || lower.includes("highveld") || lower.includes("gauteng") || lower.includes("kwazulu")) return "🇿🇦";
  if (lower.includes("kenya") || lower.includes("tanzania") || lower.includes("ethiopia") || lower.includes("uganda") || lower.includes("savanna") || lower.includes("east africa")) return "🌍";
  if (lower.includes("nigeria") || lower.includes("ghana") || lower.includes("west africa")) return "🌍";
  if (lower.includes("morocco") || lower.includes("tunisia") || lower.includes("algeria") || lower.includes("egypt")) return "🌍";
  // Europe
  if (lower.includes("united kingdom") || lower.includes("england") || lower.includes("wales") || lower.includes("northern ireland") || lower.includes("moorland")) return "🇬🇧";
  if (lower.includes("scotland") || lower.includes("highland")) return "🏴󠁧󠁢󠁳󠁣󠁴󠁿";
  if (lower.includes("ireland")) return "🇮🇪";
  if (lower.includes("norway") || lower.includes("sweden") || lower.includes("finland") || lower.includes("denmark") || lower.includes("nordic") || lower.includes("scandinavia")) return "🌲";
  if (lower.includes("germany")) return "🇩🇪";
  if (lower.includes("france")) return "🇫🇷";
  if (lower.includes("spain") || lower.includes("portugal") || lower.includes("italy") || lower.includes("greece") || lower.includes("mediterranean")) return "🌊";
  if (lower.includes("europe")) return "🇪🇺";
  // North America
  if (lower.includes("canada") || lower.includes("british columbia") || lower.includes("ontario") || lower.includes("alberta") || lower.includes("quebec")) return "🇨🇦";
  if (lower.includes("united states") || lower.includes("usa") || lower.includes("california") || lower.includes("texas") || lower.includes("colorado") || lower.includes("pacific northwest") || lower.includes("great plains") || lower.includes("eastern seaboard") || lower.includes("rocky mountain") || lower.includes("arizona") || lower.includes("nevada") || lower.includes("new england") || lower.includes("florida") || lower.includes("hawaii")) return "🇺🇸";
  if (lower.includes("alaska")) return "🇺🇸";
  // Latin America
  if (lower.includes("brazil")) return "🇧🇷";
  if (lower.includes("colombia")) return "🇨🇴";
  if (lower.includes("peru")) return "🇵🇪";
  if (lower.includes("chile") || lower.includes("patagonia")) return "🏔️";
  if (lower.includes("argentina")) return "🇦🇷";
  if (lower.includes("mexico")) return "🇲🇽";
  if (lower.includes("andes") || lower.includes("amazon") || lower.includes("latin america")) return "🌎";
  // Asia
  if (lower.includes("japan")) return "🇯🇵";
  if (lower.includes("south korea") || lower.includes("korea")) return "🇰🇷";
  if (lower.includes("china")) return "🇨🇳";
  if (lower.includes("taiwan")) return "🇹🇼";
  if (lower.includes("east asia") || lower.includes("east asian")) return "🎋";
  if (lower.includes("india") || lower.includes("rajasthan") || lower.includes("kerala") || lower.includes("himalaya")) return "🇮🇳";
  if (lower.includes("pakistan")) return "🇵🇰";
  if (lower.includes("nepal")) return "🇳🇵";
  if (lower.includes("indian subcontinent")) return "🇮🇳";
  if (lower.includes("thailand")) return "🇹🇭";
  if (lower.includes("indonesia") || lower.includes("bali")) return "🇮🇩";
  if (lower.includes("philippines")) return "🇵🇭";
  if (lower.includes("malaysia") || lower.includes("singapore")) return "🌴";
  if (lower.includes("vietnam")) return "🇻🇳";
  if (lower.includes("tropical") || lower.includes("monsoon") || lower.includes("southeast asia")) return "🌴";
  // Middle East
  if (lower.includes("uae") || lower.includes("dubai") || lower.includes("saudi") || lower.includes("qatar") || lower.includes("kuwait") || lower.includes("oman") || lower.includes("bahrain")) return "🏜️";
  if (lower.includes("jordan") || lower.includes("iraq") || lower.includes("iran") || lower.includes("yemen")) return "🏜️";
  if (lower.includes("desert") || lower.includes("oasis") || lower.includes("middle east") || lower.includes("north africa")) return "🏜️";
  // Pacific
  if (lower.includes("pacific") || lower.includes("hawaii")) return "🌊";
  // Global fallback
  if (lower.includes("global") || lower.includes("coastal")) return "🌊";
  return "🌍";
}
