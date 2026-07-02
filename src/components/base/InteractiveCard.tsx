/**
 * InteractiveCard — Clickable card with hover state.
 * Use for: list items, clickable rows, selectable modules.
 */

import Card from "./Card";
import type { CardProps } from "./Card";

export type InteractiveCardProps = Omit<CardProps, "elevation" | "hover">;

export default function InteractiveCard(props: InteractiveCardProps) {
  return <Card {...props} elevation="flat" hover />;
}