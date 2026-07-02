import { useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";

interface HealthRecord {
  score: number;
  recorded_at: string;
}

interface Props {
  threshold?: number;
}

export default function HealthScoreWatcher({ threshold = 50 }: Props) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const lastAlertedRef = useRef<number | null>(null);
  const [trend, setTrend] = useState<"rising" | "falling" | "stable" | null>(null);
  const historyRef = useRef<HealthRecord[]>([]);

  useEffect(() => {
    if (!user) return;

    const checkHealth = async () => {
      try {
        // Fetch last 5 records for trend analysis
        const { data: history } = await supabase
          .from("health_score_history")
          .select("score, recorded_at")
          .eq("user_id", user.id)
          .order("recorded_at", { ascending: false })
          .limit(5);

        if (!history || history.length === 0) return;
        const records = history as HealthRecord[];
        historyRef.current = records;

        const latest = records[0];
        const score = latest.score;
        const recordedAt = new Date(latest.recorded_at).getTime();

        // Trend analysis: compare latest with average of previous 4
        if (records.length >= 3) {
          const previous = records.slice(1);
          const avgPrevious = previous.reduce((s, r) => s + r.score, 0) / previous.length;
          const diff = score - avgPrevious;
          if (diff < -5) setTrend("falling");
          else if (diff > 5) setTrend("rising");
          else setTrend("stable");

          // Predictive alert: if trending down and will cross threshold soon
          if (trend === "falling" && score >= threshold && score < threshold + 15) {
            showToast(
              `Health score trending down (${score}%). Ask Watt before it drops below ${threshold}%.`,
              "warning",
              10000
            );
            lastAlertedRef.current = recordedAt;
            return;
          }
        }

        // Standard threshold alert
        if (score < threshold && lastAlertedRef.current !== recordedAt) {
          lastAlertedRef.current = recordedAt;
          showToast(
            `Health score dropped to ${score}%. Ask Watt what to check first.`,
            "warning",
            8000
          );
        }
      } catch { /* ignore */ }
    };

    checkHealth();
    const interval = setInterval(checkHealth, 60000);
    return () => clearInterval(interval);
  }, [user, threshold, showToast, trend]);

  return null;
}
