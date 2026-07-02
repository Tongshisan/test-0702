import { useNavigate } from "react-router-dom";
import { useWatt } from "@/contexts/WattContext";

interface Props {
  todayQuestionsAnswered?: number;
  userHasBuild?: boolean;
}

export default function WattCommunityNudge({ todayQuestionsAnswered = 23, userHasBuild = true }: Props) {
  const navigate = useNavigate();
  const { openWatt } = useWatt();

  return (
    <div className="rounded-2xl border overflow-hidden mb-4" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
      <div className="p-4" style={{ borderBottom: "1px solid var(--color-border)" }}>
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-build) 15%, transparent)" }}>
            <i className="ri-robot-line text-xs" style={{ color: "var(--color-build)" }} />
          </div>
          <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Watt in the Community</span>
        </div>
      </div>

      <div className="p-4 flex flex-col gap-3">
        {/* Stats */}
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1.5">
            <i className="ri-chat-smile-3-line text-xs" style={{ color: "var(--color-build)" }} />
            <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{todayQuestionsAnswered}</span>
            <span className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>questions answered today</span>
          </div>
          <div className="flex items-center gap-1.5">
            <i className="ri-time-line text-xs" style={{ color: "var(--color-build)" }} />
            <span className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>Avg response: 8 seconds</span>
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-col gap-2">
          <button
            onClick={() => openWatt()}
            className="flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold text-white transition-all cursor-pointer whitespace-nowrap"
            style={{ background: "var(--color-build)" }}
          >
            <i className="ri-robot-line" />
            Ask Watt First
          </button>
          <button
            onClick={() => navigate("/community?modal=ask")}
            className="flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer whitespace-nowrap"
            style={{ borderColor: "var(--color-surface-border)", color: "var(--color-ink-muted)", background: "var(--color-surface-subtle)" }}
          >
            <i className="ri-question-answer-line" />
            Ask the Community
          </button>
        </div>

        {/* Contextual tip */}
        <div className="flex items-start gap-2 px-3 py-2.5 rounded-xl" style={{ background: "color-mix(in srgb, var(--color-build) 6%, transparent)", border: "1px solid color-mix(in srgb, var(--color-build) 15%, transparent)" }}>
          <i className="ri-lightbulb-line text-[10px] mt-0.5 flex-shrink-0" style={{ color: "var(--color-build)" }} />
          <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
            {userHasBuild
              ? "Watt knows your exact build. Quick questions get instant answers. Save the community for discussions and deep dives."
              : "Set up your rig first and Watt will give you personalized answers based on your exact components."}
          </p>
        </div>
      </div>
    </div>
  );
}