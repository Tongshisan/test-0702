import { useState } from "react";
import PageShell from "@/components/feature/PageShell";
import PageSEO from "@/components/base/PageSEO";
interface Product {
  name: string;
  description: string;
  price: string;
  originalPrice?: string;
  badge?: string;
  image: string;
  category: string;
}

interface Brand {
  id: string;
  name: string;
  tagline: string;
  description: string;
  accentColor: string;
  textColor: string;
  storeUrl: string;
  logo: string;
  products: Product[];
  videoId: string;
  videoTitle: string;
  videoContext: string;
}

const brands: Brand[] = [
  {
    id: "victron",
    name: "Victron Energy",
    tagline: "Professional-Grade Off-Grid Power",
    description:
      "The gold standard for serious off-grid builds. Victron's SmartSolar controllers and Cerbo GX monitoring system are used by professionals worldwide for marine, RV, and cabin installations.",
    accentColor: "#0ea5e9",
    textColor: "#0ea5e9",
    storeUrl: "https://www.amazon.com/stores/VictronEnergy",
    logo: "VE",
    videoId: "6tBBPpQ2GrM",
    videoTitle: "Victron SmartSolar MPPT Guide: Everything You Need to Know",
    videoContext: "New to Victron? Watch Will's full SmartSolar setup guide",
    products: [
      {
        name: "SmartSolar MPPT 100/20",
        description: "100V 20A MPPT solar charge controller with Bluetooth. Perfect for 12/24V systems up to 290W.",
        price: "$99",
        originalPrice: "$119",
        badge: "Best Seller",
        image: "https://readdy.ai/api/search-image?query=MPPT%20solar%20charge%20controller%20compact%20electronic%20device%20with%20display%20screen%20and%20terminal%20connections%20on%20clean%20white%20background%20studio%20product%20photography%20professional%20off-grid%20component&width=400&height=300&seq=cat-mppt-1&orientation=landscape",
        category: "Charge Controllers",
      },
      {
        name: "SmartShunt 500A/50mV",
        description: "Battery monitor with Bluetooth Smart. Track state of charge, current, voltage and power in real-time.",
        price: "$89",
        badge: "Top Rated",
        image: "https://readdy.ai/api/search-image?query=battery%20monitor%20shunt%20electronic%20device%20with%20digital%20display%20showing%20state%20of%20charge%20percentage%20on%20white%20background%20studio%20product%20photography%20clean%20minimal%20off-grid&width=400&height=300&seq=cat-monitor-1&orientation=landscape",
        category: "Monitoring",
      },
      {
        name: "MultiPlus-II 12/3000",
        description: "3000VA inverter/charger combination. Powerful enough to run most home appliances from your battery bank.",
        price: "$649",
        originalPrice: "$729",
        badge: "Pro Choice",
        image: "https://readdy.ai/api/search-image?query=pure%20sine%20wave%20inverter%20charger%20metal%20enclosure%20with%20AC%20and%20DC%20terminals%20professional%20off-grid%20power%20electronics%20on%20white%20background%20studio%20photography%20clean&width=400&height=300&seq=cat-inverter-1&orientation=landscape",
        category: "Inverters",
      },
      {
        name: "Cerbo GX Monitor",
        description: "The brain of your system. Monitor and control all Victron components from one hub with remote access.",
        price: "$299",
        image: "https://readdy.ai/api/search-image?query=system%20monitoring%20hub%20small%20electronic%20device%20with%20LED%20indicators%20and%20multiple%20ports%20for%20off-grid%20solar%20system%20on%20white%20background%20studio%20product%20photography%20clean%20minimal&width=400&height=300&seq=cat-hub-1&orientation=landscape",
        category: "Monitoring",
      },
    ],
  },
  {
    id: "renogy",
    name: "Renogy Solar",
    tagline: "Start Your Solar Journey",
    description:
      "Renogy makes solar accessible. From entry-level panel kits to complete off-grid systems, they offer excellent value for van lifers, RV owners, and cabin builders just starting out.",
    accentColor: "var(--color-success)",
    textColor: "var(--color-success)",
    storeUrl: "https://www.amazon.com/stores/RenogySolar",
    logo: "RN",
    videoId: "6gwPdROB3q0",
    videoTitle: "Renogy Rover Li 40A MPPT Solar Charge Controller Review",
    videoContext: "Considering Renogy? Watch Will's hands-on controller review",
    products: [
      {
        name: "200W Monocrystalline Panel",
        description: "High-efficiency 200W rigid solar panel with pre-drilled holes. Works with any 12V charge controller.",
        price: "$119",
        originalPrice: "$149",
        badge: "Best Value",
        image: "https://readdy.ai/api/search-image?query=200W%20monocrystalline%20solar%20panel%20black%20silver%20aluminium%20frame%20on%20white%20background%20studio%20product%20photography%20clean%20minimal%20off-grid%20energy&width=400&height=300&seq=cat-panel-1&orientation=landscape",
        category: "Solar Panels",
      },
      {
        name: "40A MPPT Charge Controller",
        description: "Renogy Wanderer 40A controller with LCD display. Handles up to 520W of solar input on 12V systems.",
        price: "$89",
        badge: "Fan Favourite",
        image: "https://readdy.ai/api/search-image?query=40A%20MPPT%20solar%20charge%20controller%20with%20LCD%20display%20showing%20voltage%20and%20current%20on%20white%20background%20studio%20product%20photography%20off-grid%20component&width=400&height=300&seq=cat-mppt-2&orientation=landscape",
        category: "Charge Controllers",
      },
      {
        name: "100Ah LiFePO4 Battery",
        description: "Lithium iron phosphate battery with built-in BMS. 3000+ cycles and only 13kg. Drop-in lead-acid replacement.",
        price: "$279",
        originalPrice: "$329",
        badge: "Hot Deal",
        image: "https://readdy.ai/api/search-image?query=100Ah%20LiFePO4%20lithium%20iron%20phosphate%20battery%20rectangular%20black%20casing%20with%20terminals%20on%20white%20background%20studio%20product%20photography%20clean%20minimal%20off-grid&width=400&height=300&seq=cat-battery-1&orientation=landscape",
        category: "Batteries",
      },
      {
        name: "2000W Pure Sine Inverter",
        description: "Convert 12V DC to 120V AC with pure sine wave output. Safe for sensitive electronics and appliances.",
        price: "$189",
        image: "https://readdy.ai/api/search-image?query=2000W%20pure%20sine%20wave%20inverter%20black%20metal%20enclosure%20with%20cooling%20vents%20and%20AC%20outlets%20on%20white%20background%20studio%20product%20photography%20off-grid%20power&width=400&height=300&seq=cat-inverter-2&orientation=landscape",
        category: "Inverters",
      },
    ],
  },
  {
    id: "bluetti",
    name: "BLUETTI",
    tagline: "Portable Power, Anywhere",
    description:
      "BLUETTI specialises in all-in-one portable power stations — ideal for van lifers who need plug-and-play simplicity. No wiring knowledge required; just solar in and appliances out.",
    accentColor: "#a855f7",
    textColor: "#c084fc",
    storeUrl: "https://www.amazon.com/stores/BLUETTI",
    logo: "BL",
    videoId: "0EEex_bt6YM",
    videoTitle: "Bluetti AC200 Stress Test: 100kWh in 1 Month!",
    videoContext: "Curious about BLUETTI power stations? Watch Will's real-world stress test",
    products: [
      {
        name: "AC200MAX 2048Wh",
        description: "2048Wh expandable power station. Add up to 8192Wh with B230 batteries. 2200W AC output for all your devices.",
        price: "$1,299",
        originalPrice: "$1,599",
        badge: "Most Popular",
        image: "https://readdy.ai/api/search-image?query=BLUETTI%20AC200MAX%20portable%20power%20station%20large%20black%20unit%20with%20LED%20display%20and%20multiple%20ports%20on%20white%20background%20studio%20photography&width=400&height=300&seq=b1&orientation=landscape",
        category: "Power Stations",
      },
      {
        name: "EB3A 268Wh",
        description: "Ultra-compact 268Wh power station. Charges to 80% in just 30 minutes with Turbo Charging. Perfect for weekend trips.",
        price: "$199",
        originalPrice: "$259",
        badge: "Great Starter",
        image: "https://readdy.ai/api/search-image?query=BLUETTI%20EB3A%20compact%20portable%20power%20station%20small%20black%20device%20with%20digital%20display%20on%20white%20background%20studio%20product%20photography&width=400&height=300&seq=b2&orientation=landscape",
        category: "Power Stations",
      },
      {
        name: "PV200 200W Solar Panel",
        description: "Foldable 200W monocrystalline solar panel compatible with all BLUETTI units. 23.4% efficiency. Weighs just 7.5kg.",
        price: "$249",
        badge: "Top Rated",
        image: "https://readdy.ai/api/search-image?query=BLUETTI%20PV200%20foldable%20portable%20solar%20panel%20unfolded%20showing%20cells%20black%20carry%20case%20on%20white%20background%20studio%20product%20photography&width=400&height=300&seq=b3&orientation=landscape",
        category: "Solar Panels",
      },
      {
        name: "AC300 + B300 Bundle",
        description: "3000W modular power station with one 3072Wh B300 battery included. Expandable up to 12,288Wh for off-grid cabins.",
        price: "$2,299",
        originalPrice: "$2,798",
        badge: "Bundle Deal",
        image: "https://readdy.ai/api/search-image?query=BLUETTI%20AC300%20power%20station%20with%20B300%20battery%20module%20large%20black%20units%20stacked%20white%20background%20studio%20product%20photography%20clean&width=400&height=300&seq=b4&orientation=landscape",
        category: "Power Stations",
      },
    ],
  },
  {
    id: "ecoworthy",
    name: "ECO-WORTHY",
    tagline: "Energy for Independence",
    description:
      "ECO-WORTHY delivers complete solar kits and LiFePO4 batteries at some of the best prices on Amazon. A go-to brand for budget-conscious off-gridders who don't want to compromise on quality.",
    accentColor: "var(--color-warning)",
    textColor: "var(--color-warning)",
    storeUrl: "https://www.amazon.com/stores/page/D32FEC5A-B5F6-48D6-8699-EBB33066FC19",
    logo: "EW",
    videoId: "-3dNJAe8XEc",
    videoTitle: "Top 10 Beginner Mistakes When Building a DIY Solar System",
    videoContext: "Starting your first build? Watch Will's must-see beginner mistakes guide",
    products: [
      {
        name: "200W 12V Solar Kit",
        description: "Complete kit with two 100W panels, 20A PWM controller, mounting brackets and cables. Everything to get started.",
        price: "$249",
        originalPrice: "$299",
        badge: "Complete Kit",
        image: "https://readdy.ai/api/search-image?query=ECO-WORTHY%20200W%20solar%20panel%20kit%20with%20charge%20controller%20and%20cables%20laid%20out%20on%20white%20background%20studio%20product%20photography%20off-grid%20energy&width=400&height=300&seq=e1&orientation=landscape",
        category: "Solar Kits",
      },
      {
        name: "12V 100Ah LiFePO4",
        description: "Built-in 100A BMS with Bluetooth monitoring app. 4000+ lifecycle. Lighter and safer than AGM at a great price.",
        price: "$199",
        badge: "Best Seller",
        image: "https://readdy.ai/api/search-image?query=ECO-WORTHY%20100Ah%20LiFePO4%20lithium%20battery%20orange%20black%20casing%20on%20white%20background%20studio%20product%20photography%20clean%20minimal&width=400&height=300&seq=e2&orientation=landscape",
        category: "Batteries",
      },
      {
        name: "400W RV Solar Kit",
        description: "Four 100W panels with 40A MPPT controller, cables and Z-brackets. Designed specifically for RV and motorhome roofs.",
        price: "$399",
        originalPrice: "$479",
        badge: "RV Favourite",
        image: "https://readdy.ai/api/search-image?query=ECO-WORTHY%20400W%20RV%20solar%20panel%20kit%20four%20panels%20charge%20controller%20accessories%20on%20white%20background%20studio%20photography%20off-grid&width=400&height=300&seq=e3&orientation=landscape",
        category: "Solar Kits",
      },
      {
        name: "24V 1200W Solar System",
        description: "Grid-tie home solar system with 1200W panels and MPPT controller. Ideal for off-grid cabins and tiny homes.",
        price: "$799",
        badge: "Cabin Ready",
        image: "https://readdy.ai/api/search-image?query=ECO-WORTHY%2024V%20home%20solar%20power%20system%20panels%20inverter%20battery%20on%20white%20background%20studio%20product%20photography%20complete%20off-grid%20setup&width=400&height=300&seq=e4b&orientation=landscape",
        category: "Solar Kits",
      },
    ],
  },
];

export default function PromotionsPage() {
  const [activeBrand, setActiveBrand] = useState<string>("all");

  const displayedBrands = activeBrand === "all" ? brands : brands.filter((b) => b.id === activeBrand);

  return (
    <PageShell seoTitle="Off-Grid Solar Deals — Top Brands Curated for DIY Builders" seoDescription="Handpicked deals from Victron Energy, Renogy, BLUETTI, and ECO-WORTHY." seoKeywords="off-grid solar deals, Victron Energy deals, Renogy solar deals">

      {/* Hero */}
      <section className="relative pt-32 pb-20 px-4 overflow-hidden" style={{ background: "linear-gradient(to bottom, #f0ece4, #f8f6f1)" }}>
        <div className="max-w-4xl mx-auto text-center relative z-10">
          <span className="inline-flex items-center gap-2 text-xs font-bold tracking-widest uppercase px-4 py-2 rounded-full mb-6" style={{ background: "color-mix(in srgb, var(--color-learn) 10%, transparent)", border: "1px solid color-mix(in srgb, var(--color-learn) 20%, transparent)", color: "var(--color-learn)" }}>
            <i className="ri-price-tag-3-line" />
            Partner Deals &amp; Specials
          </span>
          <h1 className="text-4xl md:text-5xl font-bold leading-tight mb-5" style={{ color: "var(--color-ink)" }}>
            Top Off-Grid Brands,<br />
            <span style={{ color: "var(--color-warning)" }}>Curated for You</span>
          </h1>
          <p className="text-lg leading-relaxed max-w-2xl mx-auto" style={{ color: "var(--color-ink-muted)" }}>
            We&apos;ve handpicked the best deals from the brands our users trust most. Whether you&apos;re
            planning your first solar build or upgrading an existing system, these are the products
            that belong in your toolkit.
          </p>
          <p className="text-sm mt-4" style={{ color: "#9aab9d" }}>
            <i className="ri-amazon-line mr-1" />
            All links go directly to verified Amazon stores
          </p>
        </div>
      </section>

      {/* Brand filter tabs */}
      <section className="px-4 pb-6">
        <div className="max-w-7xl mx-auto">
          <div className="flex items-center gap-3 overflow-x-auto pb-2 scrollbar-hide">
            <button
              onClick={() => setActiveBrand("all")}
              className="flex-shrink-0 px-5 py-2.5 rounded-full text-sm font-semibold transition-all whitespace-nowrap cursor-pointer"
              style={activeBrand === "all" ? { background: "var(--color-warning)", color: "#fff" } : { background: "#f0ece4", color: "#6b7c6e", border: "1px solid #d6cfc4" }}
            >
              All Brands
            </button>
            {brands.map((b) => (
              <button
                key={b.id}
                onClick={() => setActiveBrand(b.id)}
                className="flex-shrink-0 px-5 py-2.5 rounded-full text-sm font-semibold transition-all whitespace-nowrap cursor-pointer"
                style={activeBrand === b.id
                  ? { backgroundColor: b.accentColor, color: "#fff" }
                  : { background: "#f0ece4", color: "#6b7c6e", border: "1px solid #d6cfc4" }}
              >
                {b.name}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Brand sections */}
      <section className="px-4 pb-20">
        <div className="max-w-7xl mx-auto space-y-20">
          {displayedBrands.map((brand) => (
            <div key={brand.id}>
              {/* Brand header */}
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 mb-10 pb-6" style={{ borderBottom: "1px solid #e0dbd0" }}>
                <div className="flex items-center gap-5">
                  <div
                    className="w-14 h-14 rounded-2xl flex items-center justify-center font-black text-lg flex-shrink-0"
                    style={{ backgroundColor: brand.accentColor + "22", border: `1.5px solid ${brand.accentColor}44` }}
                  >
                    <span style={{ color: brand.accentColor }}>{brand.logo}</span>
                  </div>
                  <div>
                    <div className="flex items-center gap-3 mb-1">
                      <h2 className="text-xl font-bold" style={{ color: "var(--color-ink)" }}>{brand.name}</h2>
                      <span
                        className="text-xs font-semibold px-2.5 py-0.5 rounded-full"
                        style={{ backgroundColor: brand.accentColor + "18", color: brand.textColor }}
                      >
                        {brand.tagline}
                      </span>
                    </div>
                    <p className="text-sm leading-relaxed max-w-xl" style={{ color: "var(--color-ink-muted)" }}>{brand.description}</p>
                  </div>
                </div>
                <a
                  href={brand.storeUrl}
                  target="_blank"
                  rel="nofollow noopener noreferrer"
                  className="flex-shrink-0 flex items-center gap-2 border text-sm font-semibold px-5 py-2.5 rounded-full transition-all whitespace-nowrap cursor-pointer"
                  style={{ borderColor: brand.accentColor + "44", color: brand.textColor }}
                  onMouseEnter={(e) => {
                    (e.currentTarget as HTMLElement).style.backgroundColor = brand.accentColor;
                    (e.currentTarget as HTMLElement).style.borderColor = brand.accentColor;
                    (e.currentTarget as HTMLElement).style.color = "#fff";
                  }}
                  onMouseLeave={(e) => {
                    (e.currentTarget as HTMLElement).style.backgroundColor = "transparent";
                    (e.currentTarget as HTMLElement).style.borderColor = brand.accentColor + "44";
                    (e.currentTarget as HTMLElement).style.color = brand.textColor;
                  }}
                >
                  <i className="ri-amazon-line" />
                  View All on Amazon
                  <i className="ri-external-link-line text-xs" />
                </a>
              </div>

              {/* Product grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                {brand.products.map((product, idx) => (
                  <a
                    key={idx}
                    href={brand.storeUrl}
                    target="_blank"
                    rel="nofollow noopener noreferrer"
                    className="group rounded-2xl overflow-hidden transition-all duration-300 cursor-pointer block"
                    style={{ background: "#fff", border: "1px solid #e0dbd0" }}
                  >
                    {/* Image */}
                    <div className="relative w-full h-44 overflow-hidden" style={{ background: "#f0ece4" }}>
                      <img
                        src={product.image}
                        alt={product.name}
                        className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-500"
                      />
                      {product.badge && (
                        <span
                          className="absolute top-3 left-3 text-xs font-bold px-2.5 py-1 rounded-full text-white"
                          style={{ backgroundColor: brand.accentColor }}
                        >
                          {product.badge}
                        </span>
                      )}
                      <span className="absolute top-3 right-3 text-xs font-medium px-2 py-0.5 rounded-full" style={{ background: "rgba(28,43,30,0.6)", color: "#fff" }}>
                        {product.category}
                      </span>
                    </div>

                    {/* Content */}
                    <div className="p-4">
                      <h3 className="font-semibold text-sm leading-snug mb-2 group-hover:text-[#f97316] transition-colors" style={{ color: "var(--color-ink)" }}>
                        {product.name}
                      </h3>
                      <p className="text-xs leading-relaxed mb-4 line-clamp-2" style={{ color: "var(--color-ink-muted)" }}>
                        {product.description}
                      </p>
                      <div className="flex items-center justify-between">
                        <div className="flex items-baseline gap-2">
                          <span className="font-bold text-base" style={{ color: "var(--color-ink)" }}>{product.price}</span>
                          {product.originalPrice && (
                            <span className="text-xs line-through" style={{ color: "#9aab9d" }}>{product.originalPrice}</span>
                          )}
                        </div>
                        <span
                          className="text-xs font-semibold flex items-center gap-1"
                          style={{ color: brand.textColor }}
                        >
                          Shop
                          <i className="ri-arrow-right-line" />
                        </span>
                      </div>
                    </div>
                  </a>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Disclaimer */}
      <section className="px-4 pb-16">
        <div className="max-w-7xl mx-auto">
          <div className="rounded-2xl p-6 flex flex-col sm:flex-row items-start gap-4" style={{ background: "#f0ece4", border: "1px solid #e0dbd0" }}>
            <div className="w-10 h-10 flex items-center justify-center flex-shrink-0">
              <i className="ri-information-line text-xl" style={{ color: "#9aab9d" }} />
            </div>
            <div>
              <p className="text-sm leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                <strong style={{ color: "var(--color-ink)" }}>Disclosure:</strong> Product listings and prices shown are
                based on publicly available Amazon information and may change. DIY Off-Grid Advisor is not
                affiliated with or sponsored by any of these brands. Links go directly to each brand&apos;s
                official Amazon store. Always verify pricing and specifications on Amazon before purchasing.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="px-4 pb-20">
        <div className="max-w-3xl mx-auto text-center">
          <div className="rounded-3xl p-10" style={{ background: "linear-gradient(135deg, rgba(249,115,22,0.08), #fff)", border: "1px solid rgba(249,115,22,0.2)" }}>
            <i className="ri-tools-line text-3xl mb-4 block" style={{ color: "var(--color-warning)" }} />
            <h3 className="text-2xl font-bold mb-3" style={{ color: "var(--color-ink)" }}>Know What You Need Before You Buy</h3>
            <p className="text-sm leading-relaxed mb-7 max-w-lg mx-auto" style={{ color: "var(--color-ink-muted)" }}>
              Use the DIY Off-Grid Advisor to calculate exactly what size panels, battery bank, and
              charge controller you need — so you only buy what&apos;s right for your setup.
            </p>
            <a
              href="/signup"
              className="inline-flex items-center gap-2 text-white font-bold text-sm px-7 py-3.5 rounded-full transition-colors whitespace-nowrap cursor-pointer"
              style={{ background: "var(--color-warning)" }}
            >
              <i className="ri-calculator-line" />
              Get Free Access
            </a>
          </div>
        </div>
      </section>

    </PageShell>
  );
}
