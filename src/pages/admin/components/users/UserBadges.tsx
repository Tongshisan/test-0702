import { UserRow, UserRole, ROLE_META, TIER_META, getSubscriptionTier } from "./types";

export function Avatar({ user, size = 8, accent }: { user: Pick<UserRow, "avatar_url" | "display_name" | "email">; size?: number; accent: string }) {
  const initials = (user.display_name || user.email).charAt(0).toUpperCase();
  if (user.avatar_url) {
    return <img src={user.avatar_url} alt="" className={`w-${size} h-${size} rounded-full object-cover flex-shrink-0`} loading="lazy" />;
  }
  return (
    <div
      className={`w-${size} h-${size} rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0`}
      style={{ background: `${accent}18`, color: accent }}
    >
      {initials}
    </div>
  );
}

export function RolePill({ role }: { role: UserRole }) {
  const m = ROLE_META[role] ?? ROLE_META.free;
  return (
    <span
      className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full whitespace-nowrap"
      style={{ background: m.bg, color: m.color, border: `1px solid ${m.border}` }}
    >
      <i className={`${m.icon} text-[9px]`} />
      {m.label}
    </span>
  );
}

export function TierPill({ user }: { user: UserRow }) {
  if (user.is_founding_member) {
    return (
      <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full whitespace-nowrap"
        style={{ background: "rgba(234,179,8,0.12)", color: "#b45309", border: "1px solid rgba(234,179,8,0.3)" }}>
        <i className="ri-vip-crown-line text-[9px]" />
        Founding {user.founding_number ? `#${user.founding_number}` : ""}
      </span>
    );
  }
  const tier = getSubscriptionTier(user);
  if (tier === "scout") return null;
  const m = TIER_META[tier];
  if (!m) return null;
  return (
    <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full whitespace-nowrap"
      style={{ background: m.bg, color: m.color, border: `1px solid ${m.color}30` }}>
      <i className="ri-vip-diamond-line text-[9px]" />
      {m.label}
    </span>
  );
}

export function StatusBadge({ user }: { user: UserRow }) {
  const isMuted = user.muted_until && new Date(user.muted_until) > new Date();
  if (user.is_suspended) return <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)] text-[var(--color-danger)] border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] whitespace-nowrap">Suspended</span>;
  if (isMuted) return <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-[color-mix(in_srgb,var(--color-warning)_10%,transparent)] text-[var(--color-warning)] border border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)] whitespace-nowrap">Muted</span>;
  return null;
}
