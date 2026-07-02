interface TemperatureDeratingProps {
  tempMax: number;
  panelWatts: number;
  avgSunHours: number;
}

export default function TemperatureDerating({ tempMax, panelWatts, avgSunHours }: TemperatureDeratingProps) {
  // Panel efficiency drops ~0.4% per °C above 25°C
  const tempAbove25 = Math.max(0, tempMax - 25);
  const deratePercent = Math.round(tempAbove25 * 0.4 * 10) / 10;
  const deratedWatts = Math.round(panelWatts * (1 - deratePercent / 100));
  const originalYield = Math.round(panelWatts * avgSunHours * 0.80);
  const deratedYield = Math.round(deratedWatts * avgSunHours * 0.80);
  const lossWh = originalYield - deratedYield;

  if (tempMax <= 30 || deratePercent < 1) return null;

  return (
    <div className="flex items-start gap-2 p-2.5 rounded-lg" style={{ background: "rgba(249,115,22,0.06)", border: "1px solid rgba(249,115,22,0.15)" }}>
      <i className="ri-temp-hot-line text-xs flex-shrink-0 mt-0.5" style={{ color: "var(--color-warning)" }} />
      <div>
        <p className="text-[10px] font-bold" style={{ color: "var(--color-warning)" }}>Hot weather panel derating</p>
        <p className="text-[10px] leading-relaxed" style={{ color: "#6b7c6e" }}>
          At {tempMax}°C, panels lose ~{deratePercent}% efficiency. Your effective output drops from {originalYield}Wh to {deratedYield}Wh (-{lossWh}Wh/day). Consider extra airflow under panels or plan for reduced yield on hot days.
        </p>
      </div>
    </div>
  );
}
