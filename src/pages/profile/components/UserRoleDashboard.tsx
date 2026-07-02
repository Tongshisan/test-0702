/**
 * UserRoleDashboard — shows the user what hub roles they have and when they expire
 */
import { useAuth } from "@/contexts/AuthContext";

const MOD_ROLES = [
  { value: "mod_community", label: "Advocate",       icon: "ri-heart-pulse-line",   color: "var(--color-warning)", hub: "/moderation" },
  { value: "mod_tech",      label: "Tech Mod",        icon: "ri-shield-check-line",  color: "var(--color-success)", hub: "/moderation" },
  { value: "tester",        label: "Tester",          icon: "ri-test-tube-line",     color: "#a78bfa", hub: "/testing" },
  { value: "fact_checker",  label: "Fact Checker",    icon: "ri-microscope-line",    color: "#0ea5e9", hub: "/fact-check" },
  { value: "spec_reviewer", label: "Spec Reviewer",   icon: "ri-database-2-line",    color: "#14b8a6", hub: "/spec-review" },
  { value: "expert",        label: "Expert",          icon: "ri-graduation-cap-line",color: "#f59e0b", hub: null },
];

function formatExpiry(dateStr: string): { label: string; urgent: boolean } {
  const diff = new Date(dateStr).getTime() - Date.now();
  const days = Math.ceil(diff / 86400000);
  if (days <= 0) return { label: "Expired", urgent: true };
  if (days === 1) return { label: "Expires tomorrow", urgent: true };
  if (days <= 7) return { label: `Expires in ${days}d`, urgent: true };
  if (days <= 30) return { label: `Expires in ${days}d`, urgent: false };
  return { label: `Expires ${new Date(dateStr).toLocaleDateString("en-AU", { day: "numeric", month: "short" })}`, urgent: false };
}

export default function UserRoleDashboard() {
  const { profile } = useAuth();
  const roles: string[] = (profile as { roles?: string[] } | null)?.roles ?? [];
  const roleExpiry: Record<string, string> = (profile as { role_expiry?: Record<string, string> } | null)?.role_expiry ?? {};

  const activeRoles = MOD_ROLES.filter((r) => roles.includes(r.value));

  const border = "#e0dbd0";
  const text = "#1c2b1e";
  const textMuted = "#6b7c6e";
  const textFaint = "#a0b0a4";
  const sidebarBg = "#f2ede6";

  if (activeRoles.length === 0) return null;

  return (
    <div className="rounded-2xl overflow-hidden" style={{ border: `1px solid ${border}` }}>
      <div className="flex items-center gap-3 px-5 py-4" style={{ background: sidebarBg, borderBottom: `1px solid ${border}` }}>
        <div className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "rgba(249,115,22,0.1)", border: "1px solid rgba(249,115,22,0.2)" }}>
          <i className="ri-shield-user-line text-sm" style={{ color: "var(--color-warning)" }} />
        </div>
        <div>
          <p className="text-sm font-black" style={{ color: text }}>Your Hub Access</p>
          <p className="text-[10px] mt-0.5" style={{ color: textFaint }}>Roles granted by an admin</p>
        </div>
      </div>

      <div className="p-4 flex flex-col gap-2" style={{ background: "white" }}>
        {activeRoles.map((r) => {
          const expiry = roleExpiry[r.value];
          const expiryInfo = expiry ? formatExpiry(expiry) : null;
          return (
            <div key={r.value} className="flex items-center gap-3 px-3 py-2.5 rounded-xl"
              style={{ background: `${r.color}06`, border: `1px solid ${r.color}20` }}>
              <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${r.color}12` }}>
                <i className={`${r.icon} text-xs`} style={{ color: r.color }} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold" style={{ color: r.color }}>{r.label}</p>
                {expiryInfo ? (
                  <p className="text-[9px] mt-0.5 font-semibold" style={{ color: expiryInfo.urgent ? "#dc2626" : textFaint }}>
                    <i className="ri-time-line mr-0.5" />{expiryInfo.label}
                  </p>
                ) : (
                  <p className="text-[9px] mt-0.5" style={{ color: textFaint }}>No expiry</p>
                )}
              </div>
              {r.hub && (
                <a href={r.hub}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap flex-shrink-0"
                  style={{ background: `${r.color}10`, color: r.color, border: `1px solid ${r.color}25` }}>
                  <i className="ri-external-link-line text-[9px]" />Open Hub
                </a>
              )}
            </div>
          );
        })}
        <p className="text-[10px] mt-1" style={{ color: textFaint }}>
          Contact an admin if you believe your access is incorrect or has expired unexpectedly.
        </p>
      </div>
    </div>
  );
}
