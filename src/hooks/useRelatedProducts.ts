/**
 * useRelatedProducts.ts
 *
 * Hook that queries product_connections for related / compatible
 * products after the user selects a real product.
 *
 * Returns:
 *   – products that work WITH the selected item (compatible_with)
 *   – products the selected item REQUIRES (requires, requires_dongle_for)
 *   – smart category-based suggestions (e.g. battery → monitor)
 */

import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { type ProductCapability } from "@/lib/productCapabilities";

export interface RelatedProduct {
  id: string;
  brand: string;
  model_name: string;
  category: string;
  connectionType: string;
  notes: string | null;
  capabilities: ProductCapability[];
  reason: string; // human-readable why this is suggested
  priority: "high" | "medium" | "low";
}

function inferCategoryFromCapability(cap: string): string {
  const map: Record<string, string> = {
    battery_storage: "battery",
    solar_generation: "solar_panel",
    ac_inversion: "inverter",
    mppt_charging: "mppt_charger",
    dc_dc_charging: "dc_dc_charger",
    monitoring: "monitoring",
    portable_power_station: "integrated_system",
  };
  return map[cap] ?? "accessories";
}

/** Smart suggestions that are NOT in product_connections but are
 *  practically required for a given category */
function getSmartSuggestions(
  selectedCategory: string,
  selectedCapabilities: ProductCapability[],
): Array<{ category: string; reason: string; priority: "high" | "medium" | "low" }> {
  const suggestions: Array<{ category: string; reason: string; priority: "high" | "medium" | "low" }> = [];

  if (selectedCategory === "battery" || selectedCapabilities.includes("battery_storage")) {
    suggestions.push({
      category: "monitoring",
      reason: "A battery monitor / shunt lets you see state-of-charge accurately. You cannot manage what you cannot measure.",
      priority: "high",
    });
    suggestions.push({
      category: "accessories",
      reason: "Cables, fuses and busbars are sized after you confirm your battery — we'll guide you through that.",
      priority: "medium",
    });
  }

  if (selectedCategory === "inverter" || selectedCapabilities.includes("ac_inversion")) {
    suggestions.push({
      category: "accessories",
      reason: "Inverters need correctly sized DC cables and a high-current fuse (ANL or Class T depending on bank size) within 300mm of the battery positive terminal. Fuse size = battery max discharge A × 1.1, rounded up to nearest commercial size. Undersized cables are the #1 cause of inverter under-voltage faults.",
      priority: "high",
    });
  }

  if (selectedCategory === "solar_panel" || selectedCapabilities.includes("solar_generation")) {
    suggestions.push({
      category: "mppt_charger",
      reason: "Solar panels need a charge controller (MPPT or PWM) to regulate voltage for your battery bank.",
      priority: "high",
    });
  }

  if (selectedCategory === "mppt_charger" || selectedCapabilities.includes("mppt_charging")) {
    suggestions.push({
      category: "accessories",
      reason: "MPPT controllers need PV breakers or fuses on both input and output sides for safety.",
      priority: "medium",
    });
  }

  if (selectedCategory === "dc_dc_charger" || selectedCapabilities.includes("dc_dc_charging")) {
    suggestions.push({
      category: "accessories",
      reason: "DC-DC chargers need an ignition-sense wire and a fuse on the input side from your vehicle battery.",
      priority: "medium",
    });
  }

  return suggestions;
}

export function useRelatedProducts() {
  const [related, setRelated] = useState<RelatedProduct[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);

  const fetchRelated = useCallback(
    async (productId: string, productCategory?: string, productCapabilities?: ProductCapability[]) => {
      setLoading(true);
      setSelectedProductId(productId);

      try {
        // 1. Query product_connections for the selected product
        const { data: connections } = await supabase
          .from("product_connections")
          .select(
            "connection_type, notes, product_b_id, products!product_connections_product_b_id_fkey(id, brand, model_name, category, product_capabilities(capability))"
          )
          .eq("product_a_id", productId)
          .in("connection_type", ["compatible_with", "requires", "requires_dongle_for"]);

        const { data: reverseConnections } = await supabase
          .from("product_connections")
          .select(
            "connection_type, notes, product_a_id, products!product_connections_product_a_id_fkey(id, brand, model_name, category, product_capabilities(capability))"
          )
          .eq("product_b_id", productId)
          .in("connection_type", ["compatible_with", "requires", "requires_dongle_for"]);

        const all: RelatedProduct[] = [];

        const processRow = (row: Record<string, unknown>, direction: "forward" | "reverse") => {
          const product = (
            (row as unknown as Record<string, unknown>).products as Record<string, unknown> | undefined
          );
          if (!product) return;
          const id = product.id as string;
          if (id === productId) return; // skip self

          const type = row.connection_type as string;
          const caps = ((product.product_capabilities as Array<{ capability: string }>) ?? []).map(
            (c) => c.capability as ProductCapability
          );

          let reason = row.notes as string | null;
          let priority: "high" | "medium" | "low" = "medium";

          if (type === "requires" || type === "requires_dongle_for") {
            reason = reason ?? "Required for full functionality";
            priority = "high";
          } else if (type === "compatible_with") {
            reason = reason ?? "Works great with this product";
            priority = "medium";
          }

          all.push({
            id,
            brand: (product.brand as string) ?? "Unknown",
            model_name: (product.model_name as string) ?? "Unknown",
            category: (product.category as string) ?? "unknown",
            connectionType: type,
            notes: row.notes as string | null,
            capabilities: caps,
            reason,
            priority,
          });
        };

        if (connections) {
          for (const row of connections) processRow(row as Record<string, unknown>, "forward");
        }
        if (reverseConnections) {
          for (const row of reverseConnections) processRow(row as Record<string, unknown>, "reverse");
        }

        // 2. Add smart category-based suggestions
        const smart = getSmartSuggestions(productCategory ?? "", productCapabilities ?? []);
        if (smart.length > 0) {
          // For smart suggestions, fetch one example product per category
          const catFilters = [...new Set(smart.map((s) => s.category))];
          const { data: catProducts } = await supabase
            .from("products")
            .select(
              "id, brand, model_name, category, product_capabilities(capability)"
            )
            .eq("status", "approved")
            .in("category", catFilters)
            .limit(catFilters.length * 2);

          if (catProducts) {
            for (const suggestion of smart) {
              // Pick the first product in this category that isn't already in the list
              const match = catProducts.find(
                (p) =>
                  p.category === suggestion.category &&
                  !all.some((a) => a.id === (p.id as string))
              );
              if (match) {
                const caps = ((match.product_capabilities as Array<{ capability: string }>) ?? []).map(
                  (c) => c.capability as ProductCapability
                );
                all.push({
                  id: match.id as string,
                  brand: (match.brand as string) ?? "Unknown",
                  model_name: (match.model_name as string) ?? "Unknown",
                  category: (match.category as string) ?? "unknown",
                  connectionType: "smart_suggestion",
                  notes: null,
                  capabilities: caps,
                  reason: suggestion.reason,
                  priority: suggestion.priority,
                });
              }
            }
          }
        }

        // Deduplicate by id, keep highest priority
        const deduped = new Map<string, RelatedProduct>();
        for (const item of all) {
          const existing = deduped.get(item.id);
          if (!existing || priorityRank(item.priority) > priorityRank(existing.priority)) {
            deduped.set(item.id, item);
          }
        }

        // Sort: high priority first, then connection type
        const sorted = Array.from(deduped.values()).sort((a, b) => {
          const rankDiff = priorityRank(b.priority) - priorityRank(a.priority);
          if (rankDiff !== 0) return rankDiff;
          return a.model_name.localeCompare(b.model_name);
        });

        setRelated(sorted);
      } catch (err) {
        console.error("useRelatedProducts error:", err);
        setRelated([]);
      } finally {
        setLoading(false);
      }
    },
    []
  );

  const clear = useCallback(() => {
    setRelated([]);
    setSelectedProductId(null);
  }, []);

  return { related, loading, selectedProductId, fetchRelated, clear };
}

function priorityRank(p: "high" | "medium" | "low"): number {
  return p === "high" ? 3 : p === "medium" ? 2 : 1;
}