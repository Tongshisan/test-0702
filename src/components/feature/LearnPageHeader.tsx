import { Link } from "react-router-dom";

interface Breadcrumb {
  label: string;
  to?: string;
}

interface Stat {
  icon: string;
  value: string;
  label: string;
}

interface Props {
  /** Breadcrumb trail e.g. Learn > Electrical Basics */
  breadcrumbs: Breadcrumb[];
  /** Page title */
  title: string;
  /** Subtitle / description */
  subtitle: string;
  /** Badge label */
  badge?: { label: string; icon: string };
  /** Stats row */
  stats?: Stat[];
  /** Reading progress 0–100 */
  readProgress?: number;
}

export default function LearnPageHeader({
  breadcrumbs,
  title,
  subtitle,
  badge,
  stats,
  readProgress = 0,
}: Props) {
  return (
    <div className="bg-white border-b border-stone-200">
      {/* Thin progress bar at very top */}
      <div className="h-0.5 bg-stone-100">
        <div
          className="h-full transition-all duration-200"
          style={{ width: `${readProgress}%`, background: "var(--color-learn)" }}
        />
      </div>

      <div className="max-w-7xl mx-auto px-6 py-6">
        {/* Breadcrumb */}
        <nav className="flex items-center gap-1.5 mb-4 flex-wrap">
          {breadcrumbs.map((crumb, i) => (
            <span key={i} className="flex items-center gap-1.5">
              {i > 0 && <i className="ri-arrow-right-s-line text-stone-300 text-xs" />}
              {crumb.to ? (
                <Link
                  to={crumb.to}
                  className="text-xs font-medium transition-colors cursor-pointer"
                  style={{ color: "var(--color-learn)" }}
                >
                  {crumb.label}
                </Link>
              ) : (
                <span className="text-xs font-medium text-stone-500">{crumb.label}</span>
              )}
            </span>
          ))}
        </nav>

        <div className="flex flex-col md:flex-row md:items-start gap-4">
          <div className="flex-1">
            {/* Badge */}
            {badge && (
              <div
                className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 mb-3 border"
                style={{ background: "var(--color-learn-10)", borderColor: "var(--color-learn-20)" }}
              >
                <i className={`${badge.icon} text-[10px]`} style={{ color: "var(--color-learn)" }} />
                <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--color-learn)" }}>
                  {badge.label}
                </span>
              </div>
            )}

            {/* Title */}
            <h1 className="text-2xl md:text-3xl font-black text-stone-900 leading-tight mb-2">{title}</h1>

            {/* Subtitle */}
            <p className="text-sm text-stone-500 leading-relaxed max-w-2xl">{subtitle}</p>
          </div>

          {/* Stats */}
          {stats && stats.length > 0 && (
            <div className="flex flex-wrap gap-2 md:flex-col md:items-end md:gap-2 flex-shrink-0">
              {stats.map((s) => (
                <div
                  key={s.label}
                  className="flex items-center gap-2 rounded-lg px-3 py-2 border"
                  style={{ background: "var(--color-learn-10)", borderColor: "var(--color-learn-20)" }}
                >
                  <div className="w-4 h-4 flex items-center justify-center flex-shrink-0">
                    <i className={`${s.icon} text-xs`} style={{ color: "var(--color-learn)" }} />
                  </div>
                  <span className="text-xs font-semibold text-stone-700 whitespace-nowrap">
                    <span className="font-black" style={{ color: "var(--color-learn)" }}>{s.value}</span> {s.label}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
