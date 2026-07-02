/**
 * GuestBuildGallery — Region-aware build selection for non-logged-in users
 *
 * PHASE A: Entrance animations, hover states, health pulse, count-up stats, season auto-detect
 * PHASE B: Personality quiz, simulated activity, builder ghost, taste match, upgrade stories
 * PHASE C: Weather mirror, express build, sign-up as invitation
 *
 * Shows a featured build + grid of other builds from the detected region.
 * Each build card shows: builder name, vehicle, location, key specs, health score.
 * Clicking "Explore" opens the GuestExplorer with that build in BUILT state.
 */

import { useState, useMemo, useCallback, useEffect } from "react";
import {
  getBuildsForRegion,
  getFeaturedBuild,
  getRegionLabel,
  getRegionFlag,
  detectGuestRegion,
  type GuestBuild,
} from "@/mocks/guestBuilds";
import { SYSTEM_TYPE_META } from "@/lib/systemData";
import { getCurrentSeason, getWeatherMirrorTagline } from "@/lib/seasonDetect";
import { getSimulatedActivity, getBuilderGhostStage } from "@/lib/simulatedActivity";
import { PERSONALITY_QUESTIONS, getPersonalityResult, type PersonalityResult } from "@/mocks/guestBuilds/personalityQuiz";
import { getUpgradeStory } from "@/mocks/guestBuilds/upgradeStories";
import { useCountUp } from "@/hooks/useCountUp";

interface GuestBuildGalleryProps {
  onExploreBuild: (build: GuestBuild) => void;
  onStartOwnBuild: () => void;
  onCompareBuilds?: () => void;
}

const REGION_OPTIONS = [
  { code: "AU", label: "Australia", flag: "🇦🇺" },
  { code: "UK", label: "United Kingdom", flag: "🇬🇧" },
  { code: "US", label: "United States", flag: "🇺🇸" },
  { code: "EU", label: "Europe", flag: "🇪🇺" },
  { code: "ZA", label: "South Africa", flag: "🇿🇦" },
];

/** Animated counter component */
function AnimatedCounter({ target, duration = 1200, suffix = "" }: { target: number; duration?: number; suffix?: string }) {
  const value = useCountUp(target, duration);
  return <span>{value}{suffix}</span>;
}

/** Activity indicator dot */
function ActivityIndicator({ buildId }: { buildId: string }) {
  const activity = useMemo(() => getSimulatedActivity(buildId), [buildId]);
  if (activity.viewersNow === 0) return null;
  return (
    <div className="flex items-center gap-1">
      <div className="w-1.5 h-1.5 rounded-full bg-[var(--color-success)] activity-dot" />
      <span className="text-[9px] font-semibold" style={{ color: "var(--color-success)" }}>
        {activity.viewersNow} exploring now
      </span>
    </div>
  );
}

/** Builder ghost status */
function BuilderGhost({ buildId }: { buildId: string }) {
  const stage = useMemo(() => getBuilderGhostStage(buildId), [buildId]);
  const labels: Record<string, { text: string; color: string }> = {
    planning: { text: "Planning their build", color: "#a78bfa" },
    building: { text: "Currently building", color: "var(--color-warning)" },
    built: { text: "Living off-grid now", color: "var(--color-success)" },
    upgrading: { text: "Upgrading their system", color: "#e8a020" },
  };
  const meta = labels[stage];
  return (
    <div className="flex items-center gap-1.5">
      <div className="w-1.5 h-1.5 rounded-full" style={{ background: meta.color, animation: "activityDot 2s ease-in-out infinite" }} />
      <span className="text-[9px] font-semibold" style={{ color: meta.color }}>{meta.text}</span>
    </div>
  );
}

/** Personality badge */
function PersonalityBadge({ result }: { result: PersonalityResult | null }) {
  if (!result) return null;
  return (
    <div
      className="flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold"
      style={{ background: `${result.color}12`, color: result.color, border: `1px solid ${result.color}25` }}
    >
      <i className={`${result.icon} text-[8px]`} />
      {result.badgeText}
    </div>
  );
}

/** Upgrade story teaser */
function UpgradeStoryTeaser({ buildId }: { buildId: string }) {
  const story = useMemo(() => getUpgradeStory(buildId), [buildId]);
  if (!story) return null;
  return (
    <div className="mt-2 p-2 rounded-lg" style={{ background: "rgba(232,160,32,0.06)", border: "1px solid rgba(232,160,32,0.15)" }}>
      <p className="text-[9px] font-bold mb-0.5" style={{ color: "#e8a020" }}>
        <i className="ri-arrow-up-circle-line text-[8px] mr-1" />
        {story.monthsLater} months later: {story.title}
      </p>
      <p className="text-[9px] leading-snug" style={{ color: "var(--color-ink-muted)" }}>{story.description}</p>
    </div>
  );
}

function BuildCard({
  build,
  featured = false,
  onExplore,
  index = 0,
  personalityResult,
}: {
  build: GuestBuild;
  featured?: boolean;
  onExplore: () => void;
  index?: number;
  personalityResult: PersonalityResult | null;
}) {
  const meta = SYSTEM_TYPE_META[build.type];
  const dailyKwh = (build.dailyWh / 1000).toFixed(1);
  const batteryAh = build.components.battery
    ? `${build.components.battery.ah * build.components.battery.qty}Ah`
    : "No battery";
  const solarW = build.components.panels
    ? `${build.components.panels.watts * build.components.panels.qty}W`
    : "No solar";

  // Weather mirror tagline
  const season = getCurrentSeason(build.location.lat);
  const weatherTagline = getWeatherMirrorTagline(
    build.builderTagline,
    season,
    build.location.locationName,
    build.location.avgSunHours,
  );

  // Stagger delay class
  const staggerClass = index > 0 ? `gallery-card-enter-stagger-${Math.min(index, 6)}` : "";

  if (featured) {
    return (
      <div
        className={`rounded-2xl border overflow-hidden transition-all cursor-pointer card-hover-lift gallery-card-enter ${staggerClass}`}
        style={{ background: "#ffffff", borderColor: "#e8e3da" }}
        onClick={onExplore}
      >
        {/* Image area */}
        <div className="relative h-48 overflow-hidden">
          <img
            src={`https://readdy.ai/api/search-image?query=off-grid%20solar%20$%7Bbuild.type%7D%20outdoor%20adventure%20scenic%20landscape&width=800&height=400&seq=${build.id}&orientation=landscape`}
            alt={`${build.builderName}'s ${meta.label}`}
            className="w-full h-full object-cover"
            loading="eager"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-black/10 to-transparent" />
          {/* Featured badge */}
          <div className="absolute top-3 left-3 flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold text-white"
            style={{ background: "rgba(249,115,22,0.9)" }}
          >
            <i className="ri-star-line text-[9px]" />
            {build.featuredReason}
          </div>
          {/* Activity indicator */}
          <div className="absolute top-3 right-3">
            <ActivityIndicator buildId={build.id} />
          </div>
          {/* Builder info overlay */}
          <div className="absolute bottom-3 left-3 right-3">
            <div className="flex items-center gap-2 mb-1">
              <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-white"
                style={{ background: meta.color }}
              >
                {build.builderName[0]}
              </div>
              <div>
                <p className="text-sm font-bold text-white">{build.builderName}&apos;s {meta.label.split(" / ")[0]}</p>
                <p className="text-[10px] text-white/80">{weatherTagline}</p>
              </div>
            </div>
            <div className="flex items-center gap-2 mt-1">
              <BuilderGhost buildId={build.id} />
              {personalityResult && <PersonalityBadge result={personalityResult} />}
            </div>
          </div>
        </div>

        {/* Specs row */}
        <div className="px-4 py-3 border-b" style={{ borderColor: "#f0ece4" }}>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1.5">
              <i className="ri-battery-line text-xs" style={{ color: "var(--color-success)" }} />
              <span className="text-xs font-semibold" style={{ color: "var(--color-ink)" }}>{batteryAh}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <i className="ri-sun-line text-xs" style={{ color: "#e8a020" }} />
              <span className="text-xs font-semibold" style={{ color: "var(--color-ink)" }}>{solarW}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <i className="ri-flashlight-line text-xs" style={{ color: "var(--color-warning)" }} />
              <span className="text-xs font-semibold" style={{ color: "var(--color-ink)" }}>{dailyKwh}kWh/day</span>
            </div>
            <div className="flex items-center gap-1.5 ml-auto">
              <div
                className={`w-5 h-5 flex items-center justify-center rounded-full text-[9px] font-bold text-white ${build.healthScore >= 80 ? "health-pulse-green" : "health-pulse-orange"}`}
                style={{ background: build.healthColor }}
              >
                {build.healthGrade}
              </div>
              <span className="text-[10px] font-semibold" style={{ color: build.healthColor }}>
                <AnimatedCounter target={build.healthScore} duration={800} />/100
              </span>
            </div>
          </div>
        </div>

        {/* Location + CTA */}
        <div className="px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <i className="ri-map-pin-line text-xs" style={{ color: "#a0b0a4" }} />
            <span className="text-[11px]" style={{ color: "var(--color-ink-muted)" }}>{build.location.locationName}</span>
          </div>
          <button
            onClick={(e) => { e.stopPropagation(); onExplore(); }}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap transition-all hover:opacity-90"
            style={{ background: "var(--color-learn)" }}
          >
            <i className="ri-compass-3-line text-xs" />
            Explore This Rig
          </button>
        </div>
      </div>
    );
  }

  // Non-featured card (compact)
  return (
    <div
      className={`rounded-2xl border overflow-hidden transition-all cursor-pointer flex flex-col card-hover-lift gallery-card-enter ${staggerClass}`}
      style={{ background: "#ffffff", borderColor: "#e8e3da" }}
      onClick={onExplore}
    >
      <div className="relative h-32 overflow-hidden flex-shrink-0">
        <img
          src={`https://readdy.ai/api/search-image?query=off-grid%20solar%20$%7Bbuild.type%7D%20outdoor%20adventure%20scenic%20landscape&width=400&height=300&seq=${build.id}&orientation=landscape`}
          alt={`${build.builderName}'s ${meta.label}`}
          className="w-full h-full object-cover"
          loading="lazy"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent" />
        <div className="absolute bottom-2 left-2 right-2 flex items-center gap-2">
          <div className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold text-white"
            style={{ background: meta.color }}
          >
            {build.builderName[0]}
          </div>
          <p className="text-xs font-bold text-white truncate">{build.builderName}</p>
        </div>
        {/* Activity dot */}
        <div className="absolute top-2 right-2">
          <ActivityIndicator buildId={build.id} />
        </div>
      </div>
      <div className="p-3 flex-1 flex flex-col">
        <p className="text-xs font-bold mb-0.5" style={{ color: "var(--color-ink)" }}>{meta.label.split(" / ")[0]}</p>
        <p className="text-[10px] mb-2" style={{ color: "var(--color-ink-muted)" }}>{weatherTagline}</p>
        <div className="flex items-center gap-3 mb-2">
          <span className="text-[10px] font-semibold" style={{ color: "var(--color-success)" }}>{batteryAh}</span>
          <span className="text-[10px] font-semibold" style={{ color: "#e8a020" }}>{solarW}</span>
          <span className="text-[10px] font-semibold" style={{ color: "var(--color-warning)" }}>{dailyKwh}kWh</span>
        </div>
        <div className="flex items-center gap-1.5 mb-2">
          <BuilderGhost buildId={build.id} />
        </div>
        <UpgradeStoryTeaser buildId={build.id} />
        <div className="mt-auto flex items-center justify-between pt-2">
          <div className="flex items-center gap-1">
            <i className="ri-map-pin-line text-[9px]" style={{ color: "#a0b0a4" }} />
            <span className="text-[9px]" style={{ color: "#a0b0a4" }}>{build.location.locationName.split(",")[0]}</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-4 h-4 flex items-center justify-center rounded-full text-[8px] font-bold text-white"
              style={{ background: build.healthColor }}
            >
              {build.healthGrade}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Personality Quiz Modal */
function PersonalityQuiz({
  onComplete,
  onSkip,
}: {
  onComplete: (result: PersonalityResult) => void;
  onSkip: () => void;
}) {
  const [currentQ, setCurrentQ] = useState(0);
  const [answers, setAnswers] = useState<string[]>([]);
  const [showResult, setShowResult] = useState(false);

  const question = PERSONALITY_QUESTIONS[currentQ];
  const result = showResult ? getPersonalityResult(answers) : null;

  const handleAnswer = (optionId: string) => {
    const newAnswers = [...answers, optionId];
    setAnswers(newAnswers);
    if (currentQ < PERSONALITY_QUESTIONS.length - 1) {
      setCurrentQ(currentQ + 1);
    } else {
      setShowResult(true);
      onComplete(getPersonalityResult(newAnswers));
    }
  };

  if (showResult && result) {
    return (
      <div className="rounded-2xl border p-6 text-center fade-scale-in" style={{ background: "#ffffff", borderColor: "#e8e3da" }}>
        <div className="w-14 h-14 flex items-center justify-center rounded-2xl mx-auto mb-3" style={{ background: `${result.color}12`, border: `1px solid ${result.color}25` }}>
          <i className={`${result.icon} text-2xl`} style={{ color: result.color }} />
        </div>
        <h3 className="text-lg font-extrabold mb-1" style={{ color: "var(--color-ink)" }}>{result.label}</h3>
        <p className="text-xs mb-4" style={{ color: "var(--color-ink-muted)" }}>{result.description}</p>
        <div className="flex items-center justify-center gap-2 mb-4">
          <span className="text-[10px] font-bold px-2 py-1 rounded-full" style={{ background: `${result.color}12`, color: result.color, border: `1px solid ${result.color}25` }}>
            <i className={`${result.icon} text-[8px] mr-1`} />
            {result.badgeText}
          </span>
        </div>
        <button
          onClick={onSkip}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap"
          style={{ background: "var(--color-learn)" }}
        >
          <i className="ri-compass-3-line" />
          Explore Matching Builds
        </button>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border p-5 fade-scale-in" style={{ background: "#ffffff", borderColor: "#e8e3da" }}>
      <div className="flex items-center justify-between mb-4">
        <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: "#a0a89e" }}>
          Question {currentQ + 1} of {PERSONALITY_QUESTIONS.length}
        </p>
        <button onClick={onSkip} className="text-[10px] font-semibold cursor-pointer" style={{ color: "#a0b0a4" }}>
          Skip quiz
        </button>
      </div>
      <div className="h-1 rounded-full overflow-hidden mb-4" style={{ background: "#f0ece4" }}>
        <div className="h-full rounded-full transition-all duration-300" style={{ width: `${((currentQ + 1) / PERSONALITY_QUESTIONS.length) * 100}%`, background: "var(--color-learn)" }} />
      </div>
      <h3 className="text-sm font-extrabold mb-4" style={{ color: "var(--color-ink)" }}>{question.question}</h3>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {question.options.map((opt) => (
          <button
            key={opt.id}
            onClick={() => handleAnswer(opt.id)}
            className="flex items-start gap-2.5 p-3 rounded-xl border text-left cursor-pointer transition-all hover:border-opacity-50"
            style={{ background: "#faf8f4", borderColor: "#e8e3da" }}
          >
            <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-learn) 8%)" }}>
              <i className={`${opt.icon} text-sm`} style={{ color: "var(--color-learn)" }} />
            </div>
            <div>
              <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{opt.label}</p>
              <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>{opt.description}</p>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

/** Express Build Quick Modal */
function ExpressBuildModal({
  regionCode,
  onClose,
  onStartBuild,
}: {
  regionCode: string;
  onClose: () => void;
  onStartBuild: (type: string) => void;
}) {
  const [step, setStep] = useState(0);
  const [selectedType, setSelectedType] = useState("");

  const types = [
    { id: "van", label: "Van / Camper", icon: "ri-truck-line", desc: "Weekend trips or full-time van life" },
    { id: "cabin", label: "Cabin / Tiny Home", icon: "ri-home-smile-line", desc: "Off-grid home or weekend retreat" },
    { id: "marine", label: "Boat / Marine", icon: "ri-ship-line", desc: "Narrowboat, yacht, or sailboat" },
    { id: "shed", label: "Workshop / Shed", icon: "ri-store-2-line", desc: "Off-grid workspace or studio" },
    { id: "ute", label: "Ute / 4x4", icon: "ri-car-line", desc: "Touring canopy or overland rig" },
    { id: "rv", label: "RV / Caravan", icon: "ri-caravan-line", desc: "Motorhome or tow-behind caravan" },
  ];

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/40 backdrop-blur-sm px-4">
      <div className="w-full max-w-md rounded-2xl shadow-2xl overflow-hidden fade-scale-in" style={{ background: "#ffffff", border: "1px solid #e0dbd0" }}>
        <div className="px-5 py-4 border-b flex items-center justify-between" style={{ borderColor: "#f0ece4" }}>
          <div>
            <h3 className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>Quick Start Your Rig</h3>
            <p className="text-[10px]" style={{ color: "#a0a89e" }}>One question — instant dashboard</p>
          </div>
          <button onClick={onClose} className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer" style={{ color: "#a0a89e" }}>
            <i className="ri-close-line text-sm" />
          </button>
        </div>
        <div className="px-5 py-4">
          {step === 0 && (
            <div className="flex flex-col gap-2">
              <p className="text-xs font-bold mb-2" style={{ color: "var(--color-ink)" }}>What are you building?</p>
              {types.map((t) => (
                <button
                  key={t.id}
                  onClick={() => { setSelectedType(t.id); setStep(1); }}
                  className="flex items-center gap-3 p-3 rounded-xl border text-left cursor-pointer transition-all hover:border-opacity-50"
                  style={{ background: "#faf8f4", borderColor: "#e8e3da" }}
                >
                  <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-learn) 8%)" }}>
                    <i className={`${t.icon} text-lg`} style={{ color: "var(--color-learn)" }} />
                  </div>
                  <div>
                    <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{t.label}</p>
                    <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>{t.desc}</p>
                  </div>
                  <i className="ri-arrow-right-s-line ml-auto text-sm" style={{ color: "#a0b0a4" }} />
                </button>
              ))}
            </div>
          )}
          {step === 1 && (
            <div className="text-center py-4">
              <div className="w-12 h-12 flex items-center justify-center rounded-2xl mx-auto mb-3" style={{ background: "color-mix(in srgb, var(--color-learn) 8%)", border: "1px solid color-mix(in srgb, var(--color-learn) 15%)" }}>
                <i className="ri-magic-line text-xl" style={{ color: "var(--color-learn)" }} />
              </div>
              <h4 className="text-sm font-extrabold mb-1" style={{ color: "var(--color-ink)" }}>Creating your {types.find((t) => t.id === selectedType)?.label}...</h4>
              <p className="text-xs mb-4" style={{ color: "var(--color-ink-muted)" }}>We're setting up a starter system based on {getRegionLabel(regionCode)} defaults.</p>
              <div className="flex items-center gap-2 justify-center">
                <div className="w-2 h-2 rounded-full animate-bounce" style={{ background: "var(--color-learn)", animationDelay: "0ms" }} />
                <div className="w-2 h-2 rounded-full animate-bounce" style={{ background: "var(--color-learn)", animationDelay: "150ms" }} />
                <div className="w-2 h-2 rounded-full animate-bounce" style={{ background: "var(--color-learn)", animationDelay: "300ms" }} />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function GuestBuildGallery({ onExploreBuild, onStartOwnBuild, onCompareBuilds }: GuestBuildGalleryProps) {
  const [selectedRegion, setSelectedRegion] = useState<string>(detectGuestRegion());
  const [showRegionPicker, setShowRegionPicker] = useState(false);
  const [showQuiz, setShowQuiz] = useState(false);
  const [personalityResult, setPersonalityResult] = useState<PersonalityResult | null>(null);
  const [showExpressBuild, setShowExpressBuild] = useState(false);
  const [hasSeenQuiz, setHasSeenQuiz] = useState(false);
  const [entranceComplete, setEntranceComplete] = useState(false);

  // Track if user has seen the quiz
  useEffect(() => {
    try {
      const seen = localStorage.getItem("offgrid_quiz_seen") === "1";
      setHasSeenQuiz(seen);
    } catch { /* ignore */ }
  }, []);

  // Entrance animation completion
  useEffect(() => {
    const timer = setTimeout(() => setEntranceComplete(true), 1200);
    return () => clearTimeout(timer);
  }, []);

  const builds = useMemo(() => getBuildsForRegion(selectedRegion), [selectedRegion]);
  const featured = useMemo(() => getFeaturedBuild(selectedRegion), [selectedRegion]);
  const others = useMemo(() => builds.filter((b) => b.id !== featured.id), [builds, featured]);

  // Filter by personality if set
  const filteredBuilds = useMemo(() => {
    if (!personalityResult) return others;
    // Simple scoring: match primaryUse and health score
    const scored = others.map((b) => {
      let score = 0;
      if (b.primaryUse === "weekend" && personalityResult.badgeText === "Escapist") score += 3;
      if (b.primaryUse === "fulltime" && personalityResult.badgeText === "Nomad") score += 3;
      if (b.primaryUse === "work" && personalityResult.badgeText === "Maker") score += 3;
      if (b.healthScore >= 85) score += 1;
      return { build: b, score };
    });
    scored.sort((a, b) => b.score - a.score);
    return scored.map((s) => s.build);
  }, [others, personalityResult]);

  const handleExplore = useCallback((build: GuestBuild) => {
    onExploreBuild(build);
  }, [onExploreBuild]);

  const handleQuizComplete = useCallback((result: PersonalityResult) => {
    setPersonalityResult(result);
    try { localStorage.setItem("offgrid_quiz_seen", "1"); } catch { /* ignore */ }
  }, []);

  const handleQuizSkip = useCallback(() => {
    try { localStorage.setItem("offgrid_quiz_seen", "1"); } catch { /* ignore */ }
  }, []);

  const showPersonalityQuiz = () => setShowQuiz(true);

  const regionLabel = getRegionLabel(selectedRegion);
  const regionFlag = getRegionFlag(selectedRegion);

  // Social proof with animated counters
  const totalCapacity = Math.round(builds.reduce((s, b) => s + b.dailyWh, 0) / 1000);
  const avgHealth = Math.round(builds.reduce((s, b) => s + b.healthScore, 0) / builds.length);

  return (
    <div className="min-h-screen pb-24" style={{ background: "#f8f6f1" }}>
      {/* Header */}
      <div className="max-w-5xl mx-auto px-4 pt-8 pb-6">
        <div className="flex items-center gap-2 mb-2 gallery-card-enter">
          <span className="text-2xl">{regionFlag}</span>
          <h1 className="text-2xl font-black" style={{ color: "var(--color-ink)" }}>
            Rigs from {regionLabel}
          </h1>
        </div>
        <p className="text-sm mb-4 gallery-card-enter gallery-card-enter-stagger-1" style={{ color: "var(--color-ink-muted)" }}>
          Explore real rigs from members near you. Click any rig to see their full system — then make it yours.
        </p>

        {/* Personality quiz (if not seen) */}
        {!hasSeenQuiz && showQuiz && (
          <div className="mb-6">
            <PersonalityQuiz onComplete={handleQuizComplete} onSkip={handleQuizSkip} />
          </div>
        )}

        {/* Personality result banner */}
        {personalityResult && (
          <div className="mb-4 p-3 rounded-xl slide-in-right" style={{ background: `${personalityResult.color}08`, border: `1px solid ${personalityResult.color}20` }}>
            <div className="flex items-center gap-2">
              <i className={`${personalityResult.icon} text-sm`} style={{ color: personalityResult.color }} />
              <span className="text-xs font-bold" style={{ color: personalityResult.color }}>{personalityResult.label}</span>
              <span className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>— {personalityResult.description}</span>
              <button
                onClick={() => setPersonalityResult(null)}
                className="ml-auto text-[10px] font-semibold cursor-pointer"
                style={{ color: "#a0b0a4" }}
              >
                Clear filter
              </button>
            </div>
          </div>
        )}

        {/* Social proof strip with animated counters */}
        <div className="flex items-center gap-4 mb-4 p-3 rounded-xl gallery-card-enter gallery-card-enter-stagger-2" style={{ background: "#ffffff", border: "1px solid #e8e3da" }}>
          <div className="flex items-center gap-1.5">
            <div className="flex -space-x-2">
              {builds.slice(0, 4).map((b, i) => (
                <div key={b.id} className="w-6 h-6 rounded-full flex items-center justify-center text-[8px] font-bold text-white border-2 border-white"
                  style={{ background: SYSTEM_TYPE_META[b.type].color, zIndex: 4 - i }}
                >
                  {b.builderName[0]}
                </div>
              ))}
            </div>
            <span className="text-[10px] font-semibold" style={{ color: "var(--color-ink-muted)" }}>
              {builds.length}+ members in {regionLabel}
            </span>
          </div>
          <div className="w-px h-4" style={{ background: "#e8e3da" }} />
          <div className="flex items-center gap-1">
            <i className="ri-flashlight-line text-[10px]" style={{ color: "#e8a020" }} />
            <span className="text-[10px] font-semibold" style={{ color: "var(--color-ink-muted)" }}>
              {entranceComplete ? <AnimatedCounter target={totalCapacity} duration={1000} /> : 0}kWh total capacity
            </span>
          </div>
          <div className="w-px h-4" style={{ background: "#e8e3da" }} />
          <div className="flex items-center gap-1">
            <i className="ri-star-line text-[10px]" style={{ color: "var(--color-warning)" }} />
            <span className="text-[10px] font-semibold" style={{ color: "var(--color-ink-muted)" }}>
              Avg health: {entranceComplete ? <AnimatedCounter target={avgHealth} duration={1000} /> : 0}/100
            </span>
          </div>
        </div>

        {/* Region picker toggle + compare + express */}
        <div className="flex items-center gap-2 mb-6 flex-wrap gallery-card-enter gallery-card-enter-stagger-3">
          <button
            onClick={() => setShowRegionPicker(!showRegionPicker)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition-all"
            style={{ borderColor: "#e0dbd0", color: "#6b7c6e", background: "#ffffff" }}
          >
            <i className="ri-globe-line text-xs" />
            {showRegionPicker ? "Hide regions" : "Change region"}
          </button>
          {onCompareBuilds && (
            <button
              onClick={onCompareBuilds}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition-all"
              style={{ borderColor: "#e0dbd0", color: "#6b7c6e", background: "#ffffff" }}
            >
              <i className="ri-arrow-left-right-line text-xs" />
              Compare Rigs
            </button>
          )}
          <button
            onClick={() => setShowExpressBuild(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition-all"
            style={{ borderColor: "#e0dbd0", color: "#6b7c6e", background: "#ffffff" }}
          >
            <i className="ri-arrow-right-circle-line text-xs" />
            Quick Start
          </button>
          <span className="text-[10px]" style={{ color: "#a0b0a4" }}>
            Detected from your timezone
          </span>
        </div>

        {/* Region picker */}
        {showRegionPicker && (
          <div className="flex flex-wrap gap-2 mb-6 p-3 rounded-xl border fade-scale-in" style={{ background: "#ffffff", borderColor: "#e8e3da" }}>
            {REGION_OPTIONS.map((r) => (
              <button
                key={r.code}
                onClick={() => { setSelectedRegion(r.code); setShowRegionPicker(false); }}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border cursor-pointer transition-all whitespace-nowrap"
                style={selectedRegion === r.code
                  ? { background: "color-mix(in srgb, var(--color-learn) 8%, transparent)", borderColor: "color-mix(in srgb, var(--color-learn) 30%, transparent)", color: "var(--color-learn)" }
                  : { background: "#faf8f4", borderColor: "#e0dbd0", color: "#6b7c6e" }
                }
              >
                <span>{r.flag}</span>
                {r.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Featured build */}
      <div className="max-w-5xl mx-auto px-4 mb-6">
        <p className="text-[10px] font-bold uppercase tracking-widest mb-3" style={{ color: "#a0a89e" }}>
          Featured Rig
        </p>
        <BuildCard build={featured} featured onExplore={() => handleExplore(featured)} index={0} personalityResult={personalityResult} />
      </div>

      {/* Other builds grid */}
      <div className="max-w-5xl mx-auto px-4 mb-8">
        <p className="text-[10px] font-bold uppercase tracking-widest mb-3" style={{ color: "#a0a89e" }}>
          Also from {regionLabel}
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredBuilds.map((build, i) => (
            <BuildCard key={build.id} build={build} onExplore={() => handleExplore(build)} index={i + 1} personalityResult={personalityResult} />
          ))}
        </div>
      </div>

      {/* Start own build CTA */}
      <div className="max-w-5xl mx-auto px-4">
        <div className="rounded-2xl border p-6 text-center gallery-card-enter gallery-card-enter-stagger-6" style={{ background: "#ffffff", borderColor: "#e8e3da" }}>
          <div className="w-12 h-12 flex items-center justify-center rounded-2xl mx-auto mb-3"
            style={{ background: "color-mix(in srgb, var(--color-learn) 8%)", border: "1px solid color-mix(in srgb, var(--color-learn) 15%)" }}
          >
            <i className="ri-add-line text-xl" style={{ color: "var(--color-learn)" }} />
          </div>
          <h3 className="text-sm font-extrabold mb-1" style={{ color: "var(--color-ink)" }}>Start Your Own Rig</h3>
          <p className="text-xs mb-4 max-w-sm mx-auto" style={{ color: "var(--color-ink-muted)" }}>
            None of these quite match your setup? Start fresh and build your own system from scratch.
          </p>
          <div className="flex items-center gap-2 justify-center flex-wrap">
            <button
              onClick={onStartOwnBuild}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap transition-all hover:opacity-90"
              style={{ background: "var(--color-learn)" }}
            >
              <i className="ri-tools-line" />
              Start My Rig
            </button>
            <button
              onClick={() => setShowExpressBuild(true)}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-bold cursor-pointer whitespace-nowrap transition-all"
              style={{ background: "#faf8f4", border: "1px solid #e0dbd0", color: "#6b7c6e" }}
            >
              <i className="ri-arrow-right-circle-line" />
              Quick Start
            </button>
          </div>
        </div>
      </div>

      {/* Express build modal */}
      {showExpressBuild && (
        <ExpressBuildModal
          regionCode={selectedRegion}
          onClose={() => setShowExpressBuild(false)}
          onStartBuild={(type) => {
            setShowExpressBuild(false);
            onStartOwnBuild();
          }}
        />
      )}
    </div>
  );
}