interface TripStop {
  id: string;
  location_name: string;
  lat: number | null;
  lng: number | null;
  coverage_pct: number | null;
}

interface Props {
  stops: TripStop[];
}

function coverageColor(pct: number | null): string {
  if (pct == null) return "#94a3b8";
  if (pct >= 100) return "var(--color-success)";
  if (pct >= 80) return "var(--color-warning)";
  if (pct >= 60) return "var(--color-warning)";
  return "var(--color-danger)";
}

export default function TripRouteMap({ stops }: Props) {
  const validStops = stops.filter((s) => s.lat != null && s.lng != null);

  if (validStops.length === 0) {
    return (
      <div className="rounded-2xl border flex items-center justify-center bg-background-100 border-background-200" style={{ height: 220 }}>
        <div className="text-center">
          <i className="ri-map-2-line text-2xl mb-2 block text-foreground-400" />
          <p className="text-xs text-foreground-500">Add stops with coordinates to see the route map</p>
        </div>
      </div>
    );
  }

  // Build a Google Maps embed URL with all waypoints
  const origin = `${validStops[0].lat},${validStops[0].lng}`;
  const destination = `${validStops[validStops.length - 1].lat},${validStops[validStops.length - 1].lng}`;
  const waypoints = validStops.slice(1, -1).map((s) => `${s.lat},${s.lng}`).join("|");

  // Use the simple embed which requires no API key
  // The directions embed key variant is removed — keys must never be hardcoded in frontend code
  const mapSrc = `https://maps.google.com/maps?q=${origin}&z=5&output=embed`;

  return (
    <div className="rounded-2xl border overflow-hidden border-background-200">
      {/* Map header */}
      <div className="flex items-center justify-between px-4 py-2.5 border-b bg-background-50 border-background-100">
        <div className="flex items-center gap-2">
          <i className="ri-map-2-line text-sm text-foreground-500" />
          <span className="text-xs font-bold text-foreground-900">Route Map</span>
          <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold bg-background-100 text-foreground-500">{validStops.length} stops</span>
        </div>
        <a
          href={`https://www.google.com/maps/dir/${validStops.map((s) => `${s.lat},${s.lng}`).join("/")}`}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-1 text-[10px] font-semibold cursor-pointer text-foreground-500"
        >
          <i className="ri-external-link-line text-[10px]" />
          Open in Maps
        </a>
      </div>

      {/* Map embed */}
      <div style={{ height: 220, position: "relative" }}>
        <iframe
          title="Trip route map"
          width="100%"
          height="100%"
          style={{ border: 0 }}
          src={`https://maps.google.com/maps?q=${origin}&z=${validStops.length === 1 ? 10 : 5}&output=embed`}
          allowFullScreen
          loading="lazy"
        />
        {/* Stop legend overlay */}
        <div className="absolute bottom-2 left-2 flex flex-col gap-1 max-h-32 overflow-y-auto">
          {validStops.map((s, i) => (
            <div key={s.id} className="flex items-center gap-1.5 px-2 py-1 rounded-lg" style={{ background: "rgba(255,255,255,0.92)", backdropFilter: "blur(4px)" }}>
              <div className="w-4 h-4 flex items-center justify-center rounded-full text-[8px] font-black text-white flex-shrink-0" style={{ background: coverageColor(s.coverage_pct) }}>
                {i + 1}
              </div>
              <span className="text-[10px] font-semibold truncate max-w-[120px] text-foreground-900">{s.location_name.split(",")[0]}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
