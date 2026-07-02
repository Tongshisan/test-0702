import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface GraphNode {
  product_id: string;
  brand: string;
  model_name: string;
  category: string;
  connection_type: string;
  direction: string;
  depth: number;
  path: string[];
  properties: Record<string, unknown>;
  confidence_score: number;
  source: string;
  notes: string | null;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const { product_id, max_depth = 2, connection_types, min_confidence = 50 } = await req.json();

    if (!product_id) {
      return new Response(
        JSON.stringify({ error: "product_id is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { persistSession: false } }
    );

    // Fetch all edges from product_connections enriched with product info
    const { data: edges, error: edgesError } = await supabase
      .from("product_connections")
      .select(`
        id,
        product_a_id,
        product_b_id,
        connection_type,
        direction,
        properties,
        source,
        confidence_score,
        notes,
        product_a:products!product_connections_product_a_id_fkey(id, brand, model_name, category),
        product_b:products!product_connections_product_b_id_fkey(id, brand, model_name, category)
      `)
      .gte("confidence_score", min_confidence)
      .order("confidence_score", { ascending: false });

    if (edgesError) throw edgesError;

    // Filter by connection_types if provided
    const allEdges = (edges ?? []).filter((e: Record<string, unknown>) => {
      if (!connection_types || connection_types.length === 0) return true;
      return connection_types.includes(e.connection_type);
    });

    // BFS traversal respecting directionality, preventing cycles
    const nodes: GraphNode[] = [];
    const visited = new Set<string>();
    const queue: Array<{ id: string; depth: number; path: string[] }> = [
      { id: product_id, depth: 0, path: [product_id] }
    ];

    while (queue.length > 0) {
      const current = queue.shift()!;
      if (current.depth >= Math.min(max_depth, 4)) continue;

      for (const edge of allEdges) {
        const aProduct = edge.product_a as Record<string, unknown> | null;
        const bProduct = edge.product_b as Record<string, unknown> | null;
        const aId = (aProduct?.id as string) ?? (edge.product_a_id as string);
        const bId = (bProduct?.id as string) ?? (edge.product_b_id as string);
        const direction = edge.direction as string;

        let nextId: string | null = null;
        let productInfo: Record<string, unknown> | null = null;

        if (current.id === aId && direction !== "b_to_a") {
          nextId = bId;
          productInfo = bProduct;
        } else if (current.id === bId && direction !== "a_to_b") {
          nextId = aId;
          productInfo = aProduct;
        }

        if (!nextId || visited.has(nextId) || current.path.includes(nextId)) continue;

        visited.add(nextId);
        nodes.push({
          product_id: nextId,
          brand: (productInfo?.brand as string) ?? "Unknown",
          model_name: (productInfo?.model_name as string) ?? "Unknown",
          category: (productInfo?.category as string) ?? "unknown",
          connection_type: edge.connection_type as string,
          direction: edge.direction as string,
          depth: current.depth + 1,
          path: [...current.path, nextId],
          properties: (edge.properties as Record<string, unknown>) ?? {},
          confidence_score: (edge.confidence_score as number) ?? 80,
          source: edge.source as string,
          notes: edge.notes as string | null,
        });

        queue.push({ id: nextId, depth: current.depth + 1, path: [...current.path, nextId] });
      }
    }

    // Deduplicate by product_id + connection_type, keeping highest confidence and shallowest depth
    const deduped = new Map<string, GraphNode>();
    for (const n of nodes) {
      const key = `${n.product_id}:${n.connection_type}`;
      const existing = deduped.get(key);
      if (!existing || n.depth < existing.depth || (n.depth === existing.depth && n.confidence_score > existing.confidence_score)) {
        deduped.set(key, n);
      }
    }

    const sorted = Array.from(deduped.values()).sort((a, b) => {
      const d = a.depth - b.depth;
      return d !== 0 ? d : b.confidence_score - a.confidence_score;
    });

    return new Response(
      JSON.stringify({
        start_product_id: product_id,
        max_depth,
        total_nodes: sorted.length,
        nodes: sorted,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: (err as Error).message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});