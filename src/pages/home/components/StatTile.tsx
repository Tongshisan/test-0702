/**
 * StatTile — Reusable stat tile with count-up animation and flash on update
 *
 * Features:
 * - Animated number counting via useCountUp
 * - Flash highlight when value changes
 * - Defensive NaN/Infinity guards
 * - Optional onClick for mobile bottom sheet wiring
 */

import { useState, useEffect, useRef } from "react";
import { useCountUp } from "@/hooks/useCountUp";

interface Props {
  icon: string;
  label: string;
  value: string;
  sub?: string;
  color: string;
  onClick?: () => void;
  numericValue?: number | null;
  detailContent?: React.ReactNode; // For mobile bottom sheet expansion
}

function extractNumber(str: string): number | null {
  const match = str.match(/[\d.]+/);
  if (!match) return null;
  const n = parseFloat(match[0]);
  return Number.isFinite(n) ? n : null;
}

export default function StatTile({
  icon, label, value, sub, color, onClick, numericValue, detailContent,
}: Props) {
  const resolvedNumeric = numericValue !== undefined && numericValue !== null
    ? numericValue
    : extractNumber(value);
  const animated = useCountUp(
    Number.isFinite(resolvedNumeric) && resolvedNumeric !== null ? resolvedNumeric : 0,
    1000
  );

  const displayValue = resolvedNumeric !== null
    ? value.replace(/[\d.]+/, String(animated))
    : value;

  const [flash, setFlash] = useState(false);
  const prevValue = useRef(value);

  useEffect(() => {
    if (prevValue.current !== value) {
      setFlash(true);
      const t = setTimeout(() => setFlash(false), 600);
      prevValue.current = value;
      return () => clearTimeout(t);
    }
  }, [value]);

  return (
    <button
      onClick={onClick}
      className="flex flex-col gap-1.5 p-3 rounded-xl border transition-all cursor-pointer text-left"
      style={{
        background: flash ? `${color}08` : "rgba(255,255,255,0.9)",
        borderColor: flash ? `${color}30` : "color-mix(in srgb, #000 8%, transparent)",
        transition: "background 0.3s ease, border-color 0.3s ease",
      }}
      onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = `${color}06`; }}
      onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.9)"; }}
    >
      <div className="w-6 h-6 flex items-center justify-center rounded-lg" style={{ background: `${color}18` }}>
        <i className={`${icon} text-xs`} style={{ color }} />
      </div>
      <div>
        <p className="text-sm font-extrabold leading-none" style={{ color: "var(--color-ink)", transition: "color 0.3s ease" }}>{displayValue}</p>
        {sub && <p className="text-[9px] text-black/35 mt-0.5">{sub}</p>}
        <p className="text-[9px] text-black/40 mt-0.5">{label}</p>
      </div>
    </button>
  );
}