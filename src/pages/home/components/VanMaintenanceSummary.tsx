import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { safeParseJson } from "@/lib/safeStorage";

interface MaintenanceSummary {
  overdueService: number;
  dueSoonService: number;
  expiringWarranties: number;
  renewalsDue: number;
  totalExpenses: number;
  lastFuelDate: string | null;
  rigId: string;
}

interface Props {
  systemId: string;
}

export default function VanMaintenanceSummary({ systemId }: Props) {
  const navigate = useNavigate();
  const [summary, setSummary] = useState<MaintenanceSummary | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(`offgrid_maintenance_v2_${systemId}`);
      if (!raw) return;
      const data = safeParseJson(raw, null) as {
        serviceItems?: Array<{
          next_due_km?: number; next_due_date?: string;
          last_done_km?: number; last_done_date?: string;
          interval_km?: number; interval_months?: number;
        }>;
        warrantyItems?: Array<{ expiry_date: string }>;
        adminItems?: Array<{ renewal_date?: string }>;
        expenses?: Array<{ amount: number; date: string; category: string }>;
        fuelEntries?: Array<{ date: string }>;
        currentKm?: number;
      };

      const currentKm = data.currentKm ?? 0;

      const overdueService = (data.serviceItems ?? []).filter((item) => {
        const kmDue = item.next_due_km ?? (item.last_done_km && item.interval_km ? item.last_done_km + item.interval_km : null);
        const dateDue = item.next_due_date ?? (item.last_done_date && item.interval_months
          ? new Date(new Date(item.last_done_date).getTime() + item.interval_months * 30 * 86400000).toISOString().split("T")[0]
          : null);
        return (kmDue && currentKm > 0 && currentKm >= kmDue) || (dateDue && new Date(dateDue) < new Date());
      }).length;

      const dueSoonService = (data.serviceItems ?? []).filter((item) => {
        const kmDue = item.next_due_km ?? (item.last_done_km && item.interval_km ? item.last_done_km + item.interval_km : null);
        const dateDue = item.next_due_date ?? (item.last_done_date && item.interval_months
          ? new Date(new Date(item.last_done_date).getTime() + item.interval_months * 30 * 86400000).toISOString().split("T")[0]
          : null);
        const kmOverdue = kmDue && currentKm > 0 && currentKm >= kmDue;
        const dateOverdue = dateDue && new Date(dateDue) < new Date();
        if (kmOverdue || dateOverdue) return false;
        const kmDueSoon = kmDue && currentKm > 0 && currentKm >= kmDue - 2000;
        const dateDueSoon = dateDue && new Date(dateDue) < new Date(Date.now() + 60 * 86400000);
        return kmDueSoon || dateDueSoon;
      }).length;

      const expiringWarranties = (data.warrantyItems ?? []).filter((item) => {
        const daysLeft = Math.floor((new Date(item.expiry_date).getTime() - Date.now()) / 86400000);
        return daysLeft >= 0 && daysLeft <= 30;
      }).length;

      const renewalsDue = (data.adminItems ?? []).filter((item) => {
        if (!item.renewal_date) return false;
        const daysLeft = Math.floor((new Date(item.renewal_date).getTime() - Date.now()) / 86400000);
        return daysLeft >= 0 && daysLeft <= 60;
      }).length;

      const totalExpenses = (data.expenses ?? []).reduce((s, e) => s + e.amount, 0);

      const lastFuelEntry = (data.fuelEntries ?? []).sort((a, b) => b.date.localeCompare(a.date))[0];

      setSummary({
        overdueService,
        dueSoonService,
        expiringWarranties,
        renewalsDue,
        totalExpenses,
        lastFuelDate: lastFuelEntry?.date ?? null,
        rigId: systemId,
      });
    } catch { /* ignore */ }
  }, [systemId]);

  if (!summary) return null;

  const hasAlerts = summary.overdueService > 0 || summary.expiringWarranties > 0 || summary.renewalsDue > 0;
  const totalAlerts = summary.overdueService + summary.expiringWarranties + summary.renewalsDue;

  // Don't show if no data at all
  if (summary.totalExpenses === 0 && summary.overdueService === 0 && summary.dueSoonService === 0) return null;

  return (
    <div
      className="rounded-2xl border p-4 cursor-pointer transition-all"
      style={{
        background: hasAlerts ? "color-mix(in srgb, var(--color-danger) 3%, var(--color-card))" : "var(--color-card)",
        borderColor: hasAlerts ? "color-mix(in srgb, var(--color-danger) 20%, transparent)" : "var(--color-surface-border)",
      }}
      onClick={() => navigate(`/rigs/${systemId}?tab=maintenance`)}
      onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = hasAlerts ? "color-mix(in srgb, var(--color-danger) 40%, transparent)" : "var(--color-learn)"; }}
      onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = hasAlerts ? "color-mix(in srgb, var(--color-danger) 20%, transparent)" : "var(--color-surface-border)"; }}
    >
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: hasAlerts ? "color-mix(in srgb, var(--color-danger) 10%, transparent)" : "color-mix(in srgb, var(--color-learn) 10%, transparent)" }}>
            <i className="ri-tools-line text-sm" style={{ color: hasAlerts ? "var(--color-danger)" : "var(--color-learn)" }} />
          </div>
          <p className="text-xs font-extrabold" style={{ color: "var(--color-ink)" }}>Van Maintenance</p>
          {totalAlerts > 0 && (
            <span className="w-5 h-5 flex items-center justify-center rounded-full text-[9px] font-black text-white" style={{ background: "var(--color-danger)" }}>
              {totalAlerts}
            </span>
          )}
        </div>
        <i className="ri-arrow-right-line text-xs" style={{ color: "var(--color-ink-faint)" }} />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {summary.overdueService > 0 && (
          <div className="p-2 rounded-xl" style={{ background: "color-mix(in srgb, var(--color-danger) 8%, transparent)", border: "1px solid color-mix(in srgb, var(--color-danger) 15%, transparent)" }}>
            <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-danger)" }}>Overdue</p>
            <p className="text-base font-black" style={{ color: "var(--color-danger)" }}>{summary.overdueService}</p>
            <p className="text-[9px]" style={{ color: "var(--color-danger)" }}>service items</p>
          </div>
        )}
        {summary.dueSoonService > 0 && (
          <div className="p-2 rounded-xl" style={{ background: "color-mix(in srgb, var(--color-warning) 8%, transparent)", border: "1px solid color-mix(in srgb, var(--color-warning) 15%, transparent)" }}>
            <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-warning)" }}>Due Soon</p>
            <p className="text-base font-black" style={{ color: "var(--color-warning)" }}>{summary.dueSoonService}</p>
            <p className="text-[9px]" style={{ color: "var(--color-warning)" }}>service items</p>
          </div>
        )}
        {summary.expiringWarranties > 0 && (
          <div className="p-2 rounded-xl" style={{ background: "color-mix(in srgb, var(--color-warning) 8%, transparent)", border: "1px solid color-mix(in srgb, var(--color-warning) 15%, transparent)" }}>
            <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-warning)" }}>Warranty</p>
            <p className="text-base font-black" style={{ color: "var(--color-warning)" }}>{summary.expiringWarranties}</p>
            <p className="text-[9px]" style={{ color: "var(--color-warning)" }}>expiring soon</p>
          </div>
        )}
        {summary.totalExpenses > 0 && (
          <div className="p-2 rounded-xl" style={{ background: "var(--color-surface-alt)", border: "1px solid var(--color-surface-border)" }}>
            <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Total Spent</p>
            <p className="text-base font-black" style={{ color: "var(--color-ink)" }}>
              ${summary.totalExpenses.toLocaleString("en-AU", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
            </p>
            <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>all time</p>
          </div>
        )}
      </div>
    </div>
  );
}
