import { useStreak } from "@/components/feature/StreakTracker";

interface Props {
  compact?: boolean;
}

export default function StreakWidget({ compact = false }: Props) {
  const { streak } = useStreak();

  if (compact) {
    return (
      <div className="flex items-center gap-2">
        <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: "rgba(249,115,22,0.1)" }}>
          <i className="ri-fire-line text-sm" style={{ color: "var(--color-warning)" }} />
        </div>
        <div>
          <p className="text-xs font-bold text-stone-700">
            {streak.currentStreak > 0 ? `${streak.currentStreak}-day streak` : "Start streak"}
          </p>
          <p className="text-[9px] text-stone-400">{streak.totalCheckIns} check-ins total</p>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-stone-200 bg-white p-4">
      <div className="flex items-center gap-3 mb-3">
        <div className="w-10 h-10 flex items-center justify-center rounded-xl" style={{ background: "rgba(249,115,22,0.1)" }}>
          <i className="ri-fire-line text-lg" style={{ color: "var(--color-warning)" }} />
        </div>
        <div>
          <p className="text-sm font-bold text-stone-800">Learning Streak</p>
          <p className="text-[10px] text-stone-400">
            {streak.currentStreak > 0
              ? `${streak.currentStreak} days in a row — best: ${streak.longestStreak}`
              : "Read something today to start your streak"}
          </p>
        </div>
      </div>
      <div className="flex gap-1">
        {[7, 30, 60, 90, 180, 365].map((m) => (
          <div key={m} className="flex-1 flex flex-col items-center gap-1">
            <div
              className="w-full h-1.5 rounded-full"
              style={{
                background: streak.currentStreak >= m ? "var(--color-warning)" : "#e0dbd0",
                opacity: streak.currentStreak >= m ? 1 : 0.4,
              }}
            />
            <span className="text-[8px] font-bold" style={{ color: streak.currentStreak >= m ? "var(--color-warning)" : "#a0b0a4" }}>
              {m}d
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}