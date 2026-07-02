/**
 * CelebrationBurst — Confetti-like celebration for milestones
 *
 * Features:
 *   - Fires confetti particles on achievement
 *   - Auto-dismisses after animation
 *   - Lightweight, no external library needed
 * 
 * AWWWARDS-GRADE UPDATES:
 *   - Enhanced confetti explosion with more particles
 *   - Uses confettiExplode CSS animation for smoother trajectory
 *   - Larger, more dramatic burst
 */

import { useState, useEffect } from "react";

interface Particle {
  id: number;
  x: number;
  y: number;
  color: string;
  size: number;
  rotation: number;
  duration: number;
  delay: number;
  shape: "circle" | "square" | "line";
}

const COLORS = ["#22c55e", "#f97316", "#38bdf8", "#eab308", "#a855f7", "#ec4899", "#2d6a4f", "#c8860a"];

function generateParticles(count: number): Particle[] {
  return Array.from({ length: count }, (_, i) => ({
    id: i,
    x: 40 + Math.random() * 20,
    y: 40 + Math.random() * 20,
    color: COLORS[Math.floor(Math.random() * COLORS.length)],
    size: 5 + Math.random() * 10,
    rotation: Math.random() * 360,
    duration: 1.0 + Math.random() * 0.8,
    delay: Math.random() * 0.2,
    shape: ["circle", "square", "line"][Math.floor(Math.random() * 3)] as Particle["shape"],
  }));
}

interface Props {
  trigger: boolean;
  onComplete?: () => void;
  particleCount?: number;
}

export default function CelebrationBurst({ trigger, onComplete, particleCount = 50 }: Props) {
  const [particles, setParticles] = useState<Particle[]>([]);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (trigger) {
      setParticles(generateParticles(particleCount));
      setVisible(true);
      const timer = setTimeout(() => {
        setVisible(false);
        setParticles([]);
        onComplete?.();
      }, 2500);
      return () => clearTimeout(timer);
    }
  }, [trigger, particleCount, onComplete]);

  if (!visible || particles.length === 0) return null;

  return (
    <div className="fixed inset-0 z-[60] pointer-events-none flex items-center justify-center overflow-hidden">
      {particles.map((p) => (
        <div
          key={p.id}
          className="absolute confetti-explode"
          style={{
            left: `${p.x}%`,
            top: `${p.y}%`,
            width: p.shape === "line" ? p.size * 2 : p.size,
            height: p.shape === "line" ? 3 : p.size,
            background: p.color,
            borderRadius: p.shape === "circle" ? "50%" : p.shape === "square" ? "2px" : "1px",
            transform: `rotate(${p.rotation}deg)`,
            animationDuration: `${p.duration}s`,
            animationDelay: `${p.delay}s`,
            opacity: 0,
          }}
        />
      ))}
    </div>
  );
}