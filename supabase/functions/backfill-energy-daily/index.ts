
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

interface DeviceMetric {
  deviceId: string;
  name: string;
  category: string;
  online: boolean;
  metrics: Record<string, unknown>;
}

interface Reading {
  recorded_at: string;
  soc_percent: number | null;
  battery_voltage: number | null;
  battery_current: number | null;
  device_metrics: DeviceMetric[] | null;
  user_id: string;
  system_id: string;
}

Deno.serve(async (req: Request) => {
  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

  try {
    const { system_id, user_id, connection_id } = await req.json();

    if (!system_id || !user_id) {
      return new Response(JSON.stringify({ error: "system_id and user_id required" }), { status: 400 });
    }

    let connId = connection_id;
    if (!connId) {
      const { data: conn } = await supabase
        .from("monitoring_connections")
        .select("id")
        .eq("system_id", system_id)
        .eq("is_active", true)
        .limit(1)
        .maybeSingle();
      connId = conn?.id;
    }

    if (!connId) {
      return new Response(JSON.stringify({ error: "No active connection found" }), { status: 400 });
    }

    // Fetch ALL readings in batches
    let allReadings: Reading[] = [];
    let page = 0;
    const pageSize = 1000;

    while (true) {
      const { data, error: readErr } = await supabase
        .from("monitoring_readings")
        .select("recorded_at, soc_percent, battery_voltage, battery_current, device_metrics, user_id, system_id")
        .eq("user_id", user_id)
        .eq("system_id", system_id)
        .order("recorded_at", { ascending: true })
        .range(page * pageSize, (page + 1) * pageSize - 1);

      if (readErr) {
        return new Response(JSON.stringify({ error: "Read error: " + readErr.message }), { status: 500 });
      }
      if (!data || data.length === 0) break;

      allReadings = allReadings.concat(data as Reading[]);
      if (data.length < pageSize) break;
      page++;
    }

    if (allReadings.length === 0) {
      return new Response(JSON.stringify({ error: "No readings found" }), { status: 200 });
    }

    // Group by day
    const dayMap = new Map<string, Reading[]>();
    for (const r of allReadings) {
      const day = r.recorded_at.slice(0, 10);
      if (!dayMap.has(day)) dayMap.set(day, []);
      dayMap.get(day)!.push(r);
    }

    const days = Array.from(dayMap.entries()).sort((a, b) => a[0].localeCompare(b[0]));
    const dailyRecords: Array<Record<string, unknown>> = [];
    let prevControllerWh = new Map<string, number>();
    const errors: string[] = [];

    for (const [date, dayReadings] of days) {
      const first = dayReadings[0];
      const last = dayReadings[dayReadings.length - 1];

      const controllerResults = computeControllerDeltas(dayReadings, prevControllerWh);

      let solarYieldWh = 0;
      let alternatorChargeWh = 0;
      let shoreChargeWh = 0;

      for (const cc of controllerResults.deltas) {
        if (cc.dailyWh <= 0) continue;
        const nameLower = cc.name.toLowerCase();
        if (nameLower.includes("roof") || nameLower.includes("panel") || nameLower.includes("solar")) {
          solarYieldWh += cc.dailyWh;
        } else if (nameLower.includes("engine") || nameLower.includes("portable") || nameLower.includes("alternator") || nameLower.includes("dc")) {
          alternatorChargeWh += cc.dailyWh;
        } else if (nameLower.includes("shore") || nameLower.includes("240v")) {
          shoreChargeWh += cc.dailyWh;
        } else {
          solarYieldWh += cc.dailyWh;
        }
      }

      prevControllerWh = controllerResults.endWh;

      let minSoc: number | null = null;
      let maxSoc: number | null = null;
      let minVoltage: number | null = null;
      let maxVoltage: number | null = null;
      let minTemp: number | null = null;
      let maxTemp: number | null = null;

      for (const r of dayReadings) {
        if (r.soc_percent != null) {
          if (minSoc == null || r.soc_percent < minSoc) minSoc = r.soc_percent;
          if (maxSoc == null || r.soc_percent > maxSoc) maxSoc = r.soc_percent;
        }
        if (r.battery_voltage != null) {
          if (minVoltage == null || r.battery_voltage < minVoltage) minVoltage = r.battery_voltage;
          if (maxVoltage == null || r.battery_voltage > maxVoltage) maxVoltage = r.battery_voltage;
        }
        if (r.device_metrics) {
          for (const dm of r.device_metrics) {
            const t = Number(dm.metrics?.temperature ?? NaN);
            if (!isNaN(t)) {
              if (minTemp == null || t < minTemp) minTemp = t;
              if (maxTemp == null || t > maxTemp) maxTemp = t;
            }
          }
        }
      }

      let netAh = 0;
      let peakChargeA: number | null = null;
      let peakDischargeA: number | null = null;

      for (let i = 1; i < dayReadings.length; i++) {
        const prev = dayReadings[i - 1];
        const curr = dayReadings[i];
        if (prev.battery_current != null && curr.battery_current != null) {
          const deltaSec = (new Date(curr.recorded_at).getTime() - new Date(prev.recorded_at).getTime()) / 1000;
          if (deltaSec > 0 && deltaSec <= 3600) {
            netAh += ((prev.battery_current + curr.battery_current) / 2 * deltaSec) / 3600;
          }
        }
        if (curr.battery_current != null) {
          if (curr.battery_current > 0 && (peakChargeA == null || curr.battery_current > peakChargeA)) {
            peakChargeA = curr.battery_current;
          }
          if (curr.battery_current < 0 && (peakDischargeA == null || curr.battery_current < peakDischargeA)) {
            peakDischargeA = curr.battery_current;
          }
        }
      }

      dailyRecords.push({
        user_id,
        system_id,
        connection_id: connId,
        date,
        solar_yield_wh: Math.round(solarYieldWh),
        alternator_charge_wh: Math.round(alternatorChargeWh),
        shore_charge_wh: Math.round(shoreChargeWh),
        min_soc: minSoc != null ? Number(minSoc.toFixed(1)) : null,
        max_soc: maxSoc != null ? Number(maxSoc.toFixed(1)) : null,
        min_voltage: minVoltage != null ? Number(minVoltage.toFixed(2)) : null,
        max_voltage: maxVoltage != null ? Number(maxVoltage.toFixed(2)) : null,
        net_ah: Number(netAh.toFixed(2)),
        peak_charge_a: peakChargeA != null ? Number(peakChargeA.toFixed(2)) : null,
        peak_discharge_a: peakDischargeA != null ? Number(Math.abs(peakDischargeA).toFixed(2)) : null,
        battery_temp_min_c: minTemp != null ? Number(minTemp.toFixed(1)) : null,
        battery_temp_max_c: maxTemp != null ? Number(maxTemp.toFixed(1)) : null,
      });
    }

    // Upsert using column names for onConflict
    let upserted = 0;
    for (const rec of dailyRecords) {
      const { error: upsertErr } = await supabase
        .from("monitoring_energy_daily")
        .upsert(rec, { onConflict: "user_id, system_id, connection_id, date" });

      if (upsertErr) {
        errors.push(`${rec.date}: ${upsertErr.message}`);
      } else {
        upserted++;
      }
    }

    return new Response(JSON.stringify({
      success: true,
      days_processed: upserted,
      errors: errors.length > 0 ? errors : undefined,
      total_readings: allReadings.length,
      connection_id: connId,
      date_range: days.length > 0 ? `${days[0][0]} to ${days[days.length - 1][0]}` : "none",
      daily_breakdown: dailyRecords.map(r => ({
        date: r.date,
        solar_wh: r.solar_yield_wh,
        alt_wh: r.alternator_charge_wh,
        soc_range: r.min_soc != null && r.max_soc != null ? `${r.min_soc}%–${r.max_soc}%` : null,
      })),
    }), { status: 200 });

  } catch (e) {
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), { status: 500 });
  }
});

interface ControllerCumulative {
  deviceId: string;
  name: string;
  firstWh: number;
  lastWh: number;
  dailyWh: number;
}

function computeControllerDeltas(
  dayReadings: Reading[],
  prevEndWh: Map<string, number>,
): { deltas: ControllerCumulative[]; endWh: Map<string, number> } {
  const first = dayReadings[0];
  const last = dayReadings[dayReadings.length - 1];

  if (!first?.device_metrics || !last?.device_metrics) {
    return { deltas: [], endWh: prevEndWh };
  }

  const result: ControllerCumulative[] = [];
  const endWh = new Map<string, number>();

  for (const lastDm of last.device_metrics) {
    const cat = (lastDm.category ?? "").toLowerCase();
    if (!cat.includes("controller") && !cat.includes("dc-dc") && !cat.includes("dcdc") && !cat.includes("mppt") && !cat.includes("charger")) continue;

    const lastVal = Number(lastDm.metrics?.totalKwhGenerated ?? 0);
    if (lastVal <= 0) continue;

    endWh.set(lastDm.deviceId, lastVal);

    const prevVal = prevEndWh.get(lastDm.deviceId) ?? null;

    if (prevVal != null && prevVal > 0) {
      const dailyWh = Math.max(0, lastVal - prevVal);
      result.push({
        deviceId: lastDm.deviceId,
        name: lastDm.name || "Unknown",
        firstWh: prevVal,
        lastWh: lastVal,
        dailyWh: Math.round(dailyWh),
      });
    } else {
      const firstDm = first.device_metrics.find((dm) => dm.deviceId === lastDm.deviceId);
      if (firstDm) {
        const firstVal = Number(firstDm.metrics?.totalKwhGenerated ?? 0);
        const dailyWh = Math.max(0, lastVal - firstVal);
        result.push({
          deviceId: lastDm.deviceId,
          name: lastDm.name || "Unknown",
          firstWh: firstVal,
          lastWh: lastVal,
          dailyWh: Math.round(dailyWh),
        });
      }
    }
  }

  return { deltas: result, endWh };
}
