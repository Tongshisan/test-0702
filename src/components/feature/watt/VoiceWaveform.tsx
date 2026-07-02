import { useEffect, useRef } from "react";

interface Props {
  isRecording: boolean;
  amplitude?: number;
}

export default function VoiceWaveform({ isRecording, amplitude = 0.5 }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animRef = useRef<number>(0);
  const phaseRef = useRef(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const draw = () => {
      const W = canvas.width;
      const H = canvas.height;
      ctx.clearRect(0, 0, W, H);

      if (!isRecording) {
        // Flat line when not recording
        ctx.beginPath();
        ctx.moveTo(0, H / 2);
        ctx.lineTo(W, H / 2);
        ctx.strokeStyle = "rgba(255,255,255,0.15)";
        ctx.lineWidth = 1.5;
        ctx.stroke();
        return;
      }

      phaseRef.current += 0.08;
      const bars = 32;
      const barW = W / bars;
      const maxH = (H / 2) * 0.85;

      for (let i = 0; i < bars; i++) {
        const x = i * barW + barW / 2;
        const wave1 = Math.sin(phaseRef.current + i * 0.4) * 0.5 + 0.5;
        const wave2 = Math.sin(phaseRef.current * 1.3 + i * 0.7) * 0.3 + 0.3;
        const h = (wave1 * 0.6 + wave2 * 0.4) * maxH * (0.3 + amplitude * 0.7);

        const gradient = ctx.createLinearGradient(x, H / 2 - h, x, H / 2 + h);
        gradient.addColorStop(0, "rgba(34,197,94,0.8)");
        gradient.addColorStop(0.5, "rgba(34,197,94,1)");
        gradient.addColorStop(1, "rgba(34,197,94,0.8)");

        ctx.beginPath();
        ctx.roundRect(x - barW * 0.3, H / 2 - h, barW * 0.6, h * 2, 2);
        ctx.fillStyle = gradient;
        ctx.fill();
      }

      animRef.current = requestAnimationFrame(draw);
    };

    animRef.current = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(animRef.current);
  }, [isRecording, amplitude]);

  return (
    <canvas
      ref={canvasRef}
      width={200}
      height={40}
      className="w-full"
      style={{ height: 40 }}
    />
  );
}
