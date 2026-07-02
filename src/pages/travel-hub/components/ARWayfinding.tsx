import { useState, useEffect, useRef, useCallback } from "react";

interface WishlistPin {
  id: string;
  location_name: string;
  lat: number;
  lng: number;
  country: string | null;
}

interface Props {
  wishlistPins: WishlistPin[];
}

interface PinWithBearing {
  pin: WishlistPin;
  bearing: number;
  distance: number;
  screenX: number;
  visible: boolean;
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function bearingDeg(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const y = Math.sin(dLng) * Math.cos((lat2 * Math.PI) / 180);
  const x = Math.cos((lat1 * Math.PI) / 180) * Math.sin((lat2 * Math.PI) / 180) - Math.sin((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.cos(dLng);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

export default function ARWayfinding({ wishlistPins }: Props) {
  const [active, setActive] = useState(false);
  const [userPos, setUserPos] = useState<{ lat: number; lng: number } | null>(null);
  const [heading, setHeading] = useState(0);
  const [pinsWithBearing, setPinsWithBearing] = useState<PinWithBearing[]>([]);
  const [error, setError] = useState("");
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const orientationRef = useRef<number>(0);

  const updatePins = useCallback(() => {
    if (!userPos) return;
    const fov = 60; // degrees field of view
    const updated = wishlistPins.slice(0, 8).map((pin) => {
      const bearing = bearingDeg(userPos.lat, userPos.lng, pin.lat, pin.lng);
      const distance = haversineKm(userPos.lat, userPos.lng, pin.lat, pin.lng);
      const relBearing = ((bearing - orientationRef.current + 360) % 360);
      const normalised = relBearing > 180 ? relBearing - 360 : relBearing;
      const visible = Math.abs(normalised) < fov / 2;
      const screenX = 50 + (normalised / (fov / 2)) * 50;
      return { pin, bearing, distance, screenX, visible };
    });
    setPinsWithBearing(updated);
  }, [userPos, wishlistPins]);

  useEffect(() => {
    if (!active) return;
    updatePins();
  }, [active, heading, updatePins]);

  async function startAR() {
    setError("");
    // Get location
    if (!navigator.geolocation) { setError("Geolocation not supported on this device"); return; }
    navigator.geolocation.getCurrentPosition(
      (pos) => setUserPos({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => setError("Location access denied — enable location to use AR wayfinding")
    );

    // Get camera
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
      }
    } catch {
      setError("Camera access denied — enable camera to use AR wayfinding");
      return;
    }

    // Device orientation
    const handleOrientation = (e: DeviceOrientationEvent) => {
      const alpha = (e as any).webkitCompassHeading ?? e.alpha ?? 0;
      orientationRef.current = alpha;
      setHeading(alpha);
    };

    if (typeof (DeviceOrientationEvent as any).requestPermission === "function") {
      try {
        const perm = await (DeviceOrientationEvent as any).requestPermission();
        if (perm === "granted") window.addEventListener("deviceorientation", handleOrientation);
      } catch { /* ignore */ }
    } else {
      window.addEventListener("deviceorientation", handleOrientation);
    }

    setActive(true);
  }

  function stopAR() {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setActive(false);
    setUserPos(null);
  }

  if (wishlistPins.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-10 text-center rounded-2xl" style={{ border: "1px dashed var(--color-surface-border)" }}>
        <div className="w-12 h-12 flex items-center justify-center mb-3">
          <i className="ri-camera-line text-3xl" style={{ color: "var(--color-ink-faint)" }} />
        </div>
        <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>No wishlist pins yet</p>
        <p className="text-xs" style={{ color: "var(--color-ink-faint)" }}>Add &ldquo;Want to Go&rdquo; pins to use AR wayfinding.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>AR Wayfinding</p>
          <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>
            Point your camera at the horizon — see directional arrows to your wishlist pins
          </p>
        </div>
        {!active ? (
          <button
            onClick={startAR}
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap flex-shrink-0"
            style={{ background: "var(--color-connect)" }}
          >
            <div className="w-4 h-4 flex items-center justify-center">
              <i className="ri-camera-line text-xs" />
            </div>
            Start AR
          </button>
        ) : (
          <button
            onClick={stopAR}
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap flex-shrink-0"
            style={{ background: "color-mix(in srgb, var(--color-danger) 8%, transparent)", color: "var(--color-danger)" }}
          >
            <div className="w-4 h-4 flex items-center justify-center">
              <i className="ri-stop-line text-xs" />
            </div>
            Stop
          </button>
        )}
      </div>

      {error && (
        <div className="px-3 py-2 rounded-xl text-xs" style={{ background: "color-mix(in srgb, var(--color-danger) 8%, transparent)", color: "var(--color-danger)", border: "1px solid color-mix(in srgb, var(--color-danger) 20%, transparent)" }}>
          <i className="ri-error-warning-line mr-1" />{error}
        </div>
      )}

      {active && (
        <div className="relative rounded-2xl overflow-hidden" style={{ height: "360px", background: "#000" }}>
          <video ref={videoRef} className="w-full h-full object-cover" playsInline muted />

          {/* AR overlay */}
          <div className="absolute inset-0 pointer-events-none">
            {/* Compass heading */}
            <div className="absolute top-3 left-1/2 -translate-x-1/2 px-3 py-1.5 rounded-full text-xs font-bold text-white" style={{ background: "color-mix(in srgb, #0000.6)" }}>
              <i className="ri-compass-3-line mr-1" />
              {Math.round(heading)}° {["N","NE","E","SE","S","SW","W","NW"][Math.round(heading / 45) % 8]}
            </div>

            {/* Horizon line */}
            <div className="absolute left-0 right-0" style={{ top: "50%", height: "1px", background: "rgba(255,255,255,0.2)" }} />

            {/* Pin arrows */}
            {pinsWithBearing.filter((p) => p.visible).map(({ pin, distance, screenX }) => (
              <div
                key={pin.id}
                className="absolute flex flex-col items-center gap-1 pointer-events-none"
                style={{ left: `${screenX}%`, top: "30%", transform: "translateX(-50%)" }}
              >
                <div className="px-2.5 py-1.5 rounded-xl text-[10px] font-bold text-white text-center" style={{ background: "rgba(34,197,94,0.85)", maxWidth: "120px" }}>
                  <p className="truncate">{pin.location_name}</p>
                  <p className="font-normal opacity-80">{distance < 100 ? `${Math.round(distance)}km` : `${Math.round(distance / 100) / 10}k km`}</p>
                </div>
                <div className="w-0 h-0" style={{ borderLeft: "6px solid transparent", borderRight: "6px solid transparent", borderTop: "10px solid rgba(34,197,94,0.85)" }} />
              </div>
            ))}

            {/* Non-visible pins compass strip */}
            <div className="absolute bottom-3 left-3 right-3 flex items-center gap-2 overflow-x-auto">
              {pinsWithBearing.filter((p) => !p.visible).map(({ pin, bearing, distance }) => (
                <div key={pin.id} className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[9px] font-bold text-white flex-shrink-0" style={{ background: "color-mix(in srgb, #0000.6)" }}>
                  <div className="w-3 h-3 flex items-center justify-center" style={{ transform: `rotate(${bearing - heading}deg)` }}>
                    <i className="ri-arrow-up-line text-[9px]" />
                  </div>
                  <span className="truncate max-w-[80px]">{pin.location_name}</span>
                  <span className="opacity-70">{Math.round(distance)}km</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Non-AR fallback: compass list */}
      {!active && userPos && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {wishlistPins.slice(0, 6).map((pin) => {
            const bearing = bearingDeg(userPos.lat, userPos.lng, pin.lat, pin.lng);
            const distance = haversineKm(userPos.lat, userPos.lng, pin.lat, pin.lng);
            const dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
            const dir = dirs[Math.round(bearing / 45) % 8];
            return (
              <div key={pin.id} className="flex items-center gap-3 p-3 rounded-xl" style={{ background: "var(--color-surface)", border: "1px solid var(--color-surface-border)" }}>
                <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "var(--color-connect-10)" }}>
                  <i className="ri-compass-3-line text-sm" style={{ color: "var(--color-connect)", transform: `rotate(${bearing}deg)` }} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold truncate" style={{ color: "var(--color-ink)" }}>{pin.location_name}</p>
                  <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{dir} · {Math.round(distance)}km away</p>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Wishlist list when not active */}
      {!active && !userPos && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {wishlistPins.slice(0, 6).map((pin) => (
            <div key={pin.id} className="flex items-center gap-3 p-3 rounded-xl" style={{ background: "var(--color-surface)", border: "1px solid var(--color-surface-border)" }}>
              <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-warning) 10%, transparent)" }}>
                <i className="ri-bookmark-fill text-sm" style={{ color: "var(--color-warning)" }} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold truncate" style={{ color: "var(--color-ink)" }}>{pin.location_name}</p>
                <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{pin.country}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}