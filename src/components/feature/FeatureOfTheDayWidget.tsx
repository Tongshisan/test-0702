import { useState, useEffect, useCallback, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";

export interface FeatureOfTheDay {
  id: string;
  name: string;
  tagline: string;
  description: string;
  icon: string;
  color: string;
  to: string;
  stats: { label: string; value: string; icon: string }[];
  discussionPrompt: string;
  categoryId: string;
  releaseDate: string;
}

const FEATURES: FeatureOfTheDay[] = [
  {
    id: "watt-architect",
    name: "Load Planner",
    tagline: "Load Calculator",
    description:
      "Build your daily energy budget from real appliance data. Add every device you plan to run — DC and AC — and get your total Wh/day, solar needs, and battery size automatically.",
    icon: "ri-plug-2-line",
    color: "#c8860a",
    to: "/rigs",
    stats: [
      { label: "Active users", value: "2,400+", icon: "ri-user-line" },
      { label: "Load profiles saved", value: "8,700+", icon: "ri-save-line" },
      { label: "Avg daily Wh", value: "1,240", icon: "ri-battery-line" },
    ],
    discussionPrompt:
      "What loads do you think are missing from Load Planner?",
    categoryId: "feature_discussion",
    releaseDate: "2025-01",
  },
  {
    id: "cable-checker",
    name: "Cable & Fuse Checker",
    tagline: "Safety First",
    description:
      "Calculate voltage drop, cable size, and fuse rating for every DC run in your system. The most common cause of electrical fires is undersized cable — this tool prevents that.",
    icon: "ri-git-branch-line",
    color: "#d97706",
    to: "/cable-checker",
    stats: [
      { label: "Calculations run", value: "12,000+", icon: "ri-calculator-line" },
      { label: "Issues caught", value: "3,400+", icon: "ri-shield-check-line" },
      { label: "Countries used", value: "23", icon: "ri-global-line" },
    ],
    discussionPrompt:
      "Have you found a cable run that the checker flagged? Share your story.",
    categoryId: "feature_discussion",
    releaseDate: "2025-02",
  },
  {
    id: "component-wizard",
    name: "Component Wizard",
    tagline: "Size Your System",
    description:
      "Answer a few questions and get a complete system recommendation — battery, solar, charge controller, inverter, and wiring — matched to your loads and travel style.",
    icon: "ri-stack-line",
    color: "#22c55e",
    to: "/component-wizard",
    stats: [
      { label: "Systems designed", value: "5,200+", icon: "ri-magic-line" },
      { label: "Avg accuracy", value: "94%", icon: "ri-crosshair-line" },
      { label: "Rig types", value: "8", icon: "ri-car-line" },
    ],
    discussionPrompt:
      "What would make the Component Wizard even better for your build?",
    categoryId: "feature_discussion",
    releaseDate: "2025-03",
  },
  {
    id: "trip-planner",
    name: "Trip Planner",
    tagline: "Plan Your Route",
    description:
      "Map your journey with campsite stops, power budget checks, and solar forecasts per location. Know if you'll make it to the next site with power to spare.",
    icon: "ri-route-line",
    color: "#0891b2",
    to: "/trip-planner",
    stats: [
      { label: "Trips planned", value: "1,800+", icon: "ri-map-pin-line" },
      { label: "Campsites added", value: "4,500+", icon: "ri-tent-line" },
      { label: "Avg distance", value: "1,240km", icon: "ri-road-map-line" },
    ],
    discussionPrompt:
      "What's your dream trip route? Where would you stop for power?",
    categoryId: "feature_discussion",
    releaseDate: "2025-04",
  },
  {
    id: "build-journal",
    name: "Rig Journal",
    tagline: "Document Your Rig",
    description:
      "Log every step of your rig with photos, notes, and component receipts. Create a permanent record that helps with warranty claims, resale, and future troubleshooting.",
    icon: "ri-book-open-line",
    color: "#8a6a2a",
    to: "/journal",
    stats: [
      { label: "Journals started", value: "980+", icon: "ri-book-line" },
      { label: "Photos uploaded", value: "24,000+", icon: "ri-image-line" },
      { label: "Entries logged", value: "15,000+", icon: "ri-file-list-line" },
    ],
    discussionPrompt:
      "What's the most important thing you documented in your build?",
    categoryId: "feature_discussion",
    releaseDate: "2025-05",
  },
  {
    id: "marketplace",
    name: "Marketplace",
    tagline: "Buy & Sell Gear",
    description:
      "Community marketplace for off-grid equipment. Buy, sell, and trade panels, batteries, charge controllers, and more — local pickup, no platform fees.",
    icon: "ri-shopping-bag-line",
    color: "#7a9e7e",
    to: "/marketplace",
    stats: [
      { label: "Active listings", value: "340+", icon: "ri-store-line" },
      { label: "Items sold", value: "890+", icon: "ri-check-line" },
      { label: "Avg sale price", value: "$285", icon: "ri-price-tag-3-line" },
    ],
    discussionPrompt:
      "What gear are you looking for? Or what are you selling?",
    categoryId: "feature_discussion",
    releaseDate: "2025-06",
  },
  {
    id: "campsite-finder",
    name: "Campsite Finder",
    tagline: "Find Your Spot",
    description:
      "Discover off-grid campsites with solar ratings, power compatibility scores, and community intel. Filter by shade, sun hours, and mobile signal strength.",
    icon: "ri-tent-line",
    color: "#f59e0b",
    to: "/campsites",
    stats: [
      { label: "Campsites listed", value: "2,100+", icon: "ri-map-pin-2-line" },
      { label: "Reviews added", value: "5,600+", icon: "ri-star-line" },
      { label: "Countries", value: "12", icon: "ri-global-line" },
    ],
    discussionPrompt:
      "What's the best off-grid campsite you've found? Share the coordinates!",
    categoryId: "feature_discussion",
    releaseDate: "2025-07",
  },
];

function getDayIndex(): number {
  const start = new Date("2025-01-01").getTime();
  const now = Date.now();
  const days = Math.floor((now - start) / (1000 * 60 * 60 * 24));
  return days % FEATURES.length;
}

interface Props {
  onStartDiscussion: (feature: FeatureOfTheDay) => void;
}

export default function FeatureOfTheDayWidget({ onStartDiscussion }: Props) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [dayIndex, setDayIndex] = useState(getDayIndex());
  const [isHovered, setIsHovered] = useState(false);

  const feature = useMemo(() => FEATURES[dayIndex], [dayIndex]);

  const nextFeature = useCallback(() => {
    setDayIndex((i) => (i + 1) % FEATURES.length);
  }, []);

  const prevFeature = useCallback(() => {
    setDayIndex((i) => (i - 1 + FEATURES.length) % FEATURES.length);
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      setDayIndex(getDayIndex());
    }, 60000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div
      className="rounded-2xl border overflow-hidden transition-all duration-300"
      style={{
        background: `linear-gradient(135deg, ${feature.color}08 0%, #fff 50%, ${feature.color}04 100%)`,
        borderColor: `${feature.color}25`,
        boxShadow: isHovered
          ? `0 8px 32px ${feature.color}12, 0 2px 8px ${feature.color}06`
          : "none",
        transform: isHovered ? "translateY(-1px)" : "translateY(0)",
      }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Top bar with badge and nav */}
      <div className="px-5 py-3 flex items-center justify-between border-b" style={{ borderColor: `${feature.color}15` }}>
        <div className="flex items-center gap-2">
          <span
            className="text-[9px] font-black uppercase tracking-widest px-2 py-1 rounded-full border"
            style={{
              background: `${feature.color}12`,
              borderColor: `${feature.color}25`,
              color: feature.color,
            }}
          >
            <i className="ri-flashlight-line mr-1 text-[8px]" />
            Feature of the Day
          </span>
          <span className="text-[10px]" style={{ color: "#a0b0a4" }}>
            {dayIndex + 1} / {FEATURES.length}
          </span>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={prevFeature}
            className="w-6 h-6 flex items-center justify-center rounded-lg cursor-pointer transition-colors"
            style={{ color: "#a0b0a4" }}
            onMouseEnter={(e) => {
              (e.currentTarget as HTMLElement).style.background = `${feature.color}12`;
              (e.currentTarget as HTMLElement).style.color = feature.color;
            }}
            onMouseLeave={(e) => {
              (e.currentTarget as HTMLElement).style.background = "transparent";
              (e.currentTarget as HTMLElement).style.color = "#a0b0a4";
            }}
            title="Previous feature"
          >
            <i className="ri-arrow-left-s-line text-xs" />
          </button>
          <button
            onClick={nextFeature}
            className="w-6 h-6 flex items-center justify-center rounded-lg cursor-pointer transition-colors"
            style={{ color: "#a0b0a4" }}
            onMouseEnter={(e) => {
              (e.currentTarget as HTMLElement).style.background = `${feature.color}12`;
              (e.currentTarget as HTMLElement).style.color = feature.color;
            }}
            onMouseLeave={(e) => {
              (e.currentTarget as HTMLElement).style.background = "transparent";
              (e.currentTarget as HTMLElement).style.color = "#a0b0a4";
            }}
            title="Next feature"
          >
            <i className="ri-arrow-right-s-line text-xs" />
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="px-5 py-4">
        <div className="flex items-start gap-4">
          <div
            className="w-12 h-12 flex items-center justify-center rounded-xl flex-shrink-0"
            style={{ background: `${feature.color}12`, border: `1px solid ${feature.color}20` }}
          >
            <i className={`${feature.icon} text-xl`} style={{ color: feature.color }} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <h3 className="text-sm font-bold" style={{ color: "#1c2b1e" }}>
                {feature.name}
              </h3>
              <span
                className="text-[9px] font-bold px-1.5 py-0.5 rounded-md"
                style={{ background: `${feature.color}10`, color: feature.color }}
              >
                {feature.tagline}
              </span>
            </div>
            <p className="text-xs leading-relaxed" style={{ color: "#6b7c6e" }}>
              {feature.description}
            </p>
          </div>
        </div>

        {/* Stats pills */}
        <div className="flex flex-wrap gap-2 mt-3">
          {feature.stats.map((stat) => (
            <div
              key={stat.label}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border"
              style={{
                background: `${feature.color}06`,
                borderColor: `${feature.color}15`,
              }}
            >
              <i className={`${stat.icon} text-[10px]`} style={{ color: feature.color }} />
              <span className="text-[10px] font-bold" style={{ color: "#1c2b1e" }}>
                {stat.value}
              </span>
              <span className="text-[9px]" style={{ color: "#9aab9d" }}>
                {stat.label}
              </span>
            </div>
          ))}
        </div>

        {/* CTAs */}
        <div className="flex items-center gap-2 mt-4 flex-wrap">
          <button
            onClick={() => onStartDiscussion(feature)}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap transition-opacity hover:opacity-90"
            style={{ background: feature.color }}
          >
            <i className="ri-chat-3-line text-[10px]" />
            Discuss This Feature
          </button>
          <button
            onClick={() => navigate(feature.to)}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold border cursor-pointer whitespace-nowrap transition-colors"
            style={{
              borderColor: `${feature.color}30`,
              color: feature.color,
              background: `${feature.color}08`,
            }}
          >
            <i className="ri-arrow-right-line text-[10px]" />
            Try It
          </button>
          {!user && (
            <span className="text-[10px] ml-auto" style={{ color: "#9aab9d" }}>
              Sign in to join the discussion
            </span>
          )}
        </div>

        {/* Dot indicators */}
        <div className="flex items-center justify-center gap-1 mt-3">
          {FEATURES.map((_, i) => (
            <button
              key={i}
              onClick={() => setDayIndex(i)}
              className="rounded-full cursor-pointer transition-all"
              style={{
                width: i === dayIndex ? 16 : 6,
                height: 6,
                background: i === dayIndex ? feature.color : `${feature.color}30`,
                borderRadius: 3,
              }}
              title={FEATURES[i].name}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

export { FEATURES, getDayIndex };
export type { FeatureOfTheDay };