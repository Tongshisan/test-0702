/**
 * physicalGraphPersistence.ts
 *
 * Save and load physical graph edges to/from the rig_wiring_edges Supabase table.
 * Schema: id, rig_id, logical_edge_id, from_node_id, from_port, to_node_id, to_port,
 *         cable_mm2, length_m, fuse_a, fuse_type, fuse_location, color, shared_negative,
 *         inferred, status, created_at, updated_at
 */

import { supabase } from "@/lib/supabase";
import type { PhysicalEdge, PhysicalGraph } from "@/lib/physicalGraph";

// ── Type for the DB row ─────────────────────────────────────────────────────

interface WiringEdgeRow {
  id: string;
  rig_id: string;
  logical_edge_id: string | null;
  from_node_id: string;
  from_port: string;
  to_node_id: string;
  to_port: string;
  cable_mm2: number | null;
  length_m: number | null;
  fuse_a: number | null;
  fuse_type: string | null;
  fuse_location: string | null;
  color: string;
  shared_negative: boolean | null;
  inferred: boolean | null;
  status: string | null;
  created_at: string | null;
  updated_at: string | null;
}

// ── Save physical graph ─────────────────────────────────────────────────────

/**
 * Save a physical graph's edges to Supabase.
 * Upserts by (rig_id, logical_edge_id).
 * Deletes stale edges (edges that are in the DB but not in the current graph).
 */
export async function savePhysicalGraph(graph: PhysicalGraph): Promise<{ success: boolean; error?: string }> {
  try {
    const { rigId, edges } = graph;

    if (!rigId) {
      return { success: false, error: "No rigId provided" };
    }

    // Fetch existing edge IDs for this rig (for stale detection)
    const { data: existing, error: fetchErr } = await supabase
      .from("rig_wiring_edges")
      .select("id, logical_edge_id")
      .eq("rig_id", rigId);

    if (fetchErr) {
      console.error("[physicalGraphPersistence] fetch error:", fetchErr);
      return { success: false, error: fetchErr.message };
    }

    const existingIds = new Set((existing ?? []).map((r) => r.logical_edge_id));
    const currentIds = new Set(edges.map((e) => e.logicalEdgeId));

    // Delete stale edges
    const staleIds = [...existingIds].filter((id) => id && !currentIds.has(id));
    if (staleIds.length > 0) {
      await supabase
        .from("rig_wiring_edges")
        .delete()
        .eq("rig_id", rigId)
        .in("logical_edge_id", staleIds);
    }

    // Build upsert rows
    const rows: Omit<WiringEdgeRow, "id" | "created_at" | "updated_at">[] = edges.map((edge) => ({
      rig_id: rigId,
      logical_edge_id: edge.logicalEdgeId,
      from_node_id: edge.fromNodeId,
      from_port: edge.fromPort,
      to_node_id: edge.toNodeId,
      to_port: edge.toPort,
      cable_mm2: edge.cableMm2,
      length_m: edge.lengthM,
      fuse_a: edge.fuseA,
      fuse_type: edge.fuseType,
      fuse_location: edge.fuseLocation,
      color: edge.color,
      shared_negative: edge.sharedNegative,
      inferred: edge.inferred,
      status: edge.status,
    }));

    if (rows.length === 0) {
      return { success: true };
    }

    const { error: upsertErr } = await supabase
      .from("rig_wiring_edges")
      .upsert(rows, { onConflict: "rig_id,logical_edge_id" });

    if (upsertErr) {
      console.error("[physicalGraphPersistence] upsert error:", upsertErr);
      return { success: false, error: upsertErr.message };
    }

    return { success: true };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return { success: false, error: msg };
  }
}

// ── Load physical graph ─────────────────────────────────────────────────────

/**
 * Load persisted physical graph edges from Supabase for a given rig.
 * Returns null if no edges found.
 */
export async function loadPhysicalGraphEdges(rigId: string): Promise<PhysicalEdge[] | null> {
  try {
    const { data, error } = await supabase
      .from("rig_wiring_edges")
      .select("*")
      .eq("rig_id", rigId)
      .order("created_at", { ascending: true });

    if (error) {
      console.error("[physicalGraphPersistence] load error:", error);
      return null;
    }

    if (!data || data.length === 0) return null;

    return (data as WiringEdgeRow[]).map((row, idx) => ({
      id: row.id,
      logicalEdgeId: row.logical_edge_id ?? `edge-${idx}`,
      fromNodeId: row.from_node_id,
      fromPort: row.from_port,
      toNodeId: row.to_node_id,
      toPort: row.to_port,
      cableMm2: row.cable_mm2 ?? 6,
      lengthM: row.length_m ?? 3,
      fuseA: row.fuse_a ?? 50,
      // Never fall back to "blade" — MIDI is the minimum for power component runs
      fuseType: row.fuse_type ?? "midi",
      fuseLocation: row.fuse_location ?? "near source",
      color: (row.color as "red" | "black") ?? "red",
      sharedNegative: row.shared_negative ?? false,
      inferred: row.inferred ?? true,
      status: (row.status as "ok" | "marginal" | "fail") ?? "ok",
    }));
  } catch (e) {
    console.error("[physicalGraphPersistence] exception:", e);
    return null;
  }
}

// ── Update single edge ──────────────────────────────────────────────────────

/**
 * Update a single physical edge in the DB (e.g., user changed fuse or cable size).
 */
export async function updatePhysicalEdge(
  rigId: string,
  logicalEdgeId: string,
  patch: Partial<Pick<PhysicalEdge, "cableMm2" | "lengthM" | "fuseA" | "fuseType" | "fuseLocation" | "status">>,
): Promise<{ success: boolean; error?: string }> {
  try {
    const updatePayload: Record<string, unknown> = {};
    if (patch.cableMm2 !== undefined) updatePayload.cable_mm2 = patch.cableMm2;
    if (patch.lengthM !== undefined) updatePayload.length_m = patch.lengthM;
    if (patch.fuseA !== undefined) updatePayload.fuse_a = patch.fuseA;
    if (patch.fuseType !== undefined) updatePayload.fuse_type = patch.fuseType;
    if (patch.fuseLocation !== undefined) updatePayload.fuse_location = patch.fuseLocation;
    if (patch.status !== undefined) updatePayload.status = patch.status;

    const { error } = await supabase
      .from("rig_wiring_edges")
      .update(updatePayload)
      .eq("rig_id", rigId)
      .eq("logical_edge_id", logicalEdgeId);

    if (error) {
      return { success: false, error: error.message };
    }

    return { success: true };
  } catch (e) {
    return { success: false, error: e instanceof Error ? e.message : String(e) };
  }
}