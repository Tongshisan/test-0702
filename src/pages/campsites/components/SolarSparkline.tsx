interface SolarSparklineProps {
  monthly: (number | null)[]; // 12 values, jan-dec
  selectedMonth: number; // 0-11
  height?: number;
}

export default function SolarSparkline({ monthly, selectedMonth, height = 32 }: SolarSparklineProps) {
  const valid = monthly.filter((v): v is number => v != null);
  if (valid.length === 0) return null;

  const max = Math.max(...valid, 1);
  const min = Math.min(...valid, 0);
  const range = max - min || 1;

  const barWidth = 100 / 12;
  const gap = 1;

  return (
    <div className="flex items-end gap-0.5" style={{ height }}>
      {monthly.map((val, i) => {
        const isSelected = i === selectedMonth;
        const pct = val != null ? ((val - min) / range) * 100 : 0;
        const barH = Math.max(pct * 0.85 + 15, 4);

        return (
          <div
            key={i}
            className="flex flex-col items-center gap-0.5 flex-1"
            title={`${["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"][i]}: ${val?.toFixed(1) ?? "—"}h`}
          >
            <div
              className="w-full rounded-sm transition-all"
              style={{
                height: `${barH}%`,
                minHeight: 3,
                background: isSelected
                  ? "#f97316"
                  : val != null
                    ? `rgba(249,115,22,${0.2 + (pct / 100) * 0.5})`
                    : "#e8e3da",
                border: isSelected ? "1px solid #f97316" : "1px solid transparent",
              }}
            />
            <span
              className="text-[7px] font-bold"
              style={{ color: isSelected ? "#f97316" : "#c0c8c2" }}
            >
              {["J","F","M","A","M","J","J","A","S","O","N","D"][i]}
            </span>
          </div>
        );
      })}
    </div>
  );
}