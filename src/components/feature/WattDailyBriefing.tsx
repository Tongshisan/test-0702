import { useState } from "react";
import { Link } from "react-router-dom";
import { useWattDailyBriefing } from "@/hooks/useWattDailyBriefing";

const typeColor: Record<string, { bg: string; border: string; icon: string }> = {
  alert: { bg: "rgba(239,68,68,0.04)", border: "rgba(239,68,68,0.15)", icon: "#ef4444" },
  suggestion: { bg: "rgba(249,115,22,0.04)", border: "rgba(249,115,22,0.15)", icon: "#f97316" },
  info: { bg: "rgba(6,182,212,0.04)", border: "rgba(6,182,212,0.15)", icon: "#06b6d4" },
  task: { bg: "rgba(26,92,58,0.04)", border: "rgba(26,92,58,0.15)", icon: "var(--color-learn)" },
  weather: { bg: "rgba(139,92,246,0.04)", border: "rgba(139,92,246,0.15)", icon: "#8b5cf6" },
};

export default function WattDailyBriefing() {
  const { items, hasUnread, dismiss, refresh } = useWattDailyBriefing();
  const [expanded, setExpanded] = useState(true);

  if (items.length === 0) return null;

  return (
    <div className="rounded-2xl border overflow-hidden mb-3" style={{ background: "#fff", borderColor: "#e8e3da" }}>
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between px-4 py-3 cursor-pointer"
      >
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 flex items-center justify-center rounded-lg" style={{ background: "rgba(34,197,94,0.1)" }}>
            <i className="ri-sparkling-line text-xs" style={{ color: "#22c55e" }} />
          </div>
          <p className="text-xs font-bold" style={{ color: "#1c2b1e" }}>
            Daily Briefing
            {hasUnread && (
              <span className="ml-1.5 text-[9px] px-1.5 py-0.5 rounded-full font-black" style={{ background: "#ef4444", color: "#fff" }}>
                {items.length}
              </span>
            )}
          </p>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={(e) => { e.stopPropagation(); refresh(); }}
            className="w-6 h-6 flex items-center justify-center rounded-lg cursor-pointer"
            style={{ color: "#a0a89e" }}
          >
            <i className="ri-refresh-line text-xs" />
          </button>
          <i className={expanded ? "ri-arrow-up-s-line text-xs" : "ri-arrow-down-s-line text-xs"} style={{ color: "#a0a89e" }} />
        </div>
      </button>

      {expanded && (
        <div className="px-3 pb-3 flex flex-col gap-2">
          {items.map((item) => {
            const colors = typeColor[item.type] ?? typeColor.info;
            return (
              <div
                key={item.id}
                className="rounded-xl border p-3 flex items-start gap-2.5"
                style={{ background: colors.bg, borderColor: colors.border }}
              >
                <div className="w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5" style={{ background: `${colors.icon}12` }}>
                  <i className={`${item.icon} text-[10px]`} style={{ color: colors.icon }} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold mb-0.5" style={{ color: "#1c2b1e" }}>{item.title}</p>
                  <p className="text-[11px] leading-relaxed" style={{ color: "#6b7c6e" }}>{item.message}</p>
                  <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                    {item.link && (
                      <Link
                        to={item.link}
                        className="inline-flex items-center gap-1 text-[10px] font-bold cursor-pointer"
                        style={{ color: colors.icon }}
                      >
                        {item.linkLabel} <i className="ri-arrow-right-line text-[9px]" />
                      </Link>
                    )}
                    {item.dismissible && (
                      <button
                        onClick={() => dismiss(item.id)}
                        className="text-[10px] cursor-pointer"
                        style={{ color: "#a0a89e" }}
                      >
                        Dismiss
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}