import { Link } from "react-router-dom";
import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import type { RigContext as BuildContext } from "@/hooks/useRigContext";
import { SAMPLE_COMPONENTS } from "@/mocks/learnDashboard";

interface Props {
  context: BuildContext;
}

interface LearnLink {
  product_id: string;
  guide_count: number;
  faq_count: number;
  troubleshooting_count: number;
}

export default function ComponentShelf({ context }: Props) {
  const [learnLinks, setLearnLinks] = useState<Record<string, LearnLink>>({});

  // Fetch real guide/faq/troubleshooting counts from product_learn_links
  useEffect(() => {
    if (context.components.length === 0) return;
    const productIds = context.components.map(c => c.id).filter(Boolean);
    if (productIds.length === 0) return;

    supabase
      .from("product_learn_links")
      .select("product_id, guide_count, faq_count, troubleshooting_count")
      .in("product_id", productIds)
      .then(({ data }) => {
        if (!data) return;
        const map: Record<string, LearnLink> = {};
        data.forEach(d => { map[d.product_id] = d; });
        setLearnLinks(map);
      });
  }, [context.components]);

  // Static fallback counts by category (used if no DB link exists yet)
  const fallbackCounts = (category: string) => {
    const map: Record<string, { g: number; f: number; t: number }> = {
      battery: { g: 4, f: 6, t: 2 },
      mppt: { g: 5, f: 5, t: 3 },
      inverter: { g: 3, f: 4, t: 2 },
      panel: { g: 3, f: 3, t: 1 },
      dcdc: { g: 4, f: 4, t: 2 },
      charger: { g: 3, f: 3, t: 1 },
      monitor: { g: 2, f: 4, t: 1 },
    };
    return map[category.toLowerCase()] ?? { g: 2, f: 3, t: 1 };
  };

  // Use real components if available, otherwise show sample
  const components = context.components.length > 0
    ? context.components.slice(0, 4).map((c) => {
        const link = learnLinks[c.id];
        const fb = fallbackCounts(c.category);
        return {
          id: c.id,
          componentType: c.category,
          brand: c.brand,
          model: c.model,
          guideCount: link ? link.guide_count : fb.g,
          faqCount: link ? link.faq_count : fb.f,
          troubleshootingCount: link ? link.troubleshooting_count : fb.t,
          icon: getIconForCategory(c.category),
          color: getColorForCategory(c.category),
          hasRealData: !!link,
        };
      })
    : SAMPLE_COMPONENTS.map(c => ({ ...c, hasRealData: false }));

  if (components.length === 0) return null;

  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-sm font-bold text-stone-800">
          {context.components.length > 0 ? "Your Components" : "Popular Component Guides"}
        </h2>
        {context.components.length > 0 && (
          <span className="text-[10px] text-stone-400">{context.components.length} in your build</span>
        )}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {components.map((c) => (
          <div
            key={c.id}
            className="rounded-xl border border-stone-200 bg-white p-4 flex flex-col gap-3 transition-all hover:border-stone-300"
          >
            <div className="flex items-center gap-3">
              <div
                className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0"
                style={{ background: `${c.color}12` }}
              >
                <i className={`${c.icon} text-base`} style={{ color: c.color }} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-stone-800 truncate">{c.brand} {c.model}</p>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <p className="text-[10px] text-stone-400">{c.componentType}</p>
                  {(c as typeof c & { hasRealData?: boolean }).hasRealData && (
                    <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded-full bg-[color-mix(in_srgb,var(--color-success)_10%,transparent)] text-[var(--color-success)] border border-[color-mix(in_srgb,var(--color-success)_20%,transparent)]">Live</span>
                  )}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {c.guideCount > 0 && (
                <span className="text-[9px] font-semibold px-2 py-0.5 rounded-full bg-stone-50 text-stone-500 border border-stone-200">
                  {c.guideCount} guide{c.guideCount > 1 ? "s" : ""}
                </span>
              )}
              {c.faqCount > 0 && (
                <span className="text-[9px] font-semibold px-2 py-0.5 rounded-full bg-stone-50 text-stone-500 border border-stone-200">
                  {c.faqCount} FAQ{c.faqCount > 1 ? "s" : ""}
                </span>
              )}
              {c.troubleshootingCount > 0 && (
                <span className="text-[9px] font-semibold px-2 py-0.5 rounded-full bg-[color-mix(in_srgb,var(--color-warning)_10%,transparent)] text-[var(--color-warning)] border border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]">
                  {c.troubleshootingCount} fix{c.troubleshootingCount > 1 ? "es" : ""}
                </span>
              )}
            </div>
            <Link
              to={`/guides?component=${encodeURIComponent(c.brand + " " + c.model)}`}
              className="flex items-center justify-center gap-1 text-[10px] font-bold py-2 rounded-lg transition-all cursor-pointer whitespace-nowrap border border-stone-200 text-stone-600 hover:border-stone-300 hover:bg-stone-50"
            >
              View Guides <i className="ri-arrow-right-line text-[9px]" />
            </Link>
          </div>
        ))}
      </div>
    </div>
  );
}

function getIconForCategory(category: string): string {
  const map: Record<string, string> = {
    battery: "ri-battery-2-charge-line",
    mppt: "ri-cpu-line",
    inverter: "ri-flashlight-line",
    panel: "ri-sun-line",
    dcdc: "ri-refresh-line",
    charger: "ri-battery-charge-line",
    monitor: "ri-dashboard-3-line",
  };
  return map[category.toLowerCase()] ?? "ri-cpu-line";
}

function getColorForCategory(category: string): string {
  const map: Record<string, string> = {
    battery: "#22c55e",
    mppt: "#38bdf8",
    inverter: "#f97316",
    panel: "#f59e0b",
    dcdc: "#84cc16",
    charger: "#a78bfa",
    monitor: "#ec4899",
  };
  return map[category.toLowerCase()] ?? "#6b7280";
}