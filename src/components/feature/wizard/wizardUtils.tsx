import { useMemo, type ReactNode } from "react";
import { checkSolarCapacity } from "@/lib/solarCapacity";

export function GuestOnly({ children, isGuest }: { children: ReactNode; isGuest: boolean }) {
  if (!isGuest) return null;
  return <>{children}</>;
}

export function LoggedInOnly({ children, isGuest }: { children: ReactNode; isGuest: boolean }) {
  if (isGuest) return null;
  return <>{children}</>;
}

export function EitherOr({
  isGuest,
  guest,
  loggedIn,
}: {
  isGuest: boolean;
  guest: ReactNode;
  loggedIn: ReactNode;
}) {
  return <>{isGuest ? guest : loggedIn}</>;
}

export function useSolarCapacity(systemType: string, solarW: number) {
  return useMemo(() => {
    const capacityCheck = checkSolarCapacity(systemType, solarW);
    return {
      capacityCheck,
      displaySolarW: capacityCheck.cappedSolarW,
      fits: capacityCheck.fits,
      overByW: capacityCheck.overByW,
      capReason: capacityCheck.capReason,
      altCharging: capacityCheck.altCharging,
    };
  }, [systemType, solarW]);
}

export function cm(color: string, pct: number, base = "var(--color-surface)"): string {
  return `color-mix(in srgb, ${color} ${pct}%, ${base})`;
}

export function cmBorder(color: string, pct: number): string {
  return `color-mix(in srgb, ${color} ${pct}%, var(--color-border))`;
}