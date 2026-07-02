import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/contexts/ToastContext";
import { type ProductConnectionType, type ConnectionDirection } from "@/lib/productCapabilities";

interface ProductStub {
  id: string;
  brand: string;
  model_name: string;
  category: string;
}

interface SeedConnection {
  aBrand: string;
  aModelPattern: string;
  bBrand: string;
  bModelPattern: string;
  type: ProductConnectionType;
  direction: ConnectionDirection;
  properties: Record<string, unknown>;
  source: string;
  confidence_score: number;
  notes: string;
}

// Realistic Victron ecosystem mappings
const VICTRON_SEEDS: SeedConnection[] = [
  // MultiPlus ecosystem
  { aBrand: "Victron", aModelPattern: "MultiPlus", bBrand: "Victron", bModelPattern: "Cerbo GX", type: "compatible_with", direction: "bidirectional", properties: { protocol: "VE.Bus", port_type: "RJ45" }, source: "manufacturer", confidence_score: 100, notes: "Cerbo GX monitors and controls MultiPlus via VE.Bus — full read/write of inverter, charger, and transfer switch settings." },
  { aBrand: "Victron", aModelPattern: "MultiPlus", bBrand: "Victron", bModelPattern: "SmartSolar", type: "compatible_with", direction: "bidirectional", properties: { protocol: "VE.Direct / VE.Can", port_type: "VE.Direct" }, source: "manufacturer", confidence_score: 100, notes: "SmartSolar MPPT controllers integrate with MultiPlus via Cerbo GX — unified battery charging profile and absorption coordination." },
  { aBrand: "Victron", aModelPattern: "MultiPlus", bBrand: "Victron", bModelPattern: "SmartShunt", type: "compatible_with", direction: "bidirectional", properties: { protocol: "VE.Direct / Bluetooth", port_type: "VE.Direct" }, source: "manufacturer", confidence_score: 95, notes: "SmartShunt provides precise battery monitoring for MultiPlus SOC-aware charging and generator auto-start triggers." },
  { aBrand: "Victron", aModelPattern: "MultiPlus", bBrand: "Victron", bModelPattern: "Blue Smart", type: "compatible_with", direction: "bidirectional", properties: { protocol: "VE.Bus / Bluetooth", port_type: "AC-in" }, source: "manufacturer", confidence_score: 95, notes: "Blue Smart IP22/IP65 chargers connect to MultiPlus AC-in for shore power charging — Cerbo GX coordinates all chargers." },
  { aBrand: "Victron", aModelPattern: "MultiPlus", bBrand: "Victron", bModelPattern: "Orion-Tr", type: "compatible_with", direction: "bidirectional", properties: { protocol: "VE.Direct", port_type: "VE.Direct" }, source: "manufacturer", confidence_score: 90, notes: "Orion-Tr DC-DC charger reports to Cerbo GX, coordinating alternator charging with solar and shore." },
  { aBrand: "Victron", aModelPattern: "MultiPlus", bBrand: "Victron", bModelPattern: "Phoenix Inverter", type: "recommended_alternative_for", direction: "a_to_b", properties: { notes: "MultiPlus replaces separate inverter + charger + transfer switch" }, source: "manufacturer", confidence_score: 90, notes: "MultiPlus is the all-in-one upgrade from a standalone Phoenix inverter — adds charging and shore passthrough." },
  { aBrand: "Victron", aModelPattern: "MultiPlus", bBrand: "Victron", bModelPattern: "EasySolar", type: "recommended_alternative_for", direction: "a_to_b", properties: { notes: "EasySolar packages MPPT + MultiPlus in one enclosure" }, source: "manufacturer", confidence_score: 85, notes: "EasySolar is a pre-packaged MultiPlus + MPPT — same ecosystem but simpler wiring." },

  // Cerbo GX ecosystem
  { aBrand: "Victron", aModelPattern: "Cerbo GX", bBrand: "Victron", bModelPattern: "GX Touch", type: "requires", direction: "a_to_b", properties: { protocol: "HDMI / USB", port_type: "HDMI" }, source: "manufacturer", confidence_score: 100, notes: "GX Touch 50 or 70 is the dedicated display for Cerbo GX — plug-and-play over HDMI." },
  { aBrand: "Victron", aModelPattern: "Cerbo GX", bBrand: "Victron", bModelPattern: "VE.Can", type: "compatible_with", direction: "bidirectional", properties: { protocol: "CAN Bus", port_type: "RJ45" }, source: "manufacturer", confidence_score: 95, notes: "VE.Can devices (BMS-Can, Lynx, NMEA2000) connect directly to Cerbo GX for integrated monitoring." },
  { aBrand: "Victron", aModelPattern: "Cerbo GX", bBrand: "Victron", bModelPattern: "RaspberryPi", type: "recommended_alternative_for", direction: "a_to_b", properties: { notes: "Cerbo GX replaces DIY Venus OS on Pi" }, source: "manufacturer", confidence_score: 85, notes: "Cerbo GX is Victron's purpose-built Venus OS hardware — more reliable than a Raspberry Pi for production builds." },

  // SmartSolar ecosystem
  { aBrand: "Victron", aModelPattern: "SmartSolar", bBrand: "Victron", bModelPattern: "Smart Battery Sense", type: "compatible_with", direction: "bidirectional", properties: { protocol: "Bluetooth", port_type: "Bluetooth" }, source: "manufacturer", confidence_score: 95, notes: "Smart Battery Sense sends temperature and voltage to SmartSolar for temperature-compensated charging." },
  { aBrand: "Victron", aModelPattern: "SmartSolar", bBrand: "Victron", bModelPattern: "VE.Direct", type: "compatible_with", direction: "bidirectional", properties: { protocol: "VE.Direct", port_type: "USB / VE.Direct" }, source: "manufacturer", confidence_score: 100, notes: "All SmartSolar controllers have VE.Direct for Cerbo GX, USB-VE.Direct cable, or Bluetooth dongle." },
  { aBrand: "Victron", aModelPattern: "SmartSolar", bBrand: "Victron", bModelPattern: "BlueSolar", type: "recommended_alternative_for", direction: "a_to_b", properties: { notes: "SmartSolar adds Bluetooth to BlueSolar" }, source: "manufacturer", confidence_score: 90, notes: "SmartSolar is the Bluetooth-enabled successor to BlueSolar — same MPPT algorithm, no dongle needed." },

  // Lynx ecosystem
  { aBrand: "Victron", aModelPattern: "Lynx", bBrand: "Victron", bModelPattern: "SmartShunt", type: "compatible_with", direction: "bidirectional", properties: { protocol: "VE.Can", port_type: "VE.Can" }, source: "manufacturer", confidence_score: 90, notes: "SmartShunt 500A/1000A integrates into Lynx Distributor/BMS for full battery monitoring." },
  { aBrand: "Victron", aModelPattern: "Lynx", bBrand: "Victron", bModelPattern: "MultiPlus", type: "compatible_with", direction: "bidirectional", properties: { protocol: "VE.Bus / VE.Can", port_type: "Busbar" }, source: "manufacturer", confidence_score: 90, notes: "Lynx Power In distributes battery power to MultiPlus and loads with fused outputs." },

  // Non-Victron compatibility
  { aBrand: "Victron", aModelPattern: "MultiPlus", bBrand: "Battle Born", bModelPattern: "LiFePO4", type: "compatible_with", direction: "bidirectional", properties: { protocol: "DVCC", port_type: "VE.Bus / BMS-Can" }, source: "community_verified", confidence_score: 85, notes: "Battle Born batteries work with MultiPlus via DVCC when using a Smart Battery Sense or BMS-Can — no closed-loop comms, so set absorption to 14.4V." },
  { aBrand: "Victron", aModelPattern: "MultiPlus", bBrand: "Renogy", bModelPattern: "One Core", type: "not_compatible_with", direction: "bidirectional", properties: { notes: "Renogy One Core only monitors Renogy BT devices" }, source: "community_verified", confidence_score: 90, notes: "Renogy One Core cannot monitor Victron devices — ecosystem lock-in. Use Cerbo GX instead." },
  { aBrand: "Victron", aModelPattern: "SmartSolar", bBrand: "Renogy", bModelPattern: "Solar Panel", type: "compatible_with", direction: "bidirectional", properties: { protocol: "PV", port_type: "MC4" }, source: "manufacturer", confidence_score: 95, notes: "SmartSolar works with any solar panel using MC4 connectors — VOC and ISC matching required." },
  { aBrand: "Victron", aModelPattern: "Orion-Tr", bBrand: "REDARC", bModelPattern: "BCDC", type: "recommended_alternative_for", direction: "a_to_b", properties: { notes: "Orion-Tr Smart has VE.Direct; BCDC has no comms" }, source: "community_verified", confidence_score: 75, notes: "Orion-Tr Smart reports to Cerbo GX; REDARC BCDC is standalone with no monitoring integration. Choose based on ecosystem preference." },
];

// Realistic Renogy ecosystem mappings
const RENOGY_SEEDS: SeedConnection[] = [
  { aBrand: "Renogy", aModelPattern: "One Core", bBrand: "Renogy", bModelPattern: "Rover", type: "compatible_with", direction: "bidirectional", properties: { protocol: "Bluetooth", port_type: "Bluetooth" }, source: "manufacturer", confidence_score: 100, notes: "Rover MPPT controllers connect natively to Renogy One Core via Bluetooth — full monitoring and settings." },
  { aBrand: "Renogy", aModelPattern: "One Core", bBrand: "Renogy", bModelPattern: "Battery", type: "compatible_with", direction: "bidirectional", properties: { protocol: "Bluetooth", port_type: "Bluetooth" }, source: "manufacturer", confidence_score: 95, notes: "Renogy Smart Lithium batteries with BT module report SOC, voltage, temperature to One Core." },
  { aBrand: "Renogy", aModelPattern: "One Core", bBrand: "Renogy", bModelPattern: "Inverter", type: "compatible_with", direction: "bidirectional", properties: { protocol: "Bluetooth", port_type: "Bluetooth" }, source: "manufacturer", confidence_score: 90, notes: "Renogy pure sine inverters with BT module report load and efficiency to One Core." },
  { aBrand: "Renogy", aModelPattern: "One Core", bBrand: "Renogy", bModelPattern: "DC-DC", type: "compatible_with", direction: "bidirectional", properties: { protocol: "Bluetooth", port_type: "Bluetooth" }, source: "manufacturer", confidence_score: 90, notes: "Renogy DC-DC chargers with BT module report charging status to One Core." },
  { aBrand: "Renogy", aModelPattern: "One Core", bBrand: "Victron", bModelPattern: "Cerbo", type: "not_compatible_with", direction: "bidirectional", properties: { notes: "Ecosystem lock-in" }, source: "community_verified", confidence_score: 90, notes: "Renogy One Core cannot monitor Victron devices. Use Cerbo GX for Victron, One Core for Renogy BT." },
  { aBrand: "Renogy", aModelPattern: "Rover", bBrand: "Renogy", bModelPattern: "Solar Panel", type: "compatible_with", direction: "bidirectional", properties: { protocol: "PV", port_type: "MC4" }, source: "manufacturer", confidence_score: 95, notes: "Rover MPPT works with any solar panel — match VOC to controller max and ISC to charge current." },
  { aBrand: "Renogy", aModelPattern: "Rover", bBrand: "Renogy", bModelPattern: "Battery", type: "compatible_with", direction: "bidirectional", properties: { protocol: "Charge profile", port_type: "Battery terminals" }, source: "manufacturer", confidence_score: 90, notes: "Rover MPPT supports lithium (14.4V absorption) and AGM/GEL profiles for Renogy batteries." },
  { aBrand: "Renogy", aModelPattern: "Inverter", bBrand: "Renogy", bModelPattern: "Battery", type: "compatible_with", direction: "bidirectional", properties: { protocol: "DC terminals", port_type: "Ring terminals / lugs" }, source: "manufacturer", confidence_score: 90, notes: "Renogy inverters require correctly sized DC cables and fuse within 300mm of battery positive." },
  { aBrand: "Renogy", aModelPattern: "DC-DC", bBrand: "Renogy", bModelPattern: "Battery", type: "compatible_with", direction: "bidirectional", properties: { protocol: "Charge profile", port_type: "Battery terminals" }, source: "manufacturer", confidence_score: 90, notes: "Renogy DC-DC chargers support multi-stage charging profiles for Renogy lithium and AGM batteries." },
  { aBrand: "Renogy", aModelPattern: "DC-DC", bBrand: "Victron", bModelPattern: "Orion", type: "recommended_alternative_for", direction: "a_to_b", properties: { notes: "Orion-Tr Smart has VE.Direct; Renogy DC-DC is standalone" }, source: "community_verified", confidence_score: 70, notes: "Renogy DC-DC chargers are reliable but have no ecosystem integration. Orion-Tr Smart reports to Cerbo GX." },
];

// Realistic REDARC ecosystem mappings
const REDARC_SEEDS: SeedConnection[] = [
  { aBrand: "REDARC", aModelPattern: "BCDC", bBrand: "REDARC", bModelPattern: "Solar", type: "compatible_with", direction: "bidirectional", properties: { protocol: "PV", port_type: "MC4 / bare wire" }, source: "manufacturer", confidence_score: 95, notes: "BCDC chargers with solar input accept panel VOC up to 32V or 45V depending on model — check model specs." },
  { aBrand: "REDARC", aModelPattern: "BCDC", bBrand: "REDARC", bModelPattern: "Battery", type: "compatible_with", direction: "bidirectional", properties: { protocol: "Charge profile", port_type: "Battery terminals" }, source: "manufacturer", confidence_score: 95, notes: "REDARC BCDC supports lithium (LiFePO4) and all lead-acid chemistries with automatic detection." },
  { aBrand: "REDARC", aModelPattern: "BCDC", bBrand: "REDARC", bModelPattern: "Manager", type: "compatible_with", direction: "bidirectional", properties: { protocol: "CAN / proprietary", port_type: "Wired display" }, source: "manufacturer", confidence_score: 90, notes: "REDARC Manager30 or TVMS integrate with BCDC for remote monitoring and control." },
  { aBrand: "REDARC", aModelPattern: "BCDC", bBrand: "REDARC", bModelPattern: "Gauge", type: "compatible_with", direction: "bidirectional", properties: { protocol: "Analog / digital", port_type: "Wired" }, source: "manufacturer", confidence_score: 85, notes: "REDARC dual battery gauges show voltage and current for both start and auxiliary batteries." },
  { aBrand: "REDARC", aModelPattern: "BCDC", bBrand: "Victron", bModelPattern: "Orion", type: "recommended_alternative_for", direction: "a_to_b", properties: { notes: "BCDC is standalone; Orion-Tr Smart integrates with Victron ecosystem" }, source: "community_verified", confidence_score: 70, notes: "REDARC BCDC is rock-solid Australian engineering but has no ecosystem integration. Orion-Tr Smart for Cerbo GX." },
  { aBrand: "REDARC", aModelPattern: "BCDC", bBrand: "Renogy", bModelPattern: "DC-DC", type: "recommended_alternative_for", direction: "a_to_b", properties: { notes: "BCDC higher build quality; Renogy cheaper with BT" }, source: "community_verified", confidence_score: 65, notes: "REDARC BCDC is more expensive but proven in Australian outback. Renogy DC-DC with BT for budget builds with monitoring." },
  { aBrand: "REDARC", aModelPattern: "Manager", bBrand: "REDARC", bModelPattern: "BCDC", type: "requires", direction: "a_to_b", properties: { protocol: "Wired", port_type: "CAN / signal wire" }, source: "manufacturer", confidence_score: 90, notes: "Manager30 needs a BCDC or compatible charger to manage. It is the brain, BCDC is the muscle." },
  { aBrand: "REDARC", aModelPattern: "Manager", bBrand: "REDARC", bModelPattern: "Solar", type: "compatible_with", direction: "bidirectional", properties: { protocol: "PV", port_type: "MC4" }, source: "manufacturer", confidence_score: 90, notes: "Manager30 can accept solar input directly or manage a separate BCDC charger with solar." },
  { aBrand: "REDARC", aModelPattern: "Manager", bBrand: "REDARC", bModelPattern: "Battery", type: "compatible_with", direction: "bidirectional", properties: { protocol: "Charge profile", port_type: "Battery terminals" }, source: "manufacturer", confidence_score: 90, notes: "Manager30 supports all major battery chemistries with configurable charge profiles." },
];

const ALL_SEEDS = [...VICTRON_SEEDS, ...RENOGY_SEEDS, ...REDARC_SEEDS];

function normalizeModel(model: string): string {
  return model.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function matchProduct(pattern: string, products: ProductStub[]): ProductStub | null {
  const normPattern = normalizeModel(pattern);
  // Exact-ish match: pattern should be contained in the model name (after normalization)
  return products.find((p) => normalizeModel(p.model_name).includes(normPattern)) ?? null;
}

export default function ProductConnectionSeeder() {
  const { showToast } = useToast();
  const [products, setProducts] = useState<ProductStub[]>([]);
  const [loading, setLoading] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [progress, setProgress] = useState(0);
  const [results, setResults] = useState<{ created: number; skipped: number; errors: string[] }>({ created: 0, skipped: 0, errors: [] });
  const [preview, setPreview] = useState<Array<{ seed: SeedConnection; a: ProductStub | null; b: ProductStub | null }>>([]);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("products")
      .select("id, brand, model_name, category")
      .eq("status", "approved")
      .or(`brand.ilike.%Victron%,brand.ilike.%Renogy%,brand.ilike.%REDARC%`)
      .order("brand")
      .limit(200);

    if (error) {
      showToast("Failed to load products", "error");
    } else {
      setProducts(data ?? []);
    }
    setLoading(false);
  }, [showToast]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  // Build preview whenever products change
  useEffect(() => {
    const prev = ALL_SEEDS.map((seed) => ({
      seed,
      a: matchProduct(seed.aModelPattern, products),
      b: matchProduct(seed.bModelPattern, products),
    }));
    setPreview(prev);
  }, [products]);

  const matchedCount = preview.filter((p) => p.a && p.b).length;
  const totalCount = preview.length;

  const runSeed = async () => {
    setSeeding(true);
    setProgress(0);
    setResults({ created: 0, skipped: 0, errors: [] });

    const toCreate = preview.filter((p) => p.a && p.b);
    let created = 0;
    let skipped = 0;
    const errors: string[] = [];

    for (let i = 0; i < toCreate.length; i++) {
      const { seed, a, b } = toCreate[i];
      setProgress(Math.round(((i + 1) / toCreate.length) * 100));

      // Check if connection already exists (both directions)
      const { data: existing } = await supabase
        .from("product_connections")
        .select("id")
        .or(
          `and(product_a_id.eq.${a!.id},product_b_id.eq.${b!.id}),and(product_a_id.eq.${b!.id},product_b_id.eq.${a!.id})`
        )
        .eq("connection_type", seed.type)
        .maybeSingle();

      if (existing) {
        skipped++;
        continue;
      }

      const { error } = await supabase.from("product_connections").insert({
        product_a_id: a!.id,
        product_b_id: b!.id,
        connection_type: seed.type,
        direction: seed.direction,
        properties: seed.properties,
        source: seed.source,
        confidence_score: seed.confidence_score,
        notes: seed.notes,
      });

      if (error) {
        errors.push(`${a!.brand} ${a!.model_name} ↔ ${b!.brand} ${b!.model_name}: ${error.message}`);
      } else {
        created++;
      }
    }

    setResults({ created, skipped, errors });
    setSeeding(false);
    showToast(`Seeded ${created} connections (${skipped} skipped)`, created > 0 ? "success" : "info");
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Product Connection Seeder</p>
          <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>
            {loading ? "Loading products..." : `${products.length} products loaded · ${matchedCount}/${totalCount} seeds match`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={loadProducts}
            disabled={loading || seeding}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold border cursor-pointer whitespace-nowrap transition-all"
            style={{ borderColor: "var(--color-surface-border)", background: "var(--color-surface-alt)", color: "var(--color-ink-muted)" }}
          >
            <i className={`ri-refresh-line ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
          <button
            onClick={runSeed}
            disabled={matchedCount === 0 || seeding}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold text-white cursor-pointer whitespace-nowrap transition-all disabled:opacity-40"
            style={{ background: "#059669" }}
          >
            {seeding ? <i className="ri-loader-4-line animate-spin" /> : <i className="ri-seedling-line" />}
            {seeding ? `Seeding... ${progress}%` : `Seed ${matchedCount} Connections`}
          </button>
        </div>
      </div>

      {/* Progress bar */}
      {seeding && (
        <div className="w-full h-2 rounded-full overflow-hidden" style={{ background: "var(--color-surface-alt)" }}>
          <div
            className="h-full rounded-full transition-all"
            style={{ width: `${progress}%`, background: "#059669" }}
          />
        </div>
      )}

      {/* Results */}
      {(results.created > 0 || results.skipped > 0 || results.errors.length > 0) && (
        <div className="rounded-xl border p-4 space-y-2" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
          <div className="flex items-center gap-3">
            <span className="text-xs font-bold px-2 py-1 rounded-full" style={{ background: "#05966915", color: "#059669" }}>{results.created} created</span>
            <span className="text-xs font-bold px-2 py-1 rounded-full" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-faint)" }}>{results.skipped} skipped</span>
            {results.errors.length > 0 && (
              <span className="text-xs font-bold px-2 py-1 rounded-full" style={{ background: "#ef444415", color: "#ef4444" }}>{results.errors.length} errors</span>
            )}
          </div>
          {results.errors.length > 0 && (
            <div className="max-h-32 overflow-y-auto space-y-1">
              {results.errors.map((err, i) => (
                <p key={i} className="text-[10px]" style={{ color: "#ef4444" }}>{err}</p>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Brand tabs */}
      <div className="flex items-center gap-1">
        {["Victron", "Renogy", "REDARC"].map((brand) => (
          <span
            key={brand}
            className="text-[10px] font-bold px-2.5 py-1 rounded-full"
            style={{
              background: brand === "Victron" ? "#2563eb15" : brand === "Renogy" ? "#f59e0b15" : "#dc262615",
              color: brand === "Victron" ? "#2563eb" : brand === "Renogy" ? "#d97706" : "#dc2626",
            }}
          >
            {brand}
          </span>
        ))}
        <span className="text-[10px] ml-2" style={{ color: "var(--color-ink-faint)" }}>
          {VICTRON_SEEDS.length + RENOGY_SEEDS.length + REDARC_SEEDS.length} predefined rules
        </span>
      </div>

      {/* Preview grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-2 max-h-[600px] overflow-y-auto pr-1">
        {preview.map((p, i) => {
          const matched = !!(p.a && p.b);
          const meta = {
            compatible_with: { color: "#059669", bg: "#05966910" },
            requires: { color: "#2563eb", bg: "#2563eb10" },
            not_compatible_with: { color: "#ef4444", bg: "#ef444410" },
            replaces: { color: "#7c3aed", bg: "#7c3aed10" },
            requires_dongle_for: { color: "#f59e0b", bg: "#f59e0b10" },
            recommended_alternative_for: { color: "#c8860a", bg: "#c8860a10" },
          }[p.seed.type] ?? { color: "#6b7280", bg: "#6b728010" };

          return (
            <div
              key={i}
              className="flex flex-col gap-2 p-3 rounded-xl border transition-all"
              style={{
                background: matched ? meta.bg : "var(--color-surface-alt)",
                borderColor: matched ? `${meta.color}30` : "var(--color-surface-border)",
                opacity: matched ? 1 : 0.5,
              }}
            >
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded" style={{ background: meta.bg, color: meta.color }}>
                  {p.seed.type.replace(/_/g, " ")}
                </span>
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-faint)" }}>
                  {p.seed.direction}
                </span>
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded" style={{ background: SOURCE_COLORS[p.seed.source]?.bg ?? "#6b728010", color: SOURCE_COLORS[p.seed.source]?.text ?? "#6b7280" }}>
                  {p.seed.source}
                </span>
                <span className="text-[10px] font-bold ml-auto" style={{ color: "var(--color-ink-faint)" }}>
                  {p.seed.confidence_score}%
                </span>
              </div>

              <div className="flex items-center gap-2">
                <div className="flex-1 min-w-0">
                  <p className="text-[11px] font-semibold truncate" style={{ color: matched ? "var(--color-ink)" : "var(--color-ink-faint)" }}>
                    {p.a ? `${p.a.brand} ${p.a.model_name}` : <span className="italic">{p.seed.aBrand} {p.seed.aModelPattern}</span>}
                  </p>
                  <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>{p.a?.category ?? "—"}</p>
                </div>
                <i className="ri-arrow-right-line text-[10px] flex-shrink-0" style={{ color: meta.color }} />
                <div className="flex-1 min-w-0">
                  <p className="text-[11px] font-semibold truncate" style={{ color: matched ? "var(--color-ink)" : "var(--color-ink-faint)" }}>
                    {p.b ? `${p.b.brand} ${p.b.model_name}` : <span className="italic">{p.seed.bBrand} {p.seed.bModelPattern}</span>}
                  </p>
                  <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>{p.b?.category ?? "—"}</p>
                </div>
              </div>

              {p.seed.notes && (
                <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{p.seed.notes}</p>
              )}

              {Object.keys(p.seed.properties).length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {p.seed.properties.protocol && (
                    <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-faint)" }}>{p.seed.properties.protocol}</span>
                  )}
                  {p.seed.properties.port_type && (
                    <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-faint)" }}>{p.seed.properties.port_type}</span>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

const SOURCE_COLORS: Record<string, { bg: string; text: string }> = {
  manufacturer: { bg: "#2563eb15", text: "#2563eb" },
  community_verified: { bg: "#05966915", text: "#059669" },
  inferred: { bg: "#f59e0b15", text: "#d97706" },
  admin: { bg: "#6b728015", text: "#6b7280" },
};