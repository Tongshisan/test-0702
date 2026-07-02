/**
 * RigJournalTab — Journal entries view inside the Rig Hub
 *
 * Compact journal entries list with Add Entry, type filters, and link to full journal page.
 */

import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { isDemoMode } from "@/components/feature/DemoModeBanner";
import type { OffGridSystem } from "@/lib/systemData";
import { useFeatureAccess } from "@/hooks/useFeatureAccess";
import UpgradePrompt from "@/components/feature/UpgradePrompt";
import AddJournalEntryModal from "@/components/feature/journal/AddJournalEntryModal";
import Portal from "@/components/base/Portal";
import { ENTRY_TYPES, type JournalEntry, type EquipmentSnapshotItem } from "@/lib/journalHelpers";
import { safeInventory, type AtomicInventory } from "@/lib/atomicComponents";

interface Props {
  system: OffGridSystem;
  onSystemChanged: () => void;
}

interface TripPreview {
  id: string;
  name: string;
  start_date: string;
  end_date: string | null;
  status: string;
}

const SEED_JOURNAL_ENTRIES: JournalEntry[] = [
  { id: "j1", user_id: "", system_id: "demo", system_name: null, title: "Ordered Victron SmartSolar MPPT 100/50", body: "Finally pulled the trigger on the Victron. Got it from Baintech for $389. Should arrive Thursday.", entry_type: "purchase", photo_urls: [], component_tag: "MPPT", cost_aud: 389, entry_date: "2026-03-15", created_at: "2026-03-15T10:00:00Z" },
  { id: "j2", user_id: "", system_id: "demo", system_name: null, title: "Installed 200Ah LiFePO4 battery", body: "Took about 4 hours. Used 50mm² cable for the main run. BMS is working perfectly, balanced on first charge.", entry_type: "install", photo_urls: [], component_tag: "Battery", cost_aud: null, entry_date: "2026-03-20", created_at: "2026-03-20T14:00:00Z" },
  { id: "j3", user_id: "", system_id: "demo", system_name: null, title: "MPPT installed and panels wired", body: "Ran 4mm² from roof to MPPT. Getting 18A charge current in full sun — exactly what the calculator predicted.", entry_type: "install", photo_urls: [], component_tag: null, cost_aud: null, entry_date: "2026-03-28", created_at: "2026-03-28T16:00:00Z" },
  { id: "j4", user_id: "", system_id: "demo", system_name: null, title: "First overnight trip — system worked perfectly!", body: "Drove to the Grampians. Used about 60Ah overnight. Woke up to 85% SOC. Stoked!", entry_type: "trip", photo_urls: [], component_tag: null, cost_aud: null, entry_date: "2026-04-05", created_at: "2026-04-05T08:00:00Z" },
];

export default function RigJournalTab({ system, onSystemChanged }: Props) {
  const { user } = useAuth();
  const access = useFeatureAccess("build_journal");
  const isLoggedIn = !!user;
  const demoMode = isDemoMode();
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [showAddGate, setShowAddGate] = useState(false);
  const [filterType, setFilterType] = useState<string | null>(null);
  const [trips, setTrips] = useState<TripPreview[]>([]);
  const [equipOpen, setEquipOpen] = useState(true);
  const [prefillTag, setPrefillTag] = useState<string | null>(null);
  const [expandedEntries, setExpandedEntries] = useState<Set<string>>(new Set());
  const [tripsMap, setTripsMap] = useState<Record<string, string>>({});
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [yearReviewOpen, setYearReviewOpen] = useState(false);
  const [deleteEntry, setDeleteEntry] = useState<JournalEntry | null>(null);
  const [deleting, setDeleting] = useState(false);
  const navigate = useNavigate();

  // ── Resolve current equipment from atomic inventory ──
  const inv: AtomicInventory = safeInventory(system.atomicInventory as Partial<AtomicInventory> | null | undefined);

  const fetchEntries = useCallback(async () => {
    if (!user) { setLoading(false); return; }
    setLoading(true);
    setFetchError(null);
    try {
      let query = supabase.from("build_journal_entries").select("*").eq("user_id", user.id).eq("system_id", system.id).order("entry_date", { ascending: false });
      if (filterType) query = query.eq("entry_type", filterType);
      const { data, error } = await query;
      if (error) throw error;
      setEntries((data as JournalEntry[]) ?? []);
    } catch {
      setFetchError("Couldn't load journal entries — check your connection.");
    } finally {
      setLoading(false);
    }
  }, [user, system.id, filterType]);

  useEffect(() => { fetchEntries(); }, [fetchEntries]);

  // ── Fetch upcoming trips ──
  useEffect(() => {
    if (!user) return;
    supabase
      .from("trips")
      .select("id, name, start_date, end_date, status")
      .eq("system_id", system.id)
      .in("status", ["planned", "active"])
      .order("start_date", { ascending: true })
      .then(({ data }) => {
        if (data && data.length > 0) setTrips(data as TripPreview[]);
      })
      .catch(() => {});
  }, [user, system.id]);

  // ── Fetch all trips for entry badges ──
  useEffect(() => {
    if (!user) return;
    supabase
      .from("trips")
      .select("id, name")
      .eq("system_id", system.id)
      .then(({ data }) => {
        if (data && data.length > 0) {
          const map: Record<string, string> = {};
          (data as { id: string; name: string }[]).forEach((t) => { map[t.id] = t.name; });
          setTripsMap(map);
        }
      })
      .catch(() => {});
  }, [user, system.id]);

  const displayEntries = user && entries.length > 0 ? entries : (user ? [] : SEED_JOURNAL_ENTRIES);
  const filteredEntries = filterType ? displayEntries.filter((e) => e.entry_type === filterType) : displayEntries;

  const handleAddClick = () => {
    if (!access.canAccess) { setShowAddGate(true); return; }
    setPrefillTag(null);
    setAddOpen(true);
  };

  const handleEquipmentQuickEntry = (item: EquipmentSnapshotItem) => {
    if (!access.canAccess) { setShowAddGate(true); return; }
    setPrefillTag(`${item.label} · ${item.detail}`);
    setAddOpen(true);
  };

  const totalSpend = displayEntries.reduce((s, e) => s + (e.cost_aud ?? 0), 0);

  const toggleExpand = (id: string) => {
    setExpandedEntries((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const handleDeleteEntry = useCallback(async () => {
    if (!deleteEntry || !user) return;
    setDeleting(true);
    try {
      const { error } = await supabase
        .from("build_journal_entries")
        .delete()
        .eq("id", deleteEntry.id)
        .eq("user_id", user.id);
      if (error) throw error;
      setEntries((prev) => prev.filter((e) => e.id !== deleteEntry.id));
      setDeleteEntry(null);
    } catch {
      /* silently ignore — toast would be nice but the user just wants it gone */
    } finally {
      setDeleting(false);
    }
  }, [deleteEntry, user]);

  // ── Cost breakdown by component ──
  const costByTag: Record<string, number> = {};
  displayEntries.forEach((e) => {
    if (e.cost_aud && e.component_tag) {
      costByTag[e.component_tag] = (costByTag[e.component_tag] || 0) + e.cost_aud;
    } else if (e.cost_aud) {
      costByTag["Other"] = (costByTag["Other"] || 0) + e.cost_aud;
    }
  });
  const costTags = Object.entries(costByTag).sort((a, b) => b[1] - a[1]);
  const maxCost = Math.max(...costTags.map(([, v]) => v), 1);

  // ── Year-in-review stats ──
  const yearStats: Record<string, { count: number; spend: number; tags: Record<string, number> }> = {};
  displayEntries.forEach((e) => {
    const year = e.entry_date.slice(0, 4);
    if (!yearStats[year]) yearStats[year] = { count: 0, spend: 0, tags: {} };
    yearStats[year].count++;
    yearStats[year].spend += e.cost_aud ?? 0;
    if (e.component_tag) {
      yearStats[year].tags[e.component_tag] = (yearStats[year].tags[e.component_tag] || 0) + 1;
    }
  });
  const years = Object.keys(yearStats).sort().reverse();

  // ── Build equipment list items ──
  const equipItems: EquipmentSnapshotItem[] = [];

  inv.batteries.forEach((b) => {
    equipItems.push({
      icon: "ri-battery-2-charge-line",
      label: "Battery",
      detail: `${b.brand} ${b.model} · ${b.nominalAh}Ah × ${b.qty}`,
      color: "var(--color-success)",
    });
  });

  inv.solarArrays.forEach((a) => {
    equipItems.push({
      icon: "ri-sun-line",
      label: a.name || "Solar Array",
      detail: `${a.brand} ${a.model} · ${a.wattsPerPanel}W × ${a.qty}`,
      color: "var(--color-build)",
    });
  });

  inv.chargeControllers.forEach((c) => {
    equipItems.push({
      icon: "ri-cpu-line",
      label: "Charge Controller",
      detail: `${c.brand} ${c.model} · ${c.maxChargeA}A`,
      color: "var(--color-build)",
    });
  });

  inv.inverters.forEach((i) => {
    equipItems.push({
      icon: "ri-flashlight-line",
      label: "Inverter",
      detail: `${i.brand} ${i.model} · ${i.continuousW}W`,
      color: "var(--color-warning)",
    });
  });

  inv.dcdcChargers.forEach((d) => {
    equipItems.push({
      icon: "ri-car-line",
      label: "DC-DC Charger",
      detail: `${d.brand} ${d.model} · ${d.outputA}A`,
      color: "var(--color-travel)",
    });
  });

  inv.monitoringDevices.forEach((m) => {
    equipItems.push({
      icon: "ri-dashboard-line",
      label: "Monitor",
      detail: `${m.brand} ${m.model}${m.shuntA ? ` · ${m.shuntA}A shunt` : ""}`,
      color: "var(--color-learn)",
    });
  });

  // Legacy fallback
  if (equipItems.length === 0) {
    const ec = system.existingComponents as Record<string, { brand?: string; model?: string; ah?: number; watts?: number; qty?: number; maxChargeA?: number; outputA?: number } | null> | undefined;
    if (ec?.battery) {
      equipItems.push({
        icon: "ri-battery-2-charge-line",
        label: "Battery",
        detail: `${ec.battery.brand ?? ""} ${ec.battery.model ?? ""} · ${ec.battery.ah}Ah`.trim(),
        color: "var(--color-success)",
      });
    }
    if (ec?.panels) {
      equipItems.push({
        icon: "ri-sun-line",
        label: "Solar",
        detail: `${ec.panels.brand ?? ""} ${ec.panels.model ?? ""} · ${ec.panels.watts}W × ${ec.panels.qty ?? 1}`.trim(),
        color: "var(--color-build)",
      });
    }
    if (ec?.mppt) {
      equipItems.push({
        icon: "ri-cpu-line",
        label: "Charge Controller",
        detail: `${ec.mppt.brand ?? ""} ${ec.mppt.model ?? ""} · ${ec.mppt.maxChargeA}A`.trim(),
        color: "var(--color-build)",
      });
    }
    if (ec?.inverter) {
      equipItems.push({
        icon: "ri-flashlight-line",
        label: "Inverter",
        detail: `${ec.inverter.brand ?? ""} ${ec.inverter.model ?? ""} · ${ec.inverter.watts}W`.trim(),
        color: "var(--color-warning)",
      });
    }
    if (ec?.dcdc) {
      equipItems.push({
        icon: "ri-car-line",
        label: "DC-DC Charger",
        detail: `${ec.dcdc.brand ?? ""} ${ec.dcdc.model ?? ""} · ${ec.dcdc.outputA}A`.trim(),
        color: "var(--color-travel)",
      });
    }
  }

  const formatTripDate = (d: string) => {
    const date = new Date(d);
    return date.toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" });
  };

  const tripStatusColor = (s: string) => {
    switch (s) {
      case "planned": return "var(--color-build)";
      case "active": return "var(--color-success)";
      default: return "var(--color-ink-faint)";
    }
  };

  return (
    <div className="space-y-6">
      {/* Header with stats and actions */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h2 className="text-xl md:text-2xl font-black mb-1" style={{ color: "var(--color-ink)" }}>Rig Journal</h2>
          <p className="text-sm leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>Log purchases, installs, milestones, and issues for this rig.</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={handleAddClick}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap transition-all"
            style={{ background: access.canAccess ? "var(--color-learn)" : "var(--color-border)", color: access.canAccess ? "white" : "var(--color-ink-muted)" }}
          >
            <i className={access.canAccess ? "ri-add-line" : "ri-lock-line"} />
            {access.canAccess ? "Add Entry" : "Upgrade"}
          </button>
        </div>
      </div>

      {/* Quick stats */}
      {displayEntries.length > 0 && (
        <div className="flex flex-wrap gap-3">
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl" style={{ background: "var(--color-card)", border: "1px solid var(--color-border)" }}>
            <i className="ri-file-list-3-line text-xs" style={{ color: "var(--color-learn)" }} />
            <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{displayEntries.length}</span>
            <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>entries</span>
          </div>
          {totalSpend > 0 && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl" style={{ background: "var(--color-card)", border: "1px solid var(--color-border)" }}>
              <i className="ri-money-dollar-circle-line text-xs" style={{ color: "var(--color-warning)" }} />
              <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>${totalSpend.toLocaleString()}</span>
              <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>total spend</span>
            </div>
          )}
        </div>
      )}

      {/* Cost breakdown by component */}
      {costTags.length > 0 && (
        <div className="rounded-xl p-4 space-y-2" style={{ background: "var(--color-card)", border: "1px solid var(--color-border)" }}>
          <div className="flex items-center gap-2 mb-1">
            <i className="ri-pie-chart-2-line text-xs" style={{ color: "var(--color-ink-muted)" }} />
            <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Cost by Component</p>
          </div>
          {costTags.map(([tag, cost]) => (
            <div key={tag} className="flex items-center gap-2">
              <span className="text-[10px] font-semibold w-16 whitespace-nowrap text-right flex-shrink-0" style={{ color: "var(--color-ink-muted)" }}>{tag}</span>
              <div className="flex-1 h-2 rounded-full overflow-hidden" style={{ background: "var(--color-surface-alt)" }}>
                <div
                  className="h-full rounded-full transition-all"
                  style={{ width: `${(cost / maxCost) * 100}%`, background: "var(--color-success)" }}
                />
              </div>
              <span className="text-[10px] font-bold w-16 whitespace-nowrap flex-shrink-0" style={{ color: "var(--color-ink)" }}>${cost.toLocaleString()}</span>
            </div>
          ))}
        </div>
      )}

      {/* ── Current Equipment + Upcoming Trips Summary ── */}
      {(equipItems.length > 0 || trips.length > 0) && (
        <div className="rounded-2xl border overflow-hidden" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
          <button
            onClick={() => setEquipOpen(!equipOpen)}
            className="w-full px-5 py-3 flex items-center justify-between cursor-pointer transition-all hover:opacity-80"
            style={{ background: "color-mix(in srgb, var(--color-learn) 4%, var(--color-surface))" }}
          >
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: "color-mix(in srgb, var(--color-learn) 12%, transparent)" }}>
                <i className="ri-tools-line text-sm" style={{ color: "var(--color-learn)" }} />
              </div>
              <div className="text-left">
                <p className="text-xs font-extrabold" style={{ color: "var(--color-ink)" }}>Current Equipment</p>
                <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                  {equipItems.length} item{equipItems.length !== 1 ? "s" : ""}{trips.length > 0 ? ` · ${trips.length} upcoming trip${trips.length !== 1 ? "s" : ""}` : ""}
                </p>
              </div>
            </div>
            {equipOpen ? (
              <i className="ri-arrow-up-s-line text-sm transition-transform" style={{ color: "var(--color-ink-faint)" }} />
            ) : (
              <i className="ri-arrow-down-s-line text-sm transition-transform" style={{ color: "var(--color-ink-faint)" }} />
            )}
          </button>

          {equipOpen && (
            <div className="px-5 py-4 space-y-4">
              {/* Equipment list */}
              {equipItems.length > 0 && (
                <div className="space-y-2">
                  <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Installed Components</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {equipItems.map((item, i) => (
                      <div
                        key={i}
                        onClick={() => handleEquipmentQuickEntry(item)}
                        className="flex items-center gap-3 px-3 py-2 rounded-lg cursor-pointer group transition-all hover:opacity-90"
                        style={{ background: "var(--color-surface-alt)", border: "1px solid var(--color-border)" }}
                        title={`Quick-add journal entry for ${item.label}`}
                      >
                        <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `color-mix(in srgb, ${item.color} 12%, transparent)` }}>
                          <i className={`${item.icon} text-[11px]`} style={{ color: item.color }} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-[9px] font-extrabold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>{item.label}</p>
                          <p className="text-[11px] font-semibold truncate" style={{ color: "var(--color-ink)" }}>{item.detail}</p>
                        </div>
                        <i className="ri-add-circle-line text-[13px] opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0" style={{ color: item.color }} />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Upcoming trips */}
              {trips.length > 0 && (
                <div className="space-y-2">
                  <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Upcoming Trips</p>
                  <div className="space-y-1.5">
                    {trips.map((trip) => (
                      <div key={trip.id} className="flex items-center gap-3 px-3 py-2 rounded-lg" style={{ background: "var(--color-surface-alt)", border: "1px solid var(--color-border)" }}>
                        <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `color-mix(in srgb, ${tripStatusColor(trip.status)} 12%, transparent)` }}>
                          <i className="ri-road-map-line text-[11px]" style={{ color: tripStatusColor(trip.status) }} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="text-[11px] font-semibold truncate" style={{ color: "var(--color-ink)" }}>{trip.name}</p>
                            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full flex-shrink-0" style={{ background: `color-mix(in srgb, ${tripStatusColor(trip.status)} 10%, transparent)`, color: tripStatusColor(trip.status) }}>
                              {trip.status}
                            </span>
                          </div>
                          <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
                            {formatTripDate(trip.start_date)}
                            {trip.end_date && ` — ${formatTripDate(trip.end_date)}`}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Type filter chips */}
      <div className="flex gap-1.5 flex-wrap">
        <button
          onClick={() => setFilterType(null)}
          className="px-3 py-1.5 rounded-full text-[10px] font-bold cursor-pointer whitespace-nowrap transition-all"
          style={!filterType ? { background: "var(--color-learn)", color: "white" } : { background: "var(--color-surface-alt)", color: "var(--color-ink-muted)", border: "1px solid var(--color-border)" }}
        >
          All
        </button>
        {ENTRY_TYPES.map((t) => (
          <button
            key={t.value}
            onClick={() => setFilterType(filterType === t.value ? null : t.value)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] font-semibold border cursor-pointer whitespace-nowrap transition-all"
            style={filterType === t.value
              ? { background: `${t.color}15`, borderColor: `${t.color}40`, color: t.color }
              : { background: "var(--color-surface-alt)", borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }
            }
          >
            <i className={`${t.icon} text-[9px]`} />
            {t.label}
          </button>
        ))}
      </div>

      {/* Upgrade gate */}
      {!access.canAccess && (
        <UpgradePrompt target={!isLoggedIn ? "signup" : "builder"} feature="build_journal" title="Rig Journal" description="Log every purchase, installation, and milestone of your rig. Track costs and build a complete record." variant="inline" />
      )}

      {/* Error state */}
      {fetchError && (
        <div className="flex flex-col items-center justify-center py-10 text-center border border-dashed rounded-2xl" style={{ borderColor: "var(--color-border)" }}>
          <div className="w-10 h-10 flex items-center justify-center rounded-xl mx-auto mb-3" style={{ background: "color-mix(in srgb, var(--color-danger) 8%, transparent)" }}>
            <i className="ri-wifi-off-line text-lg" style={{ color: "var(--color-danger)" }} />
          </div>
          <p className="text-xs font-bold mb-1" style={{ color: "var(--color-ink)" }}>Couldn't load journal</p>
          <p className="text-[10px] mb-3" style={{ color: "var(--color-ink-muted)" }}>{fetchError}</p>
          <button onClick={fetchEntries} className="px-4 py-2 rounded-xl text-xs font-bold border cursor-pointer whitespace-nowrap" style={{ borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }}>
            <i className="ri-refresh-line mr-1.5" />Try Again
          </button>
        </div>
      )}

      {/* Loading */}
      {loading && (
        <div className="flex items-center justify-center py-12">
          <div className="w-5 h-5 border-2 border-[var(--color-learn)]/30 border-t-[var(--color-learn)] rounded-full animate-spin" />
        </div>
      )}

      {/* Empty state */}
      {!loading && !fetchError && filteredEntries.length === 0 && (
        <div className="flex flex-col items-center justify-center py-12 text-center border border-dashed rounded-2xl" style={{ borderColor: "var(--color-border)" }}>
          <div className="w-12 h-12 flex items-center justify-center rounded-xl mx-auto mb-3" style={{ background: "color-mix(in srgb, var(--color-learn) 8%, transparent)" }}>
            <i className="ri-book-open-line text-xl" style={{ color: "var(--color-ink-faint)" }} />
          </div>
          <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>{filterType ? `No ${filterType} entries` : "No journal entries yet"}</p>
          <p className="text-xs mb-4" style={{ color: "var(--color-ink-muted)" }}>
            {filterType ? `No entries of this type for ${system.name ?? "this rig"}.` : "Start documenting your build — purchases, installs, milestones and more."}
          </p>
          <button onClick={handleAddClick} className="px-5 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap" style={{ background: "var(--color-learn)" }}>
            <i className="ri-add-line mr-1.5" />Add First Entry
          </button>
        </div>
      )}

      {/* Entries timeline */}
      {!loading && !fetchError && filteredEntries.length > 0 && (
        <div className="relative">
          <div className="absolute left-[18px] top-2 bottom-2 w-px" style={{ background: "var(--color-border)" }} />
          <div className="flex flex-col">
            {filteredEntries.map((entry, idx) => {
              const typeInfo = ENTRY_TYPES.find((t) => t.value === entry.entry_type) ?? ENTRY_TYPES[0];
              const formattedDate = new Date(entry.entry_date).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" });

              // Equipment change detection
              const snapLabels = (s: EquipmentSnapshotItem[] | null | undefined) =>
                s && s.length > 0 ? s.map((i) => i.label).sort().join(",") : "";
              const prevSnap = idx > 0 ? snapLabels(filteredEntries[idx - 1]?.equipment_snapshot) : "";
              const currSnap = snapLabels(entry.equipment_snapshot);
              const equipChanged = prevSnap && currSnap && prevSnap !== currSnap;

              const isExpanded = expandedEntries.has(entry.id);
              const bodyLong = (entry.body ?? "").length > 200;
              const tripName = entry.trip_id ? tripsMap[entry.trip_id] : null;

              return (
                <div key={entry.id} className="relative pl-12 pb-5">
                  <div
                    className="absolute left-[6px] top-1 w-[25px] h-[25px] flex items-center justify-center rounded-full border-2 z-10"
                    style={{ background: typeInfo.color, borderColor: "var(--color-surface)" }}
                  >
                    <i className={`${typeInfo.icon} text-[9px] text-white`} />
                  </div>
                  <div className="rounded-xl p-4" style={{ background: "var(--color-card)", border: "1px solid var(--color-border)" }}>
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full border whitespace-nowrap" style={{ color: typeInfo.color, background: `${typeInfo.color}10`, borderColor: `${typeInfo.color}25` }}>
                        {typeInfo.label.toUpperCase()}
                      </span>
                      {entry.component_tag && (
                        <span className="text-[9px] px-1.5 py-0.5 rounded-full whitespace-nowrap" style={{ background: "var(--color-surface-alt)", border: "1px solid var(--color-border)", color: "var(--color-ink-muted)" }}>
                          {entry.component_tag}
                        </span>
                      )}
                      <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{formattedDate}</span>

                      {/* Trip badge */}
                      {tripName && entry.trip_id && (
                        <button
                          onClick={() => navigate(`/trip-planner`)}
                          className="inline-flex items-center gap-1 text-[9px] px-1.5 py-0.5 rounded-full whitespace-nowrap cursor-pointer hover:opacity-80 transition-opacity"
                          style={{ background: "color-mix(in srgb, #a78bfa 10%, var(--color-surface-alt))", border: "1px solid color-mix(in srgb, #a78bfa 25%, var(--color-border))", color: "#a78bfa" }}
                          title={`Go to ${tripName}`}
                        >
                          <i className="ri-road-map-line text-[8px]" />{tripName}
                        </button>
                      )}

                      {/* Equipment change marker */}
                      {equipChanged && (
                        <span className="inline-flex items-center gap-1 text-[9px] px-1.5 py-0.5 rounded-full whitespace-nowrap" style={{ background: "color-mix(in srgb, #f97316 10%, var(--color-surface-alt))", border: "1px solid color-mix(in srgb, #f97316 25%, var(--color-border))", color: "#f97316" }}>
                          <i className="ri-arrow-left-right-line text-[8px]" />Config change
                        </span>
                      )}

                      {entry.cost_aud != null && (
                        <span className="text-xs font-bold ml-auto whitespace-nowrap" style={{ color: "var(--color-success)" }}>${entry.cost_aud.toLocaleString()}</span>
                      )}

                      {/* Delete entry button */}
                      {user && (
                        <button
                          onClick={() => setDeleteEntry(entry)}
                          className="w-6 h-6 flex items-center justify-center rounded-md cursor-pointer transition-all hover:opacity-80 ml-2"
                          style={{ background: "color-mix(in srgb, var(--color-danger) 8%, var(--color-surface-alt))" }}
                          title="Delete entry"
                        >
                          <i className="ri-delete-bin-line text-[10px]" style={{ color: "var(--color-danger)" }} />
                        </button>
                      )}
                    </div>
                    <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{entry.title}</p>
                    {entry.body && (
                      <div>
                        <p className="text-[11px] leading-relaxed mt-1 whitespace-pre-wrap" style={{ color: "var(--color-ink-muted)" }}>
                          {isExpanded || !bodyLong ? entry.body : `${entry.body.slice(0, 200)}...`}
                        </p>
                        {bodyLong && (
                          <button
                            onClick={() => toggleExpand(entry.id)}
                            className="text-[10px] font-bold mt-0.5 cursor-pointer hover:underline whitespace-nowrap"
                            style={{ color: "var(--color-learn)" }}
                          >
                            {isExpanded ? (
                              <><i className="ri-arrow-up-s-line mr-0.5" />Show less</>
                            ) : (
                              <><i className="ri-arrow-down-s-line mr-0.5" />Read more</>
                            )}
                          </button>
                        )}
                      </div>
                    )}

                    {/* Photos */}
                    {entry.photo_urls && entry.photo_urls.length > 0 && (
                      <div className="flex gap-1.5 mt-2 overflow-x-auto pb-1">
                        {entry.photo_urls.map((url, pi) => (
                          <div
                            key={pi}
                            onClick={() => setLightboxUrl(url)}
                            className="flex-shrink-0 w-16 h-16 rounded-lg overflow-hidden border cursor-pointer hover:opacity-90 transition-opacity"
                            style={{ borderColor: "var(--color-border)" }}
                          >
                            <img src={url} alt={`Journal photo ${pi + 1}`} className="w-full h-full object-cover" />
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Equipment snapshot at time of entry */}
                    {entry.equipment_snapshot && entry.equipment_snapshot.length > 0 && (
                      <div className="mt-3 pt-3 border-t" style={{ borderColor: "var(--color-border)" }}>
                        <p className="text-[8px] font-bold uppercase tracking-wider mb-2" style={{ color: "var(--color-ink-faint)" }}>Equipment at this time</p>
                        <div className="flex flex-wrap gap-1.5">
                          {entry.equipment_snapshot.map((item, si) => (
                            <span
                              key={si}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[9px] font-semibold"
                              style={{ background: `color-mix(in srgb, ${item.color} 8%, var(--color-surface-alt))`, border: `1px solid color-mix(in srgb, ${item.color} 18%, var(--color-border))`, color: "var(--color-ink-muted)" }}
                            >
                              <i className={`${item.icon} text-[9px]`} style={{ color: item.color }} />
                              <span className="truncate max-w-[180px]">{item.detail}</span>
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {addOpen && (
        <Portal>
          <AddJournalEntryModal
            open={addOpen}
            onClose={() => { setAddOpen(false); setPrefillTag(null); }}
            onSubmitted={() => { setAddOpen(false); setPrefillTag(null); fetchEntries(); }}
            systems={[system]}
            activeSystemId={system.id}
            prefillComponentTag={prefillTag}
            equipmentSnapshot={equipItems.length > 0 ? equipItems : null}
          />
        </Portal>
      )}

      {/* ── Year in Review ── */}
      {years.length > 0 && (
        <div className="rounded-2xl border overflow-hidden" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
          <button
            onClick={() => setYearReviewOpen(!yearReviewOpen)}
            className="w-full px-5 py-3 flex items-center justify-between cursor-pointer transition-all hover:opacity-80"
            style={{ background: "color-mix(in srgb, var(--color-warning) 4%, var(--color-surface))" }}
          >
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: "color-mix(in srgb, var(--color-warning) 12%, transparent)" }}>
                <i className="ri-calendar-check-line text-sm" style={{ color: "var(--color-warning)" }} />
              </div>
              <div className="text-left">
                <p className="text-xs font-extrabold" style={{ color: "var(--color-ink)" }}>Year in Review</p>
                <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>{years.length} year{years.length !== 1 ? "s" : ""} recorded</p>
              </div>
            </div>
            {yearReviewOpen ? (
              <i className="ri-arrow-up-s-line text-sm transition-transform" style={{ color: "var(--color-ink-faint)" }} />
            ) : (
              <i className="ri-arrow-down-s-line text-sm transition-transform" style={{ color: "var(--color-ink-faint)" }} />
            )}
          </button>
          {yearReviewOpen && (
            <div className="px-5 py-4 space-y-4">
              {years.map((year) => {
                const s = yearStats[year];
                const topTags = Object.entries(s.tags).sort((a, b) => b[1] - a[1]).slice(0, 4);
                return (
                  <div key={year} className="rounded-xl p-3" style={{ background: "var(--color-surface-alt)", border: "1px solid var(--color-border)" }}>
                    <div className="flex items-center gap-3 mb-2">
                      <span className="text-sm font-black" style={{ color: "var(--color-ink)" }}>{year}</span>
                      <div className="flex items-center gap-3">
                        <span className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                          <strong className="text-xs" style={{ color: "var(--color-learn)" }}>{s.count}</strong> entries
                        </span>
                        {s.spend > 0 && (
                          <span className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                            <strong className="text-xs" style={{ color: "var(--color-success)" }}>${s.spend.toLocaleString()}</strong> spent
                          </span>
                        )}
                      </div>
                    </div>
                    {topTags.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {topTags.map(([tag, count]) => (
                          <span key={tag} className="text-[9px] font-semibold px-2 py-0.5 rounded-full" style={{ background: "var(--color-card)", border: "1px solid var(--color-border)", color: "var(--color-ink-muted)" }}>
                            {tag} &times; {count}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ── Photo Lightbox ── */}
      {lightboxUrl && (
        <div
          className="fixed inset-0 z-[300] bg-black/95 flex items-center justify-center cursor-pointer"
          onClick={() => setLightboxUrl(null)}
        >
          <img src={lightboxUrl} alt="Full size journal photo" className="max-w-[92vw] max-h-[92vh] object-contain rounded-lg" />
          <button
            onClick={() => setLightboxUrl(null)}
            className="absolute top-4 right-4 w-10 h-10 flex items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 transition-colors cursor-pointer"
          >
            <i className="ri-close-line text-xl" />
          </button>
        </div>
      )}

      {showAddGate && (
        <UpgradePrompt target={!isLoggedIn ? "signup" : "outfitter"} feature="build_journal" title="Rig Journal" description="Log purchases, installations, milestones and issues. Build a complete record of your system." variant="modal" onDismiss={() => setShowAddGate(false)} />
      )}

      {/* ── Delete confirmation modal ── */}
      {deleteEntry && (
        <div className="fixed inset-0 z-[400] flex items-center justify-center p-4">
          <div
            className="absolute inset-0"
            style={{ background: "rgba(28,43,30,0.45)", backdropFilter: "blur(8px)" }}
            onClick={() => setDeleteEntry(null)}
          />
          <div
            className="relative w-full max-w-sm rounded-2xl border overflow-hidden"
            style={{
              background: "var(--color-card)",
              borderColor: "var(--color-surface-border)",
              animation: "modalEnter 220ms cubic-bezier(0.22, 1, 0.36, 1) forwards",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b flex items-center gap-3" style={{ borderColor: "var(--color-surface-border)", background: "color-mix(in srgb, var(--color-danger) 6%, var(--color-surface))" }}>
              <div className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-danger) 15%, transparent)" }}>
                <i className="ri-delete-bin-line text-sm" style={{ color: "var(--color-danger)" }} />
              </div>
              <div>
                <p className="text-xs font-extrabold" style={{ color: "var(--color-ink)" }}>Delete journal entry</p>
                <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>This action cannot be undone.</p>
              </div>
            </div>
            <div className="px-5 py-4 text-[11px] leading-relaxed" style={{ color: "var(--color-ink)" }}>
              <p className="font-bold mb-1">{deleteEntry.title}</p>
              <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                {deleteEntry.entry_type} · {deleteEntry.entry_date}
              </p>
              {deleteEntry.photo_urls && deleteEntry.photo_urls.length > 0 && (
                <p className="text-[10px] mt-2" style={{ color: "var(--color-danger)" }}>
                  <i className="ri-image-line mr-1" />{deleteEntry.photo_urls.length} photo{deleteEntry.photo_urls.length > 1 ? "s" : ""} will also be removed.
                </p>
              )}
            </div>
            <div className="px-5 py-3 border-t flex justify-end gap-2" style={{ borderColor: "var(--color-surface-border)" }}>
              <button
                onClick={() => setDeleteEntry(null)}
                className="px-3 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap transition-all hover:opacity-80"
                style={{ background: "var(--color-surface-subtle)", color: "var(--color-ink-muted)", border: "1px solid var(--color-surface-border)" }}
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteEntry}
                disabled={deleting}
                className="px-3 py-1.5 rounded-lg text-[10px] font-bold text-white cursor-pointer whitespace-nowrap transition-all hover:opacity-80 disabled:opacity-50"
                style={{ background: "var(--color-danger)" }}
              >
                {deleting ? (
                  <><i className="ri-loader-4-line animate-spin mr-1 text-[9px]" />Deleting...</>
                ) : (
                  <><i className="ri-delete-bin-line mr-1 text-[9px]" />Delete</>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}