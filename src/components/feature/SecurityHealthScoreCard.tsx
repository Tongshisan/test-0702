import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useSecurityHealthScore } from "@/hooks/useSecurityHealthScore";

const CATEGORY_COLORS = {
  excellent: { bg: "#dcfce7", text: "#166534", ring: "var(--color-success)", label: "Excellent" },
  good: { bg: "#dbeafe", text: "#1e40af", ring: "#3b82f6", label: "Good" },
  fair: { bg: "#fef3c7", text: "#92400e", ring: "#f59e0b", label: "Fair" },
  poor: { bg: "#fee2e2", text: "#991b1b", ring: "var(--color-danger)", label: "Poor" },
  critical: { bg: "#fee2e2", text: "#7f1d1d", ring: "#dc2626", label: "Critical" },
};

function ProgressRing({ score, max, color }: { score: number; max: number; color: string }) {
  const radius = 28;
  const circumference = 2 * Math.PI * radius;
  const progress = (score / max) * circumference;

  return (
    <div className="relative w-16 h-16 flex items-center justify-center flex-shrink-0">
      <svg className="w-16 h-16 -rotate-90" viewBox="0 0 64 64">
        <circle cx="32" cy="32" r={radius} fill="none" stroke="#e8e3da" strokeWidth="4" />
        <circle
          cx="32"
          cy="32"
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={`${progress} ${circumference}`}
          style={{ transition: "stroke-dasharray 0.6s ease" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-sm font-black" style={{ color }}>{score}</span>
        <span className="text-[8px] font-bold" style={{ color: "#9aab9d" }}>/100</span>
      </div>
    </div>
  );
}

export default function SecurityHealthScoreCard() {
  const { score, loading, recalculate } = useSecurityHealthScore();
  const navigate = useNavigate();
  const [showDetails, setShowDetails] = useState(false);

  if (loading) {
    return (
      <div className="rounded-2xl border p-5" style={{ background: "#fff", borderColor: "#e0dbd0" }}>
        <div className="flex items-center gap-3">
          <div className="w-16 h-16 rounded-full animate-pulse" style={{ background: "#f0ece4" }} />
          <div className="flex-1 space-y-2">
            <div className="h-4 w-32 rounded animate-pulse" style={{ background: "#f0ece4" }} />
            <div className="h-3 w-48 rounded animate-pulse" style={{ background: "#f0ece4" }} />
          </div>
        </div>
      </div>
    );
  }

  if (!score) return null;

  const colors = CATEGORY_COLORS[score.category];
  const topRec = score.recommendations[0];

  return (
    <div className="rounded-2xl border overflow-hidden" style={{ background: "#fff", borderColor: "#e0dbd0" }}>
      {/* Header */}
      <div className="flex items-center gap-4 p-5">
        <ProgressRing score={score.score} max={score.maxScore} color={colors.ring} />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-sm font-black" style={{ color: "#1c2b1e" }}>Security Health</span>
            <span
              className="text-[10px] font-bold px-2 py-0.5 rounded-full"
              style={{ background: colors.bg, color: colors.text }}
            >
              {colors.label}
            </span>
          </div>
          <p className="text-xs" style={{ color: "#6b7c6e" }}>
            {score.score >= 80
              ? "Your account is well-protected. Great work!"
              : score.score >= 50
                ? `${score.recommendations.length} recommendation${score.recommendations.length !== 1 ? "s" : ""} to improve your security`
                : "Your account needs attention. Take action now."}
          </p>
        </div>
        <button
          onClick={() => setShowDetails(!showDetails)}
          className="w-8 h-8 flex items-center justify-center rounded-xl cursor-pointer flex-shrink-0 transition-all"
          style={{ background: "#f8f6f1", color: "#6b7c6e" }}
        >
          <i className={`ri-${showDetails ? "arrow-up-s-line" : "arrow-down-s-line"} text-sm`} />
        </button>
      </div>

      {/* Quick action */}
      {topRec && (
        <div className="px-5 pb-3">
          <div className="flex items-start gap-2 p-3 rounded-xl" style={{ background: colors.bg, border: `1px solid ${colors.ring}20` }}>
            <i className="ri-shield-check-line text-sm flex-shrink-0 mt-0.5" style={{ color: colors.text }} />
            <p className="text-xs flex-1" style={{ color: colors.text }}>{topRec}</p>
            <button
              onClick={() => navigate("/profile?tab=security")}
              className="text-[10px] font-bold px-2.5 py-1 rounded-lg cursor-pointer whitespace-nowrap flex-shrink-0"
              style={{ background: colors.ring, color: "#fff" }}
            >
              Fix Now
            </button>
          </div>
        </div>
      )}

      {/* Expanded details */}
      {showDetails && (
        <div className="px-5 pb-4 border-t" style={{ borderColor: "#f0ece4" }}>
          <div className="pt-3 grid grid-cols-2 gap-2">
            {Object.entries(score.breakdown).map(([key, item]) => {
              const labels: Record<string, string> = {
                twoFactor: "2FA Enabled",
                loginAlerts: "Login Alerts",
                privacyConfigured: "Privacy Set",
                safetyModeUsed: "Safety Mode Used",
                auditClean: "No Critical Alerts",
                e2eeEnabled: "E2EE Active",
                profileComplete: "Profile Complete",
                emailVerified: "Email Verified",
              };
              return (
                <div key={key} className="flex items-center gap-2 p-2 rounded-lg" style={{ background: item.enabled || item.complete || item.clean || item.used || item.verified ? "rgba(34,197,94,0.06)" : "rgba(239,68,68,0.06)" }}>
                  <i className={`${item.enabled || item.complete || item.clean || item.used || item.verified ? "ri-check-line" : "ri-close-line"} text-xs`} style={{ color: item.enabled || item.complete || item.clean || item.used || item.verified ? "#16a34a" : "#dc2626" }} />
                  <span className="text-[10px] font-semibold" style={{ color: "#1c2b1e" }}>{labels[key]}</span>
                  <span className="text-[10px] ml-auto font-bold" style={{ color: item.enabled || item.complete || item.clean || item.used || item.verified ? "#16a34a" : "#dc2626" }}>
                    +{item.points}
                  </span>
                </div>
              );
            })}
          </div>
          <button
            onClick={recalculate}
            className="mt-3 w-full py-2 rounded-xl text-xs font-bold cursor-pointer"
            style={{ background: "#f8f6f1", color: "#6b7c6e", border: "1px solid #e0dbd0" }}
          >
            <i classri-refresh-line className="ri-refresh-line mr-1" /> Recalculate Score
          </button>
        </div>
      )}
    </div>
  );
}