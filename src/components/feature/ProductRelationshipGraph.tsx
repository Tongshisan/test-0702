import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import {
  type ProductConnectionType,
  type ConnectionDirection,
  CONNECTION_LABELS,
} from "@/lib/productCapabilities";
import { useAuth } from "@/contexts/AuthContext";

interface RelatedProductNode {
  id: string;
  brand: string;
  model_name: string;
  category: string;
  image_url: string | null;
  connection_type: ProductConnectionType;
  direction: ConnectionDirection;
  properties: Record<string, unknown>;
  confidence_score: number;
  source: string;
  notes: string | null;
  depth: number;
  isForward: boolean;
}

interface Props {
  productId: string;
  productName?: string;
  maxDepth?: number;
  compact?: boolean;
  className?: string;
}

const SOURCE_COLORS: Record<string, { bg: string; text: string; label: string }> = {
  manufacturer: { bg: "#2563eb15", text: "#2563eb", label: "Factory" },
  community_verified: { bg: "#05966915", text: "#059669", label: "Community" },
  inferred: { bg: "#f59e0b15", text: "#d97706", label: "Inferred" },
  admin: { bg: "#6b728015", text: "#6b7280", label: "Admin" },
};

function DirectionArrow({ direction, isForward }: { direction: ConnectionDirection; isForward: boolean }) {
  if (direction === "bidirectional") {
    return <i className="ri-arrow-left-right-line text-[10px]" style={{ color: "#6b7280" }} />;
  }
  const active = (direction === "a_to_b" && isForward) || (direction === "b_to_a" && !isForward);
  const arrowClass = active ? "ri-arrow-right-line" : "ri-arrow-left-line";
  const color = active ? "#059669" : "var(--color-danger)";
  return (
    <div className="flex items-center gap-0.5">
      <i className={`${arrowClass} text-[10px]`} style={{ color }} />
      {direction !== "bidirectional" && (
        <span className="text-[8px] font-bold uppercase" style={{ color }}>
          {active ? "out" : "in"}
        </span>
      )}
    </div>
  );
}

function PropertyChip({ label, value }: { label: string; value: string | number }) {
  return (
    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-semibold" style={{ background: "var(--color-surface-alt)", color: "var(--color-ink-muted)" }}>
      <span className="text-[8px] uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>{label}</span>
      {value}
    </span>
  );
}

function ConnectionGroup({
  type,
  nodes,
  originProductName,
  onProductClick,
}: {
  type: ProductConnectionType;
  nodes: RelatedProductNode[];
  originProductName?: string;
  onProductClick: (id: string) => void;
}) {
  const meta = CONNECTION_LABELS[type];
  if (!meta || nodes.length === 0) return null;

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 mb-1">
        <div className="w-5 h-5 flex items-center justify-center rounded-md" style={{ background: `${meta.severity === "error" ? "var(--color-danger)" : meta.severity === "warn" ? "#f59e0b" : meta.severity === "success" ? "#059669" : "#2563eb"}15` }}>
          <i className={`${meta.icon} text-[10px]`} style={{
            color: meta.severity === "error" ? "var(--color-danger)" : meta.severity === "warn" ? "#f59e0b" : meta.severity === "success" ? "#059669" : "#2563eb"
          }} />
        </div>
        <p className="text-[10px] font-black uppercase tracking-widest" style={{
          color: meta.severity === "error" ? "var(--color-danger)" : meta.severity === "warn" ? "#f59e0b" : meta.severity === "success" ? "#059669" : "#2563eb"
        }}>
          {meta.label}
        </p>
        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-faint)" }}>
          {nodes.length}
        </span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {nodes.map((node) => {
          const sourceStyle = SOURCE_COLORS[node.source] ?? SOURCE_COLORS.admin;
          const hasProperties = node.properties && Object.keys(node.properties).length > 0;

          return (
            <button
              key={node.id}
              onClick={() => onProductClick(node.id)}
              className="flex flex-col gap-2 p-3 rounded-xl border text-left cursor-pointer transition-all hover:shadow-sm"
              style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
            >
              {/* Header row */}
              <div className="flex items-start gap-2.5">
                <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "var(--color-surface-alt)" }}>
                  {node.image_url ? (
                    <img src={node.image_url} alt="" className="w-full h-full object-cover rounded-lg" />
                  ) : (
                    <i className="ri-box-3-line text-sm" style={{ color: "var(--color-ink-faint)" }} />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <p className="text-xs font-bold truncate" style={{ color: "var(--color-ink)" }}>{node.brand}</p>
                    <DirectionArrow direction={node.direction} isForward={node.isForward} />
                    <p className="text-xs font-semibold truncate" style={{ color: "var(--color-ink-muted)" }}>{node.model_name}</p>
                  </div>
                  <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>{node.category}</p>
                </div>
              </div>

              {/* Properties */}
              {hasProperties && (
                <div className="flex flex-wrap gap-1">
                  {node.properties.protocol && <PropertyChip label="Protocol" value={node.properties.protocol as string} />}
                  {node.properties.cable_gauge_mm2 && <PropertyChip label="Cable" value={`${node.properties.cable_gauge_mm2}mm²`} />}
                  {node.properties.max_current_a && <PropertyChip label="Current" value={`${node.properties.max_current_a}A`} />}
                  {node.properties.port_type && <PropertyChip label="Port" value={node.properties.port_type as string} />}
                  {node.properties.voltage_v && <PropertyChip label="Voltage" value={`${node.properties.voltage_v}V`} />}
                </div>
              )}

              {/* Footer row */}
              <div className="flex items-center gap-2 mt-auto pt-1">
                <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: sourceStyle.bg, color: sourceStyle.text }}>
                  {sourceStyle.label}
                </span>
                <div className="flex items-center gap-1">
                  <div className="w-8 h-1 rounded-full overflow-hidden" style={{ background: "var(--color-surface-alt)" }}>
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${node.confidence_score}%`,
                        background: node.confidence_score >= 80 ? "#059669" : node.confidence_score >= 50 ? "#f59e0b" : "var(--color-danger)"
                      }}
                    />
                  </div>
                  <span className="text-[8px] font-semibold" style={{ color: "var(--color-ink-faint)" }}>{node.confidence_score}%</span>
                </div>
                {node.depth > 1 && (
                  <span className="text-[8px] font-bold px-1 py-0.5 rounded" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-faint)" }}>
                    depth {node.depth}
                  </span>
                )}
              </div>

              {node.notes && (
                <p className="text-[10px] italic leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>&quot;{node.notes}&quot;</p>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default function ProductRelationshipGraph({ productId, productName, maxDepth = 2, compact = false, className = "" }: Props) {
  const { user } = useAuth();
  const [nodes, setNodes] = useState<RelatedProductNode[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchGraph = useCallback(async () => {
    if (!productId) return;
    setLoading(true);
    setError(null);

    try {
      // First try the edge function for full graph traversal
      const edgeUrl = `${import.meta.env.VITE_PUBLIC_SUPABASE_URL}/functions/v1/search-compatible-products`;
      const edgeRes = await fetch(edgeUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${import.meta.env.VITE_PUBLIC_SUPABASE_ANON_KEY}`,
        },
        body: JSON.stringify({ product_id: productId, max_depth: maxDepth }),
      });

      let allNodes: RelatedProductNode[] = [];

      if (edgeRes.ok) {
        const edgeData = await edgeRes.json();
        if (edgeData.nodes) {
          allNodes = edgeData.nodes.map((n: Record<string, unknown>) => ({
            id: n.product_id as string,
            brand: n.brand as string,
            model_name: n.model_name as string,
            category: n.category as string,
            image_url: null,
            connection_type: n.connection_type as ProductConnectionType,
            direction: n.direction as ConnectionDirection,
            properties: (n.properties as Record<string, unknown>) ?? {},
            confidence_score: (n.confidence_score as number) ?? 80,
            source: (n.source as string) ?? "admin",
            notes: n.notes as string | null,
            depth: (n.depth as number) ?? 1,
            isForward: true,
          }));
        }
      }

      // Fallback / enrichment: direct Supabase query for depth-1 connections with images
      if (allNodes.length === 0) {
        const { data: directData, error: directErr } = await supabase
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
            product_a:products!product_connections_product_a_id_fkey(id, brand, model_name, category, image_url),
            product_b:products!product_connections_product_b_id_fkey(id, brand, model_name, category, image_url)
          `)
          .or(`product_a_id.eq.${productId},product_b_id.eq.${productId}`)
          .gte("confidence_score", 50)
          .order("confidence_score", { ascending: false });

        if (directErr) throw directErr;

        const seen = new Set<string>();
        for (const row of (directData ?? [])) {
          const aProd = (row.product_a as Record<string, unknown> | null);
          const bProd = (row.product_b as Record<string, unknown> | null);
          const aId = (aProd?.id as string) ?? (row.product_a_id as string);
          const bId = (bProd?.id as string) ?? (row.product_b_id as string);
          const direction = (row.direction as ConnectionDirection) ?? "bidirectional";

          let targetId: string | null = null;
          let targetProd: Record<string, unknown> | null = null;
          let isForward = true;

          if (aId === productId && direction !== "b_to_a") {
            targetId = bId;
            targetProd = bProd;
            isForward = true;
          } else if (bId === productId && direction !== "a_to_b") {
            targetId = aId;
            targetProd = aProd;
            isForward = false;
          }

          if (!targetId || seen.has(targetId)) continue;
          seen.add(targetId);

          allNodes.push({
            id: targetId,
            brand: (targetProd?.brand as string) ?? "Unknown",
            model_name: (targetProd?.model_name as string) ?? "Unknown",
            category: (targetProd?.category as string) ?? "unknown",
            image_url: (targetProd?.image_url as string | null) ?? null,
            connection_type: row.connection_type as ProductConnectionType,
            direction,
            properties: (row.properties as Record<string, unknown>) ?? {},
            confidence_score: (row.confidence_score as number) ?? 80,
            source: (row.source as string) ?? "admin",
            notes: row.notes as string | null,
            depth: 1,
            isForward,
          });
        }
      }

      // Enrich with images from Supabase for edge-function nodes that lack them
      const missingImages = allNodes.filter((n) => !n.image_url);
      if (missingImages.length > 0) {
        const { data: imgData } = await supabase
          .from("products")
          .select("id, image_url")
          .in("id", missingImages.map((n) => n.id));

        const imgMap = new Map((imgData ?? []).map((d) => [d.id as string, d.image_url as string | null]));
        allNodes = allNodes.map((n) => ({
          ...n,
          image_url: n.image_url ?? imgMap.get(n.id) ?? null,
        }));
      }

      setNodes(allNodes);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [productId, maxDepth]);

  useEffect(() => {
    fetchGraph();
  }, [fetchGraph]);

  const grouped = nodes.reduce<Record<string, RelatedProductNode[]>>((acc, node) => {
    if (!acc[node.connection_type]) acc[node.connection_type] = [];
    acc[node.connection_type].push(node);
    return acc;
  }, {});

  const handleProductClick = (id: string) => {
    // Navigate to compare page with this product pre-selected
    window.location.href = `/compare?product=${id}`;
  };

  if (compact) {
    return (
      <div className={`space-y-3 ${className}`}>
        <div className="flex items-center justify-between">
          <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: "var(--color-ink-faint)" }}>Ecosystem</p>
          {loading && <i className="ri-loader-4-line animate-spin text-xs" style={{ color: "var(--color-ink-faint)" }} />}
        </div>
        {nodes.slice(0, 3).map((node) => {
          const meta = CONNECTION_LABELS[node.connection_type];
          return (
            <div key={node.id} className="flex items-center gap-2 p-2 rounded-lg border" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
              <div className="w-6 h-6 flex items-center justify-center rounded flex-shrink-0" style={{ background: "var(--color-surface-alt)" }}>
                <i className="ri-box-3-line text-[10px]" style={{ color: "var(--color-ink-faint)" }} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[11px] font-semibold truncate" style={{ color: "var(--color-ink)" }}>{node.brand} {node.model_name}</p>
              </div>
              <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full flex-shrink-0" style={{
                background: meta?.severity === "error" ? "#ef444415" : meta?.severity === "warn" ? "#f59e0b15" : "#05966915",
                color: meta?.severity === "error" ? "var(--color-danger)" : meta?.severity === "warn" ? "#f59e0b" : "#059669"
              }}>
                {meta?.label ?? node.connection_type}
              </span>
            </div>
          );
        })}
        {nodes.length > 3 && (
          <p className="text-[10px] text-center" style={{ color: "var(--color-ink-faint)" }}>+{nodes.length - 3} more relationships</p>
        )}
      </div>
    );
  }

  return (
    <div className={`space-y-5 ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>
            Product Ecosystem{productName && <span style={{ color: "var(--color-ink-muted)" }}> — {productName}</span>}
          </p>
          <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>
            {loading ? "Scanning connections..." : nodes.length === 0 ? "No known ecosystem relationships" : `${nodes.length} relationship${nodes.length !== 1 ? "s" : ""} found`}
          </p>
        </div>
        <button
          onClick={fetchGraph}
          disabled={loading}
          className="w-7 h-7 flex items-center justify-center rounded-lg border cursor-pointer transition-all flex-shrink-0"
          style={{ borderColor: "var(--color-surface-border)", background: "var(--color-surface-alt)" }}
          title="Refresh"
        >
          {loading ? <i className="ri-loader-4-line animate-spin text-xs" style={{ color: "var(--color-ink-faint)" }} /> : <i className="ri-refresh-line text-xs" style={{ color: "var(--color-ink-faint)" }} />}
        </button>
      </div>

      {error && (
        <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl border" style={{ background: "rgba(239,68,68,0.05)", borderColor: "rgba(239,68,68,0.15)" }}>
          <i className="ri-error-warning-line text-xs" style={{ color: "var(--color-danger)" }} />
          <p className="text-xs" style={{ color: "var(--color-danger)" }}>{error}</p>
        </div>
      )}

      {!loading && nodes.length === 0 && !error && (
        <div className="text-center py-8 rounded-xl border border-dashed" style={{ borderColor: "var(--color-border)" }}>
          <div className="w-10 h-10 flex items-center justify-center rounded-xl mx-auto mb-2" style={{ background: "var(--color-surface-alt)" }}>
            <i className="ri-node-tree text-lg" style={{ color: "var(--color-ink-faint)" }} />
          </div>
          <p className="text-xs font-semibold" style={{ color: "var(--color-ink-muted)" }}>No ecosystem data yet</p>
          <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>Relationships are added by the community and verified by experts</p>
        </div>
      )}

      {/* Grouped connections */}
      <div className="space-y-5">
        {Object.entries(grouped).map(([type, typeNodes]) => (
          <ConnectionGroup
            key={type}
            type={type as ProductConnectionType}
            nodes={typeNodes}
            originProductName={productName}
            onProductClick={handleProductClick}
          />
        ))}
      </div>

      {/* Admin hint */}
      {user && nodes.length === 0 && !loading && (
        <div className="flex items-center gap-2 px-3 py-2 rounded-lg" style={{ background: "var(--color-surface-alt)" }}>
          <i className="ri-information-line text-xs" style={{ color: "var(--color-ink-faint)" }} />
          <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
            Admins can seed realistic product connections in the <Link to="/admin" className="font-semibold underline" style={{ color: "var(--color-ink-muted)" }}>Admin Hub</Link>
          </p>
        </div>
      )}
    </div>
  );
}