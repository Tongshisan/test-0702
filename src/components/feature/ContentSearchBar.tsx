import { useRef } from "react";

interface ContentSearchBarProps {
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  accentColor?: string; // tailwind focus border color class e.g. "focus:border-red-400/50"
  resultCount?: number;
  resultLabel?: string;
  onClear?: () => void;
}

export default function ContentSearchBar({
  value,
  onChange,
  placeholder = "Search...",
  accentColor = "focus:border-[#f97316]/50",
  resultCount,
  resultLabel = "result",
  onClear,
}: ContentSearchBarProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <div className="py-5 border-b border-white/5">
      <div className="relative">
        <div className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 flex items-center justify-center pointer-events-none">
          <i className="ri-search-line text-white/30 text-sm" />
        </div>
        <input
          ref={inputRef}
          type="text"
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={`w-full bg-[#1a1a1a] border border-white/10 rounded-xl pl-10 pr-10 py-3 text-white text-sm focus:outline-none ${accentColor} placeholder:text-white/20`}
        />
        {value && (
          <button
            onClick={() => { onChange(""); onClear?.(); inputRef.current?.focus(); }}
            className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 flex items-center justify-center text-white/30 hover:text-white/60 cursor-pointer transition-colors"
          >
            <i className="ri-close-line text-sm" />
          </button>
        )}
      </div>
      {value && resultCount !== undefined && (
        <p className="text-xs text-white/30 mt-2 pl-1">
          <span className="text-white font-semibold">{resultCount}</span>{" "}
          {resultLabel}{resultCount !== 1 ? "s" : ""} found
        </p>
      )}
    </div>
  );
}
