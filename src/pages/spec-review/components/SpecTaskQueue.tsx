import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";

interface Product {
  id: string;
  brand: string;
  model_name: string;
  category: string;
  image_url: string | null;
  manual_url: string | null;
}

interface SpecTask {
  id: string;
  product_id: string;
  field_name: string;
  field_label: string;
  current_value: string | null;
  status: string;
  claimed_by: string | null;
  review_count: number;
  last_reviewed_at: string | null;
  product?: Product;
}

const FIELD_DESCRIPTIONS: Record<string, string> = {
  capacity_ah: "Battery capacity in amp-hours (Ah). Check the spec sheet or product page.",
  voltage_v: "Nominal voltage (e.g. 12V, 24V, 48V). Usually prominently displayed.",
  weight_kg: "Weight in kilograms. Check the shipping/physical specs section.",
  watt_peak_wp: "Peak watt output for solar panels (Wp). Should match the panel model number.",
  continuous_watts: "Continuous power output in watts. Not peak/surge.",
  max_charge_current_a: "Maximum charging current in amps.",
  mppt_charge_current_a: "MPPT charger output current in amps.",
  dimensions_mm: "Physical dimensions: Length x Width x Height in mm.",
  warranty_years: "Warranty period in years.",
  cycle_life: "Rated cycle life (e.g. 3000 cycles, 5000 cycles).",
  efficiency_percent: "Conversion efficiency percentage.",
  chemistry: "Battery chemistry: LiFePO4, AGM, Gel, etc.",
  panel_type: "Panel type: Mono, Poly, Flexible, etc.",
};

interface Props {
  accent: string; border: string; text: string; textMuted: string; textFaint: string; cardBg: string; sidebarBg: string; staleness?: boolean; filterMine?: boolean;
}

export default function SpecTaskQueue({ accent, border, text, textMuted, textFaint, cardBg, sidebarBg, staleness = false, filterMine = false }: Props) {
  const { user, profile } = useAuth();
  const { showToast } = useToast();
  const [tasks, setTasks] = useState<SpecTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTask, setActiveTask] = useState<SpecTask | null>(null);
  const [correctedValue, setCorrectedValue] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [reviewerNote, setReviewerNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [filterCategory, setFilterCategory] = useState("all");
  const [categories, setCategories] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [sortMode, setSortMode] = useState<"least_reviewed" | "brand_az" | "most_reviewed">("least_reviewed");

  const load = useCallback(async () => {
    setLoading(true);
    let query;

    if (filterMine && user) {
      // My Active Tasks — show tasks claimed by current user
      query = supabase
        .from("product_spec_reviews")
        .select("*, product:products(id, brand, model_name, category, image_url, manual_url)")
        .eq("status", "pending")
        .eq("claimed_by", user.id)
        .order("claimed_at", { ascending: false })
        .limit(50);
    } else if (staleness) {
      const cutoff = new Date();
      cutoff.setMonth(cutoff.getMonth() - 12);
      query = supabase
        .from("product_spec_reviews")
        .select("*, product:products(id, brand, model_name, category, image_url, manual_url)")
        .eq("status", "confirmed")
        .lt("last_reviewed_at", cutoff.toISOString())
        .order("last_reviewed_at")
        .limit(50);
    } else {
      query = supabase
        .from("product_spec_reviews")
        .select("*, product:products(id, brand, model_name, category, image_url, manual_url)")
        .eq("status", "pending")
        .is("claimed_by", null)
        .order("review_count")
        .order("created_at")
        .limit(50);
    }

    const { data } = await query;
    const typed = (data ?? []) as SpecTask[];
    setTasks(typed);
    const cats = [...new Set(typed.map((t) => t.product?.category ?? "unknown"))].filter(Boolean);
    setCategories(cats);
    setLoading(false);
  }, [staleness, filterMine, user]);

  useEffect(() => { load(); }, [load]);

  const claimTask = async (task: SpecTask) => {
    if (!user) return;
    const { error } = await supabase.from("product_spec_reviews").update({
      claimed_by: user.id, claimed_at: new Date().toISOString(), status: "pending",
    }).eq("id", task.id).is("claimed_by", null);
    if (!error) {
      setActiveTask({ ...task, claimed_by: user.id });
      setCorrectedValue(task.current_value ?? "");
      setSourceUrl("");
      setReviewerNote("");
      showToast("Task claimed — verify and submit your finding", "success");
      load();
    }
  };

  const submitReview = async (verdict: "confirmed" | "corrected" | "disputed" | "skipped") => {
    if (!activeTask || !user) return;
    if ((verdict === "confirmed" || verdict === "corrected") && !sourceUrl.trim()) {
      showToast("Please provide a source URL", "error"); return;
    }
    setSubmitting(true);

    const updates: Record<string, unknown> = {
      status: verdict === "corrected" ? "pending" : verdict, // corrections stay pending until 2nd reviewer
      reviewer_id: user.id,
      reviewed_at: new Date().toISOString(),
      reviewer_note: reviewerNote || null,
      source_url: sourceUrl || null,
      review_count: (activeTask.review_count ?? 0) + 1,
      last_reviewed_at: new Date().toISOString(),
      claimed_by: null,
      updated_at: new Date().toISOString(),
    };
    if (verdict === "corrected") updates.corrected_value = correctedValue;

    await supabase.from("product_spec_reviews").update(updates).eq("id", activeTask.id);

    // If correction: route through 2-reviewer consensus queue
    if (verdict === "corrected" && correctedValue.trim()) {
      // Check if there's already a pending correction for this field
      const { data: existing } = await supabase
        .from("spec_pending_corrections")
        .select("id")
        .eq("product_id", activeTask.product_id)
        .eq("field_name", activeTask.field_name)
        .eq("status", "awaiting_second")
        .maybeSingle();

      if (!existing) {
        await supabase.from("spec_pending_corrections").insert({
          product_id: activeTask.product_id,
          field_name: activeTask.field_name,
          field_label: activeTask.field_label,
          old_value: activeTask.current_value,
          proposed_value: correctedValue.trim(),
          first_reviewer_id: user.id,
          first_reviewer_name: profile?.display_name ?? user.email?.split("@")[0],
          first_source_url: sourceUrl,
          first_reviewer_note: reviewerNote || null,
          status: "awaiting_second",
        });
      }

      // Audit log
      await supabase.from("spec_review_audit").insert({
        product_id: activeTask.product_id,
        field_name: activeTask.field_name,
        field_label: activeTask.field_label,
        old_value: activeTask.current_value,
        new_value: correctedValue.trim(),
        action: "corrected",
        reviewer_id: user.id,
        reviewer_name: profile?.display_name ?? user.email?.split("@")[0],
        source_url: sourceUrl,
        reviewer_note: reviewerNote || null,
        consensus_count: 1,
      });

      showToast("Correction submitted — awaiting a 2nd reviewer to confirm before applying to product", "success");
    } else {
      // Update confidence score for confirms/disputes
      const confirmed = verdict === "confirmed" ? 1 : 0;
      const disputed = verdict === "disputed" ? 1 : 0;
      const { data: existingScore } = await supabase.from("spec_confidence_scores")
        .select("*").eq("product_id", activeTask.product_id).eq("field_name", activeTask.field_name).maybeSingle();
      
      const newConfirmed = (existingScore?.confirmed_count ?? 0) + confirmed;
      const newDisputed = (existingScore?.disputed_count ?? 0) + disputed;
      const total = newConfirmed + newDisputed;
      const confidence = total > 0 ? Math.round((newConfirmed / total) * 100) : 50;

      await supabase.from("spec_confidence_scores").upsert({
        product_id: activeTask.product_id,
        field_name: activeTask.field_name,
        confidence,
        confirmed_count: newConfirmed,
        disputed_count: newDisputed,
        last_reviewed_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }, { onConflict: "product_id,field_name" });

      // Audit log
      await supabase.from("spec_review_audit").insert({
        product_id: activeTask.product_id,
        field_name: activeTask.field_name,
        field_label: activeTask.field_label,
        old_value: activeTask.current_value,
        new_value: activeTask.current_value,
        action: verdict,
        reviewer_id: user.id,
        reviewer_name: profile?.display_name ?? user.email?.split("@")[0],
        source_url: sourceUrl,
        reviewer_note: reviewerNote || null,
        consensus_count: 1,
      });

      showToast(`Spec ${verdict === "confirmed" ? "confirmed ✓" : verdict === "disputed" ? "disputed — escalate if needed" : "skipped"}`, "success");
    }

    setActiveTask(null);
    load();
    setSubmitting(false);
  };

  const escalateToFC = async (task: SpecTask) => {
    // Create a fact check for a fact checker to review the disputed spec
    await supabase.from("fact_checks").insert({
      page: `product/${task.product_id}`,
      page_label: `${task.product?.brand ?? ""} ${task.product?.model_name ?? ""}`,
      section_label: task.field_label,
      flagged_text: `Spec value for ${task.field_label}: "${task.current_value ?? "missing"}"`,
      suggested_correction: task.corrected_value ? `Should be: ${task.corrected_value}` : "Spec may be incorrect — escalated by spec reviewer for expert verification",
      severity: "factual",
      status: "pending",
      source_url: task.product?.manual_url ?? null,
      reviewer_notes: `Escalated from Spec Review by ${user?.email ?? "reviewer"}. Product: ${task.product?.brand} ${task.product?.model_name}`,
      created_at: new Date().toISOString(),
    });
    showToast("Escalated to Fact Checkers for expert review", "success");
  };

  // Filter + sort
  const filtered = tasks
    .filter((t) => {
      const matchesCat = filterCategory === "all" || t.product?.category === filterCategory;
      const matchesSearch = !search.trim() || (
        (t.product?.brand ?? "").toLowerCase().includes(search.toLowerCase()) ||
        (t.product?.model_name ?? "").toLowerCase().includes(search.toLowerCase()) ||
        t.field_label.toLowerCase().includes(search.toLowerCase())
      );
      return matchesCat && matchesSearch;
    })
    .sort((a, b) => {
      if (sortMode === "brand_az") return (a.product?.brand ?? "").localeCompare(b.product?.brand ?? "");
      if (sortMode === "most_reviewed") return (b.review_count ?? 0) - (a.review_count ?? 0);
      return (a.review_count ?? 0) - (b.review_count ?? 0); // least_reviewed
    });

  return (
    <div className="flex flex-col gap-5">
      {/* Active task panel */}
      {activeTask && (
        <div className="rounded-2xl overflow-hidden" style={{ border: `2px solid ${accent}`, background: cardBg }}>
          <div className="px-5 py-4 flex items-center justify-between" style={{ background: `${accent}08`, borderBottom: `1px solid ${accent}20` }}>
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: `${accent}15` }}>
                <i className="ri-clipboard-line text-sm" style={{ color: accent }} />
              </div>
              <div>
                <p className="text-sm font-bold" style={{ color: text }}>Active Task — {activeTask.product?.brand} {activeTask.product?.model_name}</p>
                <p className="text-xs" style={{ color: textMuted }}>Verify: <strong>{activeTask.field_label}</strong></p>
              </div>
            </div>
            <button onClick={() => setActiveTask(null)} className="text-xs cursor-pointer" style={{ color: textFaint }}>
              <i className="ri-close-line text-sm" />
            </button>
          </div>
          <div className="p-5 flex flex-col gap-4">
            <div className="rounded-xl p-3" style={{ background: sidebarBg, border: `1px solid ${border}` }}>
              <p className="text-[10px] uppercase tracking-wide mb-1 font-bold" style={{ color: textFaint }}>What to check</p>
              <p className="text-xs" style={{ color: textMuted }}>{FIELD_DESCRIPTIONS[activeTask.field_name] ?? `Verify the ${activeTask.field_label} value is correct.`}</p>
              {activeTask.product?.manual_url && (
                <a href={activeTask.product.manual_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 mt-2 text-xs font-semibold cursor-pointer" style={{ color: accent }}>
                  <i className="ri-external-link-line text-xs" />Open product manual/datasheet
                </a>
              )}
            </div>

            <div>
              <p className="text-xs font-bold mb-1" style={{ color: text }}>Current value in our database</p>
              <div className="rounded-xl p-3 flex items-center gap-3" style={{ background: sidebarBg, border: `1px solid ${border}` }}>
                <i className="ri-database-2-line text-sm" style={{ color: textFaint }} />
                <span className="text-sm font-mono font-bold" style={{ color: text }}>{activeTask.current_value ?? <em style={{ color: textFaint }}>empty / missing</em>}</span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-bold block mb-1.5" style={{ color: text }}>Source URL <span className="text-[var(--color-danger)]">*</span></label>
                <input type="url" value={sourceUrl} onChange={(e) => setSourceUrl(e.target.value)}
                  placeholder="https://brand.com/product-specs..."
                  className="w-full rounded-xl px-3 py-2.5 text-xs focus:outline-none"
                  style={{ background: sidebarBg, border: `1px solid ${border}`, color: text }} />
              </div>
              <div>
                <label className="text-xs font-bold block mb-1.5" style={{ color: text }}>Correct value (if different)</label>
                <input type="text" value={correctedValue} onChange={(e) => setCorrectedValue(e.target.value)}
                  placeholder={activeTask.current_value ?? "Enter correct value..."}
                  className="w-full rounded-xl px-3 py-2.5 text-xs focus:outline-none"
                  style={{ background: sidebarBg, border: `1px solid ${border}`, color: text }} />
              </div>
            </div>

            <div>
              <label className="text-xs font-bold block mb-1.5" style={{ color: text }}>Note (optional)</label>
              <input type="text" value={reviewerNote} onChange={(e) => setReviewerNote(e.target.value)}
                placeholder="Any context or caveats..."
                className="w-full rounded-xl px-3 py-2.5 text-xs focus:outline-none"
                style={{ background: sidebarBg, border: `1px solid ${border}`, color: text }} />
            </div>

            <div className="flex flex-wrap gap-2">
              <button onClick={() => submitReview("confirmed")} disabled={submitting}
                className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-40 bg-[color-mix(in_srgb,var(--color-success)_10%,transparent)] border border-[color-mix(in_srgb,var(--color-success)_20%,transparent)] text-[var(--color-success)] whitespace-nowrap">
                <i className="ri-check-line text-xs" />Confirmed — Value is Correct
              </button>
              <button onClick={() => submitReview("corrected")} disabled={submitting || !correctedValue.trim()}
                className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-40 bg-[color-mix(in_srgb,var(--color-warning)_10%,transparent)] border border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)] text-[var(--color-warning)] whitespace-nowrap">
                <i className="ri-pencil-line text-xs" />Correction Needed
              </button>
              <button onClick={() => { escalateToFC(activeTask); setActiveTask(null); }} disabled={submitting}
                className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-40 bg-purple-50 border border-purple-200 text-purple-700 whitespace-nowrap">
                <i className="ri-arrow-up-line text-xs" />Escalate to Fact Checker
              </button>
              <button onClick={() => submitReview("skipped")} disabled={submitting}
                className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-40 whitespace-nowrap"
                style={{ background: sidebarBg, border: `1px solid ${border}`, color: textMuted }}>
                <i className="ri-skip-right-line text-xs" />Skip
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Search + Sort + Category filters */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-xs" style={{ color: textFaint }} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by brand, model, or field..."
              className="w-full pl-8 pr-8 py-2 rounded-xl text-sm focus:outline-none"
              style={{ background: sidebarBg, border: `1px solid ${border}`, color: text }}
            />
            {search && (
              <button onClick={() => setSearch("")} className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer" style={{ color: textFaint }}>
                <i className="ri-close-line text-xs" />
              </button>
            )}
          </div>
          <select
            value={sortMode}
            onChange={(e) => setSortMode(e.target.value as typeof sortMode)}
            className="rounded-xl px-3 py-2 text-sm focus:outline-none cursor-pointer"
            style={{ background: sidebarBg, border: `1px solid ${border}`, color: textMuted }}
          >
            <option value="least_reviewed">Least reviewed first</option>
            <option value="brand_az">Brand A–Z</option>
            <option value="most_reviewed">Most reviewed first</option>
          </select>
        </div>

        {categories.length > 1 && (
          <div className="flex gap-1.5 flex-wrap">
            <button onClick={() => setFilterCategory("all")}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer capitalize whitespace-nowrap"
              style={filterCategory === "all" ? { background: `${accent}15`, border: `1px solid ${accent}30`, color: accent } : { background: sidebarBg, border: `1px solid ${border}`, color: textFaint }}>
              All categories
            </button>
            {categories.map((cat) => (
              <button key={cat} onClick={() => setFilterCategory(cat)}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer capitalize whitespace-nowrap"
                style={filterCategory === cat ? { background: `${accent}15`, border: `1px solid ${accent}30`, color: accent } : { background: sidebarBg, border: `1px solid ${border}`, color: textFaint }}>
                {cat}
              </button>
            ))}
          </div>
        )}
      </div>

      <p className="text-sm" style={{ color: textMuted }}>
        {filtered.length} task{filtered.length !== 1 ? "s" : ""}
        {filterMine ? " you've claimed" : staleness ? " — specs not reviewed in 12+ months" : " available"}
        {search && ` matching "${search}"`}
      </p>

      {loading ? (
        <div className="flex flex-col gap-3">{[1, 2, 3, 4].map((i) => <div key={i} className="h-20 rounded-xl animate-pulse" style={{ background: sidebarBg }} />)}</div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center py-14 rounded-2xl" style={{ border: `1px solid ${border}`, background: sidebarBg }}>
          <i className="ri-check-double-line text-3xl mb-3" style={{ color: textFaint }} />
          <p className="font-semibold text-sm" style={{ color: textMuted }}>
            {search ? "No tasks match your search" : filterMine ? "No active tasks" : "Queue is clear!"}
          </p>
          <p className="text-xs mt-1" style={{ color: textFaint }}>
            {search ? "Try a different search term" : filterMine ? "Claim tasks from the Task Queue to see them here" : "Great work — all tasks reviewed"}
          </p>
          {search && <button onClick={() => setSearch("")} className="mt-2 text-xs font-semibold cursor-pointer" style={{ color: accent }}>Clear search</button>}
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {filtered.map((task) => (
            <div key={task.id} className="rounded-xl p-3 flex items-center gap-3 transition-all"
              style={{ background: cardBg, border: `1px solid ${activeTask?.id === task.id ? accent : border}` }}>
              {task.product?.image_url ? (
                <img src={task.product.image_url} alt={task.product.model_name} className="w-10 h-10 rounded-lg object-cover flex-shrink-0" />
              ) : (
                <div className="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: sidebarBg, border: `1px solid ${border}` }}>
                  <i className="ri-box-3-line text-sm" style={{ color: textFaint }} />
                </div>
              )}
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold truncate" style={{ color: text }}>{task.product?.brand} {task.product?.model_name}</p>
                <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                  <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full capitalize flex-shrink-0" style={{ background: `${accent}10`, color: accent }}>{task.product?.category}</span>
                  <span className="text-[10px]" style={{ color: textMuted }}>Verify: <strong>{task.field_label}</strong></span>
                  {task.current_value && <span className="text-[10px] font-mono" style={{ color: textFaint }}>= {task.current_value}</span>}
                </div>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                {task.review_count > 0 && <span className="text-[10px]" style={{ color: textFaint }}>{task.review_count}x reviewed</span>}
                {staleness && <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[color-mix(in_srgb,var(--color-warning)_10%,transparent)] border border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)] text-[var(--color-warning)] flex-shrink-0">Stale</span>}
                {filterMine ? (
                  <button onClick={() => { setActiveTask(task); setCorrectedValue(task.current_value ?? ""); setSourceUrl(""); setReviewerNote(""); }}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap"
                    style={{ background: `${accent}12`, border: `1px solid ${accent}25`, color: accent }}>
                    <i className="ri-edit-line text-xs" />Review
                  </button>
                ) : (
                  <button onClick={() => claimTask(task)} disabled={activeTask !== null}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer disabled:opacity-40 whitespace-nowrap"
                    style={{ background: `${accent}12`, border: `1px solid ${accent}25`, color: accent }}>
                    <i className="ri-hand-coin-line text-xs" />Claim
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
