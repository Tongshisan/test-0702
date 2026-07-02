import { useRef, useState, useEffect } from "react";

interface Props {
  id: string;
  title: string;
  summary: string;
  icon: string;
  isOpen: boolean;
  onToggle: () => void;
  children: React.ReactNode;
  resetLabel?: string;
  onReset?: () => void;
}

export default function CollapsibleSection({
  id,
  title,
  summary,
  icon,
  isOpen,
  onToggle,
  children,
  resetLabel,
  onReset,
}: Props) {
  const contentRef = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number | undefined>(undefined);

  useEffect(() => {
    if (isOpen && contentRef.current) {
      setHeight(contentRef.current.scrollHeight);
    } else {
      setHeight(0);
    }
  }, [isOpen, children]);

  return (
    <div
      className="rounded-xl border overflow-hidden"
      style={{ borderColor: "#e7e5e4", background: "#fff" }}
    >
      <button
        onClick={onToggle}
        className="w-full flex items-center gap-3 px-4 py-3 text-left cursor-pointer transition-all"
        style={{ background: isOpen ? "#fafaf9" : "#fff" }}
        onMouseEnter={(e) => {
          (e.currentTarget as HTMLButtonElement).style.background = "#fafaf9";
        }}
        onMouseLeave={(e) => {
          (e.currentTarget as HTMLButtonElement).style.background = isOpen ? "#fafaf9" : "#fff";
        }}
      >
        <div
          className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0"
          style={{ background: isOpen ? "#fff7ed" : "#f5f5f4" }}
        >
          <i
            className={`${icon} text-sm`}
            style={{ color: isOpen ? "#c2410c" : "#a8a29e" }}
          />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-bold" style={{ color: "#1c1917" }}>
            {title}
          </p>
          <p
            className="text-[10px] truncate"
            style={{ color: "#a8a29e" }}
          >
            {summary}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          {resetLabel && onReset && (
            <span
              onClick={(e) => {
                e.stopPropagation();
                onReset();
              }}
              className="text-[9px] font-semibold px-2 py-0.5 rounded-full cursor-pointer whitespace-nowrap transition-all hover:opacity-80"
              style={{ background: "#f0fdf4", color: "#15803d" }}
            >
              {resetLabel}
            </span>
          )}
          <i
            className="ri-arrow-down-s-line text-sm transition-transform duration-200"
            style={{
              color: "#a8a29e",
              transform: isOpen ? "rotate(180deg)" : "rotate(0deg)",
            }}
          />
        </div>
      </button>
      <div
        className="overflow-hidden transition-all duration-300 ease-out"
        style={{ height: height ?? (isOpen ? "auto" : 0) }}
      >
        <div ref={contentRef} className="px-4 pb-4">
          {children}
        </div>
      </div>
    </div>
  );
}