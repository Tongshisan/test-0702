/**
 * ContentCard — Static information card (flat elevation).
 * Use for: stats panels, info blocks, static content modules.
 */

import Card from "./Card";
import type { CardProps } from "./Card";

export type ContentCardProps = Omit<CardProps, "elevation" | "hover">;

export default function ContentCard(props: ContentCardProps) {
  return <Card {...props} elevation="flat" hover={false} />;
}