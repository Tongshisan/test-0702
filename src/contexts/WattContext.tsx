import { createContext, useContext, useState, useCallback, useEffect } from "react";
import { safeParseJson } from "@/lib/safeStorage";

// Rig readiness snapshot passed into Watt context
export interface WattRigReadiness {
  systemId: string;
  systemName: string;
  totalScore: number;
  levelLabel: string;
  levelColor: string;
  criticalCount: number;
  importantCount: number;
  rigScore: { score: number; color: string; summary: string };
  buildScore: { score: number; color: string; summary: string };
  locationScore: { score: number; color: string; summary: string };
  loadScore: { score: number; color: string; summary: string };
  infraScore: { score: number; color: string; summary: string };
  seasonScore: { score: number; color: string; summary: string };
  gaps: Array<{ id: string; severity: string; lens: string; title: string; message: string; fixPath?: string; fixLabel?: string; metric?: string; actionType: string; actionData?: { categoryId?: string; route?: string; query?: string; prefill?: string } }>;
  snapshot: { totalAh: number | null; totalSolarW: number | null; dailyWh: number | null; peakAcW: number | null; autonomyDays: number | null; solarCoverage: number | null };
}

export interface WattSkillProfile {
  skillLevel: string;
  lifeStage: string;
  weakTopics: string[];
  strongTopics: string[];
}

interface WattContextType {
  isOpen: boolean;
  openWatt: (context?: {
    page?: string;
    question?: string;
    prefill?: string;
    autoSend?: boolean;
    systemId?: string;
    buildStep?: string;
    buildPhase?: string;
    photoUrl?: string;
    intent?: string;
    rigReadiness?: WattRigReadiness;
    skillProfile?: WattSkillProfile;
  }) => void;
  closeWatt: () => void;
  toggleWatt: () => void;
  pageContext: {
    page: string;
    question?: string;
    prefill?: string;
    autoSend?: boolean;
    systemId?: string;
    buildStep?: string;
    buildPhase?: string;
    buildProgress?: number;
    photoUrl?: string;
    intent?: string;
    rigReadiness?: WattRigReadiness;
    skillProfile?: WattSkillProfile;
  } | null;
}

const WattContext = createContext<WattContextType>({
  isOpen: false,
  openWatt: () => {},
  closeWatt: () => {},
  toggleWatt: () => {},
  pageContext: null,
});

export function WattProvider({ children }: { children: React.ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [pageContext, setPageContext] = useState<{
    page: string;
    question?: string;
    prefill?: string;
    systemId?: string;
    buildStep?: string;
    buildPhase?: string;
    buildProgress?: number;
    photoUrl?: string;
    intent?: string;
    rigReadiness?: WattRigReadiness;
    skillProfile?: WattSkillProfile;
  } | null>(null);

  const openWatt = useCallback((context?: {
    page?: string;
    question?: string;
    prefill?: string;
    systemId?: string;
    buildStep?: string;
    buildPhase?: string;
    photoUrl?: string;
    intent?: string;
    rigReadiness?: WattRigReadiness;
    skillProfile?: WattSkillProfile;
  }) => {
    // Auto-detect build guide context when on /build-hub
    const currentPage = context?.page || window.location.pathname;
    let buildProgress: number | undefined;
    if (currentPage.includes("build-guide") || currentPage.includes("build-hub")) {
      try {
        const keys = Object.keys(localStorage).filter((k) => k.startsWith("build_guide_progress_"));
        if (keys.length > 0) {
          const val = localStorage.getItem(keys[0]);
          if (val) {
            const parsed = safeParseJson(val, {} as Record<string, string[]>);
            const totalSteps = 27; // 5+6+7+5+4
            const completedSteps = Object.values(parsed).reduce((s, arr) => s + arr.length, 0);
            buildProgress = Math.round((completedSteps / totalSteps) * 100);
          }
        }
      } catch { /* ignore */ }
    }

    // Phase 1 fix: merge skillProfile from localStorage if caller didn't provide one
    let mergedSkillProfile = context?.skillProfile;
    if (!mergedSkillProfile) {
      try {
        const raw = localStorage.getItem("watt_skill_profile");
        if (raw) {
          const parsed = safeParseJson(raw, null) as WattSkillProfile | null;
          if (parsed) mergedSkillProfile = parsed;
        }
      } catch { /* ignore */ }
    }

    if (context) {
      setPageContext({
        page: currentPage,
        question: context.question,
        prefill: context.prefill,
        autoSend: context.autoSend,
        systemId: context.systemId,
        buildStep: context.buildStep,
        buildPhase: context.buildPhase,
        buildProgress,
        photoUrl: context.photoUrl,
        intent: context.intent,
        rigReadiness: context.rigReadiness,
        skillProfile: mergedSkillProfile,
      });
    } else if (buildProgress !== undefined) {
      setPageContext((prev) => ({
        page: currentPage,
        ...(prev ?? {}),
        buildProgress,
        skillProfile: mergedSkillProfile ?? prev?.skillProfile,
      }));
    }
    setIsOpen(true);
  }, []);

  const closeWatt = useCallback(() => {
    setIsOpen(false);
    // Don't clear pageContext immediately — let the panel read it on open
    setTimeout(() => setPageContext(null), 300);
  }, []);

  const toggleWatt = useCallback(() => {
    setIsOpen((prev) => !prev);
  }, []);

  // Keyboard shortcut: Cmd/Ctrl + /
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "/") {
        e.preventDefault();
        toggleWatt();
      }
      if (e.key === "Escape") {
        setIsOpen(false);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [toggleWatt]);

  return (
    <WattContext.Provider value={{ isOpen, openWatt, closeWatt, toggleWatt, pageContext }}>
      {children}
    </WattContext.Provider>
  );
}

export function useWatt() {
  return useContext(WattContext);
}