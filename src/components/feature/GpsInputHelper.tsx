import { useState, useCallback } from "react";
import { useEnhancedHaptic } from "@/lib/hapticManagerV2";

interface GpsInputHelperProps {
  onLocation: (lat: number, lng: number, accuracy?: number) => void;
  label?: string;
  className?: string;
}

export default function GpsInputHelper({
  onLocation,
  label = "Use My Location",
  className = "",
}: GpsInputHelperProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { trigger } = useEnhancedHaptic();

  const getLocation = useCallback(() => {
    if (!navigator.geolocation) {
      setError("GPS not available on this device");
      return;
    }
    setLoading(true);
    setError(null);
    trigger("buttonPress");

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLoading(false);
        trigger("validationSuccess");
        onLocation(pos.coords.latitude, pos.coords.longitude, pos.coords.accuracy);
      },
      (err) => {
        setLoading(false);
        if (err.code === err.PERMISSION_DENIED) {
          setError("Location permission denied");
        } else if (err.code === err.TIMEOUT) {
          setError("GPS timed out");
        } else {
          setError("Could not get location");
        }
        trigger("validationError");
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  }, [onLocation, trigger]);

  return (
    <div className={className}>
      <button
        type="button"
        onClick={getLocation}
        disabled={loading}
        className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold cursor-pointer whitespace-nowrap transition-all disabled:opacity-60"
        style={{ background: "var(--color-surface-muted)", color: "var(--color-ink)", border: "1px solid var(--color-border)" }}
      >
        {loading ? (
          <div className="w-4 h-4 border-2 border-[var(--color-learn)] border-t-transparent rounded-full animate-spin" />
        ) : (
          <i className="ri-map-pin-line" style={{ color: "var(--color-learn)" }} />
        )}
        {loading ? "Getting location…" : label}
      </button>
      {error && (
        <p className="mt-1 text-[10px]" style={{ color: "var(--color-danger)" }}>
          <i className="ri-error-warning-line mr-1" />{error}
        </p>
      )}
    </div>
  );
}