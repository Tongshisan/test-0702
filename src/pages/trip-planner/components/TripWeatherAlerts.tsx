import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { normaliseJsonbString, normaliseJsonbBoolean } from "@/lib/normaliseSupabase";

interface Alert {
  id: string;
  alert_type: string;
  severity: string;
  message: string;
  affected_stop_name: string | null;
  affected_date: string | null;
  is_read: boolean;
}

const ALERT_META: Record<string, { icon: string; color: string; bg: string }> = {
  low_solar:    { icon: "ri-sun-line",       color: "var(--color-warning)", bg: "color-mix(in srgb, var(--color-warning) 6%, transparent)" },
  heavy_rain:   { icon: "ri-rainy-line",     color: "#0ea5e9", bg: "rgba(14,165,233,0.06)" },
  high_cloud:   { icon: "ri-cloud-line",     color: "var(--color-warning)", bg: "color-mix(in srgb, var(--color-warning) 6%, transparent)" },
  strong_wind:  { icon: "ri-windy-line",     color: "var(--color-danger)", bg: "color-mix(in srgb, var(--color-danger) 6%, transparent)" },
  cold_snap:    { icon: "ri-snowflake-line", color: "#38bdf8", bg: "rgba(56,189,248,0.06)" },
  heat_wave:    { icon: "ri-temp-hot-line",  color: "var(--color-danger)", bg: "color-mix(in srgb, var(--color-danger) 6%, transparent)" },
};

export default function TripWeatherAlerts({ tripId }: { tripId: string }) {
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [loading, setLoading] = useState(true);
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!tripId) return;
    supabase.from("user_trip_alerts")
      .select("*")
      .eq("trip_id", tripId)
      .eq("is_dismissed", false)
      .order("created_at", { ascending: false })
      .then(({ data }) => {
        if (data) {
          // Normalise JSONB fields to prevent runtime type crashes
          const normalised = (data as Record<string, unknown>[]).map((row) => ({
            id: row.id as string,
            alert_type: normaliseJsonbString(row.alert_type) ?? "high_cloud",
            severity: normaliseJsonbString(row.severity) ?? "info",
            message: normaliseJsonbString(row.message) ?? "",
            affected_stop_name: normaliseJsonbString(row.affected_stop_name),
            affected_date: normaliseJsonbString(row.affected_date),
            is_read: normaliseJsonbBoolean(row.is_read),
          })) as Alert[];
          setAlerts(normalised);
        }
        setLoading(false);
      });
  }, [tripId]);

  const handleDismiss = async (id: string) => {
    setDismissed((prev) => new Set(prev).add(id));
    await supabase.from("user_trip_alerts").update({ is_dismissed: true }).eq("id", id);
  };

  const visible = alerts.filter((a) => !dismissed.has(a.id));
  if (loading || visible.length === 0) return null;

  return (
    <div className="flex flex-col gap-2">
      {visible.map((alert) => {
        const meta = ALERT_META[alert.alert_type] ?? ALERT_META.high_cloud;
        return (
          <div
            key={alert.id}
            className="flex items-start gap-3 p-3.5 rounded-2xl border"
            style={{ background: meta.bg, borderColor: `${meta.color}25`, backgroundColor: meta.bg }}
          >
            <div className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: `${meta.color}15` }}>
              <i className={`${meta.icon} text-sm`} style={{ color: meta.color }} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>{alert.message}</p>
              {alert.affected_stop_name && (
                <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
                  {alert.affected_stop_name}
                  {alert.affected_date && ` · ${new Date(alert.affected_date).toLocaleDateString("en", { day: "numeric", month: "short" })}`}
                </p>
              )}
            </div>
            <button
              onClick={() => handleDismiss(alert.id)}
              className="w-6 h-6 flex items-center justify-center rounded-full cursor-pointer flex-shrink-0"
              style={{ background: "var(--color-surface-muted)" }}
            >
              <i className="ri-close-line text-[10px]" style={{ color: "#9a9a8a" }} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
