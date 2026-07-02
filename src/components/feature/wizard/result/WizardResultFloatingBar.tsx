import { useState, useEffect } from "react";
import { cm } from "../wizardUtils";

interface WizardResultFloatingBarProps {
  show: boolean;
  sizingResult: { batteryAh: number; solarW: number; dailyWh: number };
  displaySolarW: number;
  capacityCheck: { fits: boolean };
}

export default function WizardResultFloatingBar({
  show,
  sizingResult,
  displaySolarW,
  capacityCheck,
}: WizardResultFloatingBarProps) {
  return (
    <div
      className={`fixed top-[72px] md:top-[80px] left-0 right-0 z-[35] flex items-center justify-center px-4 transition-all duration-500 ${show ? "translate-y-0 opacity-100" : "-translate-y-4 opacity-0 pointer-events-none"}`}
    >
      <div
        className="flex items-center gap-4 px-5 py-2.5 rounded-full backdrop-blur-xl border"
        style={{
          background: "rgba(255,255,255,0.88)",
          borderColor: "var(--color-border)",
          boxShadow: "0 4px 20px rgba(28,43,30,0.08)",
        }}
      >
        <div className="flex items-center gap-1.5">
          <i className="ri-battery-line text-xs" style={{ color: "var(--color-learn)" }} />
          <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{sizingResult.batteryAh}Ah</span>
        </div>
        <div className="w-px h-3" style={{ background: "var(--color-border)" }} />
        <div className="flex items-center gap-1.5">
          <i className="ri-sun-line text-xs" style={{ color: "var(--color-build)" }} />
          <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>
            {displaySolarW}W
            {!capacityCheck.fits && <span className="text-[9px] ml-0.5" style={{ color: "#f97316" }}>capped</span>}
          </span>
        </div>
        <div className="w-px h-3" style={{ background: "var(--color-border)" }} />
        <div className="flex items-center gap-1.5">
          <i className="ri-flashlight-line text-xs" style={{ color: "var(--color-ink-faint)" }} />
          <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>
            {sizingResult.dailyWh >= 1000 ? `${(sizingResult.dailyWh / 1000).toFixed(1)}kWh` : `${sizingResult.dailyWh}Wh`}
          </span>
        </div>
        <button
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          className="ml-1 flex items-center justify-center w-6 h-6 rounded-full cursor-pointer transition-all hover:opacity-70"
          style={{ background: cm("var(--color-learn)", 10) }}
        >
          <i className="ri-arrow-up-line text-[10px]" style={{ color: "var(--color-learn)" }} />
        </button>
      </div>
    </div>
  );
}