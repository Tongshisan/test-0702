export default function SkeletonCard({ height = 220 }: { height?: number }) {
  return (
    <div className="flex flex-col rounded-2xl border overflow-hidden" style={{ background: "#fff", borderColor: "#e8e3da" }}>
      <div className="h-36" style={{ background: "#e8e3da" }} />
      <div className="p-4 flex flex-col gap-3">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl flex-shrink-0" style={{ background: "#e8e3da" }} />
          <div className="flex-1 flex flex-col gap-1.5">
            <div className="h-4 rounded-lg w-3/4" style={{ background: "#e8e3da" }} />
            <div className="h-3 rounded-lg w-1/2" style={{ background: "#e8e3da" }} />
          </div>
        </div>
        <div className="h-3 rounded-lg w-2/3" style={{ background: "#e8e3da" }} />
        <div className="flex gap-1.5">
          <div className="h-5 rounded-full w-16" style={{ background: "#e8e3da" }} />
          <div className="h-5 rounded-full w-14" style={{ background: "#e8e3da" }} />
          <div className="h-5 rounded-full w-20" style={{ background: "#e8e3da" }} />
        </div>
        <div className="flex gap-2 pt-1">
          <div className="h-8 rounded-xl flex-1" style={{ background: "#e8e3da" }} />
          <div className="h-8 rounded-xl w-8" style={{ background: "#e8e3da" }} />
        </div>
      </div>
    </div>
  );
}
