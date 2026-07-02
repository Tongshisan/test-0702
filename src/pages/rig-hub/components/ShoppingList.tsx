/**
 * ShoppingList — Auto-generated BOM + offload-sourced shopping items
 *
 * Shows what to buy, with specs, estimated prices, and export options.
 * Pulls from both the component wizard results AND the offload system.
 */

import { useState, useMemo, useEffect } from "react";
import { OffGridSystem } from "@/lib/systemData";
import { loadAllLoadProfiles } from "@/pages/rig-hub/loads/data";
import { loadInbox, saveInbox, type GTDItem } from "@/lib/gtdItems";
import ContextualUpgradePrompt from "@/components/feature/ContextualUpgradePrompt";
import { useUserTier } from "@/hooks/useUserTier";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";

/* ── Unified palette ── */
const P = {
  a: "var(--color-build)",
  aSoft: "color-mix(in srgb, var(--color-build) 6%, transparent)",
  aLight: "color-mix(in srgb, var(--color-build) 10%, transparent)",
  aMed: "color-mix(in srgb, var(--color-build) 18%, transparent)",
  aText: "var(--color-build)",
  critical: "var(--color-danger)",
  criticalBg: "color-mix(in srgb, var(--color-danger) 6%, transparent)",
  ok: "var(--color-success)",
  okBg: "color-mix(in srgb, var(--color-success) 6%, transparent)",
  border: "var(--color-surface-border)",
  bg: "var(--color-card)",
  ink: "var(--color-ink)",
  inkMuted: "var(--color-ink-muted)",
  inkFaint: "var(--color-ink-faint)",
};

interface MarketplaceListing {
  id: string;
  title: string;
  price: number;
  currency: string;
  condition: string;
  category: string;
  brand: string | null;
  model: string | null;
  wattage: number | null;
  capacity_ah: number | null;
  location: string | null;
  handover_suburb: string | null;
  handover_state: string | null;
  photos: string[] | null;
}

interface Props {
  system: OffGridSystem;
  allSystemIds?: string[];
}

interface BOMItem {
  category: string;
  item: string;
  spec: string;
  qty: number;
  estPriceLow: number;
  estPriceHigh: number;
  urgency: "required" | "recommended" | "optional";
}

export default function ShoppingList({ system, allSystemIds }: Props) {
  const { user } = useAuth();
  const [showExport, setShowExport] = useState(false);
  const { isPaid } = useUserTier();
  const [marketplaceItems, setMarketplaceItems] = useState<MarketplaceListing[]>([]);
  const [marketplaceLoading, setMarketplaceLoading] = useState(false);
  const [offloadItems, setOffloadItems] = useState<GTDItem[]>([]);
  const [showAllRigs, setShowAllRigs] = useState(false);

  // Fetch matching marketplace listings
  useEffect(() => {
    if (!user) return;
    const ec = system.existingComponents ?? { battery: null, inverter: null, panels: null, mppt: null, dcdc: null };
    const missingCategories: string[] = [];
    if (!ec.battery) missingCategories.push("power_storage");
    if (!ec.panels) missingCategories.push("power_generation");
    if (!ec.mppt) missingCategories.push("solar_charging");
    if (!ec.inverter) missingCategories.push("power_conversion");
    if (!ec.dcdc && system.type === "van") missingCategories.push("dc_charging");

    if (missingCategories.length === 0) {
      setMarketplaceItems([]);
      return;
    }

    const load = async () => {
      setMarketplaceLoading(true);
      const { data } = await supabase
        .from("marketplace_listings")
        .select("id, title, price, currency, condition, category, brand, model, wattage, capacity_ah, location, handover_suburb, handover_state, photos")
        .eq("status", "active")
        .in("category", missingCategories)
        .order("created_at", { ascending: false })
        .limit(6);

      if (data) {
        setMarketplaceItems(data.map((d) => ({
          id: d.id,
          title: d.title,
          price: d.price,
          currency: d.currency,
          condition: d.condition,
          category: d.category,
          brand: d.brand,
          model: d.model,
          wattage: d.wattage,
          capacity_ah: d.capacity_ah,
          location: d.location,
          handover_suburb: d.handover_suburb,
          handover_state: d.handover_state,
          photos: d.photos,
        })));
      }
      setMarketplaceLoading(false);
    };
    load();
  }, [system, user]);

  // Load offload-sourced shopping items
  useEffect(() => {
    const loadOffload = async () => {
      const items = await loadInbox(user?.id ?? null);
      const shopping = items.filter((i) =>
        i.dest === "shopping" &&
        i.status !== "discarded" &&
        i.status !== "completed" &&
        (showAllRigs || !i.system_id || i.system_id === system.id)
      );
      setOffloadItems(shopping);
    };
    loadOffload();
  }, [user?.id, system.id, showAllRigs]);

  const items = useMemo((): BOMItem[] => {
    const ec = system.existingComponents ?? { battery: null, inverter: null, panels: null, mppt: null, dcdc: null };
    const lp = loadAllLoadProfiles().find((p) => p.setupId === system.id);
    const totalWh =
      ((lp?.dcLoads ?? []).filter((l) => l.enabled).reduce((s, l) => s + l.watts * l.hoursPerDay * l.qty, 0) ?? 0) +
      ((lp?.acLoads ?? []).filter((l) => l.enabled).reduce((s, l) => s + l.watts * l.hoursPerDay * l.qty, 0) ?? 0);

    const list: BOMItem[] = [];

    // Battery
    if (!ec.battery) {
      const neededAh = Math.ceil((totalWh * (system.autonomyDays ?? 2)) / (system.voltage * 0.8) / 50) * 50;
      list.push({
        category: "Power Storage",
        item: "LiFePO4 Battery Bank",
        spec: `${neededAh}Ah @ ${system.voltage}V (${Math.round(neededAh * system.voltage / 10) / 10}kWh)`,
        qty: 1,
        estPriceLow: Math.round(neededAh * 4),
        estPriceHigh: Math.round(neededAh * 7),
        urgency: "required",
      });
    }

    // Solar panels
    if (!ec.panels) {
      const neededW = Math.ceil((totalWh / 5) / 100) * 100;
      const panelCount = Math.ceil(neededW / 200);
      list.push({
        category: "Power Generation",
        item: "Solar Panels",
        spec: `${panelCount}x 200W monocrystalline (${panelCount * 200}W total)`,
        qty: panelCount,
        estPriceLow: panelCount * 180,
        estPriceHigh: panelCount * 280,
        urgency: "required",
      });
    }

    // MPPT
    if (!ec.mppt && !ec.panels) {
      const panelW = ec.panels ? ec.panels.watts * ec.panels.qty : 400;
      const neededA = Math.ceil((panelW / system.voltage) * 1.25);
      list.push({
        category: "Solar Charging",
        item: "MPPT Charge Controller",
        spec: `${neededA}A @ ${system.voltage}V`,
        qty: 1,
        estPriceLow: 120,
        estPriceHigh: 350,
        urgency: "required",
      });
    }

    // Inverter
    if (!ec.inverter) {
      const peakAcW = (lp?.acLoads ?? []).filter((l) => l.enabled).reduce((s, l) => Math.max(s, (l.peakWatts ?? l.watts) * l.qty), 0) ?? 0;
      if (peakAcW > 0) {
        const invSize = Math.ceil(peakAcW / 500) * 500;
        list.push({
          category: "Power Conversion",
          item: "Pure Sine Inverter",
          spec: `${invSize}W @ ${system.voltage}V`,
          qty: 1,
          estPriceLow: Math.round(invSize * 0.15),
          estPriceHigh: Math.round(invSize * 0.3),
          urgency: "required",
        });
      }
    }

    // DC-DC
    if (!ec.dcdc && system.type === "van") {
      list.push({
        category: "DC Charging",
        item: "DC-DC Charger",
        spec: `40A @ ${system.voltage}V (alternator charging)`,
        qty: 1,
        estPriceLow: 150,
        estPriceHigh: 300,
        urgency: "recommended",
      });
    }

    // Cables & fuses
    list.push({
      category: "Distribution",
      item: "Cable & Fuse Kit",
      spec: "6mm² twin-core + fuse holders + lugs",
      qty: 1,
      estPriceLow: 80,
      estPriceHigh: 150,
      urgency: "required",
    });

    // Battery monitor
    list.push({
      category: "Monitoring",
      item: "Battery Monitor (shunt-based)",
      spec: "500A shunt + Bluetooth",
      qty: 1,
      estPriceLow: 80,
      estPriceHigh: 200,
      urgency: "recommended",
    });

    return list;
  }, [system]);

  const totalLow = items.reduce((s, i) => s + i.estPriceLow * i.qty, 0);
  const totalHigh = items.reduce((s, i) => s + i.estPriceHigh * i.qty, 0);

  const handleExport = () => {
    const allLines = [
      ["Category", "Item", "Specification", "Qty", "Est. Price Low", "Est. Price High", "Urgency"].join(","),
      ...items.map((i) => [
        i.category, i.item, i.spec, i.qty,
        `$${i.estPriceLow}`, `$${i.estPriceHigh}`, i.urgency,
      ].join(",")),
    ];

    // Add offload items
    if (offloadItems.length > 0) {
      allLines.push(["", "", "", "", "", "", ""].join(","));
      allLines.push(["From Offload", "", "", "", "", "", ""].join(","));
      offloadItems.forEach((oi) => {
        allLines.push(["Manual item", oi.text, "", "1", "", "", ""].join(","));
      });
    }

    const csv = allLines.join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `shopping-list-${system.name}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const hasAnyItems = items.length > 0 || offloadItems.length > 0;

  if (!hasAnyItems) {
    return (
      <div className="rounded-2xl border p-6 text-center" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
        <p className="text-sm font-semibold" style={{ color: "var(--color-ink)" }}>Your shopping list is empty</p>
        <p className="text-xs mt-1" style={{ color: "var(--color-ink-muted)" }}>All core components are logged and no items are pending from your offload inbox.</p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border overflow-hidden" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
        <div className="p-5 border-b" style={{ borderColor: "var(--color-surface-border)" }}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 flex items-center justify-center rounded-xl" style={{ background: P.aLight }}>
                <i className="ri-shopping-cart-line text-lg" style={{ color: P.a }} />
              </div>
              <div>
                <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>Shopping List</p>
                <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{items.length + offloadItems.length} items to complete your rig</p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-sm font-black" style={{ color: P.a }}>${totalLow}–${totalHigh}</p>
              <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>estimated total (excl. manual items)</p>
            </div>
          </div>
        </div>

        {/* BOM Items */}
        {items.length > 0 && (
          <div className="divide-y" style={{ borderColor: "var(--color-surface-border)" }}>
            {items.map((item) => (
              <div key={item.item} className="flex items-start gap-3 px-5 py-3.5">
                <div className="w-6 h-6 flex items-center justify-center rounded-full flex-shrink-0 mt-0.5" style={{
                  background: item.urgency === "required" ? P.criticalBg : item.urgency === "recommended" ? P.aSoft : "color-mix(in srgb, #0000.03)",
                }}>
                  <div className="w-2 h-2 rounded-full" style={{
                    background: item.urgency === "required" ? P.critical : item.urgency === "recommended" ? P.a : "#a0a89e",
                  }} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-xs font-semibold" style={{ color: "var(--color-ink)" }}>{item.item}</p>
                    <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full uppercase" style={{
                      background: item.urgency === "required" ? P.criticalBg : item.urgency === "recommended" ? P.aSoft : "color-mix(in srgb, #0000.03)",
                      color: item.urgency === "required" ? P.critical : item.urgency === "recommended" ? P.aText : "#a0a89e",
                    }}>
                      {item.urgency}
                    </span>
                  </div>
                  <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>{item.spec}</p>
                </div>
                <div className="text-right flex-shrink-0">
                  <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>×{item.qty}</p>
                  <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>${item.estPriceLow}–${item.estPriceHigh}</p>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Offload-sourced items */}
        {offloadItems.length > 0 && (
          <div>
            <div className="flex items-center justify-between px-5 py-3 border-t" style={{ borderColor: "var(--color-surface-border)" }}>
              <div className="flex items-center gap-2">
                <i className="ri-inbox-line text-xs" style={{ color: P.inkFaint }} />
                <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: "var(--color-ink-faint)" }}>From Offload ({offloadItems.length})</p>
              </div>
              {(allSystemIds && allSystemIds.length > 1) && (
                <button
                  onClick={() => setShowAllRigs(!showAllRigs)}
                  className="text-[9px] font-bold px-2 py-1 rounded-full cursor-pointer transition-all"
                  style={{
                    background: showAllRigs ? P.aSoft : "var(--color-surface-alt)",
                    color: showAllRigs ? P.aText : "var(--color-ink-muted)",
                    border: `1px solid ${showAllRigs ? P.aMed : "var(--color-surface-border)"}`,
                  }}
                >
                  {showAllRigs ? "All rigs" : "This rig only"}
                </button>
              )}
            </div>
            <div className="divide-y" style={{ borderColor: "var(--color-surface-border)" }}>
              {offloadItems.map((oi) => (
                <div key={oi.id} className="flex items-start gap-3 px-5 py-3">
                  <div className="w-6 h-6 flex items-center justify-center rounded-full flex-shrink-0 mt-0.5" style={{ background: P.aSoft }}>
                    <i className="ri-shopping-cart-line text-[10px]" style={{ color: P.a }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold" style={{ color: "var(--color-ink)" }}>{oi.text}</p>
                    <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
                      Added {new Date(oi.created_at).toLocaleDateString("en", { day: "numeric", month: "short" })}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Conversion prompt for free users */}
        {!isPaid && items.length > 0 && (
          <div className="px-4 pb-4">
            <ContextualUpgradePrompt context="component_wizard" />
          </div>
        )}

        <div className="p-4 border-t flex gap-2 flex-wrap" style={{ borderColor: "var(--color-surface-border)" }}>
          <button
            onClick={() => {
              const inbox = JSON.parse(localStorage.getItem("offgrid_gtd_inbox") ?? "[]") as GTDItem[];
              const newItems: GTDItem[] = items
                .filter((i) => i.urgency === "required")
                .map((i) => ({
                  id: `cap_shop_${Date.now()}_${Math.random().toString(36).slice(2)}`,
                  text: `Buy: ${i.item} — ${i.spec} (~$${i.estPriceLow}–$${i.estPriceHigh})`,
                  item_type: "inbox" as const,
                  capture_type: "part" as const,
                  processed: false,
                  status: "inbox" as const,
                  dest: "shopping" as const,
                  system_id: system.id,
                  created_at: new Date().toISOString(),
                }));
              const updated = [...newItems, ...inbox];
              localStorage.setItem("offgrid_gtd_inbox", JSON.stringify(updated));
              saveInbox(user?.id ?? null, updated);
              window.dispatchEvent(new StorageEvent("storage", { key: "offgrid_gtd_inbox" }));
            }}
            className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap border"
            style={{ borderColor: P.aMed, color: P.aText, background: P.aSoft }}
          >
            <i className="ri-inbox-archive-line" />Add to Offload
          </button>
          <button
            onClick={handleExport}
            className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap"
            style={{ background: P.a }}
          >
            <i className="ri-download-line" />Download List
          </button>
        </div>
      </div>

      {/* ── Marketplace Integration ── */}
      {marketplaceItems.length > 0 && (
        <div className="rounded-2xl border overflow-hidden" style={{ background: P.bg, borderColor: P.border }}>
          <div className="p-5 border-b" style={{ borderColor: P.border }}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 flex items-center justify-center rounded-xl" style={{ background: P.aLight }}>
                  <i className="ri-store-line text-lg" style={{ color: P.a }} />
                </div>
                <div>
                  <p className="text-sm font-extrabold" style={{ color: P.ink }}>From the Marketplace</p>
                  <p className="text-[10px]" style={{ color: P.inkFaint }}>{marketplaceItems.length} active listings match what you need</p>
                </div>
              </div>
              <a href="/marketplace" className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-[11px] font-bold cursor-pointer whitespace-nowrap" style={{ background: P.aSoft, color: P.aText, border: `1px solid ${P.aMed}` }}>
                <i className="ri-store-2-line text-xs" />Browse All
              </a>
            </div>
          </div>

          <div className="divide-y" style={{ borderColor: P.border }}>
            {marketplaceItems.map((listing) => (
              <a
                key={listing.id}
                href={`/marketplace/${listing.id}`}
                className="flex items-start gap-3 px-5 py-3.5 cursor-pointer transition-all hover:bg-black/[0.02]"
              >
                <div className="w-10 h-10 flex items-center justify-center rounded-lg flex-shrink-0 overflow-hidden" style={{ background: P.aSoft }}>
                  {listing.photos && listing.photos.length > 0 ? (
                    <img src={listing.photos[0]} alt={listing.title} className="w-full h-full object-cover" loading="lazy" />
                  ) : (
                    <i className="ri-image-line text-sm" style={{ color: P.aText }} />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-xs font-semibold" style={{ color: P.ink }}>{listing.title}</p>
                    <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full uppercase" style={{ background: P.aSoft, color: P.aText }}>
                      {listing.condition}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 mt-1 flex-wrap">
                    <span className="text-xs font-bold" style={{ color: P.a }}>
                      {listing.currency} {listing.price}
                    </span>
                    {(listing.brand || listing.model) && (
                      <span className="text-[10px]" style={{ color: P.inkMuted }}>
                        {[listing.brand, listing.model].filter(Boolean).join(" ")}
                      </span>
                    )}
                    {listing.wattage && (
                      <span className="text-[10px]" style={{ color: P.inkFaint }}>{listing.wattage}W</span>
                    )}
                    {listing.capacity_ah && (
                      <span className="text-[10px]" style={{ color: P.inkFaint }}>{listing.capacity_ah}Ah</span>
                    )}
                    {(listing.handover_suburb || listing.handover_state || listing.location) && (
                      <span className="text-[10px]" style={{ color: P.inkFaint }}>
                        <i className="ri-map-pin-line text-[9px] mr-0.5" />
                        {[listing.handover_suburb, listing.handover_state, listing.location].filter(Boolean).slice(0, 2).join(", ")}
                      </span>
                    )}
                  </div>
                </div>
                <i className="ri-arrow-right-line text-xs flex-shrink-0 mt-2" style={{ color: P.inkFaint }} />
              </a>
            ))}
          </div>
        </div>
      )}

      {marketplaceLoading && (
        <div className="rounded-2xl border p-6 text-center" style={{ background: P.bg, borderColor: P.border }}>
          <i className="ri-loader-4-line animate-spin text-lg mb-2" style={{ color: P.inkFaint }} />
          <p className="text-xs" style={{ color: P.inkMuted }}>Checking marketplace for matching listings...</p>
        </div>
      )}
    </div>
  );
}