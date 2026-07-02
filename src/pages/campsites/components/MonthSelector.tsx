import { useState, useRef, useCallback, useEffect } from "react";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTH_FULL = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

interface MonthSelectorProps {
  selectedMonth: number | null; // 0-11, null = current month
  onChange: (month: number) => void;
  compact?: boolean;
}

export default function MonthSelector({ selectedMonth, onChange, compact = false }: MonthSelectorProps) {
  const currentMonth = new Date().getMonth();
  const activeMonth = selectedMonth ?? currentMonth;
  const [isDragging, setIsDragging] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const handleMouseDown = useCallback((monthIdx: number) => {
    setIsDragging(true);
    onChange(monthIdx);
  }, [onChange]);

  const handleMouseEnter = useCallback((monthIdx: number) => {
    if (isDragging) {
      onChange(monthIdx);
    }
  }, [isDragging, onChange]);

  const handleMouseUp = useCallback(() => {
    setIsDragging(false);
  }, []);

  useEffect(() => {
    if (isDragging) {
      const up = () => setIsDragging(false);
      document.addEventListener("mouseup", up);
      return () => document.removeEventListener("mouseup", up);
    }
  }, [isDragging]);

  if (compact) {
    return (
      <div className="flex items-center gap-1">
        <i className="ri-calendar-line text-xs" style={{ color: "#a0b0a4" }} />
        <select
          value={activeMonth}
          onChange={(e) => onChange(parseInt(e.target.value))}
          className="px-2 py-1 rounded-lg text-xs font-semibold border outline-none cursor-pointer"
          style={{ background: "#fff", borderColor: "#e8e3da", color: "#1c2b1e" }}
        >
          {MONTHS.map((m, i) => (
            <option key={i} value={i}>
              {m}{i === currentMonth ? " (now)" : ""}
            </option>
          ))}
        </select>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <i className="ri-calendar-line text-xs" style={{ color: "#a0b0a4" }} />
          <span className="text-[11px] font-bold" style={{ color: "#7a8a7c" }}>
            Travel month: <span style={{ color: "#1c2b1e" }}>{MONTH_FULL[activeMonth]}</span>
          </span>
        </div>
        {selectedMonth !== null && selectedMonth !== currentMonth && (
          <button
            onClick={() => onChange(currentMonth)}
            className="text-[10px] font-semibold cursor-pointer whitespace-nowrap"
            style={{ color: "#f97316" }}
          >
            Reset to current
          </button>
        )}
      </div>
      <div
        ref={containerRef}
        className="flex items-center gap-0.5 select-none"
        onMouseLeave={handleMouseUp}
      >
        {MONTHS.map((m, i) => {
          const isActive = i === activeMonth;
          const isCurrent = i === currentMonth && selectedMonth === null;
          return (
            <button
              key={i}
              onMouseDown={() => handleMouseDown(i)}
              onMouseEnter={() => handleMouseEnter(i)}
              onMouseUp={handleMouseUp}
              onClick={() => onChange(i)}
              className="flex-1 py-1.5 rounded-md text-[10px] font-bold cursor-pointer transition-all whitespace-nowrap"
              style={{
                background: isActive ? "#f97316" : isCurrent ? "rgba(249,115,22,0.12)" : "#f5f2ec",
                color: isActive ? "#fff" : isCurrent ? "#f97316" : "#7a8a7c",
                border: isActive ? "1px solid #f97316" : isCurrent ? "1px solid rgba(249,115,22,0.3)" : "1px solid transparent",
              }}
              title={MONTH_FULL[i]}
            >
              {m}
            </button>
          );
        })}
      </div>
    </div>
  );
}