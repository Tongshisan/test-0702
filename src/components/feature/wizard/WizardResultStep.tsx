import { useState, useEffect, useRef } from "react";

import { SYSTEM_TYPE_META } from "@/lib/systemData";
import { type SeasonKey } from "@/lib/seasonDetect";
import { RIG_TYPE_IMAGES, getSeasonalImagesForRegion, type QuickLoad } from "@/lib/rigTypeConfig";
import { useCountUp } from "@/hooks/useCountUp";
import CelebrationBurst from "@/components/base/CelebrationBurst";
import ShareableResultCard from "./ShareableResultCard";
import WhatIfPanel from "./WhatIfPanel";
import {
  getCommunityAverageForRegion,
  type CommunityRigAverage,
} from "@/mocks/communityAutonomy";
import WizardCalculationTraceability from "./WizardCalculationTraceability";
import WizardComponentRecommendations from "./WizardComponentRecommendations";
import { useSeasonIntel } from "@/hooks/useSeasonIntel";
import WizardSeasonalEnergyChart from "./WizardSeasonalEnergyChart";
import WizardConfidenceMeter from "./WizardConfidenceMeter";
import { useSolarCapacity, GuestOnly, LoggedInOnly, cm } from "./wizardUtils";
import SystemDiagram from "./result/SystemDiagram";
import SolarRealityBanner from "./result/SolarRealityBanner";
import CommunityComparison from "./result/CommunityComparison";
import CommunityRigMiniCards from "./result/CommunityRigMiniCards";
import ConfidenceBadge from "./result/ConfidenceBadge";
import WizardResultFloatingBar from "./result/WizardResultFloatingBar";
import WizardResultHero from "./result/WizardResultHero";
import WizardResultQuickConfig from "./result/WizardResultQuickConfig";
import WizardResultLoadGrid from "./result/WizardResultLoadGrid";
import WizardResultHowSized from "./result/WizardResultHowSized";
import WizardResultKeyInsight from "./result/WizardResultKeyInsight";
import WizardResultUpgradeDelta from "./result/WizardResultUpgradeDelta";
import WizardResultMetrics from "./result/WizardResultMetrics";
import WizardResultNextSteps from "./result/WizardResultNextSteps";
import WizardResultGuestTeaser from "./result/WizardResultGuestTeaser";
import WizardResultActions from "./result/WizardResultActions";
import WizardResultProfileNudge from "./result/WizardResultProfileNudge";

interface WizardResultStepProps {
  sizingResult: {
    batteryAh: number;
    solarW: number;
    dailyWh: number;
    sunHours: number;
  };
  selectedRegion: { label: string; id: string } | null;
  selectedSeasons: SeasonKey[];
  selectedLoads: Set<string>;
  activeLoads: QuickLoad[];
  rigName: string;
  systemType: string;
  user: unknown;
  onGoToDashboard: () => void;
  onGoToSignup: () => void;
  mode?: string;
  voltage?: number;
  onVoltageChange?: (v: number) => void;
  onRigNameChange?: (name: string) => void;
  currentSetup?: { batteryAh: number; solarW: number; inverterW: number | null } | null;
  seasonalDailyWh?: Partial<Record<SeasonKey, number>>;
  peakWatts?: number;
}

export default function WizardResultStep({
  sizingResult,
  selectedRegion,
  selectedSeasons,
  selectedLoads,
  activeLoads,
  rigName,
  systemType,
  user,
  onGoToDashboard,
  onGoToSignup,
  mode = "new_rig",
  voltage: voltageProp,
  onVoltageChange,
  onRigNameChange,
  currentSetup,
  seasonalDailyWh,
  peakWatts: peakWattsProp,
}: WizardResultStepProps) {
  const [celebrate, setCelebrate] = useState(true);
  const [showContent, setShowContent] = useState(false);
  const [sealVisible, setSealVisible] = useState(false);
  const [showFloatingBar, setShowFloatingBar] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setShowFloatingBar(window.scrollY > 320);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const meta = SYSTEM_TYPE_META[systemType];
  const rigLabel = meta?.label.split(" / ")[0] ?? "Rig";
  const voltage = voltageProp ?? 12;
  const days = Math.max(1, Math.floor((sizingResult.batteryAh * voltage * 0.9) / Math.max(sizingResult.dailyWh, 1)));
  const isGuest = !user;

  const communityAvg = selectedRegion
    ? getCommunityAverageForRegion(selectedRegion.id, systemType)
    : null;

  const intel = useSeasonIntel(selectedRegion?.id ?? null, systemType);

  const dataSourceContent = intel.dataConfidence === "high"
    ? { label: "High confidence", sub: `Based on ${intel.sampleSize} real member measurements + 20 years of ERA5 satellite data`, color: "var(--color-success)" }
    : intel.dataConfidence === "medium"
      ? { label: "Medium confidence", sub: `Based on ${intel.sampleSize} member profiles + ERA5 climate data`, color: "var(--color-warning)" }
      : { label: "Climate data", sub: "Based on 20 years of NASA/ERA5 satellite climate reanalysis", color: "#3b82f6" };

  const { capacityCheck, displaySolarW } = useSolarCapacity(systemType, sizingResult.solarW);

  const heroImage = (() => {
    if (selectedRegion && selectedSeasons.length > 0) {
      const seasonalSet = getSeasonalImagesForRegion(selectedRegion.id);
      const orderedSeasons: SeasonKey[] = ["winter", "autumn", "spring", "summer"];
      const preferredSeason = orderedSeasons.find((s) => selectedSeasons.includes(s)) ?? selectedSeasons[0];
      return seasonalSet[preferredSeason];
    }
    return RIG_TYPE_IMAGES[systemType] ?? RIG_TYPE_IMAGES.van;
  })();

  useEffect(() => {
    const t1 = setTimeout(() => setShowContent(true), 200);
    const t2 = setTimeout(() => setSealVisible(true), 500);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  const dailyKwh = sizingResult.dailyWh >= 1000
    ? `${(sizingResult.dailyWh / 1000).toFixed(1)} kWh`
    : `${sizingResult.dailyWh} Wh`;

  const getLoadImg = (id: string) => {
    const imgs: Record<string, string> = {
      fridge: "https://readdy.ai/api/search-image?query=small%20stainless%20steel%20camping%20fridge%20on%20van%20kitchen%20counter%2C%20product%20photography%2C%20warm%20muted%20tones&width=120&height=120&seq=res-fridge&orientation=squarish",
      lights: "https://readdy.ai/api/search-image?query=warm%20LED%20strip%20lights%20in%20camper%20van%20ceiling%2C%20ambient%20glow%2C%20muted%20warm%20tones&width=120&height=120&seq=res-lights&orientation=squarish",
      laptop: "https://readdy.ai/api/search-image?query=laptop%20on%20wooden%20table%20in%20camper%20van%2C%20mountain%20view%2C%20muted%20warm%20tones&width=120&height=120&seq=res-laptop&orientation=squarish",
      phone: "https://readdy.ai/api/search-image?query=smartphone%20charging%20in%20camper%20van%20USB%20socket%2C%20warm%20afternoon%20light%2C%20muted%20tones&width=120&height=120&seq=res-phone&orientation=squarish",
      pump: "https://readdy.ai/api/search-image?query=small%2012V%20water%20pump%20under%20van%20sink%2C%20warm%20workshop%20lighting%2C%20muted%20tones&width=120&height=120&seq=res-pump&orientation=squarish",
      fan: "https://readdy.ai/api/search-image?query=white%20roof%20vent%20fan%20in%20camper%20van%20ceiling%2C%20warm%20sunset%20light%2C%20muted%20tones&width=120&height=120&seq=res-fan&orientation=squarish",
      tv: "https://readdy.ai/api/search-image?query=small%20flat%20LED%20TV%20on%20van%20wall%20swivel%20bracket%2C%20warm%20interior%2C%20muted%20tones&width=120&height=120&seq=res-tv&orientation=squarish",
      heater: "https://readdy.ai/api/search-image?query=diesel%20heater%20unit%20in%20camper%20van%2C%20cozy%20cold%20morning%2C%20muted%20warm%20tones&width=120&height=120&seq=res-heater&orientation=squarish",
      inverter: "https://readdy.ai/api/search-image?query=pure%20sine%20wave%20inverter%20in%20electrical%20bay%2C%20clean%20wiring%2C%20muted%20tones&width=120&height=120&seq=res-inverter&orientation=squarish",
      microwave: "https://readdy.ai/api/search-image?query=compact%20microwave%20on%20camper%20van%20counter%2C%20warm%20interior%2C%20muted%20tones&width=120&height=120&seq=res-mwave&orientation=squarish",
      kettle: "https://readdy.ai/api/search-image?query=electric%20kettle%20boiling%20with%20steam%2C%20stainless%20steel%2C%20warm%20morning%20light&width=120&height=120&seq=res-kettle&orientation=squarish",
      airfryer: "https://readdy.ai/api/search-image?query=compact%20black%20air%20fryer%20with%20basket%2C%20camper%20van%20counter%2C%20warm%20interior&width=120&height=120&seq=res-airfry&orientation=squarish",
      ac: "https://readdy.ai/api/search-image?query=rooftop%20AC%20unit%20on%20camper%20van%2C%20warm%20golden%20hour%2C%20muted%20tones&width=120&height=120&seq=res-ac&orientation=squarish",
    };
    return imgs[id] ?? imgs.fridge;
  };

  const seasonName = selectedSeasons.length > 0
    ? selectedSeasons.length === 1
      ? selectedSeasons[0].charAt(0).toUpperCase() + selectedSeasons[0].slice(1)
      : `${selectedSeasons.length} seasons`
    : null;
  const seasonalLabel = selectedSeasons.length === 1 ? ` in ${seasonName}` : "";

  const modeCTAs = (() => {
    switch (mode) {
      case "upgrade":
        return {
          guestPrimary: { label: "Preview Upgrade Dashboard", icon: "ri-dashboard-line" },
          guestSecondary: { label: "Save upgrade plan — free account", icon: "ri-user-add-line" },
          authPrimary: { label: "Go to My Rig Dashboard", icon: "ri-dashboard-line" },
          nextStepsTitle: "Your upgrade path",
          nextStepsSub: "Turn this plan into real components",
          step1Guest: "Save your upgrade plan to a free account",
          step1Auth: "Apply this upgrade plan to your dashboard rig",
          step2: "Compare your current vs recommended components",
          step3: "Order parts with verified cable sizes",
        };
      case "travel":
        return {
          guestPrimary: { label: "Preview Trip Planner", icon: "ri-route-line" },
          guestSecondary: { label: "Save trip — free account", icon: "ri-user-add-line" },
          authPrimary: { label: "Plan This Trip", icon: "ri-route-line" },
          nextStepsTitle: "Your trip checklist",
          nextStepsSub: "Get ready for the road",
          step1Guest: "Save your rig to plan future trips",
          step1Auth: "Save this rig profile for trip planning",
          step2: "Check solar forecast for your travel dates",
          step3: "Find campsites with sun exposure matched to your panels",
        };
      case "help":
        return {
          guestPrimary: { label: "Preview Support Dashboard", icon: "ri-customer-service-line" },
          guestSecondary: { label: "Get full diagnosis — free account", icon: "ri-user-add-line" },
          authPrimary: { label: "Get Full Diagnosis", icon: "ri-customer-service-line" },
          nextStepsTitle: "Your diagnostic path",
          nextStepsSub: "Get targeted help for your setup",
          step1Guest: "Create a free rig profile so Watt knows your exact setup",
          step1Auth: "Open a support ticket with your rig details attached",
          step2: "Run the troubleshooting flow for your symptoms",
          step3: "Chat with Watt — it already knows your components and loads",
        };
      default:
        return {
          guestPrimary: { label: "Explore Your Preview Dashboard", icon: "ri-dashboard-line" },
          guestSecondary: { label: "Lock in my exact rig — free account", icon: "ri-user-add-line" },
          authPrimary: { label: "See My Rig Dashboard", icon: "ri-dashboard-line" },
          nextStepsTitle: "Your next 3 steps",
          nextStepsSub: "Turn this estimate into an actual build",
          step1Guest: "Save your rig to a free account",
          step1Auth: "Save this rig to your dashboard",
          step2: "Compare component options for your budget",
          step3: "Plan your first trip with this rig",
        };
    }
  })();

  const getMetricZone = (metric: "battery" | "solar" | "daily"): "green" | "amber" | "red" => {
    if (!communityAvg) return "green";
    if (metric === "battery") {
      const ratio = sizingResult.batteryAh / communityAvg.avgBatteryAh;
      if (ratio < 0.7) return "red";
      if (ratio < 0.9) return "amber";
      return "green";
    }
    if (metric === "solar") {
      const ratio = sizingResult.solarW / communityAvg.avgSolarW;
      if (ratio < 0.7) return "red";
      if (ratio < 0.9) return "amber";
      return "green";
    }
    return "green";
  };

  const modeHeadline = (() => {
    switch (mode) {
      case "new_rig": return `Your ${rigLabel} is sized!`;
      case "upgrade": {
        if (currentSetup) {
          const batteryGap = Math.max(0, sizingResult.batteryAh - currentSetup.batteryAh);
          const solarGap = Math.max(0, sizingResult.solarW - currentSetup.solarW);
          return batteryGap > 0 || solarGap > 0
            ? `Your ${rigLabel} needs ${batteryGap > 0 ? `${batteryGap}Ah more battery` : ""}${batteryGap > 0 && solarGap > 0 ? " and " : ""}${solarGap > 0 ? `${solarGap}W more solar` : ""}`
            : `Your ${rigLabel} can handle these loads!`;
        }
        return `Your ${rigLabel} upgrade plan`;
      }
      case "travel": return `Your ${rigLabel} can run for ${days} day${days !== 1 ? "s" : ""} at your destination`;
      case "help": return `Your ${rigLabel}'s overnight drain comes from the biggest loads`;
      default: return `Your ${rigLabel} is sized!`;
    }
  })();

  const canonicalPeakW = peakWattsProp ?? (
    activeLoads.length > 0
      ? (() => {
          // Use the load with the highest wattage as a fallback — conservative but better than zero
          let maxWatts = 0;
          for (const l of activeLoads) {
            if (l.watts > maxWatts) maxWatts = l.watts;
          }
          return maxWatts;
        })()
      : 0
  );

  return (
    <div className="wizard-step-enter">
      <CelebrationBurst trigger={celebrate} onComplete={() => setCelebrate(false)} particleCount={15} />

      <WizardResultFloatingBar
        show={showFloatingBar}
        sizingResult={sizingResult}
        displaySolarW={displaySolarW}
        capacityCheck={capacityCheck}
      />

      <WizardResultHero
        showContent={showContent}
        sealVisible={sealVisible}
        heroImage={heroImage}
        rigLabel={rigLabel}
        modeHeadline={modeHeadline}
        selectedRegion={selectedRegion}
        seasonName={seasonName}
        selectedLoads={selectedLoads}
        sizingResult={sizingResult}
      />

      <WizardResultQuickConfig
        showContent={showContent}
        isGuest={isGuest}
        rigName={rigName}
        voltage={voltage}
        onRigNameChange={onRigNameChange}
      />

      <WizardResultLoadGrid
        showContent={showContent}
        isGuest={isGuest}
        activeLoads={activeLoads}
        selectedLoads={selectedLoads}
        sizingResult={sizingResult}
        getLoadImg={getLoadImg}
      />

      <LoggedInOnly isGuest={isGuest}>
        <WizardResultHowSized
          showContent={showContent}
          selectedLoads={selectedLoads}
          rigLabel={rigLabel}
          seasonName={seasonName}
          selectedRegion={selectedRegion}
          sizingResult={sizingResult}
        />
      </LoggedInOnly>

      <WizardResultKeyInsight
        showContent={showContent}
        days={days}
        seasonalLabel={seasonalLabel}
        communityAvg={communityAvg}
      />

      {mode === "upgrade" && currentSetup && (
        <WizardResultUpgradeDelta
          showContent={showContent}
          currentSetup={currentSetup}
          sizingResult={sizingResult}
          displaySolarW={displaySolarW}
          canonicalPeakW={canonicalPeakW}
          voltage={voltage}
        />
      )}

      <div className={`transition-all duration-700 ${showContent ? "metric-reveal metric-reveal-delay-1" : "opacity-0"}`}>
        <SolarRealityBanner sizingResult={sizingResult} systemType={systemType} />
      </div>

      <div className="flex justify-center mb-5">
        <div
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full transition-all duration-700 ${showContent ? "metric-reveal metric-reveal-delay-1" : "opacity-0"}`}
          style={{
            background: cm(dataSourceContent.color, 8),
            border: `1px solid ${cm(dataSourceContent.color, 20)}`,
          }}
        >
          <i className="ri-shield-check-line text-xs" style={{ color: dataSourceContent.color }} />
          <span className="text-[11px] font-bold" style={{ color: dataSourceContent.color }}>
            {dataSourceContent.label}
          </span>
        </div>
      </div>

      <LoggedInOnly isGuest={isGuest}>
        <ConfidenceBadge
          selectedRegion={selectedRegion}
          selectedSeasons={selectedSeasons}
          selectedLoads={selectedLoads}
        />
      </LoggedInOnly>

      <SystemDiagram
        solarW={sizingResult.solarW}
        batteryAh={sizingResult.batteryAh}
        dailyWh={sizingResult.dailyWh}
        voltage={voltage}
        systemType={systemType}
      />

      <LoggedInOnly isGuest={isGuest}>
        <CommunityComparison communityAvg={communityAvg} sizingResult={sizingResult} voltage={voltage} />
      </LoggedInOnly>

      <WizardResultMetrics
        sizingResult={sizingResult}
        voltage={voltage}
        days={days}
        displaySolarW={displaySolarW}
        capacityCheck={capacityCheck}
        meta={meta}
        getMetricZone={getMetricZone}
      />

      <div
        className={`rounded-2xl p-4 mb-5 transition-all duration-700 ${showContent ? "metric-reveal metric-reveal-delay-2" : "opacity-0"}`}
        style={{
          background: "var(--color-card)",
          border: "1px solid var(--color-border)",
          boxShadow: "var(--shadow-sm)",
        }}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <i className="ri-flashlight-line text-sm" style={{ color: "var(--color-build)" }} />
            <span className="text-sm font-semibold" style={{ color: "var(--color-ink)" }}>
              Daily energy use
            </span>
          </div>
          <span className="text-lg font-black counter-roll" style={{ color: "var(--color-build)" }}>
            {dailyKwh}
          </span>
        </div>
      </div>

      <LoggedInOnly isGuest={isGuest}>
        {seasonName && (
          <div
            className={`rounded-2xl p-4 mb-5 transition-all duration-700 ${showContent ? "metric-reveal metric-reveal-delay-2" : "opacity-0"}`}
            style={{
              background: "var(--color-card)",
              border: "1px solid var(--color-border)",
              boxShadow: "var(--shadow-sm)",
            }}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <i className="ri-calendar-line text-sm" style={{ color: "var(--color-learn)" }} />
                <span className="text-sm font-semibold" style={{ color: "var(--color-ink)" }}>
                  Sized for {seasonName}
                </span>
              </div>
              <span className="text-sm font-bold" style={{ color: "var(--color-learn)" }}>
                {sizingResult.sunHours}h sun / day
              </span>
            </div>
            <p className="text-[10px] mt-1.5" style={{ color: "var(--color-ink-faint)" }}>
              {sizingResult.sunHours < (selectedRegion?.sunHours ?? sizingResult.sunHours)
                ? "Conservative estimate for lower-sun season"
                : "This season gets the most sun in your region"}
            </p>
          </div>
        )}

        <CommunityRigMiniCards communityAvg={communityAvg} systemType={systemType} />

        {selectedSeasons.length > 0 && (
          <div className={`transition-all duration-700 ${showContent ? "metric-reveal metric-reveal-delay-2" : "opacity-0"}`}>
            <WizardSeasonalEnergyChart
              selectedSeasons={selectedSeasons}
              seasonalPsh={intel.era5SunHours}
              baseDailyWh={sizingResult.dailyWh}
              solarW={displaySolarW}
              batteryAh={sizingResult.batteryAh}
              voltage={voltage}
              systemEfficiency={0.78}
              seasonalDailyWh={seasonalDailyWh}
              className="mb-5"
            />
          </div>
        )}

        <div className={`transition-all duration-700 ${showContent ? "metric-reveal metric-reveal-delay-2" : "opacity-0"}`}>
          <WizardConfidenceMeter
            selectedRegion={selectedRegion}
            selectedSeasons={selectedSeasons}
            selectedLoads={selectedLoads}
            systemType={systemType}
            voltage={voltage}
            hasSeasonDurations={selectedSeasons.length > 0}
            hasRealTempData={intel.dataConfidence !== "low"}
            hasRealPshData={Object.keys(intel.era5SunHours).length > 0}
            hasLocationProfile={false}
            autonomyDays={2}
            className="mb-5"
          />
        </div>

        <div className={`transition-all duration-700 ${showContent ? "metric-reveal metric-reveal-delay-2" : "opacity-0"}`}>
          <WhatIfPanel
            baseDailyWh={sizingResult.dailyWh}
            baseBatteryAh={sizingResult.batteryAh}
            baseSolarW={sizingResult.solarW}
            sunHours={sizingResult.sunHours}
            voltage={voltage}
            systemType={systemType}
          />
        </div>

        <div className={`transition-all duration-700 ${showContent ? "metric-reveal metric-reveal-delay-2" : "opacity-0"}`}>
          <WizardCalculationTraceability
            sizingResult={sizingResult}
            activeLoads={activeLoads.map((l) => ({
              id: l.id,
              label: l.label,
              watts: l.watts,
              hours: l.hours,
              isAc: l.isAc,
              dailyWh: l.watts * l.hours,
            }))}
            regionLabel={selectedRegion?.label ?? "Your region"}
            sunHours={sizingResult.sunHours}
            voltage={voltage}
            seasonName={seasonName}
            systemType={systemType}
          />
        </div>

        <div className={`transition-all duration-700 ${showContent ? "metric-reveal metric-reveal-delay-2" : "opacity-0"}`}>
          <WizardComponentRecommendations
            sizingResult={sizingResult}
            voltage={voltage}
            systemType={systemType}
            selectedLoads={selectedLoads}
            hasInverter={activeLoads.some((l) => l.isAc)}
            maxSingleLoadWatts={canonicalPeakW}
            totalAcWatts={activeLoads.filter((l) => l.isAc).reduce((sum, l) => sum + l.watts, 0)}
            regionId={selectedRegion?.id ?? "au"}
          />
        </div>

        <div
          className={`rounded-2xl p-4 mb-5 transition-all duration-700 ${showContent ? "metric-reveal metric-reveal-delay-2" : "opacity-0"}`}
          style={{
            background: cm("var(--color-build)", 5),
            border: `1px solid ${cm("var(--color-build)", 15)}`,
          }}
        >
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: cm("var(--color-build)", 12) }}>
              <i className="ri-flashlight-line text-sm" style={{ color: "var(--color-build)" }} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full" style={{ background: "var(--color-build)", color: "#fff" }}>Smart Estimate</span>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full" style={{ background: cm("var(--color-learn)", 12), color: "var(--color-learn)" }}>Seasonal Intelligence</span>
              </div>
              <p className="text-xs font-bold mb-1" style={{ color: "var(--color-ink)" }}>
                This is a smart estimate based on thousands of real rigs
              </p>
              <p className="text-[11px] leading-relaxed mb-2" style={{ color: "var(--color-ink-muted)" }}>
                We&apos;ve pre-adjusted for your season, region, and rig type — using real duty cycles and {intel.dataConfidence === 'high' ? 'measured solar data' : intel.dataConfidence === 'medium' ? 'ERA5 climate data' : 'ERA5 climate data'}, not textbook numbers.
              </p>
            </div>
          </div>
        </div>

        <div
          className={`rounded-2xl p-4 mb-5 transition-all duration-700 ${showContent ? "metric-reveal metric-reveal-delay-3" : "opacity-0"}`}
          style={{
            background: "var(--color-card)",
            border: "1px solid var(--color-border)",
          }}
        >
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: cm("var(--color-learn)", 10) }}>
              <i className="ri-database-2-line text-sm" style={{ color: "var(--color-learn)" }} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold mb-1" style={{ color: "var(--color-ink)" }}>
                Your rig profile powers 12 tools
              </p>
              <p className="text-[11px] leading-relaxed mb-2" style={{ color: "var(--color-ink-muted)" }}>
                Trip planning, maintenance reminders, solar forecasting, community comparisons, cable sizing, and more — all calibrated to your exact setup. The more detail you add, the smarter every tool becomes.
              </p>
              <div className="flex items-center gap-1.5 flex-wrap">
                {["Solar Forecast", "Component Picker", "Trip Planner", "Maintenance", "Community Compare", "Watt AI"].map((tool) => (
                  <span
                    key={tool}
                    className="text-[9px] font-bold px-2 py-0.5 rounded-full"
                    style={{ background: cm("var(--color-learn)", 8), color: "var(--color-learn)" }}
                  >
                    {tool}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        <WizardResultNextSteps
          showContent={showContent}
          mode={mode}
          isGuest={isGuest}
          currentSetup={currentSetup}
          sizingResult={sizingResult}
          displaySolarW={displaySolarW}
          days={days}
        />
      </LoggedInOnly>

      <GuestOnly isGuest={isGuest}>
        <WizardResultGuestTeaser
          showContent={showContent}
          sizingResult={sizingResult}
          displaySolarW={displaySolarW}
        />
      </GuestOnly>

      <WizardResultActions
        showContent={showContent}
        isGuest={isGuest}
        onGoToSignup={onGoToSignup}
        onGoToDashboard={onGoToDashboard}
        sizingResult={sizingResult}
        displaySolarW={displaySolarW}
        selectedRegion={selectedRegion}
        rigLabel={rigLabel}
        seasonName={seasonName}
        rigName={rigName}
      />

      <LoggedInOnly isGuest={isGuest}>
        <WizardResultProfileNudge showContent={showContent} />
      </LoggedInOnly>
    </div>
  );
}