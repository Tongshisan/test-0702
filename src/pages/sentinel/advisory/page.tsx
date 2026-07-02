import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import PageShell from "@/components/feature/PageShell";
import SentinelBadge from "@/pages/profile/components/SentinelBadge";

const bg = "#f8f6f1";
const border = "#e0dbd0";
const text = "#1c2b1e";
const textMuted = "#6b7c6e";
const textFaint = "#a0b0a4";
const cardBg = "#ffffff";
const accent = "#2d6a4f";

export default function SentinelAdvisoryPage() {
  const navigate = useNavigate();
  const { profile } = useAuth();
  const userPoints = (profile as { community_points_total?: number } | null)?.community_points_total ?? 0;
  const userLevel = (profile as { contributor_level?: string } | null)?.contributor_level ?? "scout";
  const isSentinel = userPoints >= 2500;

  return (
    <PageShell seoTitle="Sentinel Advisory | DIY Off-Grid Advisor" seoDescription="Sentinel programme advisory board.">
      <div>
        <div className="max-w-3xl mx-auto px-6 py-12">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 flex items-center justify-center rounded-2xl" style={{ background: "#f59e0b15", border: "1px solid #f59e0b25" }}>
              <i className="ri-star-line text-lg" style={{ color: "#f59e0b" }} />
            </div>
            <div>
              <h1 className="text-2xl font-black" style={{ color: text }}>Sentinel Advisory</h1>
              <p className="text-sm" style={{ color: textMuted }}>Exclusive channel for Sentinel-tier contributors</p>
            </div>
          </div>

          <div className="mt-4 mb-6">
            <SentinelBadge points={userPoints} level={userLevel} size="lg" contributionCount={undefined} />
          </div>

          {isSentinel ? (
            <div className="flex flex-col gap-4">
              <div className="rounded-2xl p-6" style={{ background: cardBg, border: `1px solid ${border}` }}>
                <p className="text-sm font-bold mb-3" style={{ color: text }}>Welcome to the Sentinel Advisory</p>
                <p className="text-sm leading-relaxed" style={{ color: textMuted }}>
                  As a Sentinel-tier contributor, you have direct access to the platform team for strategic discussions about accuracy, security, and platform integrity. Your input shapes how we handle community submissions, escalation rules, and quality standards.
                </p>
                <div className="flex items-center gap-2 mt-4 flex-wrap">
                  <span className="text-[10px] font-bold px-2 py-1 rounded-full" style={{ background: "#f59e0b12", color: "#f59e0b", border: "1px solid #f59e0b25" }}>
                    <i className="ri-mail-line mr-1" />sentinel-advisory@diyoffgridadvisor.com
                  </span>
                  <span className="text-[10px] font-bold px-2 py-1 rounded-full" style={{ background: "#22c55e12", color: "var(--color-success)", border: "1px solid #22c55e25" }}>
                    <i className="ri-shield-check-line mr-1" />Priority response
                  </span>
                </div>
              </div>

              <div className="rounded-2xl p-6" style={{ background: cardBg, border: `1px solid ${border}` }}>
                <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: textFaint }}>Advisory Powers</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {[
                    { icon: "ri-shield-star-line", label: "Auto-escalate submissions", desc: "Your reports skip the queue" },
                    { icon: "ri-settings-3-line", label: "Shape escalation rules", desc: "Vote on auto-escalation thresholds" },
                    { icon: "ri-user-voice-line", label: "Advisory discussions", desc: "Monthly strategy calls (optional)" },
                    { icon: "ri-award-line", label: "Hall of Fame feature", desc: "Permanent recognition on the platform" },
                  ].map((p) => (
                    <div key={p.label} className="flex items-start gap-3 p-3 rounded-xl" style={{ background: "#f0ece4" }}>
                      <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "#f59e0b12" }}>
                        <i className={`${p.icon} text-sm`} style={{ color: "#f59e0b" }} />
                      </div>
                      <div>
                        <p className="text-xs font-bold" style={{ color: text }}>{p.label}</p>
                        <p className="text-[10px]" style={{ color: textMuted }}>{p.desc}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl p-10 text-center" style={{ background: cardBg, border: `1px solid ${border}` }}>
              <div className="w-16 h-16 flex items-center justify-center rounded-2xl mx-auto mb-4" style={{ background: "#f59e0b10" }}>
                <i className="ri-star-line text-2xl" style={{ color: "#f59e0b" }} />
              </div>
              <p className="text-lg font-bold mb-2" style={{ color: text }}>Sentinel Tier Required</p>
              <p className="text-sm mb-4" style={{ color: textMuted }}>
                The advisory channel unlocks at 2,500 reputation points. You need {Math.max(2500 - userPoints, 0).toLocaleString()} more points.
              </p>
              <button
                onClick={() => navigate("/report-issue")}
                className="px-5 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap"
                style={{ background: accent }}
              >
                Submit Reports to Earn Points
              </button>
            </div>
          )}
        </div>
      </div>
    </PageShell>
  );
}