import ModalShell from "@/components/base/ModalShell";
import { type LocationProfile } from "@/lib/systemData";

export type DeleteVariant = "only-location" | "home" | "active" | "normal";

interface DeleteConfirmModalProps {
  isOpen: boolean;
  variant: DeleteVariant;
  profile: LocationProfile | null;
  nextHomeName?: string;
  nextActiveName?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function DeleteConfirmModal({
  isOpen,
  variant,
  profile,
  nextHomeName,
  nextActiveName,
  onConfirm,
  onCancel,
}: DeleteConfirmModalProps) {
  if (variant === "only-location") {
    return (
      <ModalShell
        open={isOpen}
        onClose={onCancel}
        maxWidth="22rem"
        title="Cannot delete"
        icon="ri-error-warning-line"
      >
        <div className="px-5 py-4 space-y-4">
          <div className="p-3 rounded-xl border" style={{ background: "color-mix(in srgb, var(--color-danger) 6%, var(--color-surface))", borderColor: "color-mix(in srgb, var(--color-danger) 20%, var(--color-surface-border))" }}>
            <div className="flex items-start gap-2">
              <i className="ri-error-warning-line text-sm flex-shrink-0 mt-0.5" style={{ color: "var(--color-danger)" }} />
              <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                Every rig needs at least one Home location. You can&apos;t delete your only location.
              </p>
            </div>
          </div>
          <button
            onClick={onCancel}
            className="w-full px-4 py-2.5 rounded-xl text-xs font-bold cursor-pointer"
            style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)" }}
          >
            OK
          </button>
        </div>
      </ModalShell>
    );
  }

  const isHome = variant === "home";
  const isActive = variant === "active";

  let title = "Delete location?";
  let icon = "ri-delete-bin-line";
  let warningMsg = `Are you sure you want to delete "${profile?.name ?? "this location"}"? This cannot be undone.`;

  if (isHome && nextHomeName) {
    title = "Delete Home location?";
    icon = "ri-home-4-line";
    warningMsg = `You're about to delete your Home location. "${nextHomeName}" will automatically become the new Home.`;
  }
  if (isActive && nextActiveName) {
    title = "Delete active location?";
    icon = "ri-map-pin-time-line";
    warningMsg = `This location currently drives your dashboard calculations. "${nextActiveName}" will become the new active location.`;
  }
  if (isHome && isActive && nextHomeName) {
    warningMsg = `"${profile?.name}" is both your Home AND active location. "${nextHomeName}" will take over both roles.`;
  }

  return (
    <ModalShell
      open={isOpen}
      onClose={onCancel}
      maxWidth="22rem"
      title={title}
      icon={icon}
    >
      <div className="px-5 py-4 space-y-4">
        <div className="p-3 rounded-xl border" style={{ background: "color-mix(in srgb, var(--color-warning) 6%, var(--color-surface))", borderColor: "color-mix(in srgb, var(--color-warning) 20%, var(--color-surface-border))" }}>
          <div className="flex items-start gap-2">
            <i className="ri-error-warning-line text-sm flex-shrink-0 mt-0.5" style={{ color: "var(--color-warning)" }} />
            <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{warningMsg}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 pt-1">
          <button
            onClick={onConfirm}
            className="flex-1 flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap"
            style={{ background: "var(--color-danger)" }}
          >
            <i className="ri-delete-bin-line text-[10px]" />Delete
          </button>
          <button
            onClick={onCancel}
            className="px-4 py-2.5 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap"
            style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)" }}
          >
            Cancel
          </button>
        </div>
      </div>
    </ModalShell>
  );
}