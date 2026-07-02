import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useLocation } from "react-router-dom";

/**
 * PageTransition — Route-change animation using Framer Motion AnimatePresence.
 *
 * On every pathname change, AnimatePresence swaps the child with a keyed
 * motion.div. The exiting page fades + slides up; the entering page fades
 * in + slides up from below. This gives a smooth, premium feel to every
 * navigation without jarring instant switches.
 *
 * Respects prefers-reduced-motion automatically via useReducedMotion().
 */
export default function PageTransition({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  const shouldReduce = useReducedMotion() ?? false;

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={location.pathname}
        initial={shouldReduce ? undefined : { opacity: 0, y: 24, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={shouldReduce ? undefined : { opacity: 0, y: -16, scale: 0.99 }}
        transition={
          shouldReduce
            ? { duration: 0 }
            : { type: "spring", stiffness: 220, damping: 26, mass: 1 }
        }
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}