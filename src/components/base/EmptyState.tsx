import { Link } from "react-router-dom";
import FadeIn from "./FadeIn";

interface EmptyStateProps {
  icon: string;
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
    icon?: string;
  };
  color?: string;
  compact?: boolean;
}

export default function EmptyState({
  icon,
  title,
  description,
  action,
  secondaryAction,
  color = "#2d6a4f",
  compact = false,
}: EmptyStateProps) {
  const padding = compact ? "py-10" : "py-16 md:py-20";
  const iconSize = compact ? "w-10 h-10" : "w-14 h-14 md:w-16 md:h-16";
  const iconText = compact ? "text-xl" : "text-2xl md:text-3xl";
  const titleSize = compact ? "text-sm" : "text-base md:text-lg";
  const descSize = compact ? "text-xs" : "text-sm md:text-base";

  return (
    <FadeIn delay={100}>
      <div
        className={`flex flex-col items-center justify-center ${padding} text-center rounded-2xl`}
        style={{
          border: "1px dashed var(--color-border, #e0dbd0)",
          background: "var(--color-card, #ffffff)",
        }}
      >
        {/* Animated gradient icon container with subtle pulse */}
        <div
          className={`${iconSize} flex items-center justify-center rounded-2xl mb-4 md:mb-5 animate-glow-hover`}
          style={{
            background: `linear-gradient(135deg, ${color}12, ${color}06)`,
            border: `1px solid ${color}20`,
          }}
        >
          <i className={`${icon} ${iconText}`} style={{ color }} />
        </div>

        <h3 className={`${titleSize} font-bold mb-2`} style={{ color: "var(--color-ink, #1c2b1e)" }}>
          {title}
        </h3>
        <p className={`${descSize} max-w-sm leading-relaxed mb-6`} style={{ color: "var(--color-ink-muted, #6b7c6e)" }}>
          {description}
        </p>

        {(action || secondaryAction) && (
          <div className="flex items-center gap-3 flex-wrap justify-center">
            {action && (
              action.to ? (
                <Link
                  to={action.to}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white transition-all cursor-pointer whitespace-nowrap animate-press"
                  style={{ background: color }}
                >
                  {action.icon && <i className={`${action.icon} text-xs`} />}
                  {action.label}
                </Link>
              ) : (
                <button
                  onClick={action.onClick}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white transition-all cursor-pointer whitespace-nowrap animate-press"
                  style={{ background: color }}
                >
                  {action.icon && <i className={`${action.icon} text-xs`} />}
                  {action.label}
                </button>
              )
            )}
            {secondaryAction && (
              secondaryAction.to ? (
                <Link
                  to={secondaryAction.to}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold border cursor-pointer whitespace-nowrap transition-colors hover:bg-black/[0.02]"
                  style={{ borderColor: "var(--color-border, #e0dbd0)", color: "var(--color-ink-muted, #6b7c6e)" }}
                >
                  {secondaryAction.icon && <i className={`${secondaryAction.icon} text-xs`} />}
                  {secondaryAction.label}
                </Link>
              ) : (
                <button
                  onClick={secondaryAction.onClick}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold border cursor-pointer whitespace-nowrap transition-colors hover:bg-black/[0.02]"
                  style={{ borderColor: "var(--color-border, #e0dbd0)", color: "var(--color-ink-muted, #6b7c6e)" }}
                >
                  {secondaryAction.icon && <i className={`${secondaryAction.icon} text-xs`} />}
                  {secondaryAction.label}
                </button>
              )
            )}
          </div>
        )}
      </div>
    </FadeIn>
  );
}
