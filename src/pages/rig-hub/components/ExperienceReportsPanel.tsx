/**
 * ExperienceReportsPanel — "Your Reports" + community reports for this rig
 *
 * Fetches experience_reports for products/brands matching the rig's components.
 * Shows user's own reports and community-sourced reliability intel.
 */

import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import type { OffGridSystem } from "@/lib/systemData";

const P = {
  bg: "var(--color-card)",
  border: "var(--color-surface-border)",
  ink: "var(--color-ink)",
  inkMuted: "var(--color-ink-muted)",
  inkFaint: "var(--color-ink-faint)",
  a: "#b45309",
  aSoft: "rgba(180,83,9,0.06)",
  aLight: "rgba(180,83,9,0.10)",
  aText: "#92400e",
  ok: "var(--color-success)",
  critical: "var(--color-danger)",
};

interface ExperienceReport {
  id: string;
  productName: string;
  brand: string;
  category: string;
  experienceType: string;
  rating: number | null;
  wouldRecommend: boolean | null;
  body: string;
  isMine: boolean;
  createdAt: string;
}

interface Props {
  system: OffGridSystem;
}

export default function ExperienceReportsPanel({ system }: Props) {
  const { user } = useAuth();
  const [reports, setReports] = useState<ExperienceReport[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      const brands: string[] = [];
      if (system.existingComponents?.battery?.brand) brands.push(system.existingComponents.battery.brand);
      if (system.existingComponents?.panels?.brand) brands.push(system.existingComponents.panels.brand);
      if (system.existingComponents?.inverter?.brand) brands.push(system.existingComponents.inverter.brand);
      if (system.existingComponents?.mppt?.brand) brands.push(system.existingComponents.mppt.brand);
      if (system.existingComponents?.dcdc?.brand) brands.push(system.existingComponents.dcdc.brand);

      const uniqueBrands = Array.from(new Set(brands.filter(Boolean)));
      if (uniqueBrands.length === 0) { setLoading(false); return; }

      const { data } = await supabase
        .from("experience_reports")
        .select("id, product_name, brand, category, experience_type, rating, would_recommend, body, user_id, created_at")
        .in("brand", uniqueBrands)
        .eq("status", "approved")
        .order("created_at", { ascending: false })
        .limit(8);

      if (data) {
        setReports(
          data.map((d) => ({
            id: d.id,
            productName: d.product_name,
            brand: d.brand,
            category: d.category,
            experienceType: d.experience_type ?? "mixed",
            rating: d.rating,
            wouldRecommend: d.would_recommend,
            body: d.body,
            isMine: user?.id === d.user_id,
            createdAt: d.created_at,
          }))
        );
      }
      setLoading(false);
    };

    load();
  }, [system.existingComponents, user?.id]);

  if (loading) {
    return (
      <div className="rounded-2xl border p-4" style={{ background: P.bg, borderColor: P.border }}>
        <div className="flex items-center justify-center py-4">
          <i className="ri-loader-4-line animate-spin text-sm" style={{ color: P.inkFaint }} />
        </div>
      </div>
    );
  }

  if (reports.length === 0) return null;

  const myReports = reports.filter((r) => r.isMine);
  const communityReports = reports.filter((r) => !r.isMine);

  return (
    <div className="rounded-2xl border overflow-hidden" style={{ background: P.bg, borderColor: P.border }}>
      <div className="p-4 border-b" style={{ borderColor: P.border }}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 flex items-center justify-center rounded-xl" style={{ background: P.aLight }}>
              <i className="ri-feedback-line text-lg" style={{ color: P.a }} />
            </div>
            <div>
              <p className="text-sm font-extrabold" style={{ color: P.ink }}>Experience Reports</p>
              <p className="text-[10px]" style={{ color: P.inkFaint }}>Community intel on your brands</p>
            </div>
          </div>
          <a href="/community" className="text-[11px] font-bold cursor-pointer whitespace-nowrap" style={{ color: P.aText }}>
            Submit report <i className="ri-arrow-right-line text-[9px]" />
          </a>
        </div>
      </div>

      {/* My reports */}
      {myReports.length > 0 && (
        <div className="px-4 pt-3">
          <p className="text-[9px] font-black uppercase tracking-widest mb-2" style={{ color: P.inkFaint }}>Your Reports</p>
          {myReports.slice(0, 2).map((r) => (
            <ReportRow key={r.id} report={r} />
          ))}
        </div>
      )}

      {/* Community reports */}
      {communityReports.length > 0 && (
        <div className="px-4 pt-3 pb-2">
          {myReports.length > 0 && (
            <p className="text-[9px] font-black uppercase tracking-widest mb-2" style={{ color: P.inkFaint }}>Community</p>
          )}
          {communityReports.slice(0, 3).map((r) => (
            <ReportRow key={r.id} report={r} />
          ))}
        </div>
      )}
    </div>
  );
}

function ReportRow({ report }: { report: ExperienceReport }) {
  const typeColor = report.experienceType === "positive" ? P.ok : report.experienceType === "negative" ? P.critical : P.aText;
  const typeIcon = report.experienceType === "positive" ? "ri-thumb-up-line" : report.experienceType === "negative" ? "ri-thumb-down-line" : "ri-emotion-normal-line";

  return (
    <div className="flex items-start gap-2.5 py-2">
      <div className="w-6 h-6 flex items-center justify-center rounded-md flex-shrink-0 mt-0.5" style={{ background: `${typeColor}10` }}>
        <i className={`${typeIcon} text-[10px]`} style={{ color: typeColor }} />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5 flex-wrap">
          <p className="text-[11px] font-semibold truncate" style={{ color: P.ink }}>{report.productName}</p>
          {report.rating != null && (
            <span className="text-[9px] font-bold" style={{ color: report.rating >= 4 ? P.ok : report.rating <= 2 ? P.critical : P.aText }}>
              {report.rating}/5
            </span>
          )}
        </div>
        <p className="text-[10px] line-clamp-2" style={{ color: P.inkMuted }}>{report.body}</p>
        <p className="text-[9px] mt-0.5" style={{ color: P.inkFaint }}>
          {report.brand} · {new Date(report.createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
        </p>
      </div>
    </div>
  );
}