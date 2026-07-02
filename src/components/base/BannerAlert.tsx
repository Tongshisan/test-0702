/**
 * BannerAlert — Persistent in-app alert banner
 *
 * Used for: maintenance reminders, health score trends, trip alerts
 * Dismissible but reappears on next session until condition resolved
 */

import { useState, useEffect, useCallback } from "react";
import { safeParseJson } from "@/lib/safeStorage";

export type BannerPriority = "critical" | "warning" | "info" | "success";

interface BannerAlertProps {
  id: string;
  icon: string;
  title: string;
  message: string;
  priority: BannerPriority;
  action?: { label: string; onClick: () => void };
  dismissKey?: string;
  onDismiss?: () => void;
}

const PRIORITY_STYLES: Record<BannerPriority, {
  bg: string;
  border: string;
  iconBg: string;
  iconColor: string;
  textColor: string;
  actionBg: string;
  actionText: string;
}> = {
  critical: {
    bg: "color-mix(in srgb, var(--color-danger) 5%, white)",
    border: "color-mix(in srgb, var(--color-danger) 20%, transparent)",
    iconBg: "color-mix(in srgb, var(--color-danger) 10%, transparent)",
    iconColor: "var(--color-danger)",
    textColor: "color-mix(in srgb, var(--color-danger) 80%, black)",
    actionBg: "var(--color-danger)",
    actionText: "#fff",
  },
  warning: {
    bg: "color-mix(in srgb, var(--color-warning) 5%, white)",
    border: "color-mix(in srgb, var(--color-warning) 20%, transparent)",
    iconBg: "color-mix(in srgb, var(--color-warning) 10%, transparent)",
    iconColor: "var(--color-warning)",
    textColor: "color-mix(in srgb, var(--color-warning) 80%, black)",
    actionBg: "var(--color-warning)",
    actionText: "#fff",
  },
  info: {
    bg: "color-mix(in srgb, var(--color-cool) 5%, white)",
    border: "color-mix(in srgb, var(--color-cool) 20%, transparent)",
    iconBg: "color-mix(in srgb, var(--color-cool) 10%, transparent)",
    iconColor: "var(--color-cool)",
    textColor: "color-mix(in srgb, var(--color-cool) 80%, black)",
    actionBg: "var(--color-cool)",
    actionText: "#fff",
  },
  success: {
    bg: "color-mix(in srgb, var(--color-success) 5%, white)",
    border: "color-mix(in srgb, var(--color-success) 20%, transparent)",
    iconBg: "color-mix(in srgb, var(--color-success) 10%, transparent)",
    iconColor: "var(--color-success)",
    textColor: "color-mix(in srgb, var(--color-success) 80%, black)",
    actionBg: "var(--color-success)",
    actionText: "#fff",
  },
};

const DISMISSED_BANNERS_KEY = "offgrid_dismissed_banners";

function getDismissedBanners(): Set<string> {
  try {
    return new Set(safeParseJson(localStorage.getItem(DISMISSED_BANNERS_KEY), [] as string[]));
  } catch {
    return new Set();
  }
}

function dismissBanner(key: string) {
  const d = getDismissedBanners();
  d.add(key);
  localStorage.setItem(DISMISSED_BANNERS_KEY, JSON.stringify([...d]));
}

export default function BannerAlert({
  id,
  icon,
  title,
  message,
  priority,
  action,
  dismissKey,
  onDismiss,
}: BannerAlertProps) {
  const [visible, setVisible] = useState(true);
  const styles = PRIORITY_STYLES[priority];

  const handleDismiss = useCallback(() => {
    if (dismissKey) dismissBanner(dismissKey);
    setVisible(false);
    onDismiss?.();
  }, [dismissKey, onDismiss]);

  // Check if previously dismissed
  useEffect(() => {
    if (dismissKey && getDismissedBanners().has(dismissKey)) {
      setVisible(false);
    }
  }, [dismissKey]);

  if (!visible) return null;

  return (
    <div
      className="rounded-xl border p-3 flex items-start gap-3"
      style={{ background: styles.bg, borderColor: styles.border }}
    >
      <div
        className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5"
        style={{ background: styles.iconBg }}
      >
        <i className={`${icon} text-sm`} style={{ color: styles.iconColor }} />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-bold" style={{ color: styles.textColor }}>
          {title}
        </p>
        <p className="text-xs mt-0.5 leading-relaxed" style={{ color: styles.textColor, opacity: 0.8 }}>
          {message}
        </p>
        {action && (
          <button
            onClick={() => { action.onClick(); handleDismiss(); }}
            className="mt-2 text-xs font-bold px-3 py-1.5 rounded-lg cursor-pointer whitespace-nowrap transition-opacity hover:opacity-80"
            style={{ background: styles.actionBg, color: styles.actionText }}
          >
            {action.label}
          </button>
        )}
      </div>
      <button
        onClick={handleDismiss}
        className="w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0 cursor-pointer transition-colors"
        style={{ color: styles.iconColor, opacity: 0.5 }}
        title="Dismiss"
      >
        <i className="ri-close-line text-sm" />
      </button>
    </div>
  );
}

// ── Banner Alert Manager (renders multiple banners) ──────────────────────

interface BannerConfig {
  id: string;
  condition: () => boolean;
  render: () => React.ReactNode;
}

export function BannerAlertManager({ banners }: { banners: BannerConfig[] }) {
  const [visibleBanners, setVisibleBanners] = useState<string[]>([]);

  useEffect(() => {
    const active = banners.filter((b) => b.condition()).map((b) => b.id);
    setVisibleBanners(active);
  }, [banners]);

  const handleDismiss = (id: string) => {
    setVisibleBanners((prev) => prev.filter((b) => b !== id));
  };

  if (visibleBanners.length === 0) return null;

  return (
    <div className="flex flex-col gap-2">
      {visibleBanners.map((id) => {
        const banner = banners.find((b) => b.id === id);
        if (!banner) return null;
        return (
          <div key={id} onClick={() => handleDismiss(id)}>
            {banner.render()}
          </div>
        );
      })}
    </div>
  );
}