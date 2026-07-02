import { Link, useLocation } from "react-router-dom";

interface BreadcrumbItem {
  label: string;
  to?: string;
}

interface BreadcrumbProps {
  items?: BreadcrumbItem[];
  /** If true, auto-generates from pathname */
  auto?: boolean;
  className?: string;
}

// Route label map for auto-generation
const ROUTE_LABELS: Record<string, string> = {
  "": "Home",
  "loads": "Load Planner",
  "component-wizard": "Component Wizard",
  "build-wizard": "Build Wizard",
  "build-journal": "Rig Journal",
  "my-systems": "My Rigs",
  "rigs": "My Rigs",
  "electrical-basics": "Electrical 101",
  "electrical-deep-dive": "Electrical Deep Dive",
  "guides": "How-To Guides",
  "troubleshooting": "Troubleshooting",
  "faq": "FAQ",
  "buyers-guide": "Buyer's Guide",
  "regulations": "Regulations",
  "glossary": "Glossary",
  "community": "Community Q&A",
  "community-builds": "Community Rigs",
  "price-tracker": "Price Tracker",
  "roadmap": "Roadmap",
  "consult": "Book a Consultation",
  "site-guide": "Site Guide",
  "cable-checker": "Cable & Fuse Checker",
  "panel-checker": "Panel Checker",
  "solar-wiring": "Solar Wiring Config",
  "battery-bank": "Battery Bank Config",
  "inverter-load-plan": "Inverter Load Planner",
  "impact-calculator": "Impact Calculator",
  "compare": "Product Comparison",
  "trip-mode": "Trip Mode",
  "profile": "My Profile",
  "notifications": "Notifications",
  "pricing": "Pricing",
  "about": "About",
  "changelog": "Changelog",
  "upgrade-planner": "Upgrade Planner",
  "usage-tracker": "Usage Tracker",
  "saved-quotes": "Saved Quotes",
  "admin": "Admin Panel",
  "moderation": "Mod Hub",
  "review": "Quality Hub",
  "testing": "Testing Hub",
  "login": "Sign In",
  "signup": "Sign Up",
  "resource-hub": "Resource Hub",
  "back-us": "Back Us",
  "partners": "Partners",
  "promotions": "Promotions",
  "locations": "Locations",
  "support": "Support",
  "terms": "Terms",
  "privacy": "Privacy",
  "demo": "Demo",
  "installer": "Installer",
  "lithium-upgrade": "Lithium Upgrade",
  "voltage-upgrade": "Voltage Upgrade",
  "setup": "Setup",
};

// Group mapping — which section does a route belong to?
const ROUTE_SECTION: Record<string, { label: string; to: string }> = {
  "electrical-basics": { label: "Learn", to: "/electrical-basics" },
  "electrical-deep-dive": { label: "Learn", to: "/electrical-basics" },
  "guides": { label: "Learn", to: "/electrical-basics" },
  "troubleshooting": { label: "Learn", to: "/electrical-basics" },
  "faq": { label: "Learn", to: "/electrical-basics" },
  "buyers-guide": { label: "Learn", to: "/electrical-basics" },
  "regulations": { label: "Learn", to: "/electrical-basics" },
  "glossary": { label: "Learn", to: "/electrical-basics" },
  "loads": { label: "Tools", to: "/rigs" },
  "component-wizard": { label: "Tools", to: "/rigs" },
  "build-wizard": { label: "Tools", to: "/rigs" },
  "cable-checker": { label: "Tools", to: "/rigs" },
  "panel-checker": { label: "Tools", to: "/rigs" },
  "solar-wiring": { label: "Tools", to: "/rigs" },
  "battery-bank": { label: "Tools", to: "/rigs" },
  "inverter-load-plan": { label: "Tools", to: "/rigs" },
  "impact-calculator": { label: "Tools", to: "/rigs" },
  "compare": { label: "Tools", to: "/rigs" },
  "trip-mode": { label: "Tools", to: "/rigs" },
  "community": { label: "Community", to: "/community" },
  "community-builds": { label: "Community", to: "/community" },
  "price-tracker": { label: "Community", to: "/community" },
  "roadmap": { label: "Community", to: "/community" },
  "consult": { label: "Community", to: "/community" },
};

function autoGenerate(pathname: string): BreadcrumbItem[] {
  const segments = pathname.split("/").filter(Boolean);
  if (segments.length === 0) return [];

  const items: BreadcrumbItem[] = [{ label: "Home", to: "/" }];

  // Add section if applicable
  const firstSeg = segments[0];
  const section = ROUTE_SECTION[firstSeg];
  if (section && section.label !== ROUTE_LABELS[firstSeg]) {
    // Only add section breadcrumb if it's a different label than the page itself
    // (e.g. "Learn" > "Electrical Deep Dive" but not "Tools" > "Load Calculator" since Load IS the tools hub)
    if (section.label !== ROUTE_LABELS[firstSeg]) {
      // Don't add section for hub pages themselves
      if (firstSeg !== "loads" && firstSeg !== "community" && firstSeg !== "electrical-basics") {
        items.push({ label: section.label, to: section.to });
      }
    }
  }

  segments.forEach((seg, i) => {
    const label = ROUTE_LABELS[seg] ?? seg.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
    const to = i < segments.length - 1 ? "/" + segments.slice(0, i + 1).join("/") : undefined;
    items.push({ label, to });
  });

  return items;
}

export default function Breadcrumb({ items, auto = false, className = "" }: BreadcrumbProps) {
  const location = useLocation();
  const crumbs = items ?? (auto ? autoGenerate(location.pathname) : []);

  if (crumbs.length <= 1) return null;

  return (
    <nav
      aria-label="Breadcrumb"
      className={`flex items-center gap-1.5 flex-wrap ${className}`}
    >
      {crumbs.map((crumb, i) => {
        const isLast = i === crumbs.length - 1;
        return (
          <span key={i} className="flex items-center gap-1.5">
            {i > 0 && (
              <i className="ri-arrow-right-s-line text-xs flex-shrink-0" style={{ color: "var(--color-ink-faint)" }} />
            )}
            {isLast || !crumb.to ? (
              <span
                className="text-xs font-semibold whitespace-nowrap"
                style={{ color: "var(--color-ink)" }}
                aria-current="page"
              >
                {crumb.label}
              </span>
            ) : (
              <Link
                to={crumb.to}
                className="text-xs whitespace-nowrap transition-colors hover:underline"
                style={{ color: "var(--color-ink-faint)" }}
                onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "var(--color-learn)"; }}
                onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = "var(--color-ink-faint)"; }}
              >
                {crumb.label}
              </Link>
            )}
          </span>
        );
      })}
    </nav>
  );
}
