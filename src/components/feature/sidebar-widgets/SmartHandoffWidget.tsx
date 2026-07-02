/**
 * SmartHandoffWidget — Sidebar widget wrapping SmartHandoff actions.
 * Standard "Related" / "Where to next?" widget across hub sidebars.
 */

import SidebarWidget from "./SidebarWidget";
import SmartHandoff from "@/components/feature/SmartHandoff";

interface HandoffAction {
  to: "learn" | "support" | "travel" | "community" | "watt";
  context?: Record<string, unknown>;
  label?: string;
}

interface SmartHandoffWidgetProps {
  from: "learn" | "support" | "travel" | "community" | "build";
  actions: HandoffAction[];
  title?: string;
}

export default function SmartHandoffWidget({ from, actions, title = "Related" }: SmartHandoffWidgetProps) {
  return (
    <SidebarWidget title={title} icon="ri-links-line">
      <div className="flex flex-col gap-1.5">
        {actions.map((a, i) => (
          <SmartHandoff
            key={i}
            from={from}
            to={a.to}
            context={a.context}
            label={a.label}
          />
        ))}
      </div>
    </SidebarWidget>
  );
}