/**
 * RigShoppingListWidget — Shows shopping-list captures for this rig
 * Displayed in the rig hub sidebar on the overview tab.
 */

import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { loadShoppingItems, type GTDItem } from "@/lib/gtdItems";

interface Props {
  systemId: string;
}

export default function RigShoppingListWidget({ systemId }: Props) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [items, setItems] = useState<GTDItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [collapsed, setCollapsed] = useState(false);

  const loadItems = useCallback(async () => {
    if (!user?.id) { setLoading(false); return; }
    setLoading(true);
    try {
      const result = await loadShoppingItems(user.id, systemId);
      setItems(result);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [user?.id, systemId]);

  useEffect(() => {
    loadItems();
  }, [loadItems]);

  // Reload when something is captured
  useEffect(() => {
    const onUpdate = () => loadItems();
    window.addEventListener("offgrid:offload-count-updated", onUpdate);
    return () => window.removeEventListener("offgrid:offload-count-updated", onUpdate);
  }, [loadItems]);

  if (loading) {
    return (
      <div className="rounded-2xl border overflow-hidden" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
        <div className="px-4 py-3">
          <div className="h-3 w-24 rounded-lg animate-pulse" style={{ background: "var(--color-surface-muted)" }} />
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div
        className="rounded-2xl border p-4 cursor-pointer transition-all"
        style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
        onClick={() => window.dispatchEvent(new CustomEvent("offgrid:open-offload-inbox"))}
      >
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-warning) 10%, transparent)" }}>
            <i className="ri-shopping-cart-line text-sm" style={{ color: "var(--color-warning)" }} />
          </div>
          <div>
            <p className="text-xs font-extrabold" style={{ color: "var(--color-ink)" }}>Shopping List</p>
            <p className="text-[10px] leading-relaxed mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
              Capture parts to buy — they'll show up here.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="rounded-2xl border overflow-hidden"
      style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
    >
      {/* Header */}
      <button
        onClick={() => setCollapsed((v) => !v)}
        className="w-full flex items-center justify-between px-4 py-3 border-b cursor-pointer"
        style={{ borderColor: "var(--color-surface-border)" }}
      >
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 flex items-center justify-center rounded-lg" style={{ background: "color-mix(in srgb, var(--color-warning) 12%, transparent)" }}>
            <i className="ri-shopping-cart-line text-xs" style={{ color: "var(--color-warning)" }} />
          </div>
          <span className="text-xs font-extrabold" style={{ color: "var(--color-ink)" }}>Shopping List</span>
          <span
            className="text-[9px] font-black px-1.5 py-0.5 rounded-full"
            style={{ background: "color-mix(in srgb, var(--color-warning) 12%, transparent)", color: "var(--color-warning)" }}
          >
            {items.length}
          </span>
        </div>
        <i
          className={`${collapsed ? "ri-arrow-down-s-line" : "ri-arrow-up-s-line"} text-xs`}
          style={{ color: "var(--color-ink-faint)" }}
        />
      </button>

      {/* Items */}
      {!collapsed && (
        <div className="py-1">
          {items.slice(0, 6).map((item) => (
            <div
              key={item.id}
              className="flex items-start gap-2 px-4 py-2.5"
              style={{ borderBottom: "1px solid var(--color-surface-border)" }}
            >
              <div className="w-1.5 h-1.5 rounded-full flex-shrink-0 mt-1.5" style={{ background: "var(--color-warning)" }} />
              <p className="text-xs leading-snug flex-1 min-w-0" style={{ color: "var(--color-ink)" }}>
                {item.text}
              </p>
            </div>
          ))}
          {items.length > 6 && (
            <div className="px-4 py-2">
              <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>+{items.length - 6} more</span>
            </div>
          )}
          <div className="flex items-center gap-2 px-4 py-2">
            <button
              onClick={() => navigate("/offload?view=inbox")}
              className="flex items-center gap-1 text-[10px] font-bold cursor-pointer whitespace-nowrap"
              style={{ color: "var(--color-warning)" }}
            >
              <i className="ri-external-link-line text-[9px]" />
              View in Offload
            </button>
            <button
              onClick={() => window.dispatchEvent(new CustomEvent("offgrid:open-offload-inbox"))}
              className="flex items-center gap-1 text-[10px] font-bold cursor-pointer whitespace-nowrap ml-auto"
              style={{ color: "var(--color-ink-faint)" }}
            >
              <i className="ri-add-line text-[9px]" />
              Add item
            </button>
          </div>
        </div>
      )}
    </div>
  );
}