import { useState, useRef, useEffect } from "react";

interface DatePickerProps {
  value: string;
  onChange: (value: string) => void;
  label?: string;
  placeholder?: string;
  min?: string;
  max?: string;
  className?: string;
}

const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];
const DAYS = ["Su","Mo","Tu","We","Th","Fr","Sa"];

function parseDate(str: string): Date | null {
  if (!str) return null;
  const d = new Date(str + "T00:00:00");
  return isNaN(d.getTime()) ? null : d;
}

function formatDisplay(str: string): string {
  const d = parseDate(str);
  if (!d) return "";
  return d.toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" });
}

export default function DatePicker({ value, onChange, label, placeholder = "Select date", min, max, className = "" }: DatePickerProps) {
  const [open, setOpen] = useState(false);
  const [viewYear, setViewYear] = useState(() => {
    const d = parseDate(value);
    return d ? d.getFullYear() : new Date().getFullYear();
  });
  const [viewMonth, setViewMonth] = useState(() => {
    const d = parseDate(value);
    return d ? d.getMonth() : new Date().getMonth();
  });
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handler(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    if (open) document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  const selected = parseDate(value);
  const minDate = parseDate(min ?? "");
  const maxDate = parseDate(max ?? "");

  function getDaysInMonth(year: number, month: number) {
    return new Date(year, month + 1, 0).getDate();
  }

  function getFirstDayOfMonth(year: number, month: number) {
    return new Date(year, month, 1).getDay();
  }

  function handleSelect(day: number) {
    const d = new Date(viewYear, viewMonth, day);
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
    onChange(iso);
    setOpen(false);
  }

  function prevMonth() {
    if (viewMonth === 0) { setViewMonth(11); setViewYear((y) => y - 1); }
    else setViewMonth((m) => m - 1);
  }

  function nextMonth() {
    if (viewMonth === 11) { setViewMonth(0); setViewYear((y) => y + 1); }
    else setViewMonth((m) => m + 1);
  }

  const daysInMonth = getDaysInMonth(viewYear, viewMonth);
  const firstDay = getFirstDayOfMonth(viewYear, viewMonth);
  const cells: (number | null)[] = [...Array(firstDay).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)];
  while (cells.length % 7 !== 0) cells.push(null);

  function isDisabled(day: number) {
    const d = new Date(viewYear, viewMonth, day);
    if (minDate && d < minDate) return true;
    if (maxDate && d > maxDate) return true;
    return false;
  }

  function isSelected(day: number) {
    if (!selected) return false;
    return selected.getFullYear() === viewYear && selected.getMonth() === viewMonth && selected.getDate() === day;
  }

  function isToday(day: number) {
    const t = new Date();
    return t.getFullYear() === viewYear && t.getMonth() === viewMonth && t.getDate() === day;
  }

  return (
    <div className={`relative ${className}`} ref={ref}>
      {label && <label className="text-[10px] mb-1 block text-ink-muted">{label}</label>}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-left cursor-pointer transition-all focus:outline-none bg-surface-subtle border border-surface-border text-ink"
        style={{ borderColor: open ? "var(--color-learn)" : undefined }}
      >
        <i className="ri-calendar-line text-xs flex-shrink-0 text-ink-faint" />
        <span className={`flex-1 ${!value ? "text-ink-faint" : ""}`}>{value ? formatDisplay(value) : placeholder}</span>
        <i className={`ri-arrow-down-s-line text-xs flex-shrink-0 text-ink-faint transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div
          className="absolute z-50 mt-1 rounded-xl overflow-hidden bg-surface border border-surface-border"
          style={{ width: 260, boxShadow: "0 8px 24px color-mix(in srgb, #000 10%, transparent)" }}
        >
          {/* Month/Year nav */}
          <div className="flex items-center justify-between px-3 py-2.5 border-b border-surface-border-light">
            <button onClick={prevMonth} className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer transition-colors hover:bg-surface-muted text-ink-muted">
              <i className="ri-arrow-left-s-line text-sm" />
            </button>
            <span className="text-xs font-bold text-ink">{MONTHS[viewMonth]} {viewYear}</span>
            <button onClick={nextMonth} className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer transition-colors hover:bg-surface-muted text-ink-muted">
              <i className="ri-arrow-right-s-line text-sm" />
            </button>
          </div>

          {/* Day headers */}
          <div className="grid grid-cols-7 px-2 pt-2">
            {DAYS.map((d) => (
              <div key={d} className="text-center text-[9px] font-black uppercase tracking-wider py-1 text-ink-faint">{d}</div>
            ))}
          </div>

          {/* Day cells */}
          <div className="grid grid-cols-7 px-2 pb-2 gap-y-0.5">
            {cells.map((day, i) => {
              if (!day) return <div key={i} />;
              const sel = isSelected(day);
              const today = isToday(day);
              const disabled = isDisabled(day);
              return (
                <button
                  key={i}
                  type="button"
                  onClick={() => !disabled && handleSelect(day)}
                  disabled={disabled}
                  className="w-full aspect-square flex items-center justify-center rounded-lg text-xs font-medium transition-all cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed hover:bg-brand-10"
                  style={{
                    background: sel ? "var(--color-learn)" : today ? "var(--color-learn-10)" : undefined,
                    color: sel ? "#fff" : today ? "var(--color-learn)" : undefined,
                    fontWeight: sel || today ? 700 : 500,
                  }}
                >
                  {day}
                </button>
              );
            })}
          </div>

          {/* Today shortcut */}
          <div className="px-3 pb-2.5 pt-1 border-t border-surface-border-light">
            <button
              type="button"
              onClick={() => {
                const t = new Date();
                const iso = `${t.getFullYear()}-${String(t.getMonth()+1).padStart(2,"0")}-${String(t.getDate()).padStart(2,"0")}`;
                onChange(iso);
                setOpen(false);
              }}
              className="w-full text-center text-[10px] font-bold py-1.5 rounded-lg cursor-pointer transition-colors hover:bg-brand-20 bg-brand-10 text-brand"
            >
              Today
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
