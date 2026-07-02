/**
 * useWizardDraftRig — Anonymous auth + DB-backed wizard draft rig
 *
 * When a guest enters the wizard:
 *   1. Signs them in anonymously via Supabase
 *   2. Creates a draft rig in saved_systems (status: 'draft')
 *   3. Returns the draft system object for downstream components
 *
 * When a logged-in user enters:
 *   1. Creates a draft rig immediately
 *
 * On wizard cancel/abandon:
 *   - Draft is left in DB with status 'draft' — a cleanup edge function
 *     deletes drafts older than 48 hours
 * On wizard complete:
 *   - status is flipped to 'active' (via createAndSaveRig)
 */

import { useState, useEffect, useCallback, useRef } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import {
  generateId,
  systemToRow,
  type OffGridSystem,
} from "@/lib/systemData";

function buildEmptySystem(draftId: string, userId: string): OffGridSystem {
  const now = new Date().toISOString();
  return {
    id: draftId,
    name: "Draft Rig",
    type: "van",
    color: "#2d6a4f",
    voltage: 12,
    powerMode: "ac-dc",
    vehicleMake: null,
    vehicleModel: null,
    vehicleYear: null,
    vehicleColor: null,
    vehicleLengthM: null,
    vehicleHeightM: null,
    vehicleWidthM: null,
    vehicleWeightKg: null,
    alternator: null,
    existingComponents: {
      battery: null,
      panels: null,
      inverter: null,
      mppt: null,
      dcdc: null,
    },
    atomicInventory: null,
    locationProfileIds: [],
    activeLocationProfileId: null,
    photoUrl: null,
    sortOrder: 0,
    buildStatus: "planning",
    primaryUse: "weekend",
    locationHint: null,
    autonomyDays: 2,
    createdAt: now,
    updatedAt: now,
    motto: null,
    manufacturerBrand: null,
    manufacturerModel: null,
    manufacturerModelId: null,
    manufacturerYear: null,
    rigOrigin: "diy",
    isDemo: false,
  } as OffGridSystem;
}

interface UseWizardDraftRigResult {
  /** The draft system object — pass to RigLoadsTab / RigComponentsTab */
  draftSystem: OffGridSystem | null;
  /** The draft rig ID */
  draftRigId: string | null;
  /** True while creating the draft */
  creating: boolean;
  /** Error message if draft creation failed */
  error: string | null;
  /** Called when the wizard completes — flips status to active */
  onComplete: () => Promise<void>;
  /** Called when user abandons the wizard */
  onAbandon: () => void;
  /** Update the draft system in local state (not persisted to DB) */
  updateDraftSystem: (patch: Partial<OffGridSystem>) => void;
  /** Persist the current draft system state to DB */
  persistDraft: () => Promise<void>;
}

export function useWizardDraftRig(): UseWizardDraftRigResult {
  const { user, isAnonymous, signInAnonymously, authReady } = useAuth();
  const [draftSystem, setDraftSystem] = useState<OffGridSystem | null>(null);
  const [draftRigId, setDraftRigId] = useState<string | null>(null);
  const [creating, setCreating] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const initializedRef = useRef(false);

  useEffect(() => {
    if (!authReady) return;
    if (initializedRef.current) return;
    initializedRef.current = true;

    const init = async () => {
      setCreating(true);
      setError(null);

      try {
        let activeUser = user;

        // Step 1: if no user, sign in anonymously
        if (!activeUser) {
          const { error: anonErr } = await signInAnonymously();
          if (anonErr) {
            setError(anonErr);
            setCreating(false);
            return;
          }
          // Poll for the user since auth context updates asynchronously
          const maxWait = 5000;
          const start = Date.now();
          while (Date.now() - start < maxWait) {
            const { data } = await supabase.auth.getUser();
            if (data.user) {
              activeUser = data.user;
              break;
            }
            await new Promise((r) => setTimeout(r, 200));
          }
          if (!activeUser) {
            setError("Could not create anonymous session");
            setCreating(false);
            return;
          }
        }

        // Step 2: Create draft rig using systemToRow for proper snake_case mapping
        const id = generateId("sys");
        const system = buildEmptySystem(id, activeUser.id);
        const row = systemToRow(system, activeUser.id);

        // Add draft-specific fields that systemToRow doesn't include
        row.status = "draft";
        row.created_at = new Date().toISOString();

        const { error: insertErr } = await supabase
          .from("saved_systems")
          .insert(row);

        if (insertErr) {
          console.error("[useWizardDraftRig] Failed to create draft:", insertErr);
          setError(insertErr.message);
          setCreating(false);
          return;
        }

        setDraftSystem({ ...system, userId: activeUser.id } as OffGridSystem);
        setDraftRigId(id);
        setCreating(false);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        setError(msg);
        setCreating(false);
      }
    };

    init();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady]);

  const updateDraftSystem = useCallback((patch: Partial<OffGridSystem>) => {
    setDraftSystem((prev) => prev ? { ...prev, ...patch, updatedAt: new Date().toISOString() } : null);
  }, []);

  const persistDraft = useCallback(async () => {
    if (!draftRigId || !draftSystem) return;
    const userId = (draftSystem as Record<string, unknown>).userId as string ?? user?.id;
    if (!userId) return;

    const row = systemToRow(draftSystem, userId);
    row.status = "draft";
    row.updated_at = new Date().toISOString();

    await supabase
      .from("saved_systems")
      .update(row)
      .eq("id", draftRigId)
      .eq("user_id", userId);
  }, [draftRigId, draftSystem, user]);

  const onComplete = useCallback(async () => {
    if (!draftRigId) return;
    const userId = (draftSystem as Record<string, unknown>)?.userId as string ?? user?.id;
    if (!userId) return;
    await supabase
      .from("saved_systems")
      .update({ status: "active", updated_at: new Date().toISOString() })
      .eq("id", draftRigId)
      .eq("user_id", userId);
  }, [draftRigId, draftSystem, user]);

  const onAbandon = useCallback(() => {
    if (!draftRigId) return;
    const userId = (draftSystem as Record<string, unknown>)?.userId as string ?? user?.id;
    if (!userId) return;
    supabase
      .from("saved_systems")
      .update({ status: "abandoned", updated_at: new Date().toISOString() })
      .eq("id", draftRigId)
      .eq("user_id", userId)
      .then(() => {})
      .catch(() => {});
  }, [draftRigId, draftSystem, user]);

  return {
    draftSystem,
    draftRigId,
    creating,
    error,
    onComplete,
    onAbandon,
    updateDraftSystem,
    persistDraft,
  };
}