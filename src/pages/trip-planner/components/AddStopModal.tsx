import { useState } from "react";
import { useIsMobile } from "@/hooks/useMediaQuery";
import GeoLocator from "@/components/setup/GeoLocator";

function formatDate(d: string | null): string {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("en", { day: "numeric", month: "short", year: "numeric" });
}

interface AddStopModalProps {
  onAdd: (stop: {
    location_name: string;
    lat: number | null;
    lng: number | null;
    arrive_date: string | null;
    depart_date: string | null;
    nights: number | null;
    notes: string | null;
  }) => void;
  onClose: () => void;
  defaultArrival: string;
}

export default function AddStopModal({ onAdd, onClose, defaultArrival }: AddStopModalProps) {
  const isMobile = useIsMobile();
  const [locationResult, setLocationResult] = useState<{ name: string; lat: number; lon: number } | null>(null);
  const [arriveDate, setArriveDate] = useState(defaultArrival);
  const [nights, setNights] = useState(2);

  const departDate = arriveDate
    ? new Date(new Date(arriveDate).getTime() + nights * 86400000).toISOString().slice(0, 10)
    : null;

  const handleAdd = () => {
    if (!locationResult) return;
    onAdd({
      location_name: locationResult.name,
      lat: locationResult.lat,
      lng: locationResult.lon,
      arrive_date: arriveDate || null,
      depart_date: departDate,
      nights,
      notes: null,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50" style={{ background: "color-mix(in srgb, #000 40%, transparent)", backdropFilter: "blur(4px)" }} onClick={onClose}>
      <div
        className={`fixed z-50 flex flex-col overflow-hidden transition-transform duration-300 ease-out ${
          isMobile ? "bottom-0 left-0 right-0 max-h-[85vh] rounded-t-3xl" : "top-0 right-0 h-full w-full max-w-md"
        }`}
        style={{ background: "#fff" }}
        onClick={(e) => e.stopPropagation()}
      >
        {isMobile && (
          <div className="flex justify-center pt-3 pb-1 cursor-grab active:cursor-grabbing flex-shrink-0">
            <div className="w-10 h-1 rounded-full" style={{ background: "#e0dbd0" }} />
          </div>
        )}
        <div className="flex items-center justify-between px-5 pt-5 pb-3">
          <p className="text-base font-black" style={{ color: "#1c2b1e" }}>Add a stop</p>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-full cursor-pointer" style={{ background: "#f0ece4" }}>
            <i className="ri-close-line text-sm" style={{ color: "#7a8a7c" }} />
          </button>
        </div>
        <div className="px-5 pb-5 flex flex-col gap-4">
          <div>
            <p className="text-xs font-bold mb-2" style={{ color: "#a0b0a4" }}>Location</p>
            <GeoLocator onLocation={(r) => setLocationResult(r.name ? { name: r.name, lat: r.lat, lon: r.lon } : null)} color="var(--color-warning)" />
          </div>
          <div>
            <p className="text-xs font-bold mb-2" style={{ color: "#a0b0a4" }}>Arrival date</p>
            <input type="date" value={arriveDate} onChange={(e) => setArriveDate(e.target.value)} className="w-full px-3 py-2.5 rounded-xl border text-sm outline-none" style={{ background: "#faf8f4", borderColor: "#e8e3da", color: "#1c2b1e" }} />
          </div>
          <div>
            <p className="text-xs font-bold mb-2" style={{ color: "#a0b0a4" }}>Nights: {nights}</p>
            <input type="range" min={1} max={30} value={nights} onChange={(e) => setNights(parseInt(e.target.value))} className="w-full" />
            <div className="flex justify-between text-[10px] mt-1" style={{ color: "#a0b0a4" }}>
              <span>1 night</span>
              <span>Depart: {departDate ? formatDate(departDate) : "TBD"}</span>
            </div>
          </div>
          <button
            onClick={handleAdd}
            disabled={!locationResult}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-2xl text-sm font-bold text-white cursor-pointer disabled:opacity-40"
            style={{ background: "var(--color-build, var(--color-warning))" }}
          >
            <i className="ri-add-line" />Add to Trip
          </button>
        </div>
      </div>
    </div>
  );
}