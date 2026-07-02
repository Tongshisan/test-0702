/**
 * PersistentNBABanner — Ultra-minimal strip showing the single
 * highest-priority gap. No icon, no button, no dismiss. Just text.
 */

interface Props {
  headline: string;
  color?: string;
}

export default function PersistentNBABanner({
  headline,
  color = "#b87d1a",
}: Props) {
  return (
    <div
      className="px-4 md:px-6 py-1.5 border-b flex items-center"
      style={{ background: `${color}06`, borderColor: `${color}15` }}
    >
      <span className="text-[11px] font-medium truncate" style={{ color }}>
        {headline}
      </span>
    </div>
  );
}