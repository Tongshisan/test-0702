import { useState, useEffect, useRef, useCallback } from "react";
import { useComponentSearch, type ComponentResult } from "@/hooks/useComponentSearch";
import Portal from "@/components/base/Portal";

interface ComponentSearchFieldProps {
  products: ComponentResult[];
  placeholder?: string;
  onSelect: (item: ComponentResult) => void;
  systemVoltage?: number;
  className?: string;
  autoFocus?: boolean;
  /** Render dropdown in a portal to escape overflow clipping contexts */
  usePortal?: boolean;
}

export default function ComponentSearchField({
  products,
  placeholder = "Search components…",
  onSelect,
  systemVoltage,
  className = "",
  autoFocus = false,
  usePortal = false,
}: ComponentSearchFieldProps) {
  const [inputValue, setInputValue] = useState("");
  const { results, search, clear } = useComponentSearch(products);
  const inputRef = useRef<HTMLInputElement>(null);
  const [dropdownPos, setDropdownPos] = useState<{ top: number; left: number; width: number } | null>(null);

  useEffect(() => {
    if (!inputValue) {
      clear();
      return;
    }
    const t = setTimeout(() => search(inputValue), 80);
    return () => clearTimeout(t);
  }, [inputValue, search, clear]);

  useEffect(() => {
    if (usePortal && inputRef.current && results.length > 0) {
      const rect = inputRef.current.getBoundingClientRect();
      setDropdownPos({
        top: rect.bottom + 4,
        left: rect.left,
        width: rect.width,
      });
    } else {
      setDropdownPos(null);
    }
  }, [usePortal, results.length, inputValue]);

  const handleSelect = useCallback((item: ComponentResult) => {
    onSelect(item);
    clear();
    setInputValue("");
  }, [onSelect, clear]);

  const dropdownContent = (
    <div
      className="max-h-64 overflow-y-auto rounded-xl border z-50"
      style={
        usePortal && dropdownPos
          ? {
              position: "fixed",
              top: dropdownPos.top,
              left: dropdownPos.left,
              width: dropdownPos.width,
              background: "var(--color-card)",
              borderColor: "var(--color-surface-border)",
            }
          : {
              position: "absolute",
              top: "100%",
              left: 0,
              right: 0,
              marginTop: "4px",
              background: "var(--color-card)",
              borderColor: "var(--color-surface-border)",
            }
      }
    >
      {results.map((item, idx) => (
        <button
          key={item.id}
          onClick={() => { handleSelect(item); }}
          className="w-full text-left px-4 py-3 text-sm cursor-pointer transition-all hover:opacity-80"
          style={{
            color: "var(--color-ink)",
            borderBottom: idx < results.length - 1 ? "1px solid var(--color-surface-border)" : "none",
          }}
        >
          <span className="font-semibold">{item.brand}</span>{" "}
          <span style={{ color: "var(--color-ink-muted)" }}>{item.model_name}</span>
          {item.sku && (
            <span className="ml-2 text-xs font-mono" style={{ color: "var(--color-ink-faint)" }}>
              {item.sku}
            </span>
          )}
          {systemVoltage && item.voltage_v && item.voltage_v !== systemVoltage && (
            <span className="ml-2 text-xs font-medium" style={{ color: "#f59e0b" }}>{item.voltage_v}V</span>
          )}
        </button>
      ))}
    </div>
  );

  return (
    <div className={`relative ${className}`}>
      <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-sm" style={{ color: "var(--color-ink-faint)" }} />
      <input
        ref={inputRef}
        type="text"
        value={inputValue}
        onChange={(e) => setInputValue(e.target.value)}
        placeholder={placeholder}
        autoFocus={autoFocus}
        className="w-full pl-10 pr-4 py-2.5 rounded-xl text-sm outline-none"
        style={{ background: "var(--color-surface-alt)", border: "1px solid var(--color-surface-border)", color: "var(--color-ink)" }}
      />
      {results.length > 0 && (
        usePortal ? (
          <Portal>
            {/* Click-away overlay to close dropdown */}
            <div
              className="fixed inset-0 z-40"
              onClick={() => { clear(); setInputValue(""); }}
            />
            <div className="z-50">
              {dropdownContent}
            </div>
          </Portal>
        ) : (
          dropdownContent
        )
      )}
    </div>
  );
}