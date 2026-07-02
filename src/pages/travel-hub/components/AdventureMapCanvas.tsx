import { useEffect, useRef, useState } from "react";
import { GOOGLE_MAPS_API_KEY } from "../lib/mapsConfig";

interface MapPin {
  id: string;
  pin_type: "been_there" | "want_to_go";
  location_name: string;
  lat: number;
  lng: number;
  country: string | null;
  region: string | null;
  visit_date: string | null;
  notes: string | null;
  mood: string | null;
  photo_url: string | null;
  days_stayed: number | null;
  avg_sun_hours: number | null;
}

interface Props {
  pins: MapPin[];
  onPinClick: (pin: MapPin) => void;
  filter: "all" | "been_there" | "want_to_go";
  selectedPinId?: string | null;
  mapType?: "terrain" | "satellite";
}

function getMarkerSvg(color: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="36" height="48" viewBox="0 0 36 48"><path fill="${color}" stroke="#fff" stroke-width="2.5" d="M18 0C8.06 0 0 8.06 0 18c0 13.5 18 30 18 30s18-16.5 18-30C36 8.06 27.94 0 18 0z"/><circle cx="18" cy="18" r="7" fill="#fff"/></svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

export default function AdventureMapCanvas({ pins, onPinClick, filter, selectedPinId, mapType = "terrain" }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const mapRef = useRef<any>(null);
  const markersRef = useRef<any[]>([]);
  const infoWindowRef = useRef<any>(null);

  useEffect(() => {
    const g = (window as any).google;
    if (g?.maps) {
      setReady(true);
      return;
    }
    const existing = document.querySelector('script[src*="maps.googleapis.com"]');
    if (existing) {
      const check = setInterval(() => {
        if ((window as any).google?.maps) {
          clearInterval(check);
          setReady(true);
        }
      }, 100);
      return () => clearInterval(check);
    }

    const script = document.createElement("script");
    script.src = `https://maps.googleapis.com/maps/api/js?key=${GOOGLE_MAPS_API_KEY}&libraries=places&loading=async`;
    script.async = true;
    script.onerror = () => setLoadError(true);
    script.onload = () => setReady(true);
    document.head.appendChild(script);

    return () => {
      script.onload = null;
      script.onerror = null;
    };
  }, []);

  useEffect(() => {
    if (!ready || !containerRef.current || mapRef.current) return;
    const g = (window as any).google;
    const map = new g.maps.Map(containerRef.current, {
      center: { lat: -25, lng: 134 },
      zoom: 4,
      mapTypeId: mapType === "satellite" ? "hybrid" : "terrain",
      streetViewControl: false,
      mapTypeControl: false,
      fullscreenControl: true,
      zoomControl: true,
      gestureHandling: "greedy",
    });
    mapRef.current = map;
    infoWindowRef.current = new g.maps.InfoWindow({ maxWidth: 280, pixelOffset: new g.maps.Size(0, -8) });
  }, [ready, mapType]);

  useEffect(() => {
    if (!mapRef.current) return;
    const g = (window as any).google;
    if (!g?.maps) return;
    mapRef.current.setMapTypeId(mapType === "satellite" ? "hybrid" : "terrain");
  }, [mapType]);

  const polylineRef = useRef<any>(null);

  useEffect(() => {
    if (!mapRef.current) return;
    const g = (window as any).google;

    markersRef.current.forEach((m) => m.setMap(null));
    markersRef.current = [];
    if (polylineRef.current) {
      polylineRef.current.setMap(null);
      polylineRef.current = null;
    }

    const filtered = filter === "all" ? pins : pins.filter((p) => p.pin_type === filter);
    if (filtered.length === 0) return;

    const bounds = new g.maps.LatLngBounds();
    const greenSvg = getMarkerSvg("#22c55e");
    const amberSvg = getMarkerSvg("#f59e0b");

    filtered.forEach((pin) => {
      const isSelected = pin.id === selectedPinId;
      const marker = new g.maps.Marker({
        position: { lat: pin.lat, lng: pin.lng },
        map: mapRef.current,
        title: pin.location_name,
        icon: {
          url: pin.pin_type === "been_there" ? greenSvg : amberSvg,
          scaledSize: new g.maps.Size(isSelected ? 36 : 28, isSelected ? 50 : 38),
          anchor: new g.maps.Point(isSelected ? 18 : 14, isSelected ? 50 : 38),
        },
        animation: isSelected ? g.maps.Animation.BOUNCE : null,
      });

      marker.addListener("click", () => {
        onPinClick(pin);
        const content = document.createElement("div");
        content.style.fontFamily = "system-ui, -apple-system, sans-serif";
        content.style.padding = "4px";
        content.style.minWidth = "200px";

        const imgHtml = pin.photo_url
          ? `<img src="${pin.photo_url}" style="width:100%;height:120px;object-fit:cover;border-radius:8px;margin-bottom:8px;display:block;" />`
          : "";
        const dateHtml = pin.visit_date
          ? `<p style="margin:0 0 4px;font-size:11px;color:#6b7c6e;"><span style="margin-right:4px;">&#128197;</span> ${new Date(pin.visit_date).toLocaleDateString()}</p>`
          : "";
        const daysHtml = pin.days_stayed
          ? `<p style="margin:0 0 4px;font-size:11px;color:#6b7c6e;">${pin.days_stayed} night${pin.days_stayed !== 1 ? "s" : ""}</p>`
          : "";
        const sunHtml = pin.avg_sun_hours
          ? `<p style="margin:0;font-size:11px;color:#f59e0b;"><span style="margin-right:4px;">&#9728;</span> ${pin.avg_sun_hours}h sun</p>`
          : "";

        content.innerHTML = `
          <p style="margin:0 0 4px;font-weight:700;font-size:13px;color:#1c2b1e;">${pin.location_name}</p>
          <p style="margin:0 0 8px;font-size:11px;color:#6b7c6e;">${[pin.region, pin.country].filter(Boolean).join(", ")}</p>
          ${imgHtml}
          ${dateHtml}
          ${daysHtml}
          ${sunHtml}
        `;
        infoWindowRef.current.setContent(content);
        infoWindowRef.current.open(mapRef.current, marker);
      });

      markersRef.current.push(marker);
      bounds.extend({ lat: pin.lat, lng: pin.lng });
    });

    // Draw route line for been_there pins in chronological order
    const beenThereChronological = filtered
      .filter((p) => p.pin_type === "been_there")
      .filter((p) => p.visit_date)
      .sort((a, b) => new Date(a.visit_date!).getTime() - new Date(b.visit_date!).getTime());

    if (beenThereChronological.length >= 2) {
      const path = beenThereChronological.map((p) => ({ lat: p.lat, lng: p.lng }));
      polylineRef.current = new g.maps.Polyline({
        path,
        geodesic: true,
        strokeColor: "#22c55e",
        strokeOpacity: 0.6,
        strokeWeight: 2,
        map: mapRef.current,
      });
    }

    if (filtered.length === 1) {
      mapRef.current.setCenter({ lat: filtered[0].lat, lng: filtered[0].lng });
      mapRef.current.setZoom(12);
    } else if (filtered.length > 1) {
      mapRef.current.fitBounds(bounds, { padding: 60 });
    }
  }, [pins, filter, onPinClick, selectedPinId]);

  if (loadError) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center" style={{ background: "var(--color-surface)" }}>
        <i className="ri-map-2-line text-3xl mb-2" style={{ color: "var(--color-ink-faint)" }} />
        <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Map unavailable</p>
        <p className="text-xs" style={{ color: "var(--color-ink-faint)" }}>Google Maps failed to load. Try refreshing.</p>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full">
      <div ref={containerRef} className="w-full h-full" />
      {!ready && (
        <div className="absolute inset-0 flex items-center justify-center" style={{ background: "var(--color-surface)" }}>
          <div className="w-6 h-6 border-2 rounded-full animate-spin" style={{ borderColor: "color-mix(in srgb, var(--color-connect) 15%, transparent)", borderTopColor: "var(--color-connect)" }} />
        </div>
      )}
      {ready && (
        <div className="absolute bottom-4 right-4 flex flex-col gap-2">
          <button
            onClick={() => {
              const filtered = filter === "all" ? pins : pins.filter((p) => p.pin_type === filter);
              if (filtered.length === 0 || !mapRef.current) return;
              const g = (window as any).google;
              const bounds = new g.maps.LatLngBounds();
              filtered.forEach((p) => bounds.extend({ lat: p.lat, lng: p.lng }));
              mapRef.current.fitBounds(bounds, { padding: 60 });
            }}
            className="w-9 h-9 flex items-center justify-center rounded-lg cursor-pointer"
            style={{ background: "var(--color-card)", color: "var(--color-ink)", border: "1px solid var(--color-surface-border)" }}
            title="Fit all pins"
          >
            <div className="w-4 h-4 flex items-center justify-center">
              <i className="ri-focus-3-line text-sm" />
            </div>
          </button>
          <button
            onClick={() => {
              if (!navigator.geolocation) return;
              navigator.geolocation.getCurrentPosition((pos) => {
                if (!mapRef.current) return;
                mapRef.current.setCenter({ lat: pos.coords.latitude, lng: pos.coords.longitude });
                mapRef.current.setZoom(10);
              });
            }}
            className="w-9 h-9 flex items-center justify-center rounded-lg cursor-pointer"
            style={{ background: "var(--color-card)", color: "var(--color-ink)", border: "1px solid var(--color-surface-border)" }}
            title="My location"
          >
            <div className="w-4 h-4 flex items-center justify-center">
              <i className="ri-crosshair-2-line text-sm" />
            </div>
          </button>
        </div>
      )}
    </div>
  );
}