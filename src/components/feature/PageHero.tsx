import { buildHeroStyle } from "@/lib/heroStyle";

interface PageHeroProps {
  /** Accent colour — CSS var reference or raw hex */
  accentColor: string;
  children: React.ReactNode;
  className?: string;
  bottomBorder?: boolean;
}

/**
 * PageHero — Learn-grade hero wrapper for non-hub pages.
 * Gives any page the same warm gradient + accent blob treatment as the Learn Hub.
 */
export default function PageHero({
  accentColor,
  children,
  className = "",
  bottomBorder = true,
}: PageHeroProps) {
  const style = buildHeroStyle(accentColor);

  return (
    <div
      className={`relative overflow-hidden ${className}`}
      style={{
        background: style.heroBg,
        borderBottom: bottomBorder ? `1px solid ${style.borderColor}` : undefined,
      }}
    >
      <div
        className="absolute inset-0 pointer-events-none"
        style={{ background: style.dot1 }}
      />
      <div
        className="absolute inset-0 pointer-events-none"
        style={{ background: style.dot2 }}
      />
      <div className="relative z-10">{children}</div>
    </div>
  );
}