import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

interface TripStop {
  id: string;
  trip_id: string;
  location_name: string;
  lat: number | null;
  lng: number | null;
  arrive_date: string | null;
  depart_date: string | null;
  nights: number | null;
  order_index: number;
  avg_sun_hours: number | null;
  estimated_yield_wh: number | null;
  estimated_daily_load_wh: number | null;
  coverage_pct: number | null;
  notes: string | null;
  distance_from_prev_km: number | null;
  driving_duration_min: number | null;
  weather_temp_max: number | null;
  weather_rain_chance: number | null;
  weather_cloud_cover: number | null;
}

function coverageColor(pct: number | null): string {
  if (pct == null) return "var(--color-ink-faint)";
  if (pct >= 100) return "var(--color-success)";
  if (pct >= 80) return "var(--color-build, var(--color-warning))";
  if (pct >= 60) return "var(--color-warning)";
  return "var(--color-danger)";
}

function coverageLabel(pct: number | null): string {
  if (pct == null) return "Unknown";
  if (pct >= 100) return "Surplus";
  if (pct >= 80) return "Good";
  if (pct >= 60) return "Tight";
  return "Insufficient";
}

function formatDate(d: string | null): string {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("en", { day: "numeric", month: "short" });
}

function formatDuration(mins: number | null): string {
  if (!mins) return "";
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m}min`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}min`;
}

interface Props {
  stop: TripStop;
  index: number;
  isCalculating: boolean;
  onRemove: (id: string) => void;
  onCheckIn?: (stopId: string, stopName: string, index: number) => void;
  hasJournalEntry?: boolean;
}

export default function TripStopCard({ stop, index, isCalculating, onRemove, onCheckIn, hasJournalEntry }: Props) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: stop.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    zIndex: isDragging ? 50 : "auto",
  };

  const color = coverageColor(stop.coverage_pct);
  const nights = stop.nights ?? 1;
  const hasWeather = stop.weather_temp_max != null || stop.weather_rain_chance != null;
  const rainHigh = (stop.weather_rain_chance ?? 0) > 60;
  const cloudHigh = (stop.weather_cloud_cover ?? 0) > 70;

  return (
    <div ref={setNodeRef} style={style} className="flex flex-col gap-0">
      {/* Driving distance connector */}
      {index > 0 && (stop.distance_from_prev_km != null || stop.driving_duration_min != null) && (
        <div className="flex items-center gap-2 px-4 py-1.5 ml-10">
          <div className="w-px h-4 flex-shrink-0" style={{ background: "var(--color-border-light)" }} />
          <div className="flex items-center gap-2">
            <i className="ri-car-line text-[10px]" style={{ color: "var(--color-ink-faint)" }} />
            {stop.distance_from_prev_km != null && (
              <span className="text-[10px] font-semibold" style={{ color: "var(--color-ink-muted)" }}>{stop.distance_from_prev_km} km</span>
            )}
            {stop.driving_duration_min != null && (
              <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>· {formatDuration(stop.driving_duration_min)}</span>
            )}
          </div>
        </div>
      )}

      <div className="flex items-start gap-3 p-4 rounded-2xl border transition-all" style={{ background: "var(--color-card)", borderColor: isDragging ? "var(--color-build, var(--color-warning))" : "var(--color-border-light)" }}>
        {/* Drag handle + step number */}
        <div className="flex flex-col items-center gap-1 flex-shrink-0">
          <div
            {...attributes}
            {...listeners}
            className="w-7 h-7 flex items-center justify-center rounded-full text-xs font-black text-white cursor-grab active:cursor-grabbing select-none"
            style={{ background: "var(--color-build, var(--color-warning))" }}
            title="Drag to reorder"
          >
            {index + 1}
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div className="flex-1 min-w-0">
              <p className="text-sm font-black truncate" style={{ color: "var(--color-ink)" }}>{stop.location_name}</p>
              <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
                {stop.arrive_date ? formatDate(stop.arrive_date) : "Date TBD"}
                {stop.depart_date && ` → ${formatDate(stop.depart_date)}`}
                {` · ${nights} night${nights !== 1 ? "s" : ""}`}
              </p>
            </div>
            <button
              onClick={() => onRemove(stop.id)}
              className="w-6 h-6 flex items-center justify-center rounded-full cursor-pointer flex-shrink-0"
              style={{ background: "var(--color-surface-muted)" }}
            >
              <i className="ri-close-line text-[10px]" style={{ color: "var(--color-ink-muted)" }} />
            </button>
          </div>

          {/* Solar forecast */}
          {isCalculating ? (
            <div className="mt-2 h-7 rounded-xl animate-pulse" style={{ background: "var(--color-surface-muted)" }} />
          ) : stop.avg_sun_hours != null ? (
            <div className="mt-2 flex items-center gap-3 flex-wrap">
              <div className="flex items-center gap-1.5">
                <i className="ri-sun-line text-[11px]" style={{ color: "var(--color-build, var(--color-warning))" }} />
                <span className="text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>{stop.avg_sun_hours.toFixed(1)}h/day</span>
              </div>
              {stop.coverage_pct != null && (
                <>
                  <div className="w-px h-3" style={{ background: "var(--color-border-light)" }} />
                  <div className="flex items-center gap-1.5">
                    <div className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: color }} />
                    <span className="text-[11px] font-semibold" style={{ color }}>{stop.coverage_pct}% · {coverageLabel(stop.coverage_pct)}</span>
                  </div>
                </>
              )}
            </div>
          ) : stop.lat != null ? (
            <p className="text-[10px] mt-1.5" style={{ color: "var(--color-ink-faint)" }}>Calculating solar...</p>
          ) : (
            <p className="text-[10px] mt-1.5" style={{ color: "var(--color-ink-faint)" }}>No coordinates — solar unavailable</p>
          )}

          {/* Weather row */}
          {hasWeather && (
            <div className="mt-2 flex items-center gap-3 flex-wrap">
              {stop.weather_temp_max != null && (
                <div className="flex items-center gap-1">
                  <i className="ri-temp-hot-line text-[10px]" style={{ color: "var(--color-build, var(--color-warning))" }} />
                  <span className="text-[10px] font-semibold" style={{ color: "var(--color-ink)" }}>{stop.weather_temp_max}°C</span>
                </div>
              )}
              {stop.weather_rain_chance != null && (
                <div className="flex items-center gap-1">
                  <i className="ri-rainy-line text-[10px]" style={{ color: rainHigh ? "var(--color-danger)" : "#38bdf8" }} />
                  <span className="text-[10px] font-semibold" style={{ color: rainHigh ? "var(--color-danger)" : "var(--color-ink)" }}>{stop.weather_rain_chance}% rain</span>
                </div>
              )}
              {cloudHigh && (
                <div className="flex items-center gap-1">
                  <i className="ri-cloud-line text-[10px]" style={{ color: "var(--color-warning)" }} />
                  <span className="text-[10px] font-semibold" style={{ color: "var(--color-warning)" }}>Cloudy — solar may be reduced</span>
                </div>
              )}
            </div>
          )}

          {/* Check-in + journal indicator */}
          <div className="mt-2 flex items-center gap-2">
            {hasJournalEntry ? (
              <span className="flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full" style={{ background: "rgba(34,197,94,0.08)", color: "var(--color-success)" }}>
                <i className="ri-check-line" />Checked in
              </span>
            ) : (
              onCheckIn && (
                <button
                  onClick={() => onCheckIn(stop.id, stop.location_name, index)}
                  className="flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full cursor-pointer transition-all"
                  style={{ background: "color-mix(in srgb, var(--color-warning) 8%, transparent)", color: "var(--color-build, var(--color-warning))", border: "1px solid color-mix(in srgb, var(--color-warning) 15%, transparent)" }}
                >
                  <i className="ri-edit-line" />Check in
                </button>
              )
            )}
          </div>
        </div>
      </div>
    </div>
  );
}