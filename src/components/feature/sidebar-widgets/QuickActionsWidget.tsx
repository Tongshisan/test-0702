/**
 * QuickActionsWidget — Sidebar widget for primary action buttons.
 * Standard "Plan" / "Actions" / "Quick Links" widget across hub sidebars.
 */

import { useNavigate } from "react-router-dom";
import SidebarWidget from "./SidebarWidget";

interface QuickAction {
  label: string;
  icon: string;
  onClick?: () => void;
  to?: string;
  variant?: "primary" | "secondary" | "muted";
  color?: string;
}

interface QuickActionsWidgetProps {
  title?: string;
  icon?: string;
  actions: QuickAction[];
}

export default function QuickActionsWidget({ title = "Actions", icon, actions }: QuickActionsWidgetProps) {
  const navigate = useNavigate();

  return (
    <SidebarWidget title={title} icon={icon}>
      <div className="flex flex-col gap-1.5">
        {actions.map((a, i) => {
          const isPrimary = a.variant === "primary";
          const isMuted = a.variant === "muted";
          const color = a.color || "var(--color-primary)";

          return (
            <button
              key={i}
              onClick={() => {
                if (a.onClick) a.onClick();
                else if (a.to) navigate(a.to);
              }}
              className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer text-left w-full"
              style={
                isPrimary
                  ? {
                      background: color + "10",
                      color,
                      border: `1px solid ${color}20`,
                    }
                  : isMuted
                    ? {
                        background: "var(--color-surface-subtle)",
                        color: "var(--color-ink)",
                        border: "1px solid transparent",
                      }
                    : {
                        background: "var(--color-surface-subtle)",
                        color: "var(--color-ink)",
                        border: "1px solid var(--color-surface-border)",
                      }
              }
            >
              <i className={`${a.icon} text-xs`} style={isPrimary ? { color } : { color }} />
              {a.label}
            </button>
          );
        })}
      </div>
    </SidebarWidget>
  );
}