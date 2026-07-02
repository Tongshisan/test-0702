/**
 * SaveResultToSystemV2 — Enhanced tool-to-rig write-back
 *
 * When someone runs a calculation and saves the result, this component:
 * 1. Logs a journal entry (original behavior)
 * 2. Optionally writes the result back into the rig's existingComponents
 *
 * This makes the rig the single source of truth for component inventory.
 */

import { useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { useActiveRig } from "@/hooks/useActiveRig";
import { useToast } from "@/contexts/ToastContext";
import { getDisplayName, upsertSystemAsync } from "@/lib/systemData";
import type { OffGridSystem } from "@/lib/systemData";

export type WriteBackComponent =
  | "battery"
  | "panels"
  | "inverter"
  | "mppt"
  | "dcdc"
  | "loads"
  | "wire_run"
  | "trip_plan"
  | "panel_tilt"
  | null;

interface Props {
  toolLabel: string;
  resultSummary: string;
  resultData?: Record<string, unknown>;
  /** If provided, also writes the result into the rig's existingComponents */
  writeBack?: {
    component: WriteBackComponent;
    /** The payload to merge into existingComponents[component] */
    payload: Record<string, unknown>;
    /** Human description of what will be updated */
    description: string;
  };
}

export default function SaveResultToSystem({
  toolLabel,
  resultSummary,
  resultData,
  writeBack,
}: Props) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { activeRig, setActiveRig } = useActiveRig();
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [writeBackEnabled, setWriteBackEnabled] = useState(!!writeBack);

  const rigName = activeRig ? getDisplayName(activeRig) : "your rig";

  const handleSave = useCallback(async () => {
    if (!user || !activeRig) return;
    setSaving(true);

    const bodyContent = `**${toolLabel} Result** — ${new Date().toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" })}\n\n${resultSummary}${resultData ? `\n\n\`\`\`json\n${JSON.stringify(resultData, null, 2)}\n\`\`\`` : ""}`;

    // 1. Always save journal entry
    const { error: journalError } = await supabase.from("build_journal_entries").insert({
      user_id: user.id,
      system_id: activeRig.id,
      title: `${toolLabel} Result`,
      body: bodyContent,
      entry_type: "note",
      entry_date: new Date().toISOString().split("T")[0],
    });

    if (journalError) {
      setSaving(false);
      showToast("Failed to save result", "error");
      return;
    }

    // 2. Optionally write back to rig components
    if (writeBackEnabled && writeBack) {
      const updatedRig = buildUpdatedRig(activeRig, writeBack.component, writeBack.payload);
      if (updatedRig) {
        try {
          await upsertSystemAsync(updatedRig);
          setActiveRig(updatedRig);
          showToast(`${writeBack.description} updated in ${rigName}`, "success");
        } catch (err) {
          console.error("Write-back failed:", err);
          showToast("Journal saved, but rig update failed", "warning");
        }
      }
    } else {
      showToast(`Saved to ${rigName}`, "success");
    }

    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 4000);
  }, [user, activeRig, toolLabel, resultSummary, resultData, writeBack, writeBackEnabled, rigName, showToast, setActiveRig]);

  if (!user || !activeRig) return null;

  return (
    <div className="flex items-center gap-2">
      {writeBack && (
        <label className="flex items-center gap-1.5 text-[10px] cursor-pointer select-none" style={{ color: "var(--color-ink-faint)" }}>
          <input
            type="checkbox"
            checked={writeBackEnabled}
            onChange={(e) => setWriteBackEnabled(e.target.checked)}
            className="cursor-pointer"
          />
          Update rig
        </label>
      )}
      <button
        onClick={handleSave}
        disabled={saving || saved}
        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-all cursor-pointer whitespace-nowrap disabled:opacity-60"
        style={saved
          ? { borderColor: "color-mix(in srgb, var(--color-learn) 30%, transparent)", background: "color-mix(in srgb, var(--color-learn) 8%, transparent)", color: "var(--color-learn)" }
          : { borderColor: "#e0dbd0", background: "#f8f6f1", color: "#6b7c6e" }
        }
      >
        {saving ? (
          <><i className="ri-loader-4-line animate-spin text-xs" />Saving...</>
        ) : saved ? (
          <><i className="ri-checkbox-circle-fill text-xs" />Saved to {rigName}</>
        ) : (
          <><i className="ri-save-line text-xs" />Save to {rigName}</>
        )}
      </button>
    </div>
  );
}

/**
 * Merge calculator result into the rig's existingComponents.
 * Returns a new rig object or null if no change needed.
 */
function buildUpdatedRig(
  rig: OffGridSystem,
  component: WriteBackComponent,
  payload: Record<string, unknown>,
): OffGridSystem | null {
  const ec = { ...rig.existingComponents };
  let ai = (rig as Record<string, unknown>).atomicInventory as Record<string, unknown> | undefined;

  switch (component) {
    case "battery":
      ec.battery = { ...(ec.battery ?? {}), ...payload };
      break;
    case "panels":
      ec.panels = { ...(ec.panels ?? {}), ...payload };
      break;
    case "inverter":
      ec.inverter = { ...(ec.inverter ?? {}), ...payload };
      break;
    case "mppt":
      ec.mppt = { ...(ec.mppt ?? {}), ...payload };
      break;
    case "dcdc":
      ec.dcdc = { ...(ec.dcdc ?? {}), ...payload };
      // Only push to atomicInventory if no DCDC already exists
      {
        ai = ai ?? {};
        const existingDcdcs = (ai.dcdcChargers as Array<Record<string, unknown>>) ?? [];
        // Check chargeControllers for DCDC capability too
        const existingControllers = (ai.chargeControllers as Array<Record<string, unknown>>) ?? [];
        const hasDcdcController = existingControllers.some((c) => {
          const ctrlType = (c.controllerType as string) ?? "other";
          return ctrlType.includes("dcdc") || ctrlType === "power_hub" || c.sourceAlternator === true;
        });
        if (existingDcdcs.length === 0 && !hasDcdcController) {
          const newDcdc = {
            id: `dcdc-${Date.now()}`,
            brand: payload.brand as string,
            model: payload.model as string ?? `${payload.outputA}A DC-DC`,
            outputA: payload.outputA as number,
            hasSolar: payload.hasSolar as boolean ?? false,
          };
          ai.dcdcChargers = [...existingDcdcs, newDcdc];
        }
      }
      break;
    case "panel_tilt":
      return { ...rig, panelTilt: payload.tilt as number ?? rig.panelTilt };
    default:
      return null;
  }

  const updated: Record<string, unknown> = {
    ...rig,
    existingComponents: ec,
    atomicInventory: ai ?? (rig as Record<string, unknown>).atomicInventory,
    updatedAt: new Date().toISOString(),
  };
  return updated as OffGridSystem;
}