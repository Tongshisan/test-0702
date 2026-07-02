/**
 * RigStatusDot — Tiny status indicator for sidebar nav items
 *
 * Green: everything IN in that section
 * Amber: something CHECK in that section
 * Red: something critical
 * Hidden: everything fine (reduce noise)
 */

interface Props {
  status: "in" | "check" | "critical" | "hidden";
  size?: number;
}

export default function RigStatusDot({ status, size = 6 }: Props) {
  if (status === "hidden") return null;

  const colors = {
    in: "var(--color-success)",
    check: "#b87d1a",
    critical: "#b84020",
  };

  return (
    <span
      className="rounded-full flex-shrink-0 ml-auto"
      style={{
        width: size,
        height: size,
        background: colors[status],
        boxShadow: status === "check" ? `0 0 4px ${colors.check}40` : undefined,
      }}
    />
  );
}