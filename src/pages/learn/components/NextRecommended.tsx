import { useMemo } from "react";
import { Link } from "react-router-dom";
import type { RigContext as BuildContext } from "@/hooks/useRigContext";
import type { SkillProfile } from "@/hooks/useSkillProfile";
import { useUserProducts } from "@/hooks/useUserProducts";

interface Props {
  context: BuildContext;
  visitedPages: Set<string>;
  skillProfile?: SkillProfile;
}

interface Recommendation {
  moduleId: string;
  to: string;
  label: string;
  reason: string;
  icon: string;
  readTime: string;
  sectionCount: number;
  priority: "high" | "medium" | "low";
  gapType: "component" | "fundamental" | "compliance" | "upgrade";
}

export default function NextRecommended({ context, visitedPages, skillProfile }: Props) {
  const { brands: dbBrands } = useUserProducts();

  const hasFaultableBrand = useMemo(() =>
    dbBrands.some(b =>
      ["victron", "renogy", "redarc", "battle born", "blue sea"].some(known => b.toLowerCase().includes(known))
    ),
    [dbBrands]
  );

  const recommendations = useMemo<Recommendation[]>(() => {
    const recs: Recommendation[] = [];
    const visited = visitedPages;
    const isExpert = skillProfile?.skillLevel === "expert" || skillProfile?.skillLevel === "advanced";
    const isTroubleshooting = skillProfile?.lifeStage === "troubleshooting";
    const isLiving = skillProfile?.lifeStage === "living";
    const weakTopics = skillProfile?.weakTopics ?? [];

    // 1. Component-specific gaps — highest priority
    if (context.components.length > 0) {
      for (const comp of context.components) {
        const cat = comp.category.toLowerCase();
        // If they have an MPPT but haven't read electrical basics
        if ((cat === "mppt" || cat === "charge controller") && !visited.has("/electrical-basics")) {
          recs.push({
            moduleId: "electrical-basics",
            to: "/electrical-basics",
            label: "Electrical 101",
            reason: `You have a ${comp.brand} ${comp.model} — understanding the basics first will save you hours`,
            icon: "ri-seedling-line",
            readTime: "18 min",
            sectionCount: 17,
            priority: "high",
            gapType: "component",
          });
        }
        // If they have an inverter but haven't read deep dive
        if (cat === "inverter" && !visited.has("/electrical-deep-dive")) {
          recs.push({
            moduleId: "electrical-deep-dive",
            to: "/electrical-deep-dive",
            label: "Electrical Deep Dive",
            reason: `Your ${comp.brand} ${comp.model} needs proper inverter sizing — covered in the deep dive`,
            icon: "ri-microscope-line",
            readTime: "35 min",
            sectionCount: 24,
            priority: "high",
            gapType: "component",
          });
        }
        // If they have a battery but haven't read battery-specific content
        if (cat === "battery" && !visited.has("/electrical-basics")) {
          recs.push({
            moduleId: "electrical-basics",
            to: "/electrical-basics",
            label: "Electrical 101 — Battery Section",
            reason: `Your ${comp.brand} ${comp.model} needs proper charging setup — start with battery fundamentals`,
            icon: "ri-battery-2-charge-line",
            readTime: "5 min",
            sectionCount: 3,
            priority: "high",
            gapType: "component",
          });
        }
      }
    }

    // 2. Voltage upgrade recommendation
    if (context.systemVoltage === "12V" && !visited.has("/voltage-upgrade")) {
      recs.push({
        moduleId: "voltage-upgrade",
        to: "/voltage-upgrade",
        label: "Voltage Upgrade Guide",
        reason: "Your 12V system could benefit from understanding 24V — many members upgrade later",
        icon: "ri-arrow-up-circle-line",
        readTime: "8 min",
        sectionCount: 5,
        priority: "medium",
        gapType: "upgrade",
      });
    }

    // 3. Chemistry-specific recommendation
    if (context.batteryChemistry === "AGM" && !visited.has("/lithium-upgrade")) {
      recs.push({
        moduleId: "lithium-upgrade",
        to: "/lithium-upgrade",
        label: "Lithium Upgrade Guide",
        reason: "You have AGM batteries — see if LiFePO4 makes sense for your build",
        icon: "ri-battery-2-charge-line",
        readTime: "10 min",
        sectionCount: 6,
        priority: "medium",
        gapType: "upgrade",
      });
    }

    // 4. Regulation compliance
    if (context.registrationRegion && !visited.has("/regulations")) {
      const regionLabel = context.registrationRegion === "UK" ? "BS 7671" :
        context.registrationRegion === "US" ? "NEC" :
        context.registrationRegion === "AU" ? "AS/NZS" : "local standards";
      recs.push({
        moduleId: "regulations",
        to: "/regulations",
        label: "Regulations",
        reason: `Your build is registered in ${context.registrationRegion} — know your ${regionLabel} requirements`,
        icon: "ri-shield-check-line",
        readTime: "12 min",
        sectionCount: 10,
        priority: "high",
        gapType: "compliance",
      });
    }

    // Expert / troubleshooting priority overrides
    if (isTroubleshooting && !visited.has("/troubleshooting")) {
      recs.unshift({
        moduleId: "troubleshooting",
        to: "/troubleshooting",
        label: "Troubleshooting Guide",
        reason: "You\'re troubleshooting — start here for diagnostic flows and common fixes",
        icon: "ri-stethoscope-line",
        readTime: "10 min",
        sectionCount: 15,
        priority: "high",
        gapType: "fundamental",
      });
    }

    if (isLiving && !visited.has("/monitoring-selector")) {
      recs.push({
        moduleId: "monitoring-selector",
        to: "/monitoring-selector",
        label: "Monitoring Setup",
        reason: "Your system is live — connect monitoring to track SOC and catch issues early",
        icon: "ri-pulse-line",
        readTime: "5 min",
        sectionCount: 3,
        priority: "medium",
        gapType: "fundamental",
      });
    }

    // Fault code nudge — if user has known brands and hasn't visited fault codes
    if (hasFaultableBrand && !visited.has("/fault-codes") && dbBrands.length > 0) {
      recs.push({
        moduleId: "fault-codes",
        to: "/fault-codes",
        label: "Fault Code Reference",
        reason: `Your ${dbBrands.slice(0, 2).join(" & ")} equipment has documented fault codes — bookmark this for troubleshooting`,
        icon: "ri-error-warning-line",
        readTime: "5 min",
        sectionCount: 15,
        priority: "medium",
        gapType: "component",
      });
    }

    // Weak topic recommendations
    if (weakTopics.includes("electrical-fundamentals") && !visited.has("/electrical-basics")) {
      recs.push({
        moduleId: "electrical-basics",
        to: "/electrical-basics",
        label: "Electrical 101 — Your Weak Spot",
        reason: "Your assessment flagged electrical fundamentals — this is the highest-impact module to read",
        icon: "ri-seedling-line",
        readTime: "18 min",
        sectionCount: 17,
        priority: "high",
        gapType: "fundamental",
      });
    }

    if (isExpert && !visited.has("/electrical-deep-dive")) {
      recs.push({
        moduleId: "electrical-deep-dive",
        to: "/electrical-deep-dive",
        label: "Electrical Deep Dive",
        reason: "At your level, the technical reference section has the most value — wiring standards, derating, and BMS config",
        icon: "ri-microscope-line",
        readTime: "35 min",
        sectionCount: 24,
        priority: "high",
        gapType: "fundamental",
      });
    }

    // 5. Fundamentals for complete beginners (no build, no visits)
    if (!context.hasSetup && visited.size === 0) {
      recs.push({
        moduleId: "electrical-basics",
        to: "/electrical-basics",
        label: "Electrical 101",
        reason: "Start here — no engineering degree required. Covers everything before you buy a single component.",
        icon: "ri-seedling-line",
        readTime: "18 min",
        sectionCount: 17,
        priority: "high",
        gapType: "fundamental",
      });
    }

    // 6. If they've read basics but not deep dive
    if (visited.has("/electrical-basics") && !visited.has("/electrical-deep-dive")) {
      recs.push({
        moduleId: "electrical-deep-dive",
        to: "/electrical-deep-dive",
        label: "Electrical Deep Dive",
        reason: "You've got the basics — now go deeper into wiring standards, BMS config, and derating",
        icon: "ri-microscope-line",
        readTime: "35 min",
        sectionCount: 24,
        priority: "medium",
        gapType: "fundamental",
      });
    }

    // 7. If they've read theory but not practical guides
    if ((visited.has("/electrical-basics") || visited.has("/electrical-deep-dive")) && !visited.has("/guides")) {
      recs.push({
        moduleId: "guides",
        to: "/guides",
        label: "How-To Guides",
        reason: "Theory is great — now see how it's actually done in a real build",
        icon: "ri-hammer-line",
        readTime: "25 min",
        sectionCount: 12,
        priority: "medium",
        gapType: "fundamental",
      });
    }

    // Deduplicate by moduleId, keep highest priority
    const seen = new Set<string>();
    const deduped: Recommendation[] = [];
    for (const r of recs) {
      if (!seen.has(r.moduleId)) {
        seen.add(r.moduleId);
        deduped.push(r);
      }
    }

    // Sort: high priority first, then by gapType (component > compliance > fundamental > upgrade)
    const gapOrder = { component: 0, compliance: 1, fundamental: 2, upgrade: 3 };
    return deduped.sort((a, b) => {
      if (a.priority !== b.priority) return a.priority === "high" ? -1 : 1;
      return gapOrder[a.gapType] - gapOrder[b.gapType];
    }).slice(0, 3);
  }, [context, visitedPages, skillProfile, dbBrands, hasFaultableBrand]);

  if (recommendations.length === 0) return null;

  const topRec = recommendations[0];

  return (
    <div className="rounded-xl border overflow-hidden" style={{ background: "rgba(45,106,79,0.04)", borderColor: "rgba(45,106,79,0.15)" }}>
      <div className="px-4 py-3 flex items-start gap-3">
        <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5" style={{ background: "rgba(45,106,79,0.1)" }}>
          <i className="ri-sparkling-line text-sm" style={{ color: "var(--color-learn)" }} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-[10px] font-black uppercase tracking-wider text-stone-400 mb-1">Recommended Next</p>
          <p className="text-sm font-bold text-stone-800">{topRec.label}</p>
          <p className="text-xs text-stone-500 leading-relaxed mt-0.5">{topRec.reason}</p>
          <div className="flex items-center gap-2 mt-2 flex-wrap">
            <Link
              to={topRec.to}
              className="flex items-center gap-1.5 text-white text-xs font-bold px-4 py-2 rounded-full transition-opacity hover:opacity-80 cursor-pointer whitespace-nowrap"
              style={{ background: "var(--color-learn)" }}
            >
              <i className={topRec.icon} />
              Start Reading
            </Link>
            <span className="text-[10px] text-stone-400">{topRec.readTime} · {topRec.sectionCount} sections</span>
          </div>

          {recommendations.length > 1 && (
            <div className="mt-3 pt-3 flex flex-col gap-2" style={{ borderTop: "1px solid color-mix(in srgb, #0000.04)" }}>
              <p className="text-[10px] font-bold text-stone-400 uppercase tracking-wider">Also consider</p>
              {recommendations.slice(1).map((rec) => (
                <Link
                  key={rec.moduleId}
                  to={rec.to}
                  className="flex items-center gap-2 group cursor-pointer"
                >
                  <i className={`${rec.icon} text-xs text-stone-400 group-hover:text-stone-600`} />
                  <span className="text-xs font-medium text-stone-600 group-hover:text-stone-800">{rec.label}</span>
                  <span className="text-[10px] text-stone-400">— {rec.reason.slice(0, 50)}...</span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}