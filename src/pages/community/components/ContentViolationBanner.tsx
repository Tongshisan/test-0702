import type { ScreeningViolation } from "@/lib/contentScreening";
import { getViolationIcon } from "@/lib/contentScreening";

interface Props {
  violations: ScreeningViolation[];
}

export default function ContentViolationBanner({ violations }: Props) {
  if (violations.length === 0) return null;
  return (
    <div className="flex flex-col gap-2 px-4 py-3 rounded-xl" style={{ background: "color-mix(in srgb, var(--color-danger) 10%, transparent)", border: "1px solid color-mix(in srgb, var(--color-danger) 25%, transparent)" }}>
      <div className="flex items-center gap-2">
        <div className="w-5 h-5 flex items-center justify-center flex-shrink-0">
          <i className="ri-shield-cross-line text-sm" style={{ color: "var(--color-danger)" }} />
        </div>
        <p className="text-xs font-bold" style={{ color: "var(--color-danger)" }}>Your post was blocked — please fix the following:</p>
      </div>
      {violations.map((v, i) => (
        <div key={i} className="flex items-start gap-2 pl-7">
          <div className="w-4 h-4 flex items-center justify-center flex-shrink-0 mt-0.5">
            <i className={`${getViolationIcon(v.type)} text-xs`} style={{ color: "color-mix(in srgb, var(--color-danger) 70%, transparent)" }} />
          </div>
          <div>
            <span className="text-xs font-semibold" style={{ color: "color-mix(in srgb, var(--color-danger) 80%, white)" }}>{v.label}: </span>
            <span className="text-xs" style={{ color: "color-mix(in srgb, var(--color-danger) 60%, transparent)" }}>{v.detail}</span>
          </div>
        </div>
      ))}
    </div>
  );
}
