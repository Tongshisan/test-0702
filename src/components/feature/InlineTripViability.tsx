import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useWatt } from "@/contexts/WattContext";

interface Props {
  location: string;
  compact?: boolean;
}

export default function InlineTripViability({ location, compact = false }: Props) {
  const navigate = useNavigate();
  const { openWatt } = useWatt();
  const [hovered, setHovered] = useState(false);

  if (compact) {
    return (
      <button
        onClick={() => openWatt({ page: "/community-hub", question: `Will my system cope in ${location}?` })}
        className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full cursor-pointer whitespace-nowrap transition-all"
        style={{
          background: hovered ? "rgba(249,115,22,0.15)" : "rgba(249,115,22,0.08)",
          color: "#f97316",
          border: "1px solid rgba(249,115,22,0.2)",
        }}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
      >
        <i className="ri-road-map-line text-[9px]" />
        Check trip viability
      </button>
    );
  }

  return (
    <div className="rounded-xl border p-3" style={{ background: "rgba(249,115,22,0.04)", borderColor: "rgba(249,115,22,0.15)" }}>
      <div className="flex items-center gap-2 mb-2">
        <div className="w-6 h-6 flex items-center justify-center rounded-lg" style={{ background: "rgba(249,115,22,0.1)" }}>
          <i className="ri-road-map-line text-xs" style={{ color: "#f97316" }} />
        </div>
        <p className="text-xs font-bold" style={{ color: "#1c2b1e" }}>Travelling to {location}?</p>
      </div>
      <p className="text-[10px] mb-2" style={{ color: "#6b7c6e" }}>
        Check if your system will cope before you go.
      </p>
      <div className="flex gap-2">
        <button
          onClick={() => navigate(`/trip-mode?destination=${encodeURIComponent(location)}`)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-bold text-white cursor-pointer whitespace-nowrap"
          style={{ background: "#f97316" }}
        >
          <i className="ri-road-map-line text-[9px]" />
          Check now
        </button>
        <button
          onClick={() => openWatt({ page: "/community-hub", question: `Will my system cope in ${location}?` })}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap"
          style={{ background: "#fff", border: "1px solid #e0dbd0", color: "#6b7c6e" }}
        >
          <i className="ri-robot-line text-[9px]" />
          Ask Watt
        </button>
      </div>
    </div>
  );
}