export default function KeyboardHintBar() {
  const hints = [
    { key: "/", action: "Focus search" },
    { key: "↑↓", action: "Navigate" },
    { key: "Enter", action: "Select" },
    { key: "Esc", action: "Close" },
  ];

  return (
    <div
      className="flex items-center gap-3 px-3 py-1.5 border-t"
      style={{
        background: "var(--color-surface-alt)",
        borderColor: "var(--color-surface-border)",
      }}
    >
      <span className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>
        Keyboard
      </span>
      <div className="flex items-center gap-2 flex-wrap">
        {hints.map((h) => (
          <div key={h.key} className="flex items-center gap-1">
            <kbd
              className="text-[9px] font-mono font-bold px-1 py-0.5 rounded border"
              style={{
                background: "var(--color-card)",
                borderColor: "var(--color-surface-border)",
                color: "var(--color-ink-muted)",
                minWidth: "18px",
                textAlign: "center",
              }}
            >
              {h.key}
            </kbd>
            <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>{h.action}</span>
          </div>
        ))}
      </div>
    </div>
  );
}