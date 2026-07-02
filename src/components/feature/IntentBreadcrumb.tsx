/**
 * IntentBreadcrumb — Contextual "you arrived here from wizard" trail
 *
 * Shows on tool pages (/trip-planner, /diagnose, /monitoring-connect)
 * when user was routed there from the wizard via ?fromWizard=true.
 *
 * Displays:
 *   "Here because you just saved [Rig Name] → [Back to rig]"
 *
 * Dismissible. Persists until:
 *   - User manually dismisses
 *   - User clicks "Back to rig"
 *   - 30 seconds pass (auto-expires)
 *
 * Accessibility: role="navigation", aria-label for screen readers
 */

import { useState, useEffect, useCallback } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { useActiveRig } from "@/hooks/useActiveRig";

interface IntentBreadcrumbProps {
  /** Optional: override the label for the source page */
  sourceLabel?: string;
}

export default function IntentBreadcrumb({ sourceLabel }: IntentBreadcrumbProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { allRigs } = useActiveRig();
  const [visible, setVisible] = useState(false);
  const [rigName, setRigName] = useState<string | null>(null);
  const [rigId, setRigId] = useState<string | null>(null);

  useEffect(() => {
    const fromWizard = searchParams.get("fromWizard") === "true";
    const id = searchParams.get("rigId");
    if (!fromWizard) return;

    setVisible(true);

    if (id) {
      setRigId(id);
      const found = allRigs.find((r) => r.id === id);
      setRigName(found?.name ?? null);
    }

    // Auto-expire after 30 seconds
    const timer = setTimeout(() => dismiss(), 30000);
    return () => clearTimeout(timer);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, allRigs]);

  const dismiss = useCallback(() => {
    setVisible(false);
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.delete("fromWizard");
      return next;
    }, { replace: true });
  }, [setSearchParams]);

  const handleGoToRig = useCallback(() => {
    dismiss();
    if (rigId) {
      navigate(`/rigs/${rigId}`);
    } else {
      navigate("/rigs");
    }
  }, [dismiss, navigate, rigId]);

  if (!visible) return null;

  return (
    <div
      className="flex items-center gap-3 px-4 py-2.5 rounded-xl border mb-4"
      style={{
        background: "color-mix(in srgb, var(--color-learn) 4%, var(--color-surface))",
        borderColor: "color-mix(in srgb, var(--color-learn) 18%, var(--color-border))",
      }}
      role="navigation"
      aria-label="Arrived from wizard context"
    >
      <i className="ri-magic-line text-sm flex-shrink-0" style={{ color: "var(--color-learn)" }} aria-hidden="true" />
      <p className="text-[11px] flex-1 min-w-0 leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
        {sourceLabel
          ? <span>{sourceLabel}</span>
          : (
            <>
              Here because you just saved{" "}
              {rigName
                ? <strong style={{ color: "var(--color-ink)" }}>{rigName}</strong>
                : "your rig"}
            </>
          )
        }
      </p>
      <div className="flex items-center gap-1.5 flex-shrink-0">
        <button
          onClick={handleGoToRig}
          className="flex items-center gap-1 text-[11px] font-bold cursor-pointer whitespace-nowrap hover:underline"
          style={{ color: "var(--color-learn)" }}
          aria-label={`Go back to rig${rigName ? `: ${rigName}` : ""}`}
        >
          <i className="ri-arrow-left-line text-[10px]" aria-hidden="true" />
          Back to rig
        </button>
        <button
          onClick={dismiss}
          className="w-6 h-6 flex items-center justify-center rounded-md cursor-pointer hover:opacity-60 transition-opacity"
          style={{ color: "var(--color-ink-faint)" }}
          aria-label="Dismiss breadcrumb"
        >
          <i className="ri-close-line text-xs" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}