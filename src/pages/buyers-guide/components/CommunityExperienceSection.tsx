import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import ExperienceReportCard from "@/pages/community/components/ExperienceReportCard";
import type { ExperienceReport } from "@/pages/community/components/ExperienceReportCard";
import ExperienceReportModal from "@/pages/community/components/ExperienceReportModal";
import { useExperienceStats } from "@/hooks/useExperienceStats";

const SEED_REPORTS: ExperienceReport[] = [
  { id: "s1", user_id: null, display_name: "VanLifeMike", brand: "Victron Energy", product_name: "SmartSolar MPPT 100/30", category: "mppt", purchase_date: "2023-06", purchase_price: 285, purchase_country: "Australia", experience_type: "positive", issue_type: "Outstanding performance", title: "Victron MPPT 100/30 — 2 years flawless, best purchase I've made", body: "Running this on a 400W array for 2 years full-time. Zero issues. The VictronConnect app is genuinely excellent — I can see exactly what's happening with my solar at any time. Tracking accuracy is noticeably better than the Renogy I had before. Worth every cent.", resolution_status: "na", resolution_detail: null, rating: 5, would_recommend: true, photo_urls: [], helpful_count: 23, status: "approved", created_at: new Date(Date.now() - 86400000 * 30).toISOString() },
  { id: "s2", user_id: null, display_name: "OffGridOliver", brand: "Redarc", product_name: "BCDC1225D", category: "dc_dc", purchase_date: "2023-03", purchase_price: 420, purchase_country: "Australia", experience_type: "negative", issue_type: "Product failure / defect", title: "BCDC1225D failed at 14 months — warranty process was slow but resolved", body: "Unit stopped charging at 14 months. Contacted Redarc — took 3 weeks to get a response and another 2 weeks for the replacement to arrive. The replacement has been fine for 8 months since. Frustrating experience but they did honour the warranty. Would still buy Redarc again for the quality, but expect slow warranty service.", resolution_status: "resolved", resolution_detail: "Replaced under warranty after 5 weeks total. No cost to me.", rating: 3, would_recommend: true, photo_urls: [], helpful_count: 18, status: "approved", created_at: new Date(Date.now() - 86400000 * 15).toISOString() },
  { id: "s3", user_id: null, display_name: "CabinBuilder", brand: "Battle Born", product_name: "100Ah 12V LiFePO4", category: "battery", purchase_date: "2022-01", purchase_price: 1100, purchase_country: "United States", experience_type: "positive", issue_type: "Outstanding performance", title: "Battle Born 100Ah — 3 years, 0 issues, customer service is exceptional", body: "Three years of full-time use in a cabin system. Capacity hasn't degraded noticeably. Had one question about BMS settings — Battle Born support responded within 2 hours with a detailed answer. This is what premium support looks like. The 10-year warranty gives real peace of mind.", resolution_status: "na", resolution_detail: null, rating: 5, would_recommend: true, photo_urls: [], helpful_count: 31, status: "approved", created_at: new Date(Date.now() - 86400000 * 45).toISOString() },
  { id: "s4", user_id: null, display_name: "SolarSarah", brand: "Renogy", product_name: "200W Monocrystalline Panel", category: "solar_panel", purchase_date: "2023-09", purchase_price: 220, purchase_country: "Australia", experience_type: "mixed", issue_type: "Performance below spec", title: "Renogy 200W panels — good value but output is 5-8% below rated", body: "Bought 3 panels for a van build. Output in ideal conditions is consistently 185-190W, not 200W. Not a huge deal but worth knowing. Build quality is solid, no issues with frames or connectors after 12 months. For the price they're still good value — just don't expect exactly rated output.", resolution_status: "na", resolution_detail: null, rating: 3, would_recommend: true, photo_urls: [], helpful_count: 14, status: "approved", created_at: new Date(Date.now() - 86400000 * 20).toISOString() },
];

const SEED_BRAND_STATS = [
  { brand: "Victron Energy", count: 12, avgRating: 4.7, recommendPct: 92 },
  { brand: "Battle Born", count: 8, avgRating: 4.8, recommendPct: 95 },
  { brand: "Redarc", count: 6, avgRating: 3.9, recommendPct: 75 },
  { brand: "Renogy", count: 9, avgRating: 3.6, recommendPct: 68 },
];

export default function CommunityExperienceSection() {
  const [reports, setReports] = useState<ExperienceReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterBrand, setFilterBrand] = useState<string | null>(null);
  const [filterType, setFilterType] = useState<"all" | "positive" | "negative" | "mixed">("all");
  const [reportModalOpen, setReportModalOpen] = useState(false);

  const experienceStats = useExperienceStats();

  useEffect(() => {
    supabase
      .from("experience_reports")
      .select("*")
      .eq("status", "approved")
      .order("created_at", { ascending: false })
      .limit(30)
      .then(({ data }) => {
        setReports((data as ExperienceReport[]) ?? []);
        setLoading(false);
      });
  }, []);

  const filtered = reports.filter((r) => {
    if (filterBrand && r.brand !== filterBrand) return false;
    if (filterType !== "all" && r.experience_type !== filterType) return false;
    return true;
  });

  const displayReports = reports.length > 0 ? filtered : SEED_REPORTS;
  const displayBrandStats = (!experienceStats.loading && experienceStats.byBrand.length > 0)
    ? experienceStats.byBrand
    : SEED_BRAND_STATS;

  return (
    <div>
      {displayBrandStats.length > 0 && (
        <div className="mb-8">
          <p className="text-xs font-black text-stone-400 uppercase tracking-widest mb-3">Brand Sentiment — Community Data</p>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {displayBrandStats.slice(0, 8).map((bs) => {
              const ratingColor = bs.avgRating >= 4.5 ? "#16a34a" : bs.avgRating >= 3.5 ? "#d97706" : "#dc2626";
              const isActive = filterBrand === bs.brand;
              return (
                <button
                  key={bs.brand}
                  onClick={() => setFilterBrand(isActive ? null : bs.brand)}
                  className={`flex flex-col gap-2 p-3 rounded-xl border text-left transition-all cursor-pointer ${
                    isActive ? "border-[color-mix(in_srgb,var(--color-warning)_40%,transparent)] bg-[color-mix(in_srgb,var(--color-warning)_10%,transparent)]" : "border-stone-200 bg-white hover:border-stone-300 hover:bg-stone-50"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-bold text-stone-800 truncate">{bs.brand}</p>
                    <span className="text-[9px] font-bold text-stone-400 flex-shrink-0 ml-1">{bs.count} reports</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-0.5">
                      {[1,2,3,4,5].map((s) => (
                        <i key={s} className={`${s <= Math.round(bs.avgRating) ? "ri-star-fill" : "ri-star-line"} text-[9px]`} style={{ color: s <= Math.round(bs.avgRating) ? "#f59e0b" : "#d1d5db" }} />
                      ))}
                    </div>
                    <span className="text-[10px] font-bold" style={{ color: ratingColor }}>{bs.avgRating.toFixed(1)}</span>
                  </div>
                  <div className="w-full h-1 bg-stone-100 rounded-full overflow-hidden">
                    <div className="h-full rounded-full" style={{ width: `${bs.recommendPct}%`, background: ratingColor }} />
                  </div>
                  <p className="text-[9px] text-stone-400">{Math.round(bs.recommendPct)}% recommend</p>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="flex items-center gap-2 mb-5 flex-wrap">
        <div className="flex gap-1 p-1 bg-stone-100 border border-stone-200 rounded-xl">
          {(["all", "positive", "negative", "mixed"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setFilterType(t)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                filterType === t ? "bg-white text-stone-800 shadow-sm" : "text-stone-400 hover:text-stone-600"
              }`}
            >
              {t.charAt(0).toUpperCase() + t.slice(1)}
            </button>
          ))}
        </div>
        {filterBrand && (
          <button
            onClick={() => setFilterBrand(null)}
            className="flex items-center gap-1 text-xs text-[color-mix(in_srgb,var(--color-warning)_70%,transparent)] hover:text-[var(--color-warning)] transition-colors cursor-pointer"
          >
            <i className="ri-close-line text-xs" />Clear brand filter
          </button>
        )}
        <button
          onClick={() => setReportModalOpen(true)}
          className="ml-auto flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[color-mix(in_srgb,var(--color-warning)_10%,transparent)] border border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)] text-[var(--color-warning)] text-xs font-bold hover:bg-[color-mix(in_srgb,var(--color-warning)_20%,transparent)] transition-colors cursor-pointer whitespace-nowrap"
        >
          <i className="ri-star-smile-line text-xs" />Share Your Experience
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <div className="w-5 h-5 border-2 border-[color-mix(in_srgb,var(--color-warning)_30%,transparent)] border-t-[var(--color-warning)] rounded-full animate-spin" />
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {displayReports.map((r) => (
            <ExperienceReportCard key={r.id} report={r} />
          ))}
          {displayReports.length === 0 && (
            <div className="flex flex-col items-center justify-center py-12 text-center border border-dashed border-white/10 rounded-xl">
              <i className="ri-star-smile-line text-2xl text-white/15 mb-2" />
              <p className="text-sm text-white/30">No reports match this filter</p>
            </div>
          )}
        </div>
      )}

      <ExperienceReportModal
        open={reportModalOpen}
        onClose={() => setReportModalOpen(false)}
        onSubmitted={() => setReportModalOpen(false)}
      />
    </div>
  );
}
