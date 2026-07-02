import { useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import { usePalette } from "@/hooks/usePalette";
import PageShell from "@/components/feature/PageShell";

/* ─── Types ─────────────────────────────────────────────── */

type Audience = "vanlife" | "solar" | "overlanding" | "diy_outdoor" | "all";
type Platform = "meta" | "google" | "tiktok";
type Objective = "conversions" | "traffic" | "awareness";

interface AudienceOption {
  id: Audience;
  label: string;
  icon: string;
  description: string;
}

const AUDIENCES: AudienceOption[] = [
  { id: "vanlife", label: "Van Lifers", icon: "🚐", description: "Van builders, road trippers, van dwellers" },
  { id: "solar", label: "Solar Enthusiasts", icon: "☀️", description: "Off-grid solar, DIY installers, renewable energy fans" },
  { id: "overlanding", label: "Overlanders", icon: "🏕️", description: "4WD touring, remote camping, expedition travellers" },
  { id: "diy_outdoor", label: "DIY Outdoor", icon: "🔧", description: "Builders, makers, tinkerers, handypersons" },
  { id: "all", label: "All Audiences", icon: "🌐", description: "Broad reach across all interest groups" },
];

const PLATFORMS: { id: Platform; label: string; icon: string }[] = [
  { id: "meta", label: "Meta", icon: "ri-facebook-circle-line" },
  { id: "google", label: "Google", icon: "ri-google-line" },
  { id: "tiktok", label: "TikTok", icon: "ri-tiktok-line" },
];

const OBJECTIVES: { id: Objective; label: string; description: string }[] = [
  { id: "conversions", label: "Paid sign-ups", description: "Optimise for Builder / Traveller / Vanlifer subscriptions" },
  { id: "traffic", label: "Site traffic", description: "Drive visits to calculators, guides and tools" },
  { id: "awareness", label: "Brand awareness", description: "Maximise reach and recall in the off-grid community" },
];

const BUDGET_PRESETS = [15, 25, 50, 100];

interface PlatformResult {
  platform: Platform;
  status: "created" | "skipped" | "error";
  message?: string;
  campaignId?: string;
}

interface AdCopy {
  headline: string;
  primary_text: string;
  cta: string;
}

interface PlatformPreview {
  ad_copy: AdCopy;
}

interface PreviewResults {
  results?: Record<Platform, PlatformPreview>;
}

/* ─── Helper Components ─────────────────────────────────── */

function SectionTitle({ children, accent }: { children: React.ReactNode; accent: string }) {
  return (
    <h3 className="text-xs font-black uppercase tracking-widest mb-3" style={{ color: accent }}>
      {children}
    </h3>
  );
}

/* ─── Main Page ───────────────────────────────────────────── */

export default function AdLauncherPage() {
  const { user, profile, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const palette = usePalette();

  const accent = palette.learn;
  const bg = "var(--color-surface)";
  const border = "var(--color-border)";
  const text = "var(--color-ink)";
  const textMuted = "var(--color-ink-muted)";
  const textFaint = "var(--color-ink-faint)";
  const cardBg = "var(--color-card)";

  /* form state */
  const [audience, setAudience] = useState<Audience>("vanlife");
  const [selectedPlatforms, setSelectedPlatforms] = useState<Set<Platform>>(new Set(["meta"]));
  const [objective, setObjective] = useState<Objective>("conversions");
  const [dailyBudget, setDailyBudget] = useState<number>(25);
  const [customBudget, setCustomBudget] = useState<string>("");
  const [campaignName, setCampaignName] = useState<string>("");

  /* operation state */
  const [previewing, setPreviewing] = useState(false);
  const [launching, setLaunching] = useState(false);
  const [previewResults, setPreviewResults] = useState<PreviewResults["results"] | null>(null);
  const [launchResults, setLaunchResults] = useState<PlatformResult[] | null>(null);
  const [launchError, setLaunchError] = useState<string | null>(null);

  const activeBudget = customBudget ? parseFloat(customBudget) : dailyBudget;

  const togglePlatform = (p: Platform) => {
    setSelectedPlatforms((prev) => {
      const next = new Set(prev);
      if (next.has(p)) next.delete(p);
      else next.add(p);
      return next;
    });
  };

  const buildLaunchPayload = () => ({
    audience,
    platforms: Array.from(selectedPlatforms),
    objective,
    daily_budget_aud: activeBudget,
    destination_url: "https://diyoffgridadvisor.com",
    campaign_name: campaignName.trim() || undefined,
    preview_only: false,
  });

  const buildPreviewPayload = () => ({
    audience,
    platforms: Array.from(selectedPlatforms),
    objective,
    preview_only: true,
  });

  const handlePreview = useCallback(async () => {
    if (selectedPlatforms.size === 0) return;
    setPreviewing(true);
    setPreviewResults(null);
    setLaunchError(null);
    try {
      const { data, error } = await supabase.functions.invoke("ad-campaign-launcher", {
        body: buildPreviewPayload(),
      });
      if (error) throw error;
      setPreviewResults(data?.results ?? null);
    } catch (err) {
      console.error("Preview failed:", err);
      setLaunchError(err instanceof Error ? err.message : "Preview request failed");
    } finally {
      setPreviewing(false);
    }
  }, [audience, selectedPlatforms, objective]);

  const handleLaunch = useCallback(async () => {
    if (selectedPlatforms.size === 0) return;
    setLaunching(true);
    setLaunchResults(null);
    setLaunchError(null);
    setPreviewResults(null);
    try {
      const { data, error } = await supabase.functions.invoke("ad-campaign-launcher", {
        body: buildLaunchPayload(),
      });
      if (error) throw error;
      setLaunchResults(data?.results ?? []);
    } catch (err) {
      console.error("Launch failed:", err);
      setLaunchError(err instanceof Error ? err.message : "Launch request failed");
    } finally {
      setLaunching(false);
    }
  }, [audience, selectedPlatforms, objective, activeBudget, campaignName]);

  /* auth guard */
  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: bg }}>
        <div className="w-6 h-6 border-2 rounded-full animate-spin" style={{ border: `${accent}30`, borderTopColor: accent }} />
      </div>
    );
  }
  if (!user || profile?.role !== "admin") {
    navigate("/", { replace: true });
    return null;
  }

  return (
    <PageShell seoTitle="Ad Launcher | Admin" seoDescription="Internal ad campaign launcher for Meta, Google and TikTok.">
      <div className="min-h-screen" style={{ background: bg }}>
        {/* Header */}
        <div style={{ borderBottom: `1px solid ${border}` }}>
          <div className="max-w-4xl mx-auto px-6 py-8">
            <div className="flex items-start justify-between gap-4 flex-wrap">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-8 h-8 flex items-center justify-center rounded-xl" style={{ backgroundColor: `${accent}15`, border: `1px solid ${accent}25` }}>
                    <i className="ri-megaphone-line text-sm" style={{ color: accent }} />
                  </div>
                  <span className="text-[10px] font-black uppercase tracking-widest" style={{ color: `${accent}90` }}>Admin Tool</span>
                </div>
                <h1 className="text-2xl font-black mb-1" style={{ color: text }}>Ad Campaign Launcher</h1>
                <p className="text-sm" style={{ color: textMuted }}>Create and launch paid campaigns across Meta, Google and TikTok.</p>
              </div>
              <button
                onClick={() => navigate("/admin")}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                style={{ border: `1px solid ${border}`, color: textMuted, background: cardBg }}
              >
                <i className="ri-arrow-left-line text-xs" />
                Back to Admin
              </button>
            </div>
          </div>
        </div>

        {/* Main form */}
        <div className="max-w-4xl mx-auto px-6 py-8">
          <div className="flex flex-col gap-8">

            {/* Audience */}
            <div>
              <SectionTitle accent={accent}>Target Audience</SectionTitle>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {AUDIENCES.map((a) => {
                  const active = audience === a.id;
                  return (
                    <button
                      key={a.id}
                      onClick={() => setAudience(a.id)}
                      className="flex items-start gap-3 p-4 rounded-xl border text-left transition-all cursor-pointer"
                      style={active
                        ? { backgroundColor: `${accent}08`, border: `${accent}35`, color: text }
                        : { backgroundColor: cardBg, border: border, color: text }
                      }
                    >
                      <span className="text-xl flex-shrink-0">{a.icon}</span>
                      <div className="min-w-0">
                        <p className="text-sm font-bold mb-0.5">{a.label}</p>
                        <p className="text-xs" style={{ color: textMuted }}>{a.description}</p>
                      </div>
                      <div className="ml-auto flex-shrink-0">
                        <div
                          className="w-5 h-5 flex items-center justify-center rounded-full border-2 transition-all"
                          style={active
                            ? { backgroundColor: accent, border: accent }
                            : { border: "var(--color-border)", backgroundColor: "transparent" }
                          }
                        >
                          {active && <i className="ri-check-line text-white text-[10px]" />}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Platforms */}
            <div>
              <SectionTitle accent={accent}>Platforms</SectionTitle>
              <div className="flex flex-wrap gap-2">
                {PLATFORMS.map((p) => {
                  const active = selectedPlatforms.has(p.id);
                  return (
                    <button
                      key={p.id}
                      onClick={() => togglePlatform(p.id)}
                      className="flex items-center gap-2 px-4 py-2.5 rounded-xl border text-sm font-semibold transition-all cursor-pointer whitespace-nowrap"
                      style={active
                        ? { backgroundColor: `${accent}10`, border: `${accent}30`, color: accent }
                        : { backgroundColor: cardBg, border: border, color: textMuted }
                      }
                    >
                      <div className="w-5 h-5 flex items-center justify-center">
                        <i className={`${p.icon} text-sm`} />
                      </div>
                      {p.label}
                      {active && <i className="ri-check-line text-xs ml-1" />}
                    </button>
                  );
                })}
              </div>
              {selectedPlatforms.size === 0 && (
                <p className="text-xs mt-2" style={{ color: "var(--color-danger)" }}>
                  <i className="ri-error-warning-line mr-1" />
                  Select at least one platform.
                </p>
              )}
            </div>

            {/* Objective */}
            <div>
              <SectionTitle accent={accent}>Campaign Objective</SectionTitle>
              <div className="flex flex-col gap-2">
                {OBJECTIVES.map((o) => {
                  const active = objective === o.id;
                  return (
                    <button
                      key={o.id}
                      onClick={() => setObjective(o.id)}
                      className="flex items-center gap-3 p-3.5 rounded-xl border text-left transition-all cursor-pointer"
                      style={active
                        ? { backgroundColor: `${accent}08`, border: `${accent}35` }
                        : { backgroundColor: cardBg, border: border }
                      }
                    >
                      <div
                        className="w-5 h-5 flex items-center justify-center rounded-full border-2 flex-shrink-0"
                        style={active
                          ? { backgroundColor: accent, border: accent }
                          : { border: "var(--color-border)" }
                        }
                      >
                        {active && <div className="w-2 h-2 rounded-full bg-white" />}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-bold" style={{ color: text }}>{o.label}</p>
                        <p className="text-xs" style={{ color: textMuted }}>{o.description}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Budget */}
            <div>
              <SectionTitle accent={accent}>Daily Budget (AUD)</SectionTitle>
              <div className="flex flex-wrap gap-2 mb-3">
                {BUDGET_PRESETS.map((b) => {
                  const active = dailyBudget === b && !customBudget;
                  return (
                    <button
                      key={b}
                      onClick={() => { setDailyBudget(b); setCustomBudget(""); }}
                      className="px-4 py-2 rounded-xl border text-sm font-semibold transition-all cursor-pointer whitespace-nowrap"
                      style={active
                        ? { backgroundColor: `${accent}10`, border: `${accent}30`, color: accent }
                        : { backgroundColor: cardBg, border: border, color: textMuted }
                      }
                    >
                      ${b}
                    </button>
                  );
                })}
                <div className="flex items-center gap-2">
                  <span className="text-sm" style={{ color: textMuted }}>$</span>
                  <input
                    type="number"
                    min={5}
                    step={1}
                    value={customBudget}
                    onChange={(e) => setCustomBudget(e.target.value)}
                    placeholder="Custom"
                    className="w-24 bg-white border border-surface-border rounded-xl px-3 py-2 text-sm text-ink focus:outline-none focus:border-primary/40 transition-colors"
                  />
                  <span className="text-xs" style={{ color: textFaint }}>AUD/day</span>
                </div>
              </div>
              <p className="text-xs" style={{ color: textFaint }}>
                Estimated monthly spend: ~${Math.round((customBudget ? parseFloat(customBudget) : dailyBudget) * 30.44)} AUD
              </p>
            </div>

            {/* Campaign name */}
            <div>
              <SectionTitle accent={accent}>Campaign Name <span className="normal-case font-medium" style={{ color: textFaint }}>(optional)</span></SectionTitle>
              <input
                type="text"
                value={campaignName}
                onChange={(e) => setCampaignName(e.target.value)}
                placeholder="e.g. Summer Van Build Promo 2026"
                className="w-full max-w-md bg-white border border-surface-border rounded-xl px-4 py-2.5 text-sm text-ink placeholder-ink-faint focus:outline-none focus:border-primary/40 transition-colors"
              />
            </div>

            {/* Destination (read-only) */}
            <div>
              <SectionTitle accent={accent}>Destination URL</SectionTitle>
              <div className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border bg-surface-subtle" style={{ border: border }}>
                <i className="ri-link text-xs" style={{ color: textFaint }} />
                <span className="text-sm font-medium" style={{ color: textMuted }}>https://diyoffgridadvisor.com</span>
                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-ink-faint/10" style={{ color: textFaint }}>Locked</span>
              </div>
            </div>

            {/* Action buttons */}
            <div className="flex flex-wrap items-center gap-3 pt-4" style={{ borderTop: `1px solid ${border}` }}>
              <button
                onClick={handlePreview}
                disabled={previewing || selectedPlatforms.size === 0}
                className="flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-bold transition-all cursor-pointer disabled:opacity-40 whitespace-nowrap"
                style={{ backgroundColor: "var(--color-surface-muted)", border: `1px solid ${border}`, color: text }}
              >
                {previewing ? (
                  <>
                    <div className="w-3.5 h-3.5 border border-ink-faint/30 border-t-ink rounded-full animate-spin" />
                    Generating preview...
                  </>
                ) : (
                  <>
                    <i className="ri-eye-line" />
                    Preview copy
                  </>
                )}
              </button>

              <button
                onClick={handleLaunch}
                disabled={launching || selectedPlatforms.size === 0}
                className="flex items-center gap-2 px-8 py-3 rounded-xl text-sm font-bold text-white transition-all cursor-pointer disabled:opacity-40 whitespace-nowrap shadow-sm"
                style={{ backgroundColor: accent }}
              >
                {launching ? (
                  <>
                    <div className="w-3.5 h-3.5 border border-white/30 border-t-white rounded-full animate-spin" />
                    Launching...
                  </>
                ) : (
                  <>
                    <span>⚡</span>
                    Launch
                  </>
                )}
              </button>

              <p className="text-xs ml-auto" style={{ color: textFaint }}>
                <i className="ri-information-line mr-1" />
                Campaigns are created paused — review in Ads Manager before going live
              </p>
            </div>

            {/* Error banner */}
            {launchError && (
              <div className="flex items-start gap-2.5 p-4 rounded-xl bg-[color-mix(in_srgb,var(--color-danger)_6%,transparent)] border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]">
                <i className="ri-error-warning-line text-sm mt-0.5 flex-shrink-0" style={{ color: "var(--color-danger)" }} />
                <p className="text-xs" style={{ color: "var(--color-danger)" }}>{launchError}</p>
              </div>
            )}

            {/* Preview results */}
            {previewResults && selectedPlatforms.size > 0 && (
              <div className="rounded-2xl border p-5" style={{ backgroundColor: cardBg, border }}>
                <h4 className="text-sm font-bold mb-4 flex items-center gap-2" style={{ color: text }}>
                  <i className="ri-eye-line" style={{ color: accent }} />
                  Generated Ad Copy Preview
                </h4>
                <div className="flex flex-col gap-4">
                  {Array.from(selectedPlatforms).map((platform) => {
                    const result = previewResults[platform];
                    if (!result) return null;
                    return (
                      <div key={platform} className="rounded-xl border p-4" style={{ border }}>
                        <div className="flex items-center gap-2 mb-3">
                          <i className={`${PLATFORMS.find((p) => p.id === platform)?.icon} text-sm`} style={{ color: accent }} />
                          <span className="text-xs font-bold uppercase tracking-wider" style={{ color: textMuted }}>
                            {PLATFORMS.find((p) => p.id === platform)?.label}
                          </span>
                        </div>
                        <p className="text-base font-bold mb-2" style={{ color: text }}>
                          {result.ad_copy.headline}
                        </p>
                        <p className="text-sm leading-relaxed mb-3" style={{ color: textMuted }}>
                          {result.ad_copy.primary_text}
                        </p>
                        <span
                          className="inline-block text-[10px] font-bold px-2 py-1 rounded-lg"
                          style={{ backgroundColor: `${accent}12`, color: accent }}
                        >
                          {result.ad_copy.cta}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Launch results */}
            {launchResults && launchResults.length > 0 && (
              <div className="rounded-2xl border p-5" style={{ backgroundColor: cardBg, border }}>
                <h4 className="text-sm font-bold mb-4 flex items-center gap-2" style={{ color: text }}>
                  <i className="ri-rocket-line" style={{ color: accent }} />
                  Campaign Launch Results
                </h4>
                <div className="flex flex-col gap-3">
                  {launchResults.map((r) => (
                    <div key={r.platform} className="flex items-center gap-3 p-3 rounded-xl border" style={{ border }}>
                      <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0"
                        style={{
                          backgroundColor:
                            r.status === "created" ? "#dcfce7" :
                            r.status === "skipped" ? "#fef9c3" :
                            "#fee2e2",
                        }}
                      >
                        <i className={
                          r.status === "created" ? "ri-check-line text-[#16a34a]" :
                          r.status === "skipped" ? "ri-indeterminate-circle-line text-[#ca8a04]" :
                          "ri-close-line text-[#dc2626]"
                        } />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold" style={{ color: text }}>
                            {PLATFORMS.find((p) => p.id === r.platform)?.label}
                          </span>
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full uppercase tracking-wider"
                            style={{
                              backgroundColor:
                                r.status === "created" ? "#dcfce7" :
                                r.status === "skipped" ? "#fef9c3" :
                                "#fee2e2",
                              color:
                                r.status === "created" ? "#16a34a" :
                                r.status === "skipped" ? "#ca8a04" :
                                "#dc2626",
                            }}
                          >
                            {r.status}
                          </span>
                        </div>
                        {r.message && (
                          <p className="text-xs mt-0.5" style={{ color: textMuted }}>{r.message}</p>
                        )}
                        {r.campaignId && (
                          <p className="text-[10px] font-mono mt-0.5" style={{ color: textFaint }}>ID: {r.campaignId}</p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </PageShell>
  );
}