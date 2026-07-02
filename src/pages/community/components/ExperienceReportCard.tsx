import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

export interface ExperienceReport {
  id: string;
  user_id: string | null;
  display_name: string | null;
  brand: string;
  product_name: string;
  category: string;
  purchase_date: string | null;
  purchase_price: number | null;
  purchase_country: string | null;
  experience_type: "positive" | "negative" | "mixed";
  issue_type: string;
  title: string;
  body: string;
  resolution_status: string;
  resolution_detail: string | null;
  rating: number;
  would_recommend: boolean | null;
  photo_urls: string[];
  helpful_count: number;
  status: string;
  created_at: string;
}

const CATEGORY_ICONS: Record<string, string> = {
  battery: "ri-battery-2-charge-line",
  mppt: "ri-cpu-line",
  inverter: "ri-plug-2-line",
  solar_panel: "ri-sun-line",
  dc_dc: "ri-car-line",
  monitor: "ri-dashboard-line",
  wiring: "ri-git-branch-line",
  other: "ri-box-3-line",
};

const RESOLUTION_CONFIG: Record<string, { label: string; color: string; icon: string }> = {
  resolved: { label: "Resolved", color: "var(--color-success)", icon: "ri-checkbox-circle-line" },
  partial: { label: "Partial", color: "var(--color-warning)", icon: "ri-indeterminate-circle-line" },
  unresolved: { label: "Unresolved", color: "var(--color-danger)", icon: "ri-close-circle-line" },
  ongoing: { label: "Ongoing", color: "#38bdf8", icon: "ri-time-line" },
  na: { label: "N/A", color: "var(--color-warning)", icon: "ri-star-line" },
};

const EXP_TYPE_CONFIG = {
  positive: { color: "var(--color-success)", bg: "bg-[color-mix(in_srgb,var(--color-success)_10%,transparent)]", border: "border-[color-mix(in_srgb,var(--color-success)_20%,transparent)]", label: "Positive" },
  negative: { color: "var(--color-danger)", bg: "bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)]", border: "border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]", label: "Negative" },
  mixed: { color: "var(--color-warning)", bg: "bg-[color-mix(in_srgb,var(--color-warning)_10%,transparent)]", border: "border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]", label: "Mixed" },
};

interface Props {
  report: ExperienceReport;
  compact?: boolean;
  onHelpful?: () => void;
}

export default function ExperienceReportCard({ report, compact = false, onHelpful }: Props) {
  const { user } = useAuth();
  const [expanded, setExpanded] = useState(false);
  const [helpfulLoading, setHelpfulLoading] = useState(false);
  const [localHelpful, setLocalHelpful] = useState(report.helpful_count);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  const expCfg = EXP_TYPE_CONFIG[report.experience_type] ?? EXP_TYPE_CONFIG.mixed;
  const resCfg = RESOLUTION_CONFIG[report.resolution_status] ?? RESOLUTION_CONFIG.unresolved;
  const catIcon = CATEGORY_ICONS[report.category] ?? "ri-box-3-line";

  const handleHelpful = async () => {
    if (!user || helpfulLoading) return;
    setHelpfulLoading(true);
    await supabase.from("experience_reports")
      .update({ helpful_count: localHelpful + 1 })
      .eq("id", report.id);
    setLocalHelpful((v) => v + 1);
    setHelpfulLoading(false);
    onHelpful?.();
  };

  const formatDate = (iso: string) =>
    new Date(iso).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" });

  const formatPurchaseDate = (d: string) => {
    const [year, month] = d.split("-");
    return new Date(parseInt(year), parseInt(month) - 1).toLocaleDateString("en-AU", { month: "short", year: "numeric" });
  };

  return (
    <>
      <div className={`bg-[#141414] border rounded-xl overflow-hidden transition-all ${expCfg.border}`}>
        {/* Top stripe */}
        <div className={`h-0.5 w-full`} style={{ background: expCfg.color }} />

        <div className="p-4">
          {/* Header row */}
          <div className="flex items-start gap-3 mb-3">
            <div className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: `${expCfg.color}15`, border: `1px solid ${expCfg.color}25` }}>
              <i className={`${catIcon} text-sm`} style={{ color: expCfg.color }} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap mb-0.5">
                <span className="text-xs font-black text-white/60">{report.brand}</span>
                <span className="text-white/20 text-xs">·</span>
                <span className="text-xs text-white/40">{report.product_name}</span>
                <span
                  className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full border ${expCfg.bg} ${expCfg.border}`}
                  style={{ color: expCfg.color }}
                >
                  {expCfg.label}
                </span>
              </div>
              <p className="text-sm font-bold text-white leading-snug">{report.title}</p>
            </div>
            {/* Star rating */}
            <div className="flex items-center gap-0.5 flex-shrink-0">
              {[1, 2, 3, 4, 5].map((s) => (
                <i
                  key={s}
                  className={`${s <= report.rating ? "ri-star-fill" : "ri-star-line"} text-xs`}
                  style={{ color: s <= report.rating ? "#f59e0b" : "rgba(255,255,255,0.15)" }}
                />
              ))}
            </div>
          </div>

          {/* Meta row */}
          <div className="flex items-center gap-3 flex-wrap mb-3">
            <span className="text-[10px] text-white/30 flex items-center gap-1">
              <i className="ri-user-3-line text-[9px]" />{report.display_name ?? "Anonymous"}
            </span>
            <span className="text-[10px] text-white/20">·</span>
            <span className="text-[10px] text-white/30">{formatDate(report.created_at)}</span>
            {report.purchase_date && (
              <>
                <span className="text-[10px] text-white/20">·</span>
                <span className="text-[10px] text-white/30 flex items-center gap-1">
                  <i className="ri-shopping-bag-line text-[9px]" />Bought {formatPurchaseDate(report.purchase_date)}
                </span>
              </>
            )}
            {report.purchase_price && (
              <>
                <span className="text-[10px] text-white/20">·</span>
                <span className="text-[10px] text-white/30">${report.purchase_price.toLocaleString()}</span>
              </>
            )}
            {report.purchase_country && (
              <>
                <span className="text-[10px] text-white/20">·</span>
                <span className="text-[10px] text-white/30">{report.purchase_country}</span>
              </>
            )}
          </div>

          {/* Issue type + resolution */}
          <div className="flex items-center gap-2 flex-wrap mb-3">
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white/5 border border-white/8 text-white/40">
              {report.issue_type}
            </span>
            <span
              className="text-[10px] font-semibold px-2 py-0.5 rounded-full border flex items-center gap-1"
              style={{ background: `${resCfg.color}12`, color: resCfg.color, borderColor: `${resCfg.color}25` }}
            >
              <i className={`${resCfg.icon} text-[9px]`} />{resCfg.label}
            </span>
            {report.would_recommend !== null && (
              <span
                className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border flex items-center gap-1 ${
                  report.would_recommend
                    ? "bg-[color-mix(in_srgb,var(--color-success)_10%,transparent)] border-[color-mix(in_srgb,var(--color-success)_20%,transparent)] text-[var(--color-success)]"
                    : "bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)] border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] text-[var(--color-danger)]"
                }`}
              >
                <i className={`${report.would_recommend ? "ri-thumb-up-line" : "ri-thumb-down-line"} text-[9px]`} />
                {report.would_recommend ? "Recommends" : "Doesn't recommend"}
              </span>
            )}
          </div>

          {/* Body */}
          <p className={`text-xs text-white/50 leading-relaxed ${!expanded && !compact ? "line-clamp-3" : ""}`}>
            {report.body}
          </p>
          {!compact && report.body.length > 200 && (
            <button
              onClick={() => setExpanded((v) => !v)}
              className="mt-1 text-[10px] text-[var(--color-warning)]/60 hover:text-[var(--color-warning)] transition-colors cursor-pointer"
            >
              {expanded ? "Show less" : "Read more"}
            </button>
          )}

          {/* Resolution detail */}
          {expanded && report.resolution_detail && (
            <div className="mt-3 px-3 py-2 bg-white/3 border border-white/8 rounded-lg">
              <p className="text-[10px] font-bold text-white/30 uppercase tracking-widest mb-1">Resolution</p>
              <p className="text-xs text-white/50 leading-relaxed">{report.resolution_detail}</p>
            </div>
          )}

          {/* Photos */}
          {expanded && report.photo_urls && report.photo_urls.length > 0 && (
            <div className="mt-3 grid grid-cols-3 gap-2">
              {report.photo_urls.map((url, i) => (
                <button
                  key={i}
                  onClick={() => setLightboxIdx(i)}
                  className="relative rounded-lg overflow-hidden aspect-video bg-white/5 cursor-pointer hover:opacity-80 transition-opacity"
                >
                  <img src={url} alt="" className="w-full h-full object-cover" loading="lazy" />
                </button>
              ))}
            </div>
          )}

          {/* Footer */}
          <div className="flex items-center justify-between mt-3 pt-3 border-t border-white/6">
            <button
              onClick={handleHelpful}
              disabled={!user || helpfulLoading}
              className="flex items-center gap-1.5 text-[10px] font-semibold text-white/30 hover:text-[var(--color-warning)] transition-colors cursor-pointer disabled:cursor-default disabled:opacity-50 whitespace-nowrap"
            >
              <i className="ri-thumb-up-line text-xs" />
              Helpful ({localHelpful})
            </button>
            <span className="text-[9px] text-white/20 italic">Verified community report</span>
          </div>
        </div>
      </div>

      {/* Simple lightbox */}
      {lightboxIdx !== null && report.photo_urls && (
        <div
          className="fixed inset-0 z-[300] flex items-center justify-center bg-black/90"
          onClick={() => setLightboxIdx(null)}
        >
          <img
            src={report.photo_urls[lightboxIdx]}
            alt=""
            className="max-w-[90vw] max-h-[85vh] object-contain rounded-xl"
            onClick={(e) => e.stopPropagation()}
          />
          <button
            onClick={() => setLightboxIdx(null)}
            className="absolute top-4 right-4 w-9 h-9 flex items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 cursor-pointer"
          >
            <i className="ri-close-line" />
          </button>
          {report.photo_urls.length > 1 && (
            <>
              <button
                onClick={(e) => { e.stopPropagation(); setLightboxIdx((i) => ((i ?? 0) - 1 + report.photo_urls.length) % report.photo_urls.length); }}
                className="absolute left-4 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 cursor-pointer"
              >
                <i className="ri-arrow-left-line" />
              </button>
              <button
                onClick={(e) => { e.stopPropagation(); setLightboxIdx((i) => ((i ?? 0) + 1) % report.photo_urls.length); }}
                className="absolute right-4 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 cursor-pointer"
              >
                <i className="ri-arrow-right-line" />
              </button>
            </>
          )}
        </div>
      )}
    </>
  );
}
