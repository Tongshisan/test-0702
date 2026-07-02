/**
 * NextBestAction — Dynamic "what should I do next?" card for Rig Hub Overview
 *
 * Reads the rig's state and tells the user EXACTLY what to do next.
 * No more blank canvas paralysis.
 */

import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { OffGridSystem, LocationProfile } from "@/lib/systemData";
import { loadAllLoadProfiles } from "@/pages/rig-hub/loads/data";

interface Props {
  system: OffGridSystem;
  locationProfile: LocationProfile | null;
  onLogDevice: (categoryId: string) => void;
}

interface Action {
  priority: number;
  type: "urgent" | "important" | "guiding" | "celebratory" | "casual";
  icon: string;
  color: string;
  title: string;
  description: string;
  primaryAction: { label: string; onClick: () => void };
  secondaryAction?: { label: string; onClick: () => void };
}

export default function NextBestAction({ system, locationProfile, onLogDevice }: Props) {
  const navigate = useNavigate();

  const action = useMemo((): Action => {
    const ec = system.existingComponents ?? { battery: null, inverter: null, panels: null, mppt: null, dcdc: null };
    const lp = loadAllLoadProfiles().find((p) => p.setupId === system.id);
    const hasLoads = !!lp && (
      lp.dcLoads.filter((l) => l.enabled).length > 0 ||
      lp.acLoads.filter((l) => l.enabled).length > 0
    );
    const hasBattery = !!ec.battery;
    const hasPanels = !!ec.panels;
    const hasMppt = !!ec.mppt;
    const hasInverter = !!ec.inverter;
    const hasLocation = !!locationProfile;
    const hasComponents = hasBattery || hasPanels || hasMppt || hasInverter;

    // Priority 1: Health crisis
    const { score: healthScore } = (() => {
      // Simple health calc
      let score = 100;
      if (!hasBattery) score -= 25;
      if (!hasPanels) score -= 25;
      if (!hasInverter) score -= 15;
      if (!hasMppt) score -= 10;
      if (!hasLocation) score -= 15;
      if (!hasLoads) score -= 10;
      return { score: Math.max(0, score) };
    })();

    if (healthScore < 40) {
      return {
        priority: 1,
        type: "urgent",
        icon: "ri-error-warning-line",
        color: "var(--color-danger)",
        title: "Your rig needs attention",
        description: `Health score at ${healthScore}%. Critical components missing. Let's get the basics in place.`,
        primaryAction: {
          label: "Add battery first",
          onClick: () => onLogDevice("power_storage"),
        },
        secondaryAction: {
          label: "Use Component Wizard",
          onClick: () => navigate(`/components?systemId=${system.id}`),
        },
      };
    }

    // Priority 2: No loads at all
    if (!hasLoads) {
      return {
        priority: 2,
        type: "guiding",
        icon: "ri-plug-2-line",
        color: "var(--color-warning)",
        title: "Start with your loads",
        description: "Every component sizes from what you're powering. Add your fridge, lights, and charging first — everything else follows.",
        primaryAction: {
          label: "Open Load Planner",
          onClick: () => navigate("/rigs"),
        },
        secondaryAction: {
          label: "Watch tutorial",
          onClick: () => navigate("/electrical-basics"),
        },
      };
    }

    // Priority 3: Loads added, no components
    if (hasLoads && !hasComponents) {
      return {
        priority: 3,
        type: "guiding",
        icon: "ri-cpu-line",
        color: "#6366f1",
        title: "Now let's size your system",
        description: "You've got your loads. Now let's find the right battery, solar panels, and charge controller for your needs.",
        primaryAction: {
          label: "Component Wizard",
          onClick: () => navigate(`/components?systemId=${system.id}`),
        },
        secondaryAction: {
          label: "Add battery manually",
          onClick: () => onLogDevice("power_storage"),
        },
      };
    }

    // Priority 4: Components added, no location
    if (hasComponents && !hasLocation) {
      return {
        priority: 4,
        type: "important",
        icon: "ri-map-pin-line",
        color: "#0891b2",
        title: "Add where you camp",
        description: "Without a location, we can't check if your solar covers your loads or plan trips. Add at least one camping location.",
        primaryAction: {
          label: "Add location",
          onClick: () => navigate(`/rigs/${system.id}?tab=location`),
        },
        secondaryAction: {
          label: "Why this matters",
          onClick: () => navigate("/electrical-basics"),
        },
      };
    }

    // Priority 5: Missing critical component
    if (hasBattery && hasPanels && !hasMppt) {
      return {
        priority: 5,
        type: "important",
        icon: "ri-cpu-line",
        color: "#eab308",
        title: "Add a charge controller",
        description: "You have panels and a battery, but no MPPT charge controller. This is the bridge between them — essential for safe charging.",
        primaryAction: {
          label: "Add MPPT",
          onClick: () => onLogDevice("solar_charging"),
        },
        secondaryAction: {
          label: "Size my MPPT",
          onClick: () => navigate("/mppt-sizer"),
        },
      };
    }

    if (hasBattery && !hasInverter && hasLoads) {
      const hasAcLoads = !!lp && lp.acLoads.filter((l) => l.enabled).length > 0;
      if (hasAcLoads) {
        return {
          priority: 5,
          type: "important",
          icon: "ri-flashlight-line",
          color: "#8b5cf6",
          title: "Add an inverter",
          description: "You have AC loads but no inverter. Your 240V/120V appliances need this to run from your battery.",
          primaryAction: {
            label: "Add inverter",
            onClick: () => onLogDevice("power_conversion"),
          },
          secondaryAction: {
            label: "Size my inverter",
            onClick: () => navigate("/inverter-sizer"),
          },
        };
      }
    }

    // Priority 6: Everything looks good, suggest trip planning
    if (hasComponents && hasLocation && hasLoads && healthScore >= 60) {
      return {
        priority: 6,
        type: "celebratory",
        icon: "ri-road-map-line",
        color: "var(--color-success)",
        title: "Your rig looks solid",
        description: `Health score at ${healthScore}%. Core components are in place. Ready to plan your first trip?`,
        primaryAction: {
          label: "Plan a trip",
          onClick: () => navigate("/trip-planner"),
        },
        secondaryAction: {
          label: "Check readiness",
          onClick: () => navigate(`/rigs/${system.id}?tab=readiness`),
        },
      };
    }

    // Default: casual nudge
    return {
      priority: 7,
      type: "casual",
      icon: "ri-leaf-line",
      color: "#1a5c3a",
      title: "Keep building",
      description: "Add more components, explore tools, or connect with the community. Your off-grid journey is just getting started.",
      primaryAction: {
        label: "Explore tools",
        onClick: () => navigate("/rigs"),
      },
      secondaryAction: {
        label: "Community builds",
        onClick: () => navigate("/community-rigs"),
      },
    };
  }, [system, locationProfile, navigate, onLogDevice]);

  const typeGradients: Record<string, string> = {
    urgent: "linear-gradient(135deg, #fef2f2 0%, #fff 50%, #fef2f2 100%)",
    important: "linear-gradient(135deg, #f0f9ff 0%, #fff 50%, #f0f9ff 100%)",
    guiding: "linear-gradient(135deg, #f7fee7 0%, #fff 50%, #f7fee7 100%)",
    celebratory: "linear-gradient(135deg, #f0fdf4 0%, #fff 50%, #f0fdf4 100%)",
    casual: "linear-gradient(135deg, #f0fdf4 0%, #fff 50%, #f0fdf4 100%)",
  };

  return (
    <div
      className="rounded-2xl border overflow-hidden"
      style={{
        background: typeGradients[action.type] ?? typeGradients.casual,
        borderColor: `${action.color}25`,
        boxShadow: `0 8px 40px ${action.color}08, 0 0 0 1px ${action.color}06`,
      }}
    >
      <div className="p-5 md:p-6">
        <div className="flex items-start gap-4">
          {/* Icon */}
          <div
            className="w-12 h-12 flex items-center justify-center rounded-xl flex-shrink-0"
            style={{ background: `${action.color}12` }}
          >
            <i className={`${action.icon} text-xl`} style={{ color: action.color }} />
          </div>

          <div className="flex-1 min-w-0">
            {/* Label */}
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <span
                className="text-[10px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full"
                style={{ background: `${action.color}10`, color: action.color }}
              >
                {action.type === "urgent" ? "Needs attention" :
                 action.type === "important" ? "Important" :
                 action.type === "guiding" ? "Getting started" :
                 action.type === "celebratory" ? "Ready to go" : "Next step"}
              </span>
            </div>

            {/* Title */}
            <h2 className="text-lg md:text-xl font-extrabold mb-2" style={{ color: "var(--color-ink)" }}>
              {action.title}
            </h2>

            {/* Description */}
            <p className="text-sm leading-relaxed mb-4 max-w-lg" style={{ color: "var(--color-ink-muted)" }}>
              {action.description}
            </p>

            {/* Actions */}
            <div className="flex flex-wrap items-center gap-3">
              <button
                onClick={action.primaryAction.onClick}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap transition-all"
                style={{ background: action.color }}
                onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.opacity = "0.88"; }}
                onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.opacity = "1"; }}
              >
                <i className="ri-arrow-right-line text-xs" />
                {action.primaryAction.label}
              </button>
              {action.secondaryAction && (
                <button
                  onClick={action.secondaryAction.onClick}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold cursor-pointer whitespace-nowrap transition-all"
                  style={{ color: "var(--color-ink-muted)", background: "var(--color-surface-subtle)" }}
                  onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "var(--color-ink)"; }}
                  onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = "var(--color-ink-muted)"; }}
                >
                  {action.secondaryAction.label}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}