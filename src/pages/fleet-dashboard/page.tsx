/**
 * FleetDashboard — Multi-rig command centre for Fleet-tier users
 *
 * Features:
 * - Aggregated fleet health overview (all rigs)
 * - Per-rig status cards with quick-switch
 * - Team management (invite, roles)
 * - Shared component library
 * - Fleet-wide analytics
 */

import { useState, useEffect, useMemo } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import PageShell from "@/components/feature/PageShell";
import { ContentHero } from "@/components/feature/HeroShell";
import { useAuth } from "@/contexts/AuthContext";
import { useUserTier } from "@/hooks/useUserTier";
import { useActiveRig } from "@/hooks/useActiveRig";
import { getHealthScore } from "@/pages/rig-hub/lib/healthScore";
import { OffGridSystem } from "@/lib/systemData";
import FeatureGate from "@/components/feature/FeatureGate";

type FleetTab = "overview" | "rigs" | "team" | "components" | "analytics";

// ── Mock team member data (replace with Supabase when ready) ──────────────────
interface TeamMember {
  id: string;
  name: string;
  email: string;
  role: "admin" | "manager" | "viewer";
  joinedAt: string;
  activeRigId: string | null;
}

const MOCK_TEAM: TeamMember[] = [
  { id: "tm1", name: "You", email: "fleet@example.com", role: "admin", joinedAt: "2025-01-15", activeRigId: "rig-1" },
];

// ── Fleet Health Overview ───────────────────────────────────────────────────
function FleetHealthOverview({ rigs }: { rigs: OffGridSystem[] }) {
  const { activeRigId } = useActiveRig();
  const navigate = useNavigate();

  const stats = useMemo(() => {
    if (rigs.length === 0) return null;
    const scores = rigs.map((r) => getHealthScore(r, null).score);
    const avg = Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);
    const min = Math.min(...scores);
    const max = Math.max(...scores);
    const lowHealthRigs = rigs.filter((r) => getHealthScore(r, null).score < 60);
    const withBattery = rigs.filter((r) => r.existingComponents?.battery).length;
    const withSolar = rigs.filter((r) => r.existingComponents?.panels).length;
    const withInverter = rigs.filter((r) => r.existingComponents?.inverter).length;

    return { avg, min, max, lowHealthRigs, withBattery, withSolar, withInverter, total: rigs.length };
  }, [rigs]);

  if (!stats) {
    return (
      <div className="text-center py-12 rounded-2xl" style={{ background: "#faf8f4", border: "2px dashed #e0dbd0" }}>
        <i className="ri-stack-line text-3xl mb-3" style={{ color: "#c0c8c2" }} />
        <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>No rigs in your fleet yet</p>
        <p className="text-xs mt-1" style={{ color: "#9a9a8a" }}>Add rigs to see your fleet overview.</p>
        <button onClick={() => navigate("/new-rig")} className="mt-4 px-5 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap" style={{ background: "var(--color-learn)" }}>
          <i className="ri-add-line mr-1" />Add First Rig
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Top stats row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: "Fleet Health", value: `${stats.avg}%`, icon: "ri-heart-pulse-line", color: stats.avg >= 80 ? "var(--color-success)" : stats.avg >= 60 ? "var(--color-warning)" : "#ef4444", sub: `${stats.min}%–${stats.max}% range` },
          { label: "Total Rigs", value: String(stats.total), icon: "ri-tools-line", color: "var(--color-learn)", sub: `${stats.lowHealthRigs.length} need attention` },
          { label: "With Battery", value: String(stats.withBattery), icon: "ri-battery-2-charge-line", color: "var(--color-success)", sub: "battery systems" },
          { label: "With Solar", value: String(stats.withSolar), icon: "ri-sun-line", color: "#eab308", sub: "solar arrays" },
        ].map((s) => (
          <div key={s.label} className="rounded-2xl border p-4" style={{ background: "#fff", borderColor: "#e8e3da" }}>
            <div className="w-8 h-8 flex items-center justify-center rounded-xl mb-2" style={{ background: `${s.color}12` }}>
              <i className={`${s.icon} text-sm`} style={{ color: s.color }} />
            </div>
            <p className="text-xl font-black" style={{ color: "var(--color-ink)" }}>{s.value}</p>
            <p className="text-[10px] font-bold" style={{ color: "#9a9a8a" }}>{s.label}</p>
            {s.sub && <p className="text-[9px] mt-0.5" style={{ color: "#a0b0a4" }}>{s.sub}</p>}
          </div>
        ))}
      </div>

      {/* Rig cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {rigs.map((rig) => {
          const health = getHealthScore(rig, null);
          const isActive = rig.id === activeRigId;
          return (
            <button
              key={rig.id}
              onClick={() => navigate(`/rigs/${rig.id}`)}
              className="text-left rounded-2xl border p-4 transition-all cursor-pointer"
              style={{
                background: isActive ? "var(--color-surface)" : "#fff",
                borderColor: isActive ? "var(--color-learn)" : "#e8e3da",
                boxShadow: isActive ? "0 0 0 2px color-mix(in srgb, var(--color-learn) 20%, transparent)" : undefined,
              }}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{rig.name ?? "Unnamed Rig"}</p>
                    {isActive && (
                      <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full whitespace-nowrap" style={{ background: "color-mix(in srgb, var(--color-learn) 12%, transparent)", color: "var(--color-learn)", border: "1px solid color-mix(in srgb, var(--color-learn) 25%, transparent)" }}>
                        Active
                      </span>
                    )}
                  </div>
                  <p className="text-xs mt-0.5 capitalize" style={{ color: "#9a9a8a" }}>{rig.type}</p>
                </div>
                <div className="flex items-center gap-1">
                  <div className="w-2 h-2 rounded-full" style={{ background: health.score >= 80 ? "var(--color-success)" : health.score >= 60 ? "var(--color-warning)" : "#ef4444" }} />
                  <span className="text-xs font-bold" style={{ color: health.score >= 80 ? "var(--color-success)" : health.score >= 60 ? "var(--color-warning)" : "#ef4444" }}>{health.score}%</span>
                </div>
              </div>
              <div className="flex items-center gap-3 mt-3 pt-3" style={{ borderTop: "1px solid #f0ece4" }}>
                {rig.existingComponents?.battery && (
                  <span className="flex items-center gap-1 text-[10px]" style={{ color: "#6b7c6e" }}><i className="ri-battery-2-charge-line" />Battery</span>
                )}
                {rig.existingComponents?.panels && (
                  <span className="flex items-center gap-1 text-[10px]" style={{ color: "#6b7c6e" }}><i className="ri-sun-line" />Solar</span>
                )}
                {rig.existingComponents?.inverter && (
                  <span className="flex items-center gap-1 text-[10px]" style={{ color: "#6b7c6e" }}><i className="ri-flashlight-line" />Inverter</span>
                )}
                <span className="ml-auto text-[10px]" style={{ color: "#a0b0a4" }}>
                  <i className="ri-arrow-right-line" />
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ── Team Management ─────────────────────────────────────────────────────────
function TeamTab() {
  const [team, setTeam] = useState<TeamMember[]>(MOCK_TEAM);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<TeamMember["role"]>("viewer");
  const [inviting, setInviting] = useState(false);

  const roleMeta: Record<TeamMember["role"], { label: string; color: string; icon: string; desc: string }> = {
    admin:   { label: "Admin",   color: "#ef4444", icon: "ri-shield-user-line", desc: "Full control — manage team, billing, all rigs" },
    manager: { label: "Manager", color: "var(--color-warning)", icon: "ri-user-settings-line", desc: "Edit rigs, manage components, view analytics" },
    viewer:  { label: "Viewer",  color: "var(--color-success)", icon: "ri-eye-line", desc: "View-only access to all fleet data" },
  };

  const handleInvite = () => {
    if (!inviteEmail.trim()) return;
    setInviting(true);
    // Mock — wire to Supabase when ready
    setTimeout(() => {
      setTeam((prev) => [...prev, {
        id: `tm-${Date.now()}`,
        name: inviteEmail.split("@")[0],
        email: inviteEmail.trim(),
        role: inviteRole,
        joinedAt: new Date().toISOString(),
        activeRigId: null,
      }]);
      setInviteEmail("");
      setInviting(false);
    }, 800);
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Invite form */}
      <div className="rounded-2xl border p-5" style={{ background: "#fff", borderColor: "#e8e3da" }}>
        <p className="text-sm font-bold mb-3" style={{ color: "var(--color-ink)" }}>Invite Team Member</p>
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="email"
            value={inviteEmail}
            onChange={(e) => setInviteEmail(e.target.value)}
            placeholder="teammate@example.com"
            className="flex-1 px-4 py-3 rounded-xl text-sm border focus:outline-none"
            style={{ borderColor: "#e8e3da", background: "#faf8f4" }}
          />
          <select
            value={inviteRole}
            onChange={(e) => setInviteRole(e.target.value as TeamMember["role"])}
            className="px-4 py-3 rounded-xl text-sm border focus:outline-none cursor-pointer"
            style={{ borderColor: "#e8e3da", background: "#faf8f4" }}
          >
            <option value="viewer">Viewer</option>
            <option value="manager">Manager</option>
            <option value="admin">Admin</option>
          </select>
          <button
            onClick={handleInvite}
            disabled={!inviteEmail.trim() || inviting}
            className="flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap disabled:opacity-50"
            style={{ background: "var(--color-learn)" }}
          >
            {inviting ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <><i className="ri-send-plane-line" />Invite</>}
          </button>
        </div>
      </div>

      {/* Team list */}
      <div className="flex flex-col gap-3">
        {team.map((member) => {
          const meta = roleMeta[member.role];
          return (
            <div key={member.id} className="flex items-center gap-4 rounded-2xl border p-4" style={{ background: "#fff", borderColor: "#e8e3da" }}>
              <div className="w-10 h-10 flex items-center justify-center rounded-full font-bold text-sm text-white flex-shrink-0" style={{ background: meta.color }}>
                {member.name[0].toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{member.name}</p>
                  <span className="text-[9px] font-bold px-2 py-0.5 rounded-full whitespace-nowrap" style={{ background: `${meta.color}12`, color: meta.color, border: `1px solid ${meta.color}30` }}>
                    <i className={`${meta.icon} text-[9px] mr-0.5`} />{meta.label}
                  </span>
                </div>
                <p className="text-xs" style={{ color: "#9a9a8a" }}>{member.email}</p>
                <p className="text-[10px] mt-0.5" style={{ color: "#a0b0a4" }}>{meta.desc}</p>
              </div>
              <p className="text-[10px] flex-shrink-0" style={{ color: "#a0b0a4" }}>
                Joined {new Date(member.joinedAt).toLocaleDateString("en-AU", { month: "short", year: "numeric" })}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── Shared Component Library ────────────────────────────────────────────────
function ComponentsTab() {
  return (
    <div className="flex flex-col gap-5">
      <div className="rounded-2xl border p-8 text-center" style={{ background: "#fff", borderColor: "#e8e3da" }}>
        <div className="w-14 h-14 flex items-center justify-center rounded-2xl mx-auto mb-4" style={{ background: "rgba(139,92,246,0.08)" }}>
          <i className="ri-database-2-line text-2xl" style={{ color: "#8b5cf6" }} />
        </div>
        <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>Shared Component Library</p>
        <p className="text-xs max-w-sm mx-auto" style={{ color: "var(--color-ink-muted)" }}>
          Build a standardised library of batteries, panels, inverters and accessories that your whole fleet uses. Update once, sync everywhere.
        </p>
        <p className="text-[10px] mt-3" style={{ color: "#a0b0a4" }}>Coming in Fleet v2 — component library sync is on the roadmap.</p>
      </div>
    </div>
  );
}

// ── Fleet Analytics ───────────────────────────────────────────────────────────
function AnalyticsTab() {
  return (
    <div className="flex flex-col gap-5">
      <div className="rounded-2xl border p-8 text-center" style={{ background: "#fff", borderColor: "#e8e3da" }}>
        <div className="w-14 h-14 flex items-center justify-center rounded-2xl mx-auto mb-4" style={{ background: "rgba(249,115,22,0.08)" }}>
          <i className="ri-bar-chart-grouped-line text-2xl" style={{ color: "var(--color-warning)" }} />
        </div>
        <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>Fleet Analytics</p>
        <p className="text-xs max-w-sm mx-auto" style={{ color: "var(--color-ink-muted)" }}>
          Compare energy usage, solar yield, and battery health across your entire fleet. Identify underperformers and optimise your standard builds.
        </p>
        <p className="text-[10px] mt-3" style={{ color: "#a0b0a4" }}>Coming in Fleet v2 — cross-rig analytics dashboard is on the roadmap.</p>
      </div>
    </div>
  );
}

// ── Main Page ───────────────────────────────────────────────────────────────
export default function FleetDashboardPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const urlTab = searchParams.get("tab") as FleetTab | null;
  const [activeTab, setActiveTab] = useState<FleetTab>(urlTab ?? "overview");
  const { allRigs, loading } = useActiveRig();
  const { tier } = useUserTier();
  const navigate = useNavigate();

  const handleTabChange = (tab: FleetTab) => {
    setActiveTab(tab);
    setSearchParams({ tab }, { replace: true });
  };

  const tabs: Array<{ id: FleetTab; label: string; icon: string }> = [
    { id: "overview",  label: "Fleet Overview",  icon: "ri-dashboard-3-line" },
    { id: "rigs",      label: "All Rigs",        icon: "ri-tools-line" },
    { id: "team",      label: "Team",            icon: "ri-team-line" },
    { id: "components",label: "Component Library",icon: "ri-database-2-line" },
    { id: "analytics", label: "Analytics",       icon: "ri-bar-chart-grouped-line" },
  ];

  return (
    <PageShell
      seoTitle="Fleet Dashboard — Multi-Rig Command Centre | DIY Off-Grid Advisor"
      seoDescription="Manage multiple off-grid rigs from a single dashboard. Track fleet health, invite team members, and share components across your fleet."
      seoKeywords="fleet dashboard, multi-rig, off-grid fleet, team management, shared components"
    >
      <div className="max-w-5xl mx-auto">
        <ContentHero
          breadcrumbs={[{ label: "Home", to: "/" }, { label: "Fleet Dashboard" }]}
          title="Fleet Dashboard"
          subtitle={`${allRigs.length} rig${allRigs.length !== 1 ? "s" : ""} in your fleet · ${tier ? tier.charAt(0).toUpperCase() + tier.slice(1) : "Fleet"} tier`}
          badge={{ label: "Fleet", color: "#1e6b7a", icon: "ri-stack-line" }}
        />

        {/* Gate: Fleet-only */}
        <FeatureGate feature="multi_rig_dashboard" fallback={
          <div className="text-center py-16 rounded-2xl" style={{ background: "#faf8f4", border: "2px dashed #e0dbd0" }}>
            <i className="ri-lock-line text-3xl mb-3" style={{ color: "#c0c8c2" }} />
            <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>Fleet Dashboard</p>
            <p className="text-xs mb-4 max-w-sm mx-auto" style={{ color: "var(--color-ink-muted)" }}>Multi-rig management, team invites, and fleet analytics are available on the Fleet plan.</p>
            <button onClick={() => navigate("/pricing")} className="px-5 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap" style={{ background: "var(--color-learn)" }}>
              View Fleet Plan
            </button>
          </div>
        }>
          {/* Tab bar */}
          <div className="flex gap-1 border-b mb-6" style={{ borderColor: "#e0dbd0" }}>
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => handleTabChange(tab.id)}
                className="flex items-center gap-2 px-4 py-3 text-sm font-semibold border-b-2 transition-all cursor-pointer whitespace-nowrap"
                style={activeTab === tab.id
                  ? { borderColor: "#1e6b7a", color: "var(--color-ink)" }
                  : { borderColor: "transparent", color: "#a0b0a4" }
                }
              >
                <i className={tab.icon} />{tab.label}
              </button>
            ))}
          </div>

          {/* Content */}
          <div className="py-4">
            {activeTab === "overview" && <FleetHealthOverview rigs={allRigs} />}
            {activeTab === "rigs" && <FleetHealthOverview rigs={allRigs} />}
            {activeTab === "team" && <TeamTab />}
            {activeTab === "components" && <ComponentsTab />}
            {activeTab === "analytics" && <AnalyticsTab />}
          </div>
        </FeatureGate>
      </div>
    </PageShell>
  );
}