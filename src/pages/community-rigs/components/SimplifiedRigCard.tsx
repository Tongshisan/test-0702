import { useState } from "react";

interface SimplifiedRigCardProps {
  id: string;
  name: string;
  builderName: string;
  systemType: string;
  systemTypeLabel: string;
  systemTypeIcon: string;
  systemTypeColor: string;
  voltage: number;
  imageUrl: string;
  specSummary: string;
  tags: string[];
  upvotes: number;
  isVerified: boolean;
  isCompareSelected?: boolean;
  showCompare?: boolean;
  onToggleCompare?: (e: React.MouseEvent) => void;
  isSaved?: boolean;
  isPreview?: boolean;
  viewMode?: "card" | "photo";
  completenessScore?: number;
  costEstimate?: string | null;
  seasonalBadge?: string | null;
  onUseTemplate: () => void;
  onOpenDetail: () => void;
  onUpvote?: (e: React.MouseEvent) => void;
  onToggleSave?: (e: React.MouseEvent) => void;
  upvoted?: boolean;
  featured?: boolean;
}

function getSeasonalBadge(systemType: string): string | null {
  const month = new Date().getMonth();
  const isWinter = month >= 5 && month <= 7; // Jun-Aug for southern hemisphere-centric
  const isSummer = month >= 11 || month <= 1;
  if (isWinter && (systemType === "cabin" || systemType === "van" || systemType === "truck")) return "Winter Build";
  if (isSummer && (systemType === "marine" || systemType === "van" || systemType === "truck")) return "High Sun Season";
  return null;
}

export default function SimplifiedRigCard({
  id,
  name,
  builderName,
  systemTypeIcon,
  systemTypeLabel,
  systemTypeColor,
  voltage,
  imageUrl,
  specSummary,
  tags,
  upvotes,
  isVerified,
  isCompareSelected = false,
  showCompare = false,
  onToggleCompare,
  isSaved = false,
  isPreview = false,
  viewMode = "card",
  completenessScore,
  costEstimate,
  seasonalBadge,
  onUseTemplate,
  onOpenDetail,
  onUpvote,
  onToggleSave,
  upvoted,
  featured = false,
}: SimplifiedRigCardProps) {
  const [imgLoaded, setImgLoaded] = useState(false);
  const [isHovered, setIsHovered] = useState(false);

  const resolvedSeasonal = seasonalBadge ?? getSeasonalBadge(systemTypeLabel.toLowerCase());

  // Photo-first grid variant
  if (viewMode === "photo") {
    return (
      <div
        onClick={onOpenDetail}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        className="relative rounded-xl overflow-hidden cursor-pointer group border"
        style={{
          background: "var(--color-card)",
          borderColor: isHovered ? "var(--color-build)" : "var(--color-border)",
          boxShadow: isHovered ? "0 8px 30px rgba(0,0,0,0.08)" : "none",
          transition: "box-shadow 0.2s ease, border-color 0.2s ease",
        }}
      >
        <div className="relative h-48 sm:h-56 overflow-hidden">
          {!imgLoaded && (
            <div
              className="absolute inset-0 animate-pulse"
              style={{ background: "linear-gradient(135deg, #e8e4dc 0%, #d8d4cc 100%)" }}
            />
          )}
          <img
            src={imageUrl}
            alt={name}
            className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
            style={{ opacity: imgLoaded ? 1 : 0 }}
            onLoad={() => setImgLoaded(true)}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />

          {/* Hover stats overlay */}
          <div
            className="absolute inset-x-0 bottom-0 p-3 transition-all duration-200"
            style={{
              opacity: isHovered ? 1 : 0,
              transform: isHovered ? "translateY(0)" : "translateY(8px)",
            }}
          >
            <p className="text-sm font-bold text-white mb-0.5">{name}</p>
            <p className="text-[11px] text-white/80">{specSummary}</p>
            <div className="flex items-center gap-2 mt-1.5">
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-white/20 text-white/90 backdrop-blur-sm">
                {systemTypeLabel}
              </span>
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-white/20 text-white/90 backdrop-blur-sm">
                {voltage}V
              </span>
            </div>
          </div>

          {/* Top-right save */}
          <button
            onClick={(e) => { e.stopPropagation(); onToggleSave?.(e); }}
            className="absolute top-2 right-2 w-7 h-7 flex items-center justify-center rounded-full backdrop-blur-sm transition-all cursor-pointer"
            style={{
              background: isSaved ? "rgba(249,115,22,0.85)" : "rgba(0,0,0,0.4)",
            }}
          >
            <i className={`${isSaved ? "ri-heart-fill" : "ri-heart-line"} text-xs text-white`} />
          </button>

          {/* Preview badge */}
          {isPreview && (
            <div className="absolute top-2 left-2">
              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-500/85 text-white backdrop-blur-sm">
                Sample
              </span>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Standard card variant
  return (
    <div
      onClick={onOpenDetail}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className={`rounded-xl overflow-hidden flex flex-col transition-all duration-200 group cursor-pointer ${
        featured ? "border-2" : "border"
      }`}
      style={{
        background: "var(--color-card)",
        borderColor: featured ? "var(--color-build)" : isHovered ? "var(--color-build)" : "var(--color-border)",
        boxShadow: isHovered ? "0 8px 30px rgba(0,0,0,0.08)" : "none",
      }}
    >
      {/* Image */}
      <div
        className={`relative overflow-hidden flex-shrink-0 ${
          featured ? "h-44" : "h-36"
        }`}
      >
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
          style={{
            opacity: imgLoaded ? 1 : 0,
            transition: "opacity 0.4s ease",
          }}
          onLoad={() => setImgLoaded(true)}
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(to top, color-mix(in srgb, #000, transparent 55%) 0%, transparent 55%)",
          }}
        />

        {/* Compare toggle */}
        {showCompare && (
          <div
            className="absolute top-3 left-3 z-10"
            onClick={(e) => { e.stopPropagation(); onToggleCompare?.(e); }}
          >
            <div
              className={`w-6 h-6 flex items-center justify-center rounded-md border cursor-pointer transition-all ${
                isCompareSelected ? "border-amber-500 bg-amber-500/90" : "border-white/30 bg-black/30 backdrop-blur-sm"
              }`}
            >
              <i className={`ri-check-line text-xs text-white ${isCompareSelected ? "opacity-100" : "opacity-0"}`} />
            </div>
          </div>
        )}

        {/* Type badge — shifted right if compare is shown */}
        <div className={`absolute top-3 ${showCompare ? "left-11" : "left-3"}`}>
          <div
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold backdrop-blur-sm"
            style={{
              background: "color-mix(in srgb, #000, transparent 45%)",
              color: "rgba(255,255,255,0.9)",
              border: "1px solid rgba(255,255,255,0.2)",
            }}
          >
            <i className={`${systemTypeIcon} text-[10px]`} />
            {systemTypeLabel}
          </div>
        </div>

        {/* Voltage */}
        <div className="absolute top-3 right-3">
          <div className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-black/55 text-white/80 border border-white/20 backdrop-blur-sm">
            {voltage}V
          </div>
        </div>

        {/* Verified */}
        {isVerified && (
          <div className="absolute bottom-3 right-3">
            <span
              className="flex items-center gap-1 text-[9px] font-black px-2 py-0.5 rounded-full"
              style={{
                background: "rgba(34,197,94,0.75)",
                color: "white",
              }}
            >
              <i className="ri-shield-check-fill text-[9px]" />
              {isPreview ? "Sample Verified" : "Verified"}
            </span>
          </div>
        )}

        {/* Seasonal badge */}
        {resolvedSeasonal && (
          <div className="absolute bottom-3 left-3">
            <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-sky-500/75 text-white backdrop-blur-sm">
              <i className="ri-sun-line text-[9px] mr-0.5" />
              {resolvedSeasonal}
              {isPreview && <span className="ml-1 opacity-70">· demo</span>}
            </span>
          </div>
        )}

        {/* Preview overlay badge */}
        {isPreview && !resolvedSeasonal && (
          <div className="absolute bottom-3 left-3">
            <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-amber-500/75 text-white backdrop-blur-sm">
              Sample Build
            </span>
          </div>
        )}
      </div>

      {/* Content */}
      <div className="p-3.5 flex flex-col flex-1">
        <div className="mb-2 flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <p
              className="text-sm font-bold leading-tight"
              style={{ color: "var(--color-ink)" }}
            >
              {name}
            </p>
            <p
              className="text-[11px] mt-0.5"
              style={{ color: "var(--color-ink-muted)" }}
            >
              by {builderName}
              {isPreview && (
                <span className="ml-1 text-[9px] px-1 py-0.5 rounded bg-amber-100 text-amber-800 font-bold">
                  Sample
                </span>
              )}
            </p>
          </div>
          {/* Save heart */}
          <button
            onClick={(e) => { e.stopPropagation(); onToggleSave?.(e); }}
            className="w-7 h-7 flex items-center justify-center rounded-full flex-shrink-0 transition-all cursor-pointer"
            style={{
              background: isSaved ? "color-mix(in srgb, var(--color-build) 15%, transparent)" : "var(--color-surface-muted)",
            }}
          >
            <i
              className={`${isSaved ? "ri-heart-fill" : "ri-heart-line"} text-sm`}
              style={{ color: isSaved ? "var(--color-build)" : "var(--color-ink-faint)" }}
            />
          </button>
        </div>

        {/* Spec summary — the one-liner */}
        <p
          className="text-xs font-medium mb-2"
          style={{ color: "var(--color-ink)" }}
        >
          {specSummary}
        </p>

        {/* Cost estimate + completeness row */}
        <div className="flex items-center gap-2 mb-2 flex-wrap">
          {costEstimate && (
            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md border" style={{ borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }}>
              {isPreview ? "~" : ""}{costEstimate}
              {isPreview && <span className="ml-0.5 text-[9px] opacity-60">sample</span>}
            </span>
          )}
          {typeof completenessScore === "number" && (
            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md border flex items-center gap-1" style={{ borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }}>
              <i className="ri-pie-chart-line text-[10px]" />
              {completenessScore}% complete
              {isPreview && <span className="text-[9px] opacity-60 ml-0.5">demo</span>}
            </span>
          )}
        </div>

        {/* Tags */}
        {tags.length > 0 && (
          <div className="flex flex-wrap gap-1 mb-3">
            {tags.slice(0, 3).map((tag) => (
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
        )}

        {/* Actions */}
        <div className="mt-auto space-y-2">
          <button
            onClick={(e) => {
              e.stopPropagation();
              onUseTemplate();
            }}
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap"
            style={{
              background: "var(--color-build)",
              color: "#fff",
              transform: isHovered ? "translateY(-1px)" : "translateY(0)",
              boxShadow: isHovered ? "0 4px 12px rgba(217,119,6,0.25)" : "none",
            }}
          >
            <i className="ri-file-copy-line text-xs" />
            Use as My Starting Point
          </button>

          <div className="flex items-center justify-between">
            <button
              onClick={(e) => {
                e.stopPropagation();
                onUpvote?.(e);
              }}
              className="flex items-center gap-1 text-xs cursor-pointer"
              style={{
                color: upvoted ? "#f97316" : "var(--color-ink-faint)",
              }}
            >
              <i
                className={`${
                  upvoted ? "ri-arrow-up-circle-fill" : "ri-arrow-up-line"
                } text-sm`}
              />
              {upvotes}
              {isPreview && (
                <span className="text-[9px] opacity-50 ml-0.5">demo</span>
              )}
            </button>

            <button
              onClick={(e) => {
                e.stopPropagation();
                onOpenDetail();
              }}
              className="text-xs font-semibold cursor-pointer hover:underline"
              style={{ color: "var(--color-ink-muted)" }}
            >
              Details{" "}
              <i className="ri-arrow-right-line text-xs" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}