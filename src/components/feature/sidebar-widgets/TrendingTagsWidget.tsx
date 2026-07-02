/**
 * TrendingTagsWidget — Sidebar widget for tag clouds with counts.
 * Standard "Trending" / "Popular Topics" widget for community hubs.
 */

import SidebarWidget from "./SidebarWidget";

interface Tag {
  label: string;
  count?: number;
  href?: string;
}

interface TrendingTagsWidgetProps {
  title?: string;
  icon?: string;
  tags: Tag[];
  color?: string;
}

export default function TrendingTagsWidget({
  title = "Trending",
  icon = "ri-fire-line",
  tags,
  color = "var(--color-connect)",
}: TrendingTagsWidgetProps) {
  return (
    <SidebarWidget title={title} icon={icon}>
      <div className="flex flex-wrap gap-1.5">
        {tags.map((tag, i) => (
          <a
            key={i}
            href={tag.href || "#"}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all hover:opacity-80 cursor-pointer whitespace-nowrap"
            style={{
              background: color + "10",
              color,
              border: `1px solid ${color}20`,
            }}
          >
            {tag.label}
            {tag.count != null && (
              <span
                className="text-[9px] font-bold px-1 py-0.5 rounded-full"
                style={{ background: color + "15" }}
              >
                {tag.count}
              </span>
            )}
          </a>
        ))}
      </div>
    </SidebarWidget>
  );
}