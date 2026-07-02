import { useState, useEffect } from "react";
import { Link, useParams } from "react-router-dom";
import PageShell from "@/components/feature/PageShell";
import PageSEO from "@/components/base/PageSEO";
import { supabase } from "@/lib/supabase";

interface Product {
  id: string;
  name: string;
  category: string;
  model: string;
  specs: Record<string, string>;
}

interface LearnContent {
  id: string;
  entry_type: string;
  title: string;
  url: string | null;
  topic_slug: string | null;
}

interface BrandInfo {
  id: string;
  name: string;
  description: string | null;
  logo_url: string | null;
  website_url: string | null;
  support_url: string | null;
  app_name: string | null;
  app_url: string | null;
}

const BRAND_SLUG_MAP: Record<string, string> = {
  victron: "Victron",
  renogy: "Renogy",
  redarc: "REDARC",
  "battle-born": "Battle Born",
  "blue-sea": "Blue Sea Systems",
};

const FALLBACK_BRANDS: Record<string, BrandInfo> = {
  victron: {
    id: "victron",
    name: "Victron Energy",
    description: "Dutch manufacturer of high-quality off-grid power electronics. Known for their SmartSolar MPPT controllers, MultiPlus inverter/chargers, and VRM remote monitoring platform.",
    logo_url: null,
    website_url: "https://www.victronenergy.com",
    support_url: "https://www.victronenergy.com/support",
    app_name: "VictronConnect",
    app_url: "https://www.victronenergy.com/victronconnect",
  },
  renogy: {
    id: "renogy",
    name: "Renogy",
    description: "US-based manufacturer of affordable solar panels, charge controllers, batteries, and complete off-grid kits. Popular among vanlifers for their budget-friendly rigid and flexible panels.",
    logo_url: null,
    website_url: "https://www.renogy.com",
    support_url: "https://www.renogy.com/support",
    app_name: "Renogy DC Home",
    app_url: "https://www.renogy.com/dc-home",
  },
  redarc: {
    id: "redarc",
    name: "REDARC Electronics",
    description: "Australian manufacturer specialising in DC-DC chargers, battery management systems, and off-grid power solutions. Their BCDC range is the go-to for Australian 4WD and caravan charging.",
    logo_url: null,
    website_url: "https://www.redarc.com.au",
    support_url: "https://www.redarc.com.au/support",
    app_name: "REDARC TVMS",
    app_url: null,
  },
};

export default function BrandLearnPage() {
  const { brandSlug } = useParams<{ brandSlug: string }>();
  const [brand, setBrand] = useState<BrandInfo | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [learnContent, setLearnContent] = useState<LearnContent[]>([]);
  const [loading, setLoading] = useState(true);

  const brandName = brandSlug ? BRAND_SLUG_MAP[brandSlug.toLowerCase()] ?? null : null;

  useEffect(() => {
    if (!brandName) { setLoading(false); return; }

    const loadBrand = async () => {
      setLoading(true);
      
      // Try to load from brands table
      const { data: brandData } = await supabase
        .from("brands")
        .select("*")
        .ilike("name", `%${brandName}%`)
        .limit(1)
        .maybeSingle();
      
      setBrand(brandData as BrandInfo ?? FALLBACK_BRANDS[brandSlug!.toLowerCase()] ?? null);

      // Load products for this brand
      const { data: productsData } = await supabase
        .from("products")
        .select("id, name, category, model, specs")
        .ilike("brand", `%${brandName}%`)
        .limit(20);
      
      setProducts((productsData as Product[]) ?? []);

      // Load learn content linked to this brand
      const { data: contentData } = await supabase
        .from("content_changelog")
        .select("*")
        .or(`brand_id.eq.${brandData?.id ?? 'none'},description.ilike.%${brandName}%`)
        .limit(10);
      
      setLearnContent((contentData as LearnContent[]) ?? []);
      setLoading(false);
    };
    loadBrand();
  }, [brandName, brandSlug]);

  if (!brandSlug || !brandName) {
    return (
      <PageShell seoTitle="Brand Learn | DIY Off-Grid Advisor" seoDescription="Brand-specific learning path.">
        <div className="flex items-center justify-center min-h-[60vh]">
          <div className="text-center">
            <h1 className="text-2xl font-bold text-stone-800 mb-2">Brand not found</h1>
            <p className="text-stone-500">We don&apos;t have a dedicated learning path for that brand yet.</p>
            <Link to="/learn" className="text-sm font-semibold text-[var(--color-success)] mt-4 inline-block">Back to Learn</Link>
          </div>
        </div>
      </PageShell>
    );
  }

  const fallback = FALLBACK_BRANDS[brandSlug.toLowerCase()];
  const displayBrand = brand ?? fallback;

  return (
    <PageShell
      seoTitle={`${displayBrand?.name ?? brandName} — Brand Learning Path | DIY Off-Grid Advisor`}
      seoDescription={`Learn about ${displayBrand?.name ?? brandName} products, setup guides, troubleshooting, and community-reported experiences.`}
      seoKeywords={`${brandName} solar, ${brandName} off-grid, ${brandName} setup guide, ${brandName} troubleshooting`}
      canonical={`/learn/brands/${brandSlug}`}
    >
      <main>
        {/* Hero */}
        <div className="border-b border-stone-200 bg-white">
          <div className="max-w-5xl mx-auto px-4 md:px-6 py-8 md:py-12">
            <nav className="flex items-center gap-1.5 text-[11px] text-stone-400 mb-4">
              <Link to="/learn" className="hover:text-stone-600">Learn</Link>
              <i className="ri-arrow-right-s-line" />
              <Link to="/learn/brands" className="hover:text-stone-600">Brands</Link>
              <i className="ri-arrow-right-s-line" />
              <span className="text-stone-600 font-medium">{displayBrand?.name ?? brandName}</span>
            </nav>

            <div className="flex items-start gap-4 mb-6">
              <div className="w-14 h-14 flex items-center justify-center rounded-2xl bg-stone-100 border border-stone-200 flex-shrink-0">
                <i className="ri-building-2-line text-stone-400 text-2xl" />
              </div>
              <div>
                <h1 className="text-2xl md:text-3xl font-black text-stone-800 mb-1">{displayBrand?.name ?? brandName}</h1>
                <p className="text-sm text-stone-500 leading-relaxed max-w-xl">
                  {displayBrand?.description ?? `Learn about ${brandName} products, setup guides, and troubleshooting.`}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-4 flex-wrap text-xs text-stone-400">
              {displayBrand?.website_url && (
                <a href={displayBrand.website_url} target="_blank" rel="nofollow noreferrer" className="flex items-center gap-1.5 hover:text-stone-600">
                  <i className="ri-external-link-line" /> Official Website
                </a>
              )}
              {displayBrand?.support_url && (
                <a href={displayBrand.support_url} target="_blank" rel="nofollow noreferrer" className="flex items-center gap-1.5 hover:text-stone-600">
                  <i className="ri-customer-service-2-line" /> Support
                </a>
              )}
              {displayBrand?.app_name && (
                <span className="flex items-center gap-1.5">
                  <i className="ri-smartphone-line" /> App: {displayBrand.app_name}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="max-w-5xl mx-auto px-4 md:px-6 py-8">
          {loading ? (
            <div className="flex items-center justify-center py-16">
              <i className="ri-loader-4-line animate-spin text-stone-400 text-2xl" />
            </div>
          ) : (
            <div className="space-y-8">
              {/* Products Section */}
              {products.length > 0 && (
                <section>
                  <h2 className="text-lg font-bold text-stone-800 mb-4">Products</h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {products.map((p) => (
                      <div key={p.id} className="bg-white border border-stone-200 rounded-xl p-4">
                        <div className="flex items-center gap-3 mb-2">
                          <div className="w-8 h-8 flex items-center justify-center rounded-lg bg-stone-50">
                            <i className="ri-cpu-line text-stone-400 text-sm" />
                          </div>
                          <div>
                            <p className="text-sm font-bold text-stone-800">{p.name}</p>
                            <p className="text-[10px] text-stone-400">{p.category} · {p.model}</p>
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {Object.entries(p.specs ?? {}).slice(0, 3).map(([k, v]) => (
                            <span key={k} className="text-[9px] px-2 py-0.5 rounded-full bg-stone-50 text-stone-500 border border-stone-200">
                              {k}: {v}
                            </span>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Learn Content Section */}
              {learnContent.length > 0 && (
                <section>
                  <h2 className="text-lg font-bold text-stone-800 mb-4">Learn Content</h2>
                  <div className="flex flex-col gap-2">
                    {learnContent.map((c) => (
                      <Link
                        key={c.id}
                        to={c.url ?? `/learn-hub?topic=${c.topic_slug ?? ""}`}
                        className="flex items-center gap-3 bg-white border border-stone-200 rounded-xl p-4 hover:border-stone-300 transition-all"
                      >
                        <div className="w-8 h-8 flex items-center justify-center rounded-lg bg-[var(--color-success)]/8 flex-shrink-0">
                          <i className={`${c.entry_type === "guide" ? "ri-book-open-line" : c.entry_type === "faq" ? "ri-question-line" : "ri-file-text-line"} text-[var(--color-success)] text-sm`} />
                        </div>
                        <div className="flex-1">
                          <p className="text-sm font-semibold text-stone-800">{c.title}</p>
                          <p className="text-[10px] text-stone-400 capitalize">{c.entry_type}</p>
                        </div>
                        <i className="ri-arrow-right-line text-stone-300" />
                      </Link>
                    ))}
                  </div>
                </section>
              )}

              {/* Fallback content for brands with no DB data yet */}
              {products.length === 0 && learnContent.length === 0 && (
                <div className="text-center py-12">
                  <div className="w-12 h-12 flex items-center justify-center rounded-xl bg-stone-100 mx-auto mb-3">
                    <i className="ri-building-2-line text-stone-400 text-xl" />
                  </div>
                  <p className="text-sm font-semibold text-stone-700 mb-1">Brand content coming soon</p>
                  <p className="text-xs text-stone-400 mb-4">
                    We&apos;re building dedicated guides for {displayBrand?.name ?? brandName}. In the meantime, check out the general learn sections.
                  </p>
                  <div className="flex items-center justify-center gap-3">
                    <Link to="/electrical-basics" className="px-4 py-2 rounded-xl bg-[var(--color-success)] text-white text-xs font-bold">
                      Electrical Basics
                    </Link>
                    <Link to="/guides" className="px-4 py-2 rounded-xl border border-stone-200 text-stone-600 text-xs font-bold">
                      All Guides
                    </Link>
                  </div>
                </div>
              )}

              {/* Fault Codes */}
              <section>
                <h2 className="text-lg font-bold text-stone-800 mb-4">Fault Codes</h2>
                <div className="bg-white border border-stone-200 rounded-xl p-4">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 flex items-center justify-center rounded-lg bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)]">
                      <i className="ri-error-warning-line text-[var(--color-danger)] text-sm" />
                    </div>
                    <div className="flex-1">
                      <p className="text-sm font-semibold text-stone-800">Search fault codes for {displayBrand?.name ?? brandName}</p>
                      <p className="text-[10px] text-stone-400">Find error codes, understand causes, and fix issues.</p>
                    </div>
                    <Link
                      to={`/fault-codes?brand=${encodeURIComponent(brandName)}`}
                      className="px-3 py-1.5 rounded-lg bg-stone-100 text-stone-600 text-xs font-bold hover:bg-stone-200"
                    >
                      Search
                    </Link>
                  </div>
                </div>
              </section>
            </div>
          )}
        </div>
      </main>
    </PageShell>
  );
}