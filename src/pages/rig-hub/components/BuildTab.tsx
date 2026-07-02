/**
 * BuildTab — Shows Build Guide progress + recent Journal entries for a rig
 * Used inside the Rig Hub page as the "Build" tab
 *
 * Gated experience:
 *   - Early rigs (no components): Journal-focused, no build progress noise
 *   - Mature rigs: Full build guide progress + journal
 */

import { useState, useEffect, useCallback, useMemo } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import SystemBirthCertificate from "@/components/feature/SystemBirthCertificate";
import { OffGridSystem, getDisplayName } from "@/lib/systemData";

interface JournalEntry {
  id: string;
  title: string;
  phase: string;
  created_at: string;
  tags: string[];
}

interface BuildPhaseProgress {
  phase: string;
  label: string;
  icon: string;
  color: string;
  completedSteps: number;
  totalSteps: number;
}

const PHASES: BuildPhaseProgress[] = [
  { phase: "prep", label: "Preparation", icon: "ri-clipboard-line", color: "var(--color-warning)", completedSteps: 0, totalSteps: 5 },
  { phase: "battery", label: "Battery Bank", icon: "ri-battery-2-charge-line", color: "var(--color-success)", completedSteps: 0, totalSteps: 6 },
  { phase: "solar", label: "Solar & MPPT", icon: "ri-sun-line", color: "var(--color-warning)", completedSteps: 0, totalSteps: 7 },
  { phase: "distribution", label: "Distribution", icon: "ri-node-tree", color: "#0891b2", completedSteps: 0, totalSteps: 5 },
  { phase: "commissioning", label: "Commissioning", icon: "ri-checkbox-circle-line", color: "#10b981", completedSteps: 0, totalSteps: 4 },
];

interface Props {
  systemId: string;
  system?: OffGridSystem;
}

export default function BuildTab({ systemId, system }: Props) {
  const { user } = useAuth();
  const [journalEntries, setJournalEntries] = useState<JournalEntry[]>([]);
  const [phases, setPhases] = useState<BuildPhaseProgress[]>(PHASES);
  const [loading, setLoading] = useState(true);
  const [showBirthCertificate, setShowBirthCertificate] = useState(false);
  const [birthCertSeen, setBirthCertSeen] = useState(false);

  // Check if rig has components (for gating)
  const hasComponents = useMemo(() => {
    if (!system) return false;
    const ec = system.existingComponents ?? { battery: null, inverter: null, panels: null, mppt: null, dcdc: null };
    return !!(ec.battery || ec.panels || ec.mppt || ec.inverter || ec.dcdc);
  }, [system]);

  // Derive real specs from system for birth certificate
  const realSpecs = useMemo(() => {
    if (!system) return [];
    const ec = system.existingComponents ?? { battery: null, inverter: null, panels: null, mppt: null, dcdc: null };
    const specs: { label: string; value: string; icon: string }[] = [];
    if (ec.battery) {
      specs.push({
        label: "Battery",
        value: `${ec.battery.ah * ec.battery.qty}Ah ${ec.battery.chemistry ?? ""}`.trim(),
        icon: "ri-battery-2-charge-line",
      });
    }
    if (ec.panels) {
      specs.push({
        label: "Solar",
        value: `${ec.panels.watts * ec.panels.qty}W`,
        icon: "ri-sun-line",
      });
    }
    if (ec.inverter) {
      specs.push({
        label: "Inverter",
        value: `${ec.inverter.watts}W`,
        icon: "ri-flashlight-line",
      });
    }
    specs.push({
      label: "Voltage",
      value: `${system.voltage}V`,
      icon: "ri-plug-2-line",
    });
    return specs.length > 0 ? specs : [
      { label: "Battery", value: "Not set", icon: "ri-battery-2-charge-line" },
      { label: "Solar", value: "Not set", icon: "ri-sun-line" },
      { label: "Inverter", value: "Not set", icon: "ri-flashlight-line" },
      { label: "Voltage", value: `${system.voltage}V`, icon: "ri-plug-2-line" },
    ];
  }, [system]);

  const load = useCallback(async () => {
    if (!user) { setLoading(false); return; }
    setLoading(true);
    try {
      // Load journal entries
      const { data: entries } = await supabase
        .from("build_journal_entries")
        .select("id, title, phase, created_at, tags")
        .eq("user_id", user.id)
        .eq("setup_id", systemId)
        .order("created_at", { ascending: false })
        .limit(5);

      if (entries) {
        setJournalEntries(entries as JournalEntry[]);

        const updatedPhases = PHASES.map((p) => {
          const phaseEntries = entries.filter((e) => e.phase === p.phase);
          return { ...p, completedSteps: Math.min(phaseEntries.length, p.totalSteps) };
        });
        setPhases(updatedPhases);
      }

      // Load build guide progress from Supabase
      const { data: progressRows } = await supabase
        .from("build_guide_progress")
        .select("phase, step_id, completed")
        .eq("user_id", user.id)
        .eq("system_id", systemId);

      if (progressRows && progressRows.length > 0) {
        const progressMap: Record<string, string[]> = {};
        for (const row of progressRows) {
          if (row.completed) {
            if (!progressMap[row.phase]) progressMap[row.phase] = [];
            progressMap[row.phase].push(row.step_id);
          }
        }
        const updatedPhases = PHASES.map((p) => {
          const completed = progressMap[p.phase]?.length ?? 0;
          return { ...p, completedSteps: Math.min(completed, p.totalSteps) };
        });
        setPhases(updatedPhases);
        const allComplete = updatedPhases.every((p) => p.completedSteps >= p.totalSteps);
        if (allComplete) {
          // Check birth cert seen from Supabase maintenance_data
          const { data: maintData } = await supabase
            .from("maintenance_data")
            .select("data")
            .eq("user_id", user.id)
            .eq("system_id", systemId)
            .eq("data_type", "rig_flags")
            .maybeSingle();
          const hasSeenCert = (maintData?.data as Record<string, unknown> | null)?.birth_cert_seen === true;
          setBirthCertSeen(hasSeenCert);
          if (!hasSeenCert) {
            setShowBirthCertificate(true);
          }
        }
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [user, systemId]);

  useEffect(() => { load(); }, [load]);

  const totalSteps = phases.reduce((s, p) => s + p.totalSteps, 0);
  const completedSteps = phases.reduce((s, p) => s + p.completedSteps, 0);
  const overallPct = totalSteps > 0 ? Math.round((completedSteps / totalSteps) * 100) : 0;

  const timeAgo = (dateStr: string) => {
    const diff = Date.now() - new Date(dateStr).getTime();
    const days = Math.floor(diff / 86400000);
    if (days === 0) return "Today";
    if (days === 1) return "Yesterday";
    if (days < 7) return `${days}d ago`;
    return `${Math.floor(days / 7)}w ago`;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <i className="ri-loader-4-line text-2xl animate-spin" style={{ color: "#a0a89e" }} />
      </div>
    );
  }

  // ═════════════════════════════════════════════════════════════════
  // EARLY RIG — Journal-focused, no build progress noise
  // ═════════════════════════════════════════════════════════════════
  if (!hasComponents) {
    return (
      <div className="space-y-4">
        {/* Journal entries */}
        <div className="rounded-2xl border p-5" style={{ background: "#fff", borderColor: "#e0dbd0" }}>
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 flex items-center justify-center rounded-xl" style={{ background: "#f0ece4" }}>
                <i className="ri-book-open-line text-lg" style={{ color: "var(--color-ink-muted)" }} />
              </div>
              <div>
                <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Rig Journal</p>
                <p className="text-[10px]" style={{ color: "#a0b0a4" }}>Log your rig journey</p>
              </div>
            </div>
            <Link
              to={`/build-journal?systemId=${systemId}`}
              className="text-xs font-bold cursor-pointer"
              style={{ color: "var(--color-build)" }}
            >
              View all <i className="ri-arrow-right-line" />
            </Link>
          </div>

          {journalEntries.length === 0 ? (
            <div className="text-center py-8 rounded-xl border border-dashed" style={{ borderColor: "#d0c9bc" }}>
              <div className="w-10 h-10 flex items-center justify-center rounded-xl mx-auto mb-3" style={{ background: "#f0ece4" }}>
                <i className="ri-book-open-line text-lg" style={{ color: "#a0a89e" }} />
              </div>
              <p className="text-sm font-semibold mb-1" style={{ color: "var(--color-ink)" }}>No journal entries yet</p>
              <p className="text-xs mb-4" style={{ color: "#7a8a7c" }}>Log your first build step to start tracking progress</p>
              <Link
                to="/build-hub"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap"
                style={{ background: "var(--color-build)" }}
              >
                <i className="ri-hammer-line" />Start Build Guide
              </Link>
            </div>
          ) : (
            <div className="space-y-2">
              {journalEntries.map((entry) => {
                const phaseInfo = PHASES.find((p) => p.phase === entry.phase);
                return (
                  <div
                    key={entry.id}
                    className="flex items-start gap-3 p-3 rounded-xl border"
                    style={{ background: "#faf8f4", borderColor: "#e8e3da" }}
                  >
                    <div
                      className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0"
                      style={{ background: phaseInfo ? `${phaseInfo.color}15` : "#f0ece4" }}
                    >
                      <i
                        className={`${phaseInfo?.icon ?? "ri-file-text-line"} text-xs`}
                        style={{ color: phaseInfo?.color ?? "#a0a89e" }}
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold truncate" style={{ color: "var(--color-ink)" }}>{entry.title}</p>
                      <div className="flex items-center gap-2 mt-0.5">
                        {phaseInfo && (
                          <span
                            className="text-[9px] font-bold px-1.5 py-0.5 rounded-full"
                            style={{ background: `${phaseInfo.color}15`, color: phaseInfo.color }}
                          >
                            {phaseInfo.label}
                          </span>
                        )}
                        <span className="text-[10px]" style={{ color: "#a0a89e" }}>{timeAgo(entry.created_at)}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Quick links */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {[
            { icon: "ri-tools-line", label: "Build Dashboard", desc: "Step-by-step installation", to: "/build-hub", color: "var(--color-build)" },
            { icon: "ri-git-branch-line", label: "Cable Checker", desc: "Size wires & fuses", to: "/cable-checker", color: "#0891b2" },
          ].map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className="flex flex-col items-center text-center p-4 rounded-xl border transition-all cursor-pointer"
              style={{ background: "#fff", borderColor: "#e0dbd0" }}
            >
              <div className="w-9 h-9 flex items-center justify-center rounded-xl mb-2" style={{ background: `${item.color}10` }}>
                <i className={`${item.icon} text-base`} style={{ color: item.color }} />
              </div>
              <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{item.label}</p>
              <p className="text-[10px]" style={{ color: "#a0b0a4" }}>{item.desc}</p>
            </Link>
          ))}
        </div>
      </div>
    );
  }

  // ═════════════════════════════════════════════════════════════════
  // MATURE RIG — Full build progress + journal
  // ═════════════════════════════════════════════════════════════════
  return (
    <div className="space-y-4">
      {/* Overall progress */}
      <div className="rounded-2xl border p-5" style={{ background: "#fff", borderColor: "#e0dbd0" }}>
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 flex items-center justify-center rounded-xl" style={{ background: "color-mix(in srgb, var(--color-build) 12%, transparent)" }}>
              <i className="ri-hammer-line text-lg" style={{ color: "var(--color-build)" }} />
            </div>
            <div>
              <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Rig Progress</p>
              <p className="text-[10px]" style={{ color: "#a0b0a4" }}>{completedSteps} of {totalSteps} steps logged</p>
            </div>
          </div>
          <span className="text-2xl font-black" style={{ color: "var(--color-build)" }}>{overallPct}%</span>
        </div>

        <div className="h-2 rounded-full overflow-hidden mb-4" style={{ background: "#f0ece4" }}>
          <div
            className="h-full rounded-full transition-all duration-700"
            style={{ width: `${overallPct}%`, background: "linear-gradient(90deg, var(--color-build)99, var(--color-build))" }}
          />
        </div>

        {/* Phase breakdown */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {phases.map((phase) => {
            const pct = phase.totalSteps > 0 ? Math.round((phase.completedSteps / phase.totalSteps) * 100) : 0;
            const isDone = pct === 100;
            return (
              <div
                key={phase.phase}
                className="flex flex-col items-center text-center p-3 rounded-xl border"
                style={{
                  background: isDone ? `${phase.color}08` : "#faf8f4",
                  borderColor: isDone ? `${phase.color}30` : "#e8e3da",
                }}
              >
                <div className="w-7 h-7 flex items-center justify-center rounded-lg mb-2" style={{ background: `${phase.color}15` }}>
                  <i className={`${isDone ? "ri-check-line" : phase.icon} text-xs`} style={{ color: phase.color }} />
                </div>
                <p className="text-[10px] font-bold leading-tight mb-1.5" style={{ color: "var(--color-ink)" }}>{phase.label}</p>
                <div className="w-full h-1 rounded-full overflow-hidden" style={{ background: "#e8e3da" }}>
                  <div className="h-full rounded-full" style={{ width: `${pct}%`, background: phase.color }} />
                </div>
                <p className="text-[9px] mt-1 font-semibold" style={{ color: phase.color }}>{phase.completedSteps}/{phase.totalSteps}</p>
              </div>
            );
          })}
        </div>

        <div className="flex items-center gap-3 mt-4">
          <Link
            to="/build-hub"
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap"
            style={{ background: "var(--color-build)" }}
          >
            <i className="ri-hammer-line" />Open Rig Guide
          </Link>
          <Link
            to={`/build-journal?systemId=${systemId}`}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold border cursor-pointer whitespace-nowrap"
            style={{ borderColor: "#e0dbd0", color: "#6b7c6e", background: "#fff" }}
          >
            <i className="ri-book-open-line" />Rig Journal
          </Link>
        </div>
      </div>

      {/* Recent journal entries */}
      <div className="rounded-2xl border p-5" style={{ background: "#fff", borderColor: "#e0dbd0" }}>
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 flex items-center justify-center rounded-xl" style={{ background: "#f0ece4" }}>
              <i className="ri-book-open-line text-lg" style={{ color: "var(--color-ink-muted)" }} />
            </div>
            <div>
              <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Recent Journal Entries</p>
              <p className="text-[10px]" style={{ color: "#a0b0a4" }}>Journal entries for this rig</p>
            </div>
          </div>
          <Link
            to={`/build-journal?systemId=${systemId}`}
            className="text-xs font-bold cursor-pointer"
            style={{ color: "var(--color-build)" }}
          >
            View all <i className="ri-arrow-right-line" />
          </Link>
        </div>

        {journalEntries.length === 0 ? (
          <div className="text-center py-8 rounded-xl border border-dashed" style={{ borderColor: "#d0c9bc" }}>
            <div className="w-10 h-10 flex items-center justify-center rounded-xl mx-auto mb-3" style={{ background: "#f0ece4" }}>
              <i className="ri-book-open-line text-lg" style={{ color: "#a0a89e" }} />
            </div>
            <p className="text-sm font-semibold mb-1" style={{ color: "var(--color-ink)" }}>No journal entries yet</p>
            <p className="text-xs mb-4" style={{ color: "#7a8a7c" }}>Log your first build step to start tracking progress</p>
            <Link
              to="/build-hub"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap"
              style={{ background: "var(--color-build)" }}
            >
              <i className="ri-hammer-line" />Start Build Guide
            </Link>
          </div>
        ) : (
          <div className="space-y-2">
            {journalEntries.map((entry) => {
              const phaseInfo = PHASES.find((p) => p.phase === entry.phase);
              return (
                <div
                  key={entry.id}
                  className="flex items-start gap-3 p-3 rounded-xl border"
                  style={{ background: "#faf8f4", borderColor: "#e8e3da" }}
                >
                  <div
                    className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0"
                    style={{ background: phaseInfo ? `${phaseInfo.color}15` : "#f0ece4" }}
                  >
                    <i
                      className={`${phaseInfo?.icon ?? "ri-file-text-line"} text-xs`}
                      style={{ color: phaseInfo?.color ?? "#a0a89e" }}
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold truncate" style={{ color: "var(--color-ink)" }}>{entry.title}</p>
                    <div className="flex items-center gap-2 mt-0.5">
                      {phaseInfo && (
                        <span
                          className="text-[9px] font-bold px-1.5 py-0.5 rounded-full"
                          style={{ background: `${phaseInfo.color}15`, color: phaseInfo.color }}
                        >
                          {phaseInfo.label}
                        </span>
                      )}
                      <span className="text-[10px]" style={{ color: "#a0a89e" }}>{timeAgo(entry.created_at)}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Quick links */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {[
          { icon: "ri-tools-line", label: "Build Dashboard", desc: "Step-by-step installation", to: "/build-hub", color: "var(--color-build)" },
          { icon: "ri-git-branch-line", label: "Cable Checker", desc: "Size wires & fuses", to: "/cable-checker", color: "#0891b2" },
          { icon: "ri-cpu-line", label: "Component Wizard", desc: "Get sizing recommendations", to: "/components", color: "#2d6a4f" },
        ].map((item) => (
          <Link
            key={item.to}
            to={item.to}
            className="flex flex-col items-center text-center p-4 rounded-xl border transition-all cursor-pointer"
            style={{ background: "#fff", borderColor: "#e0dbd0" }}
          >
            <div className="w-9 h-9 flex items-center justify-center rounded-xl mb-2" style={{ background: `${item.color}10` }}>
              <i className={`${item.icon} text-base`} style={{ color: item.color }} />
            </div>
            <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{item.label}</p>
            <p className="text-[10px]" style={{ color: "#a0b0a4" }}>{item.desc}</p>
          </Link>
        ))}
      </div>

      {/* First Power / Birth Certificate */}
      {overallPct >= 80 && (
        <div className="rounded-2xl border p-5" style={{ background: "color-mix(in srgb, var(--color-success) 5%, transparent)", borderColor: "color-mix(in srgb, var(--color-success) 19%, transparent)" }}>
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 flex items-center justify-center rounded-xl" style={{ background: "color-mix(in srgb, var(--color-success) 8%, transparent)" }}>
              <i className="ri-flashlight-line text-lg" style={{ color: "var(--color-success)" }} />
            </div>
            <div>
              <p className="text-sm font-bold" style={{ color: "#1c1c1c" }}>First Power Ceremony</p>
              <p className="text-[10px]" style={{ color: "#6b7c6e" }}>Mark your rig as complete and generate your certificate</p>
            </div>
          </div>
          <button
            onClick={() => setShowBirthCertificate(true)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap"
            style={{ background: "var(--color-success)" }}
          >
            <i className="ri-flashlight-line" />
            Mark First Power On
          </button>
        </div>
      )}

      {/* Birth Certificate Modal */}
      {showBirthCertificate && (
        <SystemBirthCertificate
          buildName={system ? getDisplayName(system) : "My Off-Grid Build"}
          buildType={system?.type ? system.type.charAt(0).toUpperCase() + system.type.slice(1) : "Van"}
          date={new Date().toISOString()}
          specs={realSpecs}
          onDismiss={async () => {
            setShowBirthCertificate(false);
            setBirthCertSeen(true);
            // Persist to Supabase
            if (user) {
              try {
                await supabase
                  .from("maintenance_data")
                  .upsert({
                    user_id: user.id,
                    system_id: systemId,
                    data_type: "rig_flags",
                    data: { birth_cert_seen: true },
                    updated_at: new Date().toISOString(),
                  }, { onConflict: "user_id,system_id,data_type" });
              } catch { /* ignore */ }
            }
            // Also keep localStorage as fallback
            try { localStorage.setItem(`birth_cert_seen_${systemId}`, "1"); } catch { /* ignore */ }
          }}
        />
      )}
    </div>
  );
}