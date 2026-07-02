/**
 * InfoTipsWidget — Sidebar widget for tip lists (solar tips, build tips, etc.).
 * Standard "Tips" / "Did you know?" widget across hub sidebars.
 */

import SidebarWidget from "./SidebarWidget";

interface InfoTipsWidgetProps {
  title?: string;
  icon?: string;
  tips: string[];
  color?: string;
}

export default function InfoTipsWidget({ title = "Tips", icon = "ri-lightbulb-line", tips, color = "var(--color-connect)" }: InfoTipsWidgetProps) {
  return (
    <SidebarWidget title={title} icon={icon}>
      <div className="flex flex-col gap-2">
        {tips.map((tip, i) => (
          <div key={i} className="flex items-start gap-2">
            <i className="ri-sun-line text-[10px] mt-0.5 flex-shrink-0" style={{ color }} />
            <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
              {tip}
            </p>
          </div>
        ))}
      </div>
    </SidebarWidget>
  );
}