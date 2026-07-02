import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { usePalette } from "@/hooks/usePalette";
import { useFeatureAccess } from "@/hooks/useFeatureAccess";
import { useUserStage, type LifecycleStage } from "@/hooks/useUserStage";
import { useChangelogBadge } from "@/hooks/useChangelogBadge";
import { useRigReadiness } from "@/hooks/useRigReadiness";
import { useRigContext } from "@/hooks/useRigContext";
import { useSkillProfile } from "@/hooks/useSkillProfile";
import { useLearnProgress } from "@/hooks/useLearnProgress";
import { useLiveMonitoring } from "@/hooks/useLiveMonitoring";
import { useHealthScoreHistory } from "@/hooks/useHealthScoreHistory";
import { useScrollReveal } from "@/hooks/useScrollReveal";
import { supabase } from "@/lib/supabase";
import { loadAllSystemsAsync, loadAllLocationProfiles, getActiveSystemId, setActiveSystemId, type OffGridSystem, type LocationProfile, SYSTEM_TYPE_META } from "@/lib/systemData";
import { getRecentTools, type RecentTool } from "@/hooks/useRecentTools";
import SocGauge from "@/components/base/SocGauge";
import Sparkline from "@/components/base/Sparkline";
import FeatureCard from "@/components/base/FeatureCard";
import SystemStatusOrb from "@/components/base/SystemStatusOrb";
import LiveIndicator from "@/components/base/LiveIndicator";
import PowerFlowDiagram from "@/components/feature/PowerFlowDiagram";
import LobbyRigSelector from "@/components/feature/LobbyRigSelector";
import LobbyOperationalDashboard from "@/components/feature/LobbyOperationalDashboard";
import PreviewBanner from "@/components/feature/PreviewBanner";
import { safeParseJson } from "@/lib/safeStorage";
import { buildBriefingSolarEnrichment } from "@/lib/briefingPayloadBuilder";

// ── Types ────────────────────────────────────────────────────────────────────

interface HealthPoint { score: number; date: string; }
interface TripInfo { id: string; destination: string; daysUntil: number; }
interface UpgradeInfo { id: string; componentType: string; reason: string; }
interface MorningBriefing { summary: string; socPercent: number | null; solarForecast: string | null; }
interface WeatherNudge { message: string; icon: string; severity: "info" | "warning"; }
interface NotificationSummary { unread: number; urgent: number; }
interface LearnModule { path: string; title: string; progress: number; }

// ── Skeleton ─────────────────────────────────────────────────────────────────

function HeroSkeleton() {
  return (
    <section className="relative overflow-hidden" style={{ background: "var(--color-surface)" }}>
      <div className="max-w-6xl mx-auto px-6 py-10 md:py-14">
        <div className="animate-pulse">
          <div className="h-8 w-64 rounded-xl mb-2" style={{ background: "var(--color-border-light)" }} />
          <div className="h-4 w-48 rounded-lg mb-8" style={{ background: "color-mix(in srgb, var(--color-border-light) 80%, transparent)" }} />
          <div className="h-48 rounded-2xl mb-6" style={{ background: "var(--color-border-light)" }} />
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
            {[0,1,2,3].map(i => <div key={i} className="h-32 rounded-2xl" style={{ background: "var(--color-border-light)" }} />)}
          </div>
        </div>
      </div>
    </section>
  );
}

// ── Count-up number hook ─────────────────────────────────────────────────────

function useCountUp(target: number, duration = 1500) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    const startTime = performance.now();
    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(Math.round(target * eased));
      if (progress < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }, [target, duration]);
  return value;
}

// ── Plan Badge ───────────────────────────────────────────────────────────────

function PlanBadge({ role, palette }: { role: string; palette: ReturnType<typeof usePalette> }) {
  const navigate = useNavigate();
  const isFree = role === "free";
  const label = role === "free" ? "Scout" : role === "builder" ? "Builder" : role === "traveller" ? "Traveller" : role === "vanlifer" ? "Vanlifer" : role === "fleet" ? "Fleet" : "Admin";
  const color = isFree ? palette.build : role === "vanlifer" || role === "fleet" ? palette.premium : palette.learn;

  return (
    <button
      onClick={() => isFree && navigate("/pricing")}
      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold cursor-pointer whitespace-nowrap transition-all"
      style={{
        background: `color-mix(in srgb, ${color} 10%, transparent)`,
        border: `1px solid color-mix(in srgb, ${color} 25%, transparent)`,
        color,
      }}
    >
      <i className={isFree ? "ri-seedling-line" : "ri-vip-crown-line"} />
      {label}
      {isFree && <span className="text-[9px] opacity-70">(Upgrade)</span>}
    </button>
  );
}

// ── Quick Actions ────────────────────────────────────────────────────────────

const QUICK_ACTIONS = [
  { id: "loads", label: "Load Planner", icon: "ri-plug-2-line", path: "/rigs", colorVar: "--color-build" },
  { id: "wizard", label: "Component Wizard", icon: "ri-cpu-line", path: "/components", colorVar: "--color-learn" },
  { id: "rigs", label: "My Rigs", icon: "ri-cpu-line", path: "/rigs", colorVar: "--color-connect" },
  { id: "trip", label: "Trip Mode", icon: "ri-road-map-line", path: "/trip-planner", colorVar: "--color-premium" },
  { id: "community", label: "Community", icon: "ri-group-line", path: "/community-hub", colorVar: "--color-build" },
  { id: "learn", label: "Learn Hub", icon: "ri-book-open-line", path: "/learn-hub", colorVar: "--color-learn" },
];

function QuickActionsGrid({ recentTools, lockedTools }: { recentTools: RecentTool[]; lockedTools?: string[] }) {
  const navigate = useNavigate();
  const [hovered, setHovered] = useState<string | null>(null);

  const ordered = useMemo(() => {
    const recentPaths = new Set(recentTools.map(t => t.path));
    const boosted = QUICK_ACTIONS.filter(a => recentPaths.has(a.path));
    const rest = QUICK_ACTIONS.filter(a => !recentPaths.has(a.path));
    return [...boosted, ...rest];
  }, [recentTools]);

  return (
    <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
      {ordered.map((action) => {
        const isHovered = hovered === action.id;
        const isRecent = recentTools.some(t => t.path === action.path);
        const isLocked = lockedTools?.includes(action.id);
        return (
          <button
            key={action.id}
            onClick={() => !isLocked && navigate(action.path)}
            onMouseEnter={() => setHovered(action.id)}
            onMouseLeave={() => setHovered(null)}
            className="relative flex flex-col items-center text-center p-4 rounded-2xl border transition-all cursor-pointer"
            style={{
              background: isHovered && !isLocked ? `color-mix(in srgb, var(${action.colorVar}) 6%, white)` : "color-mix(in srgb, var(--color-card) 90%, transparent)",
              borderColor: isHovered && !isLocked ? `color-mix(in srgb, var(${action.colorVar}) 40%, #e0dbd0)` : "color-mix(in srgb, var(--color-border-light) 60%, transparent)",
              transform: isHovered && !isLocked ? "translateY(-2px)" : "translateY(0)",
              backdropFilter: "blur(8px)",
              opacity: isLocked ? 0.6 : 1,
            }}
          >
            {isRecent && !isLocked && (
              <div className="absolute top-2 right-2 w-1.5 h-1.5 rounded-full" style={{ background: `var(${action.colorVar})` }} />
            )}
            {isLocked && (
              <div className="absolute top-2 right-2 w-4 h-4 flex items-center justify-center rounded-full" style={{ background: "var(--color-surface-muted, #f5f2ed)" }}>
                <i className="ri-lock-line text-[8px]" style={{ color: "var(--color-ink-faint)" }} />
              </div>
            )}
            <div className="w-10 h-10 flex items-center justify-center rounded-xl mb-2" style={{ background: `color-mix(in srgb, var(${action.colorVar}) 10%, transparent)` }}>
              <i className={`${action.icon} text-lg`} style={{ color: `var(${action.colorVar})` }} />
            </div>
            <span className="text-xs font-semibold" style={{ color: "var(--color-ink)" }}>{action.label}</span>
            {isLocked && <span className="text-[9px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>Pro</span>}
          </button>
        );
      })}
    </div>
  );
}

// ── Stat Card with Sparkline ────────────────────────────────────────────────

function StatCard({
  icon,
  iconColor,
  label,
  value,
  valueColor,
  sublabel,
  sparklineData,
  trend,
  delay = 0,
}: {
  icon: string;
  iconColor: string;
  label: string;
  value: string;
  valueColor: string;
  sublabel: string;
  sparklineData?: number[];
  trend?: { direction: "up" | "down" | "flat"; change: number };
  delay?: number;
}) {
  return (
    <FeatureCard glowColor={valueColor} delay={delay}>
      <div className="flex items-start justify-between mb-3">
        <div className="w-9 h-9 flex items-center justify-center rounded-xl" style={{ background: `${iconColor}12` }}>
          <i className={`${icon} text-sm`} style={{ color: iconColor }} />
        </div>
        {trend && (
          <div className="flex items-center gap-1">
            <i
              className={trend.direction === "up" ? "ri-arrow-up-line" : trend.direction === "down" ? "ri-arrow-down-line" : "ri-subtract-line"}
              style={{ color: trend.change > 0 ? "var(--color-success)" : trend.change < 0 ? "var(--color-warning)" : "var(--color-ink-faint)", fontSize: 10 }}
            />
            <span className="text-[10px] font-semibold" style={{ color: trend.change > 0 ? "var(--color-success)" : trend.change < 0 ? "var(--color-warning)" : "var(--color-ink-faint)" }}>
              {trend.change > 0 ? "+" : ""}{trend.change}%
            </span>
          </div>
        )}
      </div>
      <p className="text-2xl font-black mb-0.5" style={{ color: valueColor }}>{value}</p>
      <p className="text-xs font-semibold mb-1" style={{ color: "var(--color-ink)" }}>{label}</p>
      <p className="text-[10px] mb-2" style={{ color: "var(--color-ink-faint)" }}>{sublabel}</p>
      {sparklineData && sparklineData.length >= 2 && (
        <div className="mt-1">
          <Sparkline data={sparklineData} color={valueColor} width={140} height={28} />
        </div>
      )}
    </FeatureCard>
  );
}

// ── HeroData type ────────────────────────────────────────────────────────────

interface HeroData {
  stage: LifecycleStage;
  displayName: string;
  isFirstSession: boolean;
  systems: OffGridSystem[];
  activeSystemId: string | null;
  activeSystem: OffGridSystem | null;
  healthScore: number | null;
  healthGrade: string | null;
  healthHistory: HealthPoint[];
  healthTrend: "up" | "down" | "flat" | null;
  buildProgress: number;
  buildReadiness: { score: number; grade: string; color: string; topImprovement: string | null } | null;
  trips: TripInfo[];
  pendingUpgrades: UpgradeInfo[];
  learnProgress: { visitedCount: number; totalCount: number; streakDays: number; };
  nextLearnModule: LearnModule | null;
  communityActivity: { postsCount: number; answersCount: number; reputation: number; };
  recentTools: RecentTool[];
  notifications: NotificationSummary;
  morningBriefing: MorningBriefing | null;
  weatherNudge: WeatherNudge | null;
  hasNewChangelog: boolean;
  profileComplete: number;
  isMonitoringConnected: boolean;
  latestSoc: number | null;
  monitoringProvider: string | null;
  lastSessionPath: string | null;
  lastSessionLabel: string | null;
  loading: boolean;
}

// ── Guest preview data ──────────────────────────────────────────────────────
interface GuestPreviewData {
  name: string;
  sizing: { batteryAh: number; solarW: number; dailyWh: number; sunHours: number };
  region: { label: string };
}

function useGuestPreviewData(): GuestPreviewData | null {
  try {
    const raw = sessionStorage.getItem("watt_preview_data");
    if (!raw) return null;
    const d = safeParseJson(raw, null) as GuestPreviewData | null;
    if (!d?.sizing || !d?.name) return null;
    return d;
  } catch { return null; }
}

// ── New User Hero (three-state: first-time, returning-no-rig, preview) ─────

function NewUserHero({ displayName, palette, stage, isPreview }: { displayName: string; palette: ReturnType<typeof usePalette>; stage: LifecycleStage; isPreview?: boolean }) {
  const navigate = useNavigate();
  const [ref, visible] = useScrollReveal<HTMLDivElement>({ threshold: 0.1 });
  const guestData = useGuestPreviewData();

  const isFirstTime = stage === "first_visit";
  const rigName = isPreview && guestData ? guestData.name : null;

  // Logged-in no-rig: tight, direct, no persuasion needed
  const loggedInHeadline = isFirstTime
    ? `Let's get you set up, ${displayName}`
    : `Ready to build, ${displayName}?`;

  const loggedInBody = isFirstTime
    ? "5 quick questions. 60 seconds. You'll know exactly what solar, battery, and wiring you need — sized for your actual loads, not guesswork."
    : "You don't have a rig saved yet. Set one up and every tool on the platform — sizing, trips, health checks, community — will be tailored to your exact setup.";

  return (
    <section id="hero" className="relative overflow-hidden" style={{ background: "var(--color-surface)" }}>
      <div className="relative z-10 max-w-3xl mx-auto px-6 py-10 md:py-16">
        <div ref={ref} className={`transition-all duration-700 text-center ${visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"}`}>

          {/* Eyebrow — only for logged-in users (guests never see this component) */}
          <div className="inline-flex items-center gap-2 text-xs font-bold px-4 py-1.5 rounded-full mb-6" style={{ background: `color-mix(in srgb, ${palette.build} 10%, transparent)`, border: `1px solid color-mix(in srgb, ${palette.build} 20%, transparent)`, color: palette.build }}>
            <i className={isPreview ? "ri-eye-line" : isFirstTime ? "ri-sparkling-line" : "ri-seedling-line"} />
            {isPreview
              ? (rigName ? `Your rig is sized — ${rigName}` : "Preview Mode")
              : isFirstTime
                ? `Welcome, ${displayName}`
                : `Hey ${displayName}`}
          </div>

          {/* Headline */}
          <h1 className="text-3xl md:text-4xl font-black mb-5 leading-tight" style={{ color: "var(--color-ink)" }}>
            {isPreview
              ? (rigName ? `Here are your numbers, ${displayName}` : "This is your dashboard")
              : loggedInHeadline}
          </h1>

          {/* Body — tight and direct for logged-in users */}
          <p className="text-base md:text-lg leading-relaxed mb-8 max-w-2xl mx-auto" style={{ color: "var(--color-ink-muted)" }}>
            {isPreview
              ? (rigName
                  ? `Real sizing for ${rigName} — not padded guesses. Save it and everything on the platform will be tailored to your exact setup.`
                  : "Everything you see here will be real once you save your rig. System health, solar forecast, trip planner — all tailored to you.")
              : loggedInBody}
          </p>

          {/* CTA — single, clear action */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 mb-5">
            {isPreview ? (
              <>
                <button
                  onClick={() => {
                    sessionStorage.setItem("watt_preview_save_intent", "1");
                    navigate("/auth?intent=save-preview&returnTo=/rigs");
                  }}
                  className="inline-flex items-center gap-2 px-8 py-4 rounded-2xl text-base font-bold text-white cursor-pointer whitespace-nowrap transition-all"
                  style={{ background: palette.build }}
                  onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.transform = "translateY(-2px)"; (e.currentTarget as HTMLElement).style.boxShadow = `0 8px 24px color-mix(in srgb, ${palette.build} 30%, transparent)`; }}
                  onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.transform = "translateY(0)"; (e.currentTarget as HTMLElement).style.boxShadow = "none"; }}
                >
                  <i className="ri-save-line" />
                  Save My Rig
                </button>
                <button
                  onClick={() => navigate("/rigs")}
                  className="inline-flex items-center gap-2 px-6 py-4 rounded-2xl text-base font-semibold cursor-pointer whitespace-nowrap transition-all border"
                  style={{ borderColor: "var(--color-border-light)", color: "var(--color-ink-muted)" }}
                >
                  <i className="ri-dashboard-3-line" />
                  Explore Rig Hub
                </button>
              </>
            ) : (
              <button
                onClick={() => navigate("/rigs")}
                className="inline-flex items-center gap-2 px-8 py-4 rounded-2xl text-base font-bold text-white cursor-pointer whitespace-nowrap transition-all"
                style={{ background: palette.build }}
                onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.transform = "translateY(-2px)"; (e.currentTarget as HTMLElement).style.boxShadow = `0 8px 24px color-mix(in srgb, ${palette.build} 30%, transparent)`; }}
                onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.transform = "translateY(0)"; (e.currentTarget as HTMLElement).style.boxShadow = "none"; }}
              >
                <i className="ri-hammer-line" />
                Build My First Rig — 60 sec
              </button>
            )}
          </div>

          {/* Supporting line — tells them exactly what happens */}
          <p className="text-xs" style={{ color: "var(--color-ink-faint)" }}>
            {isPreview
              ? "Your numbers, your rig, your command centre"
              : "Rig type → Loads → Location → Sizing. One flow, everything calculated."}
          </p>

        </div>
      </div>
    </section>
  );
}

// ── Season-aware rig status indicator ───────────────────────────────────────
function SeasonStatusPill({ system, locationProfile }: { system: OffGridSystem; locationProfile: LocationProfile | null }) {
  const [month] = useState(() => new Date().getMonth()); // 0-11
  const isSouthern = locationProfile && (
    locationProfile.latitude !== undefined && locationProfile.latitude !== null && locationProfile.latitude < 0
  );

  // Simple season detection
  const seasons = isSouthern
    ? { summer: [11,0,1], autumn: [2,3,4], winter: [5,6,7], spring: [8,9,10] }
    : { winter: [11,0,1], spring: [2,3,4], summer: [5,6,7], autumn: [8,9,10] };

  const currentSeason =
    seasons.summer.includes(month) ? "summer" :
    seasons.autumn.includes(month) ? "autumn" :
    seasons.winter.includes(month) ? "winter" : "spring";

  const seasonConfig: Record<string, { label: string; icon: string; color: string; tip: string }> = {
    summer: { label: "Summer", icon: "ri-sun-line", color: "#f59e0b", tip: "Peak sun hours — great for solar, watch battery temps" },
    autumn: { label: "Autumn", icon: "ri-contrast-drop-line", color: "var(--color-warning)", tip: "Days shortening — check if solar still covers loads" },
    winter: { label: "Winter", icon: "ri-snowy-line", color: "#0ea5e9", tip: "Low sun hours — plan generator use, conserve loads" },
    spring: { label: "Spring", icon: "ri-plant-line", color: "var(--color-success)", tip: "Rising sun hours — good time to add loads or panels" },
  };

  const cfg = seasonConfig[currentSeason];

  // Solar coverage estimate
  const ec = system.existingComponents;
  const panelWatts = ec.panels ? ec.panels.watts * ec.panels.qty : 0;
  const sunHours = locationProfile?.avgSunHours ?? 5;
  const winterFactor = currentSeason === "winter" ? 0.55 : currentSeason === "autumn" || currentSeason === "spring" ? 0.75 : 1.0;
  const dailyYield = Math.round(panelWatts * sunHours * winterFactor * 0.8);

  return (
    <div
      className="flex items-center gap-2 px-3 py-1.5 rounded-full text-[10px] font-bold border"
      style={{
        background: `${cfg.color}10`,
        borderColor: `${cfg.color}25`,
        color: cfg.color,
      }}
      title={cfg.tip}
    >
      <i className={`${cfg.icon} text-xs`} />
      <span>{cfg.label}</span>
      {panelWatts > 0 && (
        <span className="opacity-60">· ~{dailyYield}Wh/day</span>
      )}
    </div>
  );
}

// ── Main component ───────────────────────────────────────────────────────────

export default function LoggedInHero({ isPreview = false }: { isPreview?: boolean } = {}) {
  const navigate = useNavigate();
  const palette = usePalette();
  const { user, profile, authReady } = useAuth();
  const featureAccess = useFeatureAccess();
  const stageData = useUserStage();
  const changelogBadge = useChangelogBadge();
  const rigContext = useRigContext();
  const skillProfile = useSkillProfile();
  const learnProgress = useLearnProgress();

  const [mounted, setMounted] = useState(false);
  const [systems, setSystems] = useState<OffGridSystem[]>([]);
  const [activeSystemId, setActiveSystemIdState] = useState<string | null>(null);
  const [previewSystemId, setPreviewSystemId] = useState<string | null>(null);
  const [healthScore, setHealthScore] = useState<number | null>(null);
  const [healthHistory, setHealthHistory] = useState<HealthPoint[]>([]);
  const [trips, setTrips] = useState<TripInfo[]>([]);
  const [upgrades, setUpgrades] = useState<UpgradeInfo[]>([]);
  const [community, setCommunity] = useState({ postsCount: 0, answersCount: 0, reputation: 0 });
  const [notifications, setNotifications] = useState<NotificationSummary>({ unread: 0, urgent: 0 });
  const [morningBriefing, setMorningBriefing] = useState<MorningBriefing | null>(null);
  const [weatherNudge, setWeatherNudge] = useState<WeatherNudge | null>(null);
  const [profileComplete, setProfileComplete] = useState(0);
  const [isMonitoringConnected, setIsMonitoringConnected] = useState(false);
  const [latestSoc, setLatestSoc] = useState<number | null>(null);
  const [monitoringProvider, setMonitoringProvider] = useState<string | null>(null);
  const [lastSession, setLastSession] = useState<{ path: string; label: string } | null>(null);
  const [nextLearnModule, setNextLearnModule] = useState<LearnModule | null>(null);
  const [loading, setLoading] = useState(true);
  const [aiBriefing, setAiBriefing] = useState<string | null>(null);
  const [activeLocationProfile, setActiveLocationProfile] = useState<LocationProfile | null>(null);

  const loadSystems = useCallback(async () => {
    const s = await loadAllSystemsAsync();
    setSystems(s);
    const aid = getActiveSystemId() ?? s[0]?.id ?? null;
    setActiveSystemIdState(aid);
    return { s, aid };
  }, []);

  useEffect(() => {
    const t = setTimeout(() => setMounted(true), 50);
    return () => clearTimeout(t);
  }, []);

  // Fetch active location profile
  useEffect(() => {
    if (!activeSystemId) return;
    const loadLoc = async () => {
      try {
        const raw = localStorage.getItem("offgrid_location_profiles_v2");
        if (!raw) return;
        const all = safeParseJson(raw, [] as LocationProfile[]);
        const sys = systems.find((s) => s.id === activeSystemId);
        const active = all.find((p) => p.id === sys?.activeLocationProfileId) ?? all.find((p) => p.systemId === activeSystemId) ?? null;
        setActiveLocationProfile(active);
      } catch { /* ignore */ }
    };
    loadLoc();
  }, [activeSystemId, systems]);

  // Fetch AI morning briefing
  const briefingRef = useRef(false);
  useEffect(() => {
    if (!user || !authReady || systems.length === 0) return;
    if (briefingRef.current) return; // once per session
    briefingRef.current = true;

    const hour = new Date().getHours();
    if (hour >= 12) return;

    const activeSystem = systems.find((s) => s.id === activeSystemId) ?? systems[0];
    if (!activeSystem) return;

    const locationProfile = activeLocationProfile ?? (() => {
      const all = loadAllLocationProfiles();
      return all.find((p) => p.systemId === activeSystem.id) ?? null;
    })();

    const ec = activeSystem.existingComponents;
    const totalPanelW = ec.panels ? ec.panels.watts * ec.panels.qty : 0;
    const totalBatteryAh = ec.battery ? ec.battery.ah * ec.battery.qty : null;
    const sunHours = locationProfile?.avgSunHours ?? 5;

    // Build enriched payload matching edge function schema
    const enrichment = buildBriefingSolarEnrichment(activeSystem, locationProfile, 0);
    const payload: Record<string, unknown> = {
      user_id: user.id,
      system_id: activeSystem.id,
      greeting: hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening",
      systemName: activeSystem.name ?? "your rig",
      systemType: activeSystem.type ?? "van",
      voltage: activeSystem.voltage ?? 12,
      location: locationProfile?.locationName ?? activeSystem.locationHint ?? null,
      country: locationProfile?.country ?? null,
      avgSunHours: sunHours,
      currentSoc: latestSoc,
      batteryAh: totalBatteryAh,
      batteryWh: totalBatteryAh && activeSystem.voltage ? totalBatteryAh * activeSystem.voltage : null,
      batteryChemistry: ec.battery?.chemistry ?? null,
      panelWatts: totalPanelW > 0 ? totalPanelW : null,
      hasPanels: totalPanelW > 0,
      hasBattery: !!ec.battery,
      hasLoads: false,
      dailyLoadWh: null,
      dailyYieldWh: null,
      netDailyWh: 0,
      incompleteProfile: profileComplete < 60,
      missingItems: [
        !activeSystem.vehicleMake && "vehicle make",
        !activeSystem.vehicleModel && "vehicle model",
        profileComplete < 100 && "profile details",
        !locationProfile && "location profile",
      ].filter(Boolean) as string[],
      isFirstCheckIn: false,
      mood: "neutral",
    };

    // Inject solar positioning advisor data if available
    if (enrichment) {
      payload.solarArrays = enrichment.solarArrays;
      payload.tomorrowHourly = enrichment.tomorrowHourly;
      payload.fixedRoofDailyWh = enrichment.fixedRoofDailyWh;
    }

    supabase.functions.invoke("morning-briefing", { body: payload })
      .then(({ data, error }) => {
        if (error) { console.warn("morning-briefing error:", error); return; }
        if (data?.briefing) setAiBriefing(data.briefing as string);
      })
      .catch(() => {});
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, authReady, systems, activeSystemId]);

  useEffect(() => {
    if (!user || !authReady) { setLoading(false); return; }
    let cancelled = false;

    async function fetchAll() {
      try {
        const { s, aid } = await loadSystems();

        // Health score + history
        if (aid) {
          const { data: hData } = await supabase
            .from("health_score_history")
            .select("score, recorded_at")
            .eq("system_id", aid)
            .eq("user_id", user!.id)
            .order("recorded_at", { ascending: true })
            .limit(14);
          if (!cancelled && hData && hData.length > 0) {
            const pts = hData.map(h => ({ score: h.score as number, date: h.recorded_at as string }));
            setHealthHistory(pts);
            setHealthScore(pts[pts.length - 1].score);
          }
        }

        // Trips
        const { data: tripData } = await supabase
          .from("trips")
          .select("id, name, start_date")
          .eq("user_id", user!.id)
          .gte("start_date", new Date().toISOString().split("T")[0])
          .order("start_date", { ascending: true })
          .limit(3);
        if (!cancelled && tripData) {
          const now = new Date();
          setTrips(tripData.map(t => ({
            id: t.id as string,
            destination: t.name as string,
            daysUntil: Math.max(0, Math.ceil((new Date(t.start_date as string).getTime() - now.getTime()) / 86400000)),
          })));
        }

        // Pending upgrades
        const { data: upData } = await supabase
          .from("pending_upgrades")
          .select("id, component_type, reason")
          .eq("user_id", user!.id)
          .eq("status", "pending")
          .limit(3);
        if (!cancelled && upData) {
          setUpgrades(upData.map(u => ({ id: u.id as string, componentType: u.component_type as string, reason: u.reason as string })));
        }

        // Community
        const [{ count: posts }, { count: answers }] = await Promise.all([
          supabase.from("community_posts").select("id", { count: "exact", head: true }).eq("user_id", user!.id),
          supabase.from("community_answers").select("id", { count: "exact", head: true }).eq("user_id", user!.id),
        ]);
        if (!cancelled) {
          const { normaliseJsonbNumber } = await import("@/lib/normaliseSupabase");
          setCommunity({ postsCount: posts ?? 0, answersCount: answers ?? 0, reputation: normaliseJsonbNumber((profile as Record<string, unknown> | null)?.reputation) ?? 0 });
        }

        // Notifications
        const { count: notifCount } = await supabase
          .from("community_notifications")
          .select("id", { count: "exact", head: true })
          .eq("user_id", user!.id)
          .eq("is_read", false);
        if (!cancelled) setNotifications({ unread: notifCount ?? 0, urgent: 0 });

        // Profile completeness
        let profileScore = 0;
        if (profile?.display_name) profileScore += 25;
        if (profile?.avatar_url) profileScore += 25;
        if (profile?.bio) profileScore += 25;
        if (profile?.location) profileScore += 25;
        setProfileComplete(profileScore);

        // Monitoring status
        const { data: monitorData } = await supabase
          .from("monitoring_connections")
          .select("provider, last_sync_at")
          .eq("user_id", user!.id)
          .eq("is_active", true)
          .limit(1)
          .maybeSingle();
        if (!cancelled && monitorData) {
          setIsMonitoringConnected(true);
          setMonitoringProvider(monitorData.provider as string);
        }

        // Latest SOC from monitoring
        if (monitorData) {
          const { data: socData } = await supabase
            .from("monitoring_readings")
            .select("soc_percent, recorded_at")
            .eq("user_id", user!.id)
            .order("recorded_at", { ascending: false })
            .limit(1)
            .maybeSingle();
          if (!cancelled && socData) setLatestSoc(socData.soc_percent as number);
        }

        // Last session
        try {
          const raw = localStorage.getItem("offgrid_last_session");
          if (raw) setLastSession(safeParseJson(raw, null));
        } catch { /* ignore */ }

        // Next learn module
        const LEARN_MODULES = [
          { path: "/electrical-basics", title: "Electrical Basics" },
          { path: "/electrical-deep-dive", title: "Electrical Deep Dive" },
          { path: "/guides", title: "Guides" },
          { path: "/troubleshooting", title: "Troubleshooting" },
          { path: "/faq", title: "FAQ" },
          { path: "/glossary", title: "Glossary" },
          { path: "/buyers-guide", title: "Buyers Guide" },
          { path: "/regulations", title: "Regulations" },
          { path: "/learn-hub", title: "Learn Hub" },
        ];
        const visited = learnProgress.visited;
        const next = LEARN_MODULES.find(m => !visited.has(m.path));
        if (next) {
          setNextLearnModule({ path: next.path, title: next.title, progress: 0 });
        }

        // Morning briefing
        const hour = new Date().getHours();
        if (hour < 12 && s.length > 0) {
          const activeSystem = s.find(sys => sys.id === aid) ?? s[0];
          if (activeSystem) {
            setMorningBriefing({
              summary: aiBriefing ?? `Your ${activeSystem.name} is ready for the day. ${healthScore ? `System health at ${healthScore}%.` : "Check your dashboard for today's status."}`,
              socPercent: latestSoc,
              solarForecast: activeSystem.locationHint ? `Forecast available for ${activeSystem.locationHint}` : null,
            });
          }
        }

        // Weather nudge
        if (tripData && tripData.length > 0) {
          const nextTrip = tripData[0];
          const daysUntil = Math.ceil((new Date(nextTrip.start_date as string).getTime() - Date.now()) / 86400000);
          if (daysUntil <= 7) {
            setWeatherNudge({
              message: `${nextTrip.name as string} in ${daysUntil} day${daysUntil !== 1 ? "s" : ""} — check your solar forecast before you leave`,
              icon: "ri-cloud-line",
              severity: "info",
            });
          }
        }
      } catch (err) {
        console.error("[LoggedInHero] fetchAll failed:", err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    fetchAll();
    window.addEventListener("offgrid:setup-saved", loadSystems);
    return () => {
      cancelled = true;
      window.removeEventListener("offgrid:setup-saved", loadSystems);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, authReady]);

  const handleSwitchSystem = useCallback((id: string) => {
    setActiveSystemId(id);
    setActiveSystemIdState(id);
    setPreviewSystemId(null);
  }, []);

  const handlePreview = useCallback((id: string | null) => {
    setPreviewSystemId(id);
  }, []);

  const handleMakePrimary = useCallback(async (id: string) => {
    setActiveSystemId(id);
    setActiveSystemIdState(id);
    setPreviewSystemId(null);
    // Persist to profile
    if (user) {
      try {
        await supabase.from("profiles").update({ active_system_id: id }).eq("id", user.id);
      } catch { /* silent */ }
    }
  }, [user]);

  // Build readiness
  const buildReadiness = useMemo(() => {
    if (!rigContext.ready) return null;
    const LEARN_PAGES = ["/electrical-basics", "/electrical-deep-dive", "/guides", "/troubleshooting", "/faq", "/glossary", "/buyers-guide", "/regulations", "/learn-hub"];
    const visitedPages = learnProgress.visited;
    const totalModules = LEARN_PAGES.length;
    const visitedCount = LEARN_PAGES.filter(p => visitedPages.has(p)).length;

    let skillPts = 0;
    if (skillProfile.profile.assessmentCompleted) {
      const levelMap: Record<string, number> = { beginner: 10, intermediate: 17, advanced: 22, expert: 25 };
      skillPts = levelMap[skillProfile.profile.skillLevel] ?? 10;
    }
    let learnPts = totalModules > 0 ? Math.min(25, Math.round((visitedCount / totalModules) * 25)) : 0;
    if (visitedPages.has("/electrical-basics")) learnPts = Math.min(25, learnPts + 3);
    if (visitedPages.has("/regulations")) learnPts = Math.min(25, learnPts + 2);

    let buildPts = 0;
    if (rigContext.hasSetup) buildPts += 8;
    if (rigContext.components.length >= 2) buildPts += 6;
    if (rigContext.components.length >= 4) buildPts += 4;
    if (rigContext.systemVoltage) buildPts += 3;
    if (rigContext.batteryChemistry) buildPts += 2;
    if (rigContext.registrationRegion) buildPts += 2;
    buildPts = Math.min(25, buildPts);

    let regPts = 0;
    if (visitedPages.has("/regulations")) regPts += 15;
    if (visitedPages.has("/electrical-deep-dive")) regPts += 5;
    if (visitedPages.has("/cable-checker")) regPts += 5;
    regPts = Math.min(25, regPts);

    const total = skillPts + learnPts + buildPts + regPts;
    const grade = total < 10 ? "Not Started" : total < 35 ? "Learning" : total < 60 ? "Building Knowledge" : total < 80 ? "Nearly Ready" : "Build Ready";
    const color = total < 10 ? "#9ca3af" : total < 35 ? "var(--color-warning)" : total < 60 ? "#f59e0b" : total < 80 ? "var(--color-success)" : palette.learn;

    const breakdown = { skillAssessment: skillPts, learnProgress: learnPts, buildCompleteness: buildPts, regulationAwareness: regPts };
    const minKey = (Object.entries(breakdown) as [string, number][]).sort((a, b) => a[1] - b[1])[0][0];
    const improvementMap: Record<string, string> = {
      skillAssessment: "Take the skill assessment to personalise your path",
      learnProgress: "Read Electrical 101 to build your knowledge base",
      buildCompleteness: "Complete your build profile with components and voltage",
      regulationAwareness: "Check your region's regulations to avoid compliance issues",
    };

    return { score: total, grade, color, topImprovement: total < 80 ? improvementMap[minKey] : null };
  }, [rigContext, skillProfile, learnProgress, palette.learn]);

  const data: HeroData = useMemo(() => {
    const displayName = profile?.display_name?.split(" ")[0] ?? user?.email?.split("@")[0] ?? "Builder";
    const joinDate = profile?.created_at ? new Date(profile.created_at) : new Date();
    const isFirstSession = Date.now() - joinDate.getTime() < 48 * 60 * 60 * 1000;
    const activeSystem = systems.find(s => s.id === activeSystemId) ?? systems[0] ?? null;
    const stage = stageData.stage;
    const buildProgress = stageData.buildProgress;
    const healthTrend: "up" | "down" | "flat" | null = healthHistory.length >= 2
      ? healthHistory[healthHistory.length - 1].score > healthHistory[0].score + 2 ? "up"
        : healthHistory[healthHistory.length - 1].score < healthHistory[0].score - 2 ? "down" : "flat"
      : null;

    return {
      stage, displayName, isFirstSession, systems, activeSystemId, activeSystem,
      healthScore, healthGrade: healthScore ? (healthScore >= 90 ? "A+" : healthScore >= 80 ? "A" : healthScore >= 70 ? "B" : healthScore >= 60 ? "C" : "D") : null,
      healthHistory, healthTrend, buildProgress, buildReadiness,
      trips, pendingUpgrades: upgrades,
      learnProgress: { visitedCount: learnProgress.visitedCount, totalCount: learnProgress.totalCount, streakDays: 0 },
      nextLearnModule,
      communityActivity: community, recentTools: getRecentTools(), notifications, morningBriefing, weatherNudge,
      hasNewChangelog: changelogBadge.hasNew, profileComplete, isMonitoringConnected, latestSoc, monitoringProvider,
      lastSessionPath: lastSession?.path ?? null, lastSessionLabel: lastSession?.label ?? null,
      loading,
    };
  }, [profile, user, systems, activeSystemId, healthScore, healthHistory, trips, upgrades, community, learnProgress, nextLearnModule, notifications, morningBriefing, weatherNudge, changelogBadge.hasNew, profileComplete, isMonitoringConnected, latestSoc, monitoringProvider, lastSession, loading, stageData]);

  // Determine locked tools based on tier
  const lockedTools = useMemo(() => {
    const locked: string[] = [];
    if (!featureAccess.canUseTripMode) locked.push("trip");
    if (!featureAccess.canUseOwnBuildJournal) locked.push("journal");
    return locked;
  }, [featureAccess]);

  if (loading) return <HeroSkeleton />;

  // New user hero — anyone without a rig, or in preview mode
  const hasNoSystems = data.systems.length === 0;
  if (hasNoSystems || isPreview) {
    return <NewUserHero displayName={data.displayName} palette={palette} stage={data.stage} isPreview={isPreview} />;
  }

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  // The system we display: preview takes precedence, then active
  const displaySystem = previewSystemId
    ? systems.find(s => s.id === previewSystemId) ?? data.activeSystem
    : data.activeSystem;

  const displayMeta = displaySystem ? SYSTEM_TYPE_META[displaySystem.type] : null;

  return (
    <section id="hero" className="relative overflow-hidden" style={{ background: "var(--color-surface)" }}>
      <div className="relative z-10 max-w-6xl mx-auto px-6 py-6 md:py-8">

        {/* ═══════════════════════════════════════════════════════════════════════
            MISSION CONTROL — The new hero: rig status at a glance
            This is the private jet experience. SOC, health, season, trip aware.
        ═══════════════════════════════════════════════════════════════════════ */}
        <div className={`${mounted ? "animate-fadeSlideIn" : "opacity-0"}`} style={{ animationDelay: "0.05s" }}>

          {/* Top bar: greeting + rig selector */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-5">
            <div>
              <h2 className="text-xl md:text-2xl font-black" style={{ color: "var(--color-ink)" }}>
                {greeting}, {data.displayName}
              </h2>
              <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                <SystemStatusOrb status={data.latestSoc !== null ? (data.latestSoc >= 60 ? "healthy" : data.latestSoc >= 30 ? "warning" : "critical") : "healthy"} size="sm" />
                {displaySystem && (
                  <span className="text-sm" style={{ color: "var(--color-ink-muted)" }}>
                    {displaySystem.name}
                  </span>
                )}
                <span className="text-xs" style={{ color: "var(--color-ink-faint)" }}>·</span>
                <LiveIndicator lastUpdated={data.isMonitoringConnected ? new Date().toISOString() : null} />
                {displaySystem && activeLocationProfile && (
                  <SeasonStatusPill system={displaySystem} locationProfile={activeLocationProfile} />
                )}
              </div>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <PlanBadge role={featureAccess.role} palette={palette} />
              <LobbyRigSelector
                systems={data.systems}
                activeSystemId={data.activeSystemId}
                previewSystemId={previewSystemId}
                onPreview={handlePreview}
                onNavigate={(path) => navigate(path)}
              />
            </div>
          </div>

          {/* Preview banner */}
          {previewSystemId && previewSystemId !== activeSystemId && displaySystem && (
            <PreviewBanner
              previewSystem={displaySystem}
              primarySystem={systems.find(s => s.id === activeSystemId) ?? null}
              onMakePrimary={() => handleMakePrimary(previewSystemId)}
              onDismiss={() => setPreviewSystemId(null)}
            />
          )}

          {/* ═══════════════════════════════════════════════════════════════════════
              OPERATIONAL DASHBOARD — The real hero content
              SOC, energy balance, health, quick actions. One glance, everything.
          ═══════════════════════════════════════════════════════════════════════ */}
          <LobbyOperationalDashboard
            system={displaySystem}
            userId={user?.id ?? null}
            onNavigate={(path) => navigate(path)}
            onOpenCheckIn={() => window.dispatchEvent(new CustomEvent("offgrid:open-checkin"))}
          />

          {/* ═══════════════════════════════════════════════════════════════════════
              QUICK ACTIONS — secondary navigation strip
              Slimmed down to 5 core actions, not competing with operational data
          ═══════════════════════════════════════════════════════════════════════ */}
          <div className="mt-5">
            <QuickActionsGrid recentTools={data.recentTools} lockedTools={lockedTools} />
          </div>

        </div>

      </div>
    </section>
  );
}
