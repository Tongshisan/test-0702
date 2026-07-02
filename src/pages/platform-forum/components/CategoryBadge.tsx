import { FORUM_CATEGORIES, type ForumCategory } from "@/mocks/platformForum";

export default function CategoryBadge({ category }: { category: ForumCategory }) {
  const cat = FORUM_CATEGORIES.find((c) => c.id === category);
  if (!cat) return null;
  return (
    <span
      className="inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-full whitespace-nowrap"
      style={{
        background: `${cat.color}12`,
        color: cat.color,
        border: `1px solid ${cat.color}30`,
      }}
    >
      <i className={`${cat.icon} text-[9px]`} />
      {cat.label}
    </span>
  );
}