export type UserRole = "scout" | "builder" | "traveller" | "vanlifer" | "fleet" | "installer" | "admin";

export interface RoleAuditEntry {
  id: string;
  target_user_id: string;
  admin_user_id: string | null;
  action: "grant" | "revoke" | "expire" | "primary_role_change";
  role_value: string;
  expires_at: string | null;
  note: string | null;
  created_at: string;
  admin_display_name?: string | null;
}

export interface RoleInvitation {
  id: string;
  email: string;
  roles: string[];
  invited_by: string | null;
  token: string;
  expires_at: string;
  accepted_at: string | null;
  accepted_by: string | null;
  note: string | null;
  created_at: string;
}

export const EXPIRY_OPTIONS = [
  { value: 7,   label: "7 days" },
  { value: 14,  label: "14 days" },
  { value: 30,  label: "30 days" },
  { value: 60,  label: "60 days" },
  { value: 90,  label: "90 days" },
  { value: 180, label: "6 months" },
  { value: 0,   label: "No expiry" },
];
export type TierFilter = "all" | "scout" | "builder" | "traveller" | "vanlifer" | "founding";
export type DrawerTab = "overview" | "rig" | "activity" | "adoption" | "roles" | "account" | "impersonate";

export const MOD_ROLES = [
  { value: "mod_community", label: "Advocate",       icon: "ri-heart-pulse-line",   color: "#f97316" },
  { value: "mod_tech",      label: "Tech Mod",        icon: "ri-shield-check-line",  color: "#22c55e" },
  { value: "tester",        label: "Tester",          icon: "ri-test-tube-line",     color: "#a78bfa" },
  { value: "fact_checker",  label: "Fact Checker",    icon: "ri-microscope-line",    color: "#0ea5e9" },
  { value: "spec_reviewer", label: "Spec Reviewer",   icon: "ri-database-2-line",    color: "#14b8a6" },
  { value: "expert",        label: "Expert",          icon: "ri-graduation-cap-line",color: "#f59e0b" },
];

export const ALL_ROLES: UserRole[] = ["scout", "builder", "traveller", "vanlifer", "fleet", "installer", "admin"];

export const ROLE_META: Record<UserRole, { label: string; icon: string; color: string; bg: string; border: string }> = {
  admin:     { label: "Admin",      icon: "ri-shield-user-line",  color: "#dc2626", bg: "rgba(220,38,38,0.08)",   border: "rgba(220,38,38,0.2)" },
  installer: { label: "Installer",  icon: "ri-tools-line",        color: "#1e6b7a", bg: "rgba(30,107,122,0.08)",  border: "rgba(30,107,122,0.2)" },
  fleet:     { label: "Fleet",      icon: "ri-shield-star-line",  color: "#7c3aed", bg: "rgba(124,58,237,0.08)",  border: "rgba(124,58,237,0.2)" },
  vanlifer:  { label: "Vanlifer",   icon: "ri-vip-crown-line",    color: "#c9a227", bg: "rgba(201,162,39,0.08)",  border: "rgba(201,162,39,0.2)" },
  traveller: { label: "Traveller",  icon: "ri-road-map-line",     color: "#f97316", bg: "rgba(249,115,22,0.08)",  border: "rgba(249,115,22,0.2)" },
  builder:   { label: "Builder",    icon: "ri-hammer-line",       color: "#1a5c3a", bg: "rgba(26,92,58,0.08)",    border: "rgba(26,92,58,0.2)" },
  scout:     { label: "Scout",      icon: "ri-compass-3-line",    color: "#6b7c6e", bg: "rgba(107,124,110,0.08)", border: "rgba(107,124,110,0.2)" },
};

export const TIER_META: Record<string, { label: string; color: string; bg: string }> = {
  vanlifer:  { label: "Vanlifer",  color: "#16a34a", bg: "rgba(22,163,74,0.1)" },
  builder:   { label: "Builder",   color: "#0ea5e9", bg: "rgba(14,165,233,0.1)" },
  traveller: { label: "Traveller", color: "#f59e0b", bg: "rgba(245,158,11,0.1)" },
  scout:     { label: "Scout",     color: "#6b7c6e", bg: "rgba(107,124,110,0.1)" },
};

export interface UserRow {
  id: string;
  email: string;
  display_name: string | null;
  role: UserRole;
  roles: string[];
  created_at: string;
  updated_at: string;
  last_sign_in_at: string | null;
  last_login_at: string | null;
  confirmed_at: string | null;
  is_suspended: boolean | null;
  muted_until: string | null;
  mute_reason: string | null;
  warning_count: number | null;
  community_points_total: number | null;
  contributor_level: string | null;
  stripe_subscription_status: string | null;
  stripe_subscription_tier: string | null;
  stripe_customer_id: string | null;
  stripe_subscription_id: string | null;
  is_founding_member: boolean | null;
  founding_tier: string | null;
  founding_number: number | null;
  avatar_url: string | null;
  bio: string | null;
  suburb: string | null;
  state: string | null;
  country: string | null;
  watt_questions_used: number | null;
  watt_questions_reset_at: string | null;
  questions_this_month: number | null;
  questions_month_reset_at: string | null;
  referral_code: string | null;
  referred_by: string | null;
  metadata: Record<string, unknown> | null;
  knowledge_level: string | null;
  tester_trust_score: number | null;
  tester_cases_run: number | null;
  tester_accuracy_rate: number | null;
  system_count: number;
  load_count: number;
  journal_count: number;
  features_used: number;
  role_expiry: Record<string, string> | null;
  stripe_current_period_end: string | null;
}

export interface UserSystem {
  id: string;
  name: string;
  system_type: string;
  system_color: string;
  voltage: string;
  vehicle_make: string | null;
  vehicle_model: string | null;
  vehicle_year: number | null;
  vehicle_color: string | null;
  build_status: string | null;
  primary_use: string | null;
  location_name: string | null;
  saved_at: string;
}

export interface DrawerState {
  user: UserRow;
  systems: UserSystem[];
  loading: boolean;
  activeTab: DrawerTab;
}

export type SortKey = "created_at" | "last_sign_in_at" | "system_count" | "email" | "community_points_total" | "features_used";

export function getSubscriptionTier(user: UserRow): string {
  if (user.is_founding_member) return "founding";
  const s = user.stripe_subscription_status;
  if (s === "active" || s === "trialing") {
    const tier = user.stripe_subscription_tier;
    if (tier === "vanlifer") return "vanlifer";
    if (tier === "traveller") return "traveller";
    return "builder";
  }
  return "scout";
}

export function formatDate(date: string | null) {
  if (!date) return "—";
  return new Date(date).toLocaleDateString("en-AU", { month: "short", day: "numeric", year: "numeric" });
}

export function formatRelative(date: string | null) {
  if (!date) return "Never";
  const diff = Date.now() - new Date(date).getTime();
  const days = Math.floor(diff / 86400000);
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days}d ago`;
  if (days < 30) return `${Math.floor(days / 7)}w ago`;
  if (days < 365) return `${Math.floor(days / 30)}mo ago`;
  return `${Math.floor(days / 365)}y ago`;
}

export interface PaletteProps {
  accent: string;
  border: string;
  text: string;
  textMuted: string;
  textFaint: string;
  cardBg: string;
  sidebarBg?: string;
}
