import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import type { OffGridSystem } from "@/lib/systemData";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import BrandInterestWidget from "@/pages/profile/components/BrandInterestWidget";
import NotificationPreferences from "@/pages/profile/components/NotificationPreferences";
import RegionPickerModal from "@/pages/profile/components/RegionPickerModal";
import { useUnitPreferences, detectTempUnit, detectDistanceUnit } from "@/hooks/useUnitPreferences";
import { PALETTES, loadSavedPaletteId, savePalette, applyPalette, getActivePalette, type SitePalette } from "@/lib/palette";
import { saveLocaleOverride, clearLocaleOverride, getSavedLocaleOverride, detectLocaleTheme } from "@/lib/themeLocale";

// ── Types ─────────────────────────────────────────────────────────────────────

interface SavedSetup {
  id: string;
  name: string;
  setup_type: string;
  setup_label: string;
  setup_color: string;
  voltage: string;
  avg_sun_hours: number;
  location_name: string | null;
  autonomy_days: number;
  saved_at: string;
}

interface Props {
  user: { id: string; email?: string };
  profile: { display_name?: string; role?: string; onboarding_completed?: boolean } | null;
  setups: SavedSetup[];
  setupsLoading: boolean;
  offGridSystems: OffGridSystem[];
  learnCount: number;
  submissionCount: number;
  communityStats: { questions: number; answers: number; bestAnswers: number; upvotes: number };
  onReplayTour: () => void;
  onSuggest: () => void;
  onSubmitRequest: () => void;
}

// ── Skeleton shimmer ──────────────────────────────────────────────────────────

function SkeletonLine({ w = "w-full", h = "h-3" }: { w?: string; h?: string }) {
  return <div className={`${w} ${h} rounded-full bg-[var(--color-surface-muted)] animate-pulse`} />;
}

export function CardSkeleton() {
  return (
    <div className="flex flex-col rounded-2xl border border-[var(--color-surface-border)] bg-[var(--color-card)] overflow-hidden">
      <div className="flex items-center gap-3 px-5 py-4 border-b border-[var(--color-surface-border)]">
        <div className="w-8 h-8 rounded-xl bg-[var(--color-surface-muted)] animate-pulse flex-shrink-0" />
        <SkeletonLine w="w-32" h="h-3.5" />
      </div>
      <div className="p-5 flex flex-col gap-3">
        <SkeletonLine w="w-full" />
        <SkeletonLine w="w-4/5" />
        <SkeletonLine w="w-3/5" />
        <div className="h-8 rounded-xl bg-[var(--color-surface-muted)] animate-pulse mt-2" />
      </div>
    </div>
  );
}

// ── Light Card Shell ──────────────────────────────────────────────────────────

interface CardProps {
  icon: string;
  label: string;
  iconColor: string;
  iconBg: string;
  children: React.ReactNode;
  className?: string;
  action?: React.ReactNode;
}

function Card({ icon, label, iconColor, iconBg, children, className = "", action }: CardProps) {
  return (
    <div className={`flex flex-col rounded-2xl border border-[var(--color-surface-border)] bg-[var(--color-card)] overflow-hidden ${className}`}>
      <div className="flex items-center gap-3 px-5 py-4 border-b border-[var(--color-surface-border)]">
        <div className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: iconBg }}>
          <i className={`${icon} text-sm`} style={{ color: iconColor }} />
        </div>
        <p className="text-sm font-extrabold flex-1" style={{ color: "var(--color-ink)" }}>{label}</p>
        {action}
      </div>
      <div className="flex-1 p-5">{children}</div>
    </div>
  );
}

// ── Plan Status ───────────────────────────────────────────────────────────────

const PLAN_META: Record<string, {
  name: string; tagline: string; color: string; bg: string; border: string; icon: string;
  features: string[]; nextTier?: string; nextColor?: string; upgradeCta?: string;
}> = {
  free: {
    name: "Scout", tagline: "Explore before you commit",
    color: "#6b7c6e", bg: "rgba(107,124,110,0.08)", border: "rgba(107,124,110,0.2)", icon: "ri-compass-3-line",
    features: ["Load Planner", "Component Wizard (basic)", "Browse community", "1 system · 10 journal entries"],
    nextTier: "Outfitter", nextColor: "var(--color-learn)", upgradeCta: "Upgrade to Outfitter",
  },
  outfitter: {
    name: "Outfitter", tagline: "Everything you need to build",
    color: "var(--color-learn)", bg: "color-mix(in srgb, var(--color-learn) 0.08)", border: "color-mix(in srgb, var(--color-learn) 0.2)", icon: "ri-tools-line",
    features: ["All brands (Victron, Redarc…)", "Full wizard + PDF export", "3 saved systems", "Unlimited journal entries"],
    nextTier: "Convoy", nextColor: "#e8a020", upgradeCta: "Upgrade to Convoy",
  },
  convoy: {
    name: "Convoy", tagline: "You're not building alone",
    color: "#e8a020", bg: "rgba(232,160,32,0.08)", border: "rgba(232,160,32,0.2)", icon: "ri-group-line",
    features: ["Everything in Outfitter", "Publish community builds", "System Health Score", "Share build with link"],
  },
  pro: {
    name: "Convoy", tagline: "You're not building alone",
    color: "#e8a020", bg: "rgba(232,160,32,0.08)", border: "rgba(232,160,32,0.2)", icon: "ri-group-line",
    features: ["Everything in Outfitter", "Publish community builds", "System Health Score", "Share build with link"],
  },
  installer: {
    name: "Installer", tagline: "For the pros who build for others",
    color: "#e8a020", bg: "rgba(232,160,32,0.08)", border: "rgba(232,160,32,0.2)", icon: "ri-briefcase-4-line",
    features: ["Unlimited systems", "Client sharing + branded PDFs", "Multi-system dashboard", "Invoice-ready quotes"],
  },
  admin: {
    name: "Admin", tagline: "Full platform access",
    color: "var(--color-learn)", bg: "color-mix(in srgb, var(--color-learn) 0.08)", border: "color-mix(in srgb, var(--color-learn) 0.2)", icon: "ri-shield-user-line",
    features: ["All features unlocked", "Admin dashboard", "User management", "Content moderation"],
  },
};

function PlanStatusCard({ role }: { role: string }) {
  const navigate = useNavigate();
  const plan = PLAN_META[role] ?? PLAN_META.free;

  return (
    <Card
      icon={plan.icon}
      label="Your Plan"
      iconColor={plan.color}
      iconBg={plan.bg}
    >
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-3 p-3 rounded-xl border" style={{ background: plan.bg, borderColor: plan.border }}>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-extrabold" style={{ color: plan.color }}>{plan.name}</span>
              <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full uppercase tracking-wider" style={{ background: plan.bg, color: plan.color, border: `1px solid ${plan.border}` }}>Current</span>
            </div>
            <p className="text-[11px] mt-0.5" style={{ color: "#9aab9d" }}>{plan.tagline}</p>
          </div>
        </div>
        <div className="flex flex-col gap-1.5">
          {plan.features.map((f) => (
            <div key={f} className="flex items-center gap-2">
              <i className="ri-check-line text-xs flex-shrink-0" style={{ color: plan.color }} />
              <span className="text-xs" style={{ color: "var(--color-ink-muted)" }}>{f}</span>
            </div>
          ))}
        </div>
        {plan.upgradeCta && (
          <button
            onClick={() => navigate("/pricing")}
            className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl text-xs font-bold text-white transition-all cursor-pointer whitespace-nowrap"
            style={{ background: plan.nextColor }}
          >
            <i className="ri-vip-crown-line text-xs" />
            {plan.upgradeCta} →
          </button>
        )}
      </div>
    </Card>
  );
}

// ── Appearance Card — opens RegionPickerModal ─────────────────────────────────

function AppearanceCard({ userId }: { userId: string }) {
  const [palette, setPalette] = useState<SitePalette>(getActivePalette);
  const [showModal, setShowModal] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const { user } = useAuth();

  const override = getSavedLocaleOverride();
  const isManual = override !== null;
  const autoTheme = detectLocaleTheme();

  useEffect(() => {
    if (!user) return;
    supabase.from("profiles").select("theme_palette").eq("id", user.id).maybeSingle().then(({ data }) => {
      const remote = (data as { theme_palette?: string } | null)?.theme_palette;
      if (remote && remote !== loadSavedPaletteId()) {
        savePalette(remote);
        const pal = PALETTES.find((p) => p.id === remote);
        if (pal) { applyPalette(pal); setPalette(pal); }
      }
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  useEffect(() => {
    function sync() { setPalette(getActivePalette()); }
    window.addEventListener("offgrid:palette-auto-applied", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("offgrid:palette-auto-applied", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  async function persistPalette(paletteId: string) {
    if (!user) return;
    setSaving(true);
    await supabase.from("profiles").update({ theme_palette: paletteId } as Record<string, unknown>).eq("id", user.id);
    setSaving(false);
  }

  function handleModalApply(p: SitePalette) {
    savePalette(p.id);
    applyPalette(p);
    saveLocaleOverride({ paletteId: p.id, themeId: p.id, regionLabel: p.name, regionCode: "manual" });
    setPalette(p);
    persistPalette(p.id);
    window.dispatchEvent(new CustomEvent("offgrid:palette-auto-applied"));
    setShowModal(false);
    setToastMsg(`${p.name} applied`);
    setTimeout(() => setToastMsg(null), 2500);
  }

  function resetToAuto() {
    clearLocaleOverride();
    const pal = PALETTES.find((p) => p.id === autoTheme.paletteId) ?? PALETTES[0];
    savePalette(pal.id);
    applyPalette(pal);
    setPalette(pal);
    persistPalette(pal.id);
    window.dispatchEvent(new CustomEvent("offgrid:palette-auto-applied"));
    setToastMsg(`Auto-detected: ${pal.name}`);
    setTimeout(() => setToastMsg(null), 2500);
  }

  return (
    <>
      {showModal && (
        <RegionPickerModal
          currentPaletteId={palette.id}
          onApply={handleModalApply}
          onClose={() => setShowModal(false)}
        />
      )}

      <Card
        icon="ri-palette-line"
        label="Appearance"
        iconColor={palette.build}
        iconBg={`${palette.build}15`}
        action={saving ? <i className="ri-loader-4-line animate-spin text-xs text-[var(--color-ink-faint)]" /> : undefined}
      >
        <div className="flex flex-col gap-4">
          {/* Current palette preview */}
          <div
            className="flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-all hover:opacity-90"
            style={{ background: `${palette.build}08`, borderColor: `${palette.build}25` }}
            onClick={() => setShowModal(true)}
            title="Click to change region theme"
          >
            <div className="flex items-center gap-1.5 flex-shrink-0">
              <div className="w-5 h-5 rounded-full border-2 border-white shadow-sm" style={{ background: palette.learn }} />
              <div className="w-5 h-5 rounded-full border-2 border-white shadow-sm" style={{ background: palette.build }} />
              <div className="w-5 h-5 rounded-full border-2 border-white shadow-sm" style={{ background: palette.connect }} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold truncate" style={{ color: "var(--color-ink)" }}>{palette.name}</p>
              <p className="text-[10px] truncate" style={{ color: "var(--color-ink-faint)" }}>
                {isManual ? "Manual override active" : `Auto-detected: ${autoTheme.regionLabel}`}
              </p>
            </div>
            <i className="ri-arrow-right-s-line text-sm flex-shrink-0" style={{ color: "#9aab9d" }} />
          </div>

          {/* Action buttons */}
          <div className="flex gap-2">
            <button
              onClick={() => setShowModal(true)}
              className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold transition-all cursor-pointer whitespace-nowrap"
              style={{ background: "#f8f6f1", borderColor: "#e0dbd0", color: "#6b7c6e" }}
            >
              <i className="ri-global-line text-xs" />
              Change Region
            </button>
            <button
              onClick={resetToAuto}
              disabled={!isManual}
              className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold transition-all cursor-pointer whitespace-nowrap disabled:opacity-40"
              style={{ background: "#f8f6f1", borderColor: "#e0dbd0", color: "#6b7c6e" }}
            >
              <i className="ri-refresh-line text-xs" />
              {isManual ? "Reset to Auto" : "Auto-detect"}
            </button>
          </div>

          {/* Success toast */}
          {toastMsg && (
            <div
              className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold"
              style={{ background: `${palette.build}10`, border: `1px solid ${palette.build}25`, color: palette.build }}
            >
              <i className="ri-check-line text-xs" />
              {toastMsg}
            </div>
          )}
        </div>
      </Card>
    </>
  );
}

// ── Unit Preferences Card (compact pill layout) ───────────────────────────────

function UnitPreferencesCard({ userId }: { userId: string }) {
  const { prefs, updatePrefs, saving } = useUnitPreferences(userId);
  const detectedTemp = detectTempUnit();
  const detectedDistance = detectDistanceUnit();

  return (
    <Card
      icon="ri-settings-4-line"
      label="Units & Locale"
      iconColor="#6b7c6e"
      iconBg="rgba(107,124,110,0.12)"
      action={saving ? <i className="ri-loader-4-line animate-spin text-xs text-[var(--color-ink-faint)]" /> : undefined}
    >
      <div className="flex flex-col gap-4">
        {/* Temperature row */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-1.5">
              <div className="w-5 h-5 flex items-center justify-center rounded-md bg-[color-mix(in_srgb,var(--color-warning)_6%,transparent)] flex-shrink-0">
                <i className="ri-temp-hot-line text-[var(--color-warning)] text-[10px]" />
              </div>
              <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Temperature</p>
            </div>
            {prefs.temperature === "auto" && (
              <span className="text-[9px]" style={{ color: "#9aab9d" }}>
                Detected: <span className="font-semibold text-[var(--color-warning)]">{detectedTemp === "celsius" ? "°C" : "°F"}</span>
              </span>
            )}
          </div>
          <div className="flex gap-1.5">
            {([
              { value: "auto" as const, label: "Auto" },
              { value: "celsius" as const, label: "°C" },
              { value: "fahrenheit" as const, label: "°F" },
            ]).map((opt) => (
              <button
                key={opt.value}
                onClick={() => updatePrefs({ temperature: opt.value })}
                className="flex-1 py-2 rounded-lg border text-xs font-semibold transition-all cursor-pointer whitespace-nowrap"
                style={prefs.temperature === opt.value
                  ? { background: "rgba(245,158,11,0.1)", borderColor: "rgba(245,158,11,0.35)", color: "#d97706" }
                  : { background: "#f8f6f1", borderColor: "#e0dbd0", color: "#9aab9d" }}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Distance row */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-1.5">
              <div className="w-5 h-5 flex items-center justify-center rounded-md flex-shrink-0" style={{ background: "rgba(56,189,248,0.1)" }}>
                <i className="ri-ruler-line text-[10px]" style={{ color: "#38bdf8" }} />
              </div>
              <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Distance</p>
            </div>
            {prefs.distance === "auto" && (
              <span className="text-[9px]" style={{ color: "#9aab9d" }}>
                Detected: <span className="font-semibold" style={{ color: "#38bdf8" }}>{detectedDistance === "metric" ? "km" : "mi"}</span>
              </span>
            )}
          </div>
          <div className="flex gap-1.5">
            {([
              { value: "auto" as const, label: "Auto" },
              { value: "metric" as const, label: "km / m" },
              { value: "imperial" as const, label: "mi / ft" },
            ]).map((opt) => (
              <button
                key={opt.value}
                onClick={() => updatePrefs({ distance: opt.value })}
                className="flex-1 py-2 rounded-lg border text-xs font-semibold transition-all cursor-pointer whitespace-nowrap"
                style={prefs.distance === opt.value
                  ? { background: "rgba(56,189,248,0.08)", borderColor: "rgba(56,189,248,0.3)", color: "#0ea5e9" }
                  : { background: "#f8f6f1", borderColor: "#e0dbd0", color: "#9aab9d" }}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* VPN note */}
        <div className="flex items-start gap-2 px-3 py-2 rounded-xl border border-[var(--color-surface-border)] bg-[var(--color-surface)]">
          <i className="ri-shield-keyhole-line text-[var(--color-ink-faint)] text-xs flex-shrink-0 mt-0.5" />
          <p className="text-[9px] leading-relaxed" style={{ color: "#9aab9d" }}>
            Using a VPN? Your browser locale may not match your location. Use the manual overrides above.
          </p>
        </div>
      </div>
    </Card>
  );
}

// ── Brand Interests Card (light-mode wrapper) ─────────────────────────────────

function BrandInterestsCard({ userId }: { userId: string }) {
  return (
    <div data-brand-interests>
      <Card
        icon="ri-building-line"
        label="Brand Interests"
        iconColor="#e8a020"
        iconBg="rgba(232,160,32,0.12)"
      >
        <BrandInterestWidget userId={userId} />
      </Card>
    </div>
  );
}

// ── Notification Preferences Card ─────────────────────────────────────────────

function NotificationsCard() {
  return (
    <div data-notifications-card>
      <Card
        icon="ri-notification-3-line"
        label="Notifications"
        iconColor="var(--color-learn)"
        iconBg="color-mix(in srgb, var(--color-learn) 0.12)"
      >
        <NotificationPreferences />
      </Card>
    </div>
  );
}

// ── Account Security Card ─────────────────────────────────────────────────────

function AccountSecurityCard({ userId, userEmail }: { userId: string; userEmail: string }) {
  const { user } = useAuth();
  const [exportLoading, setExportLoading] = useState(false);
  const [exportDone, setExportDone] = useState(false);
  const [signOutLoading, setSignOutLoading] = useState(false);
  const [signOutDone, setSignOutDone] = useState(false);
  const [provider, setProvider] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    // Detect auth provider from user identities
    const identities = (user as { identities?: { provider: string }[] }).identities ?? [];
    const p = identities[0]?.provider ?? "email";
    setProvider(p);
  }, [user]);

  const handleExportData = async () => {
    if (!user) return;
    setExportLoading(true);
    try {
      // Gather user data from multiple tables
      const [profileRes, systemsRes, journalRes, questionsRes, answersRes] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", userId).maybeSingle(),
        supabase.from("saved_systems").select("*").eq("user_id", userId),
        supabase.from("build_journal_entries").select("*").eq("user_id", userId),
        supabase.from("community_questions").select("*").eq("user_id", userId),
        supabase.from("community_answers").select("*").eq("user_id", userId),
      ]);

      const exportData = {
        exported_at: new Date().toISOString(),
        user_id: userId,
        email: userEmail,
        profile: profileRes.data,
        saved_systems: systemsRes.data ?? [],
        journal_entries: journalRes.data ?? [],
        community_questions: questionsRes.data ?? [],
        community_answers: answersRes.data ?? [],
      };

      const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `offgrid-data-export-${new Date().toISOString().split("T")[0]}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setExportDone(true);
      setTimeout(() => setExportDone(false), 4000);
    } catch {
      // silent
    }
    setExportLoading(false);
  };

  const handleSignOutAll = async () => {
    if (!user) return;
    setSignOutLoading(true);
    try {
      await supabase.auth.signOut({ scope: "others" });
      setSignOutDone(true);
      setTimeout(() => setSignOutDone(false), 4000);
    } catch {
      // silent
    }
    setSignOutLoading(false);
  };

  const providerLabel = provider === "google" ? "Google" : provider === "github" ? "GitHub" : "Email & Password";
  const providerIcon = provider === "google" ? "ri-google-fill" : provider === "github" ? "ri-github-fill" : "ri-mail-line";

  return (
    <Card
      icon="ri-shield-keyhole-line"
      label="Account & Security"
      iconColor="#6b7c6e"
      iconBg="rgba(107,124,110,0.1)"
    >
      <div className="flex flex-col gap-4">
        {/* Connected account */}
        <div className="flex items-center gap-3 p-3 rounded-xl border border-[var(--color-surface-border)] bg-[var(--color-surface)]">
          <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "rgba(107,124,110,0.1)" }}>
            <i className={`${providerIcon} text-sm`} style={{ color: "var(--color-ink-muted)" }} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Signed in with {providerLabel}</p>
            <p className="text-[10px] truncate" style={{ color: "var(--color-ink-faint)" }}>{userEmail}</p>
          </div>
          {provider === "email" && (
            <a
              href="https://supabase.com/dashboard"
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="text-[9px] font-bold px-2 py-1 rounded-lg border border-[var(--color-surface-border)] cursor-pointer whitespace-nowrap transition-colors hover:bg-[var(--color-surface-muted)]"
              style={{ color: "var(--color-ink-muted)" }}
            >
              Change password
            </a>
          )}
        </div>

        {/* Auth method — OTP/Google only, no password reset */}
        {provider !== "email" && (
          <div className="flex items-center gap-3 p-3 rounded-xl border border-[var(--color-surface-border)] bg-[var(--color-surface)]">
            <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-learn) 0.08)" }}>
              <i className="ri-shield-check-line text-sm" style={{ color: "var(--color-learn)" }} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Passwordless sign-in active</p>
              <p className="text-[9px]" style={{ color: "#9aab9d" }}>
                {provider === "google" ? "You sign in with Google — no password needed." : "You sign in with a one-time code sent to your email."}
              </p>
            </div>
            <span className="text-[9px] font-bold px-2 py-1 rounded-full flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-learn) 0.1)", color: "var(--color-learn)", border: "1px solid color-mix(in srgb, var(--color-learn) 0.2)" }}>
              Secure
            </span>
          </div>
        )}

        {/* Export data */}
        <div className="flex items-center justify-between gap-3 p-3 rounded-xl border border-[var(--color-surface-border)] bg-[var(--color-surface)]">
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Export My Data</p>
            <p className="text-[9px]" style={{ color: "#9aab9d" }}>Download all your data as JSON (GDPR)</p>
          </div>
          <button
            onClick={handleExportData}
            disabled={exportLoading}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[10px] font-bold cursor-pointer whitespace-nowrap transition-all disabled:opacity-60 flex-shrink-0"
            style={exportDone
              ? { background: "color-mix(in srgb, var(--color-learn) 0.1)", borderColor: "color-mix(in srgb, var(--color-learn) 0.25)", color: "var(--color-learn)" }
              : { background: "#f0ece4", borderColor: "#e0dbd0", color: "#6b7c6e" }}
          >
            {exportLoading ? (
              <><i className="ri-loader-4-line animate-spin text-xs" />Exporting...</>
            ) : exportDone ? (
              <><i className="ri-check-line text-xs" />Downloaded!</>
            ) : (
              <><i className="ri-download-line text-xs" />Export</>
            )}
          </button>
        </div>

        {/* Sign out all devices */}
        <div className="flex items-center justify-between gap-3 p-3 rounded-xl border border-[var(--color-surface-border)] bg-[var(--color-surface)]">
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Sign Out All Other Devices</p>
            <p className="text-[9px]" style={{ color: "#9aab9d" }}>Revoke all other active sessions</p>
          </div>
          <button
            onClick={handleSignOutAll}
            disabled={signOutLoading}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[10px] font-bold cursor-pointer whitespace-nowrap transition-all disabled:opacity-60 flex-shrink-0"
            style={signOutDone
              ? { background: "color-mix(in srgb, var(--color-learn) 0.1)", borderColor: "color-mix(in srgb, var(--color-learn) 0.25)", color: "var(--color-learn)" }
              : { background: "#f0ece4", borderColor: "#e0dbd0", color: "#6b7c6e" }}
          >
            {signOutLoading ? (
              <><i className="ri-loader-4-line animate-spin text-xs" />Signing out...</>
            ) : signOutDone ? (
              <><i className="ri-check-line text-xs" />Done!</>
            ) : (
              <><i className="ri-logout-circle-r-line text-xs" />Sign out others</>
            )}
          </button>
        </div>
      </div>
    </Card>
  );
}

// ── Danger Zone ──────────────────────────────────────────────────────────────

function DangerZone({ userId, userEmail }: { userId: string; userEmail: string }) {
  const { signOut } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [confirmStep, setConfirmStep] = useState<"idle" | "confirm" | "deleting" | "done">("idle");
  const [confirmText, setConfirmText] = useState("");
  const [error, setError] = useState<string | null>(null);

  const handleRequestDeletion = async () => {
    if (confirmText.trim().toLowerCase() !== "delete my account") {
      setError("Please type exactly: delete my account");
      return;
    }
    setConfirmStep("deleting");
    setError(null);
    try {
      await supabase.from("profiles").update({
        deletion_requested: true,
        deletion_requested_at: new Date().toISOString(),
      } as Record<string, unknown>).eq("id", userId);
      setConfirmStep("done");
    } catch {
      setError("Something went wrong. Please try again or contact support.");
      setConfirmStep("confirm");
    }
  };

  const handleDoneSignOut = async () => {
    await signOut();
    navigate("/");
  };

  return (
    <div className="pt-4 border-t border-[var(--color-surface-border)]">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2 text-xs text-[var(--color-danger)]/60 hover:text-[var(--color-danger)] transition-colors cursor-pointer"
      >
        <i className="ri-error-warning-line text-sm" />
        <span>Danger Zone</span>
        <i className={`${open ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} ml-1 text-sm`} />
      </button>

      {open && (
        <div className="mt-3 rounded-2xl border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] bg-[color-mix(in_srgb,var(--color-danger)_6%,transparent)] overflow-hidden">
          <div className="px-5 py-4 border-b border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]">
            <p className="text-sm font-bold text-[var(--color-danger)]">Delete Account</p>
            <p className="text-xs text-[var(--color-danger)]/80 mt-1 leading-relaxed">
              Permanently delete your account and all associated data. This cannot be undone.
            </p>
          </div>
          <div className="px-5 py-4">
            {confirmStep === "idle" && (
              <div className="flex items-center justify-between gap-4">
                <p className="text-xs text-[var(--color-danger)]/70">Account: <span className="font-semibold text-[var(--color-danger)]">{userEmail}</span></p>
                <button
                  onClick={() => setConfirmStep("confirm")}
                  className="flex-shrink-0 flex items-center gap-2 px-4 py-2 rounded-xl border border-[color-mix(in_srgb,var(--color-danger)_30%,transparent)] bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)] hover:bg-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] text-[var(--color-danger)] text-xs font-bold transition-all cursor-pointer whitespace-nowrap"
                >
                  <i className="ri-delete-bin-line text-xs" />
                  Request Deletion
                </button>
              </div>
            )}
            {confirmStep === "confirm" && (
              <div className="flex flex-col gap-3">
                <div className="flex items-start gap-2.5 p-3 rounded-xl bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)] border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]">
                  <i className="ri-error-warning-fill text-[var(--color-danger)] text-sm flex-shrink-0 mt-0.5" />
                  <p className="text-xs text-[var(--color-danger)] leading-relaxed">
                    This will permanently delete your account for <strong>{userEmail}</strong>. All data removed within 30 days.
                  </p>
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-[10px] text-[var(--color-danger)] font-semibold uppercase tracking-wider">
                    Type <span className="font-bold">delete my account</span> to confirm
                  </label>
                  <input
                    type="text"
                    value={confirmText}
                    onChange={(e) => { setConfirmText(e.target.value); setError(null); }}
                    placeholder="delete my account"
                    className="w-full rounded-xl px-4 py-2.5 text-sm focus:outline-none border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] bg-[var(--color-card)] text-[var(--color-ink)]"
                  />
                  {error && <p className="text-[var(--color-danger)] text-xs">{error}</p>}
                </div>
                <div className="flex items-center gap-2">
                  <button onClick={handleRequestDeletion} className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--color-danger)] hover:bg-[color-mix(in_srgb,var(--color-danger)_80%,transparent)] text-white text-xs font-bold transition-all cursor-pointer whitespace-nowrap">
                    <i className="ri-delete-bin-fill text-xs" />
                    Confirm — Delete My Account
                  </button>
                  <button onClick={() => { setConfirmStep("idle"); setConfirmText(""); setError(null); }} className="px-4 py-2.5 rounded-xl border border-[var(--color-surface-border)] text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] text-xs font-semibold transition-all cursor-pointer whitespace-nowrap">
                    Cancel
                  </button>
                </div>
              </div>
            )}
            {confirmStep === "deleting" && (
              <div className="flex items-center gap-3 py-2">
                <div className="w-4 h-4 border-2 border-[color-mix(in_srgb,var(--color-danger)_30%,transparent)] border-t-red-500 rounded-full animate-spin flex-shrink-0" />
                <p className="text-xs text-[var(--color-danger)]">Submitting deletion request...</p>
              </div>
            )}
            {confirmStep === "done" && (
              <div className="flex flex-col gap-3">
                <div className="flex items-start gap-2.5 p-3 rounded-xl bg-[var(--color-success)]/8 border border-[var(--color-success)]/20">
                  <i className="ri-checkbox-circle-fill text-[var(--color-success)] text-sm flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-bold text-[var(--color-success)]">Deletion request received</p>
                    <p className="text-[10px] text-[var(--color-success)]/70 mt-1 leading-relaxed">
                      Your account will be permanently deleted within 30 days. You&apos;ll receive a confirmation email at {userEmail}.
                    </p>
                  </div>
                </div>
                <button onClick={handleDoneSignOut} className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[var(--color-surface-border)] text-[var(--color-ink-muted)] text-xs font-semibold transition-all cursor-pointer whitespace-nowrap w-fit">
                  <i className="ri-logout-box-line text-xs" />
                  Sign out now
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ── Main Dashboard ────────────────────────────────────────────────────────────

export default function MissionControlDashboard({
  user,
  profile,
  onReplayTour,
  onSuggest,
  onSubmitRequest,
}: Props) {
  const navigate = useNavigate();
  const role = profile?.role ?? "free";

  return (
    <div className="flex flex-col gap-6">

      {/* ── Main settings grid ── */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">

        {/* LEFT: Plan + Brand Interests */}
        <div className="flex flex-col gap-5">
          <PlanStatusCard role={role} />
          <BrandInterestsCard userId={user.id} />
        </div>

        {/* MIDDLE: Appearance + Units */}
        <div className="flex flex-col gap-5">
          <AppearanceCard userId={user.id} />
          <UnitPreferencesCard userId={user.id} />
        </div>

        {/* RIGHT: Notifications — spans full width on tablet, 1 col on desktop */}
        <div className="flex flex-col gap-5 md:col-span-2 lg:col-span-1">
          <NotificationsCard />
        </div>
      </div>

      {/* ── Account & Security ── */}
      <AccountSecurityCard userId={user.id} userEmail={user.email ?? ""} />

      {/* ── Quick actions strip ── */}
      <div className="rounded-2xl border border-[var(--color-surface-border)] bg-[var(--color-card)] p-5">
        <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: "#9aab9d" }}>Quick Actions</p>
        <div className="flex flex-wrap gap-2">
          {[
            { icon: "ri-lightbulb-line", label: "Suggest Feature", color: "#e8a020", onClick: onSuggest },
            { icon: "ri-inbox-line", label: "Submit Request", color: "#38bdf8", onClick: onSubmitRequest },
            { icon: "ri-compass-3-line", label: "Replay Tour", color: "#6b7c6e", onClick: onReplayTour },
            { icon: "ri-vip-crown-line", label: "Pricing", color: "#e8a020", to: "/pricing" },
            { icon: "ri-road-map-line", label: "Roadmap", color: "#38bdf8", to: "/roadmap" },
            { icon: "ri-history-line", label: "Changelog", color: "var(--color-learn)", to: "/changelog" },
            { icon: "ri-vip-crown-line", label: "View Pricing", color: "#e8a020", to: "/pricing" },
          ].map((item) => (
            <button
              key={item.label}
              onClick={() => { if (item.onClick) item.onClick(); else if (item.to) navigate(item.to); }}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--color-surface-border)] bg-[var(--color-surface)] hover:bg-[var(--color-surface-muted)] hover:border-[#d0cbc0] transition-all cursor-pointer text-xs font-semibold whitespace-nowrap"
              style={{ color: "var(--color-ink-muted)" }}
            >
              <i className={`${item.icon} text-xs`} style={{ color: item.color }} />
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* ── Danger Zone ── */}
      <DangerZone userId={user.id} userEmail={user.email ?? ""} />
    </div>
  );
}
