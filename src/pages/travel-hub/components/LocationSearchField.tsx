import { useEffect, useRef, useState } from "react";
import { GOOGLE_MAPS_API_KEY } from "../lib/mapsConfig";

interface Props {
  onSelect: (place: {
    name: string;
    lat: number;
    lng: number;
    country: string;
    region: string;
    formatted_address: string;
  }) => void;
  placeholder?: string;
}

export default function LocationSearchField({ onSelect, placeholder = "Search for a place..." }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState("");
  const [scriptReady, setScriptReady] = useState(false);

  useEffect(() => {
    if ((window as any).google?.maps?.places) {
      setScriptReady(true);
      return;
    }
    const existing = document.querySelector('script[src*="maps.googleapis.com"]');
    if (existing) {
      const check = setInterval(() => {
        if ((window as any).google?.maps?.places) {
          clearInterval(check);
          setScriptReady(true);
        }
      }, 200);
      return () => clearInterval(check);
    }

    const script = document.createElement("script");
    script.src = `https://maps.googleapis.com/maps/api/js?key=${GOOGLE_MAPS_API_KEY}&libraries=places&loading=async`;
    script.async = true;
    script.onload = () => setScriptReady(true);
    script.onerror = () => {
      console.warn("[LocationSearchField] Google Maps script failed to load");
      setScriptReady(false);
    };
    document.head.appendChild(script);

    return () => {
      script.onload = null;
      script.onerror = null;
    };
  }, []);

  useEffect(() => {
    if (!scriptReady || !inputRef.current) return;
    const g = (window as any).google;
    if (!g?.maps?.places) {
      console.warn("[LocationSearchField] Google Maps Places library not available");
      return;
    }
    const autocomplete = new g.maps.places.Autocomplete(inputRef.current, {
      types: ["geocode", "establishment"],
      fields: ["geometry", "name", "formatted_address", "address_components"],
    });

    autocomplete.addListener("place_changed", () => {
      const place = autocomplete.getPlace();
      if (!place.geometry?.location) return;

      const lat = place.geometry.location.lat();
      const lng = place.geometry.location.lng();
      const name = place.name || place.formatted_address || "";
      const formatted_address = place.formatted_address || "";

      let country = "";
      let region = "";
      place.address_components?.forEach((comp: any) => {
        if (comp.types.includes("country")) country = comp.long_name;
        if (comp.types.includes("administrative_area_level_1")) region = comp.long_name;
      });

      onSelect({ name, lat, lng, country, region, formatted_address });
      setValue(name);
    });

    return () => {
      g.maps.event.clearInstanceListeners(autocomplete);
    };
  }, [scriptReady, onSelect]);

  return (
    <div className="relative">
      <div className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 flex items-center justify-center">
        <i className="ri-search-line text-xs" style={{ color: "var(--color-ink-faint)" }} />
      </div>
      <input
        ref={inputRef}
        type="text"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={scriptReady ? placeholder : "Loading search..."}
        disabled={!scriptReady}
        className="w-full pl-8 pr-3 py-2.5 rounded-xl text-sm focus:outline-none"
        style={{ background: "var(--color-surface)", border: "1px solid var(--color-surface-border)", color: "var(--color-ink)" }}
      />
    </div>
  );
}