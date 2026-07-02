/**
 * WattRagCitationChip — Renders inline RAG citation markers as styled chips
 *
 * Citation formats from ask-my-system v5:
 *   [product: Brand Model]
 *   [KB: article-title]
 *   [community_rig: rig-name]
 *   [community_post: post-title]
 *   [marketplace: listing-title]
 *   [ESTIMATED — verify before relying on this]
 */

interface Props {
  sourceType: "product" | "KB" | "community_rig" | "community_post" | "marketplace" | "estimated";
  label: string;
}

const SOURCE_META: Record<Props["sourceType"], { icon: string; color: string; bg: string; tooltip: string }> = {
  product: {
    icon: "ri-shopping-bag-3-line",
    color: "var(--color-success)",
    bg: "rgba(34,197,94,0.08)",
    tooltip: "Verified from product catalog",
  },
  KB: {
    icon: "ri-book-open-line",
    color: "var(--color-build)",
    bg: "rgba(34,139,34,0.08)",
    tooltip: "Expert-written knowledge base article",
  },
  community_rig: {
    icon: "ri-community-line",
    color: "#e8a020",
    bg: "rgba(232,160,32,0.08)",
    tooltip: "Real community build — not expert verified",
  },
  community_post: {
    icon: "ri-chat-3-line",
    color: "#0891b2",
    bg: "rgba(8,145,178,0.08)",
    tooltip: "Community discussion — user opinions",
  },
  marketplace: {
    icon: "ri-store-2-line",
    color: "var(--color-warning)",
    bg: "rgba(245,158,11,0.08)",
    tooltip: "Marketplace listing",
  },
  estimated: {
    icon: "ri-error-warning-line",
    color: "var(--color-ink-faint)",
    bg: "rgba(156,163,175,0.08)",
    tooltip: "Estimated from training data — verify independently",
  },
};

export default function WattRagCitationChip({ sourceType, label }: Props) {
  const meta = SOURCE_META[sourceType];

  return (
    <span
      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-semibold whitespace-nowrap cursor-default align-middle mx-0.5"
      style={{
        background: meta.bg,
        color: meta.color,
        border: `1px solid ${meta.color}20`,
      }}
      title={meta.tooltip}
    >
      <i className={`${meta.icon} text-[9px]`} />
      {label.length > 40 ? `${label.slice(0, 37)}...` : label}
    </span>
  );
}

/**
 * Parse RAG citation markers from text.
 * Returns the text with citation spans replaced by structured citation objects
 * and a clean text without markers.
 */
export function parseRagCitations(
  text: string,
): { cleanText: string; citations: Array<{ sourceType: Props["sourceType"]; label: string; original: string }> } {
  const citations: Array<{ sourceType: Props["sourceType"]; label: string; original: string }> = [];
  let cleanText = text;

  const patterns: Array<{ regex: RegExp; sourceType: Props["sourceType"] }> = [
    { regex: /\[product:\s*([^\]]+)\]/g, sourceType: "product" },
    { regex: /\[KB:\s*([^\]]+)\]/g, sourceType: "KB" },
    { regex: /\[community_rig:\s*([^\]]+)\]/g, sourceType: "community_rig" },
    { regex: /\[community_post:\s*([^\]]+)\]/g, sourceType: "community_post" },
    { regex: /\[marketplace:\s*([^\]]+)\]/g, sourceType: "marketplace" },
    { regex: /\[ESTIMATED\s*[—–-]\s*([^\]]+)\]/g, sourceType: "estimated" },
  ];

  for (const { regex, sourceType } of patterns) {
    cleanText = cleanText.replace(regex, (match, label) => {
      citations.push({ sourceType, label: label.trim(), original: match });
      return ""; // Remove from clean text — rendered as chips instead
    });
  }

  return { cleanText: cleanText.trim(), citations };
}