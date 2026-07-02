/**
 * ProductIntakeQueue — Shows pending product submissions for Spec Hub reviewers.
 * Integrates with existing SpecTaskQueue but for product_intake task_type.
 */
import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import ProductIntakeCard from "./ProductIntakeCard";

interface ProductSubmission {
  id: string;
  brand: string | null;
  model_name: string | null;
  category: string | null;
  extracted_specs: Record<string, unknown>;
  photo_url: string | null;
  source_type: string;
  region_code: string | null;
  status: string;
  matched_product_id: string | null;
  matched_confidence: number | null;
  created_at: string;
  user_id: string | null;
}

interface PreMatchCandidate {
  product_id: string;
  brand: string;
  model_name: string;
  category: string;
  confidence: number;
  match_reason: string;
  regional_variant?: {
    regional_sku: string;
    region_code: string;
    regional_name: string;
  };
}

interface Props {
  accent: string;
  border: string;
  text: string;
  textMuted: string;
  textFaint: string;
  cardBg: string;
  sidebarBg: string;
}

export default function ProductIntakeQueue({ accent, border, text, textMuted, textFaint, cardBg, sidebarBg }: Props) {
  const { user } = useAuth();
  const [submissions, setSubmissions] = useState<ProductSubmission[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeSubmission, setActiveSubmission] = useState<ProductSubmission | null>(null);
  const [candidates, setCandidates] = useState<PreMatchCandidate[]>([]);
  const [filter, setFilter] = useState<"all" | "pending" | "needs_info" | "under_review">("all");

  const load = useCallback(async () => {
    setLoading(true);
    let query = supabase
      .from("product_submissions")
      .select("id, brand, model_name, category, extracted_specs, photo_url, source_type, region_code, status, matched_product_id, matched_confidence, created_at, user_id")
      .order("created_at", { ascending: true });

    if (filter === "pending") {
      query = query.eq("status", "pending");
    } else if (filter === "needs_info") {
      query = query.eq("status", "needs_more_info");
    } else if (filter === "under_review") {
      query = query.eq("status", "under_review");
    } else {
      query = query.in("status", ["pending", "under_review", "needs_more_info"]);
    }

    const { data } = await query.limit(50);
    setSubmissions((data ?? []) as ProductSubmission[]);
    setLoading(false);
  }, [filter]);

  useEffect(() => { load(); }, [load]);

  const analyzeSubmission = async (submission: ProductSubmission) => {
    setActiveSubmission(submission);
    setCandidates([]);

    try {
      const { data } = await supabase.functions.invoke("analyze-product-submission", {
        body: {
          brand: submission.brand,
          model_name: submission.model_name,
          category: submission.category,
          extracted_specs: submission.extracted_specs,
          photo_url: submission.photo_url,
          region_code: submission.region_code,
          system_device_id: submission.id,
        },
      });

      if (data?.candidates) {
        setCandidates(data.candidates);
      }
      if (data?.regionalMatches) {
        setCandidates((prev) => [...data.regionalMatches, ...prev]);
      }
    } catch {
      // Fallback: search locally
      const { data: matches } = await supabase
        .from("products")
        .select("id, brand, model_name, category")
        .eq("is_canonical", true)
        .or(`brand.ilike.%${submission.brand ?? ""}%,model_name.ilike.%${submission.model_name ?? ""}%`)
        .limit(5);

      if (matches) {
        setCandidates(matches.map((m) => ({
          product_id: m.id,
          brand: m.brand ?? "",
          model_name: m.model_name ?? "",
          category: m.category ?? "",
          confidence: 60,
          match_reason: "Local fuzzy match",
        })));
      }
    }
  };

  const handleComplete = () => {
    setActiveSubmission(null);
    setCandidates([]);
    load();
  };

  const counts = {
    all: submissions.length,
    pending: submissions.filter((s) => s.status === "pending").length,
    needs_info: submissions.filter((s) => s.status === "needs_more_info").length,
    under_review: submissions.filter((s) => s.status === "under_review").length,
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Filters */}
      <div className="flex gap-1.5 flex-wrap">
        {(["all", "pending", "needs_info", "under_review"] as const).map((f) => (
          <button
            key={f}
            onClick={() => { setFilter(f); setActiveSubmission(null); }}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer capitalize whitespace-nowrap"
            style={filter === f
              ? { background: `${accent}15`, border: `1px solid ${accent}30`, color: accent }
              : { background: sidebarBg, border: `1px solid ${border}`, color: textFaint }
            }
          >
            {f.replace("_", " ")} ({counts[f]})
          </button>
        ))}
      </div>

      {/* Active intake review */}
      {activeSubmission && (
        <ProductIntakeCard
          submission={activeSubmission}
          candidates={candidates}
          accent={accent}
          border={border}
          text={text}
          textMuted={textMuted}
          textFaint={textFaint}
          cardBg={cardBg}
          sidebarBg={sidebarBg}
          onComplete={handleComplete}
        />
      )}

      {/* Submission list */}
      {loading ? (
        <div className="flex flex-col gap-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-20 rounded-xl animate-pulse" style={{ background: sidebarBg }} />
          ))}
        </div>
      ) : submissions.length === 0 ? (
        <div className="flex flex-col items-center py-14 rounded-2xl" style={{ border: `1px solid ${border}`, background: sidebarBg }}>
          <i className="ri-check-double-line text-3xl mb-3" style={{ color: textFaint }} />
          <p className="font-semibold text-sm" style={{ color: textMuted }}>No product submissions waiting</p>
          <p className="text-xs mt-1" style={{ color: textFaint }}>When users submit unknown products, they appear here</p>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {submissions.map((sub) => (
            <button
              key={sub.id}
              onClick={() => analyzeSubmission(sub)}
              className="rounded-xl p-3 flex items-center gap-3 text-left cursor-pointer transition-all"
              style={{
                background: activeSubmission?.id === sub.id ? `${accent}08` : cardBg,
                border: `1px solid ${activeSubmission?.id === sub.id ? accent : border}`,
              }}
            >
              {sub.photo_url ? (
                <img src={sub.photo_url} alt="" className="w-10 h-10 rounded-lg object-cover flex-shrink-0" />
              ) : (
                <div className="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: sidebarBg, border: `1px solid ${border}` }}>
                  <i className="ri-box-3-line text-sm" style={{ color: textFaint }} />
                </div>
              )}
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold truncate" style={{ color: text }}>
                  {sub.brand ?? "Unknown"} {sub.model_name ?? "Unknown"}
                </p>
                <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                  <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full capitalize" style={{ background: `${accent}10`, color: accent }}>
                    {sub.category ?? "unknown"}
                  </span>
                  {sub.region_code && (
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: `${accent}08`, color: textMuted }}>
                      {sub.region_code}
                    </span>
                  )}
                  <span className="text-[9px]" style={{ color: textFaint }}>
                    {sub.source_type.replace("_", " ")}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <span
                  className="text-[9px] font-bold px-2 py-0.5 rounded-full"
                  style={
                    sub.status === "pending"
                      ? { background: "rgba(245,158,11,0.1)", color: "#d97706" }
                      : sub.status === "needs_more_info"
                      ? { background: "rgba(59,130,246,0.1)", color: "#2563eb" }
                      : { background: "rgba(107,114,128,0.1)", color: "#6b7280" }
                  }
                >
                  {sub.status.replace("_", " ")}
                </span>
                {sub.matched_confidence && sub.matched_confidence > 0 && (
                  <span className="text-[9px] font-bold" style={{ color: textFaint }}>
                    {sub.matched_confidence}% match
                  </span>
                )}
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}