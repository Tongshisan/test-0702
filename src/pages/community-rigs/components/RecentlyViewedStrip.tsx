interface Props {
  items: { id: string; name: string; systemType: string; viewedAt: string }[];
  isPreview: boolean;
  onClick: (id: string) => void;
  onClear: () => void;
}

export default function RecentlyViewedStrip({ items, isPreview, onClick, onClear }: Props) {
  if (items.length === 0) return null;

  return (
    <div className="mb-6">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>
            Recently Viewed
          </p>
          {isPreview && (
            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
              Your Session
            </span>
          )}
        </div>
        <button
          onClick={onClear}
          className="text-[11px] cursor-pointer hover:underline"
          style={{ color: "var(--color-ink-muted)" }}
        >
          Clear
        </button>
      </div>
      <div className="flex gap-3 overflow-x-auto pb-2" style={{ scrollbarWidth: "thin" }}>
        {items.filter(item => item?.id && item?.name).map((item) => {
          const initials = (item.name || "??")
            .split(" ")
            .map((w) => w[0])
            .join("")
            .slice(0, 2)
            .toUpperCase();
          return (
            <button
              key={item.id}
              onClick={() => onClick(item.id)}
              className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl border min-w-[200px] text-left transition-all cursor-pointer hover:shadow-sm"
              style={{
                background: "var(--color-card)",
                borderColor: "var(--color-border)",
              }}
            >
              <div
                className="w-9 h-9 flex items-center justify-center rounded-lg flex-shrink-0 text-xs font-bold text-white"
                style={{ background: "var(--color-build)" }}
              >
                {initials}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold truncate" style={{ color: "var(--color-ink)" }}>
                  {item.name || "Unnamed Build"}
                </p>
                <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                  {item.systemType}
                </p>
              </div>
              <div className="w-5 h-5 flex items-center justify-center flex-shrink-0">
                <i className="ri-arrow-right-s-line text-xs" style={{ color: "var(--color-ink-faint)" }} />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}