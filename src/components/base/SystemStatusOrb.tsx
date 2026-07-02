/**
 * SystemStatusOrb — Pulsing status indicator
 *
 * Features:
 *   - Slow green pulse = healthy
 *   - Fast amber pulse = warning
 *   - Steady red = critical
 *   - Like a heartbeat monitor
 */

interface Props {
  status: "healthy" | "warning" | "critical" | "offline";
  size?: "sm" | "md" | "lg";
  className?: string;
}

const STATUS_CONFIG = {
  healthy: { color: "var(--color-success)", pulseSpeed: "3s", pulseScale: "1.4" },
  warning: { color: "var(--color-warning)", pulseSpeed: "1.5s", pulseScale: "1.6" },
  critical: { color: "var(--color-danger)", pulseSpeed: "0.8s", pulseScale: "1.8" },
  offline: { color: "#9aab9d", pulseSpeed: "0s", pulseScale: "1" },
};

const SIZE_MAP = {
  sm: 8,
  md: 12,
  lg: 16,
};

export default function SystemStatusOrb({ status, size = "md", className = "" }: Props) {
  const config = STATUS_CONFIG[status];
  const s = SIZE_MAP[size];

  return (
    <div className={`relative inline-flex items-center justify-center ${className}`}>
      {/* Pulse ring */}
      {status !== "offline" && (
        <div
          className="absolute rounded-full animate-ping"
          style={{
            width: s * parseFloat(config.pulseScale),
            height: s * parseFloat(config.pulseScale),
            background: config.color,
            opacity: 0.3,
            animationDuration: config.pulseSpeed,
          }}
        />
      )}
      {/* Core orb */}
      <div
        className="relative rounded-full"
        style={{
          width: s,
          height: s,
          background: config.color,
          boxShadow: `0 0 ${s}px ${config.color}60`,
        }}
      />
    </div>
  );
}