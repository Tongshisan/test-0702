interface PillProps {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
  color?: string;
}

export default function Pill({
  active,
  onClick,
  children,
  color = "var(--color-build)",
}: PillProps) {
  return (
    <button
      onClick={onClick}
      className="px-3 py-1.5 rounded-full text-[11px] font-bold border cursor-pointer transition-all whitespace-nowrap"
      style={
        active
          ? {
              background: "transparent",
              borderColor: color,
              color,
              boxShadow: `inset 0 0 0 1px ${color}`,
            }
          : {
              background: "transparent",
              borderColor: "var(--color-border)",
              color: "var(--color-ink-muted)",
            }
      }
    >
      {children}
    </button>
  );
}