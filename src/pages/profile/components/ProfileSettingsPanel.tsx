import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import BrandInterestWidget from "@/pages/profile/components/BrandInterestWidget";
import NotificationPreferences from "@/pages/profile/components/NotificationPreferences";
import RegionPickerModal from "@/pages/profile/components/RegionPickerModal";
import PushNotificationSetup from "@/components/feature/PushNotificationSetup";
import DataExportPanel from "@/pages/profile/components/DataExportPanel";
import { useUnitPreferences, detectTempUnit, detectDistanceUnit } from "@/hooks/useUnitPreferences";
import {
  PALETTES,
  loadSavedPaletteId,
  savePalette,
  applyPalette,
  getActivePalette,
  type SitePalette,
} from "@/lib/palette";
import {
  saveLocaleOverride,
  clearLocaleOverride,
  getSavedLocaleOverride,
  detectLocaleTheme,
} from "@/lib/themeLocale";

// ── Collapsible card shell ──────────────────────────────────────────────────
interface CollapsibleCardProps {
  id?: string;
  icon: string;
  label: string;
  iconColor: string;
  iconBg: string;
  children: React.ReactNode;
  action?: React.ReactNode;
  defaultExpanded?: boolean;
  dataAttr?: string;
  summary?: string;
}

function CollapsibleCard({ id, icon, label, iconColor, iconBg, children, action, defaultExpanded = true, dataAttr, summary }: CollapsibleCardProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);

  return (
    <div
      id={id}
      {...(dataAttr ? { [dataAttr]: "" } : {})}
      className="flex flex-col rounded-2xl border border-[var(--color-surface-border)] bg-[var(--color-card)] overflow-hidden"
    >
      <button
        onClick={() => setExpanded((v) => !v)}
        className="flex items-center gap-3 px-5 py-4 text-left cursor-pointer w-full"
      >
        <div
          className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0"
          style={{ background: iconBg }}
        >
          <i className={`${icon} text-sm`} style={{ color: iconColor }} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>
            {label}
          </p>
          {summary && !expanded && (
            <p className="text-[10px] truncate" style={{ color: "var(--color-ink-faint)" }}>{summary}</p>
          )}
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          {action}
          <i
            className={`text-sm transition-transform ${expanded ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"}`}
            style={{ color: "var(--color-ink-faint)" }}
          />
        </div>
      </button>
      {expanded && (
        <div className="p-5 border-t border-[var(--color-surface-border)]">{children}</div>
      )}
    </div>
  );
}

// ── Plan Card ─────────────────────────────────────────────────────────────────
const PLAN_META: Record<string, {
  name: string; tagline: string; color: string; bg: string; border: string; icon: string;
  features: string[]; nextTier?: string; nextColor?: string; upgradeCta?: string;
}> = {
  free: {
    name: "Scout", tagline: "Explore before you commit",
    color: "var(--color-ink-muted)", bg: "color-mix(in srgb, var(--color-ink-muted) 8%, transparent)", border: "color-mix(in srgb, var(--color-ink-muted) 20%, transparent)", icon: "ri-compass-3-line",
    features: ["Load Planner", "Component Wizard (basic)", "Browse community", "1 system · 10 journal entries"],
    nextTier: "Builder", nextColor: "var(--color-learn)", upgradeCta: "Upgrade to Builder",
  },
  scout: {
    name: "Scout", tagline: "Explore before you commit",
    color: "var(--color-ink-muted)", bg: "color-mix(in srgb, var(--color-ink-muted) 8%, transparent)", border: "color-mix(in srgb, var(--color-ink-muted) 20%, transparent)", icon: "ri-compass-3-line",
    features: ["Load Planner", "Component Wizard (basic)", "Browse community", "1 system · 10 journal entries"],
    nextTier: "Builder", nextColor: "var(--color-learn)", upgradeCta: "Upgrade to Builder",
  },
  builder: {
    name: "Builder", tagline: "Everything you need to build",
    color: "var(--color-learn)", bg: "color-mix(in srgb, var(--color-learn) 8%, transparent)", border: "color-mix(in srgb, var(--color-learn) 20%, transparent)", icon: "ri-hammer-line",
    features: ["All brands (Victron, Redarc…)", "Full wizard + PDF export", "3 saved systems", "Unlimited journal entries"],
    nextTier: "Traveller", nextColor: "#c8860a", upgradeCta: "Upgrade to Traveller",
  },
  traveller: {
    name: "Traveller", tagline: "On the road and off the grid",
    color: "#c8860a", bg: "rgba(200,134,10,0.08)", border: "rgba(200,134,10,0.2)", icon: "ri-road-map-line",
    features: ["Everything in Builder", "Trip planning tools", "Campsite finder", "Live monitoring access"],
    nextTier: "Vanlifer", nextColor: "#e8a020", upgradeCta: "Upgrade to Vanlifer",
  },
  vanlifer: {
    name: "Vanlifer", tagline: "Living the life, off the grid",
    color: "#e8a020", bg: "rgba(232,160,32,0.08)", border: "rgba(232,160,32,0.2)", icon: "ri-vip-crown-line",
    features: ["Everything in Traveller", "Priority support", "Exclusive community features", "Full platform access"],
  },
  outfitter: {
    name: "Builder", tagline: "Everything you need to build",
    color: "var(--color-learn)", bg: "color-mix(in srgb, var(--color-learn) 8%, transparent)", border: "color-mix(in srgb, var(--color-learn) 20%, transparent)", icon: "ri-hammer-line",
    features: ["All brands (Victron, Redarc…)", "Full wizard + PDF export", "3 saved systems", "Unlimited journal entries"],
    nextTier: "Traveller", nextColor: "#c8860a", upgradeCta: "Upgrade to Traveller",
  },
  convoy: {
    name: "Traveller", tagline: "On the road and off the grid",
    color: "#c8860a", bg: "rgba(200,134,10,0.08)", border: "rgba(200,134,10,0.2)", icon: "ri-road-map-line",
    features: ["Everything in Builder", "Trip planning tools", "Campsite finder", "Live monitoring access"],
  },
  pro: {
    name: "Vanlifer", tagline: "Living the life, off the grid",
    color: "#e8a020", bg: "rgba(232,160,32,0.08)", border: "rgba(232,160,32,0.2)", icon: "ri-vip-crown-line",
    features: ["Everything in Traveller", "Priority support", "Exclusive community features", "Full platform access"],
  },
  fleet: {
    name: "Fleet", tagline: "Running the whole fleet",
    color: "#e8a020", bg: "rgba(232,160,32,0.08)", border: "rgba(232,160,32,0.2)", icon: "ri-shield-star-line",
    features: ["Multi-rig dashboard", "Team branding", "Custom domain", "White-glove onboarding"],
  },
  installer: {
    name: "Installer", tagline: "For the pros who build for others",
    color: "#c8860a", bg: "rgba(200,134,10,0.08)", border: "rgba(200,134,10,0.2)", icon: "ri-briefcase-4-line",
    features: ["Unlimited systems", "Client sharing + branded PDFs", "Multi-system dashboard", "Invoice-ready quotes"],
  },
  admin: {
    name: "Admin", tagline: "Full platform access",
    color: "var(--color-learn)", bg: "color-mix(in srgb, var(--color-learn) 8%, transparent)", border: "color-mix(in srgb, var(--color-learn) 20%, transparent)", icon: "ri-shield-user-line",
    features: ["All features unlocked", "Admin dashboard", "User management", "Content moderation"],
  },
};

function PlanCard({ role }: { role: string }) {
  const navigate = useNavigate();
  const plan = PLAN_META[role] ?? PLAN_META.free;
  const [loading, setLoading] = useState(false);
  const { session } = useAuth();

  const handleManageBilling = async () => {
    if (!session || loading) return;
    setLoading(true);
    const portalTab = window.open("about:blank", "_blank");
    try {
      const { data } = await supabase.functions.invoke("stripe-portal", {
        body: { returnUrl: window.location.origin + "/profile" },
      });
      if (data?.url) {
        if (portalTab) portalTab.location.href = data.url;
        else window.location.href = data.url;
      } else {
        if (portalTab) portalTab.close();
        // eslint-disable-next-line no-alert
        alert("Could not open billing portal. Please try again.");
      }
    } catch (e) {
      if (portalTab) portalTab.close();
      // eslint-disable-next-line no-alert
      alert(`Error: ${String(e)}`);
    } finally {
      setLoading(false);
    }
  };

  const isPaid = ["convoy", "pro", "installer"].includes(role);

  return (
    <CollapsibleCard
      id="plan-card"
      icon={plan.icon}
      label="Your Plan"
      iconColor={plan.color}
      iconBg={plan.bg}
      summary={`${plan.name} — ${plan.tagline}`}
    >
      <div className="flex flex-col gap-3">
        <div
          className="flex items-center gap-3 p-3 rounded-xl border"
          style={{ background: plan.bg, borderColor: plan.border }}
        >
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-extrabold" style={{ color: plan.color }}>
                {plan.name}
              </span>
              <span
                className="text-[9px] font-black px-1.5 py-0.5 rounded-full uppercase tracking-wider"
                style={{ background: plan.bg, color: plan.color, border: `1px solid ${plan.border}` }}
              >
                Current
              </span>
            </div>
            <p className="text-[11px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>
              {plan.tagline}
            </p>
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
        {isPaid && (
          <button
            onClick={handleManageBilling}
            disabled={loading}
            className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl text-xs font-bold text-white transition-all cursor-pointer whitespace-nowrap disabled:opacity-60"
            style={{ background: "#e8a020" }}
          >
            {loading ? (
              <><i className="ri-loader-4-line animate-spin text-xs" />Opening portal…</>
            ) : (
              <><i className="ri-bank-card-line text-xs" />Manage subscription</>
            )}
          </button>
        )}
      </div>
    </CollapsibleCard>
  );
}

// ── Helper: clear all theme dismissals ────────────────────────────────────────
function clearAllThemeDismissals(): number {
  const keys = Object.keys(localStorage);
  let count = 0;
  keys.forEach((k) => {
    if (k.startsWith("offgrid_theme_prompt_dismissed_")) {
      localStorage.removeItem(k);
      count++;
    }
  });
  return count;
}

// ── Appearance Card ───────────────────────────────────────────────────────────
function AppearanceCard({ userId }: { userId: string }) {
  const [palette, setPalette] = useState<SitePalette>(getActivePalette);
  const [showModal, setShowModal] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [dismissedCount, setDismissedCount] = useState<number>(() => {
    return Object.keys(localStorage).filter((k) =>
      k.startsWith("offgrid_theme_prompt_dismissed_")
    ).length;
  });
  const { user } = useAuth();

  const override = getSavedLocaleOverride();
  const isManual = override !== null;
  const autoTheme = detectLocaleTheme();

  useEffect(() => {
    if (!user) return;
    supabase
      .from("profiles")
      .select("theme_palette")
      .eq("id", user.id)
      .maybeSingle()
      .then(({ data }) => {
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

  function handleClearDismissals() {
    const count = clearAllThemeDismissals();
    setDismissedCount(0);
    setToastMsg(count > 0 ? `${count} dismissed theme${count !== 1 ? "s" : ""} cleared — region prompts will show again` : "No dismissed themes to clear");
    setTimeout(() => setToastMsg(null), 3500);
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
      <CollapsibleCard
        id="appearance-card"
        icon="ri-palette-line"
        label="Appearance"
        iconColor={palette.build}
        iconBg={`color-mix(in srgb, ${palette.build} 9%, transparent)`}
        action={saving ? <i className="ri-loader-4-line animate-spin text-xs" style={{ color: "var(--color-ink-faint)" }} /> : undefined}
        summary={`${palette.name} — ${isManual ? "Manual override" : `Auto: ${autoTheme.regionLabel}`}`}
      >
        <div className="flex flex-col gap-4">
          <div
            className="flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-all hover:opacity-90"
            style={{ background: `color-mix(in srgb, ${palette.build} 5%, transparent)`, borderColor: `color-mix(in srgb, ${palette.build} 15%, transparent)` }}
            onClick={() => setShowModal(true)}
          >
            <div className="flex items-center gap-1.5 flex-shrink-0">
              <div className="w-5 h-5 rounded-full border-2 border-white" style={{ background: palette.learn }} />
              <div className="w-5 h-5 rounded-full border-2 border-white" style={{ background: palette.build }} />
              <div className="w-5 h-5 rounded-full border-2 border-white" style={{ background: palette.connect }} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold truncate" style={{ color: "var(--color-ink)" }}>{palette.name}</p>
              <p className="text-[10px] truncate" style={{ color: "var(--color-ink-faint)" }}>
                {isManual ? "Manual override active" : `Auto-detected: ${autoTheme.regionLabel}`}
              </p>
            </div>
            <i className="ri-arrow-right-s-line text-sm flex-shrink-0" style={{ color: "var(--color-ink-faint)" }} />
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setShowModal(true)}
              className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold transition-all cursor-pointer whitespace-nowrap"
              style={{ background: "var(--color-surface)", borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }}
            >
              <i className="ri-global-line text-xs" />
              Change Region
            </button>
            <button
              onClick={resetToAuto}
              disabled={!isManual}
              className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold transition-all cursor-pointer whitespace-nowrap disabled:opacity-40"
              style={{ background: "var(--color-surface)", borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }}
            >
              <i className="ri-refresh-line text-xs" />
              {isManual ? "Reset to Auto" : "Auto-detect"}
            </button>
          </div>

          <div
            className="flex items-center justify-between p-3 rounded-xl border"
            style={{ background: "var(--color-surface)", borderColor: "var(--color-border)" }}
          >
            <div className="flex items-center gap-2 min-w-0">
              <i className="ri-refresh-line text-xs flex-shrink-0" style={{ color: "var(--color-ink-faint)" }} />
              <div className="min-w-0">
                <p className="text-xs font-semibold" style={{ color: "var(--color-ink)" }}>Region theme prompts</p>
                <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                  {dismissedCount > 0
                    ? `${dismissedCount} region${dismissedCount !== 1 ? "s" : ""} dismissed — re-prompt after 30 days`
                    : "Will prompt when you pick a new region"}
                </p>
              </div>
            </div>
            <button
              onClick={handleClearDismissals}
              disabled={dismissedCount === 0}
              className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-[11px] font-semibold transition-all cursor-pointer whitespace-nowrap disabled:opacity-40 flex-shrink-0 ml-2"
              style={{ background: `color-mix(in srgb, ${palette.build} 7%, transparent)`, color: palette.build, border: `1px solid color-mix(in srgb, ${palette.build} 15%, transparent)` }}
            >
              <i className="ri-eraser-line text-[11px]" />
              Clear
            </button>
          </div>

          {toastMsg && (
            <div
              className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold"
              style={{ background: `color-mix(in srgb, ${palette.build} 10%, transparent)`, border: `1px solid color-mix(in srgb, ${palette.build} 15%, transparent)`, color: palette.build }}
            >
              <i className="ri-check-line text-xs" />
              {toastMsg}
            </div>
          )}
        </div>
      </CollapsibleCard>
    </>
  );
}

// ── Units Card ────────────────────────────────────────────────────────────────
function UnitsCard({ userId }: { userId: string }) {
  const { prefs, updatePrefs, saving } = useUnitPreferences(userId);
  const detectedTemp = detectTempUnit();
  const detectedDistance = detectDistanceUnit();

  return (
    <CollapsibleCard
      id="settings-units"
      icon="ri-settings-4-line"
      label="Units & Locale"
      iconColor="var(--color-ink-muted)"
      iconBg="color-mix(in srgb, var(--color-ink-muted) 12%, transparent)"
      action={saving ? <i className="ri-loader-4-line animate-spin text-xs" style={{ color: "var(--color-ink-faint)" }} /> : undefined}
      summary={prefs.temperature === "auto" ? `Auto (${detectedTemp === "celsius" ? "°C" : "°F"} / ${detectedDistance === "metric" ? "km" : "mi"})` : `${prefs.temperature === "celsius" ? "°C" : "°F"} / ${prefs.distance === "metric" ? "km" : "mi"}`}
    >
      <div className="flex flex-col gap-4">
        <div>
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-1.5">
              <i className="ri-temp-hot-line text-xs" style={{ color: "var(--color-warning)" }} />
              <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Temperature</p>
            </div>
            {prefs.temperature === "auto" && (
              <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
                Detected: <span className="font-semibold" style={{ color: "var(--color-warning)" }}>{detectedTemp === "celsius" ? "°C" : "°F"}</span>
              </span>
            )}
          </div>
          <div className="flex gap-1.5">
            {(["auto", "celsius", "fahrenheit"] as const).map((opt) => (
              <button
                key={opt}
                onClick={() => updatePrefs({ temperature: opt })}
                className="flex-1 py-2 rounded-lg border text-xs font-semibold transition-all cursor-pointer whitespace-nowrap"
                style={prefs.temperature === opt
                  ? { background: "color-mix(in srgb, var(--color-warning) 10%, transparent)", borderColor: "color-mix(in srgb, var(--color-warning) 35%, transparent)", color: "var(--color-warning)" }
                  : { background: "var(--color-surface)", borderColor: "var(--color-border)", color: "var(--color-ink-faint)" }}
              >
                {opt === "auto" ? "Auto" : opt === "celsius" ? "°C" : "°F"}
              </button>
            ))}
          </div>
        </div>
        <div>
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-1.5">
              <i className="ri-ruler-line text-xs" style={{ color: "#38bdf8" }} />
              <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Distance</p>
            </div>
            {prefs.distance === "auto" && (
              <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
                Detected: <span className="font-semibold" style={{ color: "#38bdf8" }}>{detectedDistance === "metric" ? "km" : "mi"}</span>
              </span>
            )}
          </div>
          <div className="flex gap-1.5">
            {(["auto", "metric", "imperial"] as const).map((opt) => (
              <button
                key={opt}
                onClick={() => updatePrefs({ distance: opt })}
                className="flex-1 py-2 rounded-lg border text-xs font-semibold transition-all cursor-pointer whitespace-nowrap"
                style={prefs.distance === opt
                  ? { background: "color-mix(in srgb, #38bdf8 8%, transparent)", borderColor: "color-mix(in srgb, #38bdf8 30%, transparent)", color: "#0ea5e9" }
                  : { background: "var(--color-surface)", borderColor: "var(--color-border)", color: "var(--color-ink-faint)" }}
              >
                {opt === "auto" ? "Auto" : opt === "metric" ? "km / m" : "mi / ft"}
              </button>
            ))}
          </div>
        </div>
      </div>
    </CollapsibleCard>
  );
}

// ── Push Notifications Card ───────────────────────────────────────────────────
function PushCard() {
  return (
    <CollapsibleCard
      id="settings-push"
      icon="ri-notification-badge-line"
      label="Push Notifications"
      iconColor="#f97316"
      iconBg="color-mix(in srgb, #f97316 10%, transparent)"
      summary="Browser push notification setup"
    >
      <PushNotificationSetup mode="full" />
    </CollapsibleCard>
  );
}

// ── Main export ───────────────────────────────────────────────────────────────
interface Props {
  userId: string;
  role: string;
}

export default function ProfileSettingsPanel({ userId, role }: Props) {
  return (
    <div className="flex flex-col gap-4">
      {/* Group 1: Plan & Appearance */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <PlanCard role={role} />
        <AppearanceCard userId={userId} />
      </div>

      {/* Group 2: Units & Push */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <UnitsCard userId={userId} />
        <PushCard />
      </div>

      {/* Group 3: Brand Interests */}
      <div id="settings-brand" data-brand-interests>
        <CollapsibleCard
          icon="ri-building-line"
          label="Brand Interests"
          iconColor="#e8a020"
          iconBg="color-mix(in srgb, #e8a020 12%, transparent)"
          summary="Customise your brand preferences and recommendations"
        >
          <BrandInterestWidget userId={userId} />
        </CollapsibleCard>
      </div>

      {/* Group 4: Notifications */}
      <div id="settings-notifications" data-notifications-card>
        <CollapsibleCard
          icon="ri-notification-3-line"
          label="In-App & Email Notifications"
          iconColor="var(--color-learn)"
          iconBg="color-mix(in srgb, var(--color-learn) 12%, transparent)"
          summary="Manage what you get notified about and how"
        >
          <NotificationPreferences />
        </CollapsibleCard>
      </div>

      {/* Group 5: Data Export */}
      <div id="settings-export" data-export-card>
        <CollapsibleCard
          icon="ri-download-line"
          label="Data Export"
          iconColor="var(--color-ink-muted)"
          iconBg="color-mix(in srgb, var(--color-ink-muted) 12%, transparent)"
          summary="Download your data in portable formats"
        >
          <DataExportPanel />
        </CollapsibleCard>
      </div>
    </div>
  );
}