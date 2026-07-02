import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useLoginReturnItems, type ReturnItem, type ReturnItemPriority } from "@/hooks/useLoginReturnItems";

// ─────────────────────────────────────────────────────────────────────────────
// Constants
// ─────────────────────────────────────────────────────────────────────────────

const SESSION_KEY = "offgrid-return-panel-dismissed";
const LAST_SHOWN_KEY = "offgrid-return-panel-last-shown";

// Show the panel at most once per session, and only if it's been > 1 hour
// since the user last saw it (prevents it firing on every page refresh)
function shouldShowPanel(): boolean {
  const dismissed = sessionStorage.getItem(SESSION_KEY);
  if (dismissed) return false;
  const lastShown = localStorage.getItem(LAST_SHOWN_KEY);
  if (lastShown) {
    const hoursSince = (Date.now() - parseInt(lastShown, 10)) / (1000 * 60 * 60);
    if (hoursSince < 1) return false;
  }
  return true;
}

// ─────────────────────────────────────────────────────────────────────────────
// Priority badge
// ─────────────────────────────────────────────────────────────────────────────

function PriorityDot({ priority }: { priority: ReturnItemPriority }) {
  const colors: Record<ReturnItemPriority, string> = {
    critical: "#f43f5e",
    action: "var(--color-warning)",
    info: "#38bdf8",
    fyi: "#a0b0a4",
  };
  return (
    <div
      className="w-1.5 h-1.5 rounded-full flex-shrink-0 mt-1.5"
      style={{ background: colors[priority] }}
    />
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Single item row
// ─────────────────────────────────────────────────────────────────────────────

function ReturnItemRow({
  item,
  onAction,
  onDismiss,
}: {
  item: ReturnItem;
  onAction: (path: string) => void;
  onDismiss: (id: string) => void;
}) {
  return (
    <div
      className="flex items-start gap-3 px-4 py-3 rounded-xl border transition-all group"
      style={{ borderColor: `${item.color}20`, background: `${item.color}05` }}
    >
      {/* Priority dot */}
      <PriorityDot priority={item.priority} />

      {/* Icon */}
      <div
        className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0"
        style={{ background: `${item.color}15` }}
      >
        <i className={`${item.icon} text-sm`} style={{ color: item.color }} />
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-0.5 flex-wrap">
          <span
            className="text-[9px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded-full"
            style={{ background: `${item.color}12`, color: item.color }}
          >
            {item.category}
          </span>
        </div>
        <p className="text-sm font-bold leading-tight" style={{ color: "var(--color-ink)" }}>
          {item.title}
        </p>
        <p className="text-[11px] leading-relaxed mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
          {item.detail}
        </p>

        {/* Actions */}
        <div className="flex items-center gap-3 mt-2">
          <button
            onClick={() => onAction(item.actionPath)}
            className="text-xs font-bold cursor-pointer transition-opacity hover:opacity-70 whitespace-nowrap"
            style={{ color: item.color }}
          >
            {item.actionLabel} →
          </button>
          {item.secondaryPath && item.secondaryLabel && (
            <button
              onClick={() => onAction(item.secondaryPath!)}
              className="text-xs font-semibold cursor-pointer transition-opacity hover:opacity-70 whitespace-nowrap"
              style={{ color: "#a0b0a4" }}
            >
              {item.secondaryLabel}
            </button>
          )}
        </div>
      </div>

      {/* Dismiss */}
      <button
        onClick={() => onDismiss(item.id)}
        className="w-5 h-5 flex items-center justify-center rounded-full opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer flex-shrink-0 mt-0.5"
        style={{ color: "#a0b0a4" }}
        title="Dismiss"
      >
        <i className="ri-close-line text-xs" />
      </button>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Greeting
// ─────────────────────────────────────────────────────────────────────────────

function getGreeting(firstName: string | null, hours: number | null): string {
  const name = firstName ? `, ${firstName}` : "";
  if (hours === null || hours < 2) return `Welcome back${name}`;
  if (hours < 24) return `Good to see you${name}`;
  if (hours < 72) return `Welcome back${name}`;
  if (hours < 168) return `It's been a few days${name}`;
  return `Good to have you back${name}`;
}

function getSubtitle(hours: number | null, itemCount: number): string {
  if (itemCount === 0) return "Everything looks good — nothing needs your attention right now.";
  const timeStr = hours === null ? "since your last visit"
    : hours < 2 ? "recently"
    : hours < 24 ? `${hours}h ago`
    : hours < 48 ? "yesterday"
    : `${Math.round(hours / 24)} days ago`;
  return `Here's what's happened ${timeStr} — ${itemCount} thing${itemCount !== 1 ? "s" : ""} to look at.`;
}

// ─────────────────────────────────────────────────────────────────────────────
// Main component
// ─────────────────────────────────────────────────────────────────────────────

interface Props {
  /** If true, renders as an inline panel (e.g. on the dashboard). If false, renders as a floating overlay. */
  mode?: "overlay" | "inline";
  /** Called when the panel is dismissed */
  onDismiss?: () => void;
}

export default function LoginReturnPanel({ mode = "overlay", onDismiss }: Props) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { items, loading, hoursSinceLastLogin, firstName } = useLoginReturnItems(user?.id ?? null);

  const [visible, setVisible] = useState(false);
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());
  const [collapsed, setCollapsed] = useState(false);
  const [animateIn, setAnimateIn] = useState(false);

  // Decide whether to show
  useEffect(() => {
    if (!user) return;
    if (!shouldShowPanel()) return;
    // Wait for items to load before showing
    if (loading) return;

    // Mark as shown
    localStorage.setItem(LAST_SHOWN_KEY, Date.now().toString());
    sessionStorage.setItem(SESSION_KEY, "1");

    // Animate in after a short delay
    const t = setTimeout(() => {
      setVisible(true);
      setTimeout(() => setAnimateIn(true), 50);
    }, 800);
    return () => clearTimeout(t);
  }, [user, loading]);

  const visibleItems = items.filter((item) => !dismissed.has(item.id));

  const handleAction = (path: string) => {
    handleDismissAll();
    navigate(path);
  };

  const handleDismissItem = (id: string) => {
    setDismissed((prev) => new Set([...prev, id]));
  };

  const handleDismissAll = () => {
    setAnimateIn(false);
    setTimeout(() => {
      setVisible(false);
      onDismiss?.();
    }, 300);
  };

  if (!visible || !user) return null;

  const greeting = getGreeting(firstName, hoursSinceLastLogin);
  const subtitle = getSubtitle(hoursSinceLastLogin, visibleItems.length);

  // ── Inline mode ────────────────────────────────────────────────────────────
  if (mode === "inline") {
    if (visibleItems.length === 0) return null;
    return (
      <div
        className="rounded-2xl border overflow-hidden transition-all duration-300"
        style={{
          background: "#ffffff",
          borderColor: "#e8e3da",
          opacity: animateIn ? 1 : 0,
          transform: animateIn ? "translateY(0)" : "translateY(-8px)",
        }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between px-5 py-4 border-b"
          style={{ borderColor: "#f0ece4", background: "rgba(34,197,94,0.04)" }}
        >
          <div className="flex items-center gap-3">
            <div
              className="w-8 h-8 flex items-center justify-center rounded-xl"
              style={{ background: "rgba(34,197,94,0.12)" }}
            >
              <i className="ri-notification-3-line text-sm" style={{ color: "var(--color-success)" }} />
            </div>
            <div>
              <p className="text-sm font-black" style={{ color: "var(--color-ink)" }}>{greeting}</p>
              <p className="text-[11px]" style={{ color: "var(--color-ink-muted)" }}>{subtitle}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setCollapsed((v) => !v)}
              className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer transition-colors"
              style={{ color: "#a0b0a4" }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "color-mix(in srgb, #000 4%, transparent)"; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}
            >
              <i className={`text-sm transition-transform duration-200 ${collapsed ? "ri-arrow-down-s-line" : "ri-arrow-up-s-line"}`} />
            </button>
            <button
              onClick={handleDismissAll}
              className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer transition-colors"
              style={{ color: "#a0b0a4" }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "color-mix(in srgb, #000 4%, transparent)"; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}
              title="Dismiss all"
            >
              <i className="ri-close-line text-sm" />
            </button>
          </div>
        </div>

        {/* Items */}
        {!collapsed && (
          <div className="p-4 flex flex-col gap-2">
            {visibleItems.slice(0, 5).map((item) => (
              <ReturnItemRow
                key={item.id}
                item={item}
                onAction={handleAction}
                onDismiss={handleDismissItem}
              />
            ))}
            {visibleItems.length > 5 && (
              <p className="text-[10px] text-center pt-1" style={{ color: "#a0b0a4" }}>
                +{visibleItems.length - 5} more items
              </p>
            )}
          </div>
        )}
      </div>
    );
  }

  // ── Overlay mode ───────────────────────────────────────────────────────────
  return (
    <div
      className="fixed bottom-6 right-6 z-[150] w-[420px] max-w-[calc(100vw-32px)] transition-all duration-300"
      style={{
        opacity: animateIn ? 1 : 0,
        transform: animateIn ? "translateY(0) scale(1)" : "translateY(16px) scale(0.97)",
      }}
    >
      <div
        className="rounded-2xl overflow-hidden"
        style={{
          background: "#ffffff",
          border: "1px solid #e8e3da",
          boxShadow: "0 8px 32px rgba(28,43,30,0.12), 0 2px 8px rgba(28,43,30,0.06)",
        }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between px-5 py-4 border-b"
          style={{ borderColor: "#f0ece4", background: "rgba(34,197,94,0.04)" }}
        >
          <div className="flex items-center gap-3">
            <div
              className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0"
              style={{ background: "rgba(34,197,94,0.12)" }}
            >
              <i className="ri-compass-3-line text-base" style={{ color: "var(--color-success)" }} />
            </div>
            <div>
              <p className="text-sm font-black" style={{ color: "var(--color-ink)" }}>{greeting}</p>
              <p className="text-[11px]" style={{ color: "var(--color-ink-muted)" }}>{subtitle}</p>
            </div>
          </div>
          <button
            onClick={handleDismissAll}
            className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer transition-colors flex-shrink-0"
            style={{ color: "#a0b0a4" }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "color-mix(in srgb, #000 4%, transparent)"; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}
            title="Dismiss"
          >
            <i className="ri-close-line text-sm" />
          </button>
        </div>

        {/* Items */}
        {visibleItems.length > 0 ? (
          <div className="p-4 flex flex-col gap-2 max-h-[420px] overflow-y-auto">
            {visibleItems.slice(0, 6).map((item) => (
              <ReturnItemRow
                key={item.id}
                item={item}
                onAction={handleAction}
                onDismiss={handleDismissItem}
              />
            ))}
            {visibleItems.length > 6 && (
              <p className="text-[10px] text-center pt-1" style={{ color: "#a0b0a4" }}>
                +{visibleItems.length - 6} more — go to My Rigs for full overview
              </p>
            )}
          </div>
        ) : (
          <div className="px-5 py-6 flex flex-col items-center gap-2">
            <div
              className="w-10 h-10 flex items-center justify-center rounded-xl"
              style={{ background: "rgba(34,197,94,0.10)" }}
            >
              <i className="ri-check-double-line text-lg" style={{ color: "var(--color-success)" }} />
            </div>
            <p className="text-sm font-semibold text-center" style={{ color: "var(--color-ink-muted)" }}>
              All clear — nothing needs your attention right now
            </p>
          </div>
        )}

        {/* Footer */}
        <div
          className="flex items-center justify-between px-5 py-3 border-t"
          style={{ borderColor: "#f0ece4", background: "#fafaf8" }}
        >
          <button
            onClick={() => handleAction("/rigs")}
            className="text-xs font-bold cursor-pointer transition-opacity hover:opacity-70 whitespace-nowrap"
            style={{ color: "var(--color-success)" }}
          >
            Go to My Rigs →
          </button>
          <button
            onClick={handleDismissAll}
            className="text-xs cursor-pointer transition-opacity hover:opacity-70 whitespace-nowrap"
            style={{ color: "#a0b0a4" }}
          >
            Dismiss all
          </button>
        </div>
      </div>
    </div>
  );
}
