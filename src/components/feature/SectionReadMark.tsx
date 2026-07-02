/**
 * SectionReadMark — a subtle checkmark that appears on a section heading
 * after the user has scrolled past it. Persists in localStorage.
 *
 * Usage: wrap the section heading text with this component.
 * The parent section must have an id matching the sectionId prop.
 */
interface Props {
  /** Whether this section has been read */
  isRead: boolean;
  /** Optional extra className for the wrapper */
  className?: string;
  children: React.ReactNode;
}

export default function SectionReadMark({ isRead, className = "", children }: Props) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      {children}
      {isRead && (
        <span
          className="inline-flex items-center justify-center w-5 h-5 rounded-full flex-shrink-0 transition-all"
          style={{ background: "color-mix(in srgb, var(--color-success) 12%, transparent)", border: "1px solid color-mix(in srgb, var(--color-success) 25%, transparent)" }}
          title="Section read"
        >
          <i className="ri-check-line text-[10px]" style={{ color: "var(--color-success)" }} />
        </span>
      )}
    </span>
  );
}
