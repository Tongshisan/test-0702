import { OffGridSystem } from "@/lib/systemData";

/** One identity card in the new summary-card pattern */
export type IdentityCardId = "vehicle" | "power" | "solar" | "charging" | "profile";

export interface IdentityCardProps {
  system: OffGridSystem;
  onQueue: <K extends keyof OffGridSystem>(key: K, value: OffGridSystem[K]) => void;
  onSave: () => void;
  isExpanded: boolean;
  onExpand: () => void;
  onCollapse: () => void;
  highlight?: boolean;
  onSystemChanged?: () => void;
}

/** Minimal props for inline primitive components */
export interface InlinePrimitiveProps {
  value: string;
  onSave: (v: string) => void;
  placeholder?: string;
  type?: "text" | "number";
  suffix?: string;
}

export interface PillPrimitiveProps<T extends string> {
  value: T | null;
  options: { value: T; label: string }[];
  onChange: (v: T | null) => void;
  nullable?: boolean;
}