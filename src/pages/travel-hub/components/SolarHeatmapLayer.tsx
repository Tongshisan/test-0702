import { useEffect, useRef, useState } from "react";
import { GOOGLE_MAPS_API_KEY } from "../lib/mapsConfig";

// Solar potential data by region (avg peak sun hours)
const SOLAR_REGIONS = [
  // Australia
  { lat: -22.0, lng: 114.0, weight: 0.98, label: "Pilbara WA" },
  { lat: -25.0, lng: 130.0, weight: 0.95, label: "Central Australia" },
  { lat: -20.0, lng: 140.0, weight: 0.93, label: "NW Queensland" },
  { lat: -28.0, lng: 114.0, weight: 0.90, label: "Mid West WA" },
  { lat: -30.0, lng: 136.0, weight: 0.88, label: "SA Outback" },
  { lat: -17.0, lng: 133.0, weight: 0.91, label: "NT Top End" },
  { lat: -23.0, lng: 150.0, weight: 0.85, label: "Central QLD" },
  { lat: -32.0, lng: 116.0, weight: 0.82, label: "Perth Region" },
  { lat: -34.0, lng: 138.0, weight: 0.78, label: "Adelaide" },
  { lat: -33.8, lng: 151.0, weight: 0.72, label: "Sydney" },
  { lat: -37.8, lng: 145.0, weight: 0.65, label: "Melbourne" },
  { lat: -42.0, lng: 147.0, weight: 0.58, label: "Tasmania" },
  // New Zealand
  { lat: -36.8, lng: 174.7, weight: 0.62, label: "Auckland" },
  { lat: -41.3, lng: 174.8, weight: 0.60, label: "Wellington" },
  { lat: -43.5, lng: 172.6, weight: 0.58, label: "Christchurch" },
  { lat: -45.0, lng: 168.0, weight: 0.50, label: "Queenstown" },
  // South Africa
  { lat: -28.0, lng: 24.0, weight: 0.96, label: "Karoo" },
  { lat: -22.0, lng: 17.0, weight: 0.97, label: "Namibia" },
  { lat: -33.9, lng: 18.4, weight: 0.80, label: "Cape Town" },
  // USA
  { lat: 36.0, lng: -115.0, weight: 0.94, label: "Nevada" },
  { lat: 33.0, lng: -112.0, weight: 0.95, label: "Arizona" },
  { lat: 35.0, lng: -106.0, weight: 0.90, label: "New Mexico" },
  { lat: 37.0, lng: -119.0, weight: 0.85, label: "California" },
  { lat: 30.0, lng: -97.0, weight: 0.82, label: "Texas" },
  { lat: 47.0, lng: -122.0, weight: 0.52, label: "Pacific NW" },
  // Europe
  { lat: 37.0, lng: -4.0, weight: 0.82, label: "Andalusia" },
  { lat: 41.0, lng: 14.0, weight: 0.78, label: "Southern Italy" },
  { lat: 43.0, lng: 3.0, weight: 0.72, label: "South France" },
  { lat: 51.5, lng: -0.1, weight: 0.42, label: "London" },
  { lat: 57.0, lng: -4.0, weight: 0.38, label: "Scotland" },
  // Canada
  { lat: 51.0, lng: -114.0, weight: 0.72, label: "Alberta" },
  { lat: 49.0, lng: -123.0, weight: 0.50, label: "BC Coast" },
];

interface Props {
  visible: boolean;
}

export default function SolarHeatmapLayer({ visible }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const heatmapRef = useRef<any>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const g = (window as any).google;
    if (g?.maps?.visualization) { setReady(true); return; }

    const existing = document.querySelector('script[src*="maps.googleapis.com"]');
    if (existing) {
      const check = setInterval(() => {
        if ((window as any).google?.maps?.visualization) { clearInterval(check); setReady(true); }
      }, 200);
      return () => clearInterval(check);
    }

    const script = document.createElement("script");
    script.src = `https://maps.googleapis.com/maps/api/js?key=${GOOGLE_MAPS_API_KEY}&libraries=visualization,places&loading=async`;
    script.async = true;
    script.onload = () => setReady(true);
    document.head.appendChild(script);
    return () => { script.onload = null; };
  }, []);

  useEffect(() => {
    if (!ready || !containerRef.current || mapRef.current) return;
    const g = (window as any).google;
    const map = new g.maps.Map(containerRef.current, {
      center: { lat: -25, lng: 134 },
      zoom: 3,
      mapTypeId: "terrain",
      streetViewControl: false,
      mapTypeControl: false,
    });
    mapRef.current = map;

    const data = SOLAR_REGIONS.map((r) => ({
      location: new g.maps.LatLng(r.lat, r.lng),
      weight: r.weight,
    }));

    heatmapRef.current = new g.maps.visualization.HeatmapLayer({
      data,
      map: visible ? map : null,
      radius: 80,
      opacity: 0.7,
      gradient: [
        "rgba(0,0,255,0)",
        "rgba(0,100,255,0.3)",
        "rgba(0,200,200,0.5)",
        "rgba(0,255,100,0.6)",
        "rgba(100,255,0,0.7)",
        "rgba(200,255,0,0.8)",
        "rgba(255,200,0,0.85)",
        "rgba(255,100,0,0.9)",
        "rgba(255,0,0,1)",
      ],
    });
  }, [ready, visible]);

  useEffect(() => {
    if (!heatmapRef.current || !mapRef.current) return;
    heatmapRef.current.setMap(visible ? mapRef.current : null);
  }, [visible]);

  return (
    <div className="flex flex-col gap-3">
      <div ref={containerRef} className="w-full rounded-2xl overflow-hidden border" style={{ height: "420px", borderColor: "var(--color-surface-border)" }} />

      {/* Legend */}
      <div className="flex items-center gap-3 flex-wrap">
        <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: "var(--color-ink-faint)" }}>Solar Potential</p>
        <div className="flex items-center gap-1.5">
          <div className="w-16 h-3 rounded-full" style={{ background: "linear-gradient(to right, rgba(0,100,255,0.5), rgba(0,255,100,0.7), rgba(255,200,0,0.85), rgba(255,0,0,1))" }} />
          <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>Low → High</span>
        </div>
        <div className="flex items-center gap-3 ml-auto flex-wrap">
          {[
            { label: "9+ hrs/day", color: "#ef4444" },
            { label: "7–9 hrs", color: "#f59e0b" },
            { label: "5–7 hrs", color: "#22c55e" },
            { label: "&lt;5 hrs", color: "#3b82f6" },
          ].map((l) => (
            <div key={l.label} className="flex items-center gap-1">
              <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: l.color }} />
              <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }} dangerouslySetInnerHTML={{ __html: l.label }} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}