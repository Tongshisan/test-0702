import { useState, useEffect, useCallback } from "react";
import { useParams, Link } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { getContributorLevel, SENTINEL_TIERS } from "@/lib/communityPoints";
import PageShell from "@/components/feature/PageShell";
import { ContributionStreakCard } from "@/components/feature/ContributionStreakBadge";

const bg = "var(--color-surface-muted)";
const cardBg = "var(--color-card)";
const border = "var(--color-surface-border)";
const text = "var(--color-ink)";
const textMuted = "var(--color-ink-muted)";
const textFaint = "var(--color-ink-faint)";
const accent = "var(--color-success)";

interface ContributorData {
  id: string; display_name: string; avatar_url: string | null; contributor_level: string;
  community_points_total: number; created_at: string; bio: string | null;
  answers: number; builds: number; reports: number; prices: number; campsites: number; experiences: number;
  recentActivity: { label: string; pts: number; date: string; icon: string; color: string }[];
}

const ACTION_META: Record<string, { icon: string; color: string; label: string }> = {
  ANSWER_POSTED: { icon: "ri-question-answer-line", color: "var(--color-success)", label: "Answered a question" },
  BUG_REPORT: { icon: "ri-shield-star-line", color: "var(--color-danger)", label: "Reported a bug" },
  ACCURACY_REPORT: { icon: "ri-database-2-line", color: "var(--color-connect)", label: "Spec correction" },
  SPEC_REVIEW_APPROVED: { icon: "ri-check-double-line", color: "var(--color-success)", label: "Spec review approved" },
  CORRECTION_APPROVED: { icon: "ri-award-line", color: "var(--color-warning-alt)", label: "Correction approved" },
  PEER_REVIEW: { icon: "ri-eye-line", color: "var(--color-build)", label: "Peer review" },
  FACT_CHALLENGE: { icon: "ri-microscope-line", color: "var(--color-warning)", label: "Fact check challenge" },
  SECURITY_REPORT: { icon: "ri-lock-line", color: "var(--color-danger)", label: "Security report" },
  QUESTION_APPROVED: { icon: "ri-chat-3-line", color: "var(--color-success)", label: "Question approved" },
  BEST_ANSWER_MARKED: { icon: "ri-trophy-line", color: "var(--color-warning-alt)", label: "Best answer" },
  UPVOTE_RECEIVED: { icon: "ri-thumb-up-line", color: "var(--color-build)", label: "Upvote received" },
};

// ── LinkedIn-ready credential export ─────────────────────────────────────────
function generateLinkedInSummary(data: ContributorData, tierMeta: typeof SENTINEL_TIERS[number]): string {
  return `Verified ${tierMeta.label}-tier contributor on DIY Off-Grid Advisor with ${data.community_points_total.toLocaleString()} contribution points.

Contributions:
• ${data.answers} community answers helping off-grid members
• ${data.builds} rig builds shared with the community
• ${data.reports} issues reported and verified
• ${data.prices} price reports keeping data current
• ${data.campsites} campsites added to the database
• ${data.experiences} experience reports submitted

Member since ${new Date(data.created_at).toLocaleDateString("en-AU", { month: "long", year: "numeric" })}.

${data.bio ?? ""}`;
}

export default function ContributorProfilePage() {
  const { username } = useParams<{ username: string }>();
  const [data, setData] = useState<ContributorData | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showCredential, setShowCredential] = useState(false);

  useEffect(() => {
    if (!username) { setNotFound(true); setLoading(false); return; }
    const load = async () => {
      const slug = username.replace(/-/g, " ");
      try {
        // Try display_name first (case-insensitive), then fall back to id match
        let profileData = null;
        const { data: byName } = await supabase
          .from("profiles")
          .select("id, display_name, avatar_url, contributor_level, community_points_total, created_at, bio")
          .ilike("display_name", slug)
          .maybeSingle();
        if (byName) {
          profileData = byName;
        } else {
          const { data: byId } = await supabase
            .from("profiles")
            .select("id, display_name, avatar_url, contributor_level, community_points_total, created_at, bio")
            .eq("id", username)
            .maybeSingle();
          profileData = byId;
        }

        if (!profileData) { setNotFound(true); setLoading(false); return; }

      const p = profileData as { id: string; display_name: string | null; avatar_url: string | null; contributor_level: string | null; community_points_total: number | null; created_at: string; bio: string | null; };
      const [ans, rigs, bugs, prices, camps, exp, pts] = await Promise.all([
        supabase.from("community_answers").select("id", { count: "exact", head: true }).eq("user_id", p.id),
        supabase.from("community_rigs").select("id", { count: "exact", head: true }).eq("user_id", p.id),
        supabase.from("bug_reports").select("id", { count: "exact", head: true }).eq("reported_by", p.id),
        supabase.from("component_prices").select("id", { count: "exact", head: true }).eq("user_id", p.id),
        supabase.from("campsite_submissions").select("id", { count: "exact", head: true }).eq("user_id", p.id),
        supabase.from("experience_reports").select("id", { count: "exact", head: true }).eq("user_id", p.id),
        supabase.from("community_points").select("points, action_type, created_at").eq("user_id", p.id).order("created_at", { ascending: false }).limit(8),
      ]);

      const totalPts = p.community_points_total ?? 0;
      const recentActivity = ((pts.data ?? []) as { points: number; action_type: string; created_at: string }[]).map((r) => {
        const m = ACTION_META[r.action_type] ?? { icon: "ri-add-circle-line", color: "var(--color-success)", label: r.action_type.replace(/_/g, " ") };
        return { label: m.label, pts: r.points, date: new Date(r.created_at).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" }), icon: m.icon, color: m.color };
      });

      setData({ id: p.id, display_name: p.display_name ?? "Community Member", avatar_url: p.avatar_url, contributor_level: p.contributor_level ?? getContributorLevel(totalPts), community_points_total: totalPts, created_at: p.created_at, bio: p.bio, answers: ans.count ?? 0, builds: rigs.count ?? 0, reports: bugs.count ?? 0, prices: prices.count ?? 0, campsites: camps.count ?? 0, experiences: exp.count ?? 0, recentActivity });
      setLoading(false);
      } catch { setNotFound(true); setLoading(false); }
    };
    load();
  }, [username]);

  const handleCopyLink = () => {
    navigator.clipboard.writeText(window.location.href).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2500); }).catch(() => {});
  };

  const tierMeta = data ? SENTINEL_TIERS.find((t) => t.key === data.contributor_level) ?? SENTINEL_TIERS[SENTINEL_TIERS.length - 1] : null;
  const memberSince = data ? new Date(data.created_at).toLocaleDateString("en-AU", { month: "long", year: "numeric" }) : "";
  const totalContributions = data ? data.answers + data.builds + data.reports + data.prices + data.campsites + data.experiences : 0;
  const estimatedImpact = data ? data.answers * 40 + data.builds * 200 + data.reports * 2400 : 0;

  // Tier progress
  const nextTier = data && tierMeta ? SENTINEL_TIERS.find((t) => t.minPts > data.community_points_total) : null;
  const ptsToNext = data && nextTier ? nextTier.minPts - data.community_points_total : 0;
  const progressPct = data && nextTier ? Math.min(100, Math.round((data.community_points_total / nextTier.minPts) * 100)) : 100;

  // LinkedIn export
  const handleCopyLinkedIn = useCallback(() => {
    if (!data || !tierMeta) return;
    const summary = generateLinkedInSummary(data, tierMeta);
    navigator.clipboard.writeText(summary).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }).catch(() => {});
  }, [data, tierMeta]);

  if (loading) {
    return (
      <PageShell seoTitle="Contributor Profile" seoDescription="Loading contributor profile...">
        <div className="flex items-center justify-center min-h-[60vh]"><div className="w-8 h-8 border-2 rounded-full animate-spin" style={{ borderColor: `${accent}20`, borderTopColor: accent }} /></div>
      </PageShell>
    );
  }

  if (notFound || !data || !tierMeta) {
    return (
      <PageShell seoTitle="Contributor Not Found" seoDescription="This contributor profile doesn't exist or hasn't been made public.">
        <div className="flex flex-col items-center justify-center min-h-[60vh] text-center px-6">
          <div className="w-16 h-16 flex items-center justify-center rounded-2xl mb-4" style={{ background: "var(--color-surface-muted)" }}><i className="ri-user-search-line text-2xl" style={{ color: textFaint }} /></div>
          <h1 className="text-xl font-black mb-2" style={{ color: text }}>Contributor not found</h1>
          <p className="text-sm mb-3 max-w-md" style={{ color: textMuted }}>This contributor profile does not exist, has not been made public, or the username may have been mistyped. Contributor profiles are available for community members who have earned contribution points through answering questions, sharing builds, or reporting issues.</p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link to="/contribute" className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap" style={{ background: accent }}><i className="ri-heart-3-line" />Learn about contributing</Link>
            <Link to="/community-hub?tab=qa" className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold cursor-pointer whitespace-nowrap" style={{ border: `1px solid ${border}`, color: textMuted }}><i className="ri-question-answer-line" />Ask the community</Link>
          </div>
        </div>
      </PageShell>
    );
  }

  return (
    <PageShell
      seoTitle={`${data.display_name} — Verified ${tierMeta.label} Contributor | DIY Off-Grid Advisor`}
      seoDescription={`${data.display_name} is a verified ${tierMeta.label}-tier contributor on DIY Off-Grid Advisor with ${data.community_points_total.toLocaleString()} contribution points. ${data.answers} answers, ${data.builds} builds shared, ${data.reports} issues reported.`}
      keywords={`${data.display_name}, off-grid contributor, ${tierMeta.label}, DIY off-grid advisor`}
      hero={
        <div className="relative overflow-hidden">
          <div style={{ background: `linear-gradient(135deg, color-mix(in srgb, var(--color-success) 50%, #000) 0%, var(--color-success) 60%, color-mix(in srgb, var(--color-success) 80%, transparent) 100%)` }}>
            <div className="max-w-4xl mx-auto px-6 py-14">
              <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6">
                <div className="relative flex-shrink-0">
                  <div className="w-24 h-24 rounded-3xl overflow-hidden flex items-center justify-center" style={{ background: `${tierMeta.color}20`, border: `2px solid ${tierMeta.color}40` }}>
                    {data.avatar_url ? <img src={data.avatar_url} alt={data.display_name} className="w-full h-full object-cover" loading="lazy" /> : <i className="ri-user-3-line text-4xl" style={{ color: tierMeta.color }} />}
                  </div>
                  <div className="absolute -bottom-2 -right-2 w-8 h-8 flex items-center justify-center rounded-xl" style={{ background: tierMeta.color, border: "2px solid color-mix(in srgb, var(--color-success) 50%, #000)" }}>
                    <i className={`${tierMeta.icon} text-sm text-white`} />
                  </div>
                </div>
                <div className="flex-1 text-center sm:text-left">
                  <div className="flex items-center justify-center sm:justify-start gap-2 mb-2 flex-wrap">
                    <span className="text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-full" style={{ background: `${tierMeta.color}20`, color: tierMeta.color, border: `1px solid ${tierMeta.color}30` }}>Verified {tierMeta.label}</span>
                    <span className="text-[10px] text-white/40">Member since {memberSince}</span>
                  </div>
                  <h1 className="text-3xl font-black text-white mb-2">{data.display_name}</h1>
                  {data.bio && <p className="text-sm text-white/60 max-w-lg leading-relaxed mb-4">{data.bio}</p>}
                  <div className="flex items-center justify-center sm:justify-start gap-4 flex-wrap">
                    <div className="text-center"><p className="text-xl font-black text-white">{data.community_points_total.toLocaleString()}</p><p className="text-[10px] text-white/40">contribution pts</p></div>
                    <div className="text-center"><p className="text-xl font-black text-white">{totalContributions}</p><p className="text-[10px] text-white/40">total contributions</p></div>
                    <div className="text-center"><p className="text-xl font-black text-white">{estimatedImpact.toLocaleString()}</p><p className="text-[10px] text-white/40">members helped (est.)</p></div>
                  </div>
                </div>
                <div className="flex flex-col gap-2 flex-shrink-0">
                  <button onClick={handleCopyLink} className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap transition-all"
                    style={{ background: copied ? "rgba(34,197,94,0.2)" : "rgba(255,255,255,0.1)", color: copied ? "var(--color-success)" : "rgba(255,255,255,0.7)", border: `1px solid ${copied ? "rgba(34,197,94,0.3)" : "rgba(255,255,255,0.15)"}` }}>
                    <i className={copied ? "ri-check-line" : "ri-link-m"} />{copied ? "Link copied!" : "Copy profile link"}
                  </button>
                  <button
                    onClick={() => setShowCredential((v) => !v)}
                    className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap transition-all"
                    style={{ background: "rgba(255,255,255,0.08)", color: "rgba(255,255,255,0.6)", border: "1px solid rgba(255,255,255,0.12)" }}
                  >
                    <i className="ri-award-line" />{showCredential ? "Hide credential" : "Shareable credential"}
                  </button>
                  <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold" style={{ background: "rgba(34,197,94,0.15)", color: "var(--color-success)", border: "1px solid rgba(34,197,94,0.25)" }}>
                    <i className="ri-verified-badge-line" />Verified by DIY Off-Grid Advisor
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Credential panel — LinkedIn-ready */}
          {showCredential && (
            <div className="max-w-4xl mx-auto px-6 pb-6">
              <div className="rounded-2xl p-5 mt-4" style={{ background: cardBg, border: `1px solid ${border}` }}>
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: `${tierMeta.color}12` }}>
                      <i className="ri-award-line text-sm" style={{ color: tierMeta.color }} />
                    </div>
                    <div>
                      <p className="text-sm font-bold" style={{ color: text }}>Verified Contributor Credential</p>
                      <p className="text-[10px]" style={{ color: textFaint }}>Copy and paste into LinkedIn, your website, or CV</p>
                    </div>
                  </div>
                  <button
                    onClick={handleCopyLinkedIn}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer whitespace-nowrap"
                    style={{ background: accent, color: "#fff" }}
                  >
                    <i className="ri-linkedin-box-line" />Copy for LinkedIn
                  </button>
                </div>
                <div className="rounded-xl p-4 text-sm leading-relaxed whitespace-pre-wrap" style={{ background: "var(--color-surface-muted)", border: `1px solid ${border}`, color: textMuted }}>
                  {generateLinkedInSummary(data, tierMeta)}
                </div>
              </div>
            </div>
          )}
        </div>
      }
    >
      <div className="max-w-4xl mx-auto px-6 py-12">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* LEFT — contribution breakdown */}
          <div className="lg:col-span-2 flex flex-col gap-5">
            {/* Tier progress */}
            <div className="rounded-2xl overflow-hidden" style={{ background: cardBg, border: `1px solid ${border}` }}>
              <div className="px-5 py-4" style={{ borderBottom: `1px solid ${border}`, background: bg }}>
                <p className="text-sm font-black" style={{ color: text }}>Tier progress</p>
                <p className="text-[10px]" style={{ color: textFaint }}>
                  {nextTier
                    ? `${ptsToNext.toLocaleString()} pts to ${nextTier.label}`
                    : "Maximum tier reached"}
                </p>
              </div>
              <div className="p-4">
                {/* Progress bar */}
                <div className="w-full h-2 rounded-full mb-3" style={{ background: border }}>
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{ width: `${progressPct}%`, background: tierMeta.color }}
                  />
                </div>
                {/* Tier ladder visual */}
                <div className="flex items-center gap-1">
                  {SENTINEL_TIERS.slice().reverse().map((t, i) => {
                    const isReached = data.community_points_total >= t.minPts;
                    const isCurrent = t.key === data.contributor_level;
                    return (
                      <div key={t.key} className="flex-1 flex flex-col items-center gap-1">
                        <div
                          className="w-6 h-6 flex items-center justify-center rounded-full text-[9px]"
                          style={{
                            background: isCurrent ? t.color : isReached ? `${t.color}30` : border,
                            color: isCurrent ? "#fff" : isReached ? t.color : textFaint,
                            border: isCurrent ? `2px solid ${t.color}` : "none",
                          }}
                        >
                          <i className={`${t.icon}`} />
                        </div>
                        <span className="text-[8px] font-bold" style={{ color: isCurrent ? t.color : textFaint }}>{t.label}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Contribution record */}
            <div className="rounded-2xl overflow-hidden" style={{ background: cardBg, border: `1px solid ${border}` }}>
              <div className="px-5 py-4" style={{ borderBottom: `1px solid ${border}`, background: bg }}>
                <p className="text-sm font-black" style={{ color: text }}>Contribution record</p>
                <p className="text-[10px]" style={{ color: textFaint }}>Verified by the platform</p>
              </div>
              <div className="p-4 grid grid-cols-2 sm:grid-cols-3 gap-3">
                {[{ label: "Answers given", value: data.answers, icon: "ri-chat-3-line", color: "var(--color-success)" }, { label: "Builds shared", value: data.builds, icon: "ri-car-line", color: "var(--color-warning)" }, { label: "Issues reported", value: data.reports, icon: "ri-shield-star-line", color: "var(--color-danger)" }, { label: "Prices reported", value: data.prices, icon: "ri-price-tag-3-line", color: "var(--color-info)" }, { label: "Campsites added", value: data.campsites, icon: "ri-tent-line", color: "var(--color-warning-alt)" }, { label: "Experience reports", value: data.experiences, icon: "ri-book-open-line", color: "var(--color-build)" }].map((item) => (
                  <div key={item.label} className="flex flex-col items-center gap-2 p-3 rounded-xl text-center" style={{ background: `${item.color}06`, border: `1px solid ${item.color}15` }}>
                    <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: `${item.color}12` }}><i className={`${item.icon} text-sm`} style={{ color: item.color }} /></div>
                    <span className="text-xl font-black" style={{ color: text }}>{item.value}</span>
                    <span className="text-[9px] font-bold uppercase tracking-wider leading-tight" style={{ color: textFaint }}>{item.label}</span>
                  </div>
                ))}
              </div>
            </div>

            {data.recentActivity.length > 0 && (
              <div className="rounded-2xl overflow-hidden" style={{ background: cardBg, border: `1px solid ${border}` }}>
                <div className="px-5 py-4" style={{ borderBottom: `1px solid ${border}`, background: bg }}><p className="text-sm font-black" style={{ color: text }}>Recent activity</p></div>
                <div className="divide-y" style={{ borderColor: border }}>
                  {data.recentActivity.map((item, i) => (
                    <div key={i} className="flex items-center justify-between px-5 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: `${item.color}12` }}><i className={`${item.icon} text-sm`} style={{ color: item.color }} /></div>
                        <p className="text-sm" style={{ color: text }}>{item.label}</p>
                      </div>
                      <div className="flex items-center gap-3"><span className="text-xs font-black" style={{ color: "var(--color-success)" }}>+{item.pts} pts</span><span className="text-[10px]" style={{ color: textFaint }}>{item.date}</span></div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="rounded-2xl p-5" style={{ background: `${accent}06`, border: `1px solid ${accent}15` }}>
              <div className="flex items-start gap-4">
                <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: `${accent}12` }}><i className="ri-group-line text-lg" style={{ color: accent }} /></div>
                <div>
                  <p className="text-sm font-extrabold mb-1" style={{ color: text }}>Estimated community impact</p>
                  <p className="text-sm leading-relaxed" style={{ color: textMuted }}>
                    {data.display_name}&apos;s {data.answers} answers have been read by an estimated <strong style={{ color: accent }}>{(data.answers * 40).toLocaleString()} members</strong>. Their {data.reports} bug reports fixed issues affecting an estimated <strong style={{ color: accent }}>{(data.reports * 2400).toLocaleString()} users</strong>.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT — tier card + streak + partner rewards */}
          <div className="flex flex-col gap-4">
            <div className="rounded-2xl overflow-hidden" style={{ background: cardBg, border: `1px solid ${border}` }}>
              <div className="px-5 py-5 text-center" style={{ background: `linear-gradient(135deg, ${tierMeta.color}10, ${tierMeta.color}05)`, borderBottom: `1px solid ${border}` }}>
                <div className="w-16 h-16 flex items-center justify-center rounded-2xl mx-auto mb-3" style={{ background: `${tierMeta.color}15`, border: `1px solid ${tierMeta.color}25` }}><i className={`${tierMeta.icon} text-3xl`} style={{ color: tierMeta.color }} /></div>
                <p className="text-lg font-black mb-0.5" style={{ color: text }}>{tierMeta.label}</p>
                <p className="text-xs font-bold" style={{ color: tierMeta.color }}>{data.community_points_total.toLocaleString()} pts</p>
              </div>
              <div className="px-5 py-4">
                <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl mb-3" style={{ background: "rgba(34,197,94,0.06)", border: "1px solid rgba(34,197,94,0.15)" }}>
                  <i className="ri-verified-badge-line text-sm" style={{ color: "var(--color-success)" }} />
                  <div><p className="text-[10px] font-black" style={{ color: "var(--color-success)" }}>Verified Contributor</p><p className="text-[9px]" style={{ color: textFaint }}>DIY Off-Grid Advisor</p></div>
                </div>
                <p className="text-[10px] leading-relaxed" style={{ color: textFaint }}>This profile is publicly verifiable. The contribution record shown here is accurate and maintained by the platform.</p>
              </div>
            </div>

            {/* Contribution streak */}
            <ContributionStreakCard
              onContribute={() => { window.location.href = "/contribute"; }}
            />

            {/* Partner Rewards — Coming Soon */}
            <div className="rounded-2xl overflow-hidden" style={{ background: cardBg, border: `1px solid ${border}` }}>
              <div className="px-5 py-4" style={{ borderBottom: `1px solid ${border}`, background: bg }}>
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: "rgba(232,160,32,0.1)" }}>
                    <i className="ri-gift-line text-sm" style={{ color: "var(--color-warning-alt)" }} />
                  </div>
                  <div>
                    <p className="text-sm font-black" style={{ color: text }}>Partner Rewards</p>
                    <p className="text-[10px]" style={{ color: textFaint }}>Exclusive perks for verified contributors</p>
                  </div>
                </div>
              </div>
              <div className="p-4 flex flex-col gap-3">
                {[
                  { icon: "ri-vip-crown-line", label: "Premium fee waiver", desc: "Sentinel & Guardian tiers get 100% off paid plans", color: "var(--color-warning-alt)", unlocked: data.contributor_level === "sentinel" || data.contributor_level === "guardian" },
                  { icon: "ri-flashlight-line", label: "Early access", desc: "Beta features before anyone else", color: "var(--color-success)", unlocked: data.contributor_level === "sentinel" || data.contributor_level === "guardian" || data.contributor_level === "sleuth" },
                  { icon: "ri-shopping-bag-line", label: "Gear discounts", desc: "Partner brand discounts coming Q3 2025", color: "var(--color-warning)", unlocked: false, comingSoon: true },
                  { icon: "ri-customer-service-2-line", label: "Priority support", desc: "Direct line to the team", color: "var(--color-build)", unlocked: data.contributor_level === "sentinel" || data.contributor_level === "guardian" },
                ].map((reward) => (
                  <div key={reward.label} className="flex items-start gap-3 p-3 rounded-xl" style={{ background: reward.unlocked ? `${reward.color}06` : bg, border: `1px solid ${reward.unlocked ? `${reward.color}15` : border}`, opacity: reward.comingSoon ? 0.6 : 1 }}>
                    <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: reward.unlocked ? `${reward.color}12` : "var(--color-surface-muted)" }}>
                      <i className={`${reward.icon} text-sm`} style={{ color: reward.unlocked ? reward.color : textFaint }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="text-xs font-bold" style={{ color: reward.unlocked ? text : textMuted }}>{reward.label}</p>
                        {reward.comingSoon && (
                          <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: border, color: textFaint }}>Soon</span>
                        )}
                        {reward.unlocked && (
                          <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "rgba(34,197,94,0.1)", color: "var(--color-success)" }}>Unlocked</span>
                        )}
                      </div>
                      <p className="text-[10px]" style={{ color: textFaint }}>{reward.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl p-4" style={{ background: cardBg, border: `1px solid ${border}` }}>
              <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: textFaint }}>Tier ladder</p>
              <div className="flex flex-col gap-1.5">
                {SENTINEL_TIERS.slice().reverse().map((tier) => {
                  const isReached = data.community_points_total >= tier.minPts;
                  const isCurrent = tier.key === data.contributor_level;
                  return (
                    <div key={tier.key} className="flex items-center gap-2.5 px-3 py-2 rounded-xl" style={{ background: isCurrent ? `${tier.color}10` : "transparent", border: `1px solid ${isCurrent ? tier.color : "transparent"}`, opacity: isReached ? 1 : 0.4 }}>
                      <i className={`${tier.icon} text-sm`} style={{ color: tier.color }} />
                      <span className="text-xs font-bold flex-1" style={{ color: isCurrent ? tier.color : textMuted }}>{tier.label}</span>
                      <span className="text-[9px]" style={{ color: textFaint }}>{tier.minPts.toLocaleString()}+</span>
                      {isCurrent && <i className="ri-check-line text-xs" style={{ color: tier.color }} />}
                    </div>
                  );
                })}
              </div>
            </div>

            <Link to="/contribute" className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap" style={{ background: accent }}>
              <i className="ri-heart-3-line" />Become a contributor
            </Link>
          </div>
        </div>
      </div>
    </PageShell>
  );
}