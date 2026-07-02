/**
 * LiveIndicator — Pulsing "live" dot with timestamp
 *
 * Features:
 *   - Pulsing green dot
 *   - "Updated Xm ago" text
 *   - Fades in and out subtly
 */

interface Props {
  lastUpdated?: string | null;
  className?: string;
}

function timeAgo(isoString: string | null): string {
  if (!isoString) return "Offline";
  const diff = Date.now() - new Date(isoString).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export default function LiveIndicator({ lastUpdated, className = "" }: Props) {
  const timeText = timeAgo(lastUpdated);
  const isRecent = lastUpdated ? Date.now() - new Date(lastUpdated).getTime() < 300000 : false;

  return (
    <div className={`flex items-center gap-1.5 ${className}`}>
      <div className="relative flex items-center justify-center">
        {isRecent && (
          <div
            className="absolute w-3 h-3 rounded-full animate-ping"
            style={{ background: "var(--color-success)", opacity: 0.3 }}
          />
        )}
        <div
          className="w-2 h-2 rounded-full"
          style={{
            background: isRecent ? "var(--color-success)" : "var(--color-ink-faint)",
            boxShadow: isRecent ? "0 0 6px var(--color-success)" : "none",
          }}
        />
      </div>
      <span className="text-[10px] font-semibold" style={{ color: isRecent ? "var(--color-success)" : "var(--color-ink-faint)" }}>
        {isRecent ? "Live" : timeText}
      </span>
    </div>
  );
}