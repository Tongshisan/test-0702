/**
 * DiscoverSection — Personalized feature discovery below the dashboard
 * Shows cards for features the user hasn't tried yet.
 */

import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useUserStage } from "@/hooks/useUserStage";
import type { RigBriefingState } from "@/hooks/useRigBriefing";

interface DiscoverCard {
  id: string;
  icon: string;
  color: string;
  title: string;
  description: string;
  cta: string;
  path: string;
}

interface Props {
  briefing: RigBriefingState;
}

export default function DiscoverSection({ briefing }: Props) {
  const navigate = useNavigate();
  const stageData = useUserStage();

  const {
    loadsCount, panelWatts, batteryAh, isMonitoringConnected,
    upcomingTrips, locationProfile,
  } = briefing;

  const cards = useMemo(() => {
    const all: DiscoverCard[] = [];

    if (loadsCount === 0) {
      all.push({
        id: "add-loads",
        icon: "ri-plug-2-line",
        color: "#f97316",
        title: "Add your first load",
        description: "Tell us what you want to power — fridge, lights, laptop. Everything sizes from here.",
        cta: "Add loads",
        path: "/rigs",
      });
    }

    if (!locationProfile) {
      all.push({
        id: "add-location",
        icon: "ri-map-pin-add-line",
        color: "#38bdf8",
        title: "Set your location",
        description: "Get accurate solar forecasts and campsite recommendations for your area.",
        cta: "Set location",
        path: "/rigs",
      });
    }

    if (!isMonitoringConnected) {
      all.push({
        id: "connect-monitoring",
        icon: "ri-wifi-line",
        color: "#22c55e",
        title: "Connect live monitoring",
        description: "Pull real-time SOC, solar yield, and charge state from Victron or Renogy.",
        cta: "Connect",
        path: "/monitoring-connect",
      });
    }

    if (upcomingTrips.length === 0) {
      all.push({
        id: "plan-trip",
        icon: "ri-road-map-line",
        color: "#a78bfa",
        title: "Plan your next adventure",
        description: "AI Trip Builder plans your route around your solar system and battery capacity.",
        cta: "Plan a trip",
        path: "/trip-planner",
      });
    }

    if (stageData.totalTrips === 0) {
      all.push({
        id: "trip-mode",
        icon: "ri-route-line",
        color: "#f97316",
        title: "Try Trip Mode",
        description: "Check if your battery will last before you leave — enter a destination and see.",
        cta: "Try Trip Mode",
        path: "/trip-mode",
      });
    }

    if (stageData.communityPosts === 0) {
      all.push({
        id: "community",
        icon: "ri-group-line",
        color: "#a78bfa",
        title: "Join the community",
        description: "Ask questions, share your rig, and connect with 10,000+ off-grid members.",
        cta: "Explore community",
        path: "/community-hub",
      });
    }

    if (stageData.learnModulesCompleted === 0) {
      all.push({
        id: "learn",
        icon: "ri-book-open-line",
        color: "#22c55e",
        title: "Start learning",
        description: "Electrical 101, battery chemistry, solar sizing — everything you need to build confidently.",
        cta: "Start learning",
        path: "/learn-hub",
      });
    }

    // Always show wire guide as a discovery
    all.push({
      id: "wire-guide",
      icon: "ri-git-branch-line",
      color: "#38bdf8",
      title: "Interactive Wire Guide",
      description: "Step-by-step wiring checklist with regulation-aware cable sizing for your exact setup.",
      cta: "Open Wire Guide",
      path: "/installation",
    });

    return all.slice(0, 4);
  }, [loadsCount, locationProfile, isMonitoringConnected, upcomingTrips, stageData]);

  if (cards.length === 0) return null;

  return (
    <div className="mt-6">
      {/* Section header */}
      <div className="flex items-center justify-between mb-4">
        <div>
          <p className="text-sm font-extrabold text-gray-900">Discover</p>
          <p className="text-[10px]" style={{ color: "#9aab9d" }}>
            Personalized for you
          </p>
        </div>
      </div>

      {/* Cards grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {cards.map((card) => (
          <button
            key={card.id}
            onClick={() => navigate(card.path)}
            className="flex flex-col gap-3 p-4 rounded-2xl text-left cursor-pointer transition-all"
            style={{
              background: "rgba(255,255,255,0.04)",
              border: "1px solid rgba(255,255,255,0.07)",
            }}
            onMouseEnter={(e) => {
              (e.currentTarget as HTMLElement).style.background = `${card.color}08`;
              (e.currentTarget as HTMLElement).style.borderColor = `${card.color}25`;
              (e.currentTarget as HTMLElement).style.transform = "translateY(-2px)";
            }}
            onMouseLeave={(e) => {
              (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.04)";
              (e.currentTarget as HTMLElement).style.borderColor = "rgba(255,255,255,0.07)";
              (e.currentTarget as HTMLElement).style.transform = "translateY(0)";
            }}
          >
            <div
              className="w-9 h-9 flex items-center justify-center rounded-xl"
              style={{ background: `${card.color}15` }}
            >
              <i className={`${card.icon} text-base`} style={{ color: card.color }} />
            </div>
            <div className="flex-1">
              <p className="text-xs font-extrabold text-gray-900">{card.title}</p>
              <p className="text-[10px] mt-1 leading-relaxed" style={{ color: "color-mix(in srgb, #000 45%, transparent)" }}>
                {card.description}
              </p>
            </div>
            <div
              className="flex items-center gap-1.5 text-[10px] font-bold"
              style={{ color: card.color }}
            >
              {card.cta}
              <i className="ri-arrow-right-line text-[9px]" />
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}