import { type ParsedQuickAdd, formatQuickAddLabel } from "@/lib/quickAddParser";

interface CreateNewCardProps {
  parsed: ParsedQuickAdd;
  categoryColor: string;
  categoryIcon: string;
  categoryLabel: string;
  onConfirm: () => void;
  onEdit: () => void;
}

export default function CreateNewCard({
  parsed,
  categoryColor,
  categoryIcon,
  categoryLabel,
  onConfirm,
  onEdit,
}: CreateNewCardProps) {
  const label = formatQuickAddLabel(parsed);
  const hasSpec = parsed.primaryValue != null && parsed.primaryUnit != null;

  return (
    <div
      className="rounded-xl border p-3.5 space-y-3"
      style={{
        background: `${categoryColor}06`,
        borderColor: `${categoryColor}30`,
      }}
    >
      <div className="flex items-center gap-2">
        <div
          className="w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0"
          style={{ background: `${categoryColor}15` }}
        >
          <i className="ri-add-circle-line text-xs" style={{ color: categoryColor }} />
        </div>
        <p className="text-xs font-bold" style={{ color: categoryColor }}>
          Create new {categoryLabel.toLowerCase()}
        </p>
      </div>

      <div className="flex items-center gap-3">
        <div
          className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0"
          style={{ background: `${categoryColor}12` }}
        >
          <i className={`${categoryIcon} text-sm`} style={{ color: categoryColor }} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold truncate" style={{ color: "var(--color-ink)" }}>
            {label || "Custom entry"}
          </p>
          <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
            {parsed.brand && (
              <span
                className="text-[9px] font-semibold px-1.5 py-0.5 rounded-md"
                style={{ background: `${categoryColor}12`, color: categoryColor }}
              >
                {parsed.brand}
              </span>
            )}
            {hasSpec && (
              <span
                className="text-[9px] font-semibold px-1.5 py-0.5 rounded-md"
                style={{ background: "#6b7c6e12", color: "#6b7c6e" }}
              >
                {parsed.primaryValue}
                {parsed.primaryUnit === "ah" ? "Ah" :
                  parsed.primaryUnit === "watts" ? "W" :
                  parsed.primaryUnit === "amps" ? "A" :
                  parsed.primaryUnit === "va" ? "VA" :
                  parsed.primaryUnit === "volts" ? "V" : ""}
              </span>
            )}
            <span
              className="text-[9px] font-bold px-1.5 py-0.5 rounded-full"
              style={{
                background: parsed.confidence > 0.7 ? "#22c55e12" : parsed.confidence > 0.4 ? "#f59e0b12" : "#ef444412",
                color: parsed.confidence > 0.7 ? "#22c55e" : parsed.confidence > 0.4 ? "#f59e0b" : "#ef4444",
              }}
            >
              {parsed.confidence > 0.7 ? "High confidence" : parsed.confidence > 0.4 ? "Medium confidence" : "Low confidence"}
            </span>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 pt-1">
        <button
          onClick={onConfirm}
          className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer transition-all"
          style={{ background: categoryColor }}
        >
          <i className="ri-check-line" />
          Yep, add it
        </button>
        <button
          onClick={onEdit}
          className="px-3 py-2.5 rounded-xl text-xs font-semibold cursor-pointer transition-all"
          style={{ color: "var(--color-ink-muted)", background: "var(--color-surface-alt)" }}
        >
          Edit details
        </button>
      </div>
    </div>
  );
}