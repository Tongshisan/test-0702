import { useNavigate } from "react-router-dom";

interface Props {
  onReplayTour: () => void;
  onSuggest: () => void;
  onSubmitRequest: () => void;
}

interface ActionItem {
  icon: string;
  label: string;
  color: string;
  onClick?: () => void;
  to?: string;
  highlight?: boolean;
}

export default function ProfileQuickActions({
  onReplayTour,
  onSuggest,
  onSubmitRequest,
}: Props) {
  const navigate = useNavigate();

  const actions: ActionItem[] = [
    {
      icon: "ri-route-line",
      label: "Plan a Trip",
      color: "#f97316",
      to: "/trip-planner",
      highlight: true,
    },
    {
      icon: "ri-tools-line",
      label: "My Rigs",
      color: "#22c55e",
      to: "/rigs",
    },
    {
      icon: "ri-lightbulb-line",
      label: "Suggest Feature",
      color: "#e8a020",
      onClick: onSuggest,
    },
    {
      icon: "ri-inbox-line",
      label: "Submit Request",
      color: "#38bdf8",
      onClick: onSubmitRequest,
    },
    {
      icon: "ri-compass-3-line",
      label: "Replay Tour",
      color: "#6b7c6e",
      onClick: onReplayTour,
    },
    {
      icon: "ri-road-map-line",
      label: "Roadmap",
      color: "#38bdf8",
      to: "/roadmap",
    },
    {
      icon: "ri-history-line",
      label: "Changelog",
      color: "var(--color-learn)",
      to: "/changelog",
    },
    {
      icon: "ri-vip-crown-line",
      label: "View Pricing",
      color: "#e8a020",
      to: "/pricing",
    },
  ];

  return (
    <div className="rounded-2xl border p-5" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
      <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: "var(--color-ink-faint)" }}>
        Quick Actions
      </p>
      <div className="flex flex-wrap gap-2">
        {actions.map((item) => (
          <button
            key={item.label}
            onClick={() => {
              if (item.onClick) item.onClick();
              else if (item.to) navigate(item.to);
            }}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold transition-all cursor-pointer whitespace-nowrap"
            style={item.highlight
              ? {
                  background: `${item.color}10`,
                  borderColor: `${item.color}30`,
                  color: item.color,
                }
              : {
                  background: "var(--color-surface)",
                  borderColor: "var(--color-border)",
                  color: "var(--color-ink-muted)",
                }
            }
          >
            <i className={`${item.icon} text-xs`} style={{ color: item.color }} />
            {item.label}
          </button>
        ))}
      </div>
    </div>
  );
}