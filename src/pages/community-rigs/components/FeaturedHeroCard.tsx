import { useState } from "react";
import { SYSTEM_TYPE_META } from "@/lib/systemData";

interface Props {
  id: string;
  name: string;
  builderName: string;
  systemType: string;
  voltage: number;
  imageUrl: string;
  specSummary: string;
  tags: string[];
  upvotes: number;
  isPreview: boolean;
  onUseTemplate: () => void;
  onOpenDetail: () => void;
  onUpvote?: (e: React.MouseEvent) => void;
  upvoted?: boolean;
}

export default function FeaturedHeroCard({
  name,
  builderName,
  systemType,
  voltage,
  imageUrl,
  specSummary,
  tags,
  upvotes,
  isPreview,
  onUseTemplate,
  onOpenDetail,
  onUpvote,
  upvoted,
}: Props) {
  const [imgLoaded, setImgLoaded] = useState(false);
  const meta = SYSTEM_TYPE_META[systemType as keyof typeof SYSTEM_TYPE_META] ?? SYSTEM_TYPE_META.van;

  return (
    <div
      onClick={onOpenDetail}
      className="rounded-xl overflow-hidden border col-span-1 sm:col-span-2 lg:col-span-2 cursor-pointer group transition-all duration-200"
      style={{
        background: "var(--color-card)",
        borderColor: "var(--color-build)",
      }}
    >
      <div className="relative h-56 sm:h-64 overflow-hidden flex-shrink-0">
        {!imgLoaded && (
          <div
            className="absolute inset-0 animate-pulse"
            style={{
              background: "linear-gradient(135deg, #e8e4dc 0%, #d8d4cc 100%)",
            }}
          />
        )}
        <img
          src={imageUrl}
          alt={name}
          className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
          style={{ opacity: imgLoaded ? 1 : 0 }}
          onLoad={() => setImgLoaded(true)}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/20 to-transparent" />

        {/* Type badge */}
        <div className="absolute top-3 left-3">
          <div
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold backdrop-blur-sm"
            style={{
              background: "color-mix(in srgb, #000, transparent 45%)",
              color: "rgba(255,255,255,0.9)",
              border: "1px solid rgba(255,255,255,0.2)",
            }}
          >
            <i className={`${meta.icon} text-[10px]`} />
            {meta.label.split(" / ")[0]}
          </div>
        </div>

        {/* Editor's Pick */}
        <div className="absolute top-3 right-3">
          <div className="flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-bold bg-amber-500/90 text-white backdrop-blur-sm">
            <i className="ri-vip-crown-line text-[10px]" />
            Editor&apos;s Pick
            {isPreview && (
              <span className="ml-1 opacity-80">· Sample</span>
            )}
          </div>
        </div>

        {/* Voltage */}
        <div className="absolute bottom-3 left-3">
          <div className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-black/55 text-white/80 border border-white/20 backdrop-blur-sm">
            {voltage}V
          </div>
        </div>

        {/* Upvote */}
        <div className="absolute bottom-3 right-3">
          <button
            onClick={(e) => {
              e.stopPropagation();
              onUpvote?.(e);
            }}
            className="flex items-center gap-1 text-xs cursor-pointer backdrop-blur-sm bg-black/40 px-2 py-1 rounded-full border border-white/10"
            style={{ color: upvoted ? "#f97316" : "rgba(255,255,255,0.8)" }}
          >
            <i className={`${upvoted ? "ri-arrow-up-circle-fill" : "ri-arrow-up-line"} text-sm`} />
            {upvotes}
            {isPreview && (
              <span className="text-[9px] opacity-60 ml-0.5">demo</span>
            )}
          </button>
        </div>
      </div>

      <div className="p-4">
        <p className="text-base font-bold leading-tight" style={{ color: "var(--color-ink)" }}>
          {name}
        </p>
        <p className="text-[11px] mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
          by {builderName}
          {isPreview && (
            <span className="ml-1 text-[9px] px-1 py-0.5 rounded bg-amber-100 text-amber-800 font-bold">
              Sample
            </span>
          )}
        </p>
        <p className="text-xs font-medium mt-2" style={{ color: "var(--color-ink)" }}>
          {specSummary}
        </p>
        <div className="flex flex-wrap gap-1 mt-2">
          {tags.slice(0, 4).map((tag) => (
            <span
              key={tag}
              className="text-[9px] font-semibold px-2 py-0.5 rounded-full"
              style={{
                background: "var(--color-surface-muted)",
                color: "var(--color-ink-muted)",
                border: "1px solid var(--color-border)",
              }}
            >
              #{tag}
            </span>
          ))}
        </div>
        <button
          onClick={(e) => {
            e.stopPropagation();
            onUseTemplate();
          }}
          className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg text-xs font-bold mt-3 transition-all cursor-pointer whitespace-nowrap"
          style={{
            background: "var(--color-build)",
            color: "#fff",
          }}
        >
          <i className="ri-file-copy-line text-xs" />
          Use as My Starting Point
        </button>
      </div>
    </div>
  );
}