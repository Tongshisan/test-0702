import { useState, useEffect, useRef, useCallback } from "react";
import { createPortal } from "react-dom";

interface AutocompleteInputProps {
  value: string;
  onChange: (v: string) => void;
  onSelect?: (v: string) => void;
  suggestions: string[];
  placeholder?: string;
  disabled?: boolean;
  type?: string;
  extraSlot?: React.ReactNode;
  className?: string;
}

export default function AutocompleteInput({
  value,
  onChange,
  onSelect,
  suggestions,
  placeholder,
  disabled,
  type = "text",
  extraSlot,
  className = "",
}: AutocompleteInputProps) {
  const [open, setOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ top: 0, left: 0, width: 0 });

  const updatePos = useCallback(() => {
    if (!inputRef.current) return;
    const rect = inputRef.current.getBoundingClientRect();
    // Use viewport-relative positioning (position: fixed on the portal element)
    // Do NOT add window.scrollY/scrollX — the portal uses position:fixed,
    // so coordinates must be viewport-relative, not document-relative.
    setPos({
      top: rect.bottom + 4,
      left: rect.left,
      width: rect.width,
    });
  }, []);

  useEffect(() => {
    const handle = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        !inputRef.current?.contains(target) &&
        !listRef.current?.contains(target)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handle);
    return () => document.removeEventListener("mousedown", handle);
  }, []);

  useEffect(() => {
    if (open) {
      updatePos();
      window.addEventListener("scroll", updatePos, { passive: true });
      window.addEventListener("resize", updatePos);
      return () => {
        window.removeEventListener("scroll", updatePos);
        window.removeEventListener("resize", updatePos);
      };
    }
  }, [open, updatePos]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onChange(e.target.value);
    setOpen(true);
  };

  const handleInputFocus = () => {
    if (suggestions.length > 0) {
      updatePos();
      setOpen(true);
    }
  };

  const handleSelect = (s: string) => {
    if (onSelect) {
      onSelect(s);
    } else {
      onChange(s);
    }
    setOpen(false);
  };

  return (
    <div className={className}>
      <div className="flex items-center gap-1.5">
        <input
          ref={inputRef}
          type={type}
          value={value}
          disabled={disabled}
          onChange={handleInputChange}
          onFocus={handleInputFocus}
          placeholder={placeholder}
          className="w-full px-3 py-2 rounded-lg border text-sm outline-none disabled:opacity-40 disabled:cursor-not-allowed transition-colors input-one-mind"
          style={{
            background: "var(--color-surface)",
            borderColor: "var(--color-border)",
            color: "var(--color-ink)",
          }}
        />
        {extraSlot}
      </div>
      {open &&
        suggestions.length > 0 &&
        createPortal(
          <div
            ref={listRef}
            className="rounded-xl border z-[9999] max-h-48 overflow-y-auto shadow-brand-lg dropdown-one-mind"
            style={{
              position: "fixed",
              top: pos.top,
              left: pos.left,
              width: pos.width,
              background: "var(--color-card)",
              borderColor: "var(--color-border)",
              zIndex: 9999,
            }}
          >
            {suggestions.map((s) => (
              <button
                key={s}
                onClick={() => handleSelect(s)}
                className="w-full text-left px-3 py-2 text-sm cursor-pointer transition-opacity hover:opacity-70"
                style={{ color: "var(--color-ink)" }}
              >
                {s}
              </button>
            ))}
          </div>,
          document.body
        )}
    </div>
  );
}