export interface FaultCode {
  id: string;
  brand: string;
  code: string;
  title: string;
  severity: "critical" | "warning" | "info";
  description: string;
  causes: string[];
  fix_steps: string[];
  confidence: number;
}

export const SEED_FAULT_CODES: FaultCode[] = [
  { id: "fc1", brand: "Victron", code: "Error 38", title: "Input voltage too high", severity: "warning", description: "Panel voltage exceeds MPPT maximum input voltage", causes: ["Panel Voc too high for controller", "Cold weather increasing Voc", "Too many panels in series"], fix_steps: ["Check panel Voc at lowest expected temp", "Reconfigure to parallel or fewer series panels", "Verify MPPT max input voltage rating"], confidence: 95 },
  { id: "fc2", brand: "Victron", code: "Error 1", title: "Battery voltage too low", severity: "critical", description: "Battery voltage below minimum threshold", causes: ["Battery deeply discharged", "Loose battery connection", "Battery failure"], fix_steps: ["Check battery voltage with multimeter", "Tighten all battery terminals", "Charge battery with external charger"], confidence: 92 },
  { id: "fc3", brand: "Renogy", code: "E01", title: "PV over-voltage", severity: "warning", description: "Solar panel voltage exceeds controller limit", causes: ["Panel Voc exceeds 100V", "Cold temp spike in Voc"], fix_steps: ["Measure open-circuit voltage", "Rewire panels in parallel", "Check controller max voltage rating"], confidence: 88 },
  { id: "fc4", brand: "REDARC", code: "Solid Red", title: "No battery connection", severity: "critical", description: "BCDC cannot detect battery", causes: ["Battery fuse blown", "Loose battery terminal", "Battery completely flat"], fix_steps: ["Check battery fuse", "Tighten battery terminals", "Charge battery externally"], confidence: 90 },
  { id: "fc5", brand: "Victron", code: "Error 2", title: "Battery voltage too high", severity: "critical", description: "Battery voltage exceeds maximum charge voltage", causes: ["Incorrect charge voltage setting", "BMS not limiting charge", "Faulty battery cells"], fix_steps: ["Check charge voltage settings in VictronConnect", "Verify BMS is connected and functioning", "Measure individual cell voltages"], confidence: 91 },
  { id: "fc6", brand: "Victron", code: "Error 17", title: "Controller overheated", severity: "warning", description: "MPPT internal temperature too high — charge rate reduced", causes: ["Insufficient ventilation", "Ambient temperature too high", "Controller mounted in direct sun"], fix_steps: ["Improve airflow around controller", "Move to shaded location", "Check if fan is working (if applicable)"], confidence: 87 },
];