/**
 * SafetyHealthPanel — Safety Mode + Security Health Score
 *
 * Shows safety mode status, security health score badge,
 * and recent alerts from safety_alert_suggestions.
 */

import { useSafetyMode } from "@/hooks/useSafetyMode";
import { useSecurityHealthScore } from "@/hooks/useSecurityHealthScore";
import { useAuth } from "@/contexts/AuthContext";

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
  okBg: "color-mix(in srgb, var(--color-success) 6%, transparent)",
  critical: "var(--color-danger)",
  criticalBg: "color-mix(in srgb, var(--color-danger) 6%, transparent)",
};

export default function SafetyHealthPanel() {
  const { user } = useAuth();
  const safety = useSafetyMode(user?.id);
  const { score, loading: scoreLoading } = useSecurityHealthScore();

  const hasContent = safety.isActive || (score && !scoreLoading);
  if (!hasContent) return null;

  const categoryColor = (() => {
    if (!score) return P.inkFaint;
    switch (score.category) {
      case "excellent": return P.ok;
      case "good": return "#0891b2";
      case "fair": return P.aText;
      case "poor": return "#f97316";
      case "critical": return P.critical;
      default: return P.inkFaint;
    }
  })();

  const categoryBg = (() => {
    if (!score) return P.aSoft;
    switch (score.category) {
      case "excellent": return P.okBg;
      case "good": return "rgba(8,145,178,0.06)";
      case "fair": return P.aSoft;
      case "poor": return "rgba(249,115,22,0.06)";
      case "critical": return P.criticalBg;
      default: return P.aSoft;
    }
  })();

  return (
    <div className="rounded-2xl border overflow-hidden" style={{ background: P.bg, borderColor: P.border }}>
      <div className="p-4 border-b" style={{ borderColor: P.border }}>
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 flex items-center justify-center rounded-xl" style={{ background: P.aLight }}>
            <i className="ri-shield-check-line text-lg" style={{ color: P.a }} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-extrabold" style={{ color: P.ink }}>Safety &amp; Security</p>
            <p className="text-[10px]" style={{ color: P.inkFaint }}>
              {safety.isActive ? "Safety Mode active" : score ? `Health score: ${score.score}/${score.maxScore}` : "Check your status"}
            </p>
          </div>
        </div>
      </div>

      {/* Safety Mode status */}
      {safety.isActive && (
        <div className="px-4 pt-3">
          <div className="flex items-center gap-2 p-2.5 rounded-xl" style={{ background: P.criticalBg }}>
            <div className="w-6 h-6 flex items-center justify-center rounded-md flex-shrink-0" style={{ background: `${P.critical}10` }}>
              <i className="ri-shield-flash-line text-[10px]" style={{ color: P.critical }} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[11px] font-bold" style={{ color: P.critical }}>Safety Mode Active</p>
              <p className="text-[10px]" style={{ color: P.inkMuted }}>
                Profile private · Messages blocked · {safety.formatCooldown() ? `Cooldown: ${safety.formatCooldown()}` : "Ready to deactivate"}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Security health score */}
      {score && !scoreLoading && (
        <div className="px-4 py-3">
          <div className="flex items-center gap-3 mb-2">
            <span
              className="text-2xl font-black"
              style={{ color: categoryColor }}
            >
              {score.score}
            </span>
            <span
              className="text-[9px] font-black px-1.5 py-0.5 rounded-full"
              style={{ background: categoryBg, color: categoryColor }}
            >
              {score.category}
            </span>
            <span className="text-[9px] ml-auto" style={{ color: P.inkFaint }}>/ {score.maxScore}</span>
          </div>

          {/* Top 3 recommendations */}
          {score.recommendations.length > 0 && (
            <div className="flex flex-col gap-1">
              {score.recommendations.slice(0, 2).map((rec) => (
                <div key={rec} className="flex items-start gap-1.5">
                  <i className="ri-arrow-right-line text-[9px] mt-0.5 flex-shrink-0" style={{ color: P.aText }} />
                  <p className="text-[10px]" style={{ color: P.inkMuted }}>{rec}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <a
        href="/security"
        className="block w-full text-center py-2.5 text-[10px] font-bold cursor-pointer"
        style={{ color: P.aText }}
      >
        Security Settings <i className="ri-arrow-right-line text-[9px]" />
      </a>
    </div>
  );
}