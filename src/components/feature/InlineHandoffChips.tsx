import { useNavigate } from "react-router-dom";
import { executeAction } from "@/lib/wattActions";

interface HandoffAction {
  to: "learn" | "support" | "travel" | "community" | "watt";
  label: string;
  icon: string;
  context?: Record<string, unknown>;
}

interface Props {
  actions: HandoffAction[];
  title?: string;
}

export default function InlineHandoffChips({ actions, title = "Related" }: Props) {
  const navigate = useNavigate();

  const handleClick = async (action: HandoffAction) => {
    await executeAction(
      action.to === "watt" ? "navigate" : `${action.to === "learn" ? "view_learn_section" : action.to === "support" ? "create_support_ticket" : action.to === "travel" ? "check_trip_viability" : "create_community_post"}`,
      action.context ?? {},
      navigate
    );
  };

  return (
    <div className="flex flex-wrap gap-1.5">
      {actions.map((a, i) => (
        <button
          key={i}
          onClick={() => handleClick(a)}
          className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap transition-all"
          style={{
            background: "rgba(45,106,79,0.06)",
            color: "var(--color-learn)",
            border: "1px solid rgba(45,106,79,0.12)",
          }}
        >
          <i className={`${a.icon} text-[9px]`} />
          {a.label}
        </button>
      ))}
    </div>
  );
}