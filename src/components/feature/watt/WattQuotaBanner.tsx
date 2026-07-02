import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useWattQuota } from "@/hooks/useWattQuota";
import { supabase } from "@/lib/supabase";

interface WattQuotaBannerProps {
  onDismiss?: () => void;
}

function useFoundingBuilderSpots() {
  const [remaining, setRemaining] = useState<number | null>(null);
  useEffect(() => {
    let cancelled = false;
    supabase
      .from("founding_member_spots")
      .select("total_spots, claimed_spots")
      .eq("tier", "builder")
      .maybeSingle()
      .then(({ data }) => {
        if (cancelled) return;
        if (data) setRemaining(data.total_spots - data.claimed_spots);
      });
    return () => { cancelled = true; };
  }, []);
  return remaining;
}

export default function WattQuotaBanner({ onDismiss }: WattQuotaBannerProps) {
  const navigate = useNavigate();
  const quota = useWattQuota();
  const foundingRemaining = useFoundingBuilderSpots();

  // Unlimited users — no banner
  if (quota.isUnlimited) return null;

  const isOut = quota.isExhausted;
  const isNear = quota.isNearLimit && !isOut;
  const isQ3 = !isNear && !isOut && quota.pct >= 66;

  // Show at Q3 (66%), Q5 (near/exhausted), or exhausted
  if (!isQ3 && !isNear && !isOut) return null;

  const accentColor = isOut ? "#dc2626" : isNear ? "#d97706" : "#eab308";
  const bgColor = isOut ? "rgba(220,38,38,0.06)" : isNear ? "rgba(217,119,6,0.06)" : "rgba(234,179,8,0.06)";
  const borderColor = isOut ? "rgba(220,38,38,0.2)" : isNear ? "rgba(217,119,6,0.2)" : "rgba(234,179,8,0.2)";

  const foundingLabel = foundingRemaining !== null
    ? `${foundingRemaining} Founding Builder spots left`
    : "Founding spots available";

  const message = isOut
    ? `You've used all ${quota.limit} free questions this month. Upgrade for unlimited Watt access — no cap, full memory.`
    : isNear
      ? `${quota.remaining} of ${quota.limit} free questions left this month. You're about to run out.`
      : `${quota.remaining} of ${quota.limit} free questions left. Upgrade now to lock in your founding rate before spots fill.`;

  return (
    <div
      className="rounded-xl p-3 mb-3 flex items-start gap-3"
      style={{ background: bgColor, border: `1px solid ${borderColor}` }}
    >
      <div
        className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0"
        style={{ background: isOut ? "rgba(220,38,38,0.1)" : isNear ? "rgba(217,119,6,0.1)" : "rgba(234,179,8,0.1)" }}
      >
        <i
          className={isOut ? "ri-lock-line" : isNear ? "ri-alert-line" : "ri-time-line"}
          style={{ color: accentColor }}
        />
      </div>

      <div className="flex-1 min-w-0">
        <p className="text-xs font-semibold leading-relaxed" style={{ color: accentColor }}>
          {message}
        </p>

        <div className="flex items-center gap-2 mt-2 flex-wrap">
          <button
            onClick={() => navigate("/pricing#founding-member")}
            className="px-3 py-1.5 rounded-lg text-[11px] font-bold text-white cursor-pointer whitespace-nowrap"
            style={{ background: "#22c55e" }}
          >
            {isOut ? "Unlock Unlimited Watt" : "Upgrade Now"}
          </button>
          {foundingRemaining !== null && foundingRemaining <= 150 && (
            <span className="text-[10px] font-bold" style={{ color: foundingRemaining <= 50 ? "#dc2626" : "#d97706" }}>
              {foundingLabel}
            </span>
          )}
        </div>

        {/* Progress bar */}
        <div className="mt-2 h-1 rounded-full overflow-hidden" style={{ background: "color-mix(in srgb, #000 8%, transparent)" }}>
          <div
            className="h-full rounded-full transition-all"
            style={{ width: `${quota.pct}%`, background: accentColor }}
          />
        </div>
        <p className="text-[10px] mt-1" style={{ color: "#a0b0a4" }}>
          {quota.used}/{quota.limit} questions used · Resets 1st of next month
        </p>
      </div>

      {onDismiss && !isOut && (
        <button onClick={onDismiss} className="flex-shrink-0 cursor-pointer" style={{ color: "#a0b0a4" }}>
          <i className="ri-close-line text-sm" />
        </button>
      )}
    </div>
  );
}
