import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import DatePicker from "@/components/base/DatePicker";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { useFeatureAccess } from "@/hooks/useFeatureAccess";
import UpgradePrompt from "@/components/feature/UpgradePrompt";
import WaitlistBanner from "@/components/feature/WaitlistBanner";
import StepNav from "@/components/feature/StepNav";
import { loadAllSystemsAsync, getActiveSystemId, type OffGridSystem, SYSTEM_TYPE_META } from "@/lib/systemData";
import { loadAllLoadProfiles } from "@/pages/rig-hub/loads/data";
import PageShell from "@/components/feature/PageShell";
import PageSEO from "@/components/base/PageSEO";

interface UsageLog {
  id: string;
  system_id: string;
  log_date: string;
  actual_kwh: number;
  solar_kwh: number | null;
  notes: string | null;
}

const SEED_LOGS: UsageLog[] = [
  { id: "u1", system_id: "demo", log_date: "2026-04-10", actual_kwh: 0.82, solar_kwh: 1.1, notes: "Sunny day, fridge + lights" },
  { id: "u2", system_id: "demo", log_date: "2026-04-09", actual_kwh: 0.95, solar_kwh: 0.7, notes: "Overcast, drew from battery" },
  { id: "u3", system_id: "demo", log_date: "2026-04-08", actual_kwh: 1.1, solar_kwh: 1.4, notes: "Used laptop all day" },
  { id: "u4", system_id: "demo", log_date: "2026-04-07", actual_kwh: 0.75, solar_kwh: 1.2, notes: "Light day" },
  { id: "u5", system_id: "demo", log_date: "2026-04-06", actual_kwh: 0.88, solar_kwh: 0.9, notes: null },
  { id: "u6", system_id: "demo", log_date: "2026-04-05", actual_kwh: 1.3, solar_kwh: 1.5, notes: "Cooked with induction" },
  { id: "u7", system_id: "demo", log_date: "2026-04-04", actual_kwh: 0.7, solar_kwh: 1.1, notes: null },
];

export default function UsageTrackerPage() {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const access = useFeatureAccess("usage_tracker");
  const isLoggedIn = !!user;
  const role = (profile?.role as string) ?? "scout";
  const [systems, setSystems] = useState<OffGridSystem[]>([]);
  const [selectedSystemId, setSelectedSystemId] = useState<string | null>(null);
  const [logs, setLogs] = useState<UsageLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ log_date: new Date().toISOString().split("T")[0], actual_kwh: "", solar_kwh: "", notes: "" });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadAllSystemsAsync().then((all) => {
      setSystems(all);
      const activeId = getActiveSystemId() ?? all[0]?.id ?? null;
      setSelectedSystemId(activeId);
    });
  }, []);

  const fetchLogs = useCallback(async () => {
    if (!user || !selectedSystemId) { setLoading(false); return; }
    setLoading(true);
    const { data } = await supabase.from("usage_logs").select("*").eq("user_id", user.id).eq("system_id", selectedSystemId).order("log_date", { ascending: false }).limit(30);
    setLogs((data as UsageLog[]) ?? []);
    setLoading(false);
  }, [user, selectedSystemId]);

  useEffect(() => { fetchLogs(); }, [fetchLogs]);

  const selectedSystem = systems.find((s) => s.id === selectedSystemId) ?? null;
  const loadProfiles = loadAllLoadProfiles();
  const lp = loadProfiles.find((p) => p.setupId === selectedSystemId) ?? loadProfiles[0] ?? null;
  const plannedDcWh = lp?.dcLoads.filter((l) => l.enabled).reduce((s, l) => s + (l.loadCycle != null ? l.watts * l.loadCycle : l.watts) * l.hoursPerDay * l.qty, 0) ?? 0;
  const plannedAcWh = lp?.acLoads.filter((l) => l.enabled).reduce((s, l) => s + (l.loadCycle != null ? l.watts * l.loadCycle : l.watts) * l.hoursPerDay * l.qty, 0) ?? 0;
  const plannedKwh = (plannedDcWh + plannedAcWh) / 1000 || 0.85;

  const displayLogs = user && logs.length > 0 ? logs : SEED_LOGS;
  const avgActual = displayLogs.length > 0 ? displayLogs.reduce((s, l) => s + l.actual_kwh, 0) / displayLogs.length : 0;
  const diffPercent = plannedKwh > 0 ? Math.round(((avgActual - plannedKwh) / plannedKwh) * 100) : 0;

  // Streak: consecutive days under plan
  const underPlanStreak = (() => {
    let streak = 0;
    for (const log of displayLogs) {
      if (log.actual_kwh <= plannedKwh) streak++;
      else break;
    }
    return streak;
  })();

  // Chart data — last 7 days
  const chartLogs = [...displayLogs].slice(0, 7).reverse();
  const chartMax = Math.max(...chartLogs.map((l) => Math.max(l.actual_kwh, plannedKwh)), plannedKwh * 1.3, 0.1);

  const handleSave = async () => {
    if (!user || !form.actual_kwh || !selectedSystemId) return;
    setSaving(true);
    await supabase.from("usage_logs").upsert({
      user_id: user.id,
      system_id: selectedSystemId,
      log_date: form.log_date,
      actual_kwh: parseFloat(form.actual_kwh),
      solar_kwh: form.solar_kwh ? parseFloat(form.solar_kwh) : null,
      notes: form.notes.trim() || null,
    }, { onConflict: "user_id,system_id,log_date" });
    setSaving(false);
    setForm((f) => ({ ...f, actual_kwh: "", solar_kwh: "", notes: "" }));
    fetchLogs();
  };

  const meta = selectedSystem ? SYSTEM_TYPE_META[selectedSystem.type] : null;

  return (
    <PageShell
      seoTitle="Usage Tracker — DIY Off-Grid Advisor"
      seoDescription="Track your actual daily energy usage and compare it against your planned loads."
    >
        <StepNav
          currentStep={3}
          hasSetup={systems.length > 0}
          hasLoads={true}
          hasLocation={true}
          activeSetupName={systems.find((s) => s.id === selectedSystemId)?.name ?? null}
          activeSetupColor={systems.find((s) => s.id === selectedSystemId)?.color ?? "var(--color-warning)"}
          activeSystemId={selectedSystemId}
        />
        <div className="border-b" style={{ background: "linear-gradient(to bottom, #f0ece4, #f8f6f1)", borderColor: "#e0dbd0" }}>
          <div className="max-w-5xl mx-auto px-6 py-12">
            <div className="flex items-center gap-2 mb-3">
              <span className="text-[10px] font-black uppercase tracking-widest px-2 py-1 rounded-full" style={{ color: "var(--color-learn)", background: "color-mix(in srgb, var(--color-learn) 10%, transparent)", border: "1px solid color-mix(in srgb, var(--color-learn) 20%, transparent)" }}>Usage Tracker</span>
            </div>
            <h1 className="text-3xl font-black mb-2" style={{ color: "var(--color-ink)" }}>Real Usage vs. Plan</h1>
            <p className="text-sm max-w-lg leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>Log your actual daily usage and see how it compares to your planned loads. Spot patterns and optimise your system.</p>
          </div>
        </div>

        <div className="max-w-5xl mx-auto px-6 py-8">
          {/* Feature gate — Traveller+ only */}
          {!access.canAccess ? (
            <div className="flex flex-col items-center justify-center py-16">
              {/* Preview cards — blurred teaser */}
              <div className="w-full max-w-2xl mb-8 relative">
                <div className="grid grid-cols-3 gap-3 mb-4 opacity-30 blur-[2px] pointer-events-none select-none">
                  {[
                    { label: "7-Day Average", value: "0.88 kWh", sub: "Actual avg/day" },
                    { label: "Planned/Day", value: "0.85 kWh", sub: "From load calc" },
                    { label: "vs Plan", value: "+3%", sub: "On track" },
                  ].map((s) => (
                    <div key={s.label} className="rounded-xl p-4" style={{ background: "#f0ece4", border: "1px solid #d6cfc4" }}>
                      <p className="text-[10px] uppercase tracking-wider mb-1" style={{ color: "#9aab9d" }}>{s.label}</p>
                      <p className="text-xl font-black" style={{ color: "var(--color-ink)" }}>{s.value}</p>
                      <p className="text-[10px] mt-0.5" style={{ color: "#9aab9d" }}>{s.sub}</p>
                    </div>
                  ))}
                </div>
                <div className="space-y-2 opacity-25 blur-[2px] pointer-events-none select-none">
                  {[0.82, 0.95, 1.1, 0.75].map((v, i) => (
                    <div key={i} className="rounded-xl p-4 flex items-center justify-between" style={{ background: "#f5f1ea", border: "1px solid #d6cfc4" }}>
                      <div>
                        <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Apr {10 - i}, 2026</p>
                        <p className="text-[10px]" style={{ color: "#9aab9d" }}>Sunny day, fridge + lights</p>
                      </div>
                      <p className="text-lg font-black" style={{ color: "var(--color-ink)" }}>{v} kWh</p>
                    </div>
                  ))}
                </div>
              </div>
              <UpgradePrompt
                variant="inline"
                target={isLoggedIn ? (role === "builder" ? "vanlifer" : "traveller") : "signup"}
                feature="usage_tracker"
                title="Usage Tracker is a Traveller feature"
                description="Log your actual daily energy usage and compare it against your planned loads. Spot over-consumption, track solar generation, and optimise your system over time. Available on Traveller and Vanlifer plans."
                onDismiss={() => navigate(-1)}
              />

              <div className="mt-8 max-w-lg mx-auto">
                <p className="text-xs text-center mb-4" style={{ color: "var(--color-ink-faint)" }}>
                  Want to be notified when new Usage Tracker features drop?
                </p>
                <WaitlistBanner
                  featureName="Usage Tracker"
                  featureIcon="ri-bar-chart-line"
                  tagline="See exactly how your system performs day-to-day"
                  description="Get early access to upcoming features: automatic Victron/Renogy data import, weekly usage reports, anomaly alerts, and battery health trending."
                  formUrl="https://readdy.ai/api/form/d7gaplc0ok5brd6lp2q0"
                  accentColor="var(--color-warning)"
                />
              </div>
            </div>
          ) : !isLoggedIn ? (
            <div className="text-center py-20">
              <div className="w-16 h-16 flex items-center justify-center rounded-2xl mx-auto mb-4" style={{ background: "#ede9e0" }}><i className="ri-bar-chart-line text-2xl" style={{ color: "#9aab9d" }} /></div>
              <h3 className="font-bold text-lg mb-2" style={{ color: "var(--color-ink)" }}>Sign in to track usage</h3>
              <button onClick={() => navigate("/auth")} className="bg-[#f97316] hover:bg-[#ea580c] text-white font-bold px-6 py-3 rounded-xl transition-colors cursor-pointer mt-4">Sign In</button>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-8">
              {/* Log form */}
              <div className="flex flex-col gap-5">
                {/* System selector */}
                {systems.length > 1 && (
                  <div>
                    <label className="text-xs font-black uppercase tracking-widest mb-2 block" style={{ color: "#9aab9d" }}>System</label>
                    <div className="flex flex-col gap-1.5">
                      {systems.map((sys) => {
                        const m = SYSTEM_TYPE_META[sys.type];
                        return (
                          <button key={sys.id} onClick={() => setSelectedSystemId(sys.id)}
                            className="flex items-center gap-2 px-3 py-2.5 rounded-xl border transition-all cursor-pointer text-left"
                            style={selectedSystemId === sys.id ? { backgroundColor: `${m.color}12`, borderColor: `${m.color}40` } : { backgroundColor: "#faf8f4", borderColor: "#e0dbd0" }}
                          >
                            <div className="w-6 h-6 flex items-center justify-center rounded-md flex-shrink-0" style={{ backgroundColor: `${m.color}20` }}>
                              <i className={`${m.icon} text-xs`} style={{ color: m.color }} />
                            </div>
                            <span className="text-sm font-medium truncate" style={{ color: "var(--color-ink)" }}>{sys.name}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Planned vs actual summary */}
                <div className="rounded-xl p-4" style={{ background: "#fff", border: "1px solid #e0dbd0" }}>
                  <p className="text-xs font-black uppercase tracking-widest mb-3" style={{ color: "#9aab9d" }}>7-Day Average</p>
                  <div className="flex items-end gap-4 mb-3">
                    <div>
                      <p className="text-2xl font-black" style={{ color: "var(--color-ink)" }}>{avgActual.toFixed(2)} kWh</p>
                      <p className="text-[10px]" style={{ color: "#9aab9d" }}>Actual avg/day</p>
                    </div>
                    <div className="text-right">
                      <p className="text-lg font-bold" style={{ color: "var(--color-ink-muted)" }}>{plannedKwh.toFixed(2)} kWh</p>
                      <p className="text-[10px]" style={{ color: "#9aab9d" }}>Planned/day</p>
                    </div>
                  </div>
                  <div className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-bold ${diffPercent > 15 ? "bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)] text-[var(--color-danger)]" : diffPercent > 0 ? "bg-[color-mix(in_srgb,var(--color-warning)_10%,transparent)] text-[var(--color-warning)]" : "bg-[color-mix(in_srgb,var(--color-success)_10%,transparent)] text-[var(--color-success)]"}`}>
                    <i className={`${diffPercent > 0 ? "ri-arrow-up-line" : "ri-arrow-down-line"}`} />
                    {Math.abs(diffPercent)}% {diffPercent > 0 ? "over" : "under"} plan
                    {diffPercent > 15 && " — check your loads"}
                  </div>
                </div>

                {/* Log entry form */}
                <div className="rounded-xl p-4 flex flex-col gap-3" style={{ background: "#fff", border: "1px solid #e0dbd0" }}>
                  <p className="text-xs font-black uppercase tracking-widest" style={{ color: "#9aab9d" }}>Log Today</p>
                  <DatePicker
                    label="Date"
                    value={form.log_date}
                    onChange={(v) => setForm((f) => ({ ...f, log_date: v }))}
                    max={new Date().toISOString().split("T")[0]}
                  />
                  <div>
                    <label className="text-[10px] mb-1 block" style={{ color: "var(--color-ink-muted)" }}>Actual Usage (kWh) *</label>
                    <input type="number" step="0.01" min="0" value={form.actual_kwh} onChange={(e) => setForm((f) => ({ ...f, actual_kwh: e.target.value }))} placeholder="e.g. 0.85" className="w-full rounded-lg px-3 py-2 text-sm focus:outline-none" style={{ background: "#faf8f4", border: "1px solid #d6cfc4", color: "#1c2b1e" }} />
                  </div>
                  <div>
                    <label className="text-[10px] mb-1 block" style={{ color: "var(--color-ink-muted)" }}>Solar Generated (kWh)</label>
                    <input type="number" step="0.01" min="0" value={form.solar_kwh} onChange={(e) => setForm((f) => ({ ...f, solar_kwh: e.target.value }))} placeholder="e.g. 1.2" className="w-full rounded-lg px-3 py-2 text-sm focus:outline-none" style={{ background: "#faf8f4", border: "1px solid #d6cfc4", color: "#1c2b1e" }} />
                  </div>
                  <div>
                    <label className="text-[10px] mb-1 block" style={{ color: "var(--color-ink-muted)" }}>Notes</label>
                    <input type="text" value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} placeholder="e.g. Sunny day, used laptop" className="w-full rounded-lg px-3 py-2 text-sm focus:outline-none" style={{ background: "#faf8f4", border: "1px solid #d6cfc4", color: "#1c2b1e" }} />
                  </div>
                  <button onClick={handleSave} disabled={saving || !form.actual_kwh} className="flex items-center justify-center gap-2 bg-[#f97316] hover:bg-[#ea580c] text-white font-bold px-4 py-2.5 rounded-lg transition-colors cursor-pointer text-sm disabled:opacity-50 whitespace-nowrap">
                    {saving ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <i className="ri-save-line" />}
                    Save Log
                  </button>
                </div>
              </div>

              {/* 7-day trend chart */}
              {displayLogs.length > 0 && (
                <div className="rounded-xl p-4" style={{ background: "#fff", border: "1px solid #e0dbd0" }}>
                  <div className="flex items-center justify-between mb-3">
                    <p className="text-xs font-black uppercase tracking-widest" style={{ color: "#9aab9d" }}>7-Day Trend</p>
                    {underPlanStreak > 1 && (
                      <span className="flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: "rgba(34,197,94,0.1)", color: "var(--color-success)", border: "1px solid rgba(34,197,94,0.2)" }}>
                        <i className="ri-fire-line text-[10px]" />{underPlanStreak}-day streak under plan
                      </span>
                    )}
                  </div>
                  <div className="flex items-end gap-2 h-24 mb-1">
                    {chartLogs.map((log, i) => {
                      const actualH = Math.max(4, (log.actual_kwh / chartMax) * 100);
                      const planH = Math.max(4, (plannedKwh / chartMax) * 100);
                      const over = log.actual_kwh > plannedKwh;
                      return (
                        <div key={i} className="flex-1 flex items-end gap-0.5 group relative">
                          {/* Tooltip */}
                          <div className="absolute bottom-full mb-1.5 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-10 whitespace-nowrap">
                            <div className="px-2 py-1 rounded-lg text-[9px] font-bold text-white" style={{ background: "#1c2b1e" }}>
                              {log.actual_kwh.toFixed(2)} kWh
                            </div>
                          </div>
                          {/* Actual bar */}
                          <div
                            className="flex-1 rounded-t-md transition-all duration-500"
                            style={{ height: `${actualH}%`, background: over ? "#f43f5e" : "var(--color-success)", opacity: 0.85 }}
                          />
                          {/* Plan bar */}
                          <div
                            className="flex-1 rounded-t-md"
                            style={{ height: `${planH}%`, background: "#e0dbd0" }}
                          />
                        </div>
                      );
                    })}
                  </div>
                  {/* Date labels */}
                  <div className="flex gap-2 mb-2">
                    {chartLogs.map((log, i) => {
                      const d = new Date(log.log_date + "T00:00:00");
                      const dayAbbr = d.toLocaleDateString("en-AU", { weekday: "short" }).slice(0, 2);
                      return (
                        <div key={i} className="flex-1 text-center text-[8px] font-bold" style={{ color: "#b5c4b8" }}>
                          {dayAbbr}
                        </div>
                      );
                    })}
                  </div>
                  <div className="flex items-center gap-4 text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                    <div className="flex items-center gap-1.5">
                      <div className="w-2.5 h-2.5 rounded-sm" style={{ background: "var(--color-success)" }} />
                      Actual (under plan)
                    </div>
                    <div className="flex items-center gap-1.5">
                      <div className="w-2.5 h-2.5 rounded-sm" style={{ background: "#f43f5e" }} />
                      Actual (over plan)
                    </div>
                    <div className="flex items-center gap-1.5">
                      <div className="w-2.5 h-2.5 rounded-sm" style={{ background: "#e0dbd0" }} />
                      Plan
                    </div>
                  </div>
                </div>
              )}

              {/* Log history */}
              <div>
                <p className="text-xs font-black uppercase tracking-widest mb-4" style={{ color: "#9aab9d" }}>Usage History</p>
                {loading ? (
                  <div className="flex items-center justify-center py-12"><div className="w-5 h-5 border-2 border-[#f97316]/30 border-t-[#f97316] rounded-full animate-spin" /></div>
                ) : displayLogs.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-16 text-center rounded-2xl" style={{ border: "2px dashed #d6cfc4" }}>
                    <div className="w-14 h-14 flex items-center justify-center rounded-2xl bg-[#f97316]/10 border border-[#f97316]/20 mx-auto mb-4">
                      <i className="ri-bar-chart-line text-2xl text-[#f97316]/60" />
                    </div>
                    <h3 className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>No usage logs yet</h3>
                    <p className="text-xs max-w-xs leading-relaxed mb-5" style={{ color: "#9aab9d" }}>
                      Start logging your daily energy usage to see how your actual consumption compares to your planned loads.
                    </p>
                    <div className="flex items-center gap-2 text-[10px]" style={{ color: "#b5c4b8" }}>
                      <i className="ri-arrow-left-line text-[10px]" />
                      Use the form on the left to log your first day
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col gap-2">
                    {displayLogs.map((log) => {
                      const diff = plannedKwh > 0 ? ((log.actual_kwh - plannedKwh) / plannedKwh) * 100 : 0;
                      const barWidth = Math.min((log.actual_kwh / (plannedKwh * 1.5)) * 100, 100);
                      const planBarWidth = Math.min((plannedKwh / (plannedKwh * 1.5)) * 100, 100);
                      return (
                        <div key={log.id} className="rounded-xl p-4" style={{ background: "#fff", border: "1px solid #e0dbd0" }}>
                          <div className="flex items-center justify-between mb-2">
                            <div>
                              <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{new Date(log.log_date).toLocaleDateString("en-AU", { weekday: "short", day: "numeric", month: "short" })}</p>
                              {log.notes && <p className="text-[10px] mt-0.5" style={{ color: "#9aab9d" }}>{log.notes}</p>}
                            </div>
                            <div className="text-right">
                              <p className="text-lg font-black" style={{ color: "var(--color-ink)" }}>{log.actual_kwh.toFixed(2)} kWh</p>
                              <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${diff > 15 ? "bg-[color-mix(in_srgb,var(--color-danger)_15%,transparent)] text-[var(--color-danger)]" : diff > 0 ? "bg-[color-mix(in_srgb,var(--color-warning)_15%,transparent)] text-[var(--color-warning)]" : "bg-[color-mix(in_srgb,var(--color-success)_15%,transparent)] text-[var(--color-success)]"}`}>
                                {diff > 0 ? "+" : ""}{Math.round(diff)}% vs plan
                              </span>
                            </div>
                          </div>
                          <div className="space-y-1.5">
                            <div className="flex items-center gap-2">
                              <span className="text-[9px] w-12 flex-shrink-0" style={{ color: "#b5c4b8" }}>Actual</span>
                              <div className="flex-1 rounded-full h-1.5" style={{ background: "#e0dbd0" }}>
                                <div className="h-1.5 rounded-full bg-[#f97316]" style={{ width: `${barWidth}%` }} />
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="text-[9px] w-12 flex-shrink-0" style={{ color: "#b5c4b8" }}>Plan</span>
                              <div className="flex-1 rounded-full h-1.5" style={{ background: "#e0dbd0" }}>
                                <div className="h-1.5 rounded-full" style={{ background: "#c5bfb5", width: `${planBarWidth}%` }} />
                              </div>
                            </div>
                          </div>
                          {log.solar_kwh != null && (
                            <p className="text-[10px] text-[var(--color-success)] mt-2 flex items-center gap-1">
                              <i className="ri-sun-line text-[10px]" />{log.solar_kwh.toFixed(2)} kWh solar generated
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
    </PageShell>
  );
}
