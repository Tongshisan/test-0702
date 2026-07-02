interface MonthData {
  month: number;
  psh: number;
}

interface DestinationIntelligenceProps {
  locationName: string;
  monthlyData: MonthData[];
  selectedMonth: number;
  onMonthSelect: (month: number) => void;
}

const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_FULL = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export default function DestinationIntelligence({
  locationName,
  monthlyData,
  selectedMonth,
  onMonthSelect,
}: DestinationIntelligenceProps) {
  if (monthlyData.length === 0) return null;

  const maxPsh = Math.max(...monthlyData.map((m) => m.psh));
  const minPsh = Math.min(...monthlyData.map((m) => m.psh));
  const bestMonth = monthlyData.reduce((b, m) => (m.psh > b.psh ? m : b));
  const worstMonth = monthlyData.reduce((w, m) => (m.psh < w.psh ? m : w));
  const avgPsh = monthlyData.reduce((s, m) => s + m.psh, 0) / monthlyData.length;

  const selectedData = monthlyData.find((m) => m.month === selectedMonth);

  function pshColor(psh: number): string {
    if (psh >= 6) return "var(--color-success)";
    if (psh >= 4.5) return "var(--color-warning)";
    if (psh >= 3) return "var(--color-warning)";
    return "var(--color-danger)";
  }

  function pshLabel(psh: number): string {
    if (psh >= 6) return "Excellent";
    if (psh >= 4.5) return "Good";
    if (psh >= 3) return "Moderate";
    return "Low";
  }

  const cityName = locationName.split(",")[0].trim();

  return (
    <div
      className="rounded-2xl overflow-hidden"
      style={{ background: "#fff", border: "1px solid #e0dbd0" }}
    >
      {/* Header */}
      <div
        className="px-5 py-4 border-b flex items-center justify-between"
        style={{ borderColor: "#f0ece4", background: "#faf8f4" }}
      >
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: "#fbbf2412", border: "1px solid #fbbf2425" }}>
            <i className="ri-sun-line text-sm" style={{ color: "#fbbf24" }} />
          </div>
          <div>
            <p className="text-sm font-black" style={{ color: "#1c2b1e" }}>Destination Intelligence</p>
            <p className="text-[10px]" style={{ color: "#a0b0a4" }}>{cityName} — annual solar profile</p>
          </div>
        </div>
        {selectedData && (
          <div
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-full"
            style={{
              background: `${pshColor(selectedData.psh)}12`,
              border: `1px solid ${pshColor(selectedData.psh)}25`,
            }}
          >
            <span className="text-[10px] font-bold" style={{ color: pshColor(selectedData.psh) }}>
              {selectedData.psh.toFixed(1)}h · {pshLabel(selectedData.psh)}
            </span>
          </div>
        )}
      </div>

      <div className="p-5 flex flex-col gap-5">
        {/* Bar chart */}
        <div>
          <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: "#a0b0a4" }}>
            Peak Sun Hours by Month
          </p>
          <div className="flex items-end gap-1.5" style={{ height: 80 }}>
            {monthlyData.map((m) => {
              const heightPct = maxPsh > 0 ? (m.psh / maxPsh) * 100 : 0;
              const isSelected = m.month === selectedMonth;
              const isBest = m.month === bestMonth.month;
              const color = pshColor(m.psh);
              return (
                <button
                  key={m.month}
                  onClick={() => onMonthSelect(m.month)}
                  className="flex-1 flex flex-col items-center gap-1 cursor-pointer group"
                  title={`${MONTHS_FULL[m.month - 1]}: ${m.psh.toFixed(1)}h`}
                >
                  <div className="w-full flex flex-col justify-end" style={{ height: 64 }}>
                    <div
                      className="w-full rounded-t-md transition-all"
                      style={{
                        height: `${heightPct}%`,
                        background: isSelected
                          ? color
                          : isBest
                          ? `${color}80`
                          : `${color}40`,
                        border: isSelected ? `1px solid ${color}` : "none",
                        minHeight: 4,
                      }}
                    />
                  </div>
                  <span
                    className="text-[8px] font-bold"
                    style={{ color: isSelected ? "#1c2b1e" : "#a0b0a4" }}
                  >
                    {MONTHS_SHORT[m.month - 1]}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Stats row */}
        <div className="grid grid-cols-3 gap-3">
          {[
            {
              label: "Best Month",
              value: MONTHS_SHORT[bestMonth.month - 1],
              sub: `${bestMonth.psh.toFixed(1)}h/day`,
              color: "var(--color-success)",
              icon: "ri-sun-fill",
            },
            {
              label: "Annual Avg",
              value: `${avgPsh.toFixed(1)}h`,
              sub: "peak sun hours",
              color: "#fbbf24",
              icon: "ri-sun-line",
            },
            {
              label: "Worst Month",
              value: MONTHS_SHORT[worstMonth.month - 1],
              sub: `${worstMonth.psh.toFixed(1)}h/day`,
              color: "var(--color-danger)",
              icon: "ri-cloud-line",
            },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-xl p-3 flex flex-col gap-1"
              style={{ background: `${stat.color}08`, border: `1px solid ${stat.color}18` }}
            >
              <div className="flex items-center gap-1.5">
                <i className={`${stat.icon} text-xs`} style={{ color: stat.color }} />
                <span className="text-[9px] font-black uppercase tracking-wider" style={{ color: "#a0b0a4" }}>
                  {stat.label}
                </span>
              </div>
              <p className="text-base font-black" style={{ color: "#1c2b1e" }}>{stat.value}</p>
              <p className="text-[10px]" style={{ color: "#6b7c6e" }}>{stat.sub}</p>
            </div>
          ))}
        </div>

        {/* Seasonal tips */}
        <div
          className="rounded-xl p-3.5"
          style={{ background: "#f8f6f1", border: "1px solid #e8e3da" }}
        >
          <p className="text-[10px] font-black uppercase tracking-widest mb-2" style={{ color: "#a0b0a4" }}>
            Seasonal Tips for {cityName}
          </p>
          <div className="flex flex-col gap-1.5">
            {[
              bestMonth.psh >= 6
                ? `${MONTHS_FULL[bestMonth.month - 1]} is peak solar — ${bestMonth.psh.toFixed(1)}h/day means you'll likely run a surplus`
                : `Even in the best month (${MONTHS_FULL[bestMonth.month - 1]}), solar is moderate at ${bestMonth.psh.toFixed(1)}h/day`,
              worstMonth.psh < 3
                ? `Avoid ${MONTHS_FULL[worstMonth.month - 1]} if possible — only ${worstMonth.psh.toFixed(1)}h/day, you'll need shore power or driving to charge`
                : `${MONTHS_FULL[worstMonth.month - 1]} is the weakest month at ${worstMonth.psh.toFixed(1)}h/day — plan loads accordingly`,
              avgPsh >= 5
                ? "This is a high-solar destination year-round — great for off-grid living"
                : avgPsh >= 3.5
                ? "Moderate solar year-round — a well-sized system will cope most months"
                : "Low solar destination — consider extra panels or a DC-DC charger for alternator charging",
            ].map((tip, i) => (
              <div key={i} className="flex items-start gap-2 text-xs leading-relaxed" style={{ color: "#6b7c6e" }}>
                <i className="ri-arrow-right-s-line" style={{ color: "var(--color-warning)" }} className="flex-shrink-0 mt-0.5" />
                {tip}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
