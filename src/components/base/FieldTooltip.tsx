import { useState } from "react";

interface FieldTooltipProps {
  text: string;
}

export default function FieldTooltip({ text }: FieldTooltipProps) {
  const [show, setShow] = useState(false);

  return (
    <span className="relative inline-flex items-center">
      <button
        type="button"
        onMouseEnter={() => setShow(true)}
        onMouseLeave={() => setShow(false)}
        onFocus={() => setShow(true)}
        onBlur={() => setShow(false)}
        className="w-3.5 h-3.5 flex items-center justify-center text-white/25 hover:text-white/60 transition-colors cursor-help"
        aria-label="Help"
      >
        <i className="ri-question-line text-[11px]" />
      </button>
      {show && (
        <span className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 w-[220px] bg-ink border border-white/12 rounded-lg px-3 py-2 text-[11px] text-white/60 leading-relaxed z-50 pointer-events-none">
          {text}
        </span>
      )}
    </span>
  );
}
