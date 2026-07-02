/**
 * StagingDataSeed — Panel for seeding consistent test data into the local environment
 * Helps testers and developers populate mock rigs, loads, trips and community data
 */
import { useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

interface SeedResult {
  category: string;
  count: number;
  status: "idle" | "running" | "done" | "error";
  message?: string;
}

const SEED_CATEGORIES = [
  {
    id: "rig",
    label: "Sample Rig",
    icon: "ri-tools-line",
    description: "Creates a complete sample rig with battery, solar, loads and location profile",
    count: 1,
  },
  {
    id: "loads",
    label: "Load Profiles",
    icon: "ri-plug-2-line",
    description: "Seeds 3 preset load profiles (fridge-heavy, minimal, workshop)",
    count: 3,
  },
  {
    id: "trips",
    label: "Sample Trips",
    icon: "ri-road-map-line",
    description: "Creates 2 upcoming trips with stops and power budgets",
    count: 2,
  },
  {
    id: "campsites",
    label: "Saved Campsites",
    icon: "ri-tent-line",
    description: "Bookmarks 5 popular campsites to your saved list",
    count: 5,
  },
  {
    id: "journal",
    label: "Build Journal Entries",
    icon: "ri-book-open-line",
    description: "Adds 4 sample journal entries with photos and milestones",
    count: 4,
  },
  {
    id: "marketplace",
    label: "Marketplace Listings",
    icon: "ri-store-2-line",
    description: "Creates 3 draft marketplace listings for test transactions",
    count: 3,
  },
];

export default function StagingDataSeed({
  accent = "#1a5c3a",
  border = "#e0dbd0",
  text = "#1c2b1e",
  textMuted = "#6b7c6e",
  textFaint = "#a0b0a4",
  cardBg = "#ffffff",
  sidebarBg = "#f2ede6",
}: {
  accent?: string;
  border?: string;
  text?: string;
  textMuted?: string;
  textFaint?: string;
  cardBg?: string;
  sidebarBg?: string;
}) {
  const { user } = useAuth();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [results, setResults] = useState<SeedResult[]>([]);
  const [running, setRunning] = useState(false);
  const [clearFirst, setClearFirst] = useState(false);

  const toggle = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAll = () => {
    setSelected(new Set(SEED_CATEGORIES.map((c) => c.id)));
  };

  const clearSelection = () => {
    setSelected(new Set());
  };

  const runSeed = useCallback(async () => {
    if (!user || selected.size === 0) return;
    setRunning(true);
    setResults([]);

    const newResults: SeedResult[] = [];

    for (const cat of SEED_CATEGORIES) {
      if (!selected.has(cat.id)) continue;

      setResults((prev) => [...prev, { category: cat.label, count: cat.count, status: "running" }]);

      try {
        switch (cat.id) {
          case "rig": {
            // Insert sample rig
            const { error } = await supabase.from("saved_systems").insert({
              user_id: user.id,
              name: "Test Van — Sample Build",
              system_type: "van",
              system_label: "DIY Build",
              voltage: 12,
              battery_chemistry: "lifepo4",
              battery_ah: 200,
              battery_count: 1,
              panel_watts: 340,
              panel_count: 2,
              location_name: "Melbourne, VIC",
              location_country: "AU",
              lat: -37.8136,
              lon: 144.9631,
              daily_load_wh: 2400,
              peak_ac_w: 1200,
              created_at: new Date().toISOString(),
            });
            if (error) throw error;
            break;
          }
          case "loads": {
            // Insert sample load profiles
            const profiles = [
              { user_id: user.id, name: "Fridge-Heavy Daily", total_wh: 3200, total_ah: 267, item_count: 12, preset: true },
              { user_id: user.id, name: "Minimal Setup", total_wh: 800, total_ah: 67, item_count: 5, preset: true },
              { user_id: user.id, name: "Workshop Weekender", total_wh: 4500, total_ah: 375, item_count: 18, preset: true },
            ];
            const { error } = await supabase.from("load_profiles").insert(profiles);
            if (error) throw error;
            break;
          }
          case "trips": {
            const trips = [
              { user_id: user.id, name: "Great Ocean Road Test", start_date: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10), destination_name: "Apollo Bay, VIC", destination_lat: -38.75, destination_lon: 143.67, duration_days: 3, status: "planned" },
              { user_id: user.id, name: "High Country Snow Run", start_date: new Date(Date.now() + 21 * 86400000).toISOString().slice(0, 10), destination_name: "Mount Hotham, VIC", destination_lat: -36.98, destination_lon: 147.13, duration_days: 4, status: "planned" },
            ];
            const { error } = await supabase.from("trips").insert(trips);
            if (error) throw error;
            break;
          }
          case "campsites": {
            const sites = [
              { user_id: user.id, campsite_id: "demo-campsite-001", name: "Aire River Camp", region: "VIC", rating: 4.5, solar_score: 8 },
              { user_id: user.id, campsite_id: "demo-campsite-002", name: "Johanna Beach", region: "VIC", rating: 4.8, solar_score: 9 },
              { user_id: user.id, campsite_id: "demo-campsite-003", name: "Cape Otway", region: "VIC", rating: 4.2, solar_score: 7 },
              { user_id: user.id, campsite_id: "demo-campsite-004", name: "Wye River", region: "VIC", rating: 4.0, solar_score: 6 },
              { user_id: user.id, campsite_id: "demo-campsite-005", name: "Blanket Bay", region: "VIC", rating: 4.6, solar_score: 8 },
            ];
            const { error } = await supabase.from("saved_campsites").insert(sites);
            if (error) throw error;
            break;
          }
          case "journal": {
            const entries = [
              { user_id: user.id, title: "Installed the battery bank", category: "install", milestone: true, notes: "200Ah LiFePO4 from VoltX. Took about 3 hours." },
              { user_id: user.id, title: "Solar panels mounted", category: "install", milestone: true, notes: "2x 340W panels on the roof rack. Used unistrut rails." },
              { user_id: user.id, title: "First overnight test", category: "test", milestone: false, notes: "Battery dropped to 62% overnight with fridge running. Need more solar." },
              { user_id: user.id, title: "Added a DC-DC charger", category: "upgrade", milestone: false, notes: "REDARC 40A charger installed under the passenger seat." },
            ];
            const { error } = await supabase.from("build_journal_entries").insert(entries);
            if (error) throw error;
            break;
          }
          case "marketplace": {
            const listings = [
              { seller_id: user.id, title: "Test — 200Ah LiFePO4 Battery", category: "battery", condition: "used_good", price: 450, currency: "AUD", status: "active", location: "Melbourne, VIC" },
              { seller_id: user.id, title: "Test — Victron MPPT 100/30", category: "controller", condition: "used_like_new", price: 180, currency: "AUD", status: "active", location: "Melbourne, VIC" },
              { seller_id: user.id, title: "Test — 200W Folding Solar Panel", category: "panel", condition: "new", price: 320, currency: "AUD", status: "draft", location: "Melbourne, VIC" },
            ];
            const { error } = await supabase.from("marketplace_listings").insert(listings);
            if (error) throw error;
            break;
          }
        }

        newResults.push({ category: cat.label, count: cat.count, status: "done" });
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err);
        newResults.push({ category: cat.label, count: 0, status: "error", message });
      }

      setResults((prev) => {
        const filtered = prev.filter((r) => r.category !== cat.label);
        const last = newResults.find((r) => r.category === cat.label)!;
        return [...filtered, last];
      });
    }

    setRunning(false);
  }, [user, selected]);

  const clearExisting = useCallback(async () => {
    if (!user) return;
    const tables = ["saved_systems", "load_profiles", "trips", "saved_campsites", "build_journal_entries", "marketplace_listings"];
    for (const table of tables) {
      await supabase.from(table).delete().eq("user_id", user.id);
    }
  }, [user]);

  const handleRun = async () => {
    if (clearFirst) {
      await clearExisting();
    }
    await runSeed();
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h3 className="text-lg font-extrabold mb-1" style={{ color: text }}>Staging Data Seed</h3>
        <p className="text-xs" style={{ color: textMuted }}>
          Populate your account with realistic test data. Great for screenshots, demo recordings and QA.
        </p>
      </div>

      {/* Clear existing toggle */}
      <label className="flex items-center gap-2 cursor-pointer select-none">
        <input
          type="checkbox"
          checked={clearFirst}
          onChange={(e) => setClearFirst(e.target.checked)}
          className="w-4 h-4 rounded border cursor-pointer"
          style={{ accentColor: accent, borderColor: border }}
        />
        <span className="text-xs font-semibold" style={{ color: textMuted }}>
          Clear my existing data first (irreversible)
        </span>
      </label>

      {/* Category grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {SEED_CATEGORIES.map((cat) => {
          const isSelected = selected.has(cat.id);
          return (
            <button
              key={cat.id}
              onClick={() => toggle(cat.id)}
              disabled={running}
              className="flex items-start gap-3 p-4 rounded-xl text-left transition-all cursor-pointer disabled:opacity-50"
              style={{
                border: `1px solid ${isSelected ? accent : border}`,
                background: isSelected ? `${accent}06` : cardBg,
              }}
              onMouseEnter={(e) => {
                if (!isSelected && !running) {
                  (e.currentTarget as HTMLElement).style.borderColor = accent;
                }
              }}
              onMouseLeave={(e) => {
                if (!isSelected) {
                  (e.currentTarget as HTMLElement).style.borderColor = border;
                }
              }}
            >
              <div
                className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0 mt-0.5"
                style={{
                  background: isSelected ? `${accent}15` : sidebarBg,
                  border: `1px solid ${isSelected ? `${accent}25` : border}`,
                }}
              >
                <i className={`${cat.icon} text-sm`} style={{ color: isSelected ? accent : textMuted }} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <p className="text-sm font-bold" style={{ color: text }}>{cat.label}</p>
                  <span
                    className="text-[9px] font-bold px-1.5 py-0.5 rounded-full"
                    style={{ background: sidebarBg, color: textFaint, border: `1px solid ${border}` }}
                  >
                    {cat.count}
                  </span>
                </div>
                <p className="text-[11px] leading-relaxed" style={{ color: textMuted }}>{cat.description}</p>
              </div>
              {isSelected && (
                <div className="w-5 h-5 flex items-center justify-center rounded-full flex-shrink-0" style={{ background: accent }}>
                  <i className="ri-check-line text-[10px] text-white" />
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* Actions */}
      <div className="flex items-center gap-3 flex-wrap">
        <button
          onClick={handleRun}
          disabled={running || selected.size === 0 || !user}
          className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap transition-all disabled:opacity-50"
          style={{ background: accent }}
        >
          {running ? (
            <>
              <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              Seeding...
            </>
          ) : (
            <>
              <i className="ri-seedling-line text-sm" />
              Seed {selected.size} categor{selected.size === 1 ? "y" : "ies"}
            </>
          )}
        </button>
        <button
          onClick={selectAll}
          disabled={running}
          className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors disabled:opacity-50"
          style={{ border: `1px solid ${border}`, color: textMuted, background: cardBg }}
        >
          <i className="ri-check-double-line text-xs" />
          Select All
        </button>
        <button
          onClick={clearSelection}
          disabled={running}
          className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors disabled:opacity-50"
          style={{ border: `1px solid ${border}`, color: textMuted, background: cardBg }}
        >
          <i className="ri-close-line text-xs" />
          Clear
        </button>
      </div>

      {/* Results */}
      {results.length > 0 && (
        <div className="rounded-xl overflow-hidden" style={{ border: `1px solid ${border}` }}>
          <div className="px-4 py-2.5 text-[10px] font-black uppercase tracking-wider" style={{ background: sidebarBg, borderBottom: `1px solid ${border}`, color: textFaint }}>
            Results
          </div>
          <div className="divide-y" style={{ borderColor: border }}>
            {results.map((r) => (
              <div key={r.category} className="flex items-center gap-3 px-4 py-2.5" style={{ background: cardBg }}>
                <div className="w-5 h-5 flex items-center justify-center flex-shrink-0">
                  {r.status === "running" && (
                    <div className="w-3.5 h-3.5 border-2 rounded-full animate-spin" style={{ borderColor: `${accent}30`, borderTopColor: accent }} />
                  )}
                  {r.status === "done" && <i className="ri-check-line text-sm" style={{ color: "var(--color-success)" }} />}
                  {r.status === "error" && <i className="ri-close-line text-sm" style={{ color: "#ef4444" }} />}
                </div>
                <span className="text-xs font-semibold flex-1" style={{ color: text }}>{r.category}</span>
                <span className="text-[10px]" style={{ color: textMuted }}>
                  {r.status === "done" ? `${r.count} items created` : r.status === "error" ? "Failed" : "Running..."}
                </span>
                {r.message && (
                  <span className="text-[9px] font-mono max-w-[200px] truncate" style={{ color: "#ef4444" }}>{r.message}</span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}