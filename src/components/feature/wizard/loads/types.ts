import { type SeasonKey } from "@/lib/seasonDetect";

export type { SeasonKey };

export interface SeasonalEdits {
  /** Per-season overrides that take precedence over base loadEdits for that season. */
  seasonalEdits: Record<SeasonKey, Record<string, LoadEdit>>;
}

export interface TimeOverride {
  segments: TimeSegment[];
}

export interface TimeSegment {
  startHour: number;
  endHour: number;
}

export interface LoadEdit {
  watts?: number;
  dutyCycle?: number;
  variantLabel?: string;
  hours?: number;
  /** For single-use loads: how long each use takes in minutes */
  minutesPerUse?: number;
  /** For single-use loads: how many times per day */
  usesPerDay?: number;
  /** Whether this load runs year-round or only in specific seasons */
  scope?: "year-round" | "seasonal";
  /** If scope is "seasonal", which seasons this load is active in */
  assignedSeasons?: SeasonKey[];
}

export type LoadEditWithSeasonal = LoadEdit & {
  /** Per-season overrides for this load. Base edit applies to all seasons unless overridden here. */
  seasonalOverrides?: Partial<Record<SeasonKey, LoadEdit>>;
};

export interface LoadVariant {
  id: string;
  label: string;
  watts: number;
  hours: number;
  dutyCycle?: number;
  note: string;
}

export interface TimelineDefault {
  color: string;
  segments: TimeSegment[];
}

export interface TimelineBar {
  id: string;
  label: string;
  icon: string;
  color: string;
  segments: TimeSegment[];
  watts: number;
  dutyCycle: number;
  isCycling: boolean;
  /** Whether this load runs via an inverter (incurs ~12% overhead from battery) */
  isAc?: boolean;
  startupSurgeMultiplier?: number;
  usesPerDay?: number;
  /** Daily energy contribution for the currently selected season */
  dailyWh?: number;
}

export interface LoadProfileTemplate {
  id: string;
  name: string;
  rigType: string;
  selectedLoads: string[];
  loadEdits: Record<string, LoadEdit>;
  timeOverrides: Record<string, TimeOverride>;
  savedAt: string;
}