/**
 * RoleDashboardMobileNav
 * A horizontal scrollable tab strip for role dashboards on mobile.
 * Replaces the sidebar on small screens.
 */

interface NavItem {
  id: string;
  label: string;
  icon: string;
  badge?: number;
  badgeColor?: "red" | "amber" | "accent";
}

interface Props {
  items: NavItem[];
  activeTab: string;
  onSwitch: (tab: string) => void;
  accent: string;
  border: string;
  text: string;
  textMuted: string;
}

export default function RoleDashboardMobileNav({ items, activeTab, onSwitch, accent, border, text, textMuted }: Props) {
  return (
    <div
      className="md:hidden sticky top-[62px] z-30 flex items-center gap-1 overflow-x-auto px-4 py-2 scrollbar-hide"
      style={{ background: "#f2ede6", borderBottom: `1px solid ${border}` }}
    >
      {items.map((item) => {
        const isActive = activeTab === item.id;
        return (
          <button
            key={item.id}
            onClick={() => onSwitch(item.id)}
            className="relative flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap flex-shrink-0"
            style={isActive
              ? { backgroundColor: `${accent}15`, color: accent, border: `1px solid ${accent}25` }
              : { color: textMuted, border: "1px solid transparent", background: "transparent" }
            }
          >
            <i className={`${item.icon} text-xs`} style={{ color: isActive ? accent : textMuted }} />
            <span>{item.label}</span>
            {item.badge && item.badge > 0 && (
              <span
                className="text-[8px] font-black px-1 py-0.5 rounded-full whitespace-nowrap"
                style={item.badgeColor === "red"
                  ? { background: "rgba(239,68,68,0.15)", color: "#dc2626" }
                  : item.badgeColor === "accent"
                    ? { background: `${accent}15`, color: accent }
                    : { background: "rgba(245,158,11,0.15)", color: "#d97706" }
                }
              >
                {item.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
