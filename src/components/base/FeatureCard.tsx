/**
 * FeatureCard — Prominent card with accent border.
 * Use for: hero modules, featured content, prominent callouts.
 */

import Card from "./Card";
import type { CardProps } from "./Card";

export type FeatureCardProps = Omit<CardProps, "elevation" | "hover">;

export default function FeatureCard(props: FeatureCardProps) {
  return <Card {...props} elevation="featured" hover />;
}