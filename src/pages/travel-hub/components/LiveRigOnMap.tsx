import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

interface MonitoringReading {
  soc: number | null;
  solar_watts: number | null;
  battery_voltage: number | null;
  recorded_at: string;
}

interface Props {
  userLat: number | null;
  userLng: number | null;
}

export default function LiveRigOnMap({ userLat, userLng }: Props) {
  const { user } = useAuth();
  const [reading, setReading] = useState<MonitoringReading | null>(null);
  const [loading, setLoading] = useState(true);
  const [hasMonitoring, setHasMonitoring] = useState(false);

  useEffect(() => {
    if (!user) { setLoading(false); return; }

    async function load() {
      // Check if user has monitoring connected
      const { data: conn } = await supabase
        .from("monitoring_connections")
        .select("id")
        .eq("user_id", user!.id)
        .limit(1)
        .maybeSingle();

      if (!conn) { setHasMonitoring(false); setLoading(false); return; }
      setHasMonitoring(true);

      // Get latest reading
      const { data: latest } = await supabase
        .from("monitoring_readings")
        .select("soc, solar_watts, battery_voltage, recorded_at")
        .eq("user_id", user!.id)
        .order("recorded_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      setReading(latest as MonitoringReading | null);
      setLoading(false);
    }

    load();
  }, [user]);

  if (!user || loading || !hasMonitoring || !reading) return null;

  const socColor = (reading.soc ?? 0) >= 80 ? "var(--color-success)" : (reading.soc ?? 0) >= 50 ? "var(--color-warning)" : "var(--color-danger)";
  const isRecent = reading.recorded_at && (Date.now() - new Date(reading.recorded_at).getTime()) < 30 * 60 * 1000;

  return (
    <div className="flex items-center gap-3 p-3 rounded-xl" style={{ background: "var(--color-surface)", border: "1px solid var(--color-surface-border)" }}>
      <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: isRecent ? "var(--color-success)" : "var(--color-ink-faint)" }} />
      <div className="flex items-center gap-4 flex-wrap flex-1">
        <div>
          <p className="text-[9px] font-black uppercase tracking-wide mb-0.5" style={{ color: "var(--color-ink-faint)" }}>Live SOC</p>
          <p className="text-sm font-black" style={{ color: socColor }}>{reading.soc ?? "—"}%</p>
        </div>
        {reading.solar_watts != null && (
          <div>
            <p className="text-[9px] font-black uppercase tracking-wide mb-0.5" style={{ color: "var(--color-ink-faint)" }}>Solar In</p>
            <p className="text-sm font-black" style={{ color: "var(--color-warning)" }}>{reading.solar_watts}W</p>
          </div>
        )}
        {reading.battery_voltage != null && (
          <div>
            <p className="text-[9px] font-black uppercase tracking-wide mb-0.5" style={{ color: "var(--color-ink-faint)" }}>Voltage</p>
            <p className="text-sm font-black" style={{ color: "var(--color-connect)" }}>{reading.battery_voltage.toFixed(1)}V</p>
          </div>
        )}
        {userLat && userLng && (
          <div className="ml-auto">
            <p className="text-[9px] font-black uppercase tracking-wide mb-0.5" style={{ color: "var(--color-ink-faint)" }}>Location</p>
            <p className="text-[10px] font-mono" style={{ color: "var(--color-ink-muted)" }}>{userLat.toFixed(3)}, {userLng.toFixed(3)}</p>
          </div>
        )}
      </div>
      <p className="text-[9px] flex-shrink-0" style={{ color: "var(--color-ink-faint)" }}>
        {isRecent ? "Live" : new Date(reading.recorded_at).toLocaleTimeString("en", { hour: "2-digit", minute: "2-digit" })}
      </p>
    </div>
  );
}