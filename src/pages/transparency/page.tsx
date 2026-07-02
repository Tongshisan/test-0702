import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import PageShell from "@/components/feature/PageShell";
import { ContentHero } from "@/components/feature/HeroShell";

interface TransparencyStats {
  reports_submitted: number; warnings_issued: number; mutes_issued: number; bans_issued: number;
  appeals_submitted: number; appeals_granted: number; content_flagged: number; held_messages: number;
  safety_mode_activations: number; new_users: number; active_users: number; ai_suggestions: number; ai_accepted: number;
}

interface TransparencyReport { period: string; generated_at: string; stats: TransparencyStats; }

export default function TransparencyPage() {
  const [report, setReport] = useState<TransparencyReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedPeriod, setSelectedPeriod] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  });

  useEffect(() => { loadReport(); }, [selectedPeriod]);

  const loadReport = async () => {
    setLoading(true);
    const [year, month] = selectedPeriod.split("-").map(Number);
    try {
      const res = await fetch(`${import.meta.env.VITE_PUBLIC_SUPABASE_URL}/functions/v1/generate-transparency-report`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ year, month }),
      });
      if (res.ok) { const data = await res.json(); setReport(data); }
    } catch { /* silent */ }
    setLoading(false);
  };

  const generatePeriodOptions = () => {
    const options = [];
    const now = new Date();
    for (let i = 0; i < 12; i++) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const label = d.toLocaleDateString("en-AU", { month: "long", year: "numeric" });
      options.push({ value, label });
    }
    return options;
  };

  const StatCard = ({ label, value, icon, color, subtitle }: { label: string; value: number; icon: string; color: string; subtitle?: string; }) => (
    <div className="rounded-2xl border border-[#e0dbd0] bg-white p-5">
      <div className="flex items-center gap-3 mb-3">
        <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: `${color}15` }}><i className={`${icon} text-lg`} style={{ color }} /></div>
        <div><p className="text-2xl font-black" style={{ color: "#1c2b1e" }}>{value.toLocaleString()}</p><p className="text-xs font-medium" style={{ color: "#6b7c6e" }}>{label}</p></div>
      </div>
      {subtitle && <p className="text-[10px]" style={{ color: "#9aab9d" }}>{subtitle}</p>}
    </div>
  );

  const stats = report?.stats;

  return (
    <PageShell
      seoTitle="Transparency Report — DIY Off-Grid Advisor"
      seoDescription="Monthly transparency report showing moderation actions, safety statistics, and community health metrics."
      hero={
        <ContentHero
          breadcrumbs={[{ label: "Home", to: "/" }, { label: "Transparency" }]}
          title="Transparency Report"
          subtitle="We believe in radical transparency. This report shows how we keep the community safe, what actions we take, and how you can hold us accountable."
          badge={{ label: "Community Trust", color: "var(--color-learn)", icon: "ri-shield-check-line" }}
        />
      }
    >
      <div className="max-w-5xl mx-auto px-4 md:px-6 py-10">
        {/* Period selector */}
        <div className="flex items-center gap-3 mb-6">
          <select value={selectedPeriod} onChange={(e) => setSelectedPeriod(e.target.value)} className="rounded-xl border border-[#e0dbd0] bg-white px-4 py-2.5 text-sm font-medium focus:border-[var(--color-success)] focus:outline-none cursor-pointer" style={{ color: "#1c2b1e" }}>
            {generatePeriodOptions().map((opt) => (<option key={opt.value} value={opt.value}>{opt.label}</option>))}
          </select>
          {report && <span className="text-xs" style={{ color: "#9aab9d" }}>Generated {new Date(report.generated_at).toLocaleDateString("en-AU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span>}
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="rounded-2xl border border-[#e0dbd0] bg-white p-5">
                <div className="h-10 w-10 rounded-xl bg-gray-200 animate-pulse mb-3" />
                <div className="h-8 w-16 bg-gray-200 animate-pulse rounded mb-1" />
                <div className="h-4 w-24 bg-gray-100 animate-pulse rounded" />
              </div>
            ))}
          </div>
        ) : !stats ? (
          <div className="text-center py-12 rounded-2xl border border-[#e0dbd0] bg-white">
            <i className="ri-file-list-3-line text-3xl mb-3" style={{ color: "#d0cbc0" }} />
            <p className="text-sm font-medium" style={{ color: "#6b7c6e" }}>No data available for this period</p>
          </div>
        ) : (
          <>
            {/* Safety Actions */}
            <div className="mb-8">
              <h2 className="text-sm font-extrabold mb-4 flex items-center gap-2" style={{ color: "#1c2b1e" }}><i className="ri-shield-user-line" style={{ color: "var(--color-learn)" }} />Safety Actions</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <StatCard label="Reports Submitted" value={stats.reports_submitted} icon="ri-flag-line" color="#e8a020" subtitle="By community members" />
                <StatCard label="Content Flagged" value={stats.content_flagged} icon="ri-spam-2-line" color="#dc2626" subtitle="Posts, comments, messages" />
                <StatCard label="Messages Held" value={stats.held_messages} icon="ri-message-3-line" color="#38bdf8" subtitle="Flagged by AI scanning" />
                <StatCard label="Warnings Issued" value={stats.warnings_issued} icon="ri-alert-line" color="#e8a020" subtitle="Formal warnings to users" />
                <StatCard label="Mutes Issued" value={stats.mutes_issued} icon="ri-volume-mute-line" color="#a78bfa" subtitle="Temporary posting restrictions" />
                <StatCard label="Bans Issued" value={stats.bans_issued} icon="ri-forbid-line" color="#dc2626" subtitle="Permanent account removals" />
              </div>
            </div>

            {/* Appeals & Fairness */}
            <div className="mb-8">
              <h2 className="text-sm font-extrabold mb-4 flex items-center gap-2" style={{ color: "#1c2b1e" }}><i className="ri-scales-3-line" style={{ color: "var(--color-learn)" }} />Appeals &amp; Fairness</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <StatCard label="Appeals Submitted" value={stats.appeals_submitted} icon="ri-file-edit-line" color="#38bdf8" subtitle="Users contesting actions" />
                <StatCard label="Appeals Granted" value={stats.appeals_granted} icon="ri-check-double-line" color="var(--color-success)" subtitle="Actions reversed on appeal" />
                <div className="rounded-2xl border border-[#e0dbd0] bg-white p-5">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "rgba(34,197,94,0.1)" }}><i className="ri-percent-line text-lg" style={{ color: "var(--color-success)" }} /></div>
                    <div><p className="text-2xl font-black" style={{ color: "#1c2b1e" }}>{stats.appeals_submitted > 0 ? Math.round((stats.appeals_granted / stats.appeals_submitted) * 100) : 0}%</p><p className="text-xs font-medium" style={{ color: "#6b7c6e" }}>Appeal Success Rate</p></div>
                  </div>
                </div>
              </div>
            </div>

            {/* AI Moderation */}
            <div className="mb-8">
              <h2 className="text-sm font-extrabold mb-4 flex items-center gap-2" style={{ color: "#1c2b1e" }}><i className="ri-robot-2-line" style={{ color: "var(--color-learn)" }} />AI-Assisted Moderation</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <StatCard label="AI Suggestions" value={stats.ai_suggestions} icon="ri-brain-line" color="#a78bfa" subtitle="Actions recommended by AI" />
                <StatCard label="AI Suggestions Accepted" value={stats.ai_accepted} icon="ri-check-line" color="var(--color-success)" subtitle="Mods agreed with AI" />
                <div className="rounded-2xl border border-[#e0dbd0] bg-white p-5">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "rgba(167,139,250,0.1)" }}><i className="ri-percent-line text-lg" style={{ color: "#a78bfa" }} /></div>
                    <div><p className="text-2xl font-black" style={{ color: "#1c2b1e" }}>{stats.ai_suggestions > 0 ? Math.round((stats.ai_accepted / stats.ai_suggestions) * 100) : 0}%</p><p className="text-xs font-medium" style={{ color: "#6b7c6e" }}>AI Acceptance Rate</p></div>
                  </div>
                </div>
              </div>
            </div>

            {/* Community Health */}
            <div className="mb-8">
              <h2 className="text-sm font-extrabold mb-4 flex items-center gap-2" style={{ color: "#1c2b1e" }}><i className="ri-heart-pulse-line" style={{ color: "var(--color-learn)" }} />Community Health</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <StatCard label="New Users" value={stats.new_users} icon="ri-user-add-line" color="#38bdf8" subtitle="Joined this month" />
                <StatCard label="Active Users" value={stats.active_users} icon="ri-user-follow-line" color="var(--color-success)" subtitle="Logged in this month" />
                <StatCard label="Safety Mode Used" value={stats.safety_mode_activations} icon="ri-shield-flash-line" color="#e8a020" subtitle="Panic button activations" />
              </div>
            </div>

            {/* Philosophy */}
            <div className="rounded-2xl border border-[#e0dbd0] bg-white p-6">
              <h3 className="text-sm font-extrabold mb-3" style={{ color: "#1c2b1e" }}>Our Moderation Philosophy</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs" style={{ color: "#6b7c6e" }}>
                <div className="flex items-start gap-2"><i className="ri-shield-check-line mt-0.5 flex-shrink-0" style={{ color: "var(--color-learn)" }} /><p><strong>Consent-first:</strong> Users control who can message them, see their location, and follow them.</p></div>
                <div className="flex items-start gap-2"><i className="ri-scales-3-line mt-0.5 flex-shrink-0" style={{ color: "var(--color-learn)" }} /><p><strong>Proportional response:</strong> We warn before muting, mute before banning. Every action can be appealed.</p></div>
                <div className="flex items-start gap-2"><i className="ri-eye-line mt-0.5 flex-shrink-0" style={{ color: "var(--color-learn)" }} /><p><strong>Radical transparency:</strong> This report is public. You can see exactly what we do and why.</p></div>
                <div className="flex items-start gap-2"><i className="ri-robot-2-line mt-0.5 flex-shrink-0" style={{ color: "var(--color-learn)" }} /><p><strong>Human-in-the-loop:</strong> AI suggests, humans decide. No automated bans without review.</p></div>
              </div>
            </div>
          </>
        )}

        {/* Links */}
        <div className="mt-8 flex flex-wrap gap-4 text-xs" style={{ color: "#6b7c6e" }}>
          <Link to="/community" className="hover:text-[var(--color-success)] transition-colors cursor-pointer">Community Guidelines</Link>
          <Link to="/privacy" className="hover:text-[var(--color-success)] transition-colors cursor-pointer">Privacy Policy</Link>
          <Link to="/terms" className="hover:text-[var(--color-success)] transition-colors cursor-pointer">Terms of Service</Link>
          <Link to="/support-hub" className="hover:text-[var(--color-success)] transition-colors cursor-pointer">Report an Issue</Link>
        </div>
      </div>
    </PageShell>
  );
}