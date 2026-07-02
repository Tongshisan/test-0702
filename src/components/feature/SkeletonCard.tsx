/**
 * SkeletonCard — Rolls Royce shimmer loading placeholder
 *
 * Not a generic gray block. A premium shimmer that says "content is being prepared."
 * Inspired by Apple, Notion, Linear — minimal, elegant, never static.
 */

interface Props {
  variant?: "card" | "stat" | "list" | "hero" | "text";
  count?: number;
  className?: string;
  glowColor?: string;
}

export default function SkeletonCard({ variant = "card", count = 1, className = "", glowColor = "#e0dbd0" }: Props) {
  const items = Array.from({ length: count }, (_, i) => i);

  const variants = {
    card: <CardSkeleton glowColor={glowColor} />,
    stat: <StatSkeleton glowColor={glowColor} />,
    list: <ListSkeleton glowColor={glowColor} />,
    hero: <HeroSkeleton glowColor={glowColor} />,
    text: <TextSkeleton glowColor={glowColor} />,
  };

  return (
    <>
      {items.map((i) => (
        <div key={i} className={className}>
          {variants[variant]}
        </div>
      ))}
    </>
  );
}

function shimmerBg(glowColor: string) {
  return `linear-gradient(90deg, ${glowColor}10 25%, ${glowColor}25 50%, ${glowColor}10 75%)`;
}

function CardSkeleton({ glowColor }: { glowColor: string }) {
  return (
    <div className="rounded-2xl border overflow-hidden animate-pulse" style={{ background: "#ffffff", borderColor: "#f0ece4" }}>
      <div className="p-5">
        <div className="flex items-start gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl" style={{ background: shimmerBg(glowColor), backgroundSize: "200% 100%" }} />
          <div className="flex-1">
            <div className="h-4 w-3/4 rounded-lg mb-2" style={{ background: shimmerBg(glowColor), backgroundSize: "200% 100%" }} />
            <div className="h-3 w-1/2 rounded-lg" style={{ background: shimmerBg(glowColor), backgroundSize: "200% 100%" }} />
          </div>
        </div>
        <div className="h-16 rounded-xl" style={{ background: shimmerBg(glowColor), backgroundSize: "200% 100%" }} />
      </div>
    </div>
  );
}

function StatSkeleton({ glowColor }: { glowColor: string }) {
  return (
    <div className="rounded-2xl border p-5 animate-pulse" style={{ background: "#ffffff", borderColor: "#f0ece4" }}>
      <div className="flex items-start justify-between mb-3">
        <div className="w-9 h-9 rounded-xl" style={{ background: shimmerBg(glowColor), backgroundSize: "200% 100%" }} />
        <div className="h-3 w-12 rounded-full" style={{ background: shimmerBg(glowColor), backgroundSize: "200% 100%" }} />
      </div>
      <div className="h-7 w-20 rounded-lg mb-1" style={{ background: shimmerBg(glowColor), backgroundSize: "200% 100%" }} />
      <div className="h-3 w-24 rounded-lg" style={{ background: shimmerBg(glowColor), backgroundSize: "200% 100%" }} />
    </div>
  );
}

function ListSkeleton({ glowColor }: { glowColor: string }) {
  return (
    <div className="flex items-center gap-3 p-4 rounded-xl animate-pulse" style={{ background: "#ffffff", border: "1px solid #f0ece4" }}>
      <div className="w-10 h-10 rounded-xl flex-shrink-0" style={{ background: shimmerBg(glowColor), backgroundSize: "200% 100%" }} />
      <div className="flex-1">
        <div className="h-4 w-3/4 rounded-lg mb-1.5" style={{ background: shimmerBg(glowColor), backgroundSize: "200% 100%" }} />
        <div className="h-3 w-1/2 rounded-lg" style={{ background: shimmerBg(glowColor), backgroundSize: "200% 100%" }} />
      </div>
      <div className="h-3 w-8 rounded-lg" style={{ background: shimmerBg(glowColor), backgroundSize: "200% 100%" }} />
    </div>
  );
}

function HeroSkeleton({ glowColor }: { glowColor: string }) {
  return (
    <div className="rounded-2xl border overflow-hidden animate-pulse" style={{ background: "#ffffff", borderColor: "#f0ece4" }}>
      <div className="h-3 w-full" style={{ background: shimmerBg(glowColor), backgroundSize: "200% 100%" }} />
      <div className="p-6 md:p-8">
        <div className="flex items-start gap-4 md:gap-6">
          <div className="w-16 h-16 rounded-2xl flex-shrink-0" style={{ background: shimmerBg(glowColor), backgroundSize: "200% 100%" }} />
          <div className="flex-1">
            <div className="h-6 w-48 rounded-lg mb-2" style={{ background: shimmerBg(glowColor), backgroundSize: "200% 100%" }} />
            <div className="h-4 w-32 rounded-lg mb-4" style={{ background: shimmerBg(glowColor), backgroundSize: "200% 100%" }} />
            <div className="flex gap-2 mb-4">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="w-16 h-14 rounded-xl" style={{ background: shimmerBg(glowColor), backgroundSize: "200% 100%" }} />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function TextSkeleton({ glowColor }: { glowColor: string }) {
  return (
    <div className="space-y-2">
      <div className="h-4 w-full rounded-lg" style={{ background: shimmerBg(glowColor), backgroundSize: "200% 100%" }} />
      <div className="h-4 w-5/6 rounded-lg" style={{ background: shimmerBg(glowColor), backgroundSize: "200% 100%" }} />
      <div className="h-4 w-4/6 rounded-lg" style={{ background: shimmerBg(glowColor), backgroundSize: "200% 100%" }} />
    </div>
  );
}