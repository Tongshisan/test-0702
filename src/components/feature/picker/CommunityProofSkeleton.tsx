interface Props {
  show?: boolean;
}

export default function CommunityProofSkeleton({ show = true }: Props) {
  if (!show) return null;

  return (
    <div className="flex items-center gap-1.5 animate-pulse">
      <div className="flex -space-x-1">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="w-3.5 h-3.5 rounded-full border-2"
            style={{
              background: "var(--color-surface-muted)",
              borderColor: "var(--color-card)",
              zIndex: 3 - i,
            }}
          />
        ))}
      </div>
      <div className="h-2 w-24 rounded" style={{ background: "var(--color-surface-muted)" }} />
    </div>
  );
}