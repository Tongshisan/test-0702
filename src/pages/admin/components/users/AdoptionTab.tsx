/**
 * AdoptionTab — feature adoption breakdown for a single user
 * Shows which features they've used, first/last used, and adoption score
 */
import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { PaletteProps } from "./types";

interface FeatureUsage {
  key: string;
  label: string;
  icon: string;
  color: string;
  category: string;
  firstUsed: string | null;
  lastUsed: string | null;
  useCount: number;
  used: boolean;
}

// All trackable features — keys must match usage_events.event_type or feature_key values
const FEATURE_DEFINITIONS: Omit<FeatureUsage, "firstUsed" | "lastUsed" | "useCount" | "used">[] = [
  // Core tools
  { key: "watt_architect",      label: "Load Planner",       icon: "ri-plug-2-line",          color: "#16a34a", category: "Core Tools" },
  { key: "solar_forecast",      label: "Solar Forecast",       icon: "ri-sun-line",             color: "#f59e0b", category: "Core Tools" },
  { key: "component_wizard",    label: "Component Wizard",     icon: "ri-cpu-line",             color: "#0ea5e9", category: "Core Tools" },
  { key: "system_health",       label: "System Health Score",  icon: "ri-heart-pulse-line",     color: "#dc2626", category: "Core Tools" },
  { key: "price_tracker",       label: "Price Tracker",        icon: "ri-price-tag-3-line",     color: "#d97706", category: "Core Tools" },
  // Rig & Build
  { key: "rig_created",         label: "Created a Rig",        icon: "ri-car-line",             color: "#16a34a", category: "Rig & Build" },
  { key: "wire_diagram",        label: "Wire Diagram",         icon: "ri-git-branch-line",      color: "#7c3aed", category: "Rig & Build" },
  { key: "pdf_export",          label: "PDF Export",           icon: "ri-file-pdf-line",        color: "#dc2626", category: "Rig & Build" },
  { key: "rig_journal",       label: "Rig Journal",        icon: "ri-book-2-line",          color: "#16a34a", category: "Rig & Build" },
  { key: "component_list",      label: "Component List",       icon: "ri-list-check-2",         color: "#0ea5e9", category: "Rig & Build" },
  // Community
  { key: "community_question",  label: "Asked a Question",     icon: "ri-question-answer-line", color: "#f97316", category: "Community" },
  { key: "community_answer",    label: "Answered a Question",  icon: "ri-chat-check-line",      color: "#16a34a", category: "Community" },
  { key: "community_upvote",    label: "Upvoted Content",      icon: "ri-thumb-up-line",        color: "#0ea5e9", category: "Community" },
  { key: "public_rig",          label: "Published a Rig",      icon: "ri-share-line",           color: "#7c3aed", category: "Community" },
  // AI & Smart
  { key: "watt_ai",             label: "Watt AI Chat",         icon: "ri-robot-line",           color: "#f59e0b", category: "AI & Smart" },
  { key: "ask_my_system",       label: "Ask My System",        icon: "ri-brain-line",           color: "#0ea5e9", category: "AI & Smart" },
  { key: "morning_briefing",    label: "Morning Briefing",     icon: "ri-sun-foggy-line",       color: "#f97316", category: "AI & Smart" },
  { key: "fault_diagnosis",     label: "Fault Diagnosis",      icon: "ri-error-warning-line",   color: "#dc2626", category: "AI & Smart" },
  // Travel & Lifestyle
  { key: "trip_planner",        label: "Trip Planner",         icon: "ri-map-2-line",           color: "#16a34a", category: "Travel" },
  { key: "campsite_finder",     label: "Campsite Finder",      icon: "ri-tent-line",            color: "#d97706", category: "Travel" },
  { key: "live_monitoring",     label: "Live Monitoring",      icon: "ri-wifi-line",            color: "#0ea5e9", category: "Travel" },
];

const CATEGORIES = ["Core Tools", "Rig & Build", "Community", "AI & Smart", "Travel"];

interface Props extends PaletteProps {
  userId: string;
}

export default function AdoptionTab({ userId, accent, border, text, textMuted, textFaint, cardBg }: Props) {
  const [features, setFeatures] = useState<FeatureUsage[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState<string>("All");

  useEffect(() => {
    const load = async () => {
      setLoading(true);

      // Pull all usage_events for this user
      const { data: events } = await supabase
        .from("usage_events")
        .select("event_type, feature_key, created_at")
        .eq("user_id", userId)
        .order("created_at", { ascending: true });

      // Also check specific tables for things not in usage_events
      const [rigsRes, journalRes, questionsRes, answersRes, tripsRes] = await Promise.all([
        supabase.from("saved_rigs").select("id, created_at").eq("user_id", userId).limit(1),
        supabase.from("build_journal_entries").select("id, created_at").eq("user_id", userId).limit(1),
        supabase.from("community_questions").select("id, created_at").eq("user_id", userId).limit(1),
        supabase.from("community_answers").select("id, created_at").eq("user_id", userId).limit(1),
        supabase.from("trips").select("id, created_at").eq("user_id", userId).limit(1),
      ]);

      // Build a map: feature_key → { count, first, last }
      const usageMap = new Map<string, { count: number; first: string; last: string }>();

      (events ?? []).forEach((e) => {
        const key = (e.feature_key as string | null) ?? (e.event_type as string);
        if (!key) return;
        const existing = usageMap.get(key);
        if (!existing) {
          usageMap.set(key, { count: 1, first: e.created_at as string, last: e.created_at as string });
        } else {
          existing.count++;
          if (e.created_at < existing.first) existing.first = e.created_at as string;
          if (e.created_at > existing.last) existing.last = e.created_at as string;
        }
      });

      // Inject table-based signals
      const injectTableSignal = (key: string, rows: { id: string; created_at: string }[]) => {
        if (rows.length > 0) {
          const existing = usageMap.get(key);
          if (!existing) {
            usageMap.set(key, { count: rows.length, first: rows[0].created_at, last: rows[rows.length - 1].created_at });
          }
        }
      };

      injectTableSignal("rig_created", (rigsRes.data ?? []) as { id: string; created_at: string }[]);
      injectTableSignal("build_journal", (journalRes.data ?? []) as { id: string; created_at: string }[]);
      injectTableSignal("community_question", (questionsRes.data ?? []) as { id: string; created_at: string }[]);
      injectTableSignal("community_answer", (answersRes.data ?? []) as { id: string; created_at: string }[]);
      injectTableSignal("trip_planner", (tripsRes.data ?? []) as { id: string; created_at: string }[]);

      const result: FeatureUsage[] = FEATURE_DEFINITIONS.map((f) => {
        const usage = usageMap.get(f.key);
        return {
          ...f,
          used: !!usage,
          useCount: usage?.count ?? 0,
          firstUsed: usage?.first ?? null,
          lastUsed: usage?.last ?? null,
        };
      });

      setFeatures(result);
      setLoading(false);
    };

    load();
  }, [userId]);

  const usedCount = features.filter((f) => f.used).length;
  const totalCount = features.length;
  const adoptionPct = totalCount > 0 ? Math.round((usedCount / totalCount) * 100) : 0;

  const adoptionColor = adoptionPct >= 60 ? "var(--color-success)" : adoptionPct >= 30 ? "var(--color-warning)" : "var(--color-danger)";
  const adoptionLabel = adoptionPct >= 60 ? "High Adoption" : adoptionPct >= 30 ? "Moderate" : "Low Adoption";

  const filtered = activeCategory === "All"
    ? features
    : features.filter((f) => f.category === activeCategory);

  const formatDate = (d: string | null) => {
    if (!d) return "—";
    const diff = Date.now() - new Date(d).getTime();
    const days = Math.floor(diff / 86400000);
    if (days === 0) return "Today";
    if (days === 1) return "Yesterday";
    if (days < 7) return `${days}d ago`;
    if (days < 30) return `${Math.floor(days / 7)}w ago`;
    return new Date(d).toLocaleDateString("en-AU", { day: "numeric", month: "short" });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <div className="w-5 h-5 border-2 rounded-full animate-spin" style={{ borderColor: `${accent}30`, borderTopColor: accent }} />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">

      {/* Adoption score header */}
      <div className="rounded-xl p-4" style={{ background: `${adoptionColor}06`, border: `1px solid ${adoptionColor}20` }}>
        <div className="flex items-center justify-between mb-2">
          <div>
            <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: `${adoptionColor}90` }}>Feature Adoption</p>
            <div className="flex items-baseline gap-1.5 mt-0.5">
              <span className="text-2xl font-black" style={{ color: adoptionColor }}>{usedCount}</span>
              <span className="text-sm font-semibold" style={{ color: `${adoptionColor}70` }}>/ {totalCount} features</span>
            </div>
          </div>
          <div className="text-right">
            <span className="text-2xl font-black" style={{ color: adoptionColor }}>{adoptionPct}%</span>
            <p className="text-[10px] font-bold mt-0.5" style={{ color: `${adoptionColor}80` }}>{adoptionLabel}</p>
          </div>
        </div>
        {/* Progress bar */}
        <div className="h-2 rounded-full overflow-hidden" style={{ background: `${adoptionColor}15` }}>
          <div className="h-full rounded-full transition-all duration-500" style={{ width: `${adoptionPct}%`, background: adoptionColor }} />
        </div>
        {/* Category mini bars */}
        <div className="grid grid-cols-5 gap-1.5 mt-3">
          {CATEGORIES.map((cat) => {
            const catFeatures = features.filter((f) => f.category === cat);
            const catUsed = catFeatures.filter((f) => f.used).length;
            const catPct = catFeatures.length > 0 ? Math.round((catUsed / catFeatures.length) * 100) : 0;
            const catColor = catPct >= 60 ? "var(--color-success)" : catPct >= 30 ? "var(--color-warning)" : "var(--color-danger)";
            return (
              <div key={cat} className="flex flex-col gap-1">
                <div className="h-1 rounded-full overflow-hidden" style={{ background: `${catColor}15` }}>
                  <div className="h-full rounded-full" style={{ width: `${catPct}%`, background: catColor }} />
                </div>
                <p className="text-[8px] font-semibold truncate" style={{ color: textFaint }}>{cat.split(" ")[0]}</p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Category filter */}
      <div className="flex gap-1 flex-wrap">
        {["All", ...CATEGORIES].map((cat) => {
          const catFeatures = cat === "All" ? features : features.filter((f) => f.category === cat);
          const catUsed = catFeatures.filter((f) => f.used).length;
          return (
            <button key={cat} onClick={() => setActiveCategory(cat)}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-bold border transition-all cursor-pointer whitespace-nowrap"
              style={activeCategory === cat
                ? { background: `${accent}12`, color: accent, border: `1px solid ${accent}30` }
                : { border: `1px solid ${border}`, color: textMuted }}>
              {cat}
              <span className="text-[9px] px-1 py-0.5 rounded-full"
                style={{ background: activeCategory === cat ? `${accent}15` : "color-mix(in srgb, #000 5%, transparent)", color: activeCategory === cat ? accent : textFaint }}>
                {catUsed}/{catFeatures.length}
              </span>
            </button>
          );
        })}
      </div>

      {/* Feature list */}
      <div className="flex flex-col gap-1.5">
        {filtered.map((f) => (
          <div key={f.key}
            className="flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all"
            style={{
              background: f.used ? `${f.color}05` : "color-mix(in srgb, #000 1%, transparent)",
              border: `1px solid ${f.used ? `${f.color}20` : border}`,
              opacity: f.used ? 1 : 0.6,
            }}>
            {/* Icon */}
            <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0"
              style={{ background: f.used ? `${f.color}12` : "color-mix(in srgb, #000 4%, transparent)" }}>
              <i className={`${f.icon} text-xs`} style={{ color: f.used ? f.color : textFaint }} />
            </div>

            {/* Label + dates */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <p className="text-xs font-semibold" style={{ color: f.used ? text : textFaint }}>{f.label}</p>
                {f.used && f.useCount > 1 && (
                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full"
                    style={{ background: `${f.color}12`, color: f.color }}>
                    ×{f.useCount}
                  </span>
                )}
              </div>
              {f.used ? (
                <p className="text-[9px] mt-0.5" style={{ color: textFaint }}>
                  First: {formatDate(f.firstUsed)} · Last: {formatDate(f.lastUsed)}
                </p>
              ) : (
                <p className="text-[9px] mt-0.5" style={{ color: textFaint }}>Never used</p>
              )}
            </div>

            {/* Status dot */}
            <div className="flex-shrink-0">
              {f.used ? (
                <div className="w-5 h-5 flex items-center justify-center rounded-full" style={{ background: `${f.color}15` }}>
                  <i className="ri-checkbox-circle-fill text-xs" style={{ color: f.color }} />
                </div>
              ) : (
                <div className="w-5 h-5 flex items-center justify-center rounded-full" style={{ background: "color-mix(in srgb, #000 4%, transparent)" }}>
                  <i className="ri-circle-line text-xs" style={{ color: textFaint }} />
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Upgrade nudge opportunities */}
      {features.filter((f) => !f.used && ["pdf_export", "wire_diagram", "live_monitoring", "morning_briefing", "ask_my_system"].includes(f.key)).length > 0 && (
        <div className="rounded-xl p-3" style={{ background: "rgba(234,179,8,0.05)", border: "1px solid rgba(234,179,8,0.2)" }}>
          <p className="text-[10px] font-black uppercase tracking-widest mb-2" style={{ color: "#d97706" }}>
            Upgrade Nudge Opportunities
          </p>
          <div className="flex flex-col gap-1.5">
            {features
              .filter((f) => !f.used && ["pdf_export", "wire_diagram", "live_monitoring", "morning_briefing", "ask_my_system"].includes(f.key))
              .map((f) => (
                <div key={f.key} className="flex items-center gap-2">
                  <i className={`${f.icon} text-[10px]`} style={{ color: "#d97706" }} />
                  <span className="text-[10px]" style={{ color: textMuted }}>{f.label} — never tried</span>
                </div>
              ))}
          </div>
          <p className="text-[9px] mt-2" style={{ color: textFaint }}>
            These are paid-tier features this user hasn&apos;t discovered yet — good in-app nudge targets.
          </p>
        </div>
      )}
    </div>
  );
}
