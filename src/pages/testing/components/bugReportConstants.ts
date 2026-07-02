export type BugPriority = "critical" | "high" | "medium" | "low";
export type BugStatus = "open" | "investigating" | "fixed" | "wont_fix" | "duplicate";

export interface BugReport {
  id: string;
  filed_by: string | null;
  filed_by_email: string | null;
  filed_by_name: string | null;
  page_url: string;
  page_path: string;
  title: string;
  description: string;
  steps_to_reproduce: string | null;
  priority: BugPriority;
  status: BugStatus;
  tester_role: string | null;
  tester_simulated_role: string | null;
  browser_info: string | null;
  screen_size: string | null;
  admin_notes: string | null;
  resolved_at: string | null;
  created_at: string;
}

export const PRIORITY_CONFIG: Record<BugPriority, { label: string; color: string; bg: string; border: string; icon: string }> = {
  critical: { label: "Critical", color: "var(--color-danger)",  bg: "color-mix(in srgb, var(--color-danger) 8%, transparent)",  border: "color-mix(in srgb, var(--color-danger) 25%, transparent)",  icon: "ri-alarm-warning-line" },
  high:     { label: "High",     color: "var(--color-warning)", bg: "color-mix(in srgb, var(--color-warning) 8%, transparent)", border: "color-mix(in srgb, var(--color-warning) 25%, transparent)", icon: "ri-error-warning-line" },
  medium:   { label: "Medium",   color: "var(--color-caution)", bg: "color-mix(in srgb, var(--color-caution) 8%, transparent)", border: "color-mix(in srgb, var(--color-caution) 25%, transparent)", icon: "ri-alert-line" },
  low:      { label: "Low",      color: "#a0b0a4", bg: "rgba(160,176,164,0.1)", border: "rgba(160,176,164,0.3)", icon: "ri-information-line" },
};

export const STATUS_CONFIG: Record<BugStatus, { label: string; color: string; bg: string; border: string; icon: string }> = {
  open:          { label: "Open",          color: "var(--color-danger)",  bg: "color-mix(in srgb, var(--color-danger) 8%, transparent)",   border: "color-mix(in srgb, var(--color-danger) 20%, transparent)",   icon: "ri-record-circle-line" },
  investigating: { label: "Investigating", color: "var(--color-warning)", bg: "color-mix(in srgb, var(--color-warning) 8%, transparent)",  border: "color-mix(in srgb, var(--color-warning) 20%, transparent)",  icon: "ri-search-eye-line" },
  fixed:         { label: "Fixed",         color: "var(--color-success)", bg: "color-mix(in srgb, var(--color-success) 8%, transparent)",   border: "color-mix(in srgb, var(--color-success) 20%, transparent)",   icon: "ri-checkbox-circle-line" },
  wont_fix:      { label: "Won't Fix",     color: "#a0b0a4", bg: "rgba(160,176,164,0.1)",  border: "rgba(160,176,164,0.3)", icon: "ri-close-circle-line" },
  duplicate:     { label: "Duplicate",     color: "#a78bfa", bg: "rgba(167,139,250,0.08)", border: "rgba(167,139,250,0.2)", icon: "ri-file-copy-line" },
};

export function timeSince(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}