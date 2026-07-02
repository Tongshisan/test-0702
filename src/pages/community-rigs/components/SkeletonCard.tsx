export default function SkeletonCard() {
  return (
    <div
      className="rounded-xl overflow-hidden flex flex-col border"
      style={{
        background: "var(--color-card)",
        borderColor: "var(--color-border)",
      }}
    >
      {/* Image skeleton */}
      <div
        className="h-36 flex-shrink-0 animate-pulse"
        style={{
          background: "linear-gradient(135deg, #e8e4dc 0%, #d8d4cc 100%)",
        }}
      />
      {/* Content skeleton */}
      <div className="p-3.5 flex flex-col flex-1 gap-2">
        <div className="h-4 w-3/4 rounded animate-pulse" style={{ background: "#e8e4dc" }} />
        <div className="h-3 w-1/2 rounded animate-pulse" style={{ background: "#e8e4dc" }} />
        <div className="h-3 w-2/3 rounded animate-pulse mt-1" style={{ background: "#e8e4dc" }} />
        <div className="flex gap-1 mt-1">
          <div className="h-5 w-14 rounded-full animate-pulse" style={{ background: "#e8e4dc" }} />
          <div className="h-5 w-16 rounded-full animate-pulse" style={{ background: "#e8e4dc" }} />
        </div>
        <div className="h-9 w-full rounded-lg animate-pulse mt-auto" style={{ background: "#e8e4dc" }} />
      </div>
    </div>
  );
}