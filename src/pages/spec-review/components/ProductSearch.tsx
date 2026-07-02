import { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "@/lib/supabase";
import { useNavigate } from "react-router-dom";

interface Product {
  id: string;
  name: string;
  brand: string | null;
  category: string | null;
  status: string | null;
  spec_review_status: string | null;
  last_reviewed_at: string | null;
  confidence_score: number | null;
  image_url: string | null;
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

const CATEGORIES = ["All", "Battery", "Solar Panel", "MPPT", "Inverter", "DC-DC Charger", "AC Charger", "Monitor", "Other"];

export default function ProductSearch({ accent, border, text, textMuted, textFaint, cardBg, sidebarBg }: Props) {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [specFilter, setSpecFilter] = useState<"all" | "unreviewed" | "stale" | "confirmed">("all");
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const PAGE_SIZE = 20;
  const inputRef = useRef<HTMLInputElement>(null);

  // Debounce search
  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(query.trim()), 350);
    return () => clearTimeout(t);
  }, [query]);

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    const cutoff = new Date();
    cutoff.setMonth(cutoff.getMonth() - 12);

    let q = supabase
      .from("products")
      .select("id, name, brand, category, status, spec_review_status, last_reviewed_at, confidence_score, image_url", { count: "exact" })
      .eq("status", "approved")
      .order("name", { ascending: true })
      .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);

    if (debouncedQuery) q = q.or(`name.ilike.%${debouncedQuery}%,brand.ilike.%${debouncedQuery}%`);
    if (category !== "All") q = q.ilike("category", `%${category}%`);
    if (specFilter === "unreviewed") q = q.is("spec_review_status", null);
    else if (specFilter === "stale") q = q.eq("spec_review_status", "confirmed").lt("last_reviewed_at", cutoff.toISOString());
    else if (specFilter === "confirmed") q = q.eq("spec_review_status", "confirmed");

    const { data, count } = await q;
    setProducts((data as Product[]) ?? []);
    setTotal(count ?? 0);
    setLoading(false);
  }, [debouncedQuery, category, specFilter, page]);

  useEffect(() => {
    setPage(0);
  }, [debouncedQuery, category, specFilter]);

  useEffect(() => { fetchProducts(); }, [fetchProducts]);

  const getStatusBadge = (p: Product) => {
    if (!p.spec_review_status) return { label: "Unreviewed", bg: "#fffbeb", color: "#d97706", border: "#fde68a" };
    if (p.spec_review_status === "confirmed") {
      const cutoff = new Date();
      cutoff.setMonth(cutoff.getMonth() - 12);
      if (p.last_reviewed_at && new Date(p.last_reviewed_at) < cutoff) {
        return { label: "Stale", bg: "#fff7ed", color: "#ea580c", border: "#fed7aa" };
      }
      return { label: "Confirmed", bg: "#f0fdf4", color: "#16a34a", border: "#bbf7d0" };
    }
    if (p.spec_review_status === "pending") return { label: "Pending", bg: "#eff6ff", color: "#2563eb", border: "#bfdbfe" };
    return { label: p.spec_review_status, bg: sidebarBg, color: textMuted, border };
  };

  const getConfidenceColor = (score: number | null) => {
    if (score === null) return textFaint;
    if (score >= 90) return "#16a34a";
    if (score >= 70) return "#d97706";
    return "#ef4444";
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Search bar */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="flex-1 relative">
          <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-sm" style={{ color: textFaint }} />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search products by name or brand..."
            className="w-full pl-9 pr-4 py-2.5 rounded-xl text-sm focus:outline-none"
            style={{ background: cardBg, border: `1px solid ${border}`, color: text }}
            autoFocus
          />
          {query && (
            <button
              onClick={() => setQuery("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer"
              style={{ color: textFaint }}
            >
              <i className="ri-close-line text-sm" />
            </button>
          )}
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold whitespace-nowrap" style={{ color: textFaint }}>
            {total.toLocaleString()} products
          </span>
        </div>
      </div>

      {/* Category filter */}
      <div className="flex gap-1.5 flex-wrap">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            onClick={() => setCategory(cat)}
            className="px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-all whitespace-nowrap"
            style={category === cat
              ? { background: accent, color: "white" }
              : { background: sidebarBg, color: textMuted, border: `1px solid ${border}` }}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Spec status filter */}
      <div className="flex items-center gap-1 p-1 rounded-xl w-fit" style={{ background: sidebarBg, border: `1px solid ${border}` }}>
        {([
          { id: "all", label: "All" },
          { id: "unreviewed", label: "Unreviewed" },
          { id: "stale", label: "Stale" },
          { id: "confirmed", label: "Confirmed" },
        ] as const).map((f) => (
          <button
            key={f.id}
            onClick={() => setSpecFilter(f.id)}
            className="px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-all whitespace-nowrap"
            style={specFilter === f.id ? { background: cardBg, color: accent, border: `1px solid ${accent}25` } : { color: textMuted }}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Results */}
      {loading ? (
        <div className="flex flex-col gap-2">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-16 rounded-xl animate-pulse" style={{ background: sidebarBg }} />
          ))}
        </div>
      ) : products.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 gap-3">
          <div className="w-12 h-12 flex items-center justify-center rounded-2xl" style={{ background: `${accent}10` }}>
            <i className="ri-search-eye-line text-xl" style={{ color: accent }} />
          </div>
          <p className="text-sm font-bold" style={{ color: text }}>No products found</p>
          <p className="text-xs" style={{ color: textMuted }}>Try a different search or filter</p>
        </div>
      ) : (
        <>
          <div className="flex flex-col gap-2">
            {products.map((p) => {
              const badge = getStatusBadge(p);
              return (
                <div
                  key={p.id}
                  className="flex items-center gap-4 p-4 rounded-2xl cursor-pointer transition-all"
                  style={{ background: cardBg, border: `1px solid ${border}` }}
                  onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = accent; }}
                  onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = border; }}
                >
                  {/* Product image */}
                  <div className="w-12 h-12 flex-shrink-0 rounded-xl overflow-hidden flex items-center justify-center" style={{ background: sidebarBg }}>
                    {p.image_url ? (
                      <img src={p.image_url} alt={p.name} className="w-full h-full object-contain" />
                    ) : (
                      <i className="ri-box-3-line text-lg" style={{ color: textFaint }} />
                    )}
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-0.5">
                      <span className="text-sm font-bold truncate" style={{ color: text }}>{p.name}</span>
                      <span
                        className="text-[9px] font-black px-2 py-0.5 rounded-full flex-shrink-0"
                        style={{ background: badge.bg, color: badge.color, border: `1px solid ${badge.border}` }}
                      >
                        {badge.label}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 flex-wrap">
                      {p.brand && <span className="text-xs" style={{ color: textMuted }}>{p.brand}</span>}
                      {p.category && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded-md" style={{ background: sidebarBg, color: textFaint }}>
                          {p.category}
                        </span>
                      )}
                      {p.confidence_score !== null && (
                        <span className="text-[10px] font-bold flex items-center gap-1" style={{ color: getConfidenceColor(p.confidence_score) }}>
                          <i className="ri-shield-check-line text-[9px]" />
                          {p.confidence_score}% confidence
                        </span>
                      )}
                      {p.last_reviewed_at && (
                        <span className="text-[10px]" style={{ color: textFaint }}>
                          Reviewed {new Date(p.last_reviewed_at).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" })}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Action */}
                  <div className="flex-shrink-0">
                    <div
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold"
                      style={{ background: `${accent}10`, color: accent, border: `1px solid ${accent}20` }}
                    >
                      <i className="ri-eye-line text-xs" />
                      Review
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Pagination */}
          {total > PAGE_SIZE && (
            <div className="flex items-center justify-between pt-2">
              <button
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                disabled={page === 0}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-40 transition-all"
                style={{ background: sidebarBg, color: textMuted, border: `1px solid ${border}` }}
              >
                <i className="ri-arrow-left-line text-xs" />
                Previous
              </button>
              <span className="text-xs" style={{ color: textFaint }}>
                {page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, total)} of {total.toLocaleString()}
              </span>
              <button
                onClick={() => setPage((p) => p + 1)}
                disabled={(page + 1) * PAGE_SIZE >= total}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-40 transition-all"
                style={{ background: sidebarBg, color: textMuted, border: `1px solid ${border}` }}
              >
                Next
                <i className="ri-arrow-right-line text-xs" />
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
