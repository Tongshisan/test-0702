/**
 * SpecVerificationPanel — Admin panel for monitoring product spec integrity.
 * 
 * Shows:
 * - Products with unverified/missing specs
 * - Physics check failures (impossible specs like Vmp < 15V for >100W panels)
 * - Products with no spec_source_url (manually maintained = highest risk)
 * - Verification coverage stats
 * 
 * This is the "ShadowFlux Prevention" dashboard — prevents wrong specs
 * from being served to Watt and used in calculations.
 */

import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/contexts/ToastContext";
import { useAuth } from "@/contexts/AuthContext";

interface SpecProduct {
  id: string;
  brand: string;
  model_name: string;
  category: string;
  spec_source: string | null;
  spec_source_url: string | null;
  spec_verified_at: string | null;
  spec_verified_by: string | null;
  spec_physics_check_passed: boolean | null;
  community_verified: boolean | null;
  // Key electrical specs
  watt_peak_wp: number | null;
  voc_v: number | null;
  vmp_v: number | null;
  capacity_ah: number | null;
  voltage_v: number | null;
  max_pv_voltage_v: number | null;
  mppt_charge_current_a: number | null;
  continuous_watts: number | null;
}

type TabKey = "unverified" | "physics_failures" | "no_source" | "all";

const TABS: Array<{ key: TabKey; label: string; icon: string }> = [
  { key: "unverified", label: "Unverified", icon: "ri-shield-check-line" },
  { key: "physics_failures", label: "Physics Failures", icon: "ri-error-warning-line" },
  { key: "no_source", label: "No Source URL", icon: "ri-link-m" },
  { key: "all", label: "All Products", icon: "ri-database-2-line" },
];

/** Run physics checks on a product and return failure reasons */
function checkPhysics(p: SpecProduct): string[] {
  const failures: string[] = [];
  
  // Solar panel checks
  if (p.category === "solar_panel" && p.watt_peak_wp && p.watt_peak_wp > 50) {
    if (p.vmp_v !== null && p.vmp_v < 15) {
      failures.push(`Vmp too low for ${p.watt_peak_wp}W panel (${p.vmp_v}V — should be ≥15V)`);
    }
    if (p.voc_v !== null && p.vmp_v !== null && p.voc_v > 0 && p.vmp_v > p.voc_v) {
      failures.push(`Vmp (${p.vmp_v}V) cannot exceed Voc (${p.voc_v}V)`);
    }
    if (p.voc_v !== null && p.watt_peak_wp > 100 && p.voc_v < 18) {
      failures.push(`Voc (${p.voc_v}V) implausibly low for ${p.watt_peak_wp}W panel`);
    }
  }
  
  // MPPT checks
  if (p.category === "mppt_charger") {
    if (p.max_pv_voltage_v !== null && p.max_pv_voltage_v < 12) {
      failures.push(`MPPT max PV voltage (${p.max_pv_voltage_v}V) implausibly low`);
    }
    if (p.mppt_charge_current_a !== null && p.mppt_charge_current_a < 1) {
      failures.push(`MPPT charge current (${p.mppt_charge_current_a}A) implausibly low`);
    }
  }
  
  // Battery checks
  if (p.category === "battery") {
    if (p.capacity_ah !== null && p.capacity_ah < 1) {
      failures.push(`Battery capacity (${p.capacity_ah}Ah) implausibly low`);
    }
    if (p.voltage_v !== null && ![6, 12, 24, 36, 48, 51.2].includes(p.voltage_v)) {
      failures.push(`Unusual battery voltage: ${p.voltage_v}V`);
    }
  }
  
  // Inverter checks
  if (p.category === "inverter") {
    if (p.continuous_watts !== null && p.continuous_watts < 50) {
      failures.push(`Inverter continuous watts (${p.continuous_watts}W) implausibly low`);
    }
  }
  
  return failures;
}

function SpecSourceBadge({ source }: { source: string | null }) {
  if (!source) {
    return (
      <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-red-500/10 text-red-400 border border-red-500/20">
        NO SOURCE
      </span>
    );
  }
  const colors: Record<string, string> = {
    manufacturer_datasheet: "bg-green-500/10 text-green-400 border-green-500/20",
    community_submission: "bg-yellow-500/10 text-yellow-400 border-yellow-500/20",
    estimated: "bg-orange-500/10 text-orange-400 border-orange-500/20",
    unknown: "bg-red-500/10 text-red-400 border-red-500/20",
  };
  const labels: Record<string, string> = {
    manufacturer_datasheet: "DATASHEET",
    community_submission: "COMMUNITY",
    estimated: "ESTIMATED",
    unknown: "UNKNOWN",
  };
  const cls = colors[source] ?? "bg-[var(--color-surface-alt)] text-[var(--color-ink-muted)] border-[var(--color-border)]";
  return (
    <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full border ${cls}`}>
      {labels[source] ?? source.toUpperCase()}
    </span>
  );
}

export default function SpecVerificationPanel() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [products, setProducts] = useState<SpecProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<TabKey>("unverified");
  const [verifying, setVerifying] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [filterCat, setFilterCat] = useState("all");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [sourceUrl, setSourceUrl] = useState("");
  const [sourceType, setSourceType] = useState("manufacturer_datasheet");

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("products")
      .select(`
        id, brand, model_name, category,
        spec_source, spec_source_url, spec_verified_at, spec_verified_by,
        spec_physics_check_passed, community_verified,
        watt_peak_wp, voc_v, vmp_v, capacity_ah, voltage_v,
        max_pv_voltage_v, mppt_charge_current_a, continuous_watts
      `)
      .eq("status", "approved")
      .order("brand");
    
    if (!error && data) {
      setProducts(data as SpecProduct[]);
    }
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleVerify = async (p: SpecProduct) => {
    if (!user || !sourceUrl.trim()) return;
    setVerifying(p.id);
    
    const physicsFailures = checkPhysics(p);
    
    const { error } = await supabase
      .from("products")
      .update({
        spec_verified_at: new Date().toISOString(),
        spec_verified_by: user.id,
        spec_source: sourceType,
        spec_source_url: sourceUrl,
        spec_physics_check_passed: physicsFailures.length === 0,
      })
      .eq("id", p.id);
    
    if (error) {
      showToast("Failed to verify: " + error.message, "error");
    } else {
      setProducts(prev => prev.map(prod => 
        prod.id === p.id 
          ? { ...prod, spec_verified_at: new Date().toISOString(), spec_source: sourceType, spec_source_url: sourceUrl, spec_physics_check_passed: physicsFailures.length === 0 }
          : prod
      ));
      showToast(
        physicsFailures.length > 0 
          ? `Verified with ${physicsFailures.length} physics warning(s)` 
          : `${p.brand} ${p.model_name} verified`,
        physicsFailures.length > 0 ? "warning" : "success"
      );
      setExpanded(null);
      setSourceUrl("");
    }
    setVerifying(null);
  };

  // Apply filters
  const filtered = products.filter(p => {
    if (search) {
      const q = search.toLowerCase();
      if (!p.brand.toLowerCase().includes(q) && !p.model_name.toLowerCase().includes(q)) return false;
    }
    if (filterCat !== "all" && p.category !== filterCat) return false;
    
    const physicsFailures = checkPhysics(p);
    
    switch (tab) {
      case "unverified": return !p.spec_verified_at;
      case "physics_failures": return physicsFailures.length > 0 || p.spec_physics_check_passed === false;
      case "no_source": return !p.spec_source_url;
      default: return true;
    }
  });

  // Stats
  const verified = products.filter(p => p.spec_verified_at).length;
  const physicsOk = products.filter(p => p.spec_physics_check_passed === true).length;
  const noSource = products.filter(p => !p.spec_source_url).length;
  const physicsFailed = products.filter(p => {
    const f = checkPhysics(p);
    return f.length > 0 || p.spec_physics_check_passed === false;
  }).length;

  const coveragePct = products.length > 0 ? Math.round((verified / products.length) * 100) : 0;

  return (
    <div>
      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
        {[
          { label: "Verification Coverage", value: `${coveragePct}%`, sub: `${verified}/${products.length} products`, icon: "ri-shield-check-line", color: coveragePct >= 80 ? "var(--color-success)" : coveragePct >= 50 ? "var(--color-warning)" : "var(--color-danger)" },
          { label: "Physics Failures", value: physicsFailed, sub: "impossible specs detected", icon: "ri-error-warning-line", color: physicsFailed === 0 ? "var(--color-success)" : "var(--color-danger)" },
          { label: "No Source URL", value: noSource, sub: "manually maintained = highest risk", icon: "ri-link-m", color: noSource === 0 ? "var(--color-success)" : "var(--color-warning)" },
          { label: "Physics Checked", value: physicsOk, sub: "passed automated rules", icon: "ri-cpu-line", color: "var(--color-success)" },
        ].map((stat) => (
          <div key={stat.label} className="bg-white/[0.03] border border-[var(--color-border)] rounded-xl p-3">
            <div className="flex items-center gap-1.5 mb-2">
              <div className="w-5 h-5 flex items-center justify-center">
                <i className={`${stat.icon} text-sm`} style={{ color: stat.color }} />
              </div>
            </div>
            <p className="text-xl font-black" style={{ color: stat.color }}>{stat.value}</p>
            <p className="text-[10px] font-bold text-[var(--color-ink-muted)] uppercase tracking-wide mt-0.5">{stat.label}</p>
            <p className="text-[9px] text-white/25 mt-0.5">{stat.sub}</p>
          </div>
        ))}
      </div>

      {/* Coverage bar */}
      <div className="mb-5 bg-white/[0.03] border border-[var(--color-border)] rounded-xl p-3">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-bold text-white">Spec Verification Coverage</span>
          <span className="text-xs text-[var(--color-ink-muted)]">{verified} of {products.length} products verified</span>
        </div>
        <div className="h-2 rounded-full bg-[var(--color-surface-alt)] overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-700"
            style={{
              width: `${coveragePct}%`,
              background: coveragePct >= 80 ? "#22c55e" : coveragePct >= 50 ? "#f59e0b" : "#ef4444",
            }}
          />
        </div>
        <p className="text-[9px] text-white/25 mt-1">
          Target: 100% — prevents ShadowFlux-type incidents where wrong specs affect Watt calculations
        </p>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 mb-4 bg-white/[0.03] border border-[var(--color-border)] rounded-xl p-1">
        {TABS.map(t => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold cursor-pointer transition-all whitespace-nowrap"
            style={tab === t.key ? { background: "color-mix(in srgb, var(--color-warning) 15%, transparent)", color: "var(--color-warning)" } : { color: "rgba(255,255,255,0.4)" }}
          >
            <i className={`${t.icon} text-xs`} />
            <span className="hidden sm:inline">{t.label}</span>
          </button>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2 mb-4">
        <input
          type="text"
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Search..."
          className="bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-xl px-3 py-2 text-xs text-white placeholder-white/20 focus:outline-none flex-1 min-w-[160px]"
        />
        <select
          value={filterCat}
          onChange={e => setFilterCat(e.target.value)}
          className="bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-xl px-3 py-2 text-xs text-white cursor-pointer focus:outline-none"
        >
          <option value="all">All Categories</option>
          <option value="solar_panel">Solar Panels</option>
          <option value="battery">Batteries</option>
          <option value="mppt_charger">MPPT</option>
          <option value="inverter">Inverters</option>
          <option value="dc_dc_charger">DC-DC</option>
          <option value="monitoring">Monitoring</option>
        </select>
      </div>

      {/* Product list */}
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <div className="w-6 h-6 border-2 border-[#f97316]/30 border-t-[#f97316] rounded-full animate-spin" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-12 bg-white/[0.02] border border-[var(--color-border)] border-dashed rounded-2xl">
          <div className="w-12 h-12 flex items-center justify-center bg-green-500/10 rounded-2xl mx-auto mb-3">
            <i className="ri-shield-check-line text-green-400 text-2xl" />
          </div>
          <p className="text-[var(--color-ink-muted)] font-medium text-sm">All clear!</p>
          <p className="text-[var(--color-ink-faint)] text-xs mt-1">
            {tab === "unverified" && "All products have been verified"}
            {tab === "physics_failures" && "No physics failures detected"}
            {tab === "no_source" && "All products have source URLs"}
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map(p => {
            const physicsFailures = checkPhysics(p);
            const isExpanded = expanded === p.id;
            const daysSinceVerified = p.spec_verified_at
              ? Math.floor((Date.now() - new Date(p.spec_verified_at).getTime()) / (1000 * 60 * 60 * 24))
              : null;
            
            return (
              <div
                key={p.id}
                className={`bg-[var(--color-card)] border rounded-xl overflow-hidden transition-all ${
                  physicsFailures.length > 0
                    ? "border-red-500/30"
                    : !p.spec_verified_at
                    ? "border-[var(--color-border)]"
                    : "border-white/6"
                }`}
              >
                {/* Row */}
                <button
                  className="w-full flex items-center gap-3 px-4 py-3 text-left cursor-pointer hover:bg-white/[0.02] transition-colors"
                  onClick={() => setExpanded(isExpanded ? null : p.id)}
                >
                  {/* Status dot */}
                  <div className={`w-2 h-2 rounded-full flex-shrink-0 ${
                    physicsFailures.length > 0 ? "bg-red-500" :
                    !p.spec_verified_at ? "bg-yellow-500" :
                    "bg-green-500"
                  }`} />
                  
                  {/* Name */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-bold text-white">{p.brand} {p.model_name}</p>
                      <SpecSourceBadge source={p.spec_source} />
                      {physicsFailures.length > 0 && (
                        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-red-500/15 text-red-400 border border-red-500/25">
                          {physicsFailures.length} PHYSICS FAIL{physicsFailures.length > 1 ? "S" : ""}
                        </span>
                      )}
                      {daysSinceVerified !== null && daysSinceVerified > 365 && (
                        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-orange-500/15 text-orange-400 border border-orange-500/25">
                          {Math.floor(daysSinceVerified / 30)}M OLD
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-white/30 mt-0.5 capitalize">{p.category.replace(/_/g, " ")}</p>
                  </div>
                  
                  {/* Verification status */}
                  <div className="text-right flex-shrink-0">
                    {p.spec_verified_at ? (
                      <p className="text-[10px] text-green-400">✓ {new Date(p.spec_verified_at).toLocaleDateString()}</p>
                    ) : (
                      <p className="text-[10px] text-white/30">Not verified</p>
                    )}
                    {p.spec_source_url && (
                      <a
                        href={p.spec_source_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={e => e.stopPropagation()}
                        className="text-[9px] text-[#f97316] hover:underline"
                      >
                        Source ↗
                      </a>
                    )}
                  </div>

                  <i className={isExpanded ? "ri-arrow-up-s-line text-[var(--color-ink-faint)]" : "ri-arrow-down-s-line text-[var(--color-ink-faint)]"} />
                </button>

                {/* Expanded panel */}
                {isExpanded && (
                  <div className="border-t border-[var(--color-border)] px-4 py-4 space-y-4">
                    {/* Physics failures */}
                    {physicsFailures.length > 0 && (
                      <div className="bg-red-500/8 border border-red-500/20 rounded-xl p-3">
                        <p className="text-xs font-bold text-red-400 mb-2">Physics Check Failures</p>
                        <ul className="space-y-1">
                          {physicsFailures.map((f, i) => (
                            <li key={i} className="text-xs text-red-300/80 flex items-start gap-1.5">
                              <i className="ri-close-circle-line text-red-400 flex-shrink-0 mt-0.5" />
                              {f}
                            </li>
                          ))}
                        </ul>
                        <p className="text-[10px] text-red-400/60 mt-2">
                          These failures mean Watt is likely serving incorrect calculations. Fix the specs before verifying.
                        </p>
                      </div>
                    )}

                    {/* Verify form */}
                    <div className="space-y-2">
                      <p className="text-xs font-bold text-white">Verify This Product</p>
                      <select
                        value={sourceType}
                        onChange={e => setSourceType(e.target.value)}
                        className="w-full bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-xl px-3 py-2 text-xs text-white cursor-pointer focus:outline-none"
                      >
                        <option value="manufacturer_datasheet">Manufacturer Datasheet (most trusted)</option>
                        <option value="community_submission">Community Submission (reviewed)</option>
                        <option value="estimated">Estimated (from similar products)</option>
                        <option value="unknown">Unknown source</option>
                      </select>
                      <input
                        type="url"
                        value={sourceUrl}
                        onChange={e => setSourceUrl(e.target.value)}
                        placeholder="Paste manufacturer datasheet or product page URL..."
                        className="w-full bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-xl px-3 py-2 text-xs text-white placeholder-white/20 focus:outline-none"
                      />
                      <button
                        onClick={() => handleVerify(p)}
                        disabled={verifying === p.id || !sourceUrl.trim()}
                        className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer disabled:opacity-40 whitespace-nowrap"
                        style={{ background: physicsFailures.length > 0 ? "var(--color-warning)" : "var(--color-success)" }}
                      >
                        {verifying === p.id ? (
                          <><div className="w-3 h-3 border border-white/30 border-t-white rounded-full animate-spin" />Verifying...</>
                        ) : (
                          <>
                            <i className={physicsFailures.length > 0 ? "ri-error-warning-line" : "ri-shield-check-line"} />
                            {physicsFailures.length > 0 ? "Verify Despite Failures" : "Mark as Verified"}
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}