/**
 * Feature Components — unified exports
 */
export { default as PageShell } from "./PageShell";
export { default as HubShell } from "./HubShell";
export { default as SidebarShell, SidebarSection, LearnSidebar, ToolSidebar } from "./SidebarShell";
export { HubHero, ContentHero, ToolHero } from "./HeroShell";
export { default as Breadcrumb } from "./Breadcrumb";
export { default as RigContextBar } from "./RigContextBar";
export type { HubTab } from "./HubShell";
export type { HubTheme } from "@/lib/heroStyle";

// R4 + R5: Validation & Hardware Components
export { default as RuleConfidenceTimeline } from "./RuleConfidenceTimeline";
export { default as VisualViolationOverlay } from "./VisualViolationOverlay";
export { default as BluetoothBMSPanel } from "./BluetoothBMSPanel";
export { default as CableResistancePanel } from "./CableResistancePanel";
export { default as ThermalCameraPanel } from "./ThermalCameraPanel";
export { default as DigitalTwinBadge } from "./DigitalTwinBadge";
export { default as WizardModeSelector } from "./WizardModeSelector";
export { default as TryItHero } from "./TryItHero";
export { default as WizardHeader } from "./wizard/WizardHeader";
export { default as WizardLocationStep } from "./wizard/WizardLocationStep";
export { default as WizardRigTypeStep } from "./wizard/WizardRigTypeStep";
export { default as WizardLoadsStep } from "./wizard/WizardLoadsStep";
export { default as WizardBrandStep } from "./wizard/WizardBrandStep";
export { default as WizardResultStep } from "./wizard/WizardResultStep";
export { default as WizardShell } from "./wizard/WizardShell";
export { default as NewRigWizard } from "./NewRigWizard";
export { default as SmartQuickAdd } from "./SmartQuickAdd";

// Private Jet Cockpit Components
export { default as RigMasterStatus } from "./RigMasterStatus";
export { default as RigStatusDot } from "./RigStatusDot";
export { default as PersistentNBABanner } from "./PersistentNBABanner";
export { default as ManualOverrideChip } from "./ManualOverrideChip";
export { default as CouplingWarnings } from "./CouplingWarnings";
export { default as TabTransition } from "./TabTransition";
export { default as SaveResultToSystem } from "./SaveResultToSystem";
export { default as SaveResultToSystemV2 } from "./SaveResultToSystemV2";
export { default as RigHealthValidator } from "./RigHealthValidator";
export { default as CalculatorStatusBanner } from "./CalculatorStatusBanner";