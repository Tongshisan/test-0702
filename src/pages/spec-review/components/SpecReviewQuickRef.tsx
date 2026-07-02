import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/lib/supabase";

interface Product {
  id: string;
  brand: string;
  model_name: string;
  category: string;
  image_url: string | null;
  manual_url: string | null;
  product_url: string | null;
  watt_peak_wp: number | null;
  capacity_ah: number | null;
  voltage_v: number | null;
  continuous_watts: number | null;
  weight_kg: number | null;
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

const CATEGORY_ICONS: Record<string, string> = {
  battery: "ri-battery-2-charge-line",
  solar_panel: "ri-sun-line",
  mppt: "ri-cpu-line",
  inverter: "ri-plug-2-line",
  charger: "ri-battery-charge-line",
  dcdc: "ri-arrow-right-circle-line",
  monitoring: "ri-bar-chart-2-line",
  cable: "ri-git-branch-line",
  fuse: "ri-shield-line",
};

const BRAND_SITES: Record<string, string> = {
  renogy: "https://www.renogy.com/support",
  victron: "https://www.victronenergy.com/support-and-tools",
  enerdrive: "https://www.enerdrive.com.au/support",
  redarc: "https://www.redarc.com.au/support",
  epever: "https://www.epever.com/",
  srne: "https://www.srne.com.cn/en/",
  ctek: "https://www.ctek.com/au/support",
};

export default function SpecReviewQuickRef({ accent, border, text, textMuted, textFaint, cardBg, sidebarBg }: Props) {
  const navigate = useNavigate();
  const [section, setSection] = useState<"search" | "brands" | "tips">("search");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Product[]>([]);
  const [searching, setSearching] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  const search = useCallback(async (q: string) => {
    if (!q.trim()) { setResults([]); return; }
    setSearching(true);
    const { data } = await supabase
      .from("products")
      .select("id, brand, model_name, category, image_url, manual_url, product_url, watt_peak_wp, capacity_ah, voltage_v, continuous_watts, weight_kg")
      .or(`brand.ilike.%${q}%,model_name.ilike.%${q}%`)
      .order("brand")
      .limit(15);
    setResults((data ?? []) as Product[]);
    setSearching(false);
  }, []);

  useEffect(() => {
    const t = setTimeout(() => search(query), 350);
    return () => clearTimeout(t);
  }, [query, search]);

  const categoryIcon = (cat: string) => CATEGORY_ICONS[cat] ?? "ri-box-3-line";

  const specRows = (p: Product) => {
    const rows = [];
    if (p.capacity_ah) rows.push({ label: "Capacity", value: `${p.capacity_ah} Ah` });
    if (p.voltage_v) rows.push({ label: "Voltage", value: `${p.voltage_v} V` });
    if (p.watt_peak_wp) rows.push({ label: "Peak Power", value: `${p.watt_peak_wp} Wp` });
    if (p.continuous_watts) rows.push({ label: "Continuous", value: `${p.continuous_watts} W` });
    if (p.weight_kg) rows.push({ label: "Weight", value: `${p.weight_kg} kg` });
    return rows;
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Header */}
      <div className="rounded-xl p-4 flex items-start gap-3" style={{ background: `${accent}08`, border: `1px solid ${accent}20` }}>
        <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${accent}15` }}>
          <i className="ri-search-eye-line text-sm" style={{ color: accent }} />
        </div>
        <div>
          <p className="text-sm font-bold mb-0.5" style={{ color: text }}>Quick Reference</p>
          <p className="text-xs" style={{ color: textMuted }}>Search any product to view its current specs, jump to its page, or open the manufacturer's datasheet — without leaving the hub.</p>
        </div>
      </div>

      {/* Tab switcher */}
      <div className="flex gap-1 p-1 rounded-xl" style={{ background: sidebarBg, border: `1px solid ${border}` }}>
        {(["search", "brands", "tips"] as const).map((s) => (
          <button key={s} onClick={() => setSection(s)}
            className="flex-1 py-2 rounded-lg text-xs font-bold cursor-pointer capitalize transition-all whitespace-nowrap"
            style={section === s ? { background: cardBg, color: accent, border: `1px solid ${accent}25` } : { color: textFaint, border: "1px solid transparent" }}>
            {s === "search" ? "Product Search" : s === "brands" ? "Brand Sites" : "Review Tips"}
          </button>
        ))}
      </div>

      {/* Product Search */}
      {section === "search" && (
        <div className="flex flex-col gap-3">
          <div className="relative">
            <i className="ri-search-line text-xs absolute left-3 top-1/2 -translate-y-1/2" style={{ color: textFaint }} />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search brand or model name..."
              className="w-full pl-8 pr-3 py-2.5 rounded-xl text-xs focus:outline-none"
              style={{ background: cardBg, border: `1px solid ${border}`, color: text }}
            />
            {searching && <i className="ri-loader-4-line text-xs animate-spin absolute right-3 top-1/2 -translate-y-1/2" style={{ color: accent }} />}
          </div>

          {/* Selected product detail card */}
          {selectedProduct && (
            <div className="rounded-xl overflow-hidden" style={{ border: `2px solid ${accent}`, background: cardBg }}>
              <div className="flex items-center gap-3 px-3 py-2.5" style={{ background: `${accent}08`, borderBottom: `1px solid ${accent}20` }}>
                {selectedProduct.image_url ? (
                  <img src={selectedProduct.image_url} alt={selectedProduct.model_name} className="w-10 h-10 rounded-lg object-cover flex-shrink-0 object-top" />
                ) : (
                  <div className="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: `${accent}15` }}>
                    <i className={`${categoryIcon(selectedProduct.category)} text-sm`} style={{ color: accent }} />
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold truncate" style={{ color: text }}>{selectedProduct.brand} {selectedProduct.model_name}</p>
                  <p className="text-[10px] capitalize" style={{ color: textMuted }}>{selectedProduct.category?.replace(/_/g, " ")}</p>
                </div>
                <button onClick={() => setSelectedProduct(null)} className="cursor-pointer" style={{ color: textFaint }}>
                  <i className="ri-close-line text-sm" />
                </button>
              </div>
              <div className="p-3 flex flex-col gap-2">
                {/* Specs grid */}
                {specRows(selectedProduct).length > 0 ? (
                  <div className="grid grid-cols-2 gap-1.5">
                    {specRows(selectedProduct).map(({ label, value }) => (
                      <div key={label} className="rounded-lg px-2.5 py-2" style={{ background: sidebarBg, border: `1px solid ${border}` }}>
                        <p className="text-[9px] uppercase tracking-wide mb-0.5 font-bold" style={{ color: textFaint }}>{label}</p>
                        <p className="text-xs font-mono font-bold" style={{ color: text }}>{value}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-[10px] italic" style={{ color: textFaint }}>No key specs stored yet — that's what you're here to verify!</p>
                )}
                {/* Action links */}
                <div className="flex gap-1.5 flex-wrap mt-1">
                  <button
                    onClick={() => navigate(`/components?product=${selectedProduct.id}`)}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap"
                    style={{ background: `${accent}12`, border: `1px solid ${accent}25`, color: accent }}>
                    <i className="ri-external-link-line text-[10px]" />View Product Page
                  </button>
                  {selectedProduct.manual_url && (
                    <a href={selectedProduct.manual_url} target="_blank" rel="noopener noreferrer"
                      className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap"
                      style={{ background: "transparent", border: `1px solid ${border}`, color: textMuted }}>
                      <i className="ri-file-pdf-line text-[10px]" />Open Datasheet
                    </a>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Results list */}
          {!selectedProduct && results.length > 0 && (
            <div className="flex flex-col gap-1.5">
              <p className="text-[10px]" style={{ color: textFaint }}>{results.length} product{results.length !== 1 ? "s" : ""} found</p>
              {results.map((p) => (
                <button key={p.id} onClick={() => setSelectedProduct(p)}
                  className="flex items-center gap-2.5 p-2.5 rounded-xl text-left cursor-pointer transition-all w-full"
                  style={{ background: cardBg, border: `1px solid ${border}` }}
                  onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = accent; }}
                  onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = border; }}>
                  {p.image_url ? (
                    <img src={p.image_url} alt={p.model_name} className="w-8 h-8 rounded-lg object-cover object-top flex-shrink-0" />
                  ) : (
                    <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: `${accent}10` }}>
                      <i className={`${categoryIcon(p.category)} text-xs`} style={{ color: accent }} />
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold truncate" style={{ color: text }}>{p.brand} {p.model_name}</p>
                    <p className="text-[10px] capitalize" style={{ color: textMuted }}>{p.category?.replace(/_/g, " ")}</p>
                  </div>
                  <i className="ri-arrow-right-s-line text-xs flex-shrink-0" style={{ color: textFaint }} />
                </button>
              ))}
            </div>
          )}

          {!selectedProduct && query && !searching && results.length === 0 && (
            <div className="rounded-xl p-4 text-center" style={{ background: sidebarBg, border: `1px solid ${border}` }}>
              <i className="ri-search-line text-lg mb-1" style={{ color: textFaint }} />
              <p className="text-xs" style={{ color: textMuted }}>No products found for &ldquo;{query}&rdquo;</p>
            </div>
          )}

          {!query && (
            <div className="rounded-xl p-3" style={{ background: sidebarBg, border: `1px solid ${border}` }}>
              <p className="text-[10px] font-bold mb-1" style={{ color: text }}>Tip</p>
              <p className="text-[10px]" style={{ color: textMuted }}>Search the product you're reviewing — e.g. &ldquo;Renogy 100Ah&rdquo; or &ldquo;Victron SmartSolar&rdquo;. Click any result to see current stored specs and open the datasheet.</p>
            </div>
          )}
        </div>
      )}

      {/* Brand Sites */}
      {section === "brands" && (
        <div className="flex flex-col gap-1.5">
          <p className="text-[10px] font-bold uppercase tracking-widest px-1 mb-1" style={{ color: textFaint }}>
            Direct links to manufacturer support &amp; spec pages
          </p>
          {Object.entries(BRAND_SITES).map(([brand, url]) => (
            <a key={brand} href={url} target="_blank" rel="noopener noreferrer"
              className="flex items-center gap-3 p-3 rounded-xl text-left cursor-pointer transition-all"
              style={{ background: cardBg, border: `1px solid ${border}` }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = accent; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = border; }}>
              <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${accent}10` }}>
                <i className="ri-global-line text-xs" style={{ color: accent }} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold capitalize truncate" style={{ color: text }}>{brand}</p>
                <p className="text-[10px] truncate" style={{ color: textMuted }}>{url.replace("https://", "")}</p>
              </div>
              <i className="ri-external-link-line text-[10px] flex-shrink-0" style={{ color: textFaint }} />
            </a>
          ))}
          <div className="rounded-xl p-3 mt-1" style={{ background: sidebarBg, border: `1px solid ${border}` }}>
            <p className="text-[10px] font-bold mb-1" style={{ color: text }}>Can't find the brand?</p>
            <p className="text-[10px]" style={{ color: textMuted }}>
              Try: <span className="font-mono">[brand name] [model] specifications</span> in Google, or search for the brand on Amazon/Bunnings and find the official spec listing there.
            </p>
          </div>
        </div>
      )}

      {/* Review Tips */}
      {section === "tips" && (
        <div className="flex flex-col gap-3">
          <p className="text-[10px] font-bold uppercase tracking-widest px-1" style={{ color: textFaint }}>
            How to review specs accurately
          </p>
          {[
            {
              icon: "ri-file-pdf-line",
              title: "Always use the official datasheet",
              desc: "Retailer product pages are sometimes wrong. Always find the manufacturer's PDF datasheet — it's the only authoritative source.",
              color: "#ef4444",
            },
            {
              icon: "ri-alert-line",
              title: "Watch for nominal vs max values",
              desc: "12V batteries are actually 12.8V nominal. 100Ah ratings can be C20 or C10. Make sure you're comparing like-for-like specs.",
              color: "#f97316",
            },
            {
              icon: "ri-arrow-up-down-line",
              title: "Check the model variant",
              desc: "Many brands have multiple variants of the same model (e.g. 100Ah vs 100Ah Plus). Make sure the spec sheet matches the exact model.",
              color: "#eab308",
            },
            {
              icon: "ri-question-line",
              title: "Unsure? Escalate — don't guess",
              desc: "If a spec needs expert electrical knowledge to verify (e.g. a compatibility claim), use Escalate to Fact Checker. That's what they're for.",
              color: accent,
            },
            {
              icon: "ri-link-m",
              title: "Source URL is mandatory",
              desc: "Always paste the direct URL to the spec sheet or product page. A verdict without a source URL carries no weight.",
              color: "#22c55e",
            },
          ].map(({ icon, title, desc, color }) => (
            <div key={title} className="flex items-start gap-3 p-3 rounded-xl" style={{ background: cardBg, border: `1px solid ${border}` }}>
              <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${color}12`, border: `1px solid ${color}20` }}>
                <i className={`${icon} text-xs`} style={{ color }} />
              </div>
              <div>
                <p className="text-xs font-bold mb-0.5" style={{ color: text }}>{title}</p>
                <p className="text-[10px] leading-relaxed" style={{ color: textMuted }}>{desc}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
