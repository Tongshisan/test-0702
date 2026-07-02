/**
 * useMonitoringAnomalies
 * Calls the monitoring-learn-trigger edge function to detect system anomalies
 * and return relevant learn/troubleshoot nudges.
 */
import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { safeParseJson } from "@/lib/safeStorage";

export interface MonitoringAnomaly {
  type: string;
  severity: "info" | "warning" | "critical";
  title: string;
  description: string;
  learnUrl: string;
  learnLabel: string;
  icon: string;
}

const CACHE_KEY = "monitoring_anomalies_v1";
const CACHE_TTL = 30 * 60 * 1000; // 30 min

interface CacheEntry {
  anomalies: MonitoringAnomaly[];
  systemId: string;
  ts: number;
}

function readCache(systemId: string): MonitoringAnomaly[] | null {
  const raw = localStorage.getItem(CACHE_KEY);
  const entry = safeParseJson(raw, null) as CacheEntry | null;
  if (!entry || entry.systemId !== systemId) return null;
  if (Date.now() - entry.ts > CACHE_TTL) return null;
  return entry.anomalies;
}

function writeCache(systemId: string, anomalies: MonitoringAnomaly[]) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ anomalies, systemId, ts: Date.now() }));
  } catch { /* noop */ }
}

export function useMonitoringAnomalies(systemId: string | null, systemVoltage: string | null) {
  const { user } = useAuth();
  const [anomalies, setAnomalies] = useState<MonitoringAnomaly[]>([]);
  const [loading, setLoading] = useState(false);
  const [hasData, setHasData] = useState(false);

  useEffect(() => {
    if (!user || !systemId) {
      setAnomalies([]);
      return;
    }

    // Check cache first
    const cached = readCache(systemId);
    if (cached) {
      setAnomalies(cached);
      setHasData(true);
      return;
    }

    setLoading(true);
    supabase.functions.invoke("monitoring-learn-trigger", {
      body: { systemId, systemVoltage: systemVoltage ?? "12" },
    }).then(({ data, error }) => {
      if (!error && data) {
        const anoms = (data.anomalies as MonitoringAnomaly[]) ?? [];
        setAnomalies(anoms);
        setHasData(data.hasData ?? false);
        writeCache(systemId, anoms);
      }
      setLoading(false);
    }).catch(() => setLoading(false));
  }, [user, systemId, systemVoltage]);

  return { anomalies, loading, hasData };
}
