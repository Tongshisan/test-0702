import { BrowserRouter, useLocation, useNavigate } from "react-router-dom";
import { AppRoutes } from "./router";
import { I18nextProvider } from "react-i18next";
import i18n from "./i18n";
import { useEffect, useState, Component, useRef } from "react";
import type { ReactNode, ErrorInfo } from "react";
import { AuthProvider, useAuth } from "./contexts/AuthContext";
import { ToastProvider, useToast } from "./contexts/ToastContext";
import { AdminViewProvider } from "./contexts/AdminViewContext";
import AdminViewBanner from "./components/feature/AdminViewBanner";
import { PageHelpProvider } from "./contexts/PageHelpContext";
import ContentCrossfade from "./components/feature/ContentCrossfade";
import ProfileSwitcher from "./components/feature/ProfileSwitcher";
import LoginReturnPanel from "./components/feature/LoginReturnPanel";
import { supabase } from "./lib/supabase";
import type { Profile } from "./lib/supabase";
import { getEffectiveLocaleTheme, getSavedLocaleOverride, getThemeForCountry, getThemeForSubRegion } from "./lib/themeLocale";
import { REGION_STORAGE_KEY } from "./lib/regionData";
import { PALETTES, applyPalette, loadSavedPaletteId, savePalette, resolvePaletteById, registerVariantPalettes, getSetupLatitude } from "./lib/palette";
import { THEME_PALETTE_VARIANTS } from "./lib/themePalettes";
import { getCurrentSeason, getSeasonName, type SeasonKey } from "./lib/seasonDetect";
import PredictiveWattStrip from "./components/feature/PredictiveWatt";
import PredictiveDeepeningStrip from "./components/feature/PredictiveDeepening";
import WattWakeWord from "./components/feature/watt/WattWakeWord";
import { hapticManager } from "./lib/hapticManager";
import { hapticManagerV2 } from "./lib/hapticManagerV2";
import { useDisplayDensity } from "./hooks/useDisplayDensity";
import OneMindEnforcer from "./components/feature/OneMindEnforcer";
import PointsToastContainer from "./components/feature/PointsToast";
import FirstContributionCeremony from "./components/feature/FirstContributionCeremony";
import TierUpgradeCeremony from "./components/feature/TierUpgradeCeremony";
import CelebrationConfetti from "./components/feature/CelebrationConfetti";
import TierOnboardingModal from "./components/feature/TierOnboardingModal";

registerVariantPalettes(THEME_PALETTE_VARIANTS);
import { NotificationToastContainer, seedDemoNotifications } from "./components/feature/NotificationToast";
import CookieConsent from "./components/base/CookieConsent";
import RegionToast from "./components/feature/RegionToast";
import SplashScreen from "./components/feature/SplashScreen";
import PostLoginPushNudge from "./components/feature/PostLoginPushNudge";
import WattDailyNudge from "./components/feature/WattDailyNudge";
import WattArrivalBanner from "./components/feature/WattArrivalBanner";
import CommandPalette, { useCommandPalette } from "./components/feature/CommandPalette";
import JumpInShelf from "./components/feature/JumpInShelf";
import OfflineBanner from "./components/feature/OfflineBanner";
import { DebugProvider } from "./contexts/DebugContext";
import DebugPanel from "./components/feature/DebugPanel";
import { WattProvider, useWatt } from "./contexts/WattContext";
import TextSelectionWatt from "./components/feature/TextSelectionWatt";
import WattPanel from "./components/feature/watt/WattPanel";
import ProactiveWattNudge from "./components/feature/watt/ProactiveWattNudge";
import WattPatternNudge from "./components/feature/watt/WattPatternNudge";
import WattDecayReview from "./components/feature/watt/WattDecayReview";
import WattMomentStack from "./components/feature/WattMoment";
import PastDueBanner from "./components/feature/PastDueBanner";
import OffloadCaptureModal from "@/components/feature/OffloadCaptureModal";
import GTDWeeklyReview from "./components/feature/GTDWeeklyReview";
import GTDKeyboardShortcuts from "./components/feature/GTDKeyboardShortcuts";
import GTDEndOfDayPrompt from "./components/feature/GTDEndOfDayPrompt";
import GTDFocusMode from "./components/feature/GTDFocusMode";

import SmartDefaults from "./components/feature/SmartDefaults";

import OfflineModeIndicator from "./components/feature/OfflineModeIndicator";
import MorningBriefing from "./components/feature/MorningBriefing";
import CelebrationMoments from "./components/feature/CelebrationMoments";
import ContinueWhereLeftOff from "./components/feature/ContinueWhereLeftOff";
import PwaInstallPrompt from "./components/feature/PwaInstallPrompt";
import SwUpdateToast from "./components/feature/SwUpdateToast";
import SafeAreaHelper from "./components/base/SafeAreaHelper";
import DemoNotificationClearer from "./components/feature/DemoNotificationClearer";
import { GlobalLayoutProvider } from "./contexts/GlobalLayoutContext";
import GlobalAppShell from "./components/feature/GlobalAppShell";

interface ErrorBoundaryState {
  error: Error | null;
  reportSent: boolean;
  reportSending: boolean;
  isChunkError: boolean;
  showDetails: boolean;
}

class ErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { error: null, reportSent: false, reportSending: false, isChunkError: false, showDetails: false };
  }
  static getDerivedStateFromError(error: Error) {
    const msg = error?.message ?? "";
    const isChunkError =
      msg.includes("Failed to fetch dynamically imported module") ||
      msg.includes("error loading dynamically imported module") ||
      msg.includes("Importing a module script failed") ||
      msg.includes("ChunkLoadError") ||
      msg.includes("Loading chunk");

    if (isChunkError) {
      const hasReloaded = sessionStorage.getItem("offgrid_chunk_reload");
      if (!hasReloaded) {
        sessionStorage.setItem("offgrid_chunk_reload", "1");
        const url = new URL(window.location.href);
        url.searchParams.set("v", Date.now().toString());
        window.location.replace(url.toString());
        return null;
      }
      return { error, isChunkError: true };
    }

    return { error, isChunkError: false };
  }
  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("[ErrorBoundary]", error, info);
  }

  handleSendReport = async () => {
    const { error } = this.state;
    if (!error) return;
    this.setState({ reportSending: true });
    try {
      await supabase.from("feedback").insert({
        type: "bug",
        message: `[AUTO CRASH REPORT]\n\nError: ${error.message}\n\nPage: ${window.location.pathname}\n\nStack:\n${error.stack ?? "N/A"}\n\nUser Agent: ${navigator.userAgent}`,
        page: window.location.pathname,
        created_at: new Date().toISOString(),
      });
      this.setState({ reportSent: true, reportSending: false });
    } catch {
      this.setState({ reportSending: false });
    }
  };

  render() {
    const { error, reportSent, reportSending, showDetails, isChunkError } = this.state;
    if (error) {
      if (isChunkError) {
        return (
          <div className="min-h-screen flex items-center justify-center p-6" style={{ background: "var(--color-surface, #faf8f4)" }}>
            <div className="text-center max-w-sm">
              <div className="w-10 h-10 border-2 rounded-full animate-spin mx-auto mb-4" style={{ borderColor: "color-mix(in srgb, var(--color-learn) 20%, transparent)", borderTopColor: "var(--color-learn)" }} />
              <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>Updating the app...</p>
              <p className="text-xs mb-4" style={{ color: "var(--color-ink-muted)" }}>A new version was just deployed. Hang tight while we fetch the latest files.</p>
              <button
                onClick={() => { const url = new URL(window.location.href); url.searchParams.set("v", Date.now().toString()); window.location.replace(url.toString()); }}
                className="px-5 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap"
                style={{ background: "var(--color-learn)" }}
              >
                Hard Reload Now
              </button>
            </div>
          </div>
        );
      }

      return (
        <div className="w-full">
          {/* Inline error banner — sits at the top of the page, doesn't crash the rest of the site */}
          <div className="w-full px-4 py-3 flex items-start gap-3" style={{ background: "color-mix(in srgb, var(--color-warning, #e8a020) 8%, var(--color-card, #fff))", borderBottom: "1px solid color-mix(in srgb, var(--color-warning, #e8a020) 25%, transparent)" }}>
            <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5" style={{ background: "color-mix(in srgb, var(--color-warning, #e8a020) 15%, transparent)" }}>
              <i className="ri-tools-line text-sm" style={{ color: "var(--color-warning, #e8a020)" }} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold mb-0.5" style={{ color: "var(--color-ink, #1c2b1e)" }}>We hit a small bump</p>
              <p className="text-xs" style={{ color: "var(--color-ink-muted, #6b7c6e)" }}>
                Something unexpected happened loading this page. Your data is safe.
              </p>
              {showDetails && (
                <div className="mt-2 rounded-lg p-2" style={{ background: "var(--color-surface-muted, #f5f2ed)", border: "1px solid var(--color-border, #e0dbd0)" }}>
                  <p className="text-[10px] font-mono break-all" style={{ color: "var(--color-ink-muted)" }}>{error.message}</p>
                </div>
              )}
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              <button
                onClick={() => this.setState({ showDetails: !showDetails })}
                className="text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                style={{ color: "var(--color-ink-faint, #9aab9d)" }}
              >
                {showDetails ? "Less" : "Details"}
              </button>
              {!reportSent ? (
                <button
                  onClick={this.handleSendReport}
                  disabled={reportSending}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap disabled:opacity-50"
                  style={{ background: "var(--color-surface-muted, #f5f2ed)", color: "var(--color-ink-muted)", border: "1px solid var(--color-border, #e0dbd0)" }}
                >
                  {reportSending ? <div className="w-3 h-3 border border-current/30 border-t-current rounded-full animate-spin" /> : <i className="ri-send-plane-line" />}
                  {reportSending ? "Sending…" : "Report"}
                </button>
              ) : (
                <span className="text-[11px] font-semibold" style={{ color: "var(--color-success)" }}><i className="ri-checkbox-circle-line" /> Sent</span>
              )}
              <button
                onClick={() => { this.setState({ error: null, reportSent: false, reportSending: false }); }}
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap text-white"
                style={{ background: "var(--color-primary, var(--color-success))" }}
              >
                <i className="ri-refresh-line" /> Retry
              </button>
            </div>
          </div>
          {/* Still render children — degraded but functional */}
          {this.props.children}
        </div>
      );
    }
    return this.props.children;
  }
}

import { safeJsonParse } from "@/lib/storageSchemas";
import { safeParseJson } from "@/lib/safeStorage";
import { initDeployCacheBuster } from "@/lib/deployCacheBuster";

function LocaleThemeInit() {
  useEffect(() => {
    const savedPaletteId = loadSavedPaletteId();
    const hasManualOverride = getSavedLocaleOverride();

    const applyAndNotify = (palette: ReturnType<typeof resolvePaletteById>) => {
      if (!palette) return;
      savePalette(palette.id, getSetupLatitude());
      applyPalette(palette, getSetupLatitude());
      setTimeout(() => {
        window.dispatchEvent(new CustomEvent("offgrid:palette-auto-applied"));
      }, 50);
    };

    if (hasManualOverride) {
      const palette = resolvePaletteById(hasManualOverride.paletteId) ?? PALETTES[0];
      applyAndNotify(palette);
      return;
    }

    const isDefaultPalette = savedPaletteId === "earthy" || savedPaletteId === "sa-aus" || !savedPaletteId;
    if (isDefaultPalette) {
      const earthy = resolvePaletteById("earthy") ?? PALETTES[0];
      applyAndNotify(earthy);
    } else {
      const palette = resolvePaletteById(savedPaletteId) ?? PALETTES[0];
      applyAndNotify(palette);
    }
  }, []);
  return null;
}

function SetupLocaleInit() {
  const { user, profile, authReady } = useAuth();

  useEffect(() => {
    if (!authReady || !user) return;

    // ═══ PRIORITY 1: User has explicitly set a palette in their profile ═══
    // If the user set a theme in Profile Settings, that ALWAYS wins —
    // don't let locale detection override a deliberate user choice.
    const profilePaletteId = (profile as Profile & { theme_palette?: string } | null)?.theme_palette;
    if (profilePaletteId) {
      const palette = resolvePaletteById(profilePaletteId) ?? PALETTES[0];
      const currentPaletteId = loadSavedPaletteId();
      if (currentPaletteId !== palette.id) {
        savePalette(palette.id, getSetupLatitude());
        applyPalette(palette, getSetupLatitude());
        window.dispatchEvent(new StorageEvent("storage", { key: "offgrid-palette", newValue: palette.id, storageArea: localStorage }));
      } else {
        applyPalette(palette, getSetupLatitude());
      }
      return;
    }

    // ═══ PRIORITY 2: Manual locale override (user picked a theme in the UI) ═══
    const hasManualOverride = getSavedLocaleOverride();
    if (hasManualOverride) {
      const palette = resolvePaletteById(hasManualOverride.paletteId) ?? PALETTES[0];
      applyPalette(palette);
      setTimeout(() => {
        window.dispatchEvent(new CustomEvent("offgrid:palette-auto-applied"));
      }, 50);
      return;
    }

    const tryFromCache = () => {
      return safeParseJson(localStorage.getItem("offgrid_active_setup"), null) as {
        id?: string; name?: string; system_label?: string; system_type?: string;
        location_country?: string; location_name?: string;
        planning_destination?: { paletteId?: string; expiresAt?: string | null; locationName?: string; regionLabel?: string } | null;
      } | null;
    };

    const cachedSetup = tryFromCache();

    const applyFromData = (data: {
      location_country?: string | null;
      location_name?: string | null;
      system_type?: string | null;
      system_label?: string | null;
      name?: string | null;
      planning_destination?: { paletteId?: string; expiresAt?: string | null; locationName?: string; regionLabel?: string } | null;
    }) => {
          const rawDest = data.planning_destination;
          const destExpired = rawDest?.expiresAt ? new Date(rawDest.expiresAt) < new Date() : false;
          if (rawDest?.paletteId && !destExpired) {
            const palette = PALETTES.find((p) => p.id === rawDest.paletteId);
            if (palette) {
              const currentPaletteId = loadSavedPaletteId();
              if (currentPaletteId !== palette.id) {
                savePalette(palette.id, getSetupLatitude());
                applyPalette(palette, getSetupLatitude());
                window.dispatchEvent(new StorageEvent("storage", { key: "offgrid-palette", newValue: palette.id, storageArea: localStorage }));
              } else {
                applyPalette(palette, getSetupLatitude());
              }
              window.dispatchEvent(new CustomEvent("offgrid:palette-auto-applied", {
                detail: {
                  paletteName: palette.name,
                  regionLabel: rawDest.regionLabel ?? palette.name,
                  setupName: data.name ?? data.system_label ?? "your setup",
                  setupType: data.system_type ?? null,
                  locationName: rawDest.locationName ?? null,
                  isPlanningDest: true,
                },
              }));
              return true;
            }
          }

          if (!data.location_country) return false;

          let themeResult = null;
          try {
            const regionRaw = localStorage.getItem(REGION_STORAGE_KEY);
            if (regionRaw) {
              const regionParsed = safeParseJson(regionRaw, null) as { subRegionCode?: string; countryCode?: string } | null;
              if (regionParsed?.subRegionCode && regionParsed?.countryCode) {
                themeResult = getThemeForSubRegion(regionParsed.subRegionCode, regionParsed.countryCode);
              }
            }
          } catch { /* ignore */ }
          if (!themeResult) themeResult = getThemeForCountry(data.location_country);
          if (!themeResult) return false;

          const currentPaletteId = loadSavedPaletteId();
          if (currentPaletteId === themeResult.paletteId) return false;

          const palette = PALETTES.find((p) => p.id === themeResult.paletteId);
          if (!palette) return false;

          savePalette(palette.id, getSetupLatitude());
          applyPalette(palette, getSetupLatitude());
          window.dispatchEvent(new StorageEvent("storage", { key: "offgrid-palette", newValue: palette.id, storageArea: localStorage }));
          window.dispatchEvent(new CustomEvent("offgrid:palette-auto-applied", {
            detail: {
              paletteName: palette.name,
              regionLabel: themeResult.regionLabel,
              setupName: data.name ?? data.system_label ?? "your setup",
              setupType: data.system_type ?? null,
              locationName: data.location_name ?? null,
              isPlanningDest: false,
            },
          }));
          return true;
    };

    if (cachedSetup) {
      applyFromData(cachedSetup);
      return;
    }

    import("./lib/supabase").then(({ supabase }) => {
      supabase
        .from("saved_systems")
        .select("location_country, location_name, system_type, system_label, name, planning_destination")
        .eq("user_id", user.id)
        .is("deleted_at", null)
        .order("created_at", { ascending: true })
        .limit(1)
        .maybeSingle()
        .then(({ data }) => {
          if (!data) return;
          applyFromData(data);
        })
        .catch(() => {});
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, user?.id, profile?.theme_palette]);

  return null;
}

function PlanningDestExpiryCheck() {
  const { user, authReady } = useAuth();
  useEffect(() => {
    if (!authReady || !user) return;
    try {
      const cacheRaw = localStorage.getItem("offgrid_active_setup");
      if (!cacheRaw) return;
      const cache = safeParseJson(cacheRaw, null) as {
        id?: string; name?: string;
        planning_destination?: { expiresAt?: string | null; locationName?: string } | null;
      } | null;
      if (!cache) return;
      const dest = cache?.planning_destination;
      if (!dest?.expiresAt) return;
      const expired = new Date(dest.expiresAt) < new Date();
      if (!expired) return;
      cache.planning_destination = null;
      localStorage.setItem("offgrid_active_setup", JSON.stringify(cache));
      if (cache.id) {
        import("./lib/supabase").then(({ supabase: sb }) => {
          sb.from("saved_systems").update({ planning_destination: null }).eq("id", cache.id!).then(() => {});
        });
      }
      window.dispatchEvent(new CustomEvent("offgrid:planning-dest-cleared", {
        detail: { setupName: cache.name ?? "your setup", wasExpired: true, locationName: dest.locationName },
      }));
      window.dispatchEvent(new CustomEvent("offgrid:planning-dest-changed"));
    } catch { /* ignore */ }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, user?.id]);

  return null;
}

// ── Palette Profile Syncer — persists palette to Supabase profile when it changes ──────────────────
// This ensures the theme is restored correctly on next login across any device/browser
function PaletteProfileSyncer() {
  const { user, authReady } = useAuth();

  useEffect(() => {
    if (!authReady || !user) return;

    const syncPaletteToProfile = (paletteId: string) => {
      if (!paletteId || !user?.id) return;
      supabase
        .from("profiles")
        .update({ theme_palette: paletteId } as Record<string, unknown>)
        .eq("id", user.id)
        .then(() => {})
        .catch(() => {});
    };

    // Sync on storage key change (covers all savePalette calls)
    const handleStorage = (e: StorageEvent) => {
      if (e.key === "offgrid-palette" && e.newValue) {
        syncPaletteToProfile(e.newValue);
      }
    };

    // Also sync current palette when user first logs in
    const currentPaletteId = loadSavedPaletteId();
    if (currentPaletteId) {
      syncPaletteToProfile(currentPaletteId);
    }

    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, user?.id]);

  return null;
}

function SeasonChangeDetector() {
  const { user, authReady } = useAuth();
  useEffect(() => {
    if (!authReady) return;

    const SEASON_KEY = "offgrid-last-season";
    const lastSeason = localStorage.getItem(SEASON_KEY) as SeasonKey | null;

    let lat: number | null = null;
    try {
      const raw = localStorage.getItem("offgrid_active_setup");
      if (raw) {
        const setup = safeParseJson(raw, null) as { lat?: number | null } | null;
        lat = setup?.lat ?? null;
      }
    } catch { /* ignore */ }

    const currentSeason = getCurrentSeason(lat ?? 35);

    if (lastSeason && lastSeason !== currentSeason) {
      const seasonEmoji: Record<SeasonKey, string> = {
        summer: "☀️",
        autumn: "🍂",
        winter: "❄️",
        spring: "🌸",
      };
      const seasonVerb: Record<SeasonKey, string> = {
        summer: "warmed up",
        autumn: "shifted to autumn tones",
        winter: "cooled down",
        spring: "bloomed",
      };
      window.dispatchEvent(new CustomEvent("offgrid:season-changed", {
        detail: {
          from: lastSeason,
          to: currentSeason,
          seasonName: getSeasonName(currentSeason),
          emoji: seasonEmoji[currentSeason],
          verb: seasonVerb[currentSeason],
          lat,
        },
      }));
    }

    localStorage.setItem(SEASON_KEY, currentSeason);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, user?.id]);

  return null;
}

function LoginScrollTop() {
  const { user } = useAuth();
  const prevUserRef = useRef(user);

  // Scroll to top when user logs in (content height changes dramatically)
  useEffect(() => {
    const wasNull = prevUserRef.current === null;
    const nowSet = user !== null;
    if (wasNull && nowSet) {
      window.scrollTo({ top: 0, behavior: "instant" });
    }
    prevUserRef.current = user;
  }, [user]);

  return null;
}

// ── Global Lost-User Detection ───────────────────────────────────────────────
function LostUserDetector() {
  const { pathname } = useLocation();
  const lostCheckRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Record page visit on every route change
  useEffect(() => {
    try {
      const SESSION_KEY = "watt_page_visit_log";
      const now = Date.now();
      const fiveMinutes = 5 * 60 * 1000;
      const raw = sessionStorage.getItem(SESSION_KEY);
      const visits: Array<{ page: string; ts: number }> = raw ? safeParseJson(raw, []) : [];
      visits.push({ page: pathname, ts: now });
      const recent = visits.filter((v) => now - v.ts < fiveMinutes);
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(recent));
    } catch { /* ignore */ }
  }, [pathname]);

  // Check for lost user periodically and dispatch event
  useEffect(() => {
    if (lostCheckRef.current) clearTimeout(lostCheckRef.current);
    const check = () => {
      try {
        import("@/components/feature/watt/wattPageIntros").then(({ detectLostUser }) => {
          const signal = detectLostUser();
          if (signal.isLost) {
            window.dispatchEvent(new CustomEvent("offgrid:watt-lost-user", {
              detail: signal,
            }));
          }
        }).catch(() => {});
      } catch { /* ignore */ }
      lostCheckRef.current = setTimeout(check, 30000); // Check every 30s
    };
    lostCheckRef.current = setTimeout(check, 15000); // First check after 15s
    return () => {
      if (lostCheckRef.current) clearTimeout(lostCheckRef.current);
    };
  }, []);

  return null;
}

// ── Global Engagement Marker ─────────────────────────────────────────────────
function EngagementMarker() {
  useEffect(() => {
    const meaningfulActions = [
      "button",
      "a[href]",
      "[role='button']",
      "form",
      "input[type='submit']",
      "[data-engagement]",
    ];

    const handler = (e: Event) => {
      const target = e.target as HTMLElement;
      if (target.closest(meaningfulActions.join(","))) {
        try {
          import("@/components/feature/watt/wattPageIntros").then(({ markUserEngaged }) => {
            markUserEngaged();
          }).catch(() => {});
        } catch { /* ignore */ }
      }
    };

    document.addEventListener("click", handler);
    document.addEventListener("submit", handler);
    return () => {
      document.removeEventListener("click", handler);
      document.removeEventListener("submit", handler);
    };
  }, []);

  return null;
}

function AuthGate({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}

function DemoNotificationSeeder() {
  const { user, profile, authReady } = useAuth();
  useEffect(() => {
    if (!authReady) return;
    // Demo notifications are ONLY for guests (unauthenticated), never for logged-in users.
    // Add a settle delay to avoid race condition where user is briefly null during auth init.
    const timer = setTimeout(() => {
      // Re-check user after settle — if login completed during the delay, bail
      if (user) return;
      seedDemoNotifications();
    }, 2000);
    return () => clearTimeout(timer);
  }, [authReady, user, profile]);
  return null;
}

function DemoDataRefresher() {
  const { authReady } = useAuth();
  useEffect(() => {
    if (!authReady) return;
    const sessionKey = "offgrid_demo_refresh_done";
    if (sessionStorage.getItem(sessionKey)) return;
    const timer = setTimeout(async () => {
      try {
        const { supabase: sb } = await import("./lib/supabase");
        const demoIds = [
          { id: "a1000001-0000-0000-0000-000000000001", offset: "2 hours" },
          { id: "a1000002-0000-0000-0000-000000000002", offset: "5 hours" },
          { id: "a1000003-0000-0000-0000-000000000003", offset: "8 hours" },
          { id: "a1000004-0000-0000-0000-000000000004", offset: "14 hours" },
          { id: "a1000005-0000-0000-0000-000000000005", offset: "1 day" },
          { id: "a1000006-0000-0000-0000-000000000006", offset: "2 days" },
          { id: "a1000007-0000-0000-0000-000000000007", offset: "3 days" },
        ];
        for (const { id, offset } of demoIds) {
          await sb.rpc("refresh_demo_timestamp", { row_id: id, offset_interval: offset }).catch(() => {});
        }
        sessionStorage.setItem(sessionKey, "1");
      } catch { /* silent fail */ }
    }, 10000);
    return () => clearTimeout(timer);
  }, [authReady]);
  return null;
}

function GlobalWattPanel() {
  const { isOpen, closeWatt } = useWatt();
  if (!isOpen) return null;
  return <WattPanel onClose={closeWatt} />;
}

function DisplayDensityInit() {
  useDisplayDensity();
  return null;
}

function AppInner() {
  const [splashDone, setSplashDone] = useState(false);
  const { open: cmdOpen, setOpen: setCmdOpen } = useCommandPalette();

  // Ctrl+K is registered inside useCommandPalette() — no duplicate listener needed here

  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useToast();
  const [gtdInboxOpen, setGtdInboxOpen] = useState(false);
  const [gtdWeeklyOpen, setGtdWeeklyOpen] = useState(false);
  const [gtdShortcutsOpen, setGtdShortcutsOpen] = useState(false);
  const [gtdFocusOpen, setGtdFocusOpen] = useState(false);
  const [gtdFocusAction, setGtdFocusAction] = useState<string | undefined>(undefined);

  const [gtdUnprocessed, setGtdUnprocessed] = useState(0);

  // Clear stale chunk-reload flag on successful mount
  useEffect(() => {
    sessionStorage.removeItem("offgrid_chunk_reload");
    initDeployCacheBuster();
  }, []);

  // Global catch-all for dynamic import failures
  useEffect(() => {
    const isChunkError = (msg: string) =>
      msg.includes("Failed to fetch dynamically imported module") ||
      msg.includes("error loading dynamically imported module") ||
      msg.includes("Importing a module script failed") ||
      msg.includes("ChunkLoadError") ||
      msg.includes("Loading chunk");

    const onError = (e: ErrorEvent) => {
      if (isChunkError(e.message)) {
        const hasReloaded = sessionStorage.getItem("offgrid_chunk_reload");
        if (!hasReloaded) {
          sessionStorage.setItem("offgrid_chunk_reload", "1");
          const url = new URL(window.location.href);
          url.searchParams.set("v", Date.now().toString());
          window.location.replace(url.toString());
        }
      }
    };

    const onRejection = (e: PromiseRejectionEvent) => {
      const msg = e.reason?.message ?? String(e.reason);
      if (isChunkError(msg)) {
        const hasReloaded = sessionStorage.getItem("offgrid_chunk_reload");
        if (!hasReloaded) {
          sessionStorage.setItem("offgrid_chunk_reload", "1");
          const url = new URL(window.location.href);
          url.searchParams.set("v", Date.now().toString());
          window.location.replace(url.toString());
        }
      }
    };

    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);

  useEffect(() => {
    const update = () => {
      try {
        const raw = localStorage.getItem("offgrid_gtd_inbox");
        const items = raw ? safeParseJson(raw, [] as { processed: boolean }[]) : [];
        setGtdUnprocessed(items.filter((i) => !i.processed).length);
      } catch { setGtdUnprocessed(0); }
    };
    update();
    window.addEventListener("storage", update);
    return () => window.removeEventListener("storage", update);
  }, [gtdInboxOpen]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      switch (e.key.toLowerCase()) {
        case "c": setGtdInboxOpen((v) => !v); break;
        case "r": setGtdWeeklyOpen((v) => !v); break;
        case "f": {
          try {
            const raw = localStorage.getItem("offgrid_next_actions");
            const map = raw ? safeParseJson(raw, {} as Record<string, string>) : {};
            const action = Object.values(map).find((v) => v);
            setGtdFocusAction(action);
          } catch { /* ignore */ }
          setGtdFocusOpen((v) => !v);
          break;
        }
        case "?": setGtdShortcutsOpen((v) => !v); break;
      }
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, []);

  useEffect(() => {
    const openCapture = () => setGtdInboxOpen(true);
    window.addEventListener("offgrid:open-gtd-inbox", openCapture);
    window.addEventListener("offgrid:open-offload-inbox", openCapture);
    window.addEventListener("offgrid:sidebar-open-offload", openCapture);
    return () => {
      window.removeEventListener("offgrid:open-gtd-inbox", openCapture);
      window.removeEventListener("offgrid:open-offload-inbox", openCapture);
      window.removeEventListener("offgrid:sidebar-open-offload", openCapture);
    };
  }, []);

  useEffect(() => {
    // Skip sound/haptic in Readdy preview to reduce overhead
    const isReaddyPreview = window.location.hostname === "readdy.ai";
    // iOS Safari Web Audio is unreliable — skip sound init on mobile
    const isMobile = /iPad|iPhone|iPod|Android/.test(navigator.userAgent);

    const handler = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      const button = target.closest("button, a[href], [role='button']");
      if (button && !button.hasAttribute("data-no-sound")) {
        if (!isReaddyPreview && !isMobile) {
          import("@/lib/soundManager").then(({ soundManager }) => {
            soundManager.play("buttonClick");
          }).catch(() => {});
        }
        hapticManager.trigger("buttonPress");
      }
    };
    document.addEventListener("click", handler);
    return () => document.removeEventListener("click", handler);
  }, []);

  useEffect(() => {
    const handler = (e: Event) => {
      const target = e.target as HTMLElement;
      if (target.closest("form")) {
        hapticManager.trigger("success");
      }
    };
    document.addEventListener("submit", handler);
    return () => document.removeEventListener("submit", handler);
  }, []);

  useEffect(() => {
    const scrollContainers = document.querySelectorAll("[data-scroll-haptics], main, .overflow-y-auto, .overflow-auto");
    const cleanups: (() => void)[] = [];
    scrollContainers.forEach((container) => {
      const cleanup = hapticManagerV2.attachScrollEndHaptics(container as HTMLElement);
      if (cleanup) cleanups.push(cleanup);
    });
    return () => cleanups.forEach((c) => c());
  }, [pathname]);

  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (!detail?.action) return;
      hapticManagerV2.trigger("success");
      switch (detail.action) {
        case "log_soc":
          window.dispatchEvent(new CustomEvent("offgrid:open-watt", {
            detail: { question: `Log my SOC at ${detail.params?.soc}%` },
          }));
          break;
        case "query_soc":
          window.dispatchEvent(new CustomEvent("offgrid:open-watt", {
            detail: { question: "What's my current SOC?" },
          }));
          break;
        case "query_health":
          window.dispatchEvent(new CustomEvent("offgrid:open-watt", {
            detail: { question: "What's my system health score?" },
          }));
          break;
        case "navigate":
          const pageMap: Record<string, string> = {
            dashboard: "/",
            loads: "/rigs",
            trips: "/trip-planner",
            planner: "/trip-planner",
            journal: "/journal",
            settings: "/profile",
            profile: "/profile",
            community: "/community-hub",
            support: "/support-hub",
            learn: "/learn-hub",
            rigs: "/rigs",
            calculator: "/rigs",
            wizard: "/rigs",
          };
          const spokenPage = detail.params?.page?.toLowerCase().trim() ?? "";
          const route = pageMap[spokenPage];
          if (route) {
            navigate(route);
          } else {
            window.dispatchEvent(new CustomEvent("offgrid:open-watt", {
              detail: { question: `Take me to ${detail.params?.page}` },
            }));
          }
          break;
        case "log_trip":
          window.dispatchEvent(new CustomEvent("offgrid:open-watt", {
            detail: { question: "Help me log a new trip" },
          }));
          break;
        case "query_weather":
          window.dispatchEvent(new CustomEvent("offgrid:open-watt", {
            detail: { question: `What's the weather like${detail.params?.location ? ` at ${detail.params.location}` : ""}?` },
          }));
          break;
        case "help":
          window.dispatchEvent(new CustomEvent("offgrid:open-watt", {
            detail: { question: `How do I ${detail.params?.topic}?` },
          }));
          break;
      }
    };
    window.addEventListener("offgrid:voice-shortcut", handler);
    return () => window.removeEventListener("offgrid:voice-shortcut", handler);
  }, [navigate]);

  // P2 + P6: Show "new features shipped" toast once per version change
  const versionToastFired = useRef(false);
  useEffect(() => {
    if (!splashDone) return;
    if (versionToastFired.current) return;
    if ((window as unknown as Record<string, unknown>).__OFFGRID_NEW_VERSION__) {
      versionToastFired.current = true;
      delete (window as unknown as Record<string, unknown>).__OFFGRID_NEW_VERSION__;
      showToast(
        "App updated — new features shipped",
        "info",
        "You're on the latest version. Everything is synced."
      );
    }
  }, [splashDone, showToast]);

  return (
    <>
      {!splashDone && <SplashScreen onDone={() => setSplashDone(true)} />}
      <SafeAreaHelper />
      <div>
        <DisplayDensityInit />
        <LocaleThemeInit />
        <SetupLocaleInit />
        <PlanningDestExpiryCheck />
        <SeasonChangeDetector />
        <PaletteProfileSyncer />
        <AdminViewBanner />
        <PastDueBanner />
        {/* ScrollToTop replaced by ContentCrossfade — handles scroll save/restore + crossfade */}
        <LoginScrollTop />
        <LostUserDetector />
        <EngagementMarker />
        {splashDone && <ContinueWhereLeftOff />}
        {splashDone && <SmartDefaults />}
        <ContentCrossfade>
          <AppRoutes />
        </ContentCrossfade>
        <ProfileSwitcher />
        <LoginReturnPanel mode="overlay" />
        {/* Demo data — only for guests, never for logged-in users */}
        {!user && <DemoNotificationSeeder />}
        {!user && <DemoDataRefresher />}
        {/* Clear any stale demo notifications when user logs in */}
        <DemoNotificationClearer />
        <NotificationToastContainer />
        <CookieConsent />
        <RegionToast />
        <OfflineBanner />
        <CommandPalette open={cmdOpen} onClose={() => setCmdOpen(false)} />
        <JumpInShelf />
        <DebugPanel />
        <TextSelectionWatt />
        <ProactiveWattNudge />
        <WattPatternNudge />
        <WattDecayReview />
        <OfflineModeIndicator />
        <MorningBriefing />
        <CelebrationMoments />
        <PwaInstallPrompt />
        <SwUpdateToast />
        <GlobalWattPanel />
        <WattMomentStack />
        <PredictiveWattStrip />
        <PredictiveDeepeningStrip />
        <WattWakeWord onWake={() => window.dispatchEvent(new CustomEvent("offgrid:open-watt"))} />
        <OneMindEnforcer />
        <OffloadCaptureModal open={gtdInboxOpen} onClose={() => setGtdInboxOpen(false)} />
        <GTDWeeklyReview open={gtdWeeklyOpen} onClose={() => setGtdWeeklyOpen(false)} />
        <GTDKeyboardShortcuts open={gtdShortcutsOpen} onClose={() => setGtdShortcutsOpen(false)} />
        <GTDFocusMode open={gtdFocusOpen} onClose={() => setGtdFocusOpen(false)} nextAction={gtdFocusAction} />
        {splashDone && !pathname.match(/^\/auth/) && <GTDEndOfDayPrompt />}
        <PointsToastContainer />
        <FirstContributionCeremony />
        <TierUpgradeCeremony />
        <CelebrationConfetti />
        {splashDone && <TierOnboardingModal />}
        {/* Notification nudges — on dashboard pages and home */}
        {splashDone && (pathname.startsWith("/rigs") || pathname === "/") && (
          <>
            <PostLoginPushNudge />
            <WattDailyNudge />
            <WattArrivalBanner />
          </>
        )}
      </div>
    </>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <I18nextProvider i18n={i18n}>
        <BrowserRouter basename={__BASE_PATH__}>
          <ToastProvider>
            <AuthProvider>
              <AuthGate>
                <AdminViewProvider>
                  <PageHelpProvider>
                    <DebugProvider>
                      <WattProvider>
                        <GlobalLayoutProvider>
                          <GlobalAppShell>
                            <AppInner />
                          </GlobalAppShell>
                        </GlobalLayoutProvider>
                      </WattProvider>
                    </DebugProvider>
                  </PageHelpProvider>
                </AdminViewProvider>
              </AuthGate>
            </AuthProvider>
          </ToastProvider>
        </BrowserRouter>
      </I18nextProvider>
    </ErrorBoundary>
  );
}

export default App;