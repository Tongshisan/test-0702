import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/lib/supabase";

interface KBArticle {
  id: string;
  title: string;
  problem: string;
  solution: string;
  category: string;
  helpful_count: number;
  tags: string[];
  difficulty: string;
}

const CATEGORY_COLOR: Record<string, string> = {
  solar:      "#d97706",
  battery:    "#16a34a",
  inverter:   "#7c3aed",
  dcdc:       "#0891b2",
  wiring:     "#f97316",
  monitoring: "#6366f1",
  general:    "#6b7c6e",
};

const SEED_ARTICLES: KBArticle[] = [
  {
    id: "seed-1",
    title: "Victron MPPT Error 38 — Panel Voc Too High",
    problem: "MPPT showing Error 38, no charging happening.",
    solution: "Rewire panels from series to parallel to reduce Voc below the MPPT maximum input voltage.",
    category: "solar",
    helpful_count: 47,
    tags: ["Victron", "MPPT", "Error 38"],
    difficulty: "intermediate",
  },
  {
    id: "seed-2",
    title: "DC-DC Charger Not Charging While Driving",
    problem: "BCDC or Orion not charging house battery while driving.",
    solution: "Check ignition sense wire, alternator voltage (needs >13.2V), and battery SOC.",
    category: "dcdc",
    helpful_count: 89,
    tags: ["DC-DC", "alternator", "ignition sense"],
    difficulty: "beginner",
  },
  {
    id: "seed-3",
    title: "Inverter Shutting Off Under Load",
    problem: "Inverter cuts out when running high-draw appliances.",
    solution: "Check cable size (2000W at 12V = 167A, needs 70mm²), terminal tightness, and battery health.",
    category: "inverter",
    helpful_count: 63,
    tags: ["inverter", "voltage sag", "cable sizing"],
    difficulty: "intermediate",
  },
];

interface CommunitySolutionsStripProps {
  categoryFilter?: string;
}

export default function CommunitySolutionsStrip({ categoryFilter = "all" }: CommunitySolutionsStripProps) {
  const navigate = useNavigate();
  const [articles, setArticles] = useState<KBArticle[]>([]);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const query = supabase
      .from("knowledge_base")
      .select("id, title, problem, solution, category, helpful_count, tags, difficulty")
      .eq("is_published", true)
      .order("helpful_count", { ascending: false })
      .limit(6);

    query.then(({ data }) => {
      let results = data && data.length > 0 ? (data as KBArticle[]) : SEED_ARTICLES;
      if (categoryFilter !== "all") {
        results = results.filter((a) => a.category === categoryFilter);
        if (results.length === 0) results = SEED_ARTICLES.filter((a) => a.category === categoryFilter);
        if (results.length === 0) results = SEED_ARTICLES.slice(0, 3);
      }
      setArticles(results.slice(0, 4));
      setLoading(false);
    });
  }, [categoryFilter]);

  if (loading) return null;
  if (articles.length === 0) return null;

  return (
    <div className="rounded-xl border overflow-hidden" style={{ background: "#faf8f4", borderColor: "#e0dbd0" }}>
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3" style={{ borderBottom: "1px solid #e0dbd0" }}>
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: "rgba(45,106,79,0.1)" }}>
            <i className="ri-lightbulb-line text-xs" style={{ color: "#2d6a4f" }} />
          </div>
          <div>
            <p className="text-xs font-bold" style={{ color: "#1c2b1e" }}>Community Solutions</p>
            <p className="text-[10px]" style={{ color: "#a0b0a4" }}>Real fixes from resolved support tickets</p>
          </div>
        </div>
        <button
          onClick={() => navigate("/support-hub?tab=knowledge-base")}
          className="text-[10px] font-bold cursor-pointer whitespace-nowrap"
          style={{ color: "#2d6a4f" }}
        >
          View all →
        </button>
      </div>

      {/* Articles */}
      <div className="flex flex-col divide-y" style={{ borderColor: "#e0dbd0" }}>
        {articles.map((article) => {
          const color = CATEGORY_COLOR[article.category] ?? "#6b7c6e";
          const isOpen = expanded === article.id;

          return (
            <div key={article.id}>
              <button
                onClick={() => setExpanded(isOpen ? null : article.id)}
                className="w-full flex items-start gap-3 px-4 py-3 text-left cursor-pointer transition-all"
                style={{ background: isOpen ? "rgba(45,106,79,0.03)" : "transparent" }}
              >
                <div className="w-2 h-2 rounded-full flex-shrink-0 mt-1.5" style={{ background: color }} />
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold leading-snug" style={{ color: "#1c2b1e" }}>{article.title}</p>
                  {!isOpen && (
                    <p className="text-[10px] mt-0.5 line-clamp-1" style={{ color: "#a0b0a4" }}>{article.problem}</p>
                  )}
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <span className="text-[9px]" style={{ color: "#a0b0a4" }}>
                    <i className="ri-thumb-up-line mr-0.5" />{article.helpful_count}
                  </span>
                  <i className={`ri-arrow-down-s-line text-xs transition-transform ${isOpen ? "rotate-180" : ""}`} style={{ color: "#c0c8c2" }} />
                </div>
              </button>

              {isOpen && (
                <div className="px-4 pb-3 flex flex-col gap-2">
                  <p className="text-xs" style={{ color: "#6b7c6e" }}>{article.problem}</p>
                  <div className="rounded-lg p-2.5" style={{ background: "rgba(45,106,79,0.05)", border: "1px solid rgba(45,106,79,0.12)" }}>
                    <p className="text-[10px] font-bold mb-1" style={{ color: "#2d6a4f" }}>
                      <i className="ri-checkbox-circle-line mr-1" />Solution
                    </p>
                    <p className="text-xs leading-relaxed" style={{ color: "#1c2b1e" }}>{article.solution}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {article.tags.slice(0, 3).map((tag) => (
                      <span key={tag} className="text-[9px] px-1.5 py-0.5 rounded-md" style={{ background: "#f0ece4", color: "#6b7c6e" }}>{tag}</span>
                    ))}
                    <button
                      onClick={() => navigate("/support-hub?tab=knowledge-base")}
                      className="text-[10px] font-bold cursor-pointer ml-auto whitespace-nowrap"
                      style={{ color: "#2d6a4f" }}
                    >
                      Full article →
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
