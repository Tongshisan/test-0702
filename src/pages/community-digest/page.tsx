import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import PageSEO from "@/components/base/PageSEO";
import PageShell from "@/components/feature/PageShell";
import PageContextBar from "@/components/feature/PageContextBar";
import { ContentHero } from "@/components/feature/HeroShell";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";

// ── Types ────────────────────────────────────────────────────────────────────

interface DigestPreferences {
  enabled: boolean;
  frequency: "weekly" | "biweekly" | "monthly";
  dayOfWeek: number; // 0=Sun ... 6=Sat
  sections: {
    topQuestions: boolean;
    newBuilds: boolean;
    weeklyChallenge: boolean;
    campsiteSpotlight: boolean;
    solarTip: boolean;
    newMarketplace: boolean;
  };
  format: "full" | "summary";
  emailConfirmed: boolean;
}

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const DEFAULT_PREFS: DigestPreferences = {
  enabled: true,
  frequency: "weekly",
  dayOfWeek: 1, // Monday
  sections: {
    topQuestions: true,
    newBuilds: true,
    weeklyChallenge: true,
    campsiteSpotlight: true,
    solarTip: true,
    newMarketplace: false,
  },
  format: "summary",
  emailConfirmed: false,
};

// ── Mock digest preview data ─────────────────────────────────────────────────
const MOCK_DIGEST = {
  week: "Week of June 9, 2025",
  topQuestions: [
    { id: "1", title: "What's the max cable run for 6mm² at 12V before I need to upsize?", views: 842, answers: 12, tags: ["cable", "12v"] },
    { id: "2", title: "Victron MPPT vs Renogy — which handles partial shade better?", views: 631, answers: 8, tags: ["mppt", "solar"] },
    { id: "3", title: "Is 200Ah LiFePO4 enough for a 3-week Tasmania trip in winter?", views: 498, answers: 15, tags: ["lifepo4", "battery", "travel"] },
  ],
  newBuilds: [
    { id: "1", builderName: "SolarSprinterSarah", type: "Van", voltage: 24, solar: "600W", battery: "300Ah LiFePO4", healthScore: 94 },
    { id: "2", builderName: "OffGridOllie", type: "Trailer", voltage: 12, solar: "400W", battery: "200Ah LiFePO4", healthScore: 88 },
  ],
  challenge: { name: "Solar Setup Selfie Challenge", participants: 127, prize: "Verified Builder badge", daysLeft: 4 },
  campsiteSpotlight: {
    name: "Bald Rock National Park — Back Camp", state: "NSW", solarScore: 82, sunHours: 6.1, type: "National Park", fee: "$8/night",
    image: "https://readdy.ai/api/search-image?query=bald-rock-national-park-granite-boulder-campsite-clear-sky-sunset-golden-light-eucalyptus-trees-van-parked-off-grid&width=400&height=200&seq=digest-campsite&orientation=landscape",
  },
  solarTip: {
    title: "Clean your panels — it's worth more than you think",
    body: "A thin film of road dust can reduce panel output by 5–15%. A quick wipe with a damp microfiber cloth takes 2 minutes and is the fastest free upgrade you can make to your system.",
    category: "Maintenance",
  },
};

// ── Digest Preview ───────────────────────────────────────────────────────────
function DigestPreview({ prefs }: { prefs: DigestPreferences }) {
  return (
    <div className="rounded-2xl border overflow-hidden" style={{ background: "#fff", borderColor: "#e8e3da" }}>
      <div className="px-5 py-4 border-b" style={{ borderColor: "#f0ece4", background: "#faf8f4" }}>
        <div className="flex items-center gap-2 mb-1">
          <i className="ri-mail-open-line text-sm" style={{ color: "var(--color-warning)" }} />
          <p className="text-xs font-black" style={{ color: "#1c2b1e" }}>Community Digest Preview</p>
        </div>
        <p className="text-[10px]" style={{ color: "#a0b0a4" }}>From: DIY Off-Grid Advisor · {MOCK_DIGEST.week}</p>
      </div>

      <div className="p-5 flex flex-col gap-5">
        {/* Header */}
        <div className="text-center py-4 rounded-xl" style={{ background: "linear-gradient(135deg, #1c2b1e 0%, #2d4a32 100%)" }}>
          <p className="text-white/40 text-[10px] mb-1">Your weekly off-grid summary</p>
          <p className="text-white font-black text-lg">{MOCK_DIGEST.week}</p>
        </div>

        {/* Top Questions */}
        {prefs.sections.topQuestions && (
          <div>
            <div className="flex items-center gap-2 mb-3">
              <i className="ri-question-answer-line text-sm" style={{ color: "#e8a020" }} />
              <p className="text-xs font-black" style={{ color: "#1c2b1e" }}>Top Questions This Week</p>
            </div>
            <div className="flex flex-col gap-2">
              {MOCK_DIGEST.topQuestions.map((q, i) => (
                <div key={q.id} className="flex items-start gap-3 p-3 rounded-xl border" style={{ background: "#faf8f4", borderColor: "#f0ece4" }}>
                  <span className="text-[10px] font-black w-4 flex-shrink-0 mt-0.5" style={{ color: "#a0b0a4" }}>{i + 1}</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold leading-snug" style={{ color: "#1c2b1e" }}>{q.title}</p>
                    <p className="text-[9px] mt-1" style={{ color: "#a0b0a4" }}>{q.views} views · {q.answers} answers</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* New Builds */}
        {prefs.sections.newBuilds && (
          <div>
            <div className="flex items-center gap-2 mb-3">
              <i className="ri-tools-line text-sm" style={{ color: "var(--color-success)" }} />
              <p className="text-xs font-black" style={{ color: "#1c2b1e" }}>New Verified Builds</p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {MOCK_DIGEST.newBuilds.map((b) => (
                <div key={b.id} className="p-3 rounded-xl border" style={{ background: "#faf8f4", borderColor: "#f0ece4" }}>
                  <p className="text-[11px] font-bold" style={{ color: "#1c2b1e" }}>{b.builderName}</p>
                  <p className="text-[9px]" style={{ color: "#a0b0a4" }}>{b.type} · {b.voltage}V · {b.solar} solar</p>
                  <div className="flex items-center gap-1 mt-1">
                    <div className="w-1.5 h-1.5 rounded-full" style={{ background: "var(--color-success)" }} />
                    <span className="text-[9px] font-bold" style={{ color: "var(--color-success)" }}>{b.healthScore}/100</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Challenge */}
        {prefs.sections.weeklyChallenge && (
          <div className="p-4 rounded-xl" style={{ background: "linear-gradient(135deg, rgba(167,139,250,0.08) 0%, rgba(167,139,250,0.04) 100%)", border: "1px solid rgba(167,139,250,0.2)" }}>
            <div className="flex items-center gap-2 mb-2">
              <i className="ri-trophy-line text-sm" style={{ color: "#a78bfa" }} />
              <p className="text-xs font-black" style={{ color: "#a78bfa" }}>Active Challenge</p>
            </div>
            <p className="text-xs font-bold mb-1" style={{ color: "#1c2b1e" }}>{MOCK_DIGEST.challenge.name}</p>
            <p className="text-[10px]" style={{ color: "#6b7c6e" }}>{MOCK_DIGEST.challenge.participants} participants · {MOCK_DIGEST.challenge.daysLeft} days left</p>
          </div>
        )}

        {/* Campsite Spotlight */}
        {prefs.sections.campsiteSpotlight && (
          <div>
            <div className="flex items-center gap-2 mb-3">
              <i className="ri-tent-line text-sm" style={{ color: "#f59e0b" }} />
              <p className="text-xs font-black" style={{ color: "#1c2b1e" }}>Campsite Spotlight</p>
            </div>
            <div className="rounded-xl border overflow-hidden" style={{ borderColor: "#f0ece4" }}>
              <div className="h-28 overflow-hidden">
                <img src={MOCK_DIGEST.campsiteSpotlight.image} alt={MOCK_DIGEST.campsiteSpotlight.name} className="w-full h-full object-cover object-top" loading="lazy" />
              </div>
              <div className="p-3">
                <p className="text-xs font-bold" style={{ color: "#1c2b1e" }}>{MOCK_DIGEST.campsiteSpotlight.name}</p>
                <p className="text-[9px]" style={{ color: "#a0b0a4" }}>{MOCK_DIGEST.campsiteSpotlight.state} · Solar Score {MOCK_DIGEST.campsiteSpotlight.solarScore} · {MOCK_DIGEST.campsiteSpotlight.sunHours}h sun</p>
              </div>
            </div>
          </div>
        )}

        {/* Solar tip */}
        {prefs.sections.solarTip && (
          <div className="p-4 rounded-xl" style={{ background: "rgba(245,158,11,0.04)", border: "1px solid rgba(245,158,11,0.2)" }}>
            <div className="flex items-center gap-2 mb-2">
              <i className="ri-lightbulb-line text-sm" style={{ color: "#f59e0b" }} />
              <p className="text-xs font-black" style={{ color: "#f59e0b" }}>Solar Tip of the Week</p>
            </div>
            <p className="text-xs font-bold mb-1" style={{ color: "#1c2b1e" }}>{MOCK_DIGEST.solarTip.title}</p>
            <p className="text-[11px] leading-relaxed" style={{ color: "#6b7c6e" }}>{MOCK_DIGEST.solarTip.body}</p>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Main Page ────────────────────────────────────────────────────────────────

export default function CommunityDigestPage() {
  const { user, profile } = useAuth();
  const { showToast } = useToast();
  const [prefs, setPrefs] = useState<DigestPreferences>(DEFAULT_PREFS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  useEffect(() => {
    if (!user) { setLoading(false); return; }
    supabase.from("profiles").select("notification_preferences").eq("id", user.id).maybeSingle().then(({ data }) => {
      const prefs_raw = (data as { notification_preferences?: Record<string, unknown> } | null)?.notification_preferences;
      const digestPrefs = prefs_raw?.community_digest_prefs as DigestPreferences | undefined;
      if (digestPrefs) setPrefs({ ...DEFAULT_PREFS, ...digestPrefs });
      setLoading(false);
    });
  }, [user]);

  const handleSave = async () => {
    if (!user) return;
    setSaving(true);
    const { error } = await supabase.from("profiles").update({
      notification_preferences: { community_digest_prefs: prefs, community_digest: { inApp: prefs.enabled, email: prefs.enabled } },
    }).eq("id", user.id);
    if (error) showToast("Failed to save", "error");
    else showToast("Digest preferences saved", "success");
    setSaving(false);
  };

  const toggleSection = (key: keyof DigestPreferences["sections"]) => {
    setPrefs((prev) => ({ ...prev, sections: { ...prev.sections, [key]: !prev.sections[key] } }));
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: "#f8f6f1" }}>
        <div className="w-6 h-6 border-2 rounded-full animate-spin" style={{ borderColor: "rgba(34,197,94,0.3)", borderTopColor: "#1a5c3a" }} />
      </div>
    );
  }

  return (
    <PageShell
      seoTitle="Community Digest — Weekly Off-Grid Summary"
      seoDescription="Customise your weekly DIY Off-Grid Advisor digest — top questions, new builds, campsite spotlights and solar tips delivered to your inbox."
      seoKeywords="off-grid newsletter, solar community digest, weekly build digest"
      canonical="/community-digest"
      hero={
        <ContentHero
          breadcrumbs={[{ label: "Home", to: "/" }, { label: "Community Hub", to: "/community-hub" }, { label: "Digest" }]}
          title="Your Off-Grid Weekly Summary"
          subtitle="Get the week's top questions, newest builds, a campsite spotlight, and one actionable solar tip — curated every week and delivered to your inbox."
          badge={{ label: "Weekly Digest", color: "var(--color-success)", icon: "ri-mail-open-line" }}
        />
      }
    >
      <PageContextBar
        icon="ri-mail-open-line"
        heading="Your weekly off-grid summary — personalised"
        description="Top questions, newest builds, a campsite spotlight, and one actionable solar tip — curated every week and delivered to your inbox."
        color="var(--color-success)"
        aiPage="community-digest"
      />
      <div className="max-w-4xl mx-auto py-8">
          {!user ? (
            <div className="flex flex-col items-center justify-center py-20 text-center">
              <div className="w-16 h-16 flex items-center justify-center rounded-2xl mb-4" style={{ background: "#f0ece4", border: "1px solid #e0dbd0" }}>
                <i className="ri-mail-open-line text-2xl" style={{ color: "#c8d4ca" }} />
              </div>
              <p className="text-sm font-bold mb-1" style={{ color: "#1c2b1e" }}>Sign in to subscribe</p>
              <p className="text-xs max-w-xs leading-relaxed mb-4" style={{ color: "#a0b0a4" }}>Create a free account to get your personalised weekly digest.</p>
              <Link to="/auth" className="px-5 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap" style={{ background: "#1a5c3a" }}>
                Sign In
              </Link>
              <div className="mt-8 w-full max-w-lg">
                <p className="text-xs font-bold mb-3" style={{ color: "#a0b0a4" }}>Preview what you'd get</p>
                <DigestPreview prefs={DEFAULT_PREFS} />
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              {/* Settings panel */}
              <div className="flex flex-col gap-5">
                {/* Subscription toggle */}
                <div className="rounded-xl border p-4 flex items-center gap-3" style={{ background: prefs.enabled ? "rgba(34,197,94,0.04)" : "#fff", borderColor: prefs.enabled ? "rgba(34,197,94,0.2)" : "#e8e3da" }}>
                  <div className="flex-1">
                    <p className="text-sm font-bold" style={{ color: "#1c2b1e" }}>Subscribe to weekly digest</p>
                    <p className="text-[10px]" style={{ color: "#a0b0a4" }}>Sent to {profile?.email ?? user.email}</p>
                  </div>
                  <button
                    onClick={() => setPrefs((p) => ({ ...p, enabled: !p.enabled }))}
                    className="relative w-12 h-6 rounded-full transition-colors cursor-pointer flex-shrink-0"
                    style={{ background: prefs.enabled ? "var(--color-success)" : "#e0dbd0" }}
                  >
                    <div className="absolute top-0.5 w-5 h-5 rounded-full bg-white transition-transform" style={{ transform: prefs.enabled ? "translateX(25px)" : "translateX(2px)" }} />
                  </button>
                </div>

                {/* Frequency */}
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-widest mb-2 block" style={{ color: "#a0b0a4" }}>Frequency</label>
                  <div className="flex gap-2">
                    {[
                      { value: "weekly" as const, label: "Weekly" },
                      { value: "biweekly" as const, label: "Biweekly" },
                      { value: "monthly" as const, label: "Monthly" },
                    ].map((opt) => (
                      <button key={opt.value} onClick={() => setPrefs((p) => ({ ...p, frequency: opt.value }))} className="flex-1 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap" style={prefs.frequency === opt.value ? { background: "#1a5c3a", color: "#fff" } : { background: "#f0ece4", color: "#6b7c6e" }}>
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Day of week (weekly only) */}
                {prefs.frequency === "weekly" && (
                  <div>
                    <label className="text-[10px] font-bold uppercase tracking-widest mb-2 block" style={{ color: "#a0b0a4" }}>Send on</label>
                    <div className="flex gap-1">
                      {DAYS.map((day, i) => (
                        <button key={day} onClick={() => setPrefs((p) => ({ ...p, dayOfWeek: i }))} className="flex-1 py-2 rounded-xl text-[10px] font-bold cursor-pointer whitespace-nowrap" style={prefs.dayOfWeek === i ? { background: "#1a5c3a", color: "#fff" } : { background: "#f0ece4", color: "#6b7c6e" }}>
                          {day}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Format */}
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-widest mb-2 block" style={{ color: "#a0b0a4" }}>Format</label>
                  <div className="flex gap-2">
                    {[
                      { value: "summary" as const, label: "Summary", desc: "Short + scannable" },
                      { value: "full" as const, label: "Full Digest", desc: "All the detail" },
                    ].map((opt) => (
                      <button key={opt.value} onClick={() => setPrefs((p) => ({ ...p, format: opt.value }))} className="flex-1 flex flex-col items-center gap-1 py-3 rounded-xl text-xs font-bold cursor-pointer" style={prefs.format === opt.value ? { background: "rgba(34,197,94,0.08)", border: "1.5px solid rgba(34,197,94,0.3)", color: "var(--color-success)" } : { background: "#f0ece4", border: "1.5px solid transparent", color: "#6b7c6e" }}>
                        <span>{opt.label}</span>
                        <span className="text-[9px] font-normal">{opt.desc}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Sections */}
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-widest mb-2 block" style={{ color: "#a0b0a4" }}>Include in digest</label>
                  <div className="flex flex-col gap-2">
                    {[
                      { key: "topQuestions" as const, label: "Top Questions", icon: "ri-question-answer-line", color: "#e8a020" },
                      { key: "newBuilds" as const, label: "New Verified Builds", icon: "ri-tools-line", color: "var(--color-success)" },
                      { key: "weeklyChallenge" as const, label: "Active Challenge", icon: "ri-trophy-line", color: "#a78bfa" },
                      { key: "campsiteSpotlight" as const, label: "Campsite Spotlight", icon: "ri-tent-line", color: "#f59e0b" },
                      { key: "solarTip" as const, label: "Solar Tip of the Week", icon: "ri-lightbulb-line", color: "#f59e0b" },
                      { key: "newMarketplace" as const, label: "New Marketplace Listings", icon: "ri-store-2-line", color: "#a78bfa" },
                    ].map((sec) => (
                      <div key={sec.key} className="flex items-center gap-3 px-3 py-2.5 rounded-xl border" style={{ background: prefs.sections[sec.key] ? "#faf8f4" : "#fff", borderColor: "#e8e3da" }}>
                        <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${sec.color}15` }}>
                          <i className={`${sec.icon} text-xs`} style={{ color: sec.color }} />
                        </div>
                        <span className="flex-1 text-xs font-semibold" style={{ color: "#1c2b1e" }}>{sec.label}</span>
                        <button onClick={() => toggleSection(sec.key)} className="relative w-9 h-5 rounded-full transition-colors cursor-pointer flex-shrink-0" style={{ background: prefs.sections[sec.key] ? "var(--color-success)" : "#e0dbd0" }}>
                          <div className="absolute top-0.5 w-4 h-4 rounded-full bg-white transition-transform" style={{ transform: prefs.sections[sec.key] ? "translateX(17px)" : "translateX(2px)" }} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Save */}
                <button
                  onClick={handleSave}
                  disabled={saving}
                  className="w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold text-white cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  style={{ background: "#1a5c3a" }}
                >
                  {saving ? (
                    <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />Saving...</>
                  ) : (
                    <><i className="ri-save-line" />Save Preferences</>
                  )}
                </button>

                {/* Preview toggle */}
                <button
                  onClick={() => setShowPreview((v) => !v)}
                  className="flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold border cursor-pointer whitespace-nowrap"
                  style={{ background: "#fff", borderColor: "#e8e3da", color: "#6b7c6e" }}
                >
                  <i className={showPreview ? "ri-eye-off-line" : "ri-eye-line"} />
                  {showPreview ? "Hide" : "Show"} Digest Preview
                </button>
              </div>

              {/* Preview panel */}
              <div className={showPreview ? "block" : "hidden lg:block"}>
                <p className="text-[10px] font-bold uppercase tracking-widest mb-3" style={{ color: "#a0b0a4" }}>Preview</p>
                <DigestPreview prefs={prefs} />
              </div>
            </div>
          )}
        </div>
    </PageShell>
  );
}