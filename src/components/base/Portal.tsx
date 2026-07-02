/**
 * Portal — renders children into document.body to escape CSS transform stacking contexts.
 *
 * Use this for modals, tooltips, and any fixed-position overlay that appears
 * inside an animated parent (e.g. wizard step transitions with transform).
 * CSS transforms on parent elements break `position: fixed` viewport anchoring.
 */

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import type { ReactNode } from "react";

interface PortalProps {
  children: ReactNode;
}

export default function Portal({ children }: PortalProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);

  if (!hostRef.current) {
    hostRef.current = document.createElement("div");
    hostRef.current.setAttribute("data-portal", "true");
  }

  useEffect(() => {
    const host = hostRef.current!;
    document.body.appendChild(host);
    return () => {
      document.body.removeChild(host);
    };
  }, []);

  return createPortal(children, hostRef.current);
}