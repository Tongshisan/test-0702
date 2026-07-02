interface AdventurePin {
  id: string;
  pin_type: "been_there" | "want_to_go";
  location_name: string;
  country: string | null;
  region: string | null;
  days_stayed: number | null;
  avg_sun_hours: number | null;
  soc_on_arrival: number | null;
  soc_on_departure: number | null;
}

interface AdventureStatsBarProps {
  pins: AdventurePin[];
  totalTripKm: number;
}

export default function AdventureStatsBar({ pins, totalTripKm }: AdventureStatsBarProps) {
  const beenThere = pins.filter((p) => p.pin_type === "been_there");
  const wantToGo = pins.filter((p) => p.pin_type === "want_to_go");

  const countries = new Set(beenThere.map((p) => p.country).filter(Boolean));
  const totalDays = beenThere.reduce((sum, p) => sum + (p.days_stayed ?? 1), 0);
  const avgSun = beenThere.filter((p) => p.avg_sun_hours).length > 0
    ? beenThere.filter((p) => p.avg_sun_hours).reduce((sum, p) => sum + (p.avg_sun_hours ?? 0), 0) / beenThere.filter((p) => p.avg_sun_hours).length
    : null;

  const stats = [
    {
      icon: "ri-map-pin-fill",
      value: beenThere.length,
      label: "Places Visited",
      color: "var(--color-connect)",
      bg: "var(--color-connect-10)",
    },
    {
      icon: "ri-earth-line",
      value: countries.size,
      label: "Countries",
      color: "var(--color-warning)",
      bg: "color-mix(in srgb, var(--color-warning) 10%, transparent)",
    },
    {
      icon: "ri-bookmark-line",
      value: wantToGo.length,
      label: "On Wishlist",
      color: "var(--color-accent)",
      bg: "color-mix(in srgb, var(--color-accent) 8%, transparent)",
    },
    {
      icon: "ri-calendar-line",
      value: totalDays,
      label: "Days Off-Grid",
      color: "var(--color-success)",
      bg: "color-mix(in srgb, var(--color-success) 10%, transparent)",
    },
    ...(totalTripKm > 0 ? [{
      icon: "ri-route-line",
      value: totalTripKm >= 1000 ? `${(totalTripKm / 1000).toFixed(1)}k` : totalTripKm,
      label: "km Driven",
      color: "var(--color-danger)",
      bg: "color-mix(in srgb, var(--color-danger) 8%, transparent)",
    }] : []),
    ...(avgSun !== null ? [{
      icon: "ri-sun-line",
      value: `${avgSun.toFixed(1)}h`,
      label: "Avg Sun Hours",
      color: "var(--color-warning)",
      bg: "color-mix(in srgb, var(--color-warning) 10%, transparent)",
    }] : []),
  ];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
      {stats.map((stat) => (
        <div
          key={stat.label}
          className="flex flex-col items-center justify-center p-3 rounded-xl text-center"
          style={{ background: stat.bg, border: `1px solid ${stat.color}20` }}
        >
          <div className="w-8 h-8 flex items-center justify-center rounded-lg mb-1.5" style={{ background: "#fff" }}>
            <i className={`${stat.icon} text-sm`} style={{ color: stat.color }} />
          </div>
          <p className="text-lg font-black leading-none mb-0.5" style={{ color: stat.color }}>{stat.value}</p>
          <p className="text-[9px] font-semibold uppercase tracking-wide" style={{ color: stat.color, opacity: 0.7 }}>{stat.label}</p>
        </div>
      ))}
    </div>
  );
}
