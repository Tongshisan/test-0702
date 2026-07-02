import { useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import FadeIn from "@/components/base/FadeIn";
import { safeParseJson } from "@/lib/safeStorage";

interface TripReport {
  tripName: string;
  destination: string;
  dates: string;
  totalDays: number;
  journalEntries: number;
  avgSolarHours: number;
  weatherSummary: string;
  systemPerformed: string;
  highlights: string[];
}

interface Props {
  tripId: string;
}

export default function AutoTripReport({ tripId }: Props) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [report, setReport] = useState<TripReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  const generateReport = useCallback(async () => {
    if (!user) return;
    setLoading(true);

    try {
      // Fetch trip
      const { data: trip } = await supabase
        .from("trips")
        .select("name, destination_name, start_date, end_date")
        .eq("id", tripId)
        .eq("user_id", user.id)
        .maybeSingle();

      if (!trip) { setLoading(false); return; }

      // Fetch journal entries
      const { data: entries } = await supabase
        .from("trip_journal_entries")
        .select("content, created_at, mood, location_name")
        .eq("trip_id", tripId)
        .order("created_at");

      // Fetch weather cache
      const { data: weather } = await supabase
        .from("trip_weather_cache")
        .select("forecast_data, cached_at")
        .eq("trip_id", tripId)
        .order("cached_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      const start = new Date(trip.start_date as string);
      const end = new Date(trip.end_date as string);
      const days = Math.max(1, Math.ceil((end.getTime() - start.getTime()) / 86400000));

      // Parse weather summary
      let avgSolar = 0;
      let weatherSummary = "Weather data not available";
      if (weather?.forecast_data) {
        try {
          const forecast = safeParseJson(weather.forecast_data as string, null);
          const solarHours = forecast.daily?.map((d: { psh?: number }) => d.psh ?? 0) ?? [];
          avgSolar = solarHours.length > 0
            ? Math.round(solarHours.reduce((a: number, b: number) => a + b, 0) / solarHours.length * 10) / 10
            : 0;
          weatherSummary = `${days} days, avg ${avgSolar}h sun/day`;
        } catch {
          // ignore
        }
      }

      // Extract highlights from journal
      const highlights = (entries ?? [])
        .filter((e) => e.content)
        .slice(0, 3)
        .map((e) => {
          const text = e.content as string;
          return text.length > 60 ? text.substring(0, 60) + "..." : text;
        });

      setReport({
        tripName: (trip.name as string) || "Trip",
        destination: (trip.destination_name as string) || "Unknown",
        dates: `${start.toLocaleDateString("en-AU", { day: "numeric", month: "short" })} – ${end.toLocaleDateString("en-AU", { day: "numeric", month: "short" })}`,
        totalDays: days,
        journalEntries: (entries ?? []).length,
        avgSolarHours: avgSolar,
        weatherSummary,
        systemPerformed: avgSolar > 5 ? "System performed well" : avgSolar > 3 ? "System adequate, monitor closely" : "Consider upgrading before next trip",
        highlights,
      });

      setShowPreview(true);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [user, tripId]);

  if (!showPreview) {
    return (
      <button
        onClick={generateReport}
        disabled={loading}
        className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap transition-all disabled:opacity-60"
        style={{ background: "var(--color-warning)" }}
      >
        {loading ? (
          <><div className="w-3.5 h-3.5 border border-white/30 border-t-white rounded-full animate-spin" />Generating...</>
        ) : (
          <><i className="ri-file-list-3-line text-[10px]" />Generate trip report</>
        )}
      </button>
    );
  }

  if (!report) return null;

  return (
    <FadeIn>
      <div className="rounded-2xl overflow-hidden" style={{ background: "#fff", border: "1px solid #e0dbd0" }}>
        {/* Header */}
        <div className="p-5" style={{ background: "linear-gradient(135deg, #f9731610 0%, #faf8f4 100%)" }}>
          <div className="flex items-center gap-2 mb-2">
            <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: "#f9731620" }}>
              <i className="ri-route-line text-sm" style={{ color: "var(--color-warning)" }} />
            </div>
            <span className="text-[10px] font-black uppercase tracking-widest" style={{ color: "var(--color-warning)" }}>Trip Report</span>
          </div>
          <h3 className="text-lg font-black" style={{ color: "var(--color-ink)" }}>{report.tripName}</h3>
          <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>{report.destination} · {report.dates}</p>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-3 gap-px" style={{ background: "#e0dbd0" }}>
          {[
            { label: "Days", value: report.totalDays, icon: "ri-calendar-line" },
            { label: "Journal entries", value: report.journalEntries, icon: "ri-book-open-line" },
            { label: "Avg sun/day", value: `${report.avgSolarHours}h`, icon: "ri-sun-line" },
          ].map((stat) => (
            <div key={stat.label} className="flex flex-col items-center py-3" style={{ background: "#fff" }}>
              <i className={`${stat.icon} text-xs mb-1`} style={{ color: "#a0b0a4" }} />
              <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{stat.value}</p>
              <p className="text-[9px]" style={{ color: "#a0b0a4" }}>{stat.label}</p>
            </div>
          ))}
        </div>

        {/* Summary */}
        <div className="p-4">
          <div className="flex items-center gap-2 mb-2">
            <i className="ri-bar-chart-line text-xs" style={{ color: "var(--color-success)" }} />
            <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{report.systemPerformed}</p>
          </div>
          <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{report.weatherSummary}</p>

          {report.highlights.length > 0 && (
            <div className="mt-3">
              <p className="text-[10px] font-black uppercase tracking-widest mb-2" style={{ color: "#a0b0a4" }}>Journal highlights</p>
              {report.highlights.map((h, i) => (
                <div key={i} className="flex items-start gap-2 py-1.5">
                  <div className="w-1 h-1 rounded-full mt-1.5 flex-shrink-0" style={{ background: "var(--color-warning)" }} />
                  <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{h}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex gap-2 p-4 pt-0">
          <button
            onClick={() => navigate(`/community-hub?modal=create&type=trip-report&title=${encodeURIComponent(`Trip report: ${report.tripName}`)}`)}            className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap transition-all"
            style={{ background: "var(--color-warning)" }}
          >
            <i className="ri-share-line text-[10px]" />
            Share to community
          </button>
          <button
            onClick={() => setShowPreview(false)}
            className="px-4 py-2.5 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap transition-all"
            style={{ border: "1px solid #e0dbd0", color: "#6b7c6e", background: "#fff" }}
          >
            Close
          </button>
        </div>
      </div>
    </FadeIn>
  );
}