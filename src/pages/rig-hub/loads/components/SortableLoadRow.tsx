import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import LoadRow from "@/pages/rig-hub/loads/components/LoadRow";
import type { LoadItem } from "@/pages/rig-hub/loads/data";

interface Props {
  load: LoadItem;
  color: string;
  voltage?: number;
  onChange: (updated: LoadItem) => void;
  onRemove: () => void;
  disabled?: boolean;
}

export default function SortableLoadRow({ load, color, voltage, onChange, onRemove, disabled }: Props) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: load.id, disabled });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    zIndex: isDragging ? 50 : undefined,
    position: isDragging ? ("relative" as const) : undefined,
  };

  return (
    <div ref={setNodeRef} style={style} className="relative group/sortable">
      {/* Drag handle — shown on hover */}
      {!disabled && (
        <div
          {...attributes}
          {...listeners}
          className="absolute left-0 top-0 bottom-0 w-5 flex items-center justify-center cursor-grab active:cursor-grabbing z-10 opacity-0 group-hover/sortable:opacity-100 transition-opacity"
          style={{ color: "rgba(255,255,255,0.2)" }}
          title="Drag to reorder"
        >
          <i className="ri-draggable text-sm" />
        </div>
      )}
      <div style={!disabled ? { paddingLeft: "20px" } : {}}>
        <LoadRow
          load={load}
          color={color}
          voltage={voltage}
          onChange={onChange}
          onRemove={onRemove}
        />
      </div>
    </div>
  );
}
