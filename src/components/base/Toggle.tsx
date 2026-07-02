interface ToggleProps {
  value: boolean;
  onChange: (v: boolean) => void;
  className?: string;
}

export default function Toggle({ value, onChange, className = "" }: ToggleProps) {
  return (
    <button
      onClick={() => onChange(!value)}
      className={`relative w-11 h-6 rounded-full transition-colors cursor-pointer flex-shrink-0 ${className}`}
      style={{ background: value ? "var(--color-success)" : "var(--color-border)" }}
    >
      <div
        className="absolute top-0.5 w-5 h-5 rounded-full bg-white transition-transform"
        style={{ transform: value ? "translateX(22px)" : "translateX(2px)" }}
      />
    </button>
  );
}