// ── Digital Twin Badge — Live monitoring data on diagram nodes ─────────────
// R5.4: Real-time 3D/SVG model showing live voltages, currents, temperatures.
// Consumes monitoring_connections + monitoring_readings data.
// Rolls Royce: Minimal badge, elegant tooltip, auto-refresh indicator.
// Phase A: Expanded to support all component types with real data.

import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

interface LiveReading {
  voltage: number | null;
  current: number | null;
  power: number | null;
  soc: number | null;
  temperature: number | null;
  pvPower: number | null;
  pvVoltage: number | null;
  pvCurrent: number | null;
  loadPower: number | null;
  batteryTemp: number | null;
  ambientTemp: number | null;
  updatedAt: string | null;
  source: "victron" | "renogy" | "mqtt" | null;
}

interface Props {
  systemId: string;
  nodeType: "battery" | "solar" | "mppt" | "inverter" | "dcdc" | "load" | "alternator" | "shore" | "generator";
  compact?: boolean;
}

export default function DigitalTwinBadge({ systemId, nodeType, compact }: Props) {
  const { user } = useAuth();
  const [reading, setReading] = useState<LiveReading | null>(null);
  const [loading, setLoading] = useState(true);
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null);
  const [hasConnection, setHasConnection] = useState(false);

  useEffect(() => {
    if (!user || !systemId) { setLoading(false); return; }

    async function loadReading() {
      try {
        // Check for active monitoring connection
        const { data: conn } = await supabase
          .from("monitoring_connections")
          .select("id, provider, last_sync_at")
          .eq("user_id", user!.id)
          .eq("system_id", systemId)
          .eq("is_active", true)
          .maybeSingle();

        setHasConnection(!!conn);
        if (!conn) { setLoading(false); return; }

        // Get latest reading with ALL fields
        const { data: readingRow } = await supabase
          .from("monitoring_readings")
          .select("voltage, current, power, soc, temperature, pv_power, pv_voltage, pv_current, load_power, battery_temp, ambient_temp, created_at")
          .eq("connection_id", conn.id)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();

        if (readingRow) {
          setReading({
            voltage: readingRow.voltage,
            current: readingRow.current,
            power: readingRow.power,
            soc: readingRow.soc,
            temperature: readingRow.temperature,
            pvPower: readingRow.pv_power,
            pvVoltage: readingRow.pv_voltage,
            pvCurrent: readingRow.pv_current,
            loadPower: readingRow.load_power,
            batteryTemp: readingRow.battery_temp,
            ambientTemp: readingRow.ambient_temp,
            updatedAt: readingRow.created_at,
            source: conn.provider as LiveReading["source"],
          });
          setLastUpdate(new Date(readingRow.created_at));
        }
      } catch { /* ignore */ }
      setLoading(false);
    }

    loadReading();
    const interval = setInterval(loadReading, 30000); // Refresh every 30s
    return () => clearInterval(interval);
  }, [systemId, user]);

  if (loading) {
    return compact ? (
      <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: "var(--color-surface-border)" }} />
    ) : (
      <div className="rounded-lg border px-2 py-1 animate-pulse" style={{ background: "var(--color-surface-muted)", borderColor: "var(--color-surface-border)" }}>
        <span className="text-[8px]" style={{ color: "var(--color-ink-faint)" }}>...</span>
      </div>
    );
  }

  if (!reading || !reading.updatedAt) {
    return compact ? null : (
      <span className="text-[8px]" style={{ color: "var(--color-ink-faint)" }}>No data</span>
    );
  }

  // Determine what to show based on node type — now with richer data
  let displayValue = "";
  let displayUnit = "";
  let displayColor = "var(--color-ink)";

  switch (nodeType) {
    case "battery":
      displayValue = reading.soc !== null ? `${Math.round(reading.soc)}%` : reading.voltage ? `${reading.voltage.toFixed(1)}V` : "—";
      displayUnit = reading.soc !== null ? "%" : "";
      displayColor = reading.soc !== null && reading.soc < 30 ? "#ef4444" : reading.soc !== null && reading.soc < 50 ? "var(--color-warning)" : "#16a34a";
      break;
    case "solar":
      displayValue = reading.pvPower !== null ? `${Math.round(reading.pvPower)}W` : reading.pvVoltage ? `${reading.pvVoltage.toFixed(1)}V` : "—";
      displayUnit = reading.pvPower !== null ? "W" : "V";
      displayColor = reading.pvPower !== null && reading.pvPower > 0 ? "#f59e0b" : "var(--color-ink-faint)";
      break;
    case "mppt":
      displayValue = reading.pvVoltage !== null ? `${reading.pvVoltage.toFixed(1)}V` : reading.pvCurrent ? `${reading.pvCurrent.toFixed(1)}A` : "—";
      displayUnit = reading.pvVoltage !== null ? "V" : "A";
      displayColor = reading.pvPower !== null && reading.pvPower > 0 ? "var(--color-success)" : "var(--color-ink-faint)";
      break;
    case "inverter":
      displayValue = reading.loadPower !== null ? `${Math.round(reading.loadPower)}W` : reading.power ? `${Math.round(reading.power)}W` : "—";
      displayUnit = "W";
      displayColor = reading.loadPower !== null && reading.loadPower > (reading.pvPower ?? 0) * 0.8 ? "#ef4444" : "#16a34a";
      break;
    case "dcdc":
      displayValue = reading.current !== null ? `${reading.current.toFixed(1)}A` : reading.voltage ? `${reading.voltage.toFixed(1)}V` : "—";
      displayUnit = reading.current !== null ? "A" : "V";
      displayColor = reading.current !== null && reading.current > 0 ? "var(--color-success)" : "var(--color-ink-faint)";
      break;
    case "load":
      displayValue = reading.loadPower !== null ? `${Math.round(reading.loadPower)}W` : reading.current ? `${reading.current.toFixed(1)}A` : "—";
      displayUnit = reading.loadPower !== null ? "W" : "A";
      displayColor = "var(--color-ink)";
      break;
    case "alternator":
      displayValue = reading.current !== null && reading.current > 0 ? `${reading.current.toFixed(1)}A` : "Idle";
      displayUnit = reading.current !== null && reading.current > 0 ? "A" : "";
      displayColor = reading.current !== null && reading.current > 0 ? "var(--color-success)" : "var(--color-ink-faint)";
      break;
    case "shore":
      displayValue = reading.power !== null && reading.power > 0 ? `${Math.round(reading.power)}W` : "Off";
      displayUnit = reading.power !== null && reading.power > 0 ? "W" : "";
      displayColor = reading.power !== null && reading.power > 0 ? "var(--color-success)" : "var(--color-ink-faint)";
      break;
    case "generator":
      displayValue = reading.power !== null && reading.power > 0 ? `${Math.round(reading.power)}W` : "Off";
      displayUnit = reading.power !== null && reading.power > 0 ? "W" : "";
      displayColor = reading.power !== null && reading.power > 0 ? "#f59e0b" : "var(--color-ink-faint)";
      break;
    default:
      displayValue = reading.voltage ? `${reading.voltage.toFixed(1)}V` : "—";
      displayUnit = "V";
  }

  const minutesSinceUpdate = lastUpdate ? Math.floor((Date.now() - lastUpdate.getTime()) / 60000) : 999;
  const isStale = minutesSinceUpdate > 5;
  const isActuallyLive = hasConnection && !isStale;

  if (!hasConnection) {
    return compact ? null : (
      <span className="text-[8px]" style={{ color: "var(--color-ink-faint)" }}>Not connected</span>
    );
  }

  if (compact) {
    return (
      <div className="flex items-center gap-1">
        <span
          className={`w-1.5 h-1.5 rounded-full ${isActuallyLive ? "animate-pulse" : ""}`}
          style={{ background: isActuallyLive ? displayColor : "var(--color-ink-faint)" }}
        />
        <span className="text-[8px] font-bold" style={{ color: isActuallyLive ? displayColor : "var(--color-ink-faint)" }}>
          {displayValue}
        </span>
      </div>
    );
  }

  return (
    <div
      className="rounded-lg border px-2 py-1 flex items-center gap-1.5"
      style={{ background: `${isActuallyLive ? displayColor : "var(--color-ink-faint)"}08`, borderColor: `${isActuallyLive ? displayColor : "var(--color-surface-border)"}20` }}
    >
      <span
        className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${isActuallyLive ? "animate-pulse" : ""}`}
        style={{ background: isActuallyLive ? displayColor : "var(--color-ink-faint)" }}
      />
      <span className="text-[9px] font-bold" style={{ color: isActuallyLive ? displayColor : "var(--color-ink-faint)" }}>
        {displayValue}
        {displayUnit && <span className="font-semibold ml-0.5">{displayUnit}</span>}
      </span>
      {isStale && (
        <span className="text-[7px] ml-0.5" style={{ color: "var(--color-ink-faint)" }}>
          ({minutesSinceUpdate}m ago)
        </span>
      )}
    </div>
  );
}