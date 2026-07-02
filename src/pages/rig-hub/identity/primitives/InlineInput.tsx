import { useState } from "react";
import { P } from "../constants";
import type { InlinePrimitiveProps } from "../types";

export default function InlineInput({
  value,
  onSave,
  placeholder,
  type = "text",
  suffix,
}: InlinePrimitiveProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);

  const save = () => {
    if (draft !== value) onSave(draft);
    setEditing(false);
  };

  if (!editing) {
    return (
      <button
        onClick={() => { setDraft(value); setEditing(true); }}
        className="text-left cursor-pointer group flex items-center gap-1.5"
      >
        <span
          className={`text-sm font-bold ${!value ? "italic" : ""}`}
          style={{ color: value ? P.ink : P.inkMuted }}
        >
          {value || placeholder || "Not set"}
        </span>
        <i
          className="ri-pencil-line text-[10px] opacity-0 group-hover:opacity-100 transition-opacity"
          style={{ color: P.inkFaint }}
        />
      </button>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 flex items-center gap-1">
        <input
          type={type === "number" ? "number" : "text"}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          className="flex-1 px-2.5 py-1.5 rounded-lg text-sm outline-none border"
          style={{ background: P.bg, borderColor: `${P.a}40`, color: P.ink }}
          autoFocus
          onKeyDown={(e) => {
            if (e.key === "Enter") save();
            if (e.key === "Escape") {
              setDraft(value);
              setEditing(false);
            }
          }}
        />
        {suffix && (
          <span className="text-xs" style={{ color: P.inkFaint }}>{suffix}</span>
        )}
      </div>
      <button
        onClick={save}
        className="w-6 h-6 flex items-center justify-center rounded-md cursor-pointer"
        style={{ background: P.ok }}
      >
        <i className="ri-check-line text-[10px] text-white" />
      </button>
      <button
        onClick={() => { setDraft(value); setEditing(false); }}
        className="w-6 h-6 flex items-center justify-center rounded-md cursor-pointer"
        style={{ background: P.border }}
      >
        <i className="ri-close-line text-[10px]" style={{ color: P.inkFaint }} />
      </button>
    </div>
  );
}