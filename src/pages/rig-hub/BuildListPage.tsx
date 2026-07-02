// ── My Rigs — Full redesign v5 ──
// Brand color: var(--color-build) — warm amber/gold for the rigs hub
// Cards: Rich visual banners, health glows, component chips, category progress
// Sidebar: Fleet stats, quick actions, upgrade nudges, activity feed, tips, community
// Empty state: Hero banner, sample previews, compelling CTAs

import { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import HubShell from "@/components/feature/HubShell";
import RigsListSkeleton from "@/components/base/RigsListSkeleton";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import {
  OffGridSystem, LocationProfile, SYSTEM_TYPE_META, getDisplayName,
  loadAllSystemsAsync,
  loadLocationProfilesAsync,
  getActiveSystemId, setActiveSystemId,
  deleteSystemAsync,
  cloneSystemAsync,
  upsertSystemAsync,
  upsertLocationProfileAsync,
  clearAllRigLocalStorage,
  createRigFromTemplateAsync,
  normalizeSystem,
  loadDeletedSystemsAsync,
  restoreSystemAsync,
} from "@/lib/systemData";
import { loadAllLoadProfiles } from "@/pages/rig-hub/loads/data";
import NewRigWizard from "@/components/feature/NewRigWizard";
import { generatePreviewFromWattData, type WattOnboardingData } from "@/lib/sampleSystemGenerator";
import { upsertSystem, upsertLocationProfile } from "@/lib/systemData";
import { useUserTier } from "@/hooks/useUserTier";
import DeleteSystemModal from "@/components/feature/DeleteSystemModal";
import RigModalShell from "@/components/feature/RigModalShell";
import ContextualUpgradePrompt from "@/components/feature/ContextualUpgradePrompt";
import { useFoundingBuilderSpots } from "@/hooks/useFoundingBuilderSpots";
import { safeParseJson } from "@/lib/safeStorage";
import { supabase } from "@/lib/supabase";
import { getHealthScore } from "./lib/healthScore";
import RigCard from "./components/RigCard";
import RigsSidebar from "./components/RigsSidebar";
import RigsEmptyState from "./components/RigsEmptyState";
import { useResourceLimit } from "@/hooks/useFeatureAccess";
import { useResourceCounts } from "@/hooks/useResourceCounts";
import LimitBanner, { LimitGate } from "@/components/feature/LimitBanner";
import PageHelpDrawer from "@/components/feature/PageHelpDrawer";
import type { PageHelpContent } from "@/components/feature/PageHelpDrawer";


// ── Draft Notice Card ──────────────────────────────────────────────────────
interface DraftInfo {
  mode: string;
  selectedType?: string;
  selectedRegionId?: string;
  step?: string;
  savedAt?: string;
}

const DRAFT_TYPE_LABELS: Record<string, string> = {
  van: "Van / Campervan", rv: "Motorhome / RV", caravan: "Caravan",
  truck: "4WD / Truck", cabin: "Off-Grid Cabin", marine: "Boat",
  skoolie: "Skoolie / Bus", camper_trailer: "Camper Trailer", rooftop_tent: "Rooftop Tent",
};

async function loadDraftFromSupabase(): Promise<DraftInfo | null> {
  try {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user?.id) return null;
    const { data, error } = await supabase
      .from("draft_rigs")
      .select("wizard_data, updated_at")
      .eq("user_id", session.user.id)
      .maybeSingle();
    if (error || !data) return null;
    const wd = data.wizard_data as Record<string, unknown>;
    if (!wd?.mode) return null;
    return {
      mode: wd.mode as string,
      selectedType: wd.selectedType as string | undefined,
      selectedRegionId: wd.selectedRegionId as string | undefined,
      step: wd.step as string | undefined,
      savedAt: data.updated_at as string | undefined,
    };
  } catch { return null; }
}

async function loadDraftFromLocal(): Promise<DraftInfo | null> {
  // Try localStorage first
  try {
    const raw = localStorage.getItem("offgrid_guest_wizard_draft");
    if (raw) {
      const parsed = JSON.parse(raw) as DraftInfo;
      if (parsed?.mode) return parsed;
    }
  } catch { /* ignore */ }
  // Try IndexedDB
  try {
    return await new Promise((resolve) => {
      const request = indexedDB.open("offgrid_wizard_drafts", 1);
      request.onsuccess = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains("drafts")) { resolve(null); return; }
        const tx = db.transaction("drafts", "readonly");
        const store = tx.objectStore("drafts");
        const getReq = store.get("wizard_draft");
        getReq.onsuccess = () => {
          const record = getReq.result;
          resolve(record?.value?.mode ? record.value as DraftInfo : null);
        };
        getReq.onerror = () => resolve(null);
      };
      request.onerror = () => resolve(null);
    });
  } catch { return null; }
}

async function loadDraft(): Promise<DraftInfo | null> {
  // Supabase draft takes priority (most up-to-date)
  const supabaseDraft = await loadDraftFromSupabase();
  if (supabaseDraft) return supabaseDraft;
  return loadDraftFromLocal();
}

function DraftNoticeCard({ onContinue, onStartNew, onClearDraft }: { onContinue: () => void; onStartNew: () => void; onClearDraft?: () => void }) {
  const [draft, setDraft] = useState<DraftInfo | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    loadDraft().then((d) => { if (d) setDraft(d); });
  }, []);

  if (!draft || dismissed) return null;

  const rigLabel = draft.selectedType ? (DRAFT_TYPE_LABELS[draft.selectedType] ?? draft.selectedType) : "New rig";

  return (
    <div className="rounded-2xl border overflow-hidden mb-6" style={{ background: "var(--color-card)", borderColor: "color-mix(in srgb, var(--color-learn) 30%, var(--color-border))" }}>
      <div className="px-4 py-3 flex items-center gap-3" style={{ background: "color-mix(in srgb, var(--color-learn) 8%, var(--color-surface))" }}>
        <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-learn) 15%, var(--color-surface))" }}>
          <i className="ri-draft-line text-sm" style={{ color: "var(--color-learn)" }} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>You have a rig in progress</p>
          <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
            <strong>{rigLabel}</strong> — your draft is saved and ready to continue
          </p>
        </div>
        <button onClick={() => setDismissed(true)} className="w-6 h-6 flex items-center justify-center rounded-md cursor-pointer" style={{ color: "var(--color-ink-faint)" }}>
          <i className="ri-close-line text-xs" />
        </button>
      </div>
      <div className="px-4 py-3 flex items-center gap-3">
        <button
          onClick={onContinue}
          className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap"
          style={{ background: "var(--color-learn)" }}
        >
          <i className="ri-arrow-right-circle-line" /> Continue building
        </button>
        <button
          onClick={onStartNew}
          className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold border cursor-pointer whitespace-nowrap"
          style={{ borderColor: "var(--color-border)", color: "var(--color-ink-muted)", background: "var(--color-surface)" }}
        >
          Start a new rig
        </button>
        {onClearDraft && (
          <button
            onClick={onClearDraft}
            className="text-[11px] cursor-pointer underline ml-auto"
            style={{ color: "var(--color-ink-faint)" }}
          >
            Clear draft
          </button>
        )}
      </div>
    </div>
  );
}

// ── Add Another Rig Card ──────────────────────────────────────────────────
function AddAnotherRigCard({
  onStartNew, hasSystems,
}: { onStartNew: () => void; onBrowseComponents?: () => void; hasSystems: boolean; }) {
  return (
    <div
      className="rounded-2xl border-2 border-dashed p-8 flex flex-col items-center justify-center gap-4 min-h-[280px] w-full cursor-pointer transition-all hover:border-[var(--color-build)]/40"
      style={{ borderColor: "var(--color-surface-border)", color: "var(--color-ink-faint)", background: "var(--color-card)" }}
      onClick={onStartNew}
    >
      <div className="w-12 h-12 flex items-center justify-center rounded-xl" style={{ background: "var(--color-surface-subtle)" }}>
        <i className="ri-add-line text-xl" style={{ color: "var(--color-build)" }} />
      </div>
      <div className="text-center">
        <p className="text-sm font-semibold" style={{ color: "var(--color-ink-muted)" }}>
          {hasSystems ? "Build with another system" : "Add another rig"}
        </p>
        <p className="text-[11px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>van, cabin, boat, shed...</p>
      </div>
    </div>
  );
}

// ── Rig Limit Prompt ──
function RigLimitPrompt() {
  const spotsRemaining = useFoundingBuilderSpots();
  return (
    <ContextualUpgradePrompt
      context="rig_limit"
      spotsRemaining={spotsRemaining}
      onDismiss={() => {}}
      compact={false}
    />
  );
}

// ── Guest-safe load: purge stale localStorage when no user is present ───────
function loadAndPurgeForGuest(): OffGridSystem[] {
  clearAllRigLocalStorage();
  return [];
}

const TABS = [{ id: "rigs", label: "My Rig", icon: "ri-tools-line" }];

// ── Main Page ──
export default function BuildListPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [systems, setSystems] = useState<OffGridSystem[]>([]);
  const [locationProfiles, setLocationProfiles] = useState<LocationProfile[]>([]);
  const [activeSystemId, setActiveSystemIdState] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("rigs");
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [setActiveConfirmId, setSetActiveConfirmId] = useState<string | null>(null);
  const [draftForAddCard, setDraftForAddCard] = useState<DraftInfo | null>(null);
  const [deleteConfirmed, setDeleteConfirmed] = useState(false);
  const [helpDrawerOpen, setHelpDrawerOpen] = useState(false);

  const rigsHelpContent: PageHelpContent = {
    title: "My Rigs",
    subtitle: "Manage, compare and upgrade all your off-grid systems",
    icon: "ri-tools-line",
    color: "var(--color-build)",
    overview: "Your Rigs page is the home base for every off-grid system you own or plan to build. Each rig card shows your system health, components, and live monitoring data. Open any rig to access the full Rig Hub — loads, solar forecasts, wiring, maintenance, and more.",
    steps: [
      {
        num: "1",
        icon: "ri-add-circle-line",
        title: "Create a new rig",
        desc: "Hit \"+ New Rig\" to launch the rig wizard. Takes about 3 minutes to size your battery, solar, and loads.",
      },
      {
        num: "2",
        icon: "ri-focus-3-line",
        title: "Set an active rig",
        desc: "Your active rig drives Watt AI, solar forecasts, and trip planning. Tap the three-dot menu on any card → Set Active to switch.",
      },
      {
        num: "3",
        icon: "ri-heart-pulse-line",
        title: "Monitor system health",
        desc: "Each card shows a health badge — green means all good, amber means something needs attention. Tap the card to see what's holding your score back.",
      },
      {
        num: "4",
        icon: "ri-delete-bin-line",
        title: "Deleted a rig by mistake?",
        desc: "Scroll to the bottom of this page and expand \"Recently Deleted\". Rigs can be restored within 30 days.",
      },
      {
        num: "5",
        icon: "ri-file-copy-line",
        title: "Duplicate a rig",
        desc: "Use the three-dot menu → Duplicate to copy a rig setup. Great for testing different configurations.",
      },
    ],
    tips: [
      {
        icon: "ri-lightbulb-line",
        text: "Add a location profile to each rig to unlock accurate solar yield, seasonal performance, and battery autonomy calculations.",
        type: "success",
      },
      {
        icon: "ri-information-line",
        text: "When you delete a rig, child data (journal entries, loads, quotes) is permanently removed immediately. The rig itself is restorable from Recently Deleted within 30 days.",
        type: "info",
      },
    ],
    relatedLinks: [
      { label: "Solar Forecast", to: "/solar-forecast", icon: "ri-sun-line" },
      { label: "Battery Bank Sizer", to: "/battery-bank", icon: "ri-battery-2-charge-line" },
      { label: "Community Rigs", to: "/community-rigs", icon: "ri-group-line" },
    ],
  };

  // Load draft info for the "Add another rig" card awareness (Supabase + local)
  useEffect(() => {
    loadDraft().then((d) => { if (d) setDraftForAddCard(d); });
  }, [user]);

  // Search / sort / filter
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<"name" | "health" | "updated">("updated");
  const [filterType, setFilterType] = useState<string | null>(null);

  // Menu + edit
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);
  const [editingNameId, setEditingNameId] = useState<string | null>(null);
  const [editingNameValue, setEditingNameValue] = useState("");

  // Close menu on outside click
  useEffect(() => {
    if (!menuOpenId) return;
    const handler = () => setMenuOpenId(null);
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [menuOpenId]);

  // Preview mode
  const isPreviewParam = searchParams.get("preview") === "true";
  const [previewHandled, setPreviewHandled] = useState(false);

  useEffect(() => {
    if (!isPreviewParam || previewHandled) return;
    setPreviewHandled(true);
    try {
      const raw = sessionStorage.getItem("watt_preview_data");
      if (!raw) return;
      const wattData = safeParseJson(raw, null) as WattOnboardingData | null;
      if (!wattData) return;
      const { system, locations } = generatePreviewFromWattData(wattData);
      upsertSystem(system);
      setActiveSystemId(system.id);
      for (const loc of locations) upsertLocationProfile(loc);
      navigate(`/rigs/${system.id}?preview=true`, { replace: true });
    } catch { /* ignore */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPreviewParam]);

  // FTUE wizard
  const [showRigWizard, setShowRigWizard] = useState(false);
  const wizardOpenedRef = useRef(false);

  useEffect(() => {
    if (wizardOpenedRef.current) return;
    const urlSaysOnboarding = searchParams.get("onboarding") === "true";
    const flagSaysSignup = sessionStorage.getItem("offgrid_from_signup") === "1";
    if (!urlSaysOnboarding && !flagSaysSignup) return;
    const timer = setTimeout(() => {
      wizardOpenedRef.current = true;
      setShowRigWizard(true);
      try { sessionStorage.removeItem("offgrid_from_signup"); } catch { /* noop */ }
    }, 300);
    return () => clearTimeout(timer);
  }, [searchParams]);

  const handleRigWizardComplete = useCallback(() => {
    setShowRigWizard(false);
    load();
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      // GUEST USERS: Never show stale localStorage rigs.
      // If not signed in, force empty state immediately.
      if (!user) {
        setSystems([]);
        setLocationProfiles([]);
        setActiveSystemIdState(null);
        setLoading(false);
        return;
      }

      const TIMEOUT_MS = 5000;
      const [s, p] = await Promise.race([
        Promise.all([loadAllSystemsAsync(user.id), loadLocationProfilesAsync()]),
        new Promise<[OffGridSystem[], LocationProfile[]]>((resolve) =>
          setTimeout(() => {
            console.warn("[BuildListPage] load() timed out — getSession() likely hung");
            resolve([[], []]);
          }, TIMEOUT_MS)
        ),
      ]);
      setSystems(s);
      setLocationProfiles(p);
      const activeId = getActiveSystemId() ?? s[0]?.id ?? null;
      setActiveSystemIdState(activeId);
    } catch {
      showToast("Couldn't load rigs", "error");
    } finally {
      setLoading(false);
    }
  }, [showToast, user]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    const handler = () => navigate("/new-rig");
    window.addEventListener("offgrid:open-create-rig", handler);
    window.addEventListener("offgrid:open-create-build", handler);
    return () => {
      window.removeEventListener("offgrid:open-create-rig", handler);
      window.removeEventListener("offgrid:open-create-build", handler);
    };
  }, []);

  const { tier, isLoading: tierLoading } = useUserTier();
  const isScout = !tierLoading && tier === "scout";
  const canCreateMoreRigs = !isScout || systems.length === 0;

  // Resource limit tracking for limit banner
  const resourceCounts = useResourceCounts();
  const resourceLimit = useResourceLimit("systems", resourceCounts.systems);
  const showLimitBanner = !resourceLimit.withinLimit || resourceLimit.percentUsed >= 80;
  const atLimit = !resourceLimit.withinLimit;

  const handleSetActive = (id: string) => {
    // Show confirmation modal instead of immediate switch
    setSetActiveConfirmId(id);
  };

  const confirmSetActive = async (id: string) => {
    setActiveSystemId(id);
    setActiveSystemIdState(id);
    setSetActiveConfirmId(null);
    // Broadcast so all consumers (nav, Watt, etc.) update immediately
    const { broadcastActiveRigChange } = await import("@/hooks/useActiveRig");
    broadcastActiveRigChange(id);
    // Check if the new rig has a different region palette and apply it
    const newRig = systems.find((s) => s.id === id);
    const newLoc = locationProfiles.find((p) => p.systemId === id) ?? null;
    if (newRig && newLoc?.paletteId) {
      const { savePalette } = await import("@/lib/palette");
      savePalette(newLoc.paletteId, newLoc.lat ?? null);
      window.dispatchEvent(new StorageEvent("storage", {
        key: "offgrid-palette",
        newValue: newLoc.paletteId,
        storageArea: localStorage,
      }));
    }
    showToast("Active rig changed", "success");
  };

  const handleDeleteRig = async (id: string, newActiveRigId?: string, newHomeRigId?: string, switchTheme?: string) => {
    try {
      await deleteSystemAsync(id);
      // Apply theme change if requested
      if (switchTheme) {
        const { savePalette, applyPalette, resolvePaletteById } = await import("@/lib/palette");
        const palette = resolvePaletteById(switchTheme);
        if (palette) {
          savePalette(switchTheme);
          applyPalette(palette);
          window.dispatchEvent(new StorageEvent("storage", {
            key: "offgrid-palette",
            newValue: switchTheme,
            storageArea: localStorage,
          }));
        }
      }
      showToast("Rig deleted", "success");
      load();
      if (activeSystemId === id) {
        const remaining = systems.filter((s) => s.id !== id);
        const nextId = newActiveRigId || (remaining[0]?.id ?? null);
        setActiveSystemIdState(nextId);
        if (nextId) setActiveSystemId(nextId);
      }
    } catch {
      showToast("Couldn't delete rig — try again", "error");
    }
  };

  const handleStartEditName = (system: OffGridSystem) => {
    setEditingNameId(system.id);
    setEditingNameValue(system.name ?? "");
  };

  const handleSaveName = async (system: OffGridSystem) => {
    const trimmed = editingNameValue.trim();
    if (!trimmed || trimmed === (system.name ?? "")) {
      setEditingNameId(null);
      return;
    }
    try {
      await upsertSystemAsync({ ...system, name: trimmed, updatedAt: new Date().toISOString() });
      showToast(`Renamed to "${trimmed}"`, "success");
      setSystems((prev) => prev.map((s) => s.id === system.id ? { ...s, name: trimmed } : s));
    } catch {
      showToast("Couldn't rename", "error");
    } finally {
      setEditingNameId(null);
    }
  };

  const handleCloneRig = async (system: OffGridSystem) => {
    try {
      const cloned = await cloneSystemAsync(system, user?.id);
      showToast(`Duplicated as "${cloned.name}"`, "success");
      // Just reload the rig list — no wizard launch
      load();
    } catch {
      showToast("Couldn't duplicate", "error");
    }
  };

  const handleUseTemplate = async (sampleRig: { type: string; name: string; desc: string; image: string; health: number; components: import("@/lib/systemData").ExistingComponents; voltage: number }) => {
    if (!user) {
      showToast("Sign in to create a rig from a template", "info");
      navigate("/sign-in");
      return;
    }
    try {
      const partial: Partial<OffGridSystem> = {
        type: sampleRig.type as import("@/lib/systemData").SystemType,
        voltage: sampleRig.voltage,
        existingComponents: sampleRig.components,
        name: sampleRig.name,
      };
      const source = normalizeSystem(partial);
      const newRig = await createRigFromTemplateAsync(source, `My ${sampleRig.name}`, user.id);
      showToast(`Created "${newRig.name}" — add your loads & location next`, "success");
      setActiveSystemId(newRig.id);
      navigate(`/rigs/${newRig.id}`);
    } catch {
      showToast("Couldn't create rig from template", "error");
    }
  };

  const getActiveLocation = (system: OffGridSystem) =>
    locationProfiles.find((p) => p.id === system.activeLocationProfileId)
    ?? locationProfiles.find((p) => p.systemId === system.id)
    ?? null;

  const isEmpty = systems.length === 0 && !loading;

  // Guest state: no systems, show empty state + sample previews
  const isGuest = !user;

  // Filtered + sorted
  const filteredSystems = systems
    .filter((s) => {
      const q = searchQuery.toLowerCase();
      const nameMatch = !q || (s.name ?? "").toLowerCase().includes(q) || s.type.toLowerCase().includes(q);
      const typeMatch = !filterType || s.type === filterType;
      return nameMatch && typeMatch;
    })
    .sort((a, b) => {
      if (sortBy === "name") return (a.name ?? "").localeCompare(b.name ?? "");
      if (sortBy === "health") {
        const aScore = getHealthScore(a, getActiveLocation(a)).score;
        const bScore = getHealthScore(b, getActiveLocation(b)).score;
        return bScore - aScore;
      }
      return new Date(b.updatedAt ?? b.createdAt ?? 0).getTime() - new Date(a.updatedAt ?? a.createdAt ?? 0).getTime();
    });

  const uniqueTypes = [...new Set(systems.map((s) => s.type))];

  const hubTagline = "Manage, compare and upgrade your rigs";

  if (loading) {
    return <RigsListSkeleton />;
  }

  if (isGuest) {
    return (
      <div className="flex flex-col min-h-screen" style={{ background: "var(--page-bg)" }}>
        <div className="px-6 py-8">
          <RigsEmptyState
            onCreateNew={() => navigate("/new-rig")}
            onExplore={() => navigate("/community-hub")}
            onUseTemplate={handleUseTemplate}
          />
        </div>
      </div>
    );
  }

  return (
    <>
      {showRigWizard && (
        <div className="fixed inset-0 z-[300]" style={{ background: "var(--color-surface)" }}>
          <NewRigWizard onComplete={handleRigWizardComplete} />
        </div>
      )}

      <HubShell
        hubName="Rig"
        hubTagline={hubTagline}
        hubColor="var(--color-build)"
        hubIcon="ri-tools-line"
        tabs={TABS}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        heroCTA={canCreateMoreRigs ? {
          label: "New Rig",
          onClick: () => navigate("/new-rig"),
          icon: "ri-add-line",
        } : undefined}
        heroSecondaryCTA={{
          label: "",
          onClick: () => setHelpDrawerOpen(true),
          icon: "ri-question-line",
        }}
        rightSidebar={
          systems.length > 0
            ? (
              <RigsSidebar
                systems={systems}
                locationProfiles={locationProfiles}
              />
            )
            : undefined
        }
        seoTitle="My Rig — All Your Off-Grid Rigs | DIY Off-Grid Advisor"
        seoDescription="Manage all your off-grid solar rigs in one place. Track components, loads, health scores, and plan your next adventure."
        seoKeywords="off-grid rigs, solar system management, rig hub, vanlife electrical, campervan build tracker"
        canonical="/rigs"
        heroStats={systems.length > 0 ? [
          { label: "rigs", value: systems.length, icon: "ri-tools-line" },
          { label: "active", value: activeSystemId ? "1" : "None", icon: "ri-focus-3-line" },
          { label: "types", value: uniqueTypes.length, icon: "ri-stack-line" },
        ] : undefined}

      >
        {/* Limit banner — shows when near or at limit */}
        {user && showLimitBanner && (
          <LimitBanner
            resource="systems"
            overrideCount={resourceCounts.systems}
            variant="banner"
            onUpgrade={() => navigate("/pricing")}
            actionLabel="Upgrade to Builder"
          />
        )}

        {/* Save preview banner */}
        {user && !loading && systems.length === 0 && (() => {
          try {
            const raw = sessionStorage.getItem("watt_preview_data");
            if (!raw) return null;
            const preview = safeParseJson(raw, null) as { name?: string; sizing?: unknown } | null;
            if (!preview?.name) return null;
            return (
              <div className="rounded-2xl border p-5 mb-6" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "var(--color-surface-subtle)" }}>
                    <i className="ri-save-3-line text-lg" style={{ color: "var(--color-build)" }} />
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>Save your preview rig</p>
                    <p className="text-xs mb-3" style={{ color: "var(--color-ink-muted)" }}>
                      &ldquo;{preview.name}&rdquo; &mdash; sized before you signed up. Keep it?
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={async () => {
                          try {
                            const { system, locations } = generatePreviewFromWattData(preview);
                            await upsertSystemAsync(system);
                            setActiveSystemId(system.id);
                            for (const loc of locations) await upsertLocationProfileAsync(loc);
                            sessionStorage.removeItem("watt_preview_data");
                            showToast(`${preview.name} saved!`, "success");
                            load();
                          } catch { showToast("Couldn't save", "error"); }
                        }}
                        className="px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap"
                        style={{ background: "var(--color-build)" }}
                      >
                        Save it
                      </button>
                      <button
                        onClick={() => sessionStorage.removeItem("watt_preview_data")}
                        className="px-4 py-2 rounded-xl text-xs font-medium cursor-pointer whitespace-nowrap"
                        style={{ color: "var(--color-ink-muted)" }}
                      >
                        Dismiss
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          } catch { return null; }
        })()}

        {loading ? (
          <div className="flex items-center justify-center py-24">
            <i className="ri-loader-4-line text-2xl animate-spin" style={{ color: "var(--color-build)" }} />
          </div>
        ) : isEmpty ? (
          <RigsEmptyState onBuild={() => navigate("/new-rig")} onUseTemplate={handleUseTemplate} />
        ) : (
          <>
            {/* Draft in progress notice */}
            {user && (
              <DraftNoticeCard
                onContinue={() => navigate("/new-rig")}
                onStartNew={() => {
                  if (window.confirm("Starting a new rig will permanently delete your current draft. Continue?")) {
                    try { localStorage.removeItem("offgrid_guest_wizard_draft"); } catch { /* ignore */ }
                    navigate("/new-rig?clearDraft=1");
                  }
                }}
                onClearDraft={() => {
                  if (window.confirm("Clear your draft? This cannot be undone.")) {
                    try { localStorage.removeItem("offgrid_guest_wizard_draft"); } catch { /* ignore */ }
                    loadDraft().then((d) => {
                      if (d) {
                        supabase.from("draft_rigs").delete().eq("user_id", user.id).then(() => {
                          showToast("Draft cleared", "success");
                          window.location.reload();
                        });
                      } else {
                        showToast("Draft cleared", "success");
                        window.location.reload();
                      }
                    });
                  }
                }}
              />
            )}

            {/* Search + filter + New Rig bar — only when > 8 rigs */}
            {systems.length > 8 && (
              <div className="flex flex-col gap-3 mb-6">
                {/* Top row: search + sort + New Rig button */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <div className="relative flex-1">
                    <i className="ri-search-line absolute left-3.5 top-1/2 -translate-y-1/2 text-sm" style={{ color: "var(--color-ink-faint)" }} />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search your rigs..."
                      className="w-full pl-10 pr-9 py-2.5 rounded-xl text-sm border outline-none"
                      style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)", color: "var(--color-ink)" }}
                    />
                    {searchQuery && (
                      <button onClick={() => setSearchQuery("")} className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer" style={{ color: "var(--color-ink-faint)" }}>
                        <i className="ri-close-line text-sm" />
                      </button>
                    )}
                  </div>
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                    className="px-3 py-2.5 rounded-xl text-xs border outline-none cursor-pointer whitespace-nowrap"
                    style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)", color: "var(--color-ink-muted)" }}
                  >
                    <option value="updated">Sort: Recent</option>
                    <option value="health">Sort: Health</option>
                    <option value="name">Sort: Name</option>
                  </select>
                </div>
                {/* Type filter chips row */}
                {uniqueTypes.length > 1 && (
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      onClick={() => setFilterType(null)}
                      className="px-3 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer whitespace-nowrap transition-all"
                      style={!filterType
                        ? { background: "var(--color-build)", borderColor: "var(--color-build)", color: "var(--color-card)" }
                        : { background: "var(--color-card)", borderColor: "var(--color-surface-border)", color: "var(--color-ink-muted)" }
                      }
                    >
                      All
                    </button>
                    {uniqueTypes.map((type) => {
                      const m = SYSTEM_TYPE_META[type];
                      return (
                        <button
                          key={type}
                          onClick={() => setFilterType(filterType === type ? null : type)}
                          className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer whitespace-nowrap transition-all"
                          style={filterType === type
                            ? { background: "var(--color-build)", borderColor: "var(--color-build)", color: "var(--color-card)" }
                            : { background: "var(--color-card)", borderColor: "var(--color-surface-border)", color: "var(--color-ink-muted)" }
                          }
                        >
                          <i className={`${m.icon} text-[10px]`} />
                          {m.label.split(" / ")[0]}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}



            {/* No results */}
            {filteredSystems.length === 0 && !isEmpty && (
              <div className="text-center py-16">
                <i className="ri-search-line text-2xl mb-2 block" style={{ color: "var(--color-ink-faint)" }} />
                <p className="text-sm font-medium" style={{ color: "var(--color-ink-faint)" }}>No rigs match &ldquo;{searchQuery}&rdquo;</p>
                <button onClick={() => { setSearchQuery(""); setFilterType(null); }} className="mt-3 text-xs font-medium cursor-pointer hover:underline" style={{ color: "var(--color-build)" }}>Clear filters</button>
              </div>
            )}

            {/* Grid — active rig gets full-width hero row, rest follow */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-8">
              {(() => {
                const activeRigId = getActiveSystemId();
                const activeRigForGrid = filteredSystems.find((s) => s.id === activeRigId);
                const otherRigs = filteredSystems.filter((s) => s.id !== activeRigId);
                // Sort other rigs by most recently modified
                const sortedOthers = [...otherRigs].sort(
                  (a, b) => new Date(b.updatedAt ?? b.createdAt ?? 0).getTime() - new Date(a.updatedAt ?? a.createdAt ?? 0).getTime()
                );

                return (
                  <>
                    {/* Active rig — full-width, double-column card */}
                    {activeRigForGrid && (
                      <div className="md:col-span-2">
                        <RigCard
                          key={activeRigForGrid.id}
                          system={activeRigForGrid}
                          locationProfile={getActiveLocation(activeRigForGrid)}
                          isActive={true}
                          onSetActive={(e) => { e.stopPropagation(); handleSetActive(activeRigForGrid.id); }}
                          onDelete={(e) => { e.stopPropagation(); setDeleteTargetId(activeRigForGrid.id); }}
                          onDuplicate={(e) => { e.stopPropagation(); handleCloneRig(activeRigForGrid); }}
                          onEditName={(e) => { e.stopPropagation(); handleStartEditName(activeRigForGrid); }}
                          menuOpenId={menuOpenId}
                          setMenuOpenId={setMenuOpenId}
                          editingNameId={editingNameId}
                          editingNameValue={editingNameValue}
                          onEditingNameChange={setEditingNameValue}
                          onSaveName={() => handleSaveName(activeRigForGrid)}
                          onCancelEditName={() => setEditingNameId(null)}
                        />
                      </div>
                    )}
                    {/* Remaining rigs — standard 2-col grid */}
                    {sortedOthers.map((system) => (
                      <RigCard
                        key={system.id}
                        system={system}
                        locationProfile={getActiveLocation(system)}
                        isActive={false}
                        onSetActive={(e) => { e.stopPropagation(); handleSetActive(system.id); }}
                        onDelete={(e) => { e.stopPropagation(); setDeleteTargetId(system.id); }}
                        onDuplicate={(e) => { e.stopPropagation(); handleCloneRig(system); }}
                        onEditName={(e) => { e.stopPropagation(); handleStartEditName(system); }}
                        menuOpenId={menuOpenId}
                        setMenuOpenId={setMenuOpenId}
                        editingNameId={editingNameId}
                        editingNameValue={editingNameValue}
                        onEditingNameChange={setEditingNameValue}
                        onSaveName={() => handleSaveName(system)}
                        onCancelEditName={() => setEditingNameId(null)}
                      />
                    ))}
                  </>
                );
              })()}

              {/* Add card */}
              {canCreateMoreRigs ? (
                <AddAnotherRigCard
                  onStartNew={() => {
                    if (draftForAddCard) {
                      if (window.confirm("Starting a new rig will permanently delete your current draft. Continue?")) {
                        try { localStorage.removeItem("offgrid_guest_wizard_draft"); } catch { /* ignore */ }
                        navigate("/new-rig?clearDraft=1");
                      }
                    } else {
                      navigate("/new-rig");
                    }
                  }}
                  hasSystems={systems.length > 0}
                />
              ) : (
                <div className="min-h-[280px] w-full flex flex-col justify-center">
                  <LimitGate resource="systems" onUpgrade={() => navigate("/pricing")}>
                    <button
                      onClick={() => navigate("/new-rig")}
                      className="rounded-2xl border-2 border-dashed p-8 flex flex-col items-center justify-center gap-3 cursor-pointer transition-all min-h-[280px] w-full"
                      style={{ borderColor: "var(--color-surface-border)", color: "var(--color-ink-faint)" }}
                    >
                      <div className="w-12 h-12 flex items-center justify-center rounded-xl" style={{ background: "var(--color-surface-subtle)" }}>
                        <i className="ri-add-line text-xl" style={{ color: "var(--color-build)" }} />
                      </div>
                      <div className="text-center">
                        <p className="text-sm font-semibold" style={{ color: "var(--color-ink-muted)" }}>Add another rig</p>
                        <p className="text-[11px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>van, cabin, boat, shed...</p>
                      </div>
                    </button>
                  </LimitGate>
                </div>
              )}
            </div>
          </>
        )}
        {/* Recently Deleted — shown at bottom of page for logged-in users */}
        {user && !loading && <RecentlyDeletedSection onRestored={() => load()} />}
      </HubShell>

      {/* Set Active Confirmation Modal */}
      {setActiveConfirmId && (() => {
        const targetRig = systems.find((s) => s.id === setActiveConfirmId);
        const targetLoc = locationProfiles.find((p) => p.systemId === setActiveConfirmId) ?? null;
        const currentRig = systems.find((s) => s.id === activeSystemId);
        const currentLoc = locationProfiles.find((p) => p.systemId === activeSystemId) ?? null;
        if (!targetRig) return null;
        const targetMeta = SYSTEM_TYPE_META[targetRig.type];
        const currentPaletteId = currentLoc?.themePaletteId ?? null;
        const targetPaletteId = targetLoc?.themePaletteId ?? null;
        const regionChanges = !!(currentPaletteId && targetPaletteId && currentPaletteId !== targetPaletteId);
        const currentRegionLabel = currentLoc?.locationName?.split(",").slice(-1)[0]?.trim() ?? null;
        const targetRegionLabel = targetLoc?.locationName?.split(",").slice(-1)[0]?.trim() ?? null;
        return (
          <div className="fixed inset-0 z-[400] flex items-center justify-center p-4">
            <div
              className="absolute inset-0"
              style={{ background: "rgba(28,43,30,0.45)", backdropFilter: "blur(8px)" }}
              onClick={() => setSetActiveConfirmId(null)}
            />
            <div
              className="relative w-full max-w-sm rounded-2xl border overflow-hidden"
              style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-6 py-5 border-b flex items-center gap-3" style={{ borderColor: "var(--color-surface-border)", background: `color-mix(in srgb, ${targetMeta.color} 6%, var(--color-surface))` }}>
                <div className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: `color-mix(in srgb, ${targetMeta.color} 15%, transparent)` }}>
                  <i className={`${targetMeta.icon} text-sm`} style={{ color: targetMeta.color }} />
                </div>
                <div>
                  <p className="text-xs font-extrabold" style={{ color: "var(--color-ink)" }}>Switch active rig?</p>
                  <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                    Switching to <strong>{getDisplayName(targetRig)}</strong>
                  </p>
                </div>
              </div>
              <div className="px-6 py-4 text-[11px] leading-relaxed space-y-2" style={{ color: "var(--color-ink-muted)" }}>
                <p>Watt, solar forecasts, and trip planning will use this rig as the default. You can switch back any time from the rig list.</p>
                {regionChanges && (
                  <div className="rounded-xl p-3 mt-2" style={{ background: "color-mix(in srgb, var(--color-warning) 6%, transparent)", border: "1px solid color-mix(in srgb, var(--color-warning) 20%, transparent)" }}>
                    <p className="text-[10px] font-bold mb-1 flex items-center gap-1.5" style={{ color: "var(--color-warning)" }}>
                      <i className="ri-palette-line" /> Region colour change
                    </p>
                    <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                      You&apos;re currently using the <strong>{currentRegionLabel ?? currentPaletteId}</strong> colour scheme. Switching to this rig will apply the <strong>{targetRegionLabel ?? targetPaletteId}</strong> scheme.
                    </p>
                    <p className="text-[10px] mt-1" style={{ color: "var(--color-ink-faint)" }}>You can always change this in Profile &rarr; Preferences.</p>
                  </div>
                )}
              </div>
              <div className="px-6 py-4 border-t flex justify-end gap-2" style={{ borderColor: "var(--color-surface-border)" }}>
                <button
                  onClick={() => setSetActiveConfirmId(null)}
                  className="px-4 py-2 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap transition-all hover:opacity-80"
                  style={{ background: "var(--color-surface-subtle)", color: "var(--color-ink-muted)", border: "1px solid var(--color-surface-border)" }}
                >
                  Leave as is
                </button>
                <button
                  onClick={() => confirmSetActive(setActiveConfirmId)}
                  className="px-4 py-2 rounded-lg text-xs font-bold text-white cursor-pointer whitespace-nowrap transition-all hover:opacity-90"
                  style={{ background: targetMeta.color }}
                >
                  <i className="ri-check-line mr-1" />
                  Set Active
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Help drawer */}
      <PageHelpDrawer
        open={helpDrawerOpen}
        onClose={() => setHelpDrawerOpen(false)}
        content={rigsHelpContent}
      />

      {/* Delete modal */}
      {deleteTargetId && (() => {
        const target = systems.find((s) => s.id === deleteTargetId);
        if (!target) return null;
        const locCount = locationProfiles.filter((p) => p.systemId === deleteTargetId).length;
        const remainingSystems = systems.filter((s) => s.id !== deleteTargetId);
        const isActiveRig = deleteTargetId === activeSystemId;

        // Non-active rig — simple confirm, no takeover flow needed
        if (!isActiveRig) {
          const targetMeta = SYSTEM_TYPE_META[target.type];
          const cascadeItems = [
            { icon: "ri-map-pin-line", label: `${locCount} location profile${locCount !== 1 ? "s" : ""}`, show: locCount > 0 },
            { icon: "ri-book-2-line", label: "All rig journal entries", show: true },
            { icon: "ri-bar-chart-line", label: "All usage logs", show: true },
            { icon: "ri-file-list-3-line", label: "All saved quotes for this system", show: true },
            { icon: "ri-plug-2-line", label: "All load profiles linked to this system", show: true },
          ].filter((i) => i.show);

          return (
            <RigModalShell
              open={true}
              onClose={() => { setDeleteTargetId(null); setDeleteConfirmed(false); }}
              title={`Delete "${target.name}"?`}
              subtitle={`${targetMeta.label} · ${target.voltage}V`}
              icon="ri-delete-bin-line"
              iconColor="#ef4444"
              persistent
              footer={
                <>
                  <button
                    onClick={() => { setDeleteTargetId(null); setDeleteConfirmed(false); }}
                    className="flex-1 py-2.5 rounded-xl border text-sm font-semibold cursor-pointer whitespace-nowrap"
                    style={{ borderColor: "var(--color-surface-border)", color: "var(--color-ink-muted)" }}
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => {
                      handleDeleteRig(deleteTargetId);
                      setDeleteTargetId(null);
                      setDeleteConfirmed(false);
                    }}
                    disabled={!deleteConfirmed}
                    className="flex-1 py-2.5 rounded-xl text-sm font-bold text-white transition-all cursor-pointer whitespace-nowrap disabled:opacity-30 disabled:cursor-not-allowed"
                    style={{ backgroundColor: deleteConfirmed ? "var(--color-danger)" : "#ef444460" }}
                  >
                    Delete Rig
                  </button>
                </>
              }
            >
              <div className="flex flex-col gap-4">
                {/* Cascade warning */}
                <div className="rounded-xl p-4" style={{ background: "color-mix(in srgb, var(--color-danger) 5%, transparent)", border: "1px solid color-mix(in srgb, var(--color-danger) 20%, transparent)" }}>
                  <p className="text-xs font-bold mb-3 flex items-center gap-1.5" style={{ color: "var(--color-danger)" }}>
                    <i className="ri-alert-line text-sm" />
                    The following will also be permanently deleted:
                  </p>
                  <div className="flex flex-col gap-2">
                    {cascadeItems.map((item) => (
                      <div key={item.label} className="flex items-center gap-2">
                        <div className="w-4 h-4 flex items-center justify-center flex-shrink-0">
                          <i className={`${item.icon} text-xs`} style={{ color: "var(--color-danger)" }} />
                        </div>
                        <span className="text-xs" style={{ color: "var(--color-danger)" }}>{item.label}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Not-active note — reassuring */}
                <div className="rounded-xl px-4 py-3 flex items-start gap-2" style={{ background: "color-mix(in srgb, var(--color-warning) 5%, transparent)", border: "1px solid color-mix(in srgb, var(--color-warning) 20%, transparent)" }}>
                  <i className="ri-information-line text-sm flex-shrink-0 mt-0.5" style={{ color: "var(--color-warning)" }} />
                  <p className="text-xs leading-relaxed" style={{ color: "var(--color-warning)" }}>
                    This isn&apos;t your active rig — deleting it won&apos;t affect your dashboard or other rigs. Your active rig and home base will stay as they are.
                  </p>
                </div>

                {/* Recovery note */}
                <div className="rounded-xl px-4 py-3 flex items-start gap-2" style={{ background: "color-mix(in srgb, var(--color-warning) 5%, transparent)", border: "1px solid color-mix(in srgb, var(--color-warning) 20%, transparent)" }}>
                  <i className="ri-time-line text-sm flex-shrink-0 mt-0.5" style={{ color: "var(--color-warning)" }} />
                  <p className="text-xs leading-relaxed" style={{ color: "var(--color-warning)" }}>
                    The system itself can be restored from <strong>Recently Deleted</strong> within 30 days. Child data is permanently removed immediately.
                  </p>
                </div>

                {/* Confirm checkbox */}
                <label className="flex items-center gap-3 cursor-pointer select-none">
                  <div
                    onClick={() => setDeleteConfirmed((v) => !v)}
                    className="w-5 h-5 flex items-center justify-center rounded-md border transition-all flex-shrink-0 cursor-pointer"
                    style={deleteConfirmed
                      ? { backgroundColor: "var(--color-danger)", borderColor: "var(--color-danger)" }
                      : { backgroundColor: "transparent", borderColor: "var(--color-surface-border)" }
                    }
                  >
                    {deleteConfirmed && <i className="ri-check-line text-white text-xs" />}
                  </div>
                  <span className="text-xs" style={{ color: "var(--color-ink-muted)" }}>I understand this will delete all associated data</span>
                </label>
              </div>
            </RigModalShell>
          );
        }

        // Active rig — full takeover flow via DeleteSystemModal
        return (
          <DeleteSystemModal
            system={target}
            locationProfileCount={locCount}
            remainingSystems={remainingSystems}
            locationProfiles={locationProfiles}
            onConfirm={async (newActiveRigId?, newHomeRigId?, switchTheme?) => {
              await handleDeleteRig(deleteTargetId, newActiveRigId, newHomeRigId, switchTheme);
              setDeleteTargetId(null);
            }}
            onCancel={() => setDeleteTargetId(null)}
          />
        );
      })()}


    </>
  );
}

// ── Recently Deleted Section ───────────────────────────────────────────────
function RecentlyDeletedSection({ onRestored }: { onRestored: () => void }) {
  const { showToast } = useToast();
  const [expanded, setExpanded] = useState(false);
  const [deletedRigs, setDeletedRigs] = useState<OffGridSystem[]>([]);
  const [loading, setLoading] = useState(false);
  const [restoringId, setRestoringId] = useState<string | null>(null);

  const loadDeleted = useCallback(async () => {
    setLoading(true);
    try {
      const rigs = await loadDeletedSystemsAsync();
      setDeletedRigs(rigs);
    } catch {
      /* silently ignore */
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (expanded) loadDeleted();
  }, [expanded, loadDeleted]);

  const handleRestore = async (rig: OffGridSystem) => {
    setRestoringId(rig.id);
    try {
      await restoreSystemAsync(rig.id);
      showToast(`"${rig.name || "Rig"}" restored`, "success");
      setDeletedRigs((prev) => prev.filter((r) => r.id !== rig.id));
      onRestored();
    } catch {
      showToast("Couldn't restore rig — try again", "error");
    } finally {
      setRestoringId(null);
    }
  };

  const timeAgo = (isoStr: string) => {
    const diff = Date.now() - new Date(isoStr).getTime();
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    if (days < 1) return "today";
    if (days === 1) return "yesterday";
    return `${days} days ago`;
  };

  return (
    <div className="mt-8 mb-2">
      <button
        onClick={() => setExpanded((v) => !v)}
        className="flex items-center gap-2 text-xs font-semibold cursor-pointer group"
        style={{ color: "var(--color-ink-faint)" }}
      >
        <i className="ri-delete-bin-2-line text-sm" style={{ color: "var(--color-ink-faint)" }} />
        <span className="group-hover:underline whitespace-nowrap">Recently Deleted</span>
        {expanded ? <i className="ri-arrow-up-s-line text-xs" /> : <i className="ri-arrow-down-s-line text-xs" />}
        <span className="text-[10px] ml-1 px-1.5 py-0.5 rounded-full" style={{ background: "var(--color-surface-subtle)", color: "var(--color-ink-faint)" }}>
          Restorable within 30 days
        </span>
      </button>

      {expanded && (
        <div className="mt-3 rounded-2xl border overflow-hidden" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
          {/* Header */}
          <div className="px-5 py-3 border-b flex items-center justify-between" style={{ borderColor: "var(--color-surface-border)", background: "var(--color-surface-subtle)" }}>
            <div>
              <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Recently Deleted Rigs</p>
              <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>
                Systems deleted in the last 30 days can be restored. Child data (journal, loads, quotes) is permanently gone.
              </p>
            </div>
          </div>

          {loading ? (
            <div className="px-5 py-8 flex items-center justify-center gap-2">
              <i className="ri-loader-4-line animate-spin text-sm" style={{ color: "var(--color-ink-faint)" }} />
              <span className="text-xs" style={{ color: "var(--color-ink-faint)" }}>Loading deleted rigs...</span>
            </div>
          ) : deletedRigs.length === 0 ? (
            <div className="px-5 py-8 text-center">
              <i className="ri-checkbox-circle-line text-2xl mb-2 block" style={{ color: "var(--color-success)" }} />
              <p className="text-sm font-medium" style={{ color: "var(--color-ink-faint)" }}>No recently deleted rigs</p>
              <p className="text-[11px] mt-1" style={{ color: "var(--color-ink-faint)" }}>Deleted rigs appear here for 30 days before being permanently removed.</p>
            </div>
          ) : (
            <div className="divide-y" style={{ borderColor: "var(--color-surface-border)" }}>
              {deletedRigs.map((rig) => {
                const m = SYSTEM_TYPE_META[rig.type] ?? SYSTEM_TYPE_META.van;
                const isRestoring = restoringId === rig.id;
                const deletedAt = (rig as Record<string, unknown>).deleted_at as string | undefined;
                const daysLeft = deletedAt
                  ? 30 - Math.floor((Date.now() - new Date(deletedAt).getTime()) / (1000 * 60 * 60 * 24))
                  : null;
                return (
                  <div key={rig.id} className="px-5 py-4 flex items-center gap-4">
                    <div
                      className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0"
                      style={{ background: `color-mix(in srgb, ${m.color} 10%, transparent)` }}
                    >
                      <i className={`${m.icon} text-sm`} style={{ color: m.color, opacity: 0.6 }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold truncate" style={{ color: "var(--color-ink-muted)" }}>
                        {rig.name || getDisplayName(rig)}
                      </p>
                      <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                        <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                          {m.label} · {rig.voltage}V
                        </span>
                        {deletedAt && (
                          <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                            Deleted {timeAgo(deletedAt)}
                          </span>
                        )}
                        {daysLeft !== null && daysLeft <= 7 && (
                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-danger) 10%, transparent)", color: "var(--color-danger)" }}>
                            {daysLeft <= 0 ? "Expiring soon" : `${daysLeft}d left`}
                          </span>
                        )}
                      </div>
                    </div>
                    <button
                      onClick={() => handleRestore(rig)}
                      disabled={isRestoring}
                      className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap transition-all disabled:opacity-50 flex-shrink-0"
                      style={{ background: "color-mix(in srgb, var(--color-build) 10%, transparent)", color: "var(--color-build)", border: "1px solid color-mix(in srgb, var(--color-build) 20%, transparent)" }}
                    >
                      {isRestoring ? (
                        <><i className="ri-loader-4-line animate-spin text-xs" /> Restoring...</>
                      ) : (
                        <><i className="ri-arrow-go-back-line text-xs" /> Restore</>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}