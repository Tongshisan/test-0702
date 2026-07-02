/**
 * SparkleBurst — Shared selection feedback animation
 * Used across all wizard steps when the user taps/clicks a card.
 */

interface SparkleBurstProps {
  active: boolean;
  color?: string;
  count?: number;
}

export default function SparkleBurst({ active, color, count = 8 }: SparkleBurstProps) {
  if (!active) return null;

  const primary = color ?? "var(--color-learn)";
  const secondary = "var(--color-build)";

  return (
    <div className="absolute inset-0 pointer-events-none z-20 flex items-center justify-center">
      {Array.from({ length: count }).map((_, i) => {
        const angle = (i / count) * Math.PI * 2;
        const dist = 30 + Math.random() * 40;
        return (
          <div
            key={i}
            className="absolute sparkle-burst"
            style={{
              width: 4 + (i % 3) * 2,
              height: 4 + (i % 3) * 2,
              borderRadius: "50%",
              background: i % 2 === 0 ? primary : secondary,
              left: "50%",
              top: "50%",
              marginLeft: -3,
              marginTop: -3,
              transform: `translate(${Math.cos(angle) * dist}px, ${Math.sin(angle) * dist}px)`,
              animationDelay: `${i * 0.04}s`,
            }}
          />
        );
      })}
    </div>
  );
}