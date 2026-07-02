interface LegalStatusBadgeProps {
  legalStatus: string;
  maxNights?: number | null;
  permitRequired?: boolean;
  size?: "sm" | "md";
}

const STATUS_CONFIG: Record<string, { label: string; bg: string; text: string; icon: string }> = {
  legal: { label: "Free & Legal", bg: "#dcfce7", text: "#16a34a", icon: "ri-check-line" },
  restricted: { label: "Restricted", bg: "#fef9c3", text: "#ca8a04", icon: "ri-alert-line" },
  prohibited: { label: "Prohibited", bg: "#fee2e2", text: "#dc2626", icon: "ri-close-circle-line" },
  unknown: { label: "Status Unknown", bg: "#f3f4f6", text: "#6b7280", icon: "ri-question-line" },
};

export default function LegalStatusBadge({ legalStatus, maxNights, permitRequired, size = "sm" }: LegalStatusBadgeProps) {
  const cfg = STATUS_CONFIG[legalStatus] ?? STATUS_CONFIG.unknown;
  const isSm = size === "sm";

  return (
    <div className="flex items-center gap-1.5 flex-wrap">
      <span
        className={`inline-flex items-center gap-1 font-bold rounded-full ${isSm ? "text-[9px] px-1.5 py-0.5" : "text-[10px] px-2 py-1"}`}
        style={{ background: cfg.bg, color: cfg.text }}
      >
        <i className={`${cfg.icon} ${isSm ? "text-[8px]" : "text-[10px]"}`} />
        {cfg.label}
      </span>
      {maxNights && maxNights > 0 && (
        <span
          className={`inline-flex items-center gap-1 font-bold rounded-full ${isSm ? "text-[9px] px-1.5 py-0.5" : "text-[10px] px-2 py-1"}`}
          style={{ background: "#fef9c3", color: "#ca8a04" }}
        >
          <i className={`ri-time-line ${isSm ? "text-[8px]" : "text-[10px]"}`} />
          {maxNights}n max
        </span>
      )}
      {permitRequired && (
        <span
          className={`inline-flex items-center gap-1 font-bold rounded-full ${isSm ? "text-[9px] px-1.5 py-0.5" : "text-[10px] px-2 py-1"}`}
          style={{ background: "#dbeafe", color: "#2563eb" }}
        >
          <i className={`ri-file-list-line ${isSm ? "text-[8px]" : "text-[10px]"}`} />
          Permit
        </span>
      )}
    </div>
  );
}