import { useState, useEffect, useMemo } from "react";
import { supabase } from "@/lib/supabase";
import type { OffGridSystem } from "@/lib/systemData";
import { loadAllLoadProfiles, type LoadItem, type LoadPreset } from "@/pages/rig-hub/loads/data";

interface SmartSuggestionsProps {
  selectedSystem: OffGridSystem | null;
  previewLocation: { name: string; lat: number; lon: number } | null;
  coveragePercent: number;
  dailyLoadWh: number;
  dailyYieldWh: number;
  selectedSeason: string | null;
  month: number;
  tripDays: number;
  isPreviewing: boolean;
  locationName?: string;
}

interface CampsiteSuggestion {
  name: string;
  lat: number;
  lng: number;
  solar_score: number | null;
  legal_status: string | null;
  distance_km: number;
  is_free: boolean;
  fees_per_night: number | null;
  booking_url: string | null;
  potable_water_available: boolean;
}

interface Suggestion {
  id: string;
  icon: string;
  title: string;
  description: string;
  impact: "high" | "medium" | "low";
  source: "portable" | "dcdc" | "shore" | "load_shedding" | "campsite";
}

const SEASON_MAP: Record<string, string[]> = {
  summer: ["summer"],
  autumn: ["autumn"],
  winter: ["winter"],
  spring: ["spring"],
};

export default function SmartSuggestions({
  selectedSystem,
  previewLocation,
  coveragePercent,
  dailyLoadWh,
  dailyYieldWh,
  selectedSeason,
  month,
  tripDays,
  isPreviewing,
  locationName,
}: SmartSuggestionsProps) {
  const [campsites, setCampsites] = useState<CampsiteSuggestion[]>([]);
  const [campsitesLoading, setCampsitesLoading] = useState(false);

  // Fetch campsites from DB when previewing
  useEffect(() => {
    if (!previewLocation || previewLocation.lat === 0 || !isPreviewing) return;
    setCampsitesLoading(true);

    supabase.rpc("search_campsites", {
      search_lat: previewLocation.lat,
      search_lng: previewLocation.lon,
      radius_km: 100,
      limit_count: 6,
    }).then(({ data, error }) => {
      if (!error && data) {
        const mapped: CampsiteSuggestion[] = (data as Record<string, unknown>[]).map((r) => ({
          name: (r.name as string) ?? "Unknown",
          lat: (r.lat as number) ?? 0,
          lng: (r.lng as number) ?? 0,
          solar_score: (r.solar_score as number) ?? null,
          legal_status: (r.legal_status as string) ?? null,
          distance_km: (r.distance_km as number) ?? 0,
          is_free: (r.is_free as boolean) ?? false,
          fees_per_night: (r.fees_per_night as number) ?? null,
          booking_url: (r.booking_url as string) ?? null,
          potable_water_available: (r.potable_water_available as boolean) ?? false,
        }));
        setCampsites(mapped.sort((a, b) => (b.solar_score ?? 0) - (a.solar_score ?? 0)));
      }
      setCampsitesLoading(false);
    }).catch(() => setCampsitesLoading(false));
  }, [previewLocation, isPreviewing]);

  // Generate suggestions based on system data
  const suggestions = useMemo<Suggestion[]>(() => {
    if (!selectedSystem || !isPreviewing || coveragePercent >= 100) return [];
    const items: Suggestion[] = [];

    // A. Portables
    const ai = (selectedSystem as Record<string, unknown>).atomicInventory as Record<string, unknown> | undefined;
    const portables = (ai?.portablePanels ?? []) as Array<Record<string, unknown>>;
    if (portables.length > 0) {
      const portableWattage = portables.reduce((s, p) => s + ((p.watts as number) ?? 0), 0);
      if (portableWattage > 0) {
        // Check if deployed for current season
        const seasonKey = selectedSeason ?? "summer";
        const deployed = portables.some((p) => {
          const deployedSeasons = (p.deployedSeasons ?? []) as string[];
          return deployedSeasons.length === 0 || deployedSeasons.includes(seasonKey);
        });
        const status = deployed ? "currently deployed" : "currently stowed";
        const portableYield = Math.round(portableWattage * 4 * 0.8);
        items.push({
          id: "portable",
          icon: "ri-sun-line",
          title: `Portable panels (${portableWattage}W) — ${status}`,
          description: deployed
            ? `Your portable panels are deployed for ${seasonKey}, adding ~${portableYield}Wh/day at this location.`
            : `Deploy your ${portableWattage}W portable panels to add ~${portableYield}Wh/day. Currently stowed for ${seasonKey}.`,
          impact: portableYield * tripDays >= dailyLoadWh * 0.5 ? "high" : "medium",
          source: "portable",
        });
      }
    }

    // B. DC-DC Charger
    const dcdc = selectedSystem.existingComponents?.dcdc;
    if (dcdc) {
      const dcdcA = dcdc.outputA ?? 30;
      const dcdcWhPerHour = dcdcA * (selectedSystem.voltage ?? 12);
      items.push({
        id: "dcdc",
        icon: "ri-car-line",
        title: `DC-DC charger (${dcdcA}A)`,
        description: `Your ${dcdcA}A DC-DC charger adds ~${dcdcWhPerHour}Wh for every hour of driving. 2h of driving per day would give you +${dcdcWhPerHour * 2}Wh.`,
        impact: dcdcWhPerHour * 2 >= dailyLoadWh * 0.3 ? "high" : "medium",
        source: "dcdc",
      });
    }

    // C. Shore power / AC charging
    const hasShoreCharger = ai?.acChargers && (ai.acChargers as Array<unknown>).length > 0;
    const hasInverterCharger = ai?.inverterChargers && (ai.inverterChargers as Array<unknown>).length > 0;
    if (hasShoreCharger || hasInverterCharger) {
      items.push({
        id: "shore",
        icon: "ri-plug-2-line",
        title: "Shore power charging available",
        description: "Your rig has shore power charging capability. Look for powered campsites below to top up your battery overnight.",
        impact: "high",
        source: "shore",
      });
    }

    // D. Load shedding — location + season specific
    const loadProfiles = loadAllLoadProfiles();
    const lp = loadProfiles.find((p) => p.setupId === selectedSystem.id) ?? loadProfiles[0];
    if (lp) {
      const allLoads = [...(lp.dcLoads ?? []), ...(lp.acLoads ?? [])];
      const enabledLoads = allLoads.filter((l) => l.enabled);

      // Find seasonal loads that are active but might not be needed at the preview location
      if (selectedSeason) {
        // If previewing a warmer location in autumn/winter, suggest dropping heating
        const isWinterSeason = selectedSeason === "winter" || selectedSeason === "autumn";
        const heatingLoads = enabledLoads.filter((l) => {
          const label = l.label.toLowerCase();
          return l.loadClass === "seasonal"
            && (label.includes("heater") || label.includes("blanket") || label.includes("heating"));
        });

        if (heatingLoads.length > 0 && isWinterSeason) {
          const totalHeatingWh = heatingLoads.reduce((s, l) => {
            const w = l.loadCycle != null ? (l.watts * l.loadCycle) : l.watts;
            return s + w * l.hoursPerDay * l.qty;
          }, 0);
          if (totalHeatingWh > 0) {
            const loadNames = heatingLoads.map((l) => l.label).join(", ");
            items.push({
              id: "shed-heating",
              icon: "ri-fire-line",
              title: `Drop heating loads at this destination`,
              description: `You have ${loadNames} in your ${selectedSeason} loads (${Math.round(totalHeatingWh)}Wh/day). If the destination is warmer, you may not need these — saving ~${Math.round(totalHeatingWh)}Wh/day.`,
              impact: totalHeatingWh > dailyLoadWh * 0.2 ? "high" : "medium",
              source: "load_shedding",
            });
          }
        }

        // If previewing a colder location in summer, suggest adding heating loads
        const isSummerSeason = selectedSeason === "summer" || selectedSeason === "spring";
        const coolingLoads = enabledLoads.filter((l) => {
          const label = l.label.toLowerCase();
          return l.loadClass === "seasonal"
            && (label.includes("air") || label.includes("fan") || label.includes("cool"));
        });

        if (coolingLoads.length > 0 && isSummerSeason) {
          const totalCoolingWh = coolingLoads.reduce((s, l) => {
            const w = l.loadCycle != null ? (l.watts * l.loadCycle) : l.watts;
            return s + w * l.hoursPerDay * l.qty;
          }, 0);
          if (totalCoolingWh > 0) {
            const loadNames = coolingLoads.map((l) => l.label).join(", ");
            items.push({
              id: "shed-cooling",
              icon: "ri-temp-cold-line",
              title: `Reduce cooling loads if destination is mild`,
              description: `You have ${loadNames} in your ${selectedSeason} loads (${Math.round(totalCoolingWh)}Wh/day). If the destination is cooler, you could cut these — saving ~${Math.round(totalCoolingWh)}Wh/day.`,
              impact: totalCoolingWh > dailyLoadWh * 0.15 ? "high" : "medium",
              source: "load_shedding",
            });
          }
        }
      }

      // Rank all loads by energy contribution and suggest shedding low-priority ones
      if (coveragePercent < 80) {
        const flexibleLoads = enabledLoads.filter((l) => l.priority !== "critical");
        const ranked = flexibleLoads
          .map((l) => {
            const w = l.loadCycle != null ? (l.watts * l.loadCycle) : l.watts;
            const dailyWh = w * l.hoursPerDay * l.qty;
            return { load: l, dailyWh };
          })
          .sort((a, b) => b.dailyWh - a.dailyWh)
          .slice(0, 3);

        if (ranked.length > 0) {
          const top = ranked[0];
          const deficit = dailyLoadWh - dailyYieldWh;
          items.push({
            id: "shed-flexible",
            icon: "ri-scales-line",
            title: `Reduce "${top.load.label}" to close the gap`,
            description: `Your biggest flexible load is ${top.load.label} at ~${Math.round(top.dailyWh)}Wh/day. The deficit is ~${Math.round(deficit)}Wh/day — cutting its usage by half would close the gap by ${Math.round(top.dailyWh / 2)}Wh.`,
            impact: top.dailyWh > deficit * 0.5 ? "high" : "medium",
            source: "load_shedding",
          });
        }
      }
    }

    return items;
  }, [selectedSystem, isPreviewing, coveragePercent, selectedSeason, dailyLoadWh, dailyYieldWh, tripDays]);

  if (!isPreviewing || !previewLocation) return null;

  // If coverage is 100%+, show success instead of suggestions
  if (coveragePercent >= 100 && suggestions.length === 0) {
    return (
      <div className="rounded-2xl overflow-hidden" style={{ background: "var(--color-surface)", border: "1px solid var(--color-surface-border)" }}>
        <div className="px-5 py-4 border-b" style={{ borderColor: "var(--color-surface-border)", background: "var(--color-surface-subtle)" }}>
          <p className="text-sm font-black" style={{ color: "var(--color-ink)" }}><i className="ri-checkbox-circle-fill mr-1.5" style={{ color: "var(--color-success)" }} />This trip works!</p>
        </div>
      </div>
    );
  }

  const impactConfig = {
    high: { color: "var(--color-success)", bg: "rgba(34,197,94,0.06)", label: "Big impact" },
    medium: { color: "var(--color-warning)", bg: "rgba(249,115,22,0.06)", label: "Moderate" },
    low: { color: "var(--color-ink-faint)", bg: "var(--color-surface-subtle)", label: "Small" },
  };

  const legalConfig: Record<string, { label: string; color: string }> = {
    legal: { label: "Legal", color: "var(--color-success)" },
    grey: { label: "Grey area", color: "#fbbf24" },
    stealth: { label: "Stealth", color: "#94a3b8" },
  };

  function solarColor(score: number): string {
    if (score >= 8) return "var(--color-success)";
    if (score >= 6) return "#fbbf24";
    return "var(--color-warning)";
  }

  return (
    <div className="rounded-2xl overflow-hidden" style={{ background: "var(--color-surface)", border: "1px solid var(--color-surface-border)" }}>
      <div className="px-5 py-4 border-b flex items-center gap-2.5" style={{ borderColor: "var(--color-surface-border)", background: "var(--color-surface-subtle)" }}>
        <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: "rgba(56,189,248,0.1)", border: "1px solid rgba(56,189,248,0.2)" }}>
          <i className="ri-lightbulb-line text-sm" style={{ color: "#38bdf8" }} />
        </div>
        <div>
          <p className="text-sm font-black" style={{ color: "var(--color-ink)" }}>How to make this trip work</p>
          <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
            {coveragePercent}% coverage — {Math.round(dailyLoadWh - dailyYieldWh)}Wh/day deficit
          </p>
        </div>
      </div>

      <div className="p-5 flex flex-col gap-4">
        {/* Suggestions */}
        {suggestions.length > 0 && (
          <div className="flex flex-col gap-2.5">
            {suggestions.map((s) => {
              const cfg = impactConfig[s.impact];
              return (
                <div key={s.id} className="flex items-start gap-3 p-3 rounded-xl" style={{ background: cfg.bg, border: "1px solid var(--color-surface-border)" }}>
                  <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5" style={{ background: `${cfg.color}15` }}>
                    <i className={`${s.icon} text-sm`} style={{ color: cfg.color }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{s.title}</p>
                      <span className="text-[8px] font-black px-1.5 py-0.5 rounded-full" style={{ background: cfg.bg, color: cfg.color }}>
                        {cfg.label}
                      </span>
                    </div>
                    <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{s.description}</p>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Campsite recommendations */}
        <div className="border-t pt-4" style={{ borderColor: "var(--color-surface-border)" }}>
          <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: "var(--color-ink-faint)" }}>
            <i className="ri-tent-line mr-1" style={{ color: "var(--color-success)" }} />
            Campsites near {previewLocation.name.split(",")[0]}
          </p>

          {campsitesLoading ? (
            <div className="flex flex-col gap-2">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-14 rounded-xl animate-pulse" style={{ background: "var(--color-surface-muted)" }} />
              ))}
            </div>
          ) : campsites.length > 0 ? (
            <div className="flex flex-col gap-2">
              {campsites.slice(0, 6).map((site) => {
                const legal = site.legal_status && legalConfig[site.legal_status] ? legalConfig[site.legal_status] : legalConfig.grey;
                const score = site.solar_score ?? 5;
                return (
                  <div key={site.name} className="flex items-center gap-3 p-3 rounded-xl" style={{ background: "var(--color-surface-subtle)", border: "1px solid var(--color-surface-border)" }}>
                    <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: `${solarColor(score)}12` }}>
                      <i className="ri-sun-line text-sm" style={{ color: solarColor(score) }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold truncate" style={{ color: "var(--color-ink)" }}>{site.name}</p>
                      <div className="flex items-center gap-2 flex-wrap mt-0.5">
                        <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
                          {Math.round(site.distance_km)}km away
                        </span>
                        {site.solar_score && (
                          <span className="text-[9px] font-semibold" style={{ color: solarColor(score) }}>
                            Solar: {score}/10
                          </span>
                        )}
                        {site.legal_status && (
                          <span className="text-[8px] font-black px-1.5 py-0.5 rounded-full" style={{ color: legal.color, background: `${legal.color}12` }}>
                            {legal.label}
                          </span>
                        )}
                        {site.potable_water_available && (
                          <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "rgba(56,189,248,0.1)", color: "#38bdf8" }}>
                            <i className="ri-drop-line mr-0.5" />Water
                          </span>
                        )}
                        {site.is_free ? (
                          <span className="text-[8px] font-black px-1.5 py-0.5 rounded-full" style={{ background: "rgba(34,197,94,0.08)", color: "var(--color-success)" }}>
                            Free
                          </span>
                        ) : site.fees_per_night ? (
                          <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "var(--color-surface-alt)", color: "var(--color-ink-faint)" }}>
                            ${site.fees_per_night}/night
                          </span>
                        ) : null}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 flex-shrink-0">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <i
                          key={i}
                          className={i < Math.round(score / 2) ? "ri-star-fill" : "ri-star-line"}
                          style={{ color: i < Math.round(score / 2) ? "#fbbf24" : "var(--color-surface-muted)", fontSize: 9 }}
                        />
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-[10px] text-center py-4" style={{ color: "var(--color-ink-faint)" }}>
              No campsites found nearby. Try a broader search on Google Maps.
            </p>
          )}

          {previewLocation.lat !== 0 && previewLocation.lon !== 0 && (
            <a
              href={`https://www.google.com/maps/search/campsite+free+camping+@${previewLocation.lat},${previewLocation.lon},12z`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 font-bold px-4 py-2.5 rounded-xl transition-all cursor-pointer text-xs whitespace-nowrap mt-3"
              style={{ background: "var(--color-surface-subtle)", color: "var(--color-ink-muted)", border: "1px solid var(--color-surface-border)" }}
            >
              <i className="ri-map-pin-line" />
              Find more on Google Maps
            </a>
          )}
        </div>
      </div>
    </div>
  );
}