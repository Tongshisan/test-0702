import { useNavigate } from "react-router-dom";
import { executeAction } from "@/lib/wattActions";

interface SmartHandoffProps {
  from: "learn" | "support" | "travel" | "community" | "build";
  to: "learn" | "support" | "travel" | "community" | "watt";
  context?: Record<string, unknown>;
  label?: string;
  compact?: boolean;
}

const HANDOFF_CONFIG: Record<string, { icon: string; color: string; label: string; action: string }> = {
  "learn→support": { icon: "ri-customer-service-2-line", color: "var(--color-build)", label: "Get help with this topic", action: "create_support_ticket" },
  "learn→community": { icon: "ri-question-answer-line", color: "var(--color-connect)", label: "Ask community about this", action: "create_community_post" },
  "learn→travel": { icon: "ri-road-map-line", color: "var(--color-connect)", label: "Check solar at your destination", action: "check_trip_viability" },
  "support→learn": { icon: "ri-book-open-line", color: "var(--color-learn)", label: "Learn about this fault code", action: "view_learn_section" },
  "support→community": { icon: "ri-question-answer-line", color: "var(--color-connect)", label: "Has anyone else seen this?", action: "find_similar_questions" },
  "support→watt": { icon: "ri-robot-line", color: "var(--color-build)", label: "Ask Watt about this", action: "navigate" },
  "travel→learn": { icon: "ri-book-open-line", color: "var(--color-learn)", label: "Learn about solar at this latitude", action: "view_learn_section" },
  "travel→community": { icon: "ri-question-answer-line", color: "var(--color-connect)", label: "Ask community about camping here", action: "create_community_post" },
  "travel→support": { icon: "ri-customer-service-2-line", color: "var(--color-build)", label: "Get help with trip planning", action: "create_support_ticket" },
  "community→learn": { icon: "ri-book-open-line", color: "var(--color-learn)", label: "Read the guide on this topic", action: "view_learn_section" },
  "community→travel": { icon: "ri-road-map-line", color: "var(--color-connect)", label: "Check if your system will cope", action: "check_trip_viability" },
  "community→support": { icon: "ri-customer-service-2-line", color: "var(--color-build)", label: "Get expert help", action: "create_support_ticket" },
  "build→community": { icon: "ri-share-line", color: "var(--color-connect)", label: "Share this build", action: "share_build_to_community" },
  "build→support": { icon: "ri-customer-service-2-line", color: "var(--color-build)", label: "Get help with this component", action: "create_support_ticket" },
  "build→learn": { icon: "ri-book-open-line", color: "var(--color-learn)", label: "Learn about this topic", action: "view_learn_section" },
};

export default function SmartHandoff({ from, to, context, label, compact = false }: SmartHandoffProps) {
  const navigate = useNavigate();
  const key = `${from}→${to}`;
  const config = HANDOFF_CONFIG[key];
  if (!config) return null;

  const displayLabel = label || config.label;

  const handleClick = async () => {
    await executeAction(config.action, context ?? {}, navigate);
  };

  if (compact) {
    return (
      <button
        onClick={handleClick}
        className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all cursor-pointer whitespace-nowrap"
        style={{
          background: config.color + "10",
          color: config.color,
          border: `1px solid ${config.color}20`,
        }}
      >
        <i className={`${config.icon} text-[9px]`} />
        {displayLabel}
      </button>
    );
  }

  return (
    <button
      onClick={handleClick}
      className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer text-left w-full"
      style={{
        background: config.color + "08",
        color: config.color,
        border: `1px solid ${config.color}15`,
      }}
    >
      <div className="w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: config.color + "12" }}>
        <i className={`${config.icon} text-xs`} style={{ color: config.color }} />
      </div>
      <span className="flex-1">{displayLabel}</span>
      <i className="ri-arrow-right-s-line text-xs flex-shrink-0" />
    </button>
  );
}

/** Inline handoff strip for embedding in cards/sections */
export function HandoffStrip({ from, actions }: {
  from: SmartHandoffProps["from"];
  actions: Array<{ to: SmartHandoffProps["to"]; context?: Record<string, unknown>; label?: string }>;
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {actions.map((a, i) => (
        <SmartHandoff key={i} from={from} to={a.to} context={a.context} label={a.label} compact />
      ))}
    </div>
  );
}