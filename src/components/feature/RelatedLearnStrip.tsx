import { Link } from "react-router-dom";

interface LearnLink {
  to: string;
  icon: string;
  label: string;
  sub: string;
}

const LEARN_LINKS: LearnLink[] = [
  { to: "/electrical-basics", icon: "ri-seedling-line", label: "Electrical 101", sub: "Start here — beginner friendly" },
  { to: "/electrical-deep-dive", icon: "ri-microscope-line", label: "Deep Dive", sub: "Complete technical reference" },
  { to: "/guides", icon: "ri-hammer-line", label: "How-To Guides", sub: "Step-by-step build instructions" },
];

interface Props {
  /** The current page path — used to exclude it from the strip */
  currentPage: string;
}

/**
 * A compact "Related Learn" strip shown on troubleshooting, FAQ, and regulations pages.
 * Links to the three core learn pages (excluding the current one).
 */
export default function RelatedLearnStrip({ currentPage }: Props) {
  const links = LEARN_LINKS.filter((l) => l.to !== currentPage);
  if (links.length === 0) return null;

  return (
    <div className="border-b border-stone-200 bg-white">
      <div className="max-w-6xl mx-auto px-4 md:px-6 py-2.5">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-[10px] font-bold uppercase tracking-widest text-stone-400 mr-1 whitespace-nowrap flex-shrink-0">
            Learn More
          </span>
          {links.map((link) => (
            <Link
              key={link.to}
              to={link.to}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap transition-colors hover:bg-stone-100 border border-stone-200"
              style={{ color: "#6b7280" }}
            >
              <i className={`${link.icon} text-[10px]`} style={{ color: "var(--color-learn)" }} />
              {link.label}
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
