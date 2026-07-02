/**
 * QuickActionDock — Mobile-only floating action bar
 * Desktop: HIDDEN entirely (sidebar nav handles it)
 * Mobile: fixed bottom bar with Watt · Loads · Check In · Plan Trip
 */

import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useWatt } from "@/contexts/WattContext";
import { useAuth } from "@/contexts/AuthContext";
import SocCheckInModal from "@/components/feature/SocCheckInModal";
import type { RigBriefingState } from "@/hooks/useRigBriefing";

interface Props {
  briefing: RigBriefingState;
}

export default function QuickActionDock({ briefing }: Props) {
  const navigate = useNavigate();
  const { openWatt } = useWatt();
  const { user } = useAuth();
  const [checkInOpen, setCheckInOpen] = useState(false);

  const { rig, latestSoc } = briefing;

  const actions = [
    {
      id: "watt",
      icon: "ri-robot-2-line",
      label: "Ask Watt",
      primary: true,
      onClick: () => openWatt(),
    },
    {
      id: "loads",
      icon: "ri-plug-2-line",
      label: "Loads",
      primary: false,
      onClick: () => navigate("/rigs"),
    },
    {
      id: "checkin",
      icon: "ri-battery-2-charge-line",
      label: "Check In",
      primary: false,
      onClick: () => {
        if (!user || !rig) { navigate("/rigs"); return; }
        setCheckInOpen(true);
      },
    },
    {
      id: "trip",
      icon: "ri-road-map-line",
      label: "Plan Trip",
      primary: false,
      onClick: () => navigate("/trip-planner"),
    },
  ];

  return (
    <>
      {/* Mobile-only: fixed bottom bar (above the nav bar). Completely hidden on desktop. */}
      <div
        className="md:hidden fixed left-0 right-0 z-50 flex items-center justify-around px-4 py-2"
        style={{
          bottom: "calc(60px + env(safe-area-inset-bottom, 0px))",
          background: "var(--color-card)",
          backdropFilter: "blur(20px)",
          borderTop: "1px solid var(--color-border-light)",
        }}
      >
        {actions.map((action) => (
          <button
            key={action.id}
            onClick={action.onClick}
            className="flex flex-col items-center gap-1 px-3 py-1.5 rounded-xl cursor-pointer transition-all"
            style={action.primary ? {
              background: "color-mix(in srgb, var(--color-primary) 12%, transparent)",
              color: "var(--color-primary)",
            } : {
              color: "var(--color-ink-muted)",
            }}
          >
            <i className={`${action.icon} text-base`} />
            <span className="text-[9px] font-bold whitespace-nowrap">{action.label}</span>
          </button>
        ))}
      </div>

      {/* SOC Check-In Modal */}
      <SocCheckInModal
        rigId={rig?.id ?? null}
        currentSoc={latestSoc}
        open={checkInOpen}
        onClose={() => setCheckInOpen(false)}
        onSaved={() => {
          window.dispatchEvent(new CustomEvent("offgrid:soc-checkin-saved"));
        }}
      />
    </>
  );
}