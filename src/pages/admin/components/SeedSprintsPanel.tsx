import { useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/contexts/ToastContext";
import { ALL_SPRINTS, type Sprint, type SeedProduct, type SeedCapability, type SeedRegion } from "@/data/seedSprints";

const SUPABASE_URL = import.meta.env.VITE_PUBLIC_SUPABASE_URL;
const SUPABASE_KEY = import.meta.env.VITE_PUBLIC_SUPABASE_ANON_KEY;

interface SprintResult {
  sprintId: number;
  inserted: number;
  updated: number;
  skipped: number;
  capabilitiesInserted: number;
  regionsInserted: number;
  errors: string[];
  verifiedCount?: number;
}

interface BulkImportResponse {
  success?: boolean;
  error?: string;
  inserted?: number;
  updated?: number;
  skipped?: number;
  validCount?: number;
  totalReceived?: number;
  errors?: Array<{ index: number; reason: string; product?: string }>;
}

export default function SeedSprintsPanel() {
  const { showToast } = useToast();
  const [runningAll, setRunningAll] = useState(false);
  const [activeSprint, setActiveSprint] = useState<number | null>(null);
  const [results, setResults] = useState<SprintResult[]>([]);
  const [dryRun, setDryRun] = useState(true);

  const runBulkImport = async (products: SeedProduct[]): Promise<{ inserted: number; updated: number; skipped: number; errors: string[]; validCount: number }> => {
    const payload = products.map((p) => ({
      brand: p.brand,
      model_name: p.model_name,
      category: p.category,
      tier: p.tier,
      price_aud: p.price_aud ?? null,
      voltage_v: p.voltage_v ?? null,
      capacity_ah: p.capacity_ah ?? null,
      continuous_watts: p.continuous_watts ?? null,
      peak_watts: p.peak_watts ?? null,
      watt_peak_wp: p.watt_peak_wp ?? null,
      voc_v: p.voc_v ?? null,
      vmp_v: p.vmp_v ?? null,
      isc_a: p.isc_a ?? null,
      imp_a: p.imp_a ?? null,
      efficiency_percent: p.efficiency_percent ?? null,
      max_pv_voltage_v: p.max_pv_voltage_v ?? null,
      mppt_charge_current_a: p.mppt_charge_current_a ?? null,
      max_pv_input_watts: p.max_pv_input_watts ?? null,
      output_current_a: p.output_current_a ?? null,
      max_discharge_current_a: p.max_discharge_current_a ?? null,
      max_charge_current_a: p.max_charge_current_a ?? null,
      input_voltage_range_v: p.input_voltage_range_v ?? null,
      input_voltage_v: p.input_voltage_v ?? null,
      output_voltage_v: p.output_voltage_v ?? null,
      weight_kg: p.weight_kg ?? null,
      warranty_years: p.warranty_years ?? null,
      cycle_life: p.cycle_life ?? null,
      chemistry: p.chemistry ?? null,
      panel_type: p.panel_type ?? null,
      dimensions_mm: p.dimensions_mm ?? null,
      notes: p.notes ?? null,
      affiliate_url: p.affiliate_url ?? null,
      manual_url: p.manual_url ?? null,
      bms_included: p.bms_included ?? null,
      bluetooth_monitoring: p.bluetooth_monitoring ?? null,
      shore_power_input: p.shore_power_input ?? null,
      power_assist: p.power_assist ?? null,
      dual_battery_support: p.dual_battery_support ?? null,
      smart_alternator_compatible: p.smart_alternator_compatible ?? null,
      series_allowed: p.series_allowed ?? null,
      has_built_in_controller: p.has_built_in_controller ?? null,
      is_dual_mppt_dcdc: p.is_dual_mppt_dcdc ?? null,
      connectivity: p.connectivity ?? null,
      pros: p.pros ?? null,
      status: "approved",
    }));

    let data: BulkImportResponse = {};
    let httpError: string | null = null;

    try {
      const res = await fetch(`${SUPABASE_URL}/functions/v1/bulk-product-import`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${SUPABASE_KEY}` },
        body: JSON.stringify({ products: payload, dryRun, triggeredBy: "sprint-seed-panel" }),
      });

      if (!res.ok) {
        const text = await res.text();
        try {
          data = JSON.parse(text) as BulkImportResponse;
        } catch {
          data = { error: `HTTP ${res.status}: ${text.slice(0, 200)}` };
        }
        httpError = data.error ?? `HTTP ${res.status}`;
      } else {
        data = (await res.json()) as BulkImportResponse;
        if (data.success === false && data.error) {
          httpError = data.error;
        }
      }
    } catch (err) {
      httpError = err instanceof Error ? err.message : String(err);
    }

    if (httpError) {
      return {
        inserted: 0,
        updated: 0,
        skipped: products.length,
        errors: [`Edge function failed: ${httpError}`],
        validCount: 0,
      };
    }

    const errors = (data.errors ?? []).map((e) => `${e.product ?? `Index ${e.index}`}: ${e.reason}`);

    // Sanity check: if validCount exists but inserted+updated+skipped doesn't match, warn
    const inserted = data.inserted ?? 0;
    const updated = data.updated ?? 0;
    const skipped = data.skipped ?? 0;
    const validCount = data.validCount ?? 0;
    const total = inserted + updated + skipped;
    if (validCount > 0 && total !== validCount && dryRun === false) {
      errors.push(`Count mismatch: ${validCount} valid products sent, but ${total} accounted for (${inserted} inserted + ${updated} updated + ${skipped} skipped). Some may have failed silently.`);
    }

    return { inserted, updated, skipped, errors, validCount };
  };

  const queryProductIds = async (products: SeedProduct[]): Promise<Map<string, string>> => {
    const ids = new Map<string, string>();
    const brands = [...new Set(products.map((p) => p.brand))];
    for (const brand of brands) {
      const brandProducts = products.filter((p) => p.brand === brand);
      const { data } = await supabase
        .from("products")
        .select("id, brand, model_name, category")
        .eq("brand", brand)
        .in(
          "model_name",
          brandProducts.map((p) => p.model_name),
        );
      if (data) {
        for (const row of data) {
          const key = `${row.brand}|${row.model_name}|${row.category}`;
          ids.set(key, row.id);
        }
      }
    }
    return ids;
  };

  const seedCapabilities = async (
    capabilities: SeedCapability[],
    productIds: Map<string, string>,
  ): Promise<{ inserted: number; errors: string[] }> => {
    if (dryRun) return { inserted: 0, errors: [] };
    const rows: { product_id: string; capability: string }[] = [];
    const errors: string[] = [];
    for (const cap of capabilities) {
      const key = `${cap.brand}|${cap.model_name}|${cap.category}`;
      const id = productIds.get(key);
      if (!id) {
        errors.push(`No product ID for ${key} — skipping capabilities`);
        continue;
      }
      for (const capability of cap.capabilities) {
        rows.push({ product_id: id, capability });
      }
    }
    if (rows.length === 0) return { inserted: 0, errors };
    const { error } = await supabase.from("product_capabilities").upsert(rows, { onConflict: "product_id,capability" });
    if (error) {
      errors.push(`Capability insert error: ${error.message}`);
      return { inserted: 0, errors };
    }
    return { inserted: rows.length, errors };
  };

  const seedRegions = async (
    regions: SeedRegion[],
    productIds: Map<string, string>,
  ): Promise<{ inserted: number; errors: string[] }> => {
    if (dryRun) return { inserted: 0, errors: [] };
    const rows: { product_id: string; region_code: string; availability: string; verified: boolean }[] = [];
    const errors: string[] = [];
    for (const reg of regions) {
      const key = `${reg.brand}|${reg.model_name}|${reg.category}`;
      const id = productIds.get(key);
      if (!id) {
        errors.push(`No product ID for ${key} — skipping regions`);
        continue;
      }
      for (const region of reg.regions) {
        rows.push({ product_id: id, region_code: region, availability: "in_stock", verified: true });
      }
    }
    if (rows.length === 0) return { inserted: 0, errors };
    const { error } = await supabase.from("product_regions").upsert(rows, { onConflict: "product_id,region_code" });
    if (error) {
      errors.push(`Region insert error: ${error.message}`);
      return { inserted: 0, errors };
    }
    return { inserted: rows.length, errors };
  };

  const verifySeededProducts = async (products: SeedProduct[]): Promise<number> => {
    const modelNames = products.map((p) => p.model_name);
    const { count } = await supabase
      .from("products")
      .select("*", { count: "exact", head: true })
      .in("model_name", modelNames);
    return count ?? 0;
  };

  const runSprint = async (sprint: Sprint): Promise<SprintResult> => {
    setActiveSprint(sprint.id);

    // Step 1: Bulk import products
    const importResult = await runBulkImport(sprint.products);

    // Step 2: Query back product IDs
    const productIds = await queryProductIds(sprint.products);

    // Step 3: Seed capabilities
    const capResult = await seedCapabilities(sprint.capabilities, productIds);

    // Step 4: Seed regions
    const regionResult = await seedRegions(sprint.regions, productIds);

    // Step 5: Verify products actually exist in DB (only on real runs)
    let verifiedCount: number | undefined;
    if (!dryRun) {
      verifiedCount = await verifySeededProducts(sprint.products);
      if (verifiedCount !== sprint.products.length) {
        importResult.errors.push(
          `Verification warning: expected ${sprint.products.length} products, but only ${verifiedCount} found in DB after seeding.`,
        );
      }
    }

    const allErrors = [...importResult.errors, ...capResult.errors, ...regionResult.errors];

    return {
      sprintId: sprint.id,
      inserted: importResult.inserted,
      updated: importResult.updated,
      skipped: importResult.skipped,
      capabilitiesInserted: capResult.inserted,
      regionsInserted: regionResult.inserted,
      errors: allErrors,
      verifiedCount,
    };
  };

  const handleRunAll = useCallback(async () => {
    setRunningAll(true);
    setResults([]);
    const newResults: SprintResult[] = [];

    for (const sprint of ALL_SPRINTS) {
      const result = await runSprint(sprint);
      newResults.push(result);
      setResults([...newResults]);
    }

    setRunningAll(false);
    setActiveSprint(null);

    const totalInserted = newResults.reduce((s, r) => s + r.inserted, 0);
    const totalUpdated = newResults.reduce((s, r) => s + r.updated, 0);
    const totalErrors = newResults.reduce((s, r) => s + r.errors.length, 0);

    if (totalErrors > 0) {
      showToast(`Sprints complete with ${totalErrors} errors. Check results below.`, "warning");
    } else {
      showToast(
        `All sprints complete: ${totalInserted} inserted, ${totalUpdated} updated`,
        "success",
      );
    }
  }, [dryRun]);

  const handleRunSingle = async (sprint: Sprint) => {
    const result = await runSprint(sprint);
    setResults((prev) => {
      const filtered = prev.filter((r) => r.sprintId !== sprint.id);
      return [...filtered, result];
    });
    setActiveSprint(null);

    if (result.errors.length > 0) {
      showToast(`Sprint ${sprint.id} complete with ${result.errors.length} errors`, "warning");
    } else {
      showToast(`Sprint ${sprint.id} complete: ${result.inserted} inserted`, "success");
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="rounded-xl p-5 border border-dashed" style={{ borderColor: "var(--color-border)", background: "var(--color-surface-muted)" }}>
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "#c8860a12" }}>
            <i className="ri-stack-line text-lg" style={{ color: "#c8860a" }} />
          </div>
          <div className="flex-1">
            <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>Product Sprint Seeding</p>
            <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
              Run all 4 content sprints (2-5) to fill AU brand gaps, power stations, monitoring, and solar panels.
              Each product includes verified specs, capability mappings, and regional availability.
            </p>
            <p className="text-xs mt-2" style={{ color: "var(--color-ink-faint)" }}>
              Total products in seed data: <strong style={{ color: "var(--color-ink)" }}>{ALL_SPRINTS.reduce((s, sp) => s + sp.products.length, 0)}</strong>
              {" · "}Sprints: <strong style={{ color: "var(--color-ink)" }}>{ALL_SPRINTS.length}</strong>
            </p>
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="flex items-center gap-3 flex-wrap">
        <label className="flex items-center gap-2 text-xs cursor-pointer" style={{ color: "var(--color-ink-faint)" }}>
          <input
            type="checkbox"
            checked={dryRun}
            onChange={(e) => setDryRun(e.target.checked)}
            className="w-3.5 h-3.5 rounded cursor-pointer"
            style={{ accentColor: "#c8860a" }}
          />
          Dry run (test only, no DB writes)
        </label>
        <button
          onClick={handleRunAll}
          disabled={runningAll}
          className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white transition-colors disabled:opacity-40 cursor-pointer whitespace-nowrap ml-auto"
          style={{ background: "#c8860a" }}
        >
          {runningAll ? (
            <div className="w-3.5 h-3.5 border border-white/30 border-t-white rounded-full animate-spin" />
          ) : (
            <i className="ri-rocket-line" />
          )}
          {runningAll ? "Running sprints..." : dryRun ? "Test All Sprints" : "Run All Sprints"}
        </button>
      </div>

      {/* Sprint cards */}
      <div className="space-y-3">
        {ALL_SPRINTS.map((sprint) => {
          const isRunning = activeSprint === sprint.id;
          const result = results.find((r) => r.sprintId === sprint.id);

          return (
            <div
              key={sprint.id}
              className="rounded-xl border p-4"
              style={{
                borderColor: isRunning ? "rgba(var(--color-build-rgb, 200,134,10), 0.25)" : "var(--color-border)",
                background: isRunning ? "#c8860a06" : "#ffffff",
              }}
            >
              <div className="flex items-center justify-between gap-4 flex-wrap">
                <div className="flex items-center gap-3">
                  <div
                    className="w-8 h-8 flex items-center justify-center rounded-lg text-xs font-bold flex-shrink-0"
                    style={{
                      background: isRunning ? "#c8860a15" : "#f2ede6",
                      color: isRunning ? "#c8860a" : "#6b7c6e",
                    }}
                  >
                    {isRunning ? <div className="w-3.5 h-3.5 border border-current border-t-transparent rounded-full animate-spin" /> : sprint.id}
                  </div>
                  <div>
                    <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{sprint.name}</p>
                    <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                      {sprint.products.length} products · {sprint.capabilities.length} capability mappings · {sprint.regions.length} region records
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => handleRunSingle(sprint)}
                  disabled={runningAll || isRunning}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors disabled:opacity-40 cursor-pointer whitespace-nowrap flex-shrink-0"
                  style={{
                    background: "var(--color-surface-muted)",
                    border: "1px solid var(--color-border)",
                    color: "var(--color-ink-muted)",
                  }}
                >
                  {isRunning ? (
                    <div className="w-3 h-3 border rounded-full animate-spin" style={{ borderColor: "#6b7c6e40", borderTopColor: "#6b7c6e" }} />
                  ) : (
                    <i className="ri-play-line" />
                  )}
                  {isRunning ? "Running..." : dryRun ? "Test" : "Run"}
                </button>
              </div>

              {/* Result */}
              {result && (
                <div className="mt-3 pt-3 grid grid-cols-2 sm:grid-cols-6 gap-2" style={{ borderTop: "1px solid var(--color-surface-border)" }}>
                  <div className="rounded-lg px-3 py-2" style={{ background: "var(--color-surface-muted)" }}>
                    <p className="text-[9px] uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Inserted</p>
                    <p className="text-sm font-bold" style={{ color: "#16a34a" }}>{result.inserted}</p>
                  </div>
                  <div className="rounded-lg px-3 py-2" style={{ background: "var(--color-surface-muted)" }}>
                    <p className="text-[9px] uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Updated</p>
                    <p className="text-sm font-bold" style={{ color: "#c8860a" }}>{result.updated}</p>
                  </div>
                  <div className="rounded-lg px-3 py-2" style={{ background: "var(--color-surface-muted)" }}>
                    <p className="text-[9px] uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Skipped</p>
                    <p className="text-sm font-bold" style={{ color: "#dc2626" }}>{result.skipped}</p>
                  </div>
                  <div className="rounded-lg px-3 py-2" style={{ background: "var(--color-surface-muted)" }}>
                    <p className="text-[9px] uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Capabilities</p>
                    <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{result.capabilitiesInserted}</p>
                  </div>
                  <div className="rounded-lg px-3 py-2" style={{ background: "var(--color-surface-muted)" }}>
                    <p className="text-[9px] uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Regions</p>
                    <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{result.regionsInserted}</p>
                  </div>
                  {result.verifiedCount !== undefined && (
                    <div className="rounded-lg px-3 py-2" style={{ background: "var(--color-surface-muted)" }}>
                      <p className="text-[9px] uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Verified</p>
                      <p className="text-sm font-bold" style={{ color: result.verifiedCount === sprint.products.length ? "#16a34a" : "#dc2626" }}>
                        {result.verifiedCount}/{sprint.products.length}
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* Errors */}
              {result && result.errors.length > 0 && (
                <div className="mt-2 space-y-1">
                  {result.errors.slice(0, 5).map((err, i) => (
                    <p key={i} className="text-[11px]" style={{ color: "#dc2626a0" }}>{err}</p>
                  ))}
                  {result.errors.length > 5 && (
                    <p className="text-[11px]" style={{ color: "var(--color-ink-faint)" }}>+{result.errors.length - 5} more errors</p>
                  )}
                </div>
              )}

              {/* Product preview */}
              <div className="mt-3">
                <p className="text-[10px] font-bold uppercase tracking-widest mb-2" style={{ color: "var(--color-ink-faint)" }}>
                  Products in this sprint
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {sprint.products.slice(0, 8).map((p, i) => (
                    <span
                      key={i}
                      className="text-[10px] px-2 py-1 rounded-md border whitespace-nowrap"
                      style={{ borderColor: "var(--color-border)", background: "var(--color-surface-muted)", color: "var(--color-ink-muted)" }}
                    >
                      {p.brand} {p.model_name}
                    </span>
                  ))}
                  {sprint.products.length > 8 && (
                    <span className="text-[10px] px-2 py-1 rounded-md whitespace-nowrap" style={{ color: "var(--color-ink-faint)" }}>
                      +{sprint.products.length - 8} more
                    </span>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Capability Seeding (Sprint 7/10 data) */}
      <div className="rounded-xl border p-4" style={{ borderColor: "var(--color-border)", background: "var(--color-card)" }}>
        <div className="flex items-center gap-3 mb-3">
          <div className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "#05966912" }}>
            <i className="ri-git-merge-line text-sm" style={{ color: "#059669" }} />
          </div>
          <div>
            <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Product Capability Seeder</p>
            <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
              Seeds controller_type, port_spec, shared_negative, monitoring_connectivity on DCC50S, Manager30, MultiPlus, SmartShunt, BMV-712 etc.
            </p>
          </div>
        </div>
        <div className="flex gap-2 flex-wrap">
          {["seed", "migrate", "list"].map((action) => (
            <button
              key={action}
              onClick={async () => {
                try {
                  const res = await fetch(`${SUPABASE_URL}/functions/v1/seed-product-capabilities`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json", Authorization: `Bearer ${SUPABASE_KEY}` },
                    body: JSON.stringify({ action }),
                  });
                  const json = await res.json();
                  if (action === "list") {
                    console.log("[seed-product-capabilities list]", json);
                    showToast(`Listed ${Array.isArray(json.products) ? json.products.length : "?"} products. See console for details.`, "success");
                  } else {
                    showToast(
                      json.seeded != null
                        ? `${action}: ${json.seeded} products updated, ${json.skipped ?? 0} skipped`
                        : (json.error ?? "Done"),
                      json.error ? "error" : "success",
                    );
                  }
                } catch (e) {
                  showToast(`Error: ${e instanceof Error ? e.message : String(e)}`, "error");
                }
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap border"
              style={{ background: action === "seed" ? "rgba(5,150,105,0.07)" : "var(--color-surface-muted)", borderColor: action === "seed" ? "rgba(5,150,105,0.3)" : "var(--color-border)", color: action === "seed" ? "#059669" : "var(--color-ink-muted)" }}
            >
              <i className={action === "seed" ? "ri-database-2-line" : action === "migrate" ? "ri-shuffle-line" : "ri-list-check"} />
              {action.charAt(0).toUpperCase() + action.slice(1)} Products
            </button>
          ))}
        </div>
      </div>

      {/* Validation sprint (Sprint 9) */}
      <div className="rounded-xl border p-4" style={{ borderColor: "var(--color-border)", background: "var(--color-card)" }}>
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 flex items-center justify-center rounded-lg text-xs font-bold flex-shrink-0" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)" }}>9</div>
            <div>
              <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Validation &amp; Search Test</p>
              <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>After seeding, verify top AU brands return results in product search</p>
            </div>
          </div>
          <button
            onClick={async () => {
              const testBrands = ["KickAss", "Baintech", "Thunder", "Hard Korr", "CTEK", "Projecta", "Enerdrive"];
              const found: string[] = [];
              const missing: string[] = [];
              for (const brand of testBrands) {
                const { data } = await supabase.from("products").select("id").eq("brand", brand).limit(1);
                if (data && data.length > 0) found.push(brand);
                else missing.push(brand);
              }
              showToast(
                missing.length === 0
                  ? `All ${testBrands.length} AU brands found in database`
                  : `Missing: ${missing.join(", ")}`,
                missing.length === 0 ? "success" : "warning",
              );
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap flex-shrink-0"
            style={{ background: "var(--color-surface-muted)", border: "1px solid var(--color-border)", color: "var(--color-ink-muted)" }}
          >
            <i className="ri-search-line" /> Test Search
          </button>
        </div>
      </div>
    </div>
  );
}