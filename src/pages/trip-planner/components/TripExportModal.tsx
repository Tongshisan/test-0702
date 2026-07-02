import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { openPdfWindow } from "@/lib/pdfExport";

interface TripStop {
  id: string;
  location_name: string;
  lat: number | null;
  lng: number | null;
  arrive_date: string | null;
  depart_date: string | null;
  nights: number | null;
  avg_sun_hours: number | null;
  estimated_yield_wh: number | null;
  estimated_daily_load_wh: number | null;
  coverage_pct: number | null;
  distance_from_prev_km: number | null;
  driving_duration_min: number | null;
  weather_temp_max: number | null;
  weather_rain_chance: number | null;
  weather_cloud_cover: number | null;
  notes: string | null;
}

interface Trip {
  id: string;
  name: string;
  start_date: string | null;
  end_date: string | null;
  status: string;
  coverage_pct: number | null;
  worst_stop_name: string | null;
  worst_stop_psh: number | null;
  is_public: boolean;
  share_token: string | null;
}

function formatDate(d: string | null): string {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("en", { day: "numeric", month: "short", year: "numeric" });
}

function coverageColor(pct: number | null): string {
  if (pct == null) return "#94a3b8";
  if (pct >= 100) return "var(--color-success)";
  if (pct >= 80) return "var(--color-warning)";
  if (pct >= 60) return "var(--color-warning)";
  return "var(--color-danger)";
}

function coverageLabel(pct: number | null): string {
  if (pct == null) return "Unknown";
  if (pct >= 100) return "Fully covered";
  if (pct >= 80) return "Good coverage";
  if (pct >= 60) return "Tight — monitor";
  return "Insufficient — plan backup";
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function generateGPX(trip: Trip, stops: TripStop[]): string {
  const now = new Date().toISOString();
  const waypoints = stops
    .filter((s) => s.lat != null && s.lng != null)
    .map((s) => `    <wpt lat="${s.lat}" lon="${s.lng}">
      <name>${escapeXml(s.location_name)}</name>
      <desc>${s.nights ?? 1} night${(s.nights ?? 1) !== 1 ? "s" : ""} · ${s.avg_sun_hours?.toFixed(1) ?? "—"}h sun · ${s.coverage_pct ?? "—"}% coverage</desc>
    </wpt>`)
    .join("\n");

  const trackPoints = stops
    .filter((s) => s.lat != null && s.lng != null)
    .map((s) => `      <trkpt lat="${s.lat}" lon="${s.lng}"></trkpt>`)
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="DIY Off-Grid Advisor" xmlns="http://www.topografix.com/GPX/1/1">
  <metadata>
    <name>${escapeXml(trip.name)}</name>
    <desc>Off-grid trip itinerary with solar data</desc>
    <time>${now}</time>
  </metadata>
${waypoints}
  <trk>
    <name>${escapeXml(trip.name)}</name>
    <trkseg>
${trackPoints}
    </trkseg>
  </trk>
</gpx>`;
}

function downloadFile(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

interface TripExportModalProps {
  tripId: string;
  onClose: () => void;
}

export default function TripExportModal({ tripId, onClose }: TripExportModalProps) {
  const [trip, setTrip] = useState<Trip | null>(null);
  const [stops, setStops] = useState<TripStop[]>([]);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState<"pdf" | "gpx" | null>(null);

  useEffect(() => {
    Promise.all([
      supabase.from("trips").select("*").eq("id", tripId).maybeSingle(),
      supabase.from("trip_stops").select("*").eq("trip_id", tripId).order("order_index"),
    ]).then(([tripRes, stopsRes]) => {
      if (tripRes.data) setTrip(tripRes.data as Trip);
      if (stopsRes.data) setStops(stopsRes.data as TripStop[]);
      setLoading(false);
    });
  }, [tripId]);

  const handleExportPDF = () => {
    if (!trip || stops.length === 0) return;
    setExporting("pdf");
    const sections = [
      {
        title: "Trip Overview",
        rows: [
          { label: "Trip Name", value: trip.name },
          { label: "Start Date", value: formatDate(trip.start_date) },
          { label: "End Date", value: formatDate(trip.end_date) },
          { label: "Total Stops", value: `${stops.length}` },
          { label: "Overall Solar Coverage", value: `${trip.coverage_pct ?? "—"}%` },
          { label: "Status", value: trip.status.charAt(0).toUpperCase() + trip.status.slice(1) },
        ],
      },
      {
        title: "Daily Itinerary",
        rows: stops.map((s, i) => ({
          label: `Day ${i + 1}: ${s.location_name}`,
          value: `${s.nights ?? 1} night${(s.nights ?? 1) !== 1 ? "s" : ""}`,
          sub: `${s.avg_sun_hours?.toFixed(1) ?? "—"}h sun · ${s.coverage_pct ?? "—"}% coverage${s.distance_from_prev_km ? ` · ${s.distance_from_prev_km}km drive` : ""}`,
        })),
      },
      {
        title: "Solar Forecast Per Stop",
        rows: stops.map((s) => ({
          label: s.location_name,
          value: `${s.coverage_pct ?? "—"}%`,
          sub: `Yield: ${s.estimated_yield_wh?.toLocaleString() ?? "—"}Wh · Load: ${s.estimated_daily_load_wh?.toLocaleString() ?? "—"}Wh`,
        })),
      },
    ];

    if (stops.some((s) => s.weather_temp_max != null)) {
      sections.push({
        title: "Weather Forecast",
        rows: stops
          .filter((s) => s.weather_temp_max != null)
          .map((s) => ({
            label: s.location_name,
            value: `${s.weather_temp_max}°C max`,
            sub: `${s.weather_rain_chance ?? "—"}% rain · ${s.weather_cloud_cover ?? "—"}% cloud`,
          })),
      });
    }

    openPdfWindow({
      title: trip.name,
      subtitle: "Off-Grid Trip Itinerary with Solar Forecast",
      meta: [
        { label: "Stops", value: `${stops.length}` },
        { label: "Coverage", value: `${trip.coverage_pct ?? "—"}%` },
        { label: "Generated", value: new Date().toLocaleDateString("en-AU") },
      ],
      sections,
      footer: "DIY Off-Grid Advisor · diyoffgridadvisor.com · Plan smarter, camp longer.",
      accentColor: "var(--color-warning)",
    });
    setExporting(null);
  };

  const handleExportGPX = () => {
    if (!trip || stops.length === 0) return;
    setExporting("gpx");
    const gpx = generateGPX(trip, stops);
    const filename = `${trip.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.gpx`;
    downloadFile(gpx, filename, "application/gpx+xml");
    setExporting(null);
  };

  const totalDistance = stops.reduce((sum, s) => sum + (s.distance_from_prev_km ?? 0), 0);
  const totalDriving = stops.reduce((sum, s) => sum + (s.driving_duration_min ?? 0), 0);

  return (
    <div className="fixed inset-0 z-[400] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4" onClick={onClose}>
      <div className="bg-white rounded-2xl border w-full max-w-lg max-h-[90vh] overflow-y-auto" style={{ borderColor: "#e0dbd0" }} onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b" style={{ borderColor: "#e8e3da" }}>
          <div>
            <h2 className="text-base font-black" style={{ color: "var(--color-ink)" }}>Export Trip</h2>
            <p className="text-xs" style={{ color: "#7a8a7c" }}>Download as PDF or GPX</p>
          </div>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer" style={{ background: "#f0ece4" }}>
            <i className="ri-close-line text-sm" style={{ color: "#7a8a7c" }} />
          </button>
        </div>

        <div className="p-5 flex flex-col gap-5">
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <i className="ri-loader-4-line text-2xl animate-spin" style={{ color: "#a0b0a4" }} />
            </div>
          ) : !trip ? (
            <div className="text-center py-8">
              <p className="text-sm" style={{ color: "#9a9a8a" }}>Trip not found</p>
            </div>
          ) : (
            <>
              {/* Trip summary */}
              <div className="rounded-xl border p-4" style={{ background: "#faf8f4", borderColor: "#e8e3da" }}>
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div>
                    <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{trip.name}</p>
                    <p className="text-[11px]" style={{ color: "#9a9a8a" }}>
                      {formatDate(trip.start_date)} — {formatDate(trip.end_date)} · {stops.length} stops
                    </p>
                  </div>
                  <div className="flex items-center gap-1 px-2 py-0.5 rounded-full" style={{ background: `${coverageColor(trip.coverage_pct)}12` }}>
                    <i className="ri-sun-line text-[9px]" style={{ color: coverageColor(trip.coverage_pct) }} />
                    <span className="text-[9px] font-bold" style={{ color: coverageColor(trip.coverage_pct) }}>{trip.coverage_pct ?? "—"}%</span>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div className="p-2 rounded-lg" style={{ background: "#fff" }}>
                    <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "#a0b0a4" }}>Distance</p>
                    <p className="text-sm font-black" style={{ color: "var(--color-ink)" }}>{totalDistance > 0 ? `${totalDistance} km` : "—"}</p>
                  </div>
                  <div className="p-2 rounded-lg" style={{ background: "#fff" }}>
                    <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "#a0b0a4" }}>Drive Time</p>
                    <p className="text-sm font-black" style={{ color: "var(--color-ink)" }}>{totalDriving > 0 ? `${Math.round(totalDriving / 60)}h ${totalDriving % 60}m` : "—"}</p>
                  </div>
                  <div className="p-2 rounded-lg" style={{ background: "#fff" }}>
                    <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "#a0b0a4" }}>Worst Stop</p>
                    <p className="text-xs font-black" style={{ color: "var(--color-ink)" }}>{trip.worst_stop_name ?? "—"}</p>
                  </div>
                </div>
              </div>

              {/* Export options */}
              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={handleExportPDF}
                  disabled={exporting === "pdf"}
                  className="flex flex-col items-center gap-2 p-4 rounded-xl border text-left cursor-pointer transition-all disabled:opacity-60"
                  style={{ background: "#fff", borderColor: "#e8e3da" }}
                >
                  <div className="w-10 h-10 flex items-center justify-center rounded-xl" style={{ background: "color-mix(in srgb, var(--color-danger) 7%, transparent)" }}>
                    <i className="ri-file-pdf-line text-lg" style={{ color: "var(--color-danger)" }} />
                  </div>
                  <div className="text-center">
                    <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>PDF</p>
                    <p className="text-[10px]" style={{ color: "#7a8a7c" }}>Printable itinerary</p>
                  </div>
                  <span className="text-[10px] font-bold px-3 py-1.5 rounded-lg text-white" style={{ background: "var(--color-danger)" }}>
                    {exporting === "pdf" ? "Generating..." : "Download"}
                  </span>
                </button>

                <button
                  onClick={handleExportGPX}
                  disabled={exporting === "gpx"}
                  className="flex flex-col items-center gap-2 p-4 rounded-xl border text-left cursor-pointer transition-all disabled:opacity-60"
                  style={{ background: "#fff", borderColor: "#e8e3da" }}
                >
                  <div className="w-10 h-10 flex items-center justify-center rounded-xl" style={{ background: "color-mix(in srgb, var(--color-success) 7%, transparent)" }}>
                    <i className="ri-map-pin-line text-lg" style={{ color: "var(--color-success)" }} />
                  </div>
                  <div className="text-center">
                    <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>GPX</p>
                    <p className="text-[10px]" style={{ color: "#7a8a7c" }}>For GPS devices</p>
                  </div>
                  <span className="text-[10px] font-bold px-3 py-1.5 rounded-lg text-white" style={{ background: "var(--color-success)" }}>
                    {exporting === "gpx" ? "Generating..." : "Download"}
                  </span>
                </button>
              </div>

              {/* Share link */}
              {trip.is_public && (
                <div className="rounded-xl p-3 border" style={{ background: "#faf8f4", borderColor: "#e8e3da" }}>
                  <p className="text-[11px] font-bold mb-1.5" style={{ color: "var(--color-ink)" }}>Share Link</p>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      value={`${window.location.origin}/trip/${trip.id}`}
                      className="flex-1 px-3 py-2 rounded-xl text-[11px] border outline-none"
                      style={{ background: "#fff", borderColor: "#e8e3da", color: "#1c2b1e" }}
                    />
                    <button
                      onClick={() => navigator.clipboard.writeText(`${window.location.origin}/trip/${trip.id}`)}
                      className="px-3 py-2 rounded-xl text-[11px] font-bold cursor-pointer whitespace-nowrap"
                      style={{ background: "#f5f2ec", border: "1px solid #e8e3da", color: "#7a8a7c" }}
                    >
                      <i className="ri-clipboard-line mr-1" />Copy
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}