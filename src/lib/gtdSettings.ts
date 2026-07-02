import { safeParseJson } from "@/lib/safeStorage";

export interface GTDSettings {
  reviewDay: number; // 0=Sun, 5=Fri, 6=Sat
  reviewTime: string; // "17:00"
  reminderEnabled: boolean;
  showCaptureButton: boolean;
  showSomedayMaybe: boolean;
  endOfDayPrompt: boolean;
  endOfDayTime: string;
  contexts: string[];
  focusDuration: number; // minutes
}

export const DEFAULT_SETTINGS: GTDSettings = {
  reviewDay: 5,
  reviewTime: "17:00",
  reminderEnabled: true,
  showCaptureButton: true,
  showSomedayMaybe: true,
  endOfDayPrompt: true,
  endOfDayTime: "18:00",
  contexts: ["@workshop", "@computer", "@phone", "@travelling", "@waiting-for"],
  focusDuration: 25,
};

export const STORAGE_KEY = "offgrid_gtd_settings";

export function loadGTDSettings(): GTDSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? { ...DEFAULT_SETTINGS, ...safeParseJson(raw, {} as Partial<typeof DEFAULT_SETTINGS>) } : DEFAULT_SETTINGS;
  } catch { return DEFAULT_SETTINGS; }
}

export function saveGTDSettings(s: GTDSettings) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(s)); } catch { /* ignore */ }
}