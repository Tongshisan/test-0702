import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import { getContributorLevel } from "@/lib/communityPoints";
import PageShell from "@/components/feature/PageShell";
import { ContentHero } from "@/components/feature/HeroShell";
import { ContributionStreakCard } from "@/components/feature/ContributionStreakBadge";

const bg = "color-mix(in srgb, var(--color-surface-muted) 50%, transparent)";
const cardBg = "var(--color-card)";
const border = "var(--color-surface-border)";
const text = "var(--color-ink)";
const textMuted = "var(--color-ink-muted)";
const textFaint = "var(--color-ink-faint)";
const accent = "var(--color-success)";

const CONTRIBUTION_TYPES = [
  { id: "qa", icon: "ri-question-answer-line", color: "var(--color-success)", title: "Answer Questions", subtitle: "Community Q&A", description: "Every answer you give helps not just the person who asked — it helps every member who searches for the same thing in the future.", impact: "Each answer reaches ~40 members on average", points: "12 pts per answer", cta: "Go to Q&A", route: "/community-hub?tab=qa", effort: "Low" },
  { id: "builds", icon: "ri-car-line", color: "var(--color-warning)", title: "Share Your Rig", subtitle: "Community Rigs", description: "Your rig is someone else's inspiration. Sharing your rig — specs, photos, lessons learned — gives new members a real-world reference.", impact: "Shared rigs get 200+ views on average", points: "8 pts per rig shared", cta: "Share Your Rig", route: "/community-hub?tab=builds", effort: "Medium" },
  { id: "sentinel", icon: "ri-shield-star-line", color: "var(--color-danger)", title: "Report Issues", subtitle: "Sentinel Program", description: "Spotted a wrong spec, a broken calculator, or a security issue? Your report directly improves the accuracy and safety of the platform.", impact: "Verified reports fix issues for thousands of users", points: "20–50 pts per verified report", cta: "Report an Issue", route: "/report-issue", effort: "Low" },
  { id: "campsites", icon: "ri-tent-line", color: "var(--color-warning-alt)", title: "Submit Campsite Intel", subtitle: "Campsite Finder", description: "Been somewhere great? Submit the campsite, add solar scores, legal status, and photos. Your intel helps other travellers.", impact: "Each campsite submission helps 50+ travellers", points: "15 pts per verified submission", cta: "Add a Campsite", route: "/campsites", effort: "Low" },
  { id: "prices", icon: "ri-price-tag-3-line", color: "var(--color-info)", title: "Report Prices", subtitle: "Price Tracker", description: "Bought something recently? Report the price. Community-sourced pricing data helps everyone buy at the right time.", impact: "Price data is used by 1,200+ members monthly", points: "5 pts per confirmed price", cta: "Report a Price", route: "/price-tracker", effort: "Very Low" },
  { id: "experience", icon: "ri-book-open-line", color: "var(--color-build)", title: "Share Experience Reports", subtitle: "Community Hub", description: "How did a product actually perform in the real world? Experience reports are the most trusted content on the platform.", impact: "Experience reports are read 3× more than specs", points: "15 pts per approved report", cta: "Write a Report", route: "/community-hub?tab=feed", effort: "Medium" },
  { id: "roadmap", icon: "ri-map-pin-time-line", color: "var(--color-accent)", title: "Vote on the Roadmap", subtitle: "Platform Direction", description: "You decide what gets built next. Vote on features, suggest new tools, and shape the direction of the platform.", impact: "Your votes directly influence the build queue", points: "2 pts per vote", cta: "View Roadmap", route: "/roadmap", effort: "Very Low" },
  { id: "spec", icon: "ri-database-2-line", color: "var(--color-connect)", title: "Verify Product Specs", subtitle: "Spec Review", description: "Product specs get outdated. If you own a product and can verify its real-world specs, your verification improves the accuracy of every calculator.", impact: "Spec corrections improve 5+ calculators at once", points: "30 pts per verified correction", cta: "Review Specs", route: "/report-issue", effort: "Medium" },
];

const TIERS = [
  { name: "Scout", pts: "0+", icon: "ri-seedling-line", color: "var(--color-success)", description: "Every member starts here. You can ask questions, share builds, and report issues.", unlocks: ["Community Q&A access", "Build sharing", "Issue reporting", "Price reporting"] },
  { name: "Spotter", pts: "100+", icon: "ri-eye-line", color: "var(--color-build)", description: "You've made your first contributions. The community is starting to recognise your name.", unlocks: ["Spotter badge on profile", "Spec correction submissions", "Fact check challenges", "Priority support queue"] },
  { name: "Sleuth", pts: "500+", icon: "ri-search-eye-line", color: "var(--color-warning)", description: "You're a trusted contributor. Your reports carry more weight in the review queue.", unlocks: ["Sleuth badge on profile", "Peer review access", "Early feature previews", "Changelog credits"] },
  { name: "Guardian", pts: "1,000+", icon: "ri-shield-user-line", color: "var(--color-warning-alt)", description: "You help maintain the quality of the platform. You can approve low-risk corrections.", unlocks: ["Guardian badge on profile", "Approve low-risk spec corrections", "Community moderation tools", "Monthly Guardian digest"] },
  { name: "Sentinel", pts: "2,500+", icon: "ri-star-line", color: "var(--color-danger)", description: "The highest tier. You're part of the advisory group that shapes the platform's future.", unlocks: ["Sentinel badge on profile", "Advisory board access", "Direct input on roadmap", "Profile highlight in Hall of Fame"] },
];

interface PlatformStats { totalContributors: number; questionsAnswered: number; buildsShared: number; issuesFixed: number; }

function usePlatformStats(): PlatformStats {
  const [stats, setStats] = useState<PlatformStats>({ totalContributors: 0, questionsAnswered: 0, buildsShared: 0, issuesFixed: 0 });
  useEffect(() => {
    Promise.all([
      supabase.from("community_answers").select("id", { count: "exact", head: true }),
      supabase.from("community_rigs").select("id", { count: "exact", head: true }),
      supabase.from("bug_reports").select("id", { count: "exact", head: true }).eq("status", "resolved"),
      supabase.from("profiles").select("id", { count: "exact", head: true }),
    ]).then(([answers, rigs, bugs, profiles]) => {
      setStats({ totalContributors: profiles.count ?? 0, questionsAnswered: answers.count ?? 0, buildsShared: rigs.count ?? 0, issuesFixed: bugs.count ?? 0 });
    });
  }, []);
  return stats;
}

interface MyStats { points: number; level: string; answers: number; builds: number; reports: number; prices: number; }

function useMyStats(userId: string | undefined): MyStats | null {
  const [stats, setStats] = useState<MyStats | null>(null);
  useEffect(() => {
    if (!userId) return;
    Promise.all([
      supabase.from("profiles").select("community_points_total, contributor_level").eq("id", userId).maybeSingle(),
      supabase.from("community_answers").select("id", { count: "exact", head: true }).eq("user_id", userId),
      supabase.from("community_rigs").select("id", { count: "exact", head: true }).eq("user_id", userId),
      supabase.from("bug_reports").select("id", { count: "exact", head: true }).eq("reported_by", userId),
      supabase.from("component_prices").select("id", { count: "exact", head: true }).eq("user_id", userId),
    ]).then(([prof, ans, rigs, bugs, prices]) => {
      const p = prof.data as { community_points_total?: number; contributor_level?: string } | null;
      const pts = p?.community_points_total ?? 0;
      setStats({ points: pts, level: p?.contributor_level ?? getContributorLevel(pts), answers: ans.count ?? 0, builds: rigs.count ?? 0, reports: bugs.count ?? 0, prices: prices.count ?? 0 });
    });
  }, [userId]);
  return stats;
}

function EffortBadge({ effort }: { effort: string }) {
  const colors: Record<string, { bg: string; text: string }> = {
    "Very Low": { bg: `${accent}10`, text: accent }, "Low": { bg: `${accent}10`, text: accent },
    "Medium": { bg: `${accent}10`, text: accent }, "High": { bg: `${accent}10`, text: accent },
  };
  const c = colors[effort] ?? colors["Low"];
  return <span className="text-[9px] font-black px-2 py-0.5 rounded-full" style={{ background: c.bg, color: c.text }}>{effort} effort</span>;
}

export default function ContributePage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const platformStats = usePlatformStats();
  const myStats = useMyStats(user?.id);
  const [activeTier, setActiveTier] = useState<string | null>(null);

  const currentTierIndex = myStats ? TIERS.findIndex((t) => t.name.toLowerCase() === myStats.level.toLowerCase()) : -1;
  const nextTier = currentTierIndex >= 0 && currentTierIndex < TIERS.length - 1 ? TIERS[currentTierIndex + 1] : null;

  return (
    <PageShell
      seoTitle="Contribute — DIY Off-Grid Advisor"
      seoDescription="For the community, by the community. Learn how your contributions shape the platform and help every off-grid builder who comes after you."
      keywords="contribute, community, sentinel, off-grid, platform"
      hero={
        <ContentHero
          breadcrumbs={[{ label: "Home", to: "/" }, { label: "Contribute" }]}
          title="This Platform Is Only As Good As the People In It"
          subtitle="Every answer you give, every build you share, every issue you report — it makes this platform more accurate, more useful, and more powerful for every builder who comes after you."
          badge={{ label: "For the Community", color: accent, icon: "ri-group-line" }}
        />
      }
    >
      {/* ── Platform stats (logged in) ── */}
      {user && (
        <div className="py-6 border-b" style={{ background: cardBg, borderColor: border }}>
          <div className="max-w-5xl mx-auto px-6">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
              {[{ value: platformStats.questionsAnswered.toLocaleString(), label: "Questions answered" }, { value: platformStats.buildsShared.toLocaleString(), label: "Builds shared" }, { value: platformStats.issuesFixed.toLocaleString(), label: "Issues fixed" }, { value: platformStats.totalContributors.toLocaleString(), label: "Contributors" }].map((s) => (
                <div key={s.label} className="text-center"><p className="text-2xl font-black" style={{ color: text }}>{s.value}</p><p className="text-xs" style={{ color: textMuted }}>{s.label}</p></div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ── My contribution status (logged in) ── */}
      {user && myStats && (
        <div className="py-6 border-b" style={{ background: cardBg, borderColor: border }}>
          <div className="max-w-5xl mx-auto px-6">
            <div className="flex items-center gap-4 flex-wrap">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 flex items-center justify-center rounded-xl" style={{ background: `${accent}12`, border: `1px solid ${accent}20` }}><i className="ri-award-line text-lg" style={{ color: accent }} /></div>
                <div><p className="text-sm font-black" style={{ color: text }}>You&apos;re a <span style={{ color: accent }}>{myStats.level}</span></p><p className="text-xs" style={{ color: textMuted }}>{myStats.points.toLocaleString()} contribution points</p></div>
              </div>
              <div className="flex items-center gap-4 flex-wrap ml-auto">
                {[{ label: "Answers", value: myStats.answers, icon: "ri-chat-3-line", color: "var(--color-success)" }, { label: "Builds", value: myStats.builds, icon: "ri-car-line", color: "var(--color-warning)" }, { label: "Reports", value: myStats.reports, icon: "ri-shield-star-line", color: "var(--color-danger)" }, { label: "Prices", value: myStats.prices, icon: "ri-price-tag-3-line", color: "var(--color-info)" }].map((s) => (
                  <div key={s.label} className="flex items-center gap-1.5">
                    <div className="w-6 h-6 flex items-center justify-center rounded-lg" style={{ background: `${s.color}12` }}><i className={`${s.icon} text-xs`} style={{ color: s.color }} /></div>
                    <div><p className="text-sm font-black" style={{ color: text }}>{s.value}</p><p className="text-[9px]" style={{ color: textFaint }}>{s.label}</p></div>
                  </div>
                ))}
              </div>
              {nextTier && (
                <div className="flex items-center gap-2 px-3 py-2 rounded-xl" style={{ background: `${nextTier.color}08`, border: `1px solid ${nextTier.color}20` }}>
                  <i className={`${nextTier.icon} text-sm`} style={{ color: nextTier.color }} />
                  <div><p className="text-[10px] font-black" style={{ color: nextTier.color }}>Next: {nextTier.name}</p><p className="text-[9px]" style={{ color: textFaint }}>{nextTier.pts} pts needed</p></div>
                </div>
              )}
              <Link to="/profile?tab=reputation" className="flex items-center gap-1.5 text-xs font-bold cursor-pointer whitespace-nowrap" style={{ color: accent }}>View my full record <i className="ri-arrow-right-line text-xs" /></Link>
            </div>
          </div>
        </div>
      )}

      {/* ── Contribution streak (logged in) ── */}
      {user && (
        <div className="py-6 border-b" style={{ background: cardBg, borderColor: border }}>
          <div className="max-w-5xl mx-auto px-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
              <ContributionStreakCard onContribute={() => navigate("/community-hub?tab=qa")} />
              <div className="rounded-2xl p-5" style={{ background: `${accent}06`, border: `1px solid ${accent}15` }}>
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-9 h-9 flex items-center justify-center rounded-xl" style={{ background: `${accent}12` }}><i className="ri-fire-line text-base" style={{ color: accent }} /></div>
                  <div><p className="text-sm font-bold" style={{ color: text }}>Why streaks matter</p><p className="text-[10px]" style={{ color: textFaint }}>Consistency beats intensity</p></div>
                </div>
                <p className="text-sm leading-relaxed mb-3" style={{ color: textMuted }}>Contributors who check in daily for 7+ days answer <strong style={{ color: accent }}>3× more questions</strong> than those who contribute in bursts.</p>
                <div className="flex flex-col gap-1.5">
                  {[{ days: "3 days", reward: "Streak badge on profile" }, { days: "7 days", reward: "\"On Fire\" status in community" }, { days: "30 days", reward: "Bonus 50 pts + Sleuth fast-track" }].map((item) => (
                    <div key={item.days} className="flex items-center justify-between px-3 py-2 rounded-xl" style={{ background: cardBg, border: `1px solid ${border}` }}>
                      <span className="text-xs font-bold" style={{ color: accent }}>{item.days}</span>
                      <span className="text-[10px]" style={{ color: textFaint }}>{item.reward}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── CONTRIBUTION TYPES ── */}
      <div className="max-w-5xl mx-auto px-6 py-16">
        <div className="text-center mb-12">
          <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: textFaint }}>8 ways to contribute</p>
          <h2 className="text-3xl font-black mb-4" style={{ color: text }}>Every contribution counts</h2>
          <p className="text-base max-w-xl mx-auto" style={{ color: textMuted }}>You don&apos;t have to do everything. Pick the one that fits how you use the platform.</p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          {CONTRIBUTION_TYPES.map((ct) => (
            <div key={ct.id} className="rounded-2xl p-6 transition-all" style={{ background: cardBg, border: `1px solid ${border}` }}>
              <div className="flex items-start justify-between mb-4">
                <div className="w-12 h-12 flex items-center justify-center rounded-2xl" style={{ background: `${ct.color}12`, border: `1px solid ${ct.color}20` }}><i className={`${ct.icon} text-xl`} style={{ color: ct.color }} /></div>
                <div className="flex items-center gap-2"><EffortBadge effort={ct.effort} /><span className="text-[10px] font-black px-2 py-0.5 rounded-full" style={{ background: `${ct.color}12`, color: ct.color, border: `1px solid ${ct.color}20` }}>{ct.points}</span></div>
              </div>
              <h3 className="text-base font-extrabold mb-0.5" style={{ color: text }}>{ct.title}</h3>
              <p className="text-[11px] font-semibold mb-3" style={{ color: ct.color }}>{ct.subtitle}</p>
              <p className="text-sm leading-relaxed mb-4" style={{ color: textMuted }}>{ct.description}</p>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5"><i className="ri-group-line text-xs" style={{ color: textFaint }} /><p className="text-[10px]" style={{ color: textFaint }}>{ct.impact}</p></div>
                <button onClick={() => navigate(ct.route)} className="flex items-center gap-1.5 text-xs font-bold cursor-pointer whitespace-nowrap transition-opacity hover:opacity-70" style={{ color: ct.color }}>{ct.cta} <i className="ri-arrow-right-line text-xs" /></button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ── SENTINEL LADDER ── */}
      <div className="py-16 border-t border-b" style={{ background: cardBg, borderColor: border }}>
        <div className="max-w-5xl mx-auto px-6">
          <div className="text-center mb-12">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full mb-4" style={{ background: `${accent}08`, border: `1px solid ${accent}15` }}>
              <i className="ri-shield-star-line text-xs" style={{ color: accent }} />
              <span className="text-[10px] font-black uppercase tracking-widest" style={{ color: accent }}>The Sentinel Program</span>
            </div>
            <h2 className="text-3xl font-black mb-4" style={{ color: text }}>Earn your place in the community</h2>
            <p className="text-base max-w-xl mx-auto" style={{ color: textMuted }}>Contribution points accumulate across everything you do. As you climb the ladder, you unlock more ways to shape the platform.</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-4">
            {TIERS.map((tier, i) => {
              const isActive = activeTier === tier.name;
              const isCurrentTier = myStats && myStats.level.toLowerCase() === tier.name.toLowerCase();
              return (
                <button key={tier.name} onClick={() => setActiveTier(isActive ? null : tier.name)} className="text-left rounded-2xl p-4 transition-all cursor-pointer"
                  style={{ background: isActive ? `${tier.color}08` : bg, border: `1px solid ${isActive ? tier.color : border}`, outline: isCurrentTier ? `2px solid ${tier.color}` : "none", outlineOffset: "2px" }}>
                  <div className="w-10 h-10 flex items-center justify-center rounded-xl mb-3" style={{ background: `${tier.color}15` }}><i className={`${tier.icon} text-lg`} style={{ color: tier.color }} /></div>
                  <p className="text-sm font-extrabold mb-0.5" style={{ color: text }}>{tier.name}</p>
                  <p className="text-[10px] font-bold mb-2" style={{ color: tier.color }}>{tier.pts} pts</p>
                  {isCurrentTier && <span className="text-[8px] font-black px-1.5 py-0.5 rounded-full" style={{ background: `${tier.color}15`, color: tier.color }}>YOUR TIER</span>}
                  {i < TIERS.length - 1 && !isCurrentTier && <p className="text-[10px]" style={{ color: textFaint }}>Tap to see unlocks</p>}
                </button>
              );
            })}
          </div>
          {activeTier && (() => {
            const tier = TIERS.find((t) => t.name === activeTier)!;
            return (
              <div className="mt-6 rounded-2xl p-6" style={{ background: `${tier.color}06`, border: `1px solid ${tier.color}20` }}>
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 flex items-center justify-center rounded-2xl flex-shrink-0" style={{ background: `${tier.color}15` }}><i className={`${tier.icon} text-xl`} style={{ color: tier.color }} /></div>
                  <div className="flex-1">
                    <h3 className="text-base font-extrabold mb-1" style={{ color: text }}>{tier.name} — {tier.pts} points</h3>
                    <p className="text-sm mb-4" style={{ color: textMuted }}>{tier.description}</p>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {tier.unlocks.map((unlock) => (
                        <div key={unlock} className="flex items-center gap-2 rounded-xl px-3 py-2" style={{ background: cardBg, border: `1px solid ${border}` }}>
                          <i className="ri-check-line text-xs" style={{ color: tier.color }} /><span className="text-[11px] font-semibold" style={{ color: text }}>{unlock}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}
          <div className="flex items-center justify-between mt-8 flex-wrap gap-3">
            <p className="text-sm" style={{ color: textMuted }}>Contributing earns reputation, badges, and community standing. It does <strong>not</strong> unlock premium features. Want advanced features? <Link to="/pricing" style={{ color: accent }} className="font-bold">Subscribe at Pricing</Link>.</p>
            <Link to="/security/hall-of-fame" className="flex items-center gap-1.5 text-sm font-bold cursor-pointer whitespace-nowrap" style={{ color: accent }}><i className="ri-trophy-line text-sm" />View Hall of Fame</Link>
          </div>
        </div>
      </div>

      {/* ── Bottom CTA ── */}
      <div className="py-16 border-t" style={{ background: `linear-gradient(135deg, color-mix(in srgb, var(--color-success) 50%, #000) 0%, var(--color-success) 100%)`, borderColor: border }}>
        <div className="max-w-3xl mx-auto px-6 text-center">
          <h2 className="text-3xl font-black text-white mb-4">Start with one thing</h2>
          <p className="text-base text-white/70 mb-8 max-w-xl mx-auto">You don&apos;t need to do everything. Answer one question. Share your rig. Report one issue. That&apos;s enough to start.</p>
          <div className="flex items-center justify-center gap-3 flex-wrap">
            <Link to="/community-hub?tab=qa" className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap" style={{ background: "rgba(255,255,255,0.15)", border: "1px solid rgba(255,255,255,0.2)" }}><i className="ri-question-answer-line" />Answer a question</Link>
            <Link to="/report-issue" className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap" style={{ background: "rgba(255,255,255,0.15)", border: "1px solid rgba(255,255,255,0.2)" }}><i className="ri-shield-star-line" />Report an issue</Link>
            <Link to="/price-tracker" className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap" style={{ background: "rgba(255,255,255,0.15)", border: "1px solid rgba(255,255,255,0.2)" }}><i className="ri-price-tag-3-line" />Report a price</Link>
          </div>
        </div>
      </div>
    </PageShell>
  );
}