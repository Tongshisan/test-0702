/**
 * ProductConnectionsTab — Define ecosystem rules between products
 * Used inside ProductFormV2 as the "Connections" tab.
 * Lets admins define: requires, compatible_with, replaces, not_compatible_with,
 * requires_dongle_for, recommended_alternative_for
 */
import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/contexts/ToastContext";
import {
  type ProductConnectionType,
  CONNECTION_LABELS,
} from "@/lib/productCapabilities";

interface Connection {
  id: string;
  product_a_id: string;
  product_b_id: string;
  connection_type: ProductConnectionType;
  notes: string | null;
  other_brand?: string;
  other_model?: string;
}

interface ProductOption {
  id: string;
  brand: string;
  model_name: string;
  category: string;
}

interface Props {
  productId: string;
  productName: string;
}

const CONNECTION_TYPE_OPTIONS: { value: ProductConnectionType; label: string; desc: string; icon: string; color: string }[] = [
  { value: "compatible_with", label: "Works with", desc: "Both devices work together and add value", icon: "ri-check-double-line", color: "#059669" },
  { value: "requires", label: "Requires", desc: "This device won't work without the other", icon: "ri-link", color: "#2563eb" },
  { value: "not_compatible_with", label: "Not compatible", desc: "These two devices cannot be used together", icon: "ri-forbid-line", color: "#dc2626" },
  { value: "replaces", label: "Replaces", desc: "This device makes the other redundant", icon: "ri-arrow-right-line", color: "#7c3aed" },
  { value: "requires_dongle_for", label: "Needs dongle for", desc: "Needs an accessory to gain a capability", icon: "ri-usb-line", color: "var(--color-warning)" },
  { value: "recommended_alternative_for", label: "Try instead of", desc: "Suggest this when user tries to add the other", icon: "ri-lightbulb-line", color: "#c8860a" },
];

export default function ProductConnectionsTab({ productId, productName }: Props) {
  const { showToast } = useToast();
  const [connections, setConnections] = useState<Connection[]>([]);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // New connection form state
  const [newType, setNewType] = useState<ProductConnectionType>("compatible_with");
  const [newTargetId, setNewTargetId] = useState("");
  const [newNotes, setNewNotes] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<ProductOption[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [selectedTarget, setSelectedTarget] = useState<ProductOption | null>(null);

  const loadConnections = useCallback(async () => {
    if (!productId) return;
    setLoading(true);
    const { data, error } = await supabase
      .from("product_connections")
      .select(`
        id, product_a_id, product_b_id, connection_type, notes,
        product_b:products!product_b_id(brand, model_name),
        product_a:products!product_a_id(brand, model_name)
      `)
      .or(`product_a_id.eq.${productId},product_b_id.eq.${productId}`)
      .order("connection_type");

    if (!error && data) {
      const mapped: Connection[] = data.map((row: Record<string, unknown>) => {
        const isA = row.product_a_id === productId;
        const other = isA
          ? (row.product_b as { brand: string; model_name: string } | null)
          : (row.product_a as { brand: string; model_name: string } | null);
        return {
          id: row.id as string,
          product_a_id: row.product_a_id as string,
          product_b_id: row.product_b_id as string,
          connection_type: row.connection_type as ProductConnectionType,
          notes: row.notes as string | null,
          other_brand: other?.brand ?? "Unknown",
          other_model: other?.model_name ?? "Unknown",
        };
      });
      setConnections(mapped);
    }
    setLoading(false);
  }, [productId]);

  useEffect(() => { loadConnections(); }, [loadConnections]);

  const handleSearch = useCallback(async (q: string) => {
    setSearchQuery(q);
    if (q.length < 2) { setSearchResults([]); return; }
    setSearchLoading(true);
    const { data } = await supabase
      .from("products")
      .select("id, brand, model_name, category")
      .neq("id", productId)
      .or(`brand.ilike.%${q}%,model_name.ilike.%${q}%`)
      .eq("status", "approved")
      .limit(12);
    setSearchResults(data ?? []);
    setSearchLoading(false);
  }, [productId]);

  const handleSelectTarget = (product: ProductOption) => {
    setSelectedTarget(product);
    setNewTargetId(product.id);
    setSearchQuery(`${product.brand} ${product.model_name}`);
    setSearchResults([]);
  };

  const handleAddConnection = async () => {
    if (!newTargetId || !productId) return;
    setSaving(true);
    const { error } = await supabase.from("product_connections").insert({
      product_a_id: productId,
      product_b_id: newTargetId,
      connection_type: newType,
      notes: newNotes.trim() || null,
    });
    if (error) {
      showToast(`Failed to add connection: ${error.message}`, "error");
    } else {
      showToast("Connection added", "success");
      setAdding(false);
      setNewTargetId("");
      setNewNotes("");
      setSearchQuery("");
      setSelectedTarget(null);
      loadConnections();
    }
    setSaving(false);
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    const { error } = await supabase.from("product_connections").delete().eq("id", id);
    if (error) {
      showToast("Failed to delete connection", "error");
    } else {
      setConnections((prev) => prev.filter((c) => c.id !== id));
      showToast("Connection removed", "success");
    }
    setDeletingId(null);
  };

  const groupedConnections = CONNECTION_TYPE_OPTIONS.map((opt) => ({
    ...opt,
    items: connections.filter((c) => c.connection_type === opt.value),
  })).filter((g) => g.items.length > 0);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>
            Ecosystem rules for <span style={{ color: "var(--color-warning)" }}>{productName}</span>
          </p>
          <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>
            {connections.length} rule{connections.length !== 1 ? "s" : ""} defined — these power the compatibility warnings users see
          </p>
        </div>
        <button
          onClick={() => setAdding(!adding)}
          className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap transition-all"
          style={{ background: adding ? "rgba(239,68,68,0.08)" : "var(--color-warning)", color: adding ? "var(--color-danger)" : "white" }}
        >
          <i className={`ri-${adding ? "close" : "add"}-line`} />
          {adding ? "Cancel" : "Add Rule"}
        </button>
      </div>

      {/* Add new connection form */}
      {adding && (
        <div className="rounded-xl border p-4 space-y-4" style={{ background: "rgba(249,115,22,0.03)", borderColor: "rgba(249,115,22,0.2)" }}>
          <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: "var(--color-warning)" }}>New Ecosystem Rule</p>

          {/* Connection type selector */}
          <div>
            <label className="text-[9px] font-bold uppercase tracking-wider mb-2 block" style={{ color: "var(--color-ink-faint)" }}>Rule type</label>
            <div className="grid grid-cols-2 gap-2">
              {CONNECTION_TYPE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => setNewType(opt.value)}
                  className="flex items-start gap-2 px-3 py-2.5 rounded-lg border text-left cursor-pointer transition-all"
                  style={{
                    background: newType === opt.value ? `${opt.color}08` : "var(--color-surface-alt)",
                    borderColor: newType === opt.value ? `${opt.color}40` : "var(--color-surface-border)",
                  }}
                >
                  <div className="w-5 h-5 flex items-center justify-center rounded-md flex-shrink-0 mt-0.5" style={{ background: `${opt.color}15` }}>
                    <i className={`${opt.icon} text-[10px]`} style={{ color: opt.color }} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold" style={{ color: newType === opt.value ? opt.color : "var(--color-ink)" }}>{opt.label}</p>
                    <p className="text-[9px] leading-tight mt-0.5" style={{ color: "var(--color-ink-faint)" }}>{opt.desc}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Target product search */}
          <div>
            <label className="text-[9px] font-bold uppercase tracking-wider mb-2 block" style={{ color: "var(--color-ink-faint)" }}>
              Target product — <span style={{ color: "var(--color-warning)" }}>{productName}</span> {CONNECTION_TYPE_OPTIONS.find((o) => o.value === newType)?.label.toLowerCase()} this:
            </label>
            <div className="relative">
              <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-xs" style={{ color: "var(--color-ink-faint)" }} />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => handleSearch(e.target.value)}
                placeholder="Search brand or model..."
                className="w-full pl-8 pr-3 py-2.5 rounded-lg border text-xs outline-none"
                style={{ background: "var(--color-card)", borderColor: "var(--color-border)", color: "var(--color-ink)" }}
              />
              {searchLoading && <i className="ri-loader-4-line absolute right-3 top-1/2 -translate-y-1/2 text-xs animate-spin" style={{ color: "var(--color-ink-faint)" }} />}
            </div>
            {searchResults.length > 0 && (
              <div className="mt-1 rounded-lg border overflow-hidden" style={{ borderColor: "var(--color-border)", background: "var(--color-card)" }}>
                {searchResults.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => handleSelectTarget(p)}
                    className="w-full flex items-center gap-2 px-3 py-2 text-left cursor-pointer transition-all border-b last:border-b-0"
                    style={{ borderColor: "var(--color-surface-border)" }}
                    onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "var(--color-surface-alt)"; }}
                    onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}
                  >
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold truncate" style={{ color: "var(--color-ink)" }}>{p.brand} {p.model_name}</p>
                      <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>{p.category}</p>
                    </div>
                    <i className="ri-add-line text-xs flex-shrink-0" style={{ color: "var(--color-ink-faint)" }} />
                  </button>
                ))}
              </div>
            )}
            {selectedTarget && (
              <div className="mt-2 flex items-center gap-2 px-3 py-2 rounded-lg" style={{ background: "#05966910", border: "1px solid #05966930" }}>
                <i className="ri-check-line text-xs" style={{ color: "#059669" }} />
                <p className="text-xs font-semibold" style={{ color: "#059669" }}>{selectedTarget.brand} {selectedTarget.model_name}</p>
                <button onClick={() => { setSelectedTarget(null); setNewTargetId(""); setSearchQuery(""); }} className="ml-auto cursor-pointer" style={{ color: "#059669" }}>
                  <i className="ri-close-line text-xs" />
                </button>
              </div>
            )}
          </div>

          {/* Notes */}
          <div>
            <label className="text-[9px] font-bold uppercase tracking-wider mb-1.5 block" style={{ color: "var(--color-ink-faint)" }}>Notes (shown to users)</label>
            <textarea
              value={newNotes}
              onChange={(e) => setNewNotes(e.target.value)}
              placeholder="e.g. Cerbo GX monitors MultiPlus via VE.Bus — full integration"
              rows={2}
              maxLength={300}
              className="w-full rounded-lg border px-3 py-2 text-xs outline-none resize-none"
              style={{ background: "var(--color-card)", borderColor: "var(--color-border)", color: "var(--color-ink)" }}
            />
          </div>

          {/* Preview */}
          {selectedTarget && (
            <div className="rounded-lg p-3" style={{ background: "var(--color-surface-alt)", border: "1px solid var(--color-surface-border)" }}>
              <p className="text-[9px] font-bold uppercase tracking-wider mb-1.5" style={{ color: "var(--color-ink-faint)" }}>Preview</p>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-bold px-2 py-1 rounded-md" style={{ background: "#f9731615", color: "var(--color-warning)" }}>{productName}</span>
                <span className="text-[10px] font-bold px-2 py-1 rounded-full" style={{ background: `${CONNECTION_TYPE_OPTIONS.find((o) => o.value === newType)?.color}15`, color: CONNECTION_TYPE_OPTIONS.find((o) => o.value === newType)?.color }}>
                  <i className={`${CONNECTION_TYPE_OPTIONS.find((o) => o.value === newType)?.icon} mr-1`} />
                  {CONNECTION_TYPE_OPTIONS.find((o) => o.value === newType)?.label}
                </span>
                <span className="text-xs font-bold px-2 py-1 rounded-md" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink)" }}>{selectedTarget.brand} {selectedTarget.model_name}</span>
              </div>
              {newNotes && <p className="text-[10px] mt-2 italic" style={{ color: "var(--color-ink-muted)" }}>&quot;{newNotes}&quot;</p>}
            </div>
          )}

          <button
            onClick={handleAddConnection}
            disabled={!newTargetId || saving}
            className="w-full py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer disabled:opacity-40 flex items-center justify-center gap-2 whitespace-nowrap"
            style={{ background: "var(--color-warning)" }}
          >
            {saving ? <><i className="ri-loader-4-line animate-spin" />Saving...</> : <><i className="ri-add-line" />Add Rule</>}
          </button>
        </div>
      )}

      {/* Existing connections */}
      {loading ? (
        <div className="flex items-center justify-center py-8">
          <i className="ri-loader-4-line animate-spin text-lg" style={{ color: "var(--color-ink-faint)" }} />
        </div>
      ) : connections.length === 0 ? (
        <div className="text-center py-10 rounded-xl border border-dashed" style={{ borderColor: "var(--color-border)" }}>
          <div className="w-10 h-10 flex items-center justify-center rounded-xl mx-auto mb-2" style={{ background: "var(--color-surface-alt)" }}>
            <i className="ri-node-tree text-lg" style={{ color: "var(--color-ink-faint)" }} />
          </div>
          <p className="text-xs font-semibold" style={{ color: "var(--color-ink-muted)" }}>No ecosystem rules yet</p>
          <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>Add rules to power compatibility warnings in the rig builder</p>
        </div>
      ) : (
        <div className="space-y-4">
          {groupedConnections.map((group) => (
            <div key={group.value}>
              <div className="flex items-center gap-2 mb-2">
                <div className="w-5 h-5 flex items-center justify-center rounded-md" style={{ background: `${group.color}15` }}>
                  <i className={`${group.icon} text-[10px]`} style={{ color: group.color }} />
                </div>
                <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: group.color }}>{group.label}</p>
                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: `${group.color}12`, color: group.color }}>{group.items.length}</span>
              </div>
              <div className="space-y-1.5">
                {group.items.map((conn) => {
                  const isA = conn.product_a_id === productId;
                  return (
                    <div
                      key={conn.id}
                      className="flex items-center gap-3 px-3 py-2.5 rounded-lg border"
                      style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
                    >
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[10px] font-bold" style={{ color: "var(--color-ink-muted)" }}>
                            {isA ? productName : `${conn.other_brand} ${conn.other_model}`}
                          </span>
                          <i className={`${group.icon} text-[9px]`} style={{ color: group.color }} />
                          <span className="text-[10px] font-bold" style={{ color: "var(--color-ink)" }}>
                            {isA ? `${conn.other_brand} ${conn.other_model}` : productName}
                          </span>
                          {!isA && (
                            <span className="text-[8px] font-bold px-1 py-0.5 rounded-full" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-faint)" }}>reverse</span>
                          )}
                        </div>
                        {conn.notes && (
                          <p className="text-[9px] mt-0.5 truncate" style={{ color: "var(--color-ink-faint)" }}>{conn.notes}</p>
                        )}
                      </div>
                      <button
                        onClick={() => handleDelete(conn.id)}
                        disabled={deletingId === conn.id}
                        className="w-6 h-6 flex items-center justify-center rounded-md cursor-pointer flex-shrink-0 transition-all"
                        style={{ color: "var(--color-ink-faint)" }}
                        onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "var(--color-danger)"; (e.currentTarget as HTMLElement).style.background = "rgba(239,68,68,0.08)"; }}
                        onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = "var(--color-ink-faint)"; (e.currentTarget as HTMLElement).style.background = "transparent"; }}
                      >
                        {deletingId === conn.id ? <i className="ri-loader-4-line animate-spin text-[10px]" /> : <i className="ri-delete-bin-line text-[10px]" />}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}