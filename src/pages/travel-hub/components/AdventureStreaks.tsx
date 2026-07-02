interface AdventurePin {
  id: string;
  pin_type: "been_there" | "want_to_go";
  visit_date: string | null;
  days_stayed: number | null;
  country: string | null;
  avg_sun_hours: number | null;
}

interface Props {
  pins: AdventurePin[];
}

interface Badge {
  id: string;
  icon: string;
  label: string;
  desc: string;
  color: string;
  bg: string;
  earned: boolean;
}

export default function AdventureStreaks({ pins }: Props) {
  const beenThere = pins.filter((p) => p.pin_type === "been_there");
  const countries = new Set(beenThere.map((p) => p.country).filter(Boolean));
  const totalDays = beenThere.reduce((s, p) => s + (p.days_stayed ?? 1), 0);
  const avgSun = beenThere.filter((p) => p.avg_sun_hours).length > 0
    ? beenThere.filter((p) => p.avg_sun_hours).reduce((s, p) => s + (p.avg_sun_hours ?? 0), 0) / beenThere.filter((p) => p.avg_sun_hours).length
    : 0;

  // Streak: consecutive months with at least one visit
  const visitMonths = new Set(
    beenThere
      .filter((p) => p.visit_date)
      .map((p) => {
        const d = new Date(p.visit_date!);
        return `${d.getFullYear()}-${d.getMonth()}`;
      })
  );

  const badges: Badge[] = [
    { id: "first_pin", icon: "ri-map-pin-fill", label: "First Pin", desc: "Added your first adventure pin", color: "var(--color-connect)", bg: "var(--color-connect-10)", earned: beenThere.length >= 1 },
    { id: "explorer", icon: "ri-compass-3-line", label: "Explorer", desc: "Visited 5 places", color: "var(--color-warning)", bg: "color-mix(in srgb, var(--color-warning) 10%, transparent)", earned: beenThere.length >= 5 },
    { id: "adventurer", icon: "ri-route-line", label: "Adventurer", desc: "Visited 15 places", color: "var(--color-danger)", bg: "color-mix(in srgb, var(--color-danger) 8%, transparent)", earned: beenThere.length >= 15 },
    { id: "globetrotter", icon: "ri-earth-line", label: "Globetrotter", desc: "Visited 3+ countries", color: "var(--color-accent)", bg: "color-mix(in srgb, var(--color-accent) 8%, transparent)", earned: countries.size >= 3 },
    { id: "solar_chaser", icon: "ri-sun-line", label: "Solar Chaser", desc: "Averaged 7+ sun hours", color: "var(--color-warning)", bg: "color-mix(in srgb, var(--color-warning) 10%, transparent)", earned: avgSun >= 7 },
    { id: "off_grid_week", icon: "ri-moon-line", label: "Off-Grid Week", desc: "7+ days off-grid total", color: "var(--color-success)", bg: "color-mix(in srgb, var(--color-success) 10%, transparent)", earned: totalDays >= 7 },
    { id: "off_grid_month", icon: "ri-calendar-check-line", label: "Off-Grid Month", desc: "30+ days off-grid total", color: "var(--color-success)", bg: "color-mix(in srgb, var(--color-success) 10%, transparent)", earned: totalDays >= 30 },
    { id: "wishlist_dreamer", icon: "ri-bookmark-fill", label: "Dreamer", desc: "Added 5+ wishlist pins", color: "var(--color-accent)", bg: "color-mix(in srgb, var(--color-accent) 8%, transparent)", earned: pins.filter((p) => p.pin_type === "want_to_go").length >= 5 },
    { id: "frequent_traveller", icon: "ri-flight-takeoff-line", label: "Frequent Traveller", desc: "Visited places in 6+ months", color: "var(--color-info)", bg: "color-mix(in srgb, var(--color-info) 8%, transparent)", earned: visitMonths.size >= 6 },
  ];

  const earned = badges.filter((b) => b.earned);
  const locked = badges.filter((b) => !b.earned);

  return (
    <div className="flex flex-col gap-4">
      {/* Earned badges */}
      {earned.length > 0 && (
        <div>
          <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: "var(--color-ink-faint)" }}>
            Earned Badges · {earned.length}
          </p>
          <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-5 gap-3">
            {earned.map((b) => (
              <div key={b.id} className="flex flex-col items-center gap-1.5 p-3 rounded-xl text-center" style={{ background: b.bg, border: `1px solid ${b.color}20` }}>
                <div className="w-10 h-10 flex items-center justify-center rounded-xl" style={{ background: "var(--color-card)" }}>
                  <i className={`${b.icon} text-lg`} style={{ color: b.color }} />
                </div>
                <p className="text-[10px] font-bold leading-tight" style={{ color: b.color }}>{b.label}</p>
                <p className="text-[9px] leading-tight" style={{ color: b.color, opacity: 0.7 }}>{b.desc}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Locked badges */}
      {locked.length > 0 && (
        <div>
          <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: "var(--color-ink-faint)" }}>
            Locked · {locked.length} to unlock
          </p>
          <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-5 gap-3">
            {locked.map((b) => (
              <div key={b.id} className="flex flex-col items-center gap-1.5 p-3 rounded-xl text-center opacity-40" style={{ background: "var(--color-surface-muted)", border: "1px solid var(--color-surface-border)" }}>
                <div className="w-10 h-10 flex items-center justify-center rounded-xl" style={{ background: "var(--color-card)" }}>
                  <i className={`${b.icon} text-lg`} style={{ color: "var(--color-ink-faint)" }} />
                </div>
                <p className="text-[10px] font-bold leading-tight" style={{ color: "var(--color-ink-muted)" }}>{b.label}</p>
                <p className="text-[9px] leading-tight" style={{ color: "var(--color-ink-faint)" }}>{b.desc}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {pins.length === 0 && (
        <div className="flex flex-col items-center justify-center py-10 text-center">
          <div className="w-12 h-12 flex items-center justify-center mb-3">
            <i className="ri-award-line text-3xl" style={{ color: "var(--color-ink-faint)" }} />
          </div>
          <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>No badges yet</p>
          <p className="text-xs" style={{ color: "var(--color-ink-faint)" }}>Add your first adventure pin to start earning badges.</p>
        </div>
      )}
    </div>
  );
}