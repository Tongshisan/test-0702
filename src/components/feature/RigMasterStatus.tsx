/**
 * RigMasterStatus — Circular progress ring showing overall rig health at a glance
 *
 * Positioned next to rig name in the sidebar.
 * Green arc = IN, amber = CHECK, grey = OUT.
 * One look and you know the rig's state without reading pills.
 */

import ProgressRing from "@/components/base/ProgressRing";

interface SubsystemStatus {
  id: string;
  status: "IN" | "CHECK" | "OUT" | "—";
}

interface Props {
  subsystems: SubsystemStatus[];
  size?: number;
}

export default function RigMasterStatus({ subsystems, size = 28 }: Props) {
  const relevant = subsystems.filter((s) => s.status !== "—");
  const total = relevant.length;
  const inCount = relevant.filter((s) => s.status === "IN").length;
  const checkCount = relevant.filter((s) => s.status === "CHECK").length;

  const score = total > 0 ? Math.round((inCount / total) * 100) : 0;

  let color: string;
  if (checkCount > 0) color = "#b87d1a";
  else if (inCount === total && total > 0) color = "#16a34a";
  else color = "#a0a0a0";

  return (
    <div className="flex items-center gap-1.5" title={`${inCount}/${total} subsystems ready${checkCount > 0 ? ` · ${checkCount} need attention` : ""}`}>
      <ProgressRing
        value={score}
        size={size}
        strokeWidth={3}
        color={color}
        trackColor={`${color}20`}
        showPercent={false}
      />
      <span className="text-[9px] font-bold hidden xl:block" style={{ color }}>
        {checkCount > 0 ? `${checkCount} check` : inCount === total && total > 0 ? "Ready" : "Setup"}
      </span>
    </div>
  );
}