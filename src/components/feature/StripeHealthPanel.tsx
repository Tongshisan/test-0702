/**
 * StripeHealthPanel — Revenue and subscription health
 */

import type { StripeHealth } from "@/hooks/useEnhancedDiagnostics";

const BG = "#f8f6f1";
const CARD = "#ffffff";
const TEXT = "#1c2b1e";
const FAINT = "#a0b0a4";
const BORDER = "#e0dbd0";
const ACCENT = "#1a5c3a";

interface Props {
  health: StripeHealth | null;
  loading: boolean;
}

export default function StripeHealthPanel({ health, loading }: Props) {
  if (loading) {
    return (
      <div className="rounded-xl border p-4" style={{ background: CARD, borderColor: BORDER }}>
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 border-2 rounded-full animate-spin" style={{ borderColor: `${ACCENT}30`, borderTopColor: ACCENT }} />
          <span className="text-xs" style={{ color: FAINT }}>Loading Stripe health...</span>
        </div>
      </div>
    );
  }

  if (!health) {
    return (
      <div className="rounded-xl border p-4" style={{ background: CARD, borderColor: BORDER }}>
        <p className="text-xs" style={{ color: FAINT }}>Stripe data unavailable</p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border p-4" style={{ background: CARD, borderColor: BORDER }}>
      <div className="flex items-center gap-2 mb-3">
        <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: `${ACCENT}12` }}>
          <i className="ri-bank-card-line text-sm" style={{ color: ACCENT }} />
        </div>
        <p className="text-xs font-bold" style={{ color: TEXT }}>Stripe Revenue</p>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="flex flex-col gap-1 p-2 rounded-lg" style={{ background: BG }}>
          <span className="text-[9px]" style={{ color: FAINT }}>Active Subs</span>
          <span className="text-sm font-bold" style={{ color: ACCENT }}>{health.activeSubscriptions}</span>
        </div>
        <div className="flex flex-col gap-1 p-2 rounded-lg" style={{ background: BG }}>
          <span className="text-[9px]" style={{ color: FAINT }}>Churn Rate</span>
          <span className="text-sm font-bold" style={{ color: health.churnRate > 10 ? "#dc2626" : health.churnRate > 5 ? "#ca8a04" : "#16a34a" }}>
            {health.churnRate}%
          </span>
        </div>
        <div className="flex flex-col gap-1 p-2 rounded-lg" style={{ background: BG }}>
          <span className="text-[9px]" style={{ color: FAINT }}>Failed Payments</span>
          <span className="text-sm font-bold" style={{ color: health.failedPaymentRate > 5 ? "#dc2626" : "#16a34a" }}>
            {health.failedPaymentRate}%
          </span>
        </div>
        <div className="flex flex-col gap-1 p-2 rounded-lg" style={{ background: BG }}>
          <span className="text-[9px]" style={{ color: FAINT }}>Trial Conversion</span>
          <span className="text-sm font-bold" style={{ color: health.trialConversionRate > 30 ? "#16a34a" : "#ca8a04" }}>
            {health.trialConversionRate}%
          </span>
        </div>
      </div>
    </div>
  );
}