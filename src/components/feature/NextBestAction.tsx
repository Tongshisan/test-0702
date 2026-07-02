import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import type { OffGridSystem } from "@/lib/systemData";
import { systemHasBattery, systemHasSolar } from "@/lib/componentsBridge";

interface NextBestActionProps {
  system: OffGridSystem | null;
  buildProgress: number;
  healthScore: number | null;
  hasTripSoon: boolean;
  daysUntilTrip: number | null;
}

export default function NextBestAction({ system, buildProgress, healthScore, hasTripSoon, daysUntilTrip }: NextBestActionProps) {
  const navigate = useNavigate();

  const action = useMemo(() => {
    // Priority 1: Health crisis
    if (healthScore !== null && healthScore < 50) {
      return {
        type: "urgent" as const,
        icon: "ri-heart-pulse-line",
        color: "var(--color-danger)",
        title: "System needs attention",
        subtitle: `Health score: ${healthScore}%`,
        description: "Something's not right. Run a diagnostic to find the issue.",
        action: "Run diagnostic",
        path: "/rigs",
      };
    }

    // Priority 2: Trip imminent
    if (hasTripSoon && daysUntilTrip !== null && daysUntilTrip <= 3) {
      return {
        type: "trip" as const,
        icon: "ri-road-map-line",
        color: "var(--color-primary)",
        title: daysUntilTrip === 0 ? "Trip starts today!" : `${daysUntilTrip} day${daysUntilTrip > 1 ? "s" : ""} to go`,
        subtitle: "Pre-trip checklist",
        description: "Your system looks ready. Run a final pre-trip check before you leave.",
        action: "Pre-trip check",
        path: "/trip-mode",
      };
    }

    // Priority 3: No loads entered
    if (system && !systemHasBattery(system) && !systemHasSolar(system)) {
      return {
        type: "build" as const,
        icon: "ri-plug-2-line",
        color: "var(--color-primary)",
        title: "Start with your loads",
        subtitle: "Foundation step",
        description: "Every component sizes from your loads. Add your appliances first.",
        action: "Add loads",
        path: "/rigs",
      };
    }

    // Priority 4: No components sized
    if (system && !systemHasBattery(system)) {
      return {
        type: "build" as const,
        icon: "ri-cpu-line",
        color: "var(--color-learn)",
        title: "Size your battery",
        subtitle: "Core component",
        description: "Your loads are set. Now size the battery that powers everything.",
        action: "Size battery",
        path: "/rigs",
      };
    }

    // Priority 5: Build in progress
    if (buildProgress > 0 && buildProgress < 100) {
      return {
        type: "build" as const,
        icon: "ri-hammer-line",
        color: "var(--color-primary)",
        title: `${buildProgress}% complete`,
        subtitle: "Keep building",
        description: buildProgress < 50
          ? "Foundation phase — loads and location are set. Next: core components."
          : "Integration phase — wiring, monitoring, and safety checks.",
        action: "Continue build",
        path: "/rigs",
      };
    }

    // Priority 6: Living user, everything good
    return {
      type: "living" as const,
      icon: "ri-sun-line",
      color: "var(--color-primary)",
      title: "All systems green",
      subtitle: system?.name ?? "Your build",
      description: "Your system is running smoothly. Plan your next adventure or explore the community.",
      action: "Plan a trip",
      path: "/trip-planner",
    };
  }, [system, buildProgress, healthScore, hasTripSoon, daysUntilTrip]);

  const typeGradients: Record<string, string> = {
    urgent: `linear-gradient(135deg, color-mix(in srgb, var(--color-danger) 6%, var(--color-card)) 0%, var(--color-card) 50%, color-mix(in srgb, var(--color-danger) 6%, var(--color-card)) 100%)`,
    trip: `linear-gradient(135deg, color-mix(in srgb, var(--color-accent) 6%, var(--color-card)) 0%, var(--color-card) 50%, color-mix(in srgb, var(--color-accent) 6%, var(--color-card)) 100%)`,
    build: `linear-gradient(135deg, color-mix(in srgb, var(--color-success) 6%, var(--color-card)) 0%, var(--color-card) 50%, color-mix(in srgb, var(--color-success) 6%, var(--color-card)) 100%)`,
    living: `linear-gradient(135deg, color-mix(in srgb, var(--color-success) 6%, var(--color-card)) 0%, var(--color-card) 50%, color-mix(in srgb, var(--color-success) 6%, var(--color-card)) 100%)`,
  };

  return (
    <div
      className="rounded-2xl border overflow-hidden"
      style={{
        background: typeGradients[action.type],
        borderColor: `color-mix(in srgb, ${action.color} 20%, transparent)`,
      }}
    >
      <div className="p-5">
        <div className="flex items-start gap-4">
          <div
            className="w-12 h-12 flex items-center justify-center rounded-2xl flex-shrink-0"
            style={{ background: `color-mix(in srgb, ${action.color} 10%, transparent)` }}
          >
            <i className={`${action.icon} text-xl`} style={{ color: action.color }} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <span
                className="text-[10px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full"
                style={{ background: `color-mix(in srgb, ${action.color} 10%, transparent)`, color: action.color }}
              >
                {action.type === "urgent" ? "Needs attention" :
                 action.type === "trip" ? "Trip soon" :
                 action.type === "build" ? "Next step" : "All good"}
              </span>
              <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{action.subtitle}</span>
            </div>
            <h3 className="text-base font-extrabold mb-1" style={{ color: "var(--color-ink)" }}>{action.title}</h3>
            <p className="text-xs leading-relaxed mb-3" style={{ color: "var(--color-ink-muted)" }}>{action.description}</p>
            <button
              onClick={() => navigate(action.path)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap"
              style={{ background: action.color, color: "var(--color-card)" }}
            >
              <i className="ri-arrow-right-line text-[10px]" />
              {action.action}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}