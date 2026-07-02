import { useEffect, useRef } from "react";

interface TripModeHeroProps {
  systemName: string | null;
  systemVoltage: number | null;
  systemType: string | null;
  systemColor: string;
  panelWatts: number;
  batteryAh: number;
  batteryChemistry: string;
  healthScore?: number | null;
}

export default function TripModeHero({
  systemName,
  systemVoltage,
  systemType,
  systemColor,
  panelWatts,
  batteryAh,
  batteryChemistry,
  healthScore,
}: TripModeHeroProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animRef = useRef<number>(0);

  // Animated energy flow on canvas — light theme
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);

    const W = rect.width;
    const H = rect.height;

    interface Particle {
      x: number;
      y: number;
      progress: number;
      speed: number;
      path: "solar-battery" | "battery-loads";
      opacity: number;
    }

    const particles: Particle[] = [];
    const MAX_PARTICLES = 14;

    const solarPos = { x: W * 0.18, y: H * 0.5 };
    const batteryPos = { x: W * 0.5, y: H * 0.5 };
    const loadsPos = { x: W * 0.82, y: H * 0.5 };

    function spawnParticle() {
      if (particles.length >= MAX_PARTICLES) return;
      const path = Math.random() > 0.4 ? "solar-battery" : "battery-loads";
      particles.push({
        x: path === "solar-battery" ? solarPos.x : batteryPos.x,
        y: path === "solar-battery" ? solarPos.y : batteryPos.y,
        progress: 0,
        speed: 0.006 + Math.random() * 0.005,
        path,
        opacity: 0,
      });
    }

    let frame = 0;
    function draw() {
      ctx.clearRect(0, 0, W, H);

      // Draw connection lines — light theme
      ctx.strokeStyle = "color-mix(in srgb, var(--color-warning) 15%, transparent)";
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(solarPos.x + 24, solarPos.y);
      ctx.lineTo(batteryPos.x - 24, batteryPos.y);
      ctx.stroke();

      ctx.strokeStyle = "color-mix(in srgb, var(--color-success) 15%, transparent)";
      ctx.beginPath();
      ctx.moveTo(batteryPos.x + 24, batteryPos.y);
      ctx.lineTo(loadsPos.x - 24, loadsPos.y);
      ctx.stroke();
      ctx.setLineDash([]);

      if (frame % 10 === 0) spawnParticle();

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.progress += p.speed;
        p.opacity = p.progress < 0.1 ? p.progress * 10 : p.progress > 0.9 ? (1 - p.progress) * 10 : 1;

        if (p.path === "solar-battery") {
          p.x = solarPos.x + (batteryPos.x - solarPos.x) * p.progress;
          p.y = solarPos.y + Math.sin(p.progress * Math.PI) * -6;
          ctx.fillStyle = `color-mix(in srgb, var(--color-warning) ${p.opacity * 70}%, transparent)`;
        } else {
          p.x = batteryPos.x + (loadsPos.x - batteryPos.x) * p.progress;
          p.y = batteryPos.y + Math.sin(p.progress * Math.PI) * -6;
          ctx.fillStyle = `color-mix(in srgb, var(--color-success) ${p.opacity * 70}%, transparent)`;
        }

        ctx.beginPath();
        ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
        ctx.fill();

        if (p.progress >= 1) particles.splice(i, 1);
      }

      frame++;
      animRef.current = requestAnimationFrame(draw);
    }

    draw();
    return () => cancelAnimationFrame(animRef.current);
  }, []);

  const typeIcons: Record<string, string> = {
    van: "ri-car-line",
    caravan: "ri-caravan-line",
    cabin: "ri-home-3-line",
    boat: "ri-ship-line",
    ute: "ri-truck-line",
    motorhome: "ri-bus-line",
  };

  const chemLabel: Record<string, string> = {
    lifepo4: "LiFePO4",
    agm: "AGM",
    gel: "Gel",
    lithium: "Li-Ion",
  };

  return (
    <div
      className="relative rounded-2xl overflow-hidden"
      style={{
        background: "linear-gradient(135deg, #faf8f4 0%, #f5f0e8 50%, #faf8f4 100%)",
        border: "1px solid #e0dbd0",
      }}
    >
      {/* Header strip — light */}
      <div className="relative flex items-center justify-between px-5 pt-4 pb-2">
        <div className="flex items-center gap-2.5">
          <div
            className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0"
            style={{ background: "color-mix(in srgb, var(--color-warning) 10%, transparent)", border: "1px solid color-mix(in srgb, var(--color-warning) 20%, transparent)" }}
          >
            <i className="ri-road-map-line text-sm" style={{ color: "var(--color-warning)" }} />
          </div>
          <div>
            <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: "#a0b0a4" }}>
              Trip Mode
            </p>
            <p className="text-xs font-bold" style={{ color: "#1c2b1e" }}>
              Power Command Centre
            </p>
          </div>
        </div>
        {healthScore != null && (
          <div
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-full"
            style={{ background: healthScore >= 80 ? "color-mix(in srgb, var(--color-success) 8%, transparent)" : healthScore >= 60 ? "color-mix(in srgb, var(--color-warning) 8%, transparent)" : "color-mix(in srgb, var(--color-danger) 8%, transparent)", border: `1px solid ${healthScore >= 80 ? "color-mix(in srgb, var(--color-success) 20%, transparent)" : healthScore >= 60 ? "color-mix(in srgb, var(--color-warning) 20%, transparent)" : "color-mix(in srgb, var(--color-danger) 20%, transparent)"}` }}
          >
            <div
              className="w-1.5 h-1.5 rounded-full"
              style={{ background: healthScore >= 80 ? "var(--color-success)" : healthScore >= 60 ? "var(--color-warning)" : "var(--color-danger)" }}
            />
            <span
              className="text-[10px] font-bold"
              style={{ color: healthScore >= 80 ? "var(--color-success)" : healthScore >= 60 ? "var(--color-warning)" : "var(--color-danger)" }}
            >
              Health {healthScore}%
            </span>
          </div>
        )}
      </div>

      {/* Energy flow canvas */}
      <div className="relative px-5 pb-2" style={{ height: 72 }}>
        <canvas ref={canvasRef} className="w-full h-full" style={{ display: "block" }} />

        {/* Node labels — light */}
        <div className="absolute inset-0 flex items-center justify-between px-5 pointer-events-none">
          <div className="flex flex-col items-center gap-1">
            <div
              className="w-11 h-11 flex items-center justify-center rounded-xl"
              style={{ background: "rgba(249,115,22,0.08)", border: "1px solid rgba(249,115,22,0.15)" }}
            >
              <i className="ri-sun-line text-lg" style={{ color: "#f97316" }} />
            </div>
            <span className="text-[9px] font-bold" style={{ color: "#a0b0a4" }}>
              {panelWatts > 0 ? `${panelWatts}W` : "Solar"}
            </span>
          </div>

          <div className="flex flex-col items-center gap-1">
            <div
              className="w-12 h-12 flex items-center justify-center rounded-xl"
              style={{ background: "color-mix(in srgb, var(--color-success) 8%, transparent)", border: "1px solid color-mix(in srgb, var(--color-success) 15%, transparent)" }}
            >
              <i className="ri-battery-2-charge-line text-xl" style={{ color: "var(--color-success)" }} />
            </div>
            <span className="text-[9px] font-bold" style={{ color: "#a0b0a4" }}>
              {batteryAh > 0 ? `${batteryAh}Ah` : "Battery"}
            </span>
          </div>

          <div className="flex flex-col items-center gap-1">
            <div
              className="w-11 h-11 flex items-center justify-center rounded-xl"
              style={{ background: "color-mix(in srgb, var(--color-info) 8%, transparent)", border: "1px solid color-mix(in srgb, var(--color-info) 15%, transparent)" }}
            >
              <i className="ri-plug-2-line text-lg" style={{ color: "var(--color-info)" }} />
            </div>
            <span className="text-[9px] font-bold" style={{ color: "#a0b0a4" }}>
              Loads
            </span>
          </div>
        </div>
      </div>

      {/* Build specs strip — light */}
      {systemName && (
        <div
          className="mx-5 mb-4 rounded-xl px-4 py-3 flex items-center gap-3"
          style={{ background: "rgba(255,255,255,0.7)", border: "1px solid #e8e3da" }}
        >
          <div
            className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0"
            style={{ background: `${systemColor}15`, border: `1px solid ${systemColor}25` }}
          >
            <i
              className={`${typeIcons[systemType ?? "van"] ?? "ri-car-line"} text-sm`}
              style={{ color: systemColor }}
            />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold truncate" style={{ color: "#1c2b1e" }}>
              {systemName}
            </p>
            <p className="text-[10px]" style={{ color: "#a0b0a4" }}>
              {systemVoltage}V · {panelWatts}W solar · {batteryAh}Ah {chemLabel[batteryChemistry] ?? batteryChemistry}
            </p>
          </div>
          <div
            className="flex items-center gap-1 px-2 py-1 rounded-lg flex-shrink-0"
            style={{ background: "color-mix(in srgb, var(--color-success) 8%, transparent)", border: "1px solid color-mix(in srgb, var(--color-success) 15%, transparent)" }}
          >
            <div className="w-1.5 h-1.5 rounded-full bg-[var(--color-success)] animate-pulse" />
            <span className="text-[9px] font-bold" style={{ color: "var(--color-success)" }}>
              Live
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
