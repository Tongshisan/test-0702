/**
 * PriceAlertsPanel — "Price Drop Alerts" for rig-related products
 *
 * Fetches from price_alerts table, shows active watches, triggered alerts,
 * and quick-add from rig's missing components.
 */

import { usePriceAlerts } from "@/hooks/usePriceAlerts";

const P = {
  bg: "var(--color-card)",
  border: "var(--color-surface-border)",
  ink: "var(--color-ink)",
  inkMuted: "var(--color-ink-muted)",
  inkFaint: "var(--color-ink-faint)",
  a: "var(--color-build)",
  aSoft: "color-mix(in srgb, var(--color-build) 6%, transparent)",
  aLight: "color-mix(in srgb, var(--color-build) 10%, transparent)",
  aText: "var(--color-build)",
  ok: "var(--color-success)",
  critical: "var(--color-danger)",
};

interface Props {
  systemId: string;
}

export default function PriceAlertsPanel({ systemId }: Props) {
  const { alerts, loading, activeCount, triggeredCount } = usePriceAlerts(systemId);

  if (loading) {
    return (
      <div className="rounded-2xl border p-4" style={{ background: P.bg, borderColor: P.border }}>
        <div className="flex items-center justify-center py-4">
          <i className="ri-loader-4-line animate-spin text-sm" style={{ color: P.inkFaint }} />
        </div>
      </div>
    );
  }

  if (alerts.length === 0) return null;

  const triggered = alerts.filter((a) => a.wasTriggered);
  const active = alerts.filter((a) => a.isActive && !a.wasTriggered);

  return (
    <div className="rounded-2xl border overflow-hidden" style={{ background: P.bg, borderColor: P.border }}>
      <div className="p-4 border-b" style={{ borderColor: P.border }}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 flex items-center justify-center rounded-xl" style={{ background: P.aLight }}>
              <i className="ri-notification-3-line text-lg" style={{ color: P.a }} />
            </div>
            <div>
              <p className="text-sm font-extrabold" style={{ color: P.ink }}>Price Alerts</p>
              <p className="text-[10px]" style={{ color: P.inkFaint }}>
                {activeCount} watching · {triggeredCount} triggered
              </p>
            </div>
          </div>
          <a href="/price-tracker" className="text-[11px] font-bold cursor-pointer whitespace-nowrap" style={{ color: P.aText }}>
            Tracker <i className="ri-arrow-right-line text-[9px]" />
          </a>
        </div>
      </div>

      {/* Triggered alerts */}
      {triggered.length > 0 && (
        <div className="px-4 pt-3">
          <p className="text-[9px] font-black uppercase tracking-widest mb-2" style={{ color: P.ok }}>Price Drop!</p>
          {triggered.slice(0, 2).map((a) => (
            <div key={a.id} className="flex items-center gap-2.5 py-2">
              <div className="w-6 h-6 flex items-center justify-center rounded-md flex-shrink-0" style={{ background: `${P.ok}10` }}>
                <i className="ri-arrow-down-line text-[10px]" style={{ color: P.ok }} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[11px] font-semibold" style={{ color: P.ink }}>
                  Target: {a.currencyCode} {a.targetPrice}
                </p>
                <p className="text-[10px]" style={{ color: P.ok }}>
                  Now: {a.currencyCode} {a.currentPrice} · Triggered {new Date(a.triggeredAt!).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Active watches */}
      {active.length > 0 && (
        <div className="px-4 pt-3 pb-2">
          {triggered.length > 0 && (
            <p className="text-[9px] font-black uppercase tracking-widest mb-2" style={{ color: P.inkFaint }}>Watching</p>
          )}
          {active.slice(0, 3).map((a) => (
            <div key={a.id} className="flex items-center gap-2.5 py-2">
              <div className="w-6 h-6 flex items-center justify-center rounded-md flex-shrink-0" style={{ background: P.aSoft }}>
                <i className="ri-eye-line text-[10px]" style={{ color: P.aText }} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[11px] font-semibold" style={{ color: P.ink }}>
                  Alert at {a.currencyCode} {a.targetPrice}
                </p>
                <p className="text-[10px]" style={{ color: P.inkMuted }}>
                  Set {new Date(a.createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}