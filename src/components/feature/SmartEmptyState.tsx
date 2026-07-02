/**
 * SmartEmptyState — replaces generic "No X yet" empty states with
 * actionable, context-aware prompts that guide users to the next step.
 */
import { useNavigate } from "react-router-dom";
import { useWatt } from "@/contexts/WattContext";

interface EmptyAction {
  label: string;
  icon: string;
  to?: string;
  onClick?: () => void;
  primary?: boolean;
  color?: string;
}

interface SmartEmptyStateProps {
  icon: string;
  title: string;
  description: string;
  actions: EmptyAction[];
  wattPrompt?: string;
  compact?: boolean;
  accentColor?: string;
}

export default function SmartEmptyState({
  icon,
  title,
  description,
  actions,
  wattPrompt,
  compact = false,
  accentColor = "var(--color-build)",
}: SmartEmptyStateProps) {
  const navigate = useNavigate();
  const { openWatt } = useWatt();

  const handleAction = (action: EmptyAction) => {
    if (action.onClick) { action.onClick(); return; }
    if (action.to) navigate(action.to);
  };

  if (compact) {
    return (
      <div className="flex flex-col items-center py-8 text-center px-4">
        <div
          className="w-10 h-10 flex items-center justify-center rounded-xl mb-3"
          style={{ background: `${accentColor}10`, border: `1px solid ${accentColor}20` }}
        >
          <i className={`${icon} text-lg`} style={{ color: accentColor }} />
        </div>
        <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>{title}</p>
        <p className="text-xs mb-3 max-w-xs leading-relaxed" style={{ color: "#9aab9d" }}>{description}</p>
        <div className="flex flex-wrap gap-2 justify-center">
          {actions.slice(0, 2).map((action, i) => (
            <button
              key={i}
              onClick={() => handleAction(action)}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap transition-all"
              style={action.primary
                ? { background: action.color ?? accentColor, color: "#fff" }
                : { background: "#f0ece4", color: "#6b7c6e", border: "1px solid #e0dbd0" }
              }
            >
              <i className={`${action.icon} text-[10px]`} />
              {action.label}
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div
      className="flex flex-col items-center py-14 text-center px-6 rounded-2xl"
      style={{ border: "2px dashed #e0dbd0" }}
    >
      <div
        className="w-16 h-16 flex items-center justify-center rounded-2xl mb-4"
        style={{ background: `${accentColor}08`, border: `1px solid ${accentColor}18` }}
      >
        <i className={`${icon} text-2xl`} style={{ color: accentColor }} />
      </div>
      <p className="text-base font-bold mb-2" style={{ color: "var(--color-ink)" }}>{title}</p>
      <p className="text-sm max-w-sm leading-relaxed mb-6" style={{ color: "#9aab9d" }}>{description}</p>

      <div className="flex flex-wrap gap-3 justify-center">
        {actions.map((action, i) => (
          <button
            key={i}
            onClick={() => handleAction(action)}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold cursor-pointer whitespace-nowrap transition-all"
            style={action.primary
              ? { background: action.color ?? accentColor, color: "#fff" }
              : { background: "#fff", color: "#6b7c6e", border: "1px solid #e0dbd0" }
            }
          >
            <i className={`${action.icon} text-xs`} />
            {action.label}
          </button>
        ))}
      </div>

      {wattPrompt && (
        <button
          onClick={() => openWatt({ question: wattPrompt })}
          className="mt-4 flex items-center gap-1.5 text-xs font-semibold cursor-pointer"
          style={{ color: "#a0b0a4" }}
        >
          <i className="ri-robot-line text-[10px]" />
          Or ask Watt for help
        </button>
      )}
    </div>
  );
}

// ── Contextual empty state with next-action suggestion ───────────────────────
interface ContextualEmptyStateProps {
  icon: string;
  iconColor?: string;
  title: string;
  description: string;
  action?: {
    label: string;
    onClick?: () => void;
    to?: string;
    icon?: string;
  };
  secondaryAction?: {
    label: string;
    onClick?: () => void;
    to?: string;
  };
  compact?: boolean;
}

export function ContextualEmptyState({
  icon,
  iconColor = "#c8d4ca",
  title,
  description,
  action,
  secondaryAction,
  compact = false,
}: ContextualEmptyStateProps) {
  const Wrapper = compact ? "div" : "div";
  return (
    <Wrapper
      className={`flex flex-col items-center text-center rounded-2xl border-2 border-dashed ${compact ? "py-8 px-4" : "py-16 px-6"}`}
      style={{ borderColor: "#e0dbd0" }}
    >
      <div className={`${compact ? "w-12 h-12 mb-3" : "w-16 h-16 mb-4"} flex items-center justify-center rounded-2xl`} style={{ background: "#f0ece4", border: "1px solid #e0dbd0" }}>
        <i className={`${icon} ${compact ? "text-xl" : "text-2xl"}`} style={{ color: iconColor }} />
      </div>
      <p className={`${compact ? "text-sm" : "text-sm"} font-bold mb-1`} style={{ color: "var(--color-ink)" }}>{title}</p>
      <p className={`${compact ? "text-xs" : "text-xs"} max-w-xs leading-relaxed mb-4`} style={{ color: "#a0b0a4" }}>{description}</p>
      <div className="flex flex-col sm:flex-row items-center gap-2">
        {action && (
          <button
            onClick={action.onClick}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap transition-all hover:opacity-90"
            style={{ background: "var(--color-learn)" }}
          >
            {action.icon && <i className={action.icon} />}
            {action.label}
          </button>
        )}
        {secondaryAction && (
          <button
            onClick={secondaryAction.onClick}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold border cursor-pointer whitespace-nowrap transition-all"
            style={{ borderColor: "#e0dbd0", color: "#6b7c6e", background: "#fff" }}
          >
            {secondaryAction.label}
          </button>
        )}
      </div>
    </Wrapper>
  );
}

// ── Pre-built empty states for common scenarios ────────────────────────────

export function NoTripsEmptyState() {
  return (
    <SmartEmptyState
      icon="ri-route-line"
      title="No trips planned yet"
      description="Plan your first multi-stop trip with per-stop solar forecasts, weather, and driving distances."
      accentColor="#f97316"
      actions={[
        { label: "Plan a trip", icon: "ri-add-circle-line", to: "/trip-planner", primary: true },
        { label: "Quick trip check", icon: "ri-road-map-line", to: "/trip-mode" },
        { label: "Browse templates", icon: "ri-layout-grid-line", to: "/trip-planner" },
      ]}
      wattPrompt="Help me plan my first off-grid trip"
    />
  );
}

export function NoPostsEmptyState({ onCreatePost }: { onCreatePost: () => void }) {
  return (
    <SmartEmptyState
      icon="ri-discuss-line"
      title="No posts yet"
      description="Be the first to share something. Ask a question, share a win, or start a debate."
      accentColor="#e8a020"
      actions={[
        { label: "Share something", icon: "ri-add-circle-line", onClick: onCreatePost, primary: true },
        { label: "Ask a question", icon: "ri-question-line", onClick: onCreatePost },
      ]}
      wattPrompt="Help me write my first community post about my rig"
    />
  );
}

export function NoTicketsEmptyState({ onAskWatt }: { onAskWatt: () => void }) {
  return (
    <SmartEmptyState
      icon="ri-ticket-line"
      title="No escalated issues"
      description="Watt solves most questions instantly. Only create a ticket for complex issues that need tracking over multiple days."
      accentColor="var(--color-build)"
      actions={[
        { label: "Ask Watt first", icon: "ri-robot-line", onClick: onAskWatt, primary: true },
        { label: "Create ticket", icon: "ri-add-line", to: "/support-tickets" },
      ]}
    />
  );
}

export function NoBookmarksEmptyState({ onBrowse }: { onBrowse: () => void }) {
  return (
    <SmartEmptyState
      icon="ri-bookmark-line"
      title="No bookmarks yet"
      description="Save modules and guides as you read them to find them quickly later."
      accentColor="var(--color-learn)"
      actions={[
        { label: "Browse modules", icon: "ri-book-open-line", onClick: onBrowse, primary: true },
      ]}
      wattPrompt="What should I learn first for my build?"
    />
  );
}

export function NoCampsitesEmptyState() {
  return (
    <SmartEmptyState
      icon="ri-tent-line"
      title="No saved campsites"
      description="Find solar-scored campsites and save your favourites for future trips."
      accentColor="#22c55e"
      actions={[
        { label: "Find campsites", icon: "ri-search-line", to: "/campsites", primary: true },
        { label: "Plan a trip", icon: "ri-route-line", to: "/trip-planner" },
      ]}
      wattPrompt="Find me campsites with good solar near my destination"
    />
  );
}
