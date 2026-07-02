import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

interface SafetyPrediction {
  id: string;
  risk_score: number;
  risk_level: string;
  signals: string[];
  recommendation: string;
  nudge_text: string;
  created_at: string;
}

export default function ProactiveSafetyNudge() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [prediction, setPrediction] = useState<SafetyPrediction | null>(null);
  const [loading, setLoading] = useState(true);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (!user) return;
    checkPrediction();
  }, [user]);

  const checkPrediction = async () => {
    setLoading(true);

    // Check for recent unshown predictions
    const { data } = await supabase
      .from("predictive_safety_log")
      .select("*")
      .eq("user_id", user!.id)
      .eq("nudge_shown", false)
      .eq("nudge_dismissed", false)
      .gte("risk_score", 40)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (data) {
      setPrediction(data as SafetyPrediction);
      // Mark as shown
      await supabase
        .from("predictive_safety_log")
        .update({ nudge_shown: true })
        .eq("id", data.id);
    }

    setLoading(false);
  };

  const dismissNudge = async () => {
    if (!prediction) return;
    await supabase
      .from("predictive_safety_log")
      .update({ nudge_dismissed: true })
      .eq("id", prediction.id);
    setDismissed(true);
  };

  const takeAction = async (action: string) => {
    if (!prediction) return;
    await supabase
      .from("predictive_safety_log")
      .update({ user_action: action, nudge_dismissed: true })
      .eq("id", prediction.id);
    setDismissed(true);

    switch (action) {
      case "safety_mode":
        navigate("/profile?tab=settings");
        break;
      case "privacy_review":
        navigate("/profile?tab=settings");
        break;
      case "block_review":
        navigate("/profile?tab=settings");
        break;
    }
  };

  if (loading || !prediction || dismissed) return null;

  const getRiskColor = () => {
    if (prediction.risk_score >= 60) return "#dc2626";
    if (prediction.risk_score >= 40) return "#e8a020";
    return "#6b7c6e";
  };

  const getRiskBg = () => {
    if (prediction.risk_score >= 60) return "rgba(220,38,38,0.06)";
    if (prediction.risk_score >= 40) return "rgba(232,160,32,0.06)";
    return "rgba(107,124,110,0.06)";
  };

  const getRiskBorder = () => {
    if (prediction.risk_score >= 60) return "rgba(220,38,38,0.15)";
    if (prediction.risk_score >= 40) return "rgba(232,160,32,0.15)";
    return "rgba(107,124,110,0.15)";
  };

  return (
    <div
      className="rounded-2xl border p-4 mb-4"
      style={{ background: getRiskBg(), borderColor: getRiskBorder() }}
    >
      <div className="flex items-start gap-3">
        <div
          className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0"
          style={{ background: `${getRiskColor()}15` }}
        >
          <i className="ri-shield-flash-line text-lg" style={{ color: getRiskColor() }} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <p className="text-sm font-bold" style={{ color: "#1c2b1e" }}>
              Safety Check-In
            </p>
            <span
              className="text-[9px] font-black px-1.5 py-0.5 rounded-full"
              style={{ background: `${getRiskColor()}15`, color: getRiskColor() }}
            >
              {prediction.risk_level.toUpperCase()} RISK
            </span>
          </div>
          <p className="text-xs mb-3" style={{ color: "#6b7c6e" }}>
            {prediction.nudge_text}
          </p>

          {prediction.signals.length > 0 && (
            <div className="flex flex-wrap gap-1 mb-3">
              {prediction.signals.map((signal, i) => (
                <span
                  key={i}
                  className="text-[9px] px-2 py-0.5 rounded-full"
                  style={{ background: "#e0dbd0", color: "#6b7c6e" }}
                >
                  {signal}
                </span>
              ))}
            </div>
          )}

          <div className="flex gap-2 flex-wrap">
            {prediction.recommendation === "safety_mode" && (
              <button
                onClick={() => takeAction("safety_mode")}
                className="px-3 py-1.5 rounded-lg text-xs font-bold text-white cursor-pointer whitespace-nowrap"
                style={{ background: "#dc2626" }}
              >
                <i className="ri-shield-flash-line mr-1" />
                Activate Safety Mode
              </button>
            )}
            {prediction.recommendation === "privacy_review" && (
              <button
                onClick={() => takeAction("privacy_review")}
                className="px-3 py-1.5 rounded-lg text-xs font-bold text-white cursor-pointer whitespace-nowrap"
                style={{ background: "#e8a020" }}
              >
                <i className="ri-settings-3-line mr-1" />
                Review Privacy Settings
              </button>
            )}
            <button
              onClick={dismissNudge}
              className="px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap"
              style={{ background: "transparent", color: "#9aab9d", border: "1px solid #e0dbd0" }}
            >
              Dismiss
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}