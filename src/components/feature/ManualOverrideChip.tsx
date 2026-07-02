/**
 * ManualOverrideChip — Lets users say "I know this looks wrong, but it's intentional"
 *
 * Clicking adds a user_acknowledged flag to that gap:
 * - Moves it from Active Alerts to collapsed "Acknowledged" section
 * - Changes the annunciator from CHECK to IN (with small "user-confirmed" indicator)
 * - Persists to localStorage so it survives refresh
 */

import { useState, useCallback } from "react";

interface Props {
  gapId: string;
  onAcknowledge: (gapId: string) => void;
}

export default function ManualOverrideChip({ gapId, onAcknowledge }: Props) {
  const [acknowledged, setAcknowledged] = useState(false);

  const handleClick = useCallback(() => {
    setAcknowledged(true);
    onAcknowledge(gapId);
  }, [gapId, onAcknowledge]);

  if (acknowledged) {
    return (
      <span
        className="inline-flex items-center gap-1 text-[9px] font-bold px-2 py-0.5 rounded-full"
        style={{ background: "rgba(22,163,74,0.08)", color: "#16a34a" }}
      >
        <i className="ri-check-line text-[8px]" />
        Confirmed
      </span>
    );
  }

  return (
    <button
      onClick={handleClick}
      className="text-[9px] font-semibold cursor-pointer whitespace-nowrap"
      style={{ color: "#9e9e9e" }}
      title="This is intentional — stop nagging me about it"
    >
      This is intentional
    </button>
  );
}