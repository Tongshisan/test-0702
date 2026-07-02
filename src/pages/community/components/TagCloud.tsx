import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";

interface Tag {
  name: string;
  usage_count: number;
  is_preset: boolean;
}

interface Props {
  selectedTag: string | null;
  onSelectTag: (tag: string | null) => void;
}

export default function TagCloud({ selectedTag, onSelectTag }: Props) {
  const [tags, setTags] = useState<Tag[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase
      .from("community_tags")
      .select("name, usage_count, is_preset")
      .eq("is_blocked", false)
      .or("usage_count.gte.3,is_preset.eq.true")
      .order("usage_count", { ascending: false })
      .limit(40)
      .then(({ data }) => {
        setTags((data as Tag[]) ?? []);
        setLoading(false);
      });
  }, []);

  if (loading) {
    return (
      <div className="flex flex-wrap gap-1.5">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="h-6 rounded-full animate-pulse" style={{ width: `${40 + Math.random() * 40}px`, background: "#e0dbd0" }} />
        ))}
      </div>
    );
  }

  if (tags.length === 0) return null;

  const maxCount = Math.max(...tags.map((t) => t.usage_count), 1);
  const minCount = Math.min(...tags.map((t) => t.usage_count), 1);

  // Scale font size between 10px and 15px based on usage
  const getSize = (count: number): string => {
    if (maxCount === minCount) return "text-[11px]";
    const ratio = (count - minCount) / (maxCount - minCount);
    if (ratio > 0.75) return "text-[14px] font-bold";
    if (ratio > 0.5) return "text-[12px] font-semibold";
    if (ratio > 0.25) return "text-[11px]";
    return "text-[10px]";
  };

  const getTextColor = (count: number): string => {
    const ratio = (count - minCount) / Math.max(maxCount - minCount, 1);
    if (ratio > 0.75) return "#6b7c6e";
    if (ratio > 0.5) return "#8a9e8e";
    if (ratio > 0.25) return "#a0b0a4";
    return "#b8c4bc";
  };

  return (
    <div className="flex flex-wrap gap-1.5">
      {tags.map((tag) => {
        const isSelected = selectedTag === tag.name;
        return (
          <button
            key={tag.name}
            onClick={() => onSelectTag(isSelected ? null : tag.name)}
            title={`${tag.usage_count} question${tag.usage_count !== 1 ? "s" : ""}`}
            className={`px-3 py-1.5 rounded-full border transition-all cursor-pointer whitespace-nowrap min-h-[36px] ${getSize(tag.usage_count)}`}
            style={isSelected
              ? { background: "color-mix(in srgb, var(--color-learn) 10%, transparent)", borderColor: "color-mix(in srgb, var(--color-learn) 25%, transparent)", color: "var(--color-learn)" }
              : { background: "#f8f6f1", borderColor: "#e0dbd0", color: getTextColor(tag.usage_count) }}
            onMouseEnter={(e) => { if (!isSelected) { (e.currentTarget as HTMLElement).style.borderColor = "#c0bdb5"; (e.currentTarget as HTMLElement).style.color = "#6b7c6e"; } }}
            onMouseLeave={(e) => { if (!isSelected) { (e.currentTarget as HTMLElement).style.borderColor = "#e0dbd0"; (e.currentTarget as HTMLElement).style.color = getTextColor(tag.usage_count); } }}
          >
            {tag.name}
            {tag.usage_count > 1 && (
              <span className="ml-1 text-[9px]" style={{ color: isSelected ? "rgba(45,106,79,0.6)" : "#b8c4bc" }}>
                {tag.usage_count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
