interface HistoryEntry {
  location: string;
  month: number;
  coveragePercent: number;
  verdict: "great" | "ok" | "tight" | "insufficient";
  checkedAt: string;
  lat: number;
  lon: number;
}

interface TripModeHistoryProps {
  history: HistoryEntry[];
  onRerun: (entry: HistoryEntry) => void;
}

const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const verdictConfig = {
  great: { color: "#22c55e", label: "Great", icon: "ri-checkbox-circle-fill" },
  ok: { color: "#fbbf24", label: "OK", icon: "ri-checkbox-circle-line" },
  tight: { color: "#f97316", label: "Tight", icon: "ri-alert-line" },
  insufficient: { color: "#f43f5e", label: "Insufficient", icon: "ri-close-circle-line" },
};

export default function TripModeHistory({ history, onRerun }: TripModeHistoryProps) {
  if (history.length === 0) return null;

  return (
    <div
      className="rounded-2xl overflow-hidden"
      style={{ background: "#fff", border: "1px solid #e0dbd0" }}
    >
      {/* Header */}
      <div
        className="px-5 py-4 border-b flex items-center gap-2.5"
        style={{ borderColor: "#f0ece4", background: "#faf8f4" }}
      >
        <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: "#a78bfa12", border: "1px solid #a78bfa25" }}>
          <i className="ri-history-line text-sm" style={{ color: "#a78bfa" }} />
        </div>
        <div>
          <p className="text-sm font-black" style={{ color: "#1c2b1e" }}>Recent Checks</p>
          <p className="text-[10px]" style={{ color: "#a0b0a4" }}>Tap to re-run any destination</p>
        </div>
      </div>

      <div className="p-4 flex flex-col gap-2">
        {history.map((entry, i) => {
          const config = verdictConfig[entry.verdict];
          const cityName = entry.location.split(",")[0].trim();
          const timeAgo = (() => {
            const diff = Date.now() - new Date(entry.checkedAt).getTime();
            const mins = Math.floor(diff / 60000);
            const hours = Math.floor(diff / 3600000);
            const days = Math.floor(diff / 86400000);
            if (mins < 60) return `${mins}m ago`;
            if (hours < 24) return `${hours}h ago`;
            return `${days}d ago`;
          })();

          return (
            <button
              key={i}
              onClick={() => onRerun(entry)}
              className="flex items-center gap-3 p-3 rounded-xl text-left cursor-pointer transition-all group"
              style={{ background: "#f8f6f1", border: "1px solid #e8e3da" }}
            >
              {/* Verdict icon */}
              <div
                className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0"
                style={{ background: `${config.color}12`, border: `1px solid ${config.color}25` }}
              >
                <i className={`${config.icon} text-sm`} style={{ color: config.color }} />
              </div>

              {/* Info */}
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold truncate" style={{ color: "#1c2b1e" }}>{cityName}</p>
                <p className="text-[10px]" style={{ color: "#a0b0a4" }}>
                  {MONTHS_SHORT[entry.month - 1]} · {entry.coveragePercent}% coverage · {timeAgo}
                </p>
              </div>

              {/* Coverage bar */}
              <div className="flex flex-col items-end gap-1 flex-shrink-0">
                <span className="text-[10px] font-bold" style={{ color: config.color }}>
                  {config.label}
                </span>
                <div className="w-16 h-1.5 rounded-full" style={{ background: "#e8e3da" }}>
                  <div
                    className="h-1.5 rounded-full"
                    style={{ width: `${Math.min(entry.coveragePercent, 100)}%`, background: config.color }}
                  />
                </div>
              </div>

              {/* Re-run arrow */}
              <div className="w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity" style={{ background: "#f0ece4" }}>
                <i className="ri-refresh-line text-xs" style={{ color: "#6b7c6e" }} />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
