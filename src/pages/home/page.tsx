import { useEffect, useState, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import { trackEvent } from "@/lib/telemetry";

import CompanionHome from "./components/CompanionHome";
import HeroBanner from "./components/HeroBanner";
import CommunityPulse from "./components/CommunityPulse";
import WhatsNewStrip from "./components/WhatsNewStrip";
import GuestJourney from "./components/GuestJourney";
import PlatformStats from "./components/PlatformStats";
import BuilderSpotlight from "./components/BuilderSpotlight";
import MobileCreateRigFab from "./components/MobileCreateRigFab";
import PageShell from "@/components/feature/PageShell";
import IntentBanner from "./components/IntentBanner";
import MobileIntentBadge from "@/components/feature/MobileIntentBadge";
import DashboardWelcomeBand from "@/components/feature/DashboardWelcomeBand";
import ProgressiveProfileNudge from "@/components/feature/ProgressiveProfileNudge";
import { SafeRender } from "@/components/base/SafeRender";

/* ── bucket restructure components ── */
import BucketGrid from "@/components/base/BucketGrid";
import UseCaseCarousel from "@/components/base/UseCaseCarousel";
import StickyScrollCta from "@/components/base/StickyScrollCta";

/* ── mock data for preview mode ───────────────────────────────────── */
const MOCK_BRIEFING = {
  rig: {
    id: "preview-rig-001",
    name: "Preview Rig",
    type: "van",
    voltage: 12,
    existingComponents: {
      battery: { chemistry: "lifepo4", ah: 200, qty: 1 },
      panels: { watts: 340, qty: 2 },
      mppt: { maxChargeA: 30 },
    },
  },
  allRigs: [],
  locationProfile: null,
  loadProfile: null,
  dailyLoadWh: 2400,
  dailyLoadAh: 200,
  dcWh: 1800,
  acWh: 600,
  peakAcW: 600,
  loadsCount: 8,
  solarToday: { totalWh: 3200, conditionLabel: "Sunny", peakHour: 12, yieldVsLoad: { status: "surplus" } },
  solarTomorrow: { totalWh: 2800, conditionLabel: "Partly cloudy", peakHour: 11, yieldVsLoad: { status: "surplus" } },
  solarNext7: [],
  solarHourlyToday: [],
  solarLoading: false,
  solarError: null,
  latestSoc: 82,
  isMonitoringConnected: false,
  monitoringAnomalies: [],
  upcomingTrips: [{ id: "t1", name: "Great Ocean Road", startDate: "2026-01-20", daysUntil: 12, destinationName: "Apollo Bay", destinationLat: -38.75, destinationLon: 143.67 }],
  panelWatts: 680,
  batteryAh: 200,
  batteryWh: 2400,
  autonomyDays: 2.1,
  isAtBase: true,
  socDisplay: "82%",
  morningBriefing: "Good morning. Battery is at 82%. Sunny today — expecting 3200Wh from solar. Peak production around 12pm. You should be fully charged by midday.",
  loading: false,
  ready: true,
} as import("@/hooks/useRigBriefing").RigBriefingState;

export default function Home() {
  const { user } = useAuth();
  const isLoggedIn = !!user;
  const [searchParams] = useSearchParams();
  const isPreview = searchParams.get("preview") === "true";

  /* ── hero tagline A/B ───────────────────────────────────────────── */
  const [heroTagline, setHeroTagline] = useState(
    "Your off-grid command centre — solar forecasts, SOC tracking, trip planning, and 50+ tools in one place."
  );

  const loadTaglineVariant = useCallback(() => {
    try {
      const v = localStorage.getItem("offgrid_hero_tagline_v");
      if (v === "b") {
        setHeroTagline("Build your dream van power system with AI guidance, real physics, and a community of 10,000+ off-grid enthusiasts.");
      }
    } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    loadTaglineVariant();
  }, [loadTaglineVariant]);

  /* ── scroll-into-view for CTA hashes ────────────────────────────── */
  useEffect(() => {
    if (window.location.hash === "#start") {
      const el = document.getElementById("start");
      if (el) setTimeout(() => el.scrollIntoView({ behavior: "smooth", block: "start" }), 300);
    }
  }, []);

  /* ── page-view telemetry ─────────────────────────────────────────── */
  useEffect(() => {
    const state = isLoggedIn ? "logged_in" : "guest";
    trackEvent("page_view", { page: "home", state });
  }, [isLoggedIn]);

  /* ── preview banner ─────────────────────────────────────────────── */
  const [showPreviewBanner, setShowPreviewBanner] = useState(isPreview);
  useEffect(() => { setShowPreviewBanner(isPreview); }, [isPreview]);

  const previewBanner = isPreview && showPreviewBanner ? (
    <div
      className="sticky top-14 z-30 flex items-center justify-between px-4 py-2.5 text-xs border-b"
      style={{ background: "var(--color-learn-bg)", borderColor: "var(--color-learn-border)", color: "var(--color-learn)" }}
    >
      <div className="flex items-center gap-2">
        <i className="ri-eye-line" />
        <span className="font-semibold">Preview Mode</span>
        <span className="opacity-75">— this is what your dashboard will look like once you create a rig.</span>
      </div>
      <button
        onClick={() => setShowPreviewBanner(false)}
        className="font-bold cursor-pointer px-2 py-0.5 rounded hover:opacity-80 transition-opacity"
      >
        ✕
      </button>
    </div>
  ) : null;

  return (
    <PageShell
      seoTitle="DIY Off-Grid Advisor — Solar, Battery & Van Build Tools"
      seoDescription="Plan, build and monitor your off-grid van power system. Free load calculator, cable checker, solar sizer, community Q&A, and 50+ tools."
      seoKeywords="off-grid solar, van build calculator, battery sizing, MPPT sizer, cable checker, 12V wiring"
      canonical="/"
      fullWidth={true}
      padding=""
      contentPadding=""
      background="var(--color-surface)"
    >
      {previewBanner}

      {isLoggedIn ? (
        <>
          <IntentBanner />
          <MobileIntentBadge />
          <DashboardWelcomeBand />
          <ProgressiveProfileNudge />
          <SafeRender name="CompanionHome">
            <CompanionHome isPreview={isPreview} />
          </SafeRender>
        </>
      ) : (
        <>
          {isPreview ? (
            <div className="max-w-[1400px] mx-auto px-4 md:px-6 py-6">
              <SafeRender name="CompanionHome">
                <CompanionHome isPreview={isPreview} />
              </SafeRender>
            </div>
          ) : (
            <>
              <HeroBanner tagline={heroTagline} />
              <PlatformStats />
              <BucketGrid />
              <UseCaseCarousel />
              <div id="start">
                <GuestJourney />
              </div>
              <BuilderSpotlight />
              <WhatsNewStrip />
              <CommunityPulse />
              <StickyScrollCta />
              <MobileCreateRigFab />
            </>
          )}
        </>
      )}
    </PageShell>
  );
}