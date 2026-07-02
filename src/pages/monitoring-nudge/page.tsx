import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useMonitoringAnomalies } from "@/hooks/useMonitoringAnomalies";
import { useAuth } from "@/contexts/AuthContext";
import { safeParseJson } from "@/lib/safeStorage";

/**
 * MonitoringNudge — Silent background component that checks for system anomalies
 * and redirects to learn content when issues are detected.
 * Not a page — used as a background hook/utility.
 */

export function useMonitoringNudgeRedirect() {
  const { user } = useAuth();
  const navigate = useNavigate();

  // Get active system info from localStorage
  const getActiveSystem = () => {
    try {
      const stored = localStorage.getItem("active_system_id");
      return stored;
    } catch { return null; }
  };

  const systemId = getActiveSystem();
  const { anomalies, hasData } = useMonitoringAnomalies(systemId, "12");

  useEffect(() => {
    if (!user || !hasData || anomalies.length === 0) return;

    // Only redirect if we have critical anomalies
    const criticalAnomalies = anomalies.filter((a) => a.severity === "critical" || a.severity === "warning");
    if (criticalAnomalies.length === 0) return;

    // Store the anomaly in session storage for the learn page to pick up
    sessionStorage.setItem("monitoring_nudge", JSON.stringify({
      anomalies: criticalAnomalies,
      timestamp: Date.now(),
    }));
  }, [user, hasData, anomalies]);

  return { anomalies, hasData };
}

export default function MonitoringNudgePage() {
  const navigate = useNavigate();

  useEffect(() => {
    // Check for stored nudge and redirect
    const stored = sessionStorage.getItem("monitoring_nudge");
    if (stored) {
      const data = safeParseJson(stored, null) as Record<string, unknown> | null;
      // Clear after reading
      sessionStorage.removeItem("monitoring_nudge");
      
      if (data?.anomalies?.length > 0) {
        const firstAnomaly = (data as any).anomalies[0];
        if (firstAnomaly.learnUrl) {
          navigate(firstAnomaly.learnUrl);
          return;
        }
      }
    }
    
    // Default redirect to dashboard
    navigate("/");
  }, [navigate]);

  return null;
}