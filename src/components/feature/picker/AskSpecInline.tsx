import { useState } from "react";
import { getPrimarySpecPrompt, type ParsedQuickAdd } from "@/lib/quickAddParser";

interface AskSpecInlineProps {
  category: string;
  categoryColor: string;
  onSubmit: (val: number) => void;
  onBack: () => void;
}

export default function AskSpecInline({
  category,
  categoryColor,
  onSubmit,
  onBack,
}: AskSpecInlineProps) {
  const [val, setVal] = useState("");
  const [shake, setShake] = useState(false);

  const handleSubmit = () => {
    const n = parseInt(val, 10);
    if (Number.isNaN(n) || n <= 0) {
      setShake(true);
      setTimeout(() => setShake(false), 400);
      return;
    }
    onSubmit(n);
  };

  return (
    <div
      className={`rounded-xl border p-3.5 space-y-3 ${shake ? "animate-shake" : ""}`}
      style={{
        background: `${categoryColor}06`,
        borderColor: `${categoryColor}30`,
      }}
    >
      <div className="flex items-center gap-2">
        <div className="w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${categoryColor}15` }}>
          <i className="ri-question-line text-xs" style={{ color: categoryColor }} />
        </div>
        <p className="text-xs font-bold" style={{ color: categoryColor }}>Quick question</p>
      </div>
      <p className="text-sm" style={{ color: "var(--color-ink)" }}>{getPrimarySpecPrompt(category)}</p>
      <div className="flex items-center gap-2">
        <input
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          value={val}
          onChange={(e) => setVal(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") handleSubmit(); }}
          placeholder="e.g. 200"
          autoFocus
          className="flex-1 rounded-lg px-3 py-2.5 text-sm border outline-none text-center"
          style={{
            background: "var(--color-card)",
            borderColor: "var(--color-border)",
            color: "var(--color-ink)",
          }}
        />
        <button
          onClick={handleSubmit}
          className="px-4 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer transition-all"
          style={{ background: categoryColor }}
        >
          <i className="ri-check-line mr-1" />Done
        </button>
      </div>
      <button
        onClick={onBack}
        className="text-[10px] font-semibold cursor-pointer"
        style={{ color: "var(--color-ink-faint)" }}
      >
        ← Back to search
      </button>
    </div>
  );
}