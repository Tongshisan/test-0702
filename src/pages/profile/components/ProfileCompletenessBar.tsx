interface CheckItem {
  label: string;
  done: boolean;
  icon: string;
  action?: string;
  onClick?: () => void;
}

interface Props {
  items: CheckItem[];
}

export default function ProfileCompletenessBar({ items }: Props) {
  const doneCount = items.filter((i) => i.done).length;
  const pct = Math.round((doneCount / items.length) * 100);
  const isComplete = doneCount === items.length;

  return (
    <div className="rounded-2xl border border-[var(--color-surface-border)] bg-[var(--color-card)] overflow-hidden">
      <div className="px-5 py-4 border-b border-[var(--color-surface-border)]">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: isComplete ? "color-mix(in srgb, var(--color-learn) 0.1)" : "rgba(232,160,32,0.1)" }}>
              <i className={`${isComplete ? "ri-checkbox-circle-fill" : "ri-user-settings-line"} text-sm`} style={{ color: isComplete ? "var(--color-learn)" : "#e8a020" }} />
            </div>
            <div>
              <p className="text-sm font-extrabold" style={{ color: "#1c2b1e" }}>Profile Completeness</p>
              <p className="text-[10px]" style={{ color: "#9aab9d" }}>
                {isComplete ? "Your profile is complete!" : `${doneCount} of ${items.length} steps done`}
              </p>
            </div>
          </div>
          <span className="text-lg font-black" style={{ color: isComplete ? "var(--color-learn)" : "#e8a020" }}>{pct}%</span>
        </div>
        <div className="w-full h-2 rounded-full overflow-hidden" style={{ background: "#f0ece4" }}>
          <div
            className="h-full rounded-full transition-all duration-700"
            style={{ width: `${pct}%`, background: isComplete ? "var(--color-learn)" : "#e8a020" }}
          />
        </div>
      </div>

      <div className="px-5 py-3 flex flex-col gap-1">
        {items.map((item) => (
          <div
            key={item.label}
            className={`flex items-center gap-3 py-1.5 rounded-lg px-1 transition-colors ${!item.done && item.onClick ? "cursor-pointer hover:bg-[var(--color-surface)]" : ""}`}
            onClick={!item.done && item.onClick ? item.onClick : undefined}
            title={!item.done && item.onClick ? `Click to ${item.action?.toLowerCase() ?? "complete"}` : undefined}
          >
            <div className="w-5 h-5 flex items-center justify-center flex-shrink-0">
              {item.done
                ? <i className="ri-checkbox-circle-fill text-sm" style={{ color: "var(--color-learn)" }} />
                : <i className="ri-checkbox-blank-circle-line text-sm" style={{ color: "#d0cbc0" }} />
              }
            </div>
            <div className="flex items-center gap-2 flex-1 min-w-0">
              <i className={`${item.icon} text-xs flex-shrink-0`} style={{ color: item.done ? "var(--color-learn)" : "#9aab9d" }} />
              <span className="text-xs" style={{ color: item.done ? "#1c2b1e" : "#9aab9d" }}>
                {item.label}
              </span>
            </div>
            {!item.done && item.action && (
              <span
                className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full flex-shrink-0 transition-colors ${item.onClick ? "hover:bg-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]" : ""}`}
                style={{ background: "rgba(232,160,32,0.1)", color: "#e8a020" }}
              >
                {item.action} →
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
