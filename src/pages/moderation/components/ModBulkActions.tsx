/**
 * Reusable bulk action bar — appears when items are selected.
 * Used by ModPendingTab and ModFlagsTab.
 */
interface BulkActionsBarProps {
  selectedCount: number;
  onSelectAll: () => void;
  onClearSelection: () => void;
  actions: { label: string; icon: string; color: string; bg: string; border: string; onClick: () => void; loading?: boolean }[];
  accent: string;
  border: string;
  text: string;
  textMuted: string;
}

export default function BulkActionsBar({
  selectedCount, onSelectAll, onClearSelection, actions, accent, border, text, textMuted,
}: BulkActionsBarProps) {
  if (selectedCount === 0) return null;
  return (
    <div
      className="flex items-center gap-3 px-4 py-3 rounded-xl flex-wrap"
      style={{ background: `${accent}08`, border: `1px solid ${accent}25` }}
    >
      <div className="flex items-center gap-2">
        <div className="w-5 h-5 flex items-center justify-center rounded-md flex-shrink-0" style={{ background: `${accent}20`, border: `1px solid ${accent}30` }}>
          <i className="ri-checkbox-multiple-line text-[10px]" style={{ color: accent }} />
        </div>
        <span className="text-xs font-bold" style={{ color: text }}>{selectedCount} selected</span>
      </div>
      <div className="flex items-center gap-2 flex-wrap">
        {actions.map((action) => (
          <button
            key={action.label}
            onClick={action.onClick}
            disabled={action.loading}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer disabled:opacity-50 whitespace-nowrap transition-all"
            style={{ background: action.bg, border: `1px solid ${action.border}`, color: action.color }}
          >
            {action.loading
              ? <i className="ri-loader-4-line animate-spin text-xs" />
              : <i className={`${action.icon} text-xs`} />
            }
            {action.label}
          </button>
        ))}
      </div>
      <button
        onClick={onClearSelection}
        className="ml-auto flex items-center gap-1 text-xs cursor-pointer whitespace-nowrap"
        style={{ color: textMuted }}
      >
        <i className="ri-close-line text-xs" />Clear
      </button>
    </div>
  );
}
